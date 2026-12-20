import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createApp } from './app';
import { createDatabase } from './db';
import { tickAuctions } from './market';

const PORT = Number(process.env.PORT ?? 3001);
const HOST = process.env.HOST ?? '0.0.0.0';
const db = createDatabase();
const app = createApp(db);

// Run 1-second auction ticker for 30s +5% auto-bids and 10m auto-close
setInterval(() => {
  try {
    tickAuctions(db);
  } catch (err) {
    console.error('Auction ticker error:', err);
  }
}, 1000);

// Serve built frontend in production when dist/ exists
const distDir = path.join(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^\/(?!api).*/, (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, HOST, () => {
  console.log(`Platform API server listening on http://${HOST}:${PORT}`);
  console.log('Default seeded accounts (change passwords after login):');
  console.log('  Admin:   900001 / Admin2026');
  console.log('  Teacher: 800001 / Teach2026');
});
