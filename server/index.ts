import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createApp } from './app';
import {
  closeDatabase,
  createDatabaseClient,
  purgeExpiredClassNotes,
  resolveDatabasePath,
} from './db';
import { tickAuctions } from './market';
import { advanceSimTick, processPrvQueueAndOhmUnlocks, simulateLiveMarketPulse } from './marketSim';

const PORT = Number(process.env.PORT ?? 3001);
const HOST = process.env.HOST ?? '0.0.0.0';

async function main() {
  const db = await createDatabaseClient();
  const app = createApp(db);

  // Purge any classes whose notes expiration date has already passed
  try {
    const initialPurge = await purgeExpiredClassNotes(db);
    if (initialPurge.archivedClassIds.length > 0) {
      console.log(
        `Archived ${initialPurge.archivedClassIds.length} expired class(es) and purged ${initialPurge.deletedSubmissions} note submission(s).`
      );
    }
  } catch (err) {
    console.error('Initial notes expiration sweep error:', err);
  }

  // Run 1-second auction ticker for 30s +5% auto-bids and 10m auto-close
  let ticking = false;
  const auctionTimer = setInterval(() => {
    if (ticking) return;
    ticking = true;
    tickAuctions(db)
      .catch((err) => console.error('Auction ticker error:', err))
      .finally(() => {
        ticking = false;
      });
  }, 1000);

  // Run 60-second class notes expiration & auto-archive sweep
  let purging = false;
  const expirationTimer = setInterval(() => {
    if (purging) return;
    purging = true;
    purgeExpiredClassNotes(db)
      .then((res) => {
        if (res.archivedClassIds.length > 0) {
          console.log(
            `Auto-archived ${res.archivedClassIds.length} class(es) and purged ${res.deletedSubmissions} expired note submission(s).`
          );
        }
      })
      .catch((err) => console.error('Notes expiration sweep error:', err))
      .finally(() => {
        purging = false;
      });
  }, 60_000);

  // Run 60-second PRV queue / OHM unlock sweep and 15-minute market sim tick
  let simQueueRunning = false;
  const simQueueTimer = setInterval(() => {
    if (simQueueRunning) return;
    simQueueRunning = true;
    processPrvQueueAndOhmUnlocks(db)
      .catch((err) => console.error('Market sim queue sweep error:', err))
      .finally(() => {
        simQueueRunning = false;
      });
  }, 60_000);

  let simTickRunning = false;
  const simTickTimer = setInterval(() => {
    if (simTickRunning) return;
    simTickRunning = true;
    advanceSimTick(db)
      .catch((err) => console.error('Market sim tick error:', err))
      .finally(() => {
        simTickRunning = false;
      });
  }, 15 * 60_000);

  // Warm up live exchange tape on startup, then stream real-time market pulses every 3.5s
  simulateLiveMarketPulse(db, { count: 4 }).catch((err) =>
    console.error('Initial market pulse error:', err)
  );
  let simPulseRunning = false;
  const simPulseTimer = setInterval(() => {
    if (simPulseRunning) return;
    simPulseRunning = true;
    simulateLiveMarketPulse(db)
      .catch((err) => console.error('Market pulse error:', err))
      .finally(() => {
        simPulseRunning = false;
      });
  }, 3500);

  // Serve built frontend in production when dist/ exists
  const distDir = path.join(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^\/(?!api).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, HOST, async () => {
    const row = await db.get<{ c: number | string }>('SELECT COUNT(*) as c FROM users');
    const userCount = Number(row?.c ?? 0);
    console.log(`Platform API server listening on http://${HOST}:${PORT}`);
    if (db.dialect === 'postgres') {
      console.log(`Database: PostgreSQL connected (${userCount} accounts loaded)`);
    } else {
      console.log(`Database file: ${resolveDatabasePath()} (${userCount} accounts loaded)`);
      if (!process.env.DB_PATH && (process.env.NODE_ENV === 'production' || process.env.APP_URL || process.env.DIGITALOCEAN_APP_ID)) {
        console.warn(
          'WARNING: Storing accounts in a local SQLite file (data/platform.sqlite) inside a container. ' +
          'Set DATABASE_URL to use PostgreSQL for persistent storage across deploys.'
        );
      }
    }
    if (userCount <= 2) {
      console.log('Default seeded accounts (change passwords after login):');
      console.log('  Admin:   900001 / Admin2026');
      console.log('  Teacher: 800001 / Teach2026');
    }
  });

  let shuttingDown = false;
  function gracefulShutdown(signal: string) {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}; closing database and shutting down...`);
    clearInterval(auctionTimer);
    clearInterval(expirationTimer);
    clearInterval(simQueueTimer);
    clearInterval(simTickTimer);
    clearInterval(simPulseTimer);
    server.close(() => {
      db.close().finally(() => process.exit(0));
    });
    setTimeout(() => {
      db.close().finally(() => process.exit(0));
    }, 5000).unref();
  }

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

// Keep closeDatabase import referenced for backwards compatibility if needed
void closeDatabase;

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
