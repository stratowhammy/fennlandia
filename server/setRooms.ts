import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  createShuffledDeck,
  ensureValidSetOnTable,
  findAllSets,
  isValidSet,
} from '../src/apps/setgame/engine';
import { asDbClient, type DbClient } from './dbAdapter';
import { awardTrophy, creditWallet } from './market';

export type SetRoomMode = 'timed_infinite' | 'single_deck';
export type SetRoomStatus = 'lobby' | 'playing' | 'finished';

export interface SetRoomPlayer {
  accountNumber: string;
  setsFound: number;
  wrongClaims: number;
  zetaEarned: number;
  joinedAt: string;
}

export interface SetRoom {
  id: string;
  name: string;
  hostAccountNumber: string;
  mode: SetRoomMode;
  durationSeconds: number; // Used in timed_infinite mode (e.g., 300, 600, 900, custom)
  minTableSize: number; // e.g., 12, 15, 18, 21, 24, 30, 36
  status: SetRoomStatus;
  tableCards: number[];
  deck: number[];
  players: Record<string, SetRoomPlayer>;
  startedAt: string | null;
  endsAt: string | null;
  winnerAccountNumbers: string[];
  trophiesAwarded: boolean;
  lastEvent: string;
  createdAt: string;
}

export interface SetRoomManager {
  createRoom: (opts: {
    name: string;
    hostAccountNumber: string;
    mode: SetRoomMode;
    durationSeconds?: number;
    minTableSize?: number;
  }) => SetRoom;
  listRooms: () => Promise<ReturnType<typeof serializeRoom>[]>;
  getRoom: (id: string) => Promise<SetRoom | undefined>;
  serialize: (room: SetRoom) => ReturnType<typeof serializeRoom>;
  joinRoom: (id: string, accountNumber: string) => Promise<SetRoom | null>;
  startRoom: (id: string, requesterAccountNumber: string, isStaff: boolean) => { ok: true; room: SetRoom } | { ok: false; error: string };
  claimSet: (id: string, accountNumber: string, cardIds: number[]) => Promise<{
    ok: true;
    valid: boolean;
    message: string;
    zetaAwarded: number;
    room: SetRoom;
  } | { ok: false; error: string }>;
  tickRoom: (room: SetRoom) => Promise<void>;
}

function serializeRoom(room: SetRoom) {
  const now = Date.now();
  const remainingSeconds =
    room.status === 'playing' && room.mode === 'timed_infinite' && room.endsAt
      ? Math.max(0, Math.ceil((new Date(room.endsAt).getTime() - now) / 1000))
      : null;

  return {
    id: room.id,
    name: room.name,
    hostAccountNumber: room.hostAccountNumber,
    mode: room.mode,
    durationSeconds: room.durationSeconds,
    minTableSize: room.minTableSize,
    status: room.status,
    tableCards: room.tableCards,
    deckRemaining: room.mode === 'single_deck' ? room.deck.length : null,
    validSetsOnTable: findAllSets(room.tableCards).length,
    players: Object.values(room.players).sort((a, b) => b.setsFound - a.setsFound),
    startedAt: room.startedAt,
    endsAt: room.endsAt,
    remainingSeconds,
    winnerAccountNumbers: room.winnerAccountNumbers,
    lastEvent: room.lastEvent,
    createdAt: room.createdAt,
  };
}

