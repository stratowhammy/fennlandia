import crypto from 'node:crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import type { DbClient } from './dbAdapter';
import type { UserRole } from './db';
import {
  ALL_BANK_CURRENCIES,
  METAL_CURRENCIES,
  createCustomBank,
  ensureUnifiedDeltaSynced,
  getBankEnabledCurrencies,
  getMetalReserveStatus,
  isMetalCurrency,
  isUserBankerFor,
  issueMintBatchToCirculation,
  markBillSpent,
  mergeBanks,
  mintBillSheets,
  openDepositCycle,
  originateLoan,
  processPaperWithdrawal,
  recordCoinDeposit,
  repayLoan,
  runAprAccrual,
  scanBillIntoCycle,
  selectUserPrimaryBank,
  submitDepositCycle,
  verifyDepositCycle,
  verifyPublicSerial,
  type BankRow,
} from './banking';
import {
  TRADEABLE_SYMBOLS,
  advanceSimTick,
  bridgeBankMetalToExchange,
  cancelExchangeOrder,
  closeMarginPosition,
  optInMargin,
  elmMerchantPay,
  executeSpotTrade,
  getMarketOverview,
  getPrvQuote,
  getTransparentOrderBook,
  placeExchangeOrder,
  runDailySettlement,
  simulateLiveMarketPulse,
  stakeOhm,
  submitPrvTransfer,
  unstakeOhm,
  type TradeableSymbol,
} from './marketSim';
import { creditWallet } from './market';

interface MinimalUser {
  account_number: string;
  role: UserRole;
  class_id: string | null;
}

interface AuthedReq extends Request {
  user?: MinimalUser;
}

