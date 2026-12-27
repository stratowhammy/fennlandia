import http from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { closeDatabase, createDatabase } from '../../server/db';

describe('World Map Backups, Export & Identical Restore', () => {
  let db: DatabaseSync;
  let srv: { url: string; close: () => Promise<void> };

  beforeEach(async () => {
    db = createDatabase(':memory:');
    const app = createApp(db);
    srv = await new Promise((resolve) => {
      const server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        resolve({
          url: `http://127.0.0.1:${addr.port}`,
          close: () => new Promise<void>((res) => server.close(() => res())),
        });
      });
    });
  });

  afterEach(async () => {
    await srv.close();
    closeDatabase(db);
  });

  async function req(path: string, init: RequestInit = {}) {
    const res = await fetch(`${srv.url}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
    const text = await res.text();
    let data: any = {};
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
    return { status: res.status, data, text };
  }

  async function login(accountNumber: string, password: string) {
    const { data } = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ accountNumber, password }),
    });
    return data.token as string;
  }

  it('retains only the 5 most recent server backups, exports JSON, restores identically, and rejects tampered files', async () => {
    const adminAuth = { Authorization: `Bearer ${await login('900001', 'Admin2026')}` };
    const teacherAuth = { Authorization: `Bearer ${await login('800001', 'Teach2026')}` };

    const gen = await req('/api/classes/cls-starter-1/accounts', {
      method: 'POST',
      headers: teacherAuth,
      body: JSON.stringify({ count: 1 }),
    });
    const [student] = gen.data.createdAccounts;
    const studentAuth = { Authorization: `Bearer ${await login(student.accountNumber, student.password)}` };

    await req('/api/admin/sim/grant', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ accountNumber: student.accountNumber, symbol: 'DELTA', amount: 2000 }),
    });

    // Customize Region 1, paint terrain/park/elevation, plop buildings, and have student buy one
    await req('/api/world/admin/regions/region-1', {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ name: 'SavedHaven', salesTaxRate: 4.5, defaultHousePrice: 180 }),
    });
    await req('/api/world/admin/terrain', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({
        tiles: [
          { x: 4, y: 4, terrainType: 'park', opensc2kTileId: 13, elevation: 2 },
          { x: 5, y: 4, terrainType: 'road', opensc2kTileId: 29 },
        ],
      }),
    });
    const h1 = await req('/api/world/admin/buildings', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ opensc2kTileId: 116, x: 4, y: 5, customName: 'Original Family House', purchasePriceDelta: 222, forSale: true }),
    });
    const b1 = await req('/api/world/admin/buildings', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ opensc2kTileId: 148, x: 8, y: 5, customName: 'Corner Plaza', purchasePriceDelta: 555, forSale: true }),
    });

    const buyRes = await req(`/api/world/properties/${h1.data.property.id}/buy`, {
      method: 'POST',
      headers: studentAuth,
    });
    expect(buyRes.status).toBe(200);

    const beforeState = await req('/api/world', { headers: adminAuth });

    // Export physical backup JSON
    const exportRes = await req('/api/world/admin/backups/export?label=Golden', { headers: adminAuth });
    expect(exportRes.status).toBe(200);
    const exportedSnapshot = exportRes.data;
    expect(exportedSnapshot.format).toBe('fennlandia-world-map-backup');
    expect(exportedSnapshot.sha256).toBeTruthy();

    // Save 7 consecutive server backups -> ONLY the 5 most recent must remain
    const savedIds: string[] = [];
    for (let i = 1; i <= 7; i++) {
      const s = await req('/api/world/admin/backups', {
        method: 'POST',
        headers: adminAuth,
        body: JSON.stringify({ label: `Backup #${i}` }),
      });
      expect(s.status).toBe(201);
      savedIds.push(s.data.backup.id);
    }

    const listRes = await req('/api/world/admin/backups', { headers: adminAuth });
    expect(listRes.status).toBe(200);
    expect(listRes.data.backups).toHaveLength(5);
    const labels = listRes.data.backups.map((b: { label: string }) => b.label);
    expect(labels).toContain('Backup #7');
    expect(labels).toContain('Backup #3');
    expect(labels).not.toContain('Backup #1');
    expect(labels).not.toContain('Backup #2');

    // Destroy / mutate the map completely
    await req('/api/world/admin/regions/region-1', {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ name: 'CorruptedCity', salesTaxRate: 25 }),
    });
    await req(`/api/world/admin/properties/${h1.data.property.id}`, {
      method: 'DELETE',
      headers: adminAuth,
    });
    await req(`/api/world/admin/properties/${b1.data.property.id}`, {
      method: 'DELETE',
      headers: adminAuth,
    });
    await req('/api/world/admin/buildings', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ opensc2kTileId: 189, x: 1, y: 1, customName: 'Unwanted Factory' }),
    });

    // Tampered snapshot must be rejected
    const tampered = JSON.parse(JSON.stringify(exportedSnapshot));
    tampered.data.regions[0].name = 'HackedName';
    const tamperRes = await req('/api/world/admin/backups/restore-upload', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ snapshot: tampered }),
    });
    expect(tamperRes.status).toBe(400);

    // Restore from uploaded physical JSON -> 100% identical state
    const restoreUpload = await req('/api/world/admin/backups/restore-upload', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ snapshot: exportedSnapshot }),
    });
    expect(restoreUpload.status).toBe(200);
    expect(restoreUpload.data.propertiesRestored).toBe(2);

    const afterUploadState = await req('/api/world', { headers: adminAuth });
    expect(afterUploadState.data.regions).toEqual(beforeState.data.regions);
    expect(afterUploadState.data.terrainTiles).toEqual(beforeState.data.terrainTiles);
    expect(afterUploadState.data.properties).toEqual(beforeState.data.properties);
    expect(afterUploadState.data.recentTransactions).toEqual(beforeState.data.recentTransactions);

    // Verify restoring from stored server backup ID also works identically
    await req(`/api/world/admin/properties/${b1.data.property.id}`, { method: 'DELETE', headers: adminAuth });
    const restoreServer = await req(`/api/world/admin/backups/${savedIds[6]}/restore`, {
      method: 'POST',
      headers: adminAuth,
    });
    expect(restoreServer.status).toBe(200);
    const afterServerRestore = await req('/api/world', { headers: adminAuth });
    expect(afterServerRestore.data.properties).toEqual(beforeState.data.properties);
  });
});