export function createSetRoomManager(dbOrClient: DbClient | DatabaseSync): SetRoomManager {
  const db = asDbClient(dbOrClient);
  const rooms = new Map<string, SetRoom>();

  async function getPointRuleValue(ruleKey: string, fallback: number): Promise<number> {
    const row = await db.get<{ points: number }>('SELECT points FROM point_rules WHERE rule_key = ?', ruleKey);
    return row ? row.points : fallback;
  }

  async function finishRoom(room: SetRoom, reason: string) {
    if (room.status === 'finished') return;
    room.status = 'finished';
    room.lastEvent = reason;

    const sorted = Object.values(room.players).sort((a, b) => b.setsFound - a.setsFound);
    const topScore = sorted[0]?.setsFound ?? 0;
    if (topScore > 0 && !room.trophiesAwarded) {
      room.winnerAccountNumbers = sorted.filter((p) => p.setsFound === topScore).map((p) => p.accountNumber);
      const trophyBonus = await getPointRuleValue('set_multi_trophy', 50);
      const now = new Date().toISOString();
      for (const winner of room.winnerAccountNumbers) {
        await awardTrophy(db, winner, 1);
        await creditWallet(db, winner, 'delta', trophyBonus);
        await db.run('UPDATE users SET platform_points = platform_points + ? WHERE account_number = ?', trophyBonus, winner);
        await db.run(
          `INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
           VALUES (?, ?, 'set-game', 'set_multi_trophy', 'delta', ?, ?, ?)`,
          `pt-${crypto.randomBytes(6).toString('hex')}`,
          winner,
          trophyBonus,
          `Won Set room "${room.name}" 🏆`,
          now
        );
        if (room.players[winner]) {
          room.players[winner].zetaEarned += trophyBonus;
        }
      }
      room.trophiesAwarded = true;
      room.lastEvent = `${reason} Winner(s): ${room.winnerAccountNumbers.map((w) => `#${w}`).join(', ')} (+1 Trophy & ζ${trophyBonus})!`;
    }
  }

  async function tickRoom(room: SetRoom) {
    if (room.status === 'playing' && room.mode === 'timed_infinite' && room.endsAt) {
      if (Date.now() >= new Date(room.endsAt).getTime()) {
        await finishRoom(room, 'Time is up!');
      }
    }
  }

  return {
    createRoom(opts) {
      const id = `set-${crypto.randomBytes(4).toString('hex')}`;
      const minTableSize = Math.max(9, Math.min(36, Math.floor(opts.minTableSize ?? 12)));
      const durationSeconds = Math.max(30, Math.min(3600, Math.floor(opts.durationSeconds ?? 300)));
      const infiniteMode = opts.mode === 'timed_infinite';
      const initial = ensureValidSetOnTable([], createShuffledDeck(), minTableSize, infiniteMode);
      const now = new Date().toISOString();

      const room: SetRoom = {
        id,
        name: opts.name.trim().slice(0, 60) || `Set Room ${id.slice(-4)}`,
        hostAccountNumber: opts.hostAccountNumber,
        mode: opts.mode,
        durationSeconds,
        minTableSize,
        status: 'lobby',
        tableCards: initial.table,
        deck: initial.deck,
        players: {
          [opts.hostAccountNumber]: {
            accountNumber: opts.hostAccountNumber,
            setsFound: 0,
            wrongClaims: 0,
            zetaEarned: 0,
            joinedAt: now,
          },
        },
        startedAt: null,
        endsAt: null,
        winnerAccountNumbers: [],
        trophiesAwarded: false,
        lastEvent: 'Waiting for players to start...',
        createdAt: now,
      };
      rooms.set(id, room);
      return room;
    },

    async listRooms() {
      const out = [];
      for (const room of rooms.values()) {
        await tickRoom(room);
        out.push(serializeRoom(room));
      }
      return out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    },

    async getRoom(id) {
      const r = rooms.get(id);
      if (r) await tickRoom(r);
      return r;
    },

    serialize: serializeRoom,

    async joinRoom(id, accountNumber) {
      const room = rooms.get(id);
      if (!room) return null;
      await tickRoom(room);
      if (!room.players[accountNumber]) {
        room.players[accountNumber] = {
          accountNumber,
          setsFound: 0,
          wrongClaims: 0,
          zetaEarned: 0,
          joinedAt: new Date().toISOString(),
        };
        room.lastEvent = `#${accountNumber} joined the room.`;
      }
      return room;
    },

    startRoom(id, requesterAccountNumber, isStaff) {
      const room = rooms.get(id);
      if (!room) return { ok: false, error: 'Room not found.' };
      if (!isStaff && room.hostAccountNumber !== requesterAccountNumber) {
        return { ok: false, error: 'Only the room host can start the round.' };
      }
      if (room.status === 'playing') return { ok: true, room };

      const now = new Date();
      room.status = 'playing';
      room.startedAt = now.toISOString();
      room.endsAt =
        room.mode === 'timed_infinite'
          ? new Date(now.getTime() + room.durationSeconds * 1000).toISOString()
          : null;
      room.lastEvent = 'Round started! Spot a valid set of 3 cards.';
      return { ok: true, room };
    },

    async claimSet(id, accountNumber, cardIds) {
      const room = rooms.get(id);
      if (!room) return { ok: false, error: 'Room not found.' };
      await tickRoom(room);
      if (room.status !== 'playing') {
        return { ok: false, error: 'This room is not currently playing.' };
      }
      if (!room.players[accountNumber]) {
        room.players[accountNumber] = {
          accountNumber,
          setsFound: 0,
          wrongClaims: 0,
          zetaEarned: 0,
          joinedAt: new Date().toISOString(),
        };
      }
      if (!Array.isArray(cardIds) || cardIds.length !== 3) {
        return { ok: false, error: 'Select exactly 3 cards.' };
      }
      const [a, b, c] = cardIds.map(Number);
      const tableSet = new Set(room.tableCards);
      if (!tableSet.has(a) || !tableSet.has(b) || !tableSet.has(c)) {
        return { ok: true, valid: false, message: 'One or more of those cards was already claimed!', zetaAwarded: 0, room };
      }

      if (!isValidSet(a, b, c)) {
        room.players[accountNumber].wrongClaims += 1;
        return {
          ok: true,
          valid: false,
          message: 'Not a valid set — every trait (count, shape, color, shading) must be all the same or all different.',
          zetaAwarded: 0,
          room,
        };
      }

      // Valid set! Remove the 3 cards and replenish guaranteeing at least 1 valid set remains
      const remainingTable = room.tableCards.filter((cid) => cid !== a && cid !== b && cid !== c);
      const replenished = ensureValidSetOnTable(
        remainingTable,
        room.deck,
        room.minTableSize,
        room.mode === 'timed_infinite'
      );
      room.tableCards = replenished.table;
      room.deck = replenished.deck;

      const zetaPerSet = await getPointRuleValue('set_multi_set', 15);
      room.players[accountNumber].setsFound += 1;
      room.players[accountNumber].zetaEarned += zetaPerSet;
      await creditWallet(db, accountNumber, 'delta', zetaPerSet);
      await db.run('UPDATE users SET platform_points = platform_points + ? WHERE account_number = ?', zetaPerSet, accountNumber);
      await db.run(
        `INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
         VALUES (?, ?, 'set-game', 'set_multi_set', 'delta', ?, ?, ?)`,
        `pt-${crypto.randomBytes(6).toString('hex')}`,
        accountNumber,
        zetaPerSet,
        `Found a set in "${room.name}"`,
        new Date().toISOString()
      );
      room.lastEvent = `#${accountNumber} claimed a set! (+Δ${zetaPerSet})`;

      if (replenished.gameOver) {
        await finishRoom(room, 'Deck finished and no more sets remain!');
      }

      return {
        ok: true,
        valid: true,
        message: `Set found! +ζ${zetaPerSet} earned.`,
        zetaAwarded: zetaPerSet,
        room,
      };
    },

    tickRoom,
  };
}