export function mountBankingAndSimRoutes(
  app: Express,
  db: DbClient,
  requireAuth: (req: Request, res: Response, next: NextFunction) => unknown,
  requireRole: (...roles: UserRole[]) => (req: Request, res: Response, next: NextFunction) => unknown
) {
  const requireBankerOrAdmin = async (req: AuthedReq, res: Response, next: NextFunction) => {
    const user = req.user;
    if (!user) return res.status(401).json({ error: 'Not signed in.' });
    if (user.role === 'admin') return next();
    const bankId = String(req.params.bankId ?? '');
    if (await isUserBankerFor(db, user.account_number, bankId)) return next();
    return res.status(403).json({ error: 'You are not assigned as a banker for this bank.' });
  };

  // =========================================================================
  // PUBLIC / STUDENT BILL VERIFICATION (NEVER EXPOSES qr_serial / hmac / owner)
  // =========================================================================
  app.get('/api/currency/verify/:publicSerial', async (req, res) => {
    try {
      const result = await verifyPublicSerial(db, String(req.params.publicSerial));
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Verification failed.' });
    }
  });

  // =========================================================================
  // BANK LISTING & STUDENT PERSONAL BANKING
  // =========================================================================
  app.get('/api/banking/banks', requireAuth, async (_req: AuthedReq, res) => {
    const banks = await db.all<BankRow>('SELECT * FROM banks ORDER BY is_national DESC, name ASC');
    const enriched = [];
    for (const b of banks) {
      const currencies = await getBankEnabledCurrencies(db, b.id);
      const reserves = [];
      for (const m of METAL_CURRENCIES) {
        reserves.push(await getMetalReserveStatus(db, b.id, m));
      }
      const staff = await db.all<{ account_number: string; role: string; active: number }>(
        `SELECT bs.account_number, u.role, bs.active
         FROM bank_staff bs
         JOIN users u ON u.account_number = bs.account_number
         WHERE bs.bank_id = ? AND bs.active = 1
         ORDER BY bs.account_number ASC`,
        b.id
      );
      enriched.push({
        id: b.id,
        name: b.name,
        shortCode: b.short_code,
        appId: b.app_id,
        nativeCurrency: b.native_currency,
        isNational: b.is_national === 1,
        status: b.status,
        reserveMultiplier: Number(b.reserve_multiplier),
        allowCrossBankBillDeposits: b.allow_cross_bank_bill_deposits === 1,
        mergedIntoBankId: b.merged_into_bank_id,
        currencies,
        reserves,
        bankers: staff.map((s) => ({ accountNumber: s.account_number, role: s.role })),
      });
    }
    return res.json({ banks: enriched, allCurrencies: ALL_BANK_CURRENCIES });
  });

  app.post('/api/me/banking/select-bank', requireAuth, async (req: AuthedReq, res) => {
    try {
      const bankId = String(req.body?.bankId ?? '').trim();
      const result = await selectUserPrimaryBank(db, req.user!.account_number, bankId);
      return res.json({ ok: true, ...result });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Could not select bank.' });
    }
  });

  app.get('/api/me/banking', requireAuth, async (req: AuthedReq, res) => {
    const accNum = req.user!.account_number;
    await ensureUnifiedDeltaSynced(db, accNum);
    const uRow = await db.get<{ primary_bank_id: string | null }>(
      'SELECT primary_bank_id FROM users WHERE account_number = ?',
      accNum
    );
    const accounts = await db.all<Record<string, unknown>>(
      `SELECT ba.*, b.name as bank_name, b.short_code
       FROM bank_accounts ba
       JOIN banks b ON b.id = ba.bank_id
       WHERE ba.account_number = ?
       ORDER BY b.name ASC, ba.currency_code ASC`,
      accNum
    );
    const ledger = await db.all<Record<string, unknown>>(
      `SELECT le.*, b.name as bank_name
       FROM bank_ledger_entries le
       LEFT JOIN banks b ON b.id = le.bank_id
       WHERE le.account_number = ?
       ORDER BY le.created_at DESC
       LIMIT 60`,
      accNum
    );
    const loans = await db.all<Record<string, unknown>>(
      `SELECT bl.*, b.name as bank_name
       FROM bank_loans bl
       JOIN banks b ON b.id = bl.bank_id
       WHERE bl.borrower_account = ?
       ORDER BY bl.created_at DESC`,
      accNum
    );
    return res.json({
      primaryBankId: uRow?.primary_bank_id ?? null,
      accounts,
      ledger,
      loans,
    });
  });

  // =========================================================================
  // ADMIN BANK MANAGEMENT & BANKER ROLE TOGGLES (TEACHER OR STUDENT)
  // =========================================================================
  app.post('/api/admin/banks', requireAuth, requireRole('admin'), async (req: AuthedReq, res) => {
    try {
      const bank = await createCustomBank(db, {
        name: String(req.body?.name ?? ''),
        shortCode: String(req.body?.shortCode ?? ''),
        reserveMultiplier: Number(req.body?.reserveMultiplier ?? 5.0),
        allowCrossBankBillDeposits: Boolean(req.body?.allowCrossBankBillDeposits),
        enabledCurrencies: Array.isArray(req.body?.enabledCurrencies) ? req.body.enabledCurrencies : undefined,
      });
      return res.status(201).json({ bank });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Could not create bank.' });
    }
  });

  app.patch('/api/admin/banks/:bankId', requireAuth, requireRole('admin', 'teacher'), async (req: AuthedReq, res) => {
    try {
      const bankId = String(req.params.bankId);
      const bank = await db.get<BankRow>('SELECT * FROM banks WHERE id = ?', bankId);
      if (!bank) return res.status(404).json({ error: 'Bank not found.' });
      const now = new Date().toISOString();

      if (req.user!.role === 'admin') {
        const name = typeof req.body?.name === 'string' && req.body.name.trim() ? req.body.name.trim() : bank.name;
        const status = ['ACTIVE', 'SUSPENDED'].includes(req.body?.status) ? req.body.status : bank.status;
        const mult = req.body?.reserveMultiplier !== undefined ? Number(req.body.reserveMultiplier) : Number(bank.reserve_multiplier);
        if (mult < 1 || mult > 5) return res.status(400).json({ error: 'Reserve multiplier must be between 1.0 and 5.0.' });
        const cross = req.body?.allowCrossBankBillDeposits !== undefined
          ? (req.body.allowCrossBankBillDeposits ? 1 : 0)
          : bank.allow_cross_bank_bill_deposits;
        await db.run(
          'UPDATE banks SET name = ?, status = ?, reserve_multiplier = ?, allow_cross_bank_bill_deposits = ?, updated_at = ? WHERE id = ?',
          name,
          status,
          mult,
          cross,
          now,
          bankId
        );
      }

      if (Array.isArray(req.body?.enabledCurrencies)) {
        const enabledSet = new Set<string>(req.body.enabledCurrencies.map(String));
        for (const c of ALL_BANK_CURRENCIES) {
          await db.run(
            `INSERT INTO bank_enabled_currencies (bank_id, currency_code, enabled)
             VALUES (?, ?, ?)
             ON CONFLICT (bank_id, currency_code) DO UPDATE SET enabled = excluded.enabled`,
            bankId,
            c,
            enabledSet.has(c) ? 1 : 0
          );
        }
      } else if (typeof req.body?.currencyCode === 'string' && typeof req.body?.enabled === 'boolean') {
        await db.run(
          `INSERT INTO bank_enabled_currencies (bank_id, currency_code, enabled)
           VALUES (?, ?, ?)
           ON CONFLICT (bank_id, currency_code) DO UPDATE SET enabled = excluded.enabled`,
          bankId,
          req.body.currencyCode,
          req.body.enabled ? 1 : 0
        );
      }

      return res.json({ ok: true });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Could not update bank.' });
    }
  });

  // Toggle Banker role ON/OFF for any teacher (admin only) or individual student (admin or their teacher)
  app.post('/api/admin/banks/:bankId/staff', requireAuth, requireRole('admin', 'teacher'), async (req: AuthedReq, res) => {
    try {
      const bankId = String(req.params.bankId);
      const targetAccount = String(req.body?.accountNumber ?? '').trim();
      const active = req.body?.active !== false;
      const targetUser = await db.get<MinimalUser>(
        'SELECT account_number, role, class_id FROM users WHERE account_number = ?',
        targetAccount
      );
      if (!targetUser) return res.status(404).json({ error: 'Account not found.' });

      if (req.user!.role === 'teacher') {
        if (targetUser.role !== 'student') {
          return res.status(403).json({ error: 'Only admins can toggle the Banker role on teachers.' });
        }
        const cls = targetUser.class_id
          ? await db.get<{ teacher_account_number: string }>('SELECT teacher_account_number FROM classes WHERE id = ?', targetUser.class_id)
          : undefined;
        if (!cls || cls.teacher_account_number !== req.user!.account_number) {
          return res.status(403).json({ error: 'You can only assign students from your own classes as bankers.' });
        }
      }

      const now = new Date().toISOString();
      await db.run(
        `INSERT INTO bank_staff (bank_id, account_number, active, assigned_by, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (bank_id, account_number) DO UPDATE SET active = excluded.active`,
        bankId,
        targetAccount,
        active ? 1 : 0,
        req.user!.account_number,
        now
      );
      return res.json({ ok: true, bankId, accountNumber: targetAccount, active });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Could not update banker assignment.' });
    }
  });

  app.get('/api/admin/banks/candidates', requireAuth, requireRole('admin', 'teacher'), async (req: AuthedReq, res) => {
    let users: Array<{ account_number: string; role: string; class_id: string | null }>;
    if (req.user!.role === 'admin') {
      users = await db.all('SELECT account_number, role, class_id FROM users ORDER BY role DESC, account_number ASC');
    } else {
      users = await db.all(
        `SELECT u.account_number, u.role, u.class_id
         FROM users u
         JOIN classes c ON c.id = u.class_id
         WHERE c.teacher_account_number = ? AND u.role = 'student'
         ORDER BY u.account_number ASC`,
        req.user!.account_number
      );
    }
    const staffRows = await db.all<{ bank_id: string; account_number: string }>(
      'SELECT bank_id, account_number FROM bank_staff WHERE active = 1'
    );
    const byAcc = new Map<string, string[]>();
    for (const r of staffRows) {
      const list = byAcc.get(r.account_number) ?? [];
      list.push(r.bank_id);
      byAcc.set(r.account_number, list);
    }
    return res.json({
      users: users.map((u) => ({
        accountNumber: u.account_number,
        role: u.role,
        classId: u.class_id,
        bankerBankIds: byAcc.get(u.account_number) ?? [],
      })),
    });
  });

  app.post('/api/admin/banks/merge', requireAuth, requireRole('admin'), async (req: AuthedReq, res) => {
    try {
      const bank = await mergeBanks(db, {
        sourceBankIds: Array.isArray(req.body?.sourceBankIds) ? req.body.sourceBankIds.map(String) : [],
        newName: String(req.body?.newName ?? ''),
        newShortCode: String(req.body?.newShortCode ?? ''),
        newReserveMultiplier: Number(req.body?.newReserveMultiplier ?? 5.0),
        adminAccount: req.user!.account_number,
      });
      return res.json({ ok: true, bank });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Bank merger failed.' });
    }
  });

  app.post('/api/admin/templates', requireAuth, requireRole('admin'), async (req: AuthedReq, res) => {
    try {
      const metal = String(req.body?.metal ?? '').toUpperCase();
      if (!isMetalCurrency(metal)) return res.status(400).json({ error: 'Invalid metal.' });
      const fileType = String(req.body?.fileType ?? '').toUpperCase();
      if (!['PDF', 'PNG', 'JPG'].includes(fileType)) return res.status(400).json({ error: 'Template must be PDF, PNG, or JPG.' });
      const id = `tpl-${crypto.randomUUID().slice(0, 8)}`;
      const now = new Date().toISOString();
      await db.run(
        `INSERT INTO bank_templates (id, bank_id, metal, file_type, file_data_b64, layout_config_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        req.body?.bankId || null,
        metal,
        fileType,
        String(req.body?.fileDataB64 ?? ''),
        JSON.stringify(req.body?.layoutConfig ?? {}),
        now,
        now
      );
      return res.status(201).json({ ok: true, id });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Could not save template.' });
    }
  });

  // =========================================================================
  // BANKER CONSOLE (SCOPED TO bankId)
  // =========================================================================
  app.get('/api/banks/:bankId/overview', requireAuth, requireBankerOrAdmin, async (req: AuthedReq, res) => {
    const bankId = String(req.params.bankId);
    const bank = await db.get<BankRow>('SELECT * FROM banks WHERE id = ?', bankId);
    if (!bank) return res.status(404).json({ error: 'Bank not found.' });
    const reserves = [];
    for (const m of METAL_CURRENCIES) {
      reserves.push(await getMetalReserveStatus(db, bankId, m));
    }
    const currencies = await getBankEnabledCurrencies(db, bankId);
    const cycles = await db.all<Record<string, unknown>>(
      'SELECT * FROM deposit_cycles WHERE bank_id = ? ORDER BY opened_at DESC LIMIT 20',
      bankId
    );
    const batches = await db.all<Record<string, unknown>>(
      `SELECT id, bank_id, metal, denomination, sheet_count, bill_count, total_value, minted_by, created_at
       FROM mint_batches WHERE bank_id = ? ORDER BY created_at DESC LIMIT 25`,
      bankId
    );
    const aprConfigs = await db.all<Record<string, unknown>>(
      'SELECT * FROM bank_apr_configs WHERE bank_id = ? ORDER BY currency_code ASC',
      bankId
    );
    const loans = await db.all<Record<string, unknown>>(
      'SELECT * FROM bank_loans WHERE bank_id = ? ORDER BY created_at DESC LIMIT 40',
      bankId
    );
    const availableBills = await db.all<Record<string, unknown>>(
      `SELECT id, metal, denomination, public_serial, status, mint_batch_id
       FROM bills
       WHERE current_bank_id = ? AND status IN ('MINTED_UNISSUED', 'HELD_BY_BANK')
       ORDER BY created_at DESC LIMIT 120`,
      bankId
    );
    const customerAccounts = await db.all<Record<string, unknown>>(
      `SELECT account_number, currency_code, balance, pending_balance
       FROM bank_accounts WHERE bank_id = ? ORDER BY account_number ASC, currency_code ASC LIMIT 200`,
      bankId
    );
    return res.json({
      bank,
      currencies,
      reserves,
      cycles,
      batches,
      aprConfigs,
      loans,
      availableBills,
      customerAccounts,
    });
  });

  app.post('/api/banks/:bankId/reserves/seed', requireAuth, requireRole('admin', 'teacher'), async (req: AuthedReq, res) => {
    try {
      const bankId = String(req.params.bankId);
      const metal = String(req.body?.metal ?? '').toUpperCase();
      const coins = Math.floor(Number(req.body?.coinCount ?? 0));
      if (!isMetalCurrency(metal)) return res.status(400).json({ error: 'Invalid metal.' });
      if (!Number.isInteger(coins) || coins < 0) return res.status(400).json({ error: 'Coin count must be a non-negative integer.' });
      const now = new Date().toISOString();
      await db.run(
        `INSERT INTO bank_vault_reserves (bank_id, metal, verified_coin_count, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT (bank_id, metal) DO UPDATE SET verified_coin_count = excluded.verified_coin_count, updated_at = excluded.updated_at`,
        bankId,
        metal,
        coins,
        now
      );
      return res.json({ ok: true, reserve: await getMetalReserveStatus(db, bankId, metal) });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Could not update reserves.' });
    }
  });

  app.post('/api/banks/:bankId/mint', requireAuth, requireBankerOrAdmin, async (req: AuthedReq, res) => {
    try {
      const bankId = String(req.params.bankId);
      const metal = String(req.body?.metal ?? '').toUpperCase();
      if (!isMetalCurrency(metal)) return res.status(400).json({ error: 'Choose BRONZE, SILVER, or GOLD.' });
      const result = await mintBillSheets(db, {
        bankId,
        metal,
        denomination: Number(req.body?.denomination ?? 1),
        sheetCount: Number(req.body?.sheetCount ?? 1),
        mintedBy: req.user!.account_number,
        issueImmediately: Boolean(req.body?.issueImmediately),
      });
      if (req.query.format === 'pdf') {
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="bills-${bankId}-${metal}-${result.batchId}.pdf"`);
        return res.send(Buffer.from(result.pdfBytes));
      }
      return res.status(201).json({
        batchId: result.batchId,
        billCount: result.billCount,
        totalValue: result.totalValue,
        denomination: result.denomination,
        bills: result.bills,
        downloadUrl: `/api/banks/${bankId}/mint-batches/${result.batchId}/pdf`,
      });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Minting failed.' });
    }
  });

  app.get('/api/banks/:bankId/mint-batches/:batchId/pdf', requireAuth, requireBankerOrAdmin, async (req: AuthedReq, res) => {
    const row = await db.get<{ pdf_data: Uint8Array | Buffer; metal: string; denomination: number }>(
      'SELECT pdf_data, metal, denomination FROM mint_batches WHERE id = ? AND bank_id = ?',
      String(req.params.batchId),
      String(req.params.bankId)
    );
    if (!row) return res.status(404).json({ error: 'Mint batch PDF not found.' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="bills-${row.metal}-${row.denomination}-${req.params.batchId}.pdf"`);
    return res.send(Buffer.from(row.pdf_data));
  });

  app.post('/api/banks/:bankId/mint-batches/:batchId/issue', requireAuth, requireBankerOrAdmin, async (req: AuthedReq, res) => {
    const result = await issueMintBatchToCirculation(
      db,
      String(req.params.bankId),
      String(req.params.batchId),
      req.user!.account_number
    );
    return res.json({ ok: true, ...result });
  });

  app.post('/api/banks/:bankId/cycles', requireAuth, requireBankerOrAdmin, async (req: AuthedReq, res) => {
    const cycle = await openDepositCycle(db, String(req.params.bankId), req.user!.account_number);
    return res.json({ cycle });
  });

  app.post('/api/banks/:bankId/cycles/:cycleId/scan-bill', requireAuth, requireBankerOrAdmin, async (req: AuthedReq, res) => {
    const result = await scanBillIntoCycle(db, {
      bankId: String(req.params.bankId),
      cycleId: String(req.params.cycleId),
      qrPayload: String(req.body?.qrPayload ?? ''),
      depositorAccount: String(req.body?.depositorAccount ?? '').trim(),
      scannedBy: req.user!.account_number,
    });
    return res.status(result.ok ? 200 : 400).json(result);
  });

  app.post('/api/banks/:bankId/cycles/:cycleId/record-coins', requireAuth, requireBankerOrAdmin, async (req: AuthedReq, res) => {
    try {
      const metal = String(req.body?.metal ?? '').toUpperCase();
      if (!isMetalCurrency(metal)) return res.status(400).json({ error: 'Invalid metal.' });
      const result = await recordCoinDeposit(db, {
        bankId: String(req.params.bankId),
        cycleId: String(req.params.cycleId),
        depositorAccount: String(req.body?.depositorAccount ?? '').trim(),
        metal,
        quantity: Number(req.body?.quantity ?? 0),
        scannedBy: req.user!.account_number,
      });
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Coin deposit failed.' });
    }
  });

  app.post('/api/banks/:bankId/bills/mark-spent', requireAuth, requireBankerOrAdmin, async (req: AuthedReq, res) => {
    const result = await markBillSpent(db, {
      bankId: String(req.params.bankId),
      qrPayload: String(req.body?.qrPayload ?? ''),
      actorAccount: req.user!.account_number,
      note: typeof req.body?.note === 'string' ? req.body.note : undefined,
    });
    return res.status(result.ok ? 200 : 400).json(result);
  });

  app.post('/api/banks/:bankId/cycles/:cycleId/submit', requireAuth, requireBankerOrAdmin, async (req: AuthedReq, res) => {
    try {
      const cycle = await submitDepositCycle(db, String(req.params.bankId), String(req.params.cycleId));
      return res.json({ cycle });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Could not submit cycle.' });
    }
  });

  app.post('/api/banks/:bankId/cycles/:cycleId/verify', requireAuth, requireBankerOrAdmin, async (req: AuthedReq, res) => {
    try {
      const result = await verifyDepositCycle(db, {
        bankId: String(req.params.bankId),
        cycleId: String(req.params.cycleId),
        verifierAccount: req.user!.account_number,
        verifiedCoins: req.body?.verifiedCoins ?? { BRONZE: 0, SILVER: 0, GOLD: 0 },
        verifiedBills: req.body?.verifiedBills ?? { BRONZE: 0, SILVER: 0, GOLD: 0 },
        adminOverride: Boolean(req.body?.adminOverride && req.user!.role === 'admin'),
        notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined,
      });
      if (result.errorStatus) return res.status(result.errorStatus).json({ error: result.message });
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Verification failed.' });
    }
  });

  app.post('/api/banks/:bankId/withdrawals', requireAuth, requireBankerOrAdmin, async (req: AuthedReq, res) => {
    try {
      const metal = String(req.body?.metal ?? '').toUpperCase();
      if (!isMetalCurrency(metal)) return res.status(400).json({ error: 'Invalid metal.' });
      const result = await processPaperWithdrawal(db, {
        bankId: String(req.params.bankId),
        customerAccount: String(req.body?.customerAccount ?? '').trim(),
        metal,
        bankerAccount: req.user!.account_number,
        withdrawalType: req.body?.withdrawalType === 'COIN' ? 'COIN' : 'BILL',
        qrPayloads: Array.isArray(req.body?.qrPayloads) ? req.body.qrPayloads : undefined,
        billIds: Array.isArray(req.body?.billIds) ? req.body.billIds : undefined,
      });
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Withdrawal failed.' });
    }
  });

  app.patch('/api/banks/:bankId/apr', requireAuth, requireBankerOrAdmin, async (req: AuthedReq, res) => {
    const bankId = String(req.params.bankId);
    const currencyCode = String(req.body?.currencyCode ?? '').trim();
    const aprPercent = Number(req.body?.aprPercent ?? 0);
    const freq = ['DAILY', 'WEEKLY', 'MANUAL'].includes(req.body?.compoundingFrequency)
      ? req.body.compoundingFrequency
      : 'MANUAL';
    const enabled = Boolean(req.body?.enabled);
    const now = new Date().toISOString();
    await db.run(
      `INSERT INTO bank_apr_configs (bank_id, currency_code, apr_percent, compounding_frequency, enabled, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (bank_id, currency_code)
       DO UPDATE SET apr_percent = excluded.apr_percent, compounding_frequency = excluded.compounding_frequency, enabled = excluded.enabled, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
      bankId,
      currencyCode,
      aprPercent,
      freq,
      enabled ? 1 : 0,
      req.user!.account_number,
      now
    );
    return res.json({ ok: true });
  });

  app.post('/api/banks/:bankId/apr/run', requireAuth, requireBankerOrAdmin, async (req: AuthedReq, res) => {
    const bankId = String(req.params.bankId);
    const currencyCode = String(req.body?.currencyCode ?? 'BRONZE');
    const periodKey = String(req.body?.periodKey ?? new Date().toISOString().slice(0, 10));
    const result = await runAprAccrual(db, {
      bankId,
      currencyCode,
      periodKey,
      triggerType: 'MANUAL',
      executedBy: req.user!.account_number,
    });
    return res.json(result);
  });

  app.post('/api/banks/:bankId/loans', requireAuth, requireBankerOrAdmin, async (req: AuthedReq, res) => {
    try {
      const loan = await originateLoan(db, {
        bankId: String(req.params.bankId),
        borrowerAccount: String(req.body?.borrowerAccount ?? '').trim(),
        currencyCode: String(req.body?.currencyCode ?? 'BRONZE'),
        principal: Number(req.body?.principal ?? 0),
        aprPercent: Number(req.body?.aprPercent ?? 5),
        interestModel: req.body?.interestModel,
        termDays: Number(req.body?.termDays ?? 30),
        originatedBy: req.user!.account_number,
      });
      return res.status(201).json({ loan });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Loan origination failed.' });
    }
  });

  app.post('/api/banks/:bankId/loans/:loanId/repay', requireAuth, requireBankerOrAdmin, async (req: AuthedReq, res) => {
    try {
      const result = await repayLoan(db, {
        bankId: String(req.params.bankId),
        loanId: String(req.params.loanId),
        amount: Number(req.body?.amount ?? 0),
        method: req.body?.method === 'PAPER_BILL_SCAN' ? 'PAPER_BILL_SCAN' : 'ACCOUNT_DEBIT',
        recordedBy: req.user!.account_number,
      });
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Repayment failed.' });
    }
  });

  // =========================================================================
  // FENNLANDIA MARKET SIMULATOR ROUTES
  // =========================================================================
  app.get('/api/sim/market', requireAuth, async (req: AuthedReq, res) => {
    const overview = await getMarketOverview(db, req.user!.account_number);
    return res.json(overview);
  });

  app.get('/api/sim/orderbook/:symbol', requireAuth, async (req: AuthedReq, res) => {
    const symbol = String(req.params.symbol).toUpperCase();
    if (!(TRADEABLE_SYMBOLS as readonly string[]).includes(symbol)) {
      return res.status(404).json({ error: 'Asset not found.' });
    }
    return res.json(await getTransparentOrderBook(db, symbol as TradeableSymbol));
  });

  app.get('/api/sim/book/:symbol', requireAuth, async (req: AuthedReq, res) => {
    const symbol = String(req.params.symbol).toUpperCase();
    if (!(TRADEABLE_SYMBOLS as readonly string[]).includes(symbol)) {
      return res.status(404).json({ error: 'Asset not found.' });
    }
    return res.json(await getTransparentOrderBook(db, symbol as TradeableSymbol));
  });

  app.post('/api/sim/orders', requireAuth, async (req: AuthedReq, res) => {
    try {
      const symbol = String(req.body?.symbol ?? '').toUpperCase() as TradeableSymbol;
      if (!(TRADEABLE_SYMBOLS as readonly string[]).includes(symbol)) {
        return res.status(400).json({ error: 'Unsupported security.' });
      }
      const side = String(req.body?.side ?? 'BUY').toUpperCase() === 'SELL' ? 'SELL' : 'BUY';
      const type = String(req.body?.type ?? 'LIMIT').toUpperCase() === 'MARKET' ? 'MARKET' : 'LIMIT';
      const result = await placeExchangeOrder(db, {
        accountNumber: req.user!.account_number,
        symbol,
        side,
        type,
        price: req.body?.price !== undefined && req.body?.price !== null ? Number(req.body.price) : undefined,
        quantity: Number(req.body?.quantity ?? 0),
        enforceBand: req.body?.enforceBand !== false,
        leverage: req.body?.leverage !== undefined ? Number(req.body.leverage) : undefined,
        positionSide: req.body?.positionSide === 'SHORT' ? 'SHORT' : req.body?.positionSide === 'LONG' ? 'LONG' : undefined,
        takeProfitPrice: req.body?.takeProfitPrice !== undefined && req.body?.takeProfitPrice !== null ? Number(req.body.takeProfitPrice) : null,
        stopLossPrice: req.body?.stopLossPrice !== undefined && req.body?.stopLossPrice !== null ? Number(req.body.stopLossPrice) : null,
      });
      return res.status(201).json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Order failed.' });
    }
  });

  app.post('/api/sim/margin/opt-in', requireAuth, async (req: AuthedReq, res) => {
    try {
      const result = await optInMargin(db, req.user!.account_number);
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Opt-in failed.' });
    }
  });

  app.post('/api/sim/positions/:positionId/close', requireAuth, async (req: AuthedReq, res) => {
    try {
      const result = await closeMarginPosition(db, req.user!.account_number, String(req.params.positionId));
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Close position failed.' });
    }
  });

  app.delete('/api/sim/orders/:orderId', requireAuth, async (req: AuthedReq, res) => {
    try {
      const result = await cancelExchangeOrder(db, req.user!.account_number, Number(req.params.orderId));
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Cancel failed.' });
    }
  });

  app.get('/api/sim/candles/:symbol/csv', requireAuth, async (req: AuthedReq, res) => {
    const symbol = String(req.params.symbol).toUpperCase();
    if (!(TRADEABLE_SYMBOLS as readonly string[]).includes(symbol)) {
      return res.status(404).json({ error: 'Asset not found.' });
    }
    const rows = await db.all<{
      tick_index: number;
      day_number: number;
      open_price: number;
      high_price: number;
      low_price: number;
      close_price: number;
      sim_volume: number;
      student_volume: number;
      created_at: string;
    }>('SELECT * FROM sim_price_candles WHERE symbol = ? ORDER BY tick_index ASC', symbol);
    const lines = [
      'tick_index,day_number,open,high,low,close,sim_volume,student_volume,timestamp',
      ...rows.map((r) => `${r.tick_index},${r.day_number},${r.open_price},${r.high_price},${r.low_price},${r.close_price},${r.sim_volume},${r.student_volume},${r.created_at}`),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="fennlandia-${symbol}-history.csv"`);
    return res.send(lines.join('\n'));
  });

  app.post('/api/sim/trade', requireAuth, async (req: AuthedReq, res) => {
    try {
      const symbol = String(req.body?.symbol ?? '').toUpperCase() as TradeableSymbol;
      if (!(TRADEABLE_SYMBOLS as readonly string[]).includes(symbol)) {
        return res.status(400).json({ error: 'Unsupported trading pair.' });
      }
      const side = req.body?.side === 'sell' ? 'sell' : 'buy';
      const result = await executeSpotTrade(db, {
        accountNumber: req.user!.account_number,
        symbol,
        side,
        quantity: Number(req.body?.quantity ?? 0),
      });
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Trade failed.' });
    }
  });

  app.post('/api/sim/bridge', requireAuth, async (req: AuthedReq, res) => {
    try {
      const result = await bridgeBankMetalToExchange(db, {
        accountNumber: req.user!.account_number,
        bankId: String(req.body?.bankId ?? ''),
        currencyCode: String(req.body?.currencyCode ?? ''),
        amount: Number(req.body?.amount ?? 0),
        direction: req.body?.direction === 'TO_BANK' ? 'TO_BANK' : 'TO_EXCHANGE',
      });
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Bridge transfer failed.' });
    }
  });

  app.get('/api/sim/prv/quote', requireAuth, async (_req, res) => {
    return res.json(await getPrvQuote(db));
  });

  app.post('/api/sim/prv/transfer', requireAuth, async (req: AuthedReq, res) => {
    try {
      const result = await submitPrvTransfer(db, {
        senderAccount: req.user!.account_number,
        recipientAccount: String(req.body?.recipientAccount ?? '').trim(),
        amount: Number(req.body?.amount ?? 0),
        mode: req.body?.mode === 'custom' ? 'custom' : 'market',
        maxFeePct: req.body?.maxFeePct !== undefined ? Number(req.body.maxFeePct) : undefined,
        confirmQueue: Boolean(req.body?.confirmQueue),
      });
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'PRV transfer failed.' });
    }
  });

  app.post('/api/sim/ohm/stake', requireAuth, async (req: AuthedReq, res) => {
    try {
      return res.json(await stakeOhm(db, req.user!.account_number, Number(req.body?.amount ?? 0)));
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Stake failed.' });
    }
  });

  app.post('/api/sim/ohm/unstake', requireAuth, async (req: AuthedReq, res) => {
    try {
      return res.json(await unstakeOhm(db, req.user!.account_number, Number(req.body?.amount ?? 0)));
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Unstake failed.' });
    }
  });

  app.post('/api/sim/elm/merchant-pay', requireAuth, async (req: AuthedReq, res) => {
    try {
      return res.json(
        await elmMerchantPay(db, {
          accountNumber: req.user!.account_number,
          amount: Number(req.body?.amount ?? 0),
          itemLabel: String(req.body?.itemLabel ?? 'Classroom Item'),
        })
      );
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Merchant payment failed.' });
    }
  });

  // Admin-only market sim controls (including hidden traffic wave T(t) visibility!)
  app.get('/api/admin/sim/state', requireAuth, requireRole('admin', 'teacher'), async (_req, res) => {
    const cfg = await db.get<Record<string, unknown>>("SELECT * FROM sim_config WHERE id = 'main'");
    const treasuries = await db.all<Record<string, unknown>>('SELECT * FROM sim_treasuries');
    const settlements = await db.all<Record<string, unknown>>(
      'SELECT * FROM sim_daily_settlements ORDER BY day_number DESC LIMIT 14'
    );
    return res.json({ config: cfg, treasuries, settlements });
  });

  app.post('/api/admin/sim/tick', requireAuth, requireRole('admin', 'teacher'), async (req: AuthedReq, res) => {
    const result = await advanceSimTick(db, {
      force: true,
      sentimentShock: req.body?.sentimentShock !== undefined ? Number(req.body.sentimentShock) : 0,
    });
    return res.json(result);
  });

  app.post('/api/admin/sim/pulse', requireAuth, requireRole('admin', 'teacher'), async (req: AuthedReq, res) => {
    try {
      const count = req.body?.count !== undefined ? Number(req.body.count) : 2;
      const result = await simulateLiveMarketPulse(db, { force: true, count });
      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Pulse failed.' });
    }
  });

  app.post('/api/admin/sim/settle', requireAuth, requireRole('admin', 'teacher'), async (_req, res) => {
    const result = await runDailySettlement(db);
    return res.json(result);
  });

  app.patch('/api/admin/sim/config', requireAuth, requireRole('admin', 'teacher'), async (req: AuthedReq, res) => {
    const cfg = await db.get<{ paused: number; traffic_cycle_minutes: number; elm_merchant_burn_enabled: number }>(
      "SELECT paused, traffic_cycle_minutes, elm_merchant_burn_enabled FROM sim_config WHERE id = 'main'"
    );
    if (!cfg) return res.status(404).json({ error: 'Sim config missing.' });
    const paused = req.body?.paused !== undefined ? (req.body.paused ? 1 : 0) : cfg.paused;
    const cycle = req.body?.trafficCycleMinutes !== undefined
      ? Math.max(60, Math.min(1440, Number(req.body.trafficCycleMinutes)))
      : cfg.traffic_cycle_minutes;
    const burn = req.body?.elmMerchantBurnEnabled !== undefined
      ? (req.body.elmMerchantBurnEnabled ? 1 : 0)
      : cfg.elm_merchant_burn_enabled;
    await db.run(
      "UPDATE sim_config SET paused = ?, traffic_cycle_minutes = ?, elm_merchant_burn_enabled = ? WHERE id = 'main'",
      paused,
      cycle,
      burn
    );
    return res.json({ ok: true, paused: Boolean(paused), trafficCycleMinutes: cycle, elmMerchantBurnEnabled: Boolean(burn) });
  });

  app.post('/api/admin/sim/grant', requireAuth, requireRole('admin', 'teacher'), async (req: AuthedReq, res) => {
    const accountNumber = String(req.body?.accountNumber ?? '').trim();
    const symbol = String(req.body?.symbol ?? 'DELTA').toUpperCase();
    const amount = Number(req.body?.amount ?? 0);
    if (!accountNumber || !Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Provide account number and positive amount.' });
    }
    const targetUser = await db.get<{ account_number: string }>(
      'SELECT account_number FROM users WHERE account_number = ?',
      accountNumber
    );
    if (!targetUser) {
      return res.status(404).json({ error: `Account #${accountNumber} not found.` });
    }
    const now = new Date().toISOString();
    if (symbol === 'DELTA') {
      await ensureUnifiedDeltaSynced(db, accountNumber);
      const balance = await creditWallet(db, accountNumber, 'delta', amount);
      await db.run(
        'UPDATE users SET platform_points = ? WHERE account_number = ?',
        Math.max(0, Math.round(balance)),
        accountNumber
      );
      await db.run(
        `INSERT INTO point_transactions (id, account_number, app_id, rule_key, currency_code, delta_points, reason, created_at)
         VALUES (?, ?, 'exchange', 'staff_delta_grant', 'delta', ?, 'Delta granted by staff', ?)`,
        `pt-${crypto.randomBytes(6).toString('hex')}`,
        accountNumber,
        amount,
        now
      );
      return res.json({ ok: true, unifiedDelta: true, balance });
    }
    await db.run(
      `INSERT INTO sim_user_balances (account_number, symbol, balance, staked_balance, escrowed_balance, updated_at)
       VALUES (?, ?, ?, 0, 0, ?)
       ON CONFLICT (account_number, symbol) DO UPDATE SET balance = sim_user_balances.balance + excluded.balance, updated_at = excluded.updated_at`,
      accountNumber,
      symbol,
      amount,
      now
    );
    return res.json({ ok: true, unifiedDelta: false });
  });
}
