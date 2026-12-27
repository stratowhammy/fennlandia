import fs from 'node:fs';
import path from 'node:path';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import type { DbClient } from './dbAdapter';
import type { UserRole } from './db';
import {
  buildWorldMapSnapshot,
  collectRegionalCycle,
  deleteProperty,
  getServerWorldMapBackup,
  getWorldMapState,
  listServerWorldMapBackups,
  paintTerrainBatch,
  plopBuilding,
  purchaseProperty,
  restoreWorldMapFromSnapshot,
  saveServerWorldMapBackup,
  seedStarterCityLayout,
  setPropertyListing,
  updateProperty,
  updateRegionGovernance,
} from './worldMap';

interface AuthedReq extends Request {
  user?: { account_number: string; role: UserRole };
}

type AuthMiddleware = (req: Request, res: Response, next: NextFunction) => void;
type RoleMiddleware = (...roles: UserRole[]) => AuthMiddleware;

export function mountWorldMapRoutes(
  app: Express,
  db: DbClient,
  requireAuth: AuthMiddleware,
  requireRole: RoleMiddleware
) {
  app.get('/api/world', requireAuth, async (req: AuthedReq, res) => {
    try {
      const state = await getWorldMapState(db, req.user!.account_number);
      return res.json(state);
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load world map.' });
    }
  });

  // Serves local runtime data/SC2000.DAT (gitignored) so all users render authentic SC2K sprites
  const sc2kAssetPath = () => path.resolve(process.cwd(), 'data', 'SC2000.DAT');

  app.get('/api/world/sc2k-assets', requireAuth, (_req, res) => {
    const filePath = sc2kAssetPath();
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ available: false });
    }
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.sendFile(filePath);
  });

  app.post(
    '/api/world/admin/sc2k-assets',
    requireAuth,
    requireRole('admin'),
    express.raw({ type: 'application/octet-stream', limit: '8mb' }),
    (req, res) => {
      try {
        const body = req.body as Buffer | undefined;
        if (!body || !Buffer.isBuffer(body) || body.length < 64) {
          return res.status(400).json({ error: 'Invalid SC2000.DAT binary payload.' });
        }
        const filePath = sc2kAssetPath();
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, body);
        return res.json({ ok: true, bytes: body.length });
      } catch (err) {
        return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save SC2000.DAT.' });
      }
    }
  );

  app.post('/api/world/properties/:propertyId/buy', requireAuth, async (req: AuthedReq, res) => {
    try {
      const result = await purchaseProperty(db, req.user!.account_number, String(req.params.propertyId));
      return res.status(200).json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Purchase failed.' });
    }
  });

  app.patch('/api/world/properties/:propertyId/listing', requireAuth, async (req: AuthedReq, res) => {
    try {
      const forSale = Boolean(req.body?.forSale);
      const askingPriceDelta =
        req.body?.askingPriceDelta !== undefined && req.body?.askingPriceDelta !== null
          ? Number(req.body.askingPriceDelta)
          : undefined;
      const property = await setPropertyListing(
        db,
        req.user!.account_number,
        String(req.params.propertyId),
        forSale,
        askingPriceDelta
      );
      return res.json({ property });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Listing update failed.' });
    }
  });

  // Admin-only world map editor endpoints
  app.patch('/api/world/admin/regions/:regionId', requireAuth, requireRole('admin'), async (req, res) => {
    try {
      const region = await updateRegionGovernance(db, String(req.params.regionId), req.body ?? {});
      return res.json({ region });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Region update failed.' });
    }
  });

  app.post('/api/world/admin/regions/:regionId/starter', requireAuth, requireRole('admin'), async (req, res) => {
    try {
      const result = await seedStarterCityLayout(db, String(req.params.regionId));
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Starter city generation failed.' });
    }
  });

  app.post('/api/world/admin/regions/:regionId/collect-cycle', requireAuth, requireRole('admin'), async (req, res) => {
    try {
      const result = await collectRegionalCycle(db, String(req.params.regionId));
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Cycle settlement failed.' });
    }
  });

  app.post('/api/world/admin/terrain', requireAuth, requireRole('admin'), async (req, res) => {
    try {
      const result = await paintTerrainBatch(db, req.body?.tiles ?? []);
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Terrain update failed.' });
    }
  });

  app.post('/api/world/admin/buildings', requireAuth, requireRole('admin'), async (req, res) => {
    try {
      const property = await plopBuilding(db, {
        opensc2kTileId: Number(req.body?.opensc2kTileId),
        x: Number(req.body?.x),
        y: Number(req.body?.y),
        customName: req.body?.customName,
        purchasePriceDelta:
          req.body?.purchasePriceDelta !== undefined && req.body?.purchasePriceDelta !== null && req.body?.purchasePriceDelta !== ''
            ? Number(req.body.purchasePriceDelta)
            : undefined,
        baseYieldDelta:
          req.body?.baseYieldDelta !== undefined && req.body?.baseYieldDelta !== null && req.body?.baseYieldDelta !== ''
            ? Number(req.body.baseYieldDelta)
            : undefined,
        forSale: req.body?.forSale !== undefined ? Boolean(req.body.forSale) : undefined,
        forceReplace: Boolean(req.body?.forceReplace),
      });
      return res.status(201).json({ property });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Building placement failed.' });
    }
  });

  app.patch('/api/world/admin/properties/:propertyId', requireAuth, requireRole('admin'), async (req, res) => {
    try {
      const property = await updateProperty(db, String(req.params.propertyId), {
        customName: req.body?.customName,
        purchasePriceDelta:
          req.body?.purchasePriceDelta !== undefined ? Number(req.body.purchasePriceDelta) : undefined,
        baseYieldDelta:
          req.body?.baseYieldDelta !== undefined ? Number(req.body.baseYieldDelta) : undefined,
        customPriceLocked:
          req.body?.customPriceLocked !== undefined ? Boolean(req.body.customPriceLocked) : undefined,
        forSale: req.body?.forSale !== undefined ? Boolean(req.body.forSale) : undefined,
        ownerAccount: req.body?.ownerAccount,
      });
      return res.json({ property });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Property update failed.' });
    }
  });

  app.delete('/api/world/admin/properties/:propertyId', requireAuth, requireRole('admin'), async (req, res) => {
    try {
      const result = await deleteProperty(db, String(req.params.propertyId));
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Property deletion failed.' });
    }
  });

  // ---- Admin World Map Backups, Export & Identical Restore ----
  app.get('/api/world/admin/backups', requireAuth, requireRole('admin'), async (_req, res) => {
    try {
      const backups = await listServerWorldMapBackups(db);
      return res.json({ backups });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to list backups.' });
    }
  });

  app.post('/api/world/admin/backups', requireAuth, requireRole('admin'), async (req: AuthedReq, res) => {
    try {
      const label = typeof req.body?.label === 'string' ? req.body.label : undefined;
      const result = await saveServerWorldMapBackup(db, req.user!.account_number, label);
      return res.status(201).json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save backup.' });
    }
  });

  app.get('/api/world/admin/backups/export', requireAuth, requireRole('admin'), async (req: AuthedReq, res) => {
    try {
      const label = typeof req.query?.label === 'string' ? req.query.label : undefined;
      const snapshot = await buildWorldMapSnapshot(db, req.user!.account_number, label);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="fennlandia-world-map-backup.json"');
      return res.send(JSON.stringify(snapshot, null, 2));
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to export backup.' });
    }
  });

  app.get('/api/world/admin/backups/:backupId/download', requireAuth, requireRole('admin'), async (req, res) => {
    try {
      const found = await getServerWorldMapBackup(db, String(req.params.backupId));
      if (!found) return res.status(404).json({ error: 'Backup not found.' });
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="fennlandia-world-map-${found.meta.id.slice(0, 12)}.json"`
      );
      return res.send(JSON.stringify(found.snapshot, null, 2));
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to download backup.' });
    }
  });

  app.post('/api/world/admin/backups/:backupId/restore', requireAuth, requireRole('admin'), async (req: AuthedReq, res) => {
    try {
      const found = await getServerWorldMapBackup(db, String(req.params.backupId));
      if (!found) return res.status(404).json({ error: 'Backup not found.' });
      const result = await restoreWorldMapFromSnapshot(db, found.snapshot, req.user!.account_number);
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Restore failed.' });
    }
  });

  app.post(
    '/api/world/admin/backups/restore-upload',
    requireAuth,
    requireRole('admin'),
    express.json({ limit: '10mb' }),
    async (req: AuthedReq, res) => {
      try {
        const candidate =
          req.body && typeof req.body === 'object' && 'snapshot' in req.body
            ? (req.body as { snapshot: unknown }).snapshot
            : req.body;
        const result = await restoreWorldMapFromSnapshot(db, candidate, req.user!.account_number);
        return res.json(result);
      } catch (err) {
        return res.status(400).json({ error: err instanceof Error ? err.message : 'Upload restore failed.' });
      }
    }
  );
}
