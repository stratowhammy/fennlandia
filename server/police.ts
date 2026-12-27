import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import Decimal from 'decimal.js';
import { asDbClient, type DbClient } from './dbAdapter';
import type { UserRole } from './db';
import { ensureUnifiedDeltaSynced, syncExchangeDeltaToOverallAccount } from './banking';

function round2(val: Decimal.Value): number {
  return new Decimal(val).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

const DAY_MS = 86_400_000;

export interface PoliceIncidentRow {
  id: string;
  class_id: string | null;
  suspect_account: string;
  region_id: string | null;
  mayor_account: string | null;
  incident_type: 'BRIBE_PAYMENT' | 'BRIBE_OFFER' | 'DISCRETIONARY_FREEZE' | 'OTHER_ILLEGAL';
  currency: string | null;
  amount: number | null;
  summary: string;
  status: 'OPEN' | 'FROZEN' | 'REVIEWED' | 'DISMISSED';
  created_at: string;
  resolved_at: string | null;
}

export interface PoliceFreezeRow {
  id: string;
  incident_id: string;
  target_account: string;
  region_id: string | null;
  frozen_by: string;
  reason: string;
  initial_days: number;
  extension_days: number;
  total_days: number;
  started_at: string;
  expires_at: string;
  extended_by: string | null;
  extended_at: string | null;
  penalty_delta: number;
  penalty_currency: string;
  penalty_assessed_by: string | null;
  penalty_collected: number;
  status: 'ACTIVE' | 'UNFROZEN' | 'EXPIRED';
  unfrozen_by: string | null;
  unfrozen_at: string | null;
  created_at: string;
}

export interface ActiveFreezeSummary {
  id: string;
  incidentId: string;
  targetAccount: string;
  regionId: string | null;
  frozenBy: string;
  reason: string;
  initialDays: number;
  extensionDays: number;
  totalDays: number;
  startedAt: string;
  expiresAt: string;
  penaltyDelta: number;
  status: 'ACTIVE' | 'UNFROZEN' | 'EXPIRED';
}

export interface MinimalActor {
  account_number: string;
  role: UserRole;
  class_id?: string | null;
}

export async function getUserPoliceClassIds(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string
): Promise<string[]> {
  const db = asDbClient(dbOrClient);
  const rows = await db.all<{ id: string }>(
    'SELECT id FROM classes WHERE police_account_number = ?',
    accountNumber
  );
  return rows.map((r) => r.id);
}

export async function isUserPoliceForClass(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string,
  classId?: string | null
): Promise<boolean> {
  const db = asDbClient(dbOrClient);
  if (classId) {
    const row = await db.get<{ police_account_number: string | null }>(
      'SELECT police_account_number FROM classes WHERE id = ?',
      classId
    );
    return row?.police_account_number === accountNumber;
  }
  const ids = await getUserPoliceClassIds(db, accountNumber);
  return ids.length > 0;
}

export async function getMayorRegionId(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string
): Promise<string | null> {
  const db = asDbClient(dbOrClient);
  const row = await db.get<{ region_id: string }>(
    'SELECT region_id FROM world_mayors WHERE mayor_account = ?',
    accountNumber
  );
  return row?.region_id ?? null;
}

async function collectPenaltyInTx(
  tx: DbClient,
  freeze: PoliceFreezeRow,
  penaltyDelta: number,
  nowIso: string,
  note: string
): Promise<number> {
  if (penaltyDelta <= 0 || freeze.penalty_collected === 1) return 0;
  const bal = await ensureUnifiedDeltaSynced(tx, freeze.target_account);
  const currentDec = new Decimal(bal.balance);
  const targetPenalty = new Decimal(penaltyDelta);
  const collected = round2(Decimal.min(currentDec, targetPenalty));
  const nextDelta = round2(Decimal.max(0, currentDec.minus(collected)));

  if (collected > 0) {
    await tx.run(
      "UPDATE sim_user_balances SET balance = ?, updated_at = ? WHERE account_number = ? AND symbol = 'DELTA'",
      nextDelta,
      nowIso,
      freeze.target_account
    );
    await syncExchangeDeltaToOverallAccount(tx, freeze.target_account, nextDelta, -collected, note);
    if (freeze.region_id) {
      await tx.run(
        'UPDATE world_regions SET treasury_delta = treasury_delta + ?, updated_at = ? WHERE id = ?',
        collected,
        nowIso,
        freeze.region_id
      );
    }
  }

  await tx.run('UPDATE police_freezes SET penalty_collected = 1 WHERE id = ?', freeze.id);
  return collected;
}

export async function settleExpiredFreezesInTx(
  tx: DbClient,
  targetAccount?: string,
  nowIso = new Date().toISOString()
): Promise<number> {
  const expired = targetAccount
    ? await tx.all<PoliceFreezeRow>(
        "SELECT * FROM police_freezes WHERE status = 'ACTIVE' AND target_account = ? AND expires_at <= ?",
        targetAccount,
        nowIso
      )
    : await tx.all<PoliceFreezeRow>(
        "SELECT * FROM police_freezes WHERE status = 'ACTIVE' AND expires_at <= ?",
        nowIso
      );

  for (const fr of expired) {
    const penalty = Number(fr.penalty_delta ?? 0);
    if (penalty > 0 && fr.penalty_collected === 0) {
      await collectPenaltyInTx(tx, fr, penalty, nowIso, `Enforcement penalty settled upon freeze expiration (${fr.id})`);
    }
    await tx.run("UPDATE police_freezes SET status = 'EXPIRED' WHERE id = ?", fr.id);
    await tx.run(
      "UPDATE police_incidents SET status = 'REVIEWED', resolved_at = ? WHERE id = ? AND status = 'FROZEN'",
      nowIso,
      fr.incident_id
    );
  }
  return expired.length;
}

export async function getActiveFreezeForUser(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string
): Promise<ActiveFreezeSummary | null> {
  const db = asDbClient(dbOrClient);
  const nowIso = new Date().toISOString();
  await settleExpiredFreezesInTx(db, accountNumber, nowIso);
  const row = await db.get<PoliceFreezeRow>(
    "SELECT * FROM police_freezes WHERE target_account = ? AND status = 'ACTIVE' ORDER BY expires_at DESC LIMIT 1",
    accountNumber
  );
  if (!row) return null;
  return {
    id: row.id,
    incidentId: row.incident_id,
    targetAccount: row.target_account,
    regionId: row.region_id,
    frozenBy: row.frozen_by,
    reason: row.reason,
    initialDays: Number(row.initial_days),
    extensionDays: Number(row.extension_days),
    totalDays: Number(row.total_days),
    startedAt: row.started_at,
    expiresAt: row.expires_at,
    penaltyDelta: Number(row.penalty_delta ?? 0),
    status: row.status,
  };
}

export async function assertFundsNotFrozen(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string
): Promise<void> {
  const freeze = await getActiveFreezeForUser(dbOrClient, accountNumber);
  if (freeze) {
    const until = new Date(freeze.expiresAt).toLocaleString();
    throw new Error(
      `Your funds are frozen until ${until}. You cannot spend or transfer funds while frozen.`
    );
  }
}

export async function createPoliceIncident(
  dbOrClient: DbClient | DatabaseSync,
  params: {
    suspectAccount: string;
    regionId?: string | null;
    mayorAccount?: string | null;
    incidentType: 'BRIBE_PAYMENT' | 'BRIBE_OFFER' | 'DISCRETIONARY_FREEZE' | 'OTHER_ILLEGAL';
    currency?: string | null;
    amount?: number | null;
    summary: string;
    status?: 'OPEN' | 'FROZEN';
  }
): Promise<PoliceIncidentRow> {
  const db = asDbClient(dbOrClient);
  const now = new Date().toISOString();
  const userRow = await db.get<{ class_id: string | null }>(
    'SELECT class_id FROM users WHERE account_number = ?',
    params.suspectAccount
  );
  const id = `inc-${crypto.randomUUID()}`;
  const status = params.status ?? 'OPEN';
  await db.run(
    `INSERT INTO police_incidents (
      id, class_id, suspect_account, region_id, mayor_account,
      incident_type, currency, amount, summary, status, created_at, resolved_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    id,
    userRow?.class_id ?? null,
    params.suspectAccount,
    params.regionId ?? null,
    params.mayorAccount ?? null,
    params.incidentType,
    params.currency ?? null,
    params.amount !== undefined && params.amount !== null ? round2(params.amount) : null,
    params.summary,
    status,
    now
  );
  return (await db.get<PoliceIncidentRow>('SELECT * FROM police_incidents WHERE id = ?', id))!;
}

async function canActorActAsPolice(db: DbClient, actor: MinimalActor): Promise<boolean> {
  if (actor.role === 'admin') return true;
  const policeClasses = await getUserPoliceClassIds(db, actor.account_number);
  return policeClasses.length > 0;
}

export async function createPoliceFreeze(
  dbOrClient: DbClient | DatabaseSync,
  actor: MinimalActor,
  params: {
    targetAccount: string;
    incidentId?: string | null;
    days: number;
    reason?: string;
  }
): Promise<{ freeze: PoliceFreezeRow; incident: PoliceIncidentRow }> {
  const db = asDbClient(dbOrClient);
  const allowed = await canActorActAsPolice(db, actor);
  if (!allowed) {
    throw new Error('Only the assigned Police Officer or Admin can freeze account funds.');
  }

  const days = Math.trunc(Number(params.days));
  if (!Number.isInteger(days) || days < 1 || days > 3) {
    throw new Error('Initial freeze duration must be between 1 and 3 days.');
  }

  const targetAccount = String(params.targetAccount ?? '').trim();
  if (!targetAccount) throw new Error('Target account number is required.');

  const targetUser = await db.get<{ account_number: string; role: UserRole; class_id: string | null }>(
    'SELECT account_number, role, class_id FROM users WHERE account_number = ?',
    targetAccount
  );
  if (!targetUser) throw new Error(`Account #${targetAccount} not found.`);
  if (targetUser.role === 'admin') throw new Error('Admin accounts cannot be frozen.');

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const expiresIso = new Date(nowMs + days * DAY_MS).toISOString();
  const reason = String(params.reason ?? '').trim();

  return db.transaction(async (tx) => {
    let incident: PoliceIncidentRow | undefined;

    if (params.incidentId) {
      incident = await tx.get<PoliceIncidentRow>(
        'SELECT * FROM police_incidents WHERE id = ?',
        String(params.incidentId)
      );
      if (!incident) throw new Error('Incident not found.');
      if (incident.suspect_account !== targetAccount) {
        throw new Error('Target account does not match the incident suspect.');
      }
      const existingFreeze = await tx.get<{ id: string }>(
        'SELECT id FROM police_freezes WHERE incident_id = ?',
        incident.id
      );
      if (existingFreeze) {
        throw new Error(
          'Funds have already been frozen for this event. Police cannot freeze funds twice for the same incident.'
        );
      }
      await tx.run("UPDATE police_incidents SET status = 'FROZEN' WHERE id = ?", incident.id);
      incident = (await tx.get<PoliceIncidentRow>('SELECT * FROM police_incidents WHERE id = ?', incident.id))!;
    } else {
      incident = await createPoliceIncident(tx, {
        suspectAccount: targetAccount,
        incidentType: 'DISCRETIONARY_FREEZE',
        summary: reason || `Discretionary ${days}-day freeze initiated by Police (#${actor.account_number}).`,
        status: 'FROZEN',
      });
    }

    const freezeId = `frz-${crypto.randomUUID()}`;
    await tx.run(
      `INSERT INTO police_freezes (
        id, incident_id, target_account, region_id, frozen_by, reason,
        initial_days, extension_days, total_days, started_at, expires_at,
        extended_by, extended_at, penalty_delta, penalty_currency, penalty_assessed_by,
        penalty_collected, status, unfrozen_by, unfrozen_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, NULL, NULL, 0, 'DELTA', NULL, 0, 'ACTIVE', NULL, NULL, ?)`,
      freezeId,
      incident.id,
      targetAccount,
      incident.region_id ?? null,
      actor.account_number,
      reason,
      days,
      days,
      nowIso,
      expiresIso,
      nowIso
    );

    const freeze = (await tx.get<PoliceFreezeRow>('SELECT * FROM police_freezes WHERE id = ?', freezeId))!;
    return { freeze, incident };
  });
}

export async function extendAndPenalizeFreeze(
  dbOrClient: DbClient | DatabaseSync,
  actor: MinimalActor,
  freezeId: string,
  params: {
    extensionDays?: number;
    penaltyDelta?: number;
    unfreezeNow?: boolean;
  }
): Promise<{ freeze: PoliceFreezeRow; penaltyCollectedDelta: number }> {
  if (actor.role !== 'mayor' && actor.role !== 'teacher' && actor.role !== 'admin') {
    throw new Error('Only a Mayor, Teacher, or Admin can extend a freeze or assess a penalty.');
  }

  const db = asDbClient(dbOrClient);
  const nowIso = new Date().toISOString();

  return db.transaction(async (tx) => {
    const existing = await tx.get<PoliceFreezeRow>('SELECT * FROM police_freezes WHERE id = ?', freezeId);
    if (!existing) throw new Error('Freeze record not found.');
    if (existing.status !== 'ACTIVE') {
      throw new Error(`This freeze is already ${existing.status.toLowerCase()}.`);
    }

    if (actor.role === 'mayor' && existing.region_id) {
      const mayorRegion = await getMayorRegionId(tx, actor.account_number);
      if (mayorRegion && mayorRegion !== existing.region_id) {
        throw new Error('Mayors can only manage freezes within their own region.');
      }
    }

    const addDays = params.extensionDays !== undefined ? Math.trunc(Number(params.extensionDays)) : 0;
    if (!Number.isInteger(addDays) || addDays < 0 || addDays > 4) {
      throw new Error('Extension must be between 0 and 4 days.');
    }

    const nextExtDays = Number(existing.extension_days) + addDays;
    const nextTotalDays = Number(existing.initial_days) + nextExtDays;
    if (nextExtDays > 4 || nextTotalDays > 7) {
      throw new Error('Maximum freeze duration for a single event is 7 days total (up to 4 extension days).');
    }

    let nextPenalty = Number(existing.penalty_delta ?? 0);
    let penaltyAssessedBy = existing.penalty_assessed_by;
    if (params.penaltyDelta !== undefined) {
      const parsed = Number(params.penaltyDelta);
      if (!Number.isFinite(parsed) || parsed < 0) {
        throw new Error('Penalty must be zero or positive.');
      }
      nextPenalty = round2(parsed);
      penaltyAssessedBy = actor.account_number;
    }

    const nextExpiresAt = new Date(Date.parse(existing.started_at) + nextTotalDays * DAY_MS).toISOString();
    const extendedBy = addDays > 0 ? actor.account_number : existing.extended_by;
    const extendedAt = addDays > 0 ? nowIso : existing.extended_at;

    await tx.run(
      `UPDATE police_freezes
       SET extension_days = ?, total_days = ?, expires_at = ?,
           extended_by = ?, extended_at = ?, penalty_delta = ?, penalty_assessed_by = ?
       WHERE id = ?`,
      nextExtDays,
      nextTotalDays,
      nextExpiresAt,
      extendedBy,
      extendedAt,
      nextPenalty,
      penaltyAssessedBy,
      freezeId
    );

    let penaltyCollectedDelta = 0;
    if (params.unfreezeNow) {
      const refreshed = (await tx.get<PoliceFreezeRow>('SELECT * FROM police_freezes WHERE id = ?', freezeId))!;
      if (nextPenalty > 0 && refreshed.penalty_collected === 0) {
        penaltyCollectedDelta = await collectPenaltyInTx(
          tx,
          refreshed,
          nextPenalty,
          nowIso,
          `Penalty assessed before unfreezing account #${existing.target_account} by #${actor.account_number}`
        );
      }
      await tx.run(
        "UPDATE police_freezes SET status = 'UNFROZEN', unfrozen_by = ?, unfrozen_at = ? WHERE id = ?",
        actor.account_number,
        nowIso,
        freezeId
      );
      await tx.run(
        "UPDATE police_incidents SET status = 'REVIEWED', resolved_at = ? WHERE id = ?",
        nowIso,
        existing.incident_id
      );
    }

    const freeze = (await tx.get<PoliceFreezeRow>('SELECT * FROM police_freezes WHERE id = ?', freezeId))!;
    return { freeze, penaltyCollectedDelta };
  });
}

export async function unfreezeByPolice(
  dbOrClient: DbClient | DatabaseSync,
  actor: MinimalActor,
  freezeId: string
): Promise<PoliceFreezeRow> {
  const db = asDbClient(dbOrClient);
  const allowed = await canActorActAsPolice(db, actor);
  if (!allowed) {
    throw new Error('Only the assigned Police Officer, Mayor, Teacher, or Admin can unfreeze.');
  }
  const nowIso = new Date().toISOString();
  return db.transaction(async (tx) => {
    const existing = await tx.get<PoliceFreezeRow>('SELECT * FROM police_freezes WHERE id = ?', freezeId);
    if (!existing) throw new Error('Freeze record not found.');
    if (existing.status !== 'ACTIVE') throw new Error(`This freeze is already ${existing.status.toLowerCase()}.`);
    if (Number(existing.penalty_delta ?? 0) > 0) {
      throw new Error('A penalty has been assessed on this freeze. Only a Mayor, Teacher, or Admin can finalize and unfreeze it.');
    }
    await tx.run(
      "UPDATE police_freezes SET status = 'UNFROZEN', unfrozen_by = ?, unfrozen_at = ? WHERE id = ?",
      actor.account_number,
      nowIso,
      freezeId
    );
    await tx.run(
      "UPDATE police_incidents SET status = 'REVIEWED', resolved_at = ? WHERE id = ?",
      nowIso,
      existing.incident_id
    );
    return (await tx.get<PoliceFreezeRow>('SELECT * FROM police_freezes WHERE id = ?', freezeId))!;
  });
}

export async function dismissPoliceIncident(
  dbOrClient: DbClient | DatabaseSync,
  actor: MinimalActor,
  incidentId: string
): Promise<PoliceIncidentRow> {
  const db = asDbClient(dbOrClient);
  const isPolice = await canActorActAsPolice(db, actor);
  if (!isPolice && actor.role !== 'mayor' && actor.role !== 'teacher') {
    throw new Error('Permission denied.');
  }
  const inc = await db.get<PoliceIncidentRow>('SELECT * FROM police_incidents WHERE id = ?', incidentId);
  if (!inc) throw new Error('Incident not found.');
  if (inc.status !== 'OPEN') throw new Error(`Only open incidents can be dismissed (currently ${inc.status}).`);
  const nowIso = new Date().toISOString();
  await db.run("UPDATE police_incidents SET status = 'DISMISSED', resolved_at = ? WHERE id = ?", nowIso, incidentId);
  return (await db.get<PoliceIncidentRow>('SELECT * FROM police_incidents WHERE id = ?', incidentId))!;
}

export async function getPoliceDashboardData(
  dbOrClient: DbClient | DatabaseSync,
  actor: MinimalActor
) {
  const db = asDbClient(dbOrClient);
  const policeClassIds = await getUserPoliceClassIds(db, actor.account_number);
  const isPolice = policeClassIds.length > 0;
  const isMayor = actor.role === 'mayor';
  const isTeacher = actor.role === 'teacher';
  const isAdmin = actor.role === 'admin';

  if (!isAdmin && !isTeacher && !isMayor && !isPolice) {
    throw new Error('Access restricted to the Police Officer, Mayor, Teacher, or Admin.');
  }

  await settleExpiredFreezesInTx(db, undefined, new Date().toISOString());

  const allIncidents = await db.all<PoliceIncidentRow>(
    'SELECT * FROM police_incidents ORDER BY created_at DESC LIMIT 200'
  );
  const allFreezes = await db.all<PoliceFreezeRow>(
    'SELECT * FROM police_freezes ORDER BY created_at DESC LIMIT 200'
  );
  const freezeByIncident = new Map(allFreezes.map((f) => [f.incident_id, f]));

  const mayorRegionId = isMayor ? await getMayorRegionId(db, actor.account_number) : null;
  const classRows = isAdmin
    ? await db.all<{ id: string; name: string; teacher_account_number: string; police_account_number: string | null }>(
        'SELECT id, name, teacher_account_number, police_account_number FROM classes ORDER BY name ASC'
      )
    : isTeacher
      ? await db.all<{ id: string; name: string; teacher_account_number: string; police_account_number: string | null }>(
          'SELECT id, name, teacher_account_number, police_account_number FROM classes WHERE teacher_account_number = ? ORDER BY name ASC',
          actor.account_number
        )
      : [];

  const teacherClassIds = new Set(classRows.map((c) => c.id));
  const policeClassIdSet = new Set(policeClassIds);

  const visibleIncidents = allIncidents.filter((inc) => {
    if (isAdmin) return true;
    if (isMayor) return !mayorRegionId || inc.region_id === mayorRegionId || inc.region_id === null;
    if (isTeacher) return !inc.class_id || teacherClassIds.has(inc.class_id);
    if (isPolice) return !inc.class_id || policeClassIdSet.has(inc.class_id);
    return false;
  });

  const visibleIncidentIds = new Set(visibleIncidents.map((i) => i.id));
  const visibleFreezes = allFreezes.filter((f) => isAdmin || visibleIncidentIds.has(f.incident_id));

  return {
    canActAsPolice: isAdmin || isPolice,
    canExtendAndPenalize: isAdmin || isTeacher || isMayor,
    mayorRegionId,
    incidents: visibleIncidents.map((inc) => ({
      ...inc,
      hasFreeze: freezeByIncident.has(inc.id),
      freezeId: freezeByIncident.get(inc.id)?.id ?? null,
    })),
    freezes: visibleFreezes,
    classes: classRows,
  };
}
