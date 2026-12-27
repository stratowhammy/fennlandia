import type { Express, NextFunction, Request, Response } from 'express';
import type { DbClient } from './dbAdapter';
import type { UserRole } from './db';
import {
  getAdminMayorsOverview,
  getRegionMayorPublicState,
  interactWithMayor,
  payMayor,
  setDeepSeekConfig,
  updateAdminMayor,
} from './mayorAi';
import {
  createPoliceFreeze,
  dismissPoliceIncident,
  extendAndPenalizeFreeze,
  getPoliceDashboardData,
  unfreezeByPolice,
} from './police';

interface AuthedReq extends Request {
  user?: { account_number: string; role: UserRole; class_id?: string | null };
}

type AuthMiddleware = (req: Request, res: Response, next: NextFunction) => void;
type RoleMiddleware = (...roles: UserRole[]) => AuthMiddleware;

export function mountGovernanceRoutes(
  app: Express,
  db: DbClient,
  requireAuth: AuthMiddleware,
  requireRole: RoleMiddleware
) {
  // ---- Class Police Officer Assignment (Teacher or Admin) ----
  app.put('/api/classes/:classId/police', requireAuth, requireRole('teacher', 'admin'), async (req: AuthedReq, res) => {
    try {
      const classId = String(req.params.classId);
      const cls = await db.get<{ id: string; teacher_account_number: string }>(
        'SELECT id, teacher_account_number FROM classes WHERE id = ?',
        classId
      );
      if (!cls) return res.status(404).json({ error: 'Class not found.' });
      if (req.user!.role === 'teacher' && cls.teacher_account_number !== req.user!.account_number) {
        return res.status(403).json({ error: 'You do not manage this class.' });
      }

      const requested = req.body?.accountNumber ? String(req.body.accountNumber).trim() : '';
      const targetAccount = requested || cls.teacher_account_number;

      if (targetAccount !== cls.teacher_account_number) {
        const student = await db.get<{ account_number: string; role: UserRole; class_id: string | null }>(
          'SELECT account_number, role, class_id FROM users WHERE account_number = ?',
          targetAccount
        );
        if (!student || student.role !== 'student' || student.class_id !== classId) {
          return res.status(400).json({ error: 'Police Officer must be the class teacher or a student in this class.' });
        }
      }

      await db.run('UPDATE classes SET police_account_number = ? WHERE id = ?', targetAccount, classId);
      return res.json({ ok: true, classId, policeAccountNumber: targetAccount });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update Police Officer.' });
    }
  });

  // ---- Regional Mayor Endpoints (Public state NEVER exposes hidden disposition stats) ----
  app.get('/api/world/regions/:regionId/mayor', requireAuth, async (req: AuthedReq, res) => {
    try {
      const data = await getRegionMayorPublicState(db, req.user!, String(req.params.regionId));
      return res.json(data);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to load mayor.' });
    }
  });

  app.post('/api/world/regions/:regionId/mayor/chat', requireAuth, async (req: AuthedReq, res) => {
    try {
      const result = await interactWithMayor(db, req.user!, String(req.params.regionId), {
        presetId: req.body?.presetId ? String(req.body.presetId) : undefined,
        message: req.body?.message !== undefined ? String(req.body.message) : undefined,
      });
      return res.json(result);
    } catch (err) {
      const typed = err as Error & { statusCode?: number; filtered?: boolean };
      return res.status(typed.statusCode ?? 400).json({
        error: typed.message || 'Mayor chat failed.',
        ...(typed.filtered ? { filtered: true } : {}),
      });
    }
  });

  app.post('/api/world/regions/:regionId/mayor/pay', requireAuth, async (req: AuthedReq, res) => {
    try {
      const result = await payMayor(db, req.user!, String(req.params.regionId), {
        currency: String(req.body?.currency ?? ''),
        amount: Number(req.body?.amount ?? 0),
        purpose: req.body?.purpose,
        note: req.body?.note ? String(req.body.note) : undefined,
      });
      return res.json(result);
    } catch (err) {
      const typed = err as Error & { statusCode?: number };
      return res.status(typed.statusCode ?? 400).json({ error: typed.message || 'Mayor payment failed.' });
    }
  });

  // ---- Admin Mayor & DeepSeek Config ----
  app.get('/api/world/admin/mayors', requireAuth, requireRole('admin'), async (_req, res) => {
    try {
      return res.json(await getAdminMayorsOverview(db));
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load mayors.' });
    }
  });

  app.put('/api/world/admin/ai-config', requireAuth, requireRole('admin'), async (req, res) => {
    try {
      const cfg = await setDeepSeekConfig(db, {
        apiKey: typeof req.body?.apiKey === 'string' ? req.body.apiKey : undefined,
        model: typeof req.body?.model === 'string' ? req.body.model : undefined,
        clearKey: Boolean(req.body?.clearKey),
      });
      return res.json({ aiConfig: cfg });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save AI config.' });
    }
  });

  app.patch('/api/world/admin/mayors/:regionId', requireAuth, requireRole('admin'), async (req, res) => {
    try {
      const mayor = await updateAdminMayor(db, String(req.params.regionId), req.body ?? {});
      return res.json({ mayor });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update mayor.' });
    }
  });

  // ---- Police Officer & Fund Freeze Endpoints ----
  app.get('/api/police/dashboard', requireAuth, async (req: AuthedReq, res) => {
    try {
      const data = await getPoliceDashboardData(db, req.user!);
      return res.json(data);
    } catch (err) {
      return res.status(403).json({ error: err instanceof Error ? err.message : 'Access denied.' });
    }
  });

  app.post('/api/police/freezes', requireAuth, async (req: AuthedReq, res) => {
    try {
      const result = await createPoliceFreeze(db, req.user!, {
        targetAccount: String(req.body?.targetAccount ?? ''),
        incidentId: req.body?.incidentId ? String(req.body.incidentId) : null,
        days: Number(req.body?.days ?? 1),
        reason: req.body?.reason ? String(req.body.reason) : '',
      });
      return res.status(201).json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Could not freeze funds.' });
    }
  });

  app.post('/api/police/freezes/:freezeId/extend', requireAuth, async (req: AuthedReq, res) => {
    try {
      if (req.user!.role !== 'mayor' && req.user!.role !== 'teacher' && req.user!.role !== 'admin') {
        return res.status(403).json({ error: 'Only a Mayor, Teacher, or Admin can extend a freeze or assess a penalty.' });
      }
      const result = await extendAndPenalizeFreeze(db, req.user!, String(req.params.freezeId), {
        extensionDays: req.body?.extensionDays !== undefined ? Number(req.body.extensionDays) : undefined,
        penaltyDelta: req.body?.penaltyDelta !== undefined ? Number(req.body.penaltyDelta) : undefined,
        unfreezeNow: Boolean(req.body?.unfreezeNow),
      });
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Could not extend freeze.' });
    }
  });

  app.post('/api/police/freezes/:freezeId/unfreeze', requireAuth, async (req: AuthedReq, res) => {
    try {
      if (req.user!.role === 'mayor' || req.user!.role === 'teacher' || req.user!.role === 'admin') {
        const result = await extendAndPenalizeFreeze(db, req.user!, String(req.params.freezeId), {
          penaltyDelta: req.body?.penaltyDelta !== undefined ? Number(req.body.penaltyDelta) : undefined,
          unfreezeNow: true,
        });
        return res.json(result);
      }
      const freeze = await unfreezeByPolice(db, req.user!, String(req.params.freezeId));
      return res.json({ freeze, penaltyCollectedDelta: 0 });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Could not unfreeze account.' });
    }
  });

  app.post('/api/police/incidents/:incidentId/dismiss', requireAuth, async (req: AuthedReq, res) => {
    try {
      const incident = await dismissPoliceIncident(db, req.user!, String(req.params.incidentId));
      return res.json({ incident });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Could not dismiss incident.' });
    }
  });
}
