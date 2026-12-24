import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  ALL_APP_IDS,
  ALL_CURRENCY_CODES,
  type AppId,
  type CurrencyCode,
  type UserRole,
} from './db';
import { asDbClient, type DbClient } from './dbAdapter';

export type ExportScope = 'student' | 'class' | 'teacher_roster' | 'individual' | 'all_users';

export interface SafeUserRow {
  account_number: string;
  role: UserRole;
  class_id: string | null;
  platform_points: number;
  created_by: string | null;
  created_at: string;
  password_changed_at: string | null;
  last_login_at: string | null;
  login_count: number;
}

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function computeEffectiveApps(
  role: UserRole,
  classApps: AppId[],
  overrides: Record<string, boolean>
): AppId[] {
  if (role === 'admin' || role === 'teacher') {
    return [...ALL_APP_IDS];
  }
  const set = new Set<AppId>(classApps);
  for (const appId of ALL_APP_IDS) {
    if (overrides[appId] === true) set.add(appId);
    if (overrides[appId] === false) set.delete(appId);
  }
  return Array.from(set);
}

export interface BuildExportOptions {
  scope: ExportScope;
  exportedBy: { accountNumber: string; role: UserRole };
  accountNumbers: string[];
  classIds?: string[];
  teacherAccountNumbers?: string[];
  includeAllPlatformRecords?: boolean;
  includePdfs?: boolean;
  scopeMetadata?: Record<string, unknown>;
}

/**
 * Builds a complete, tamper-evident JSON backup snapshot for one account,
 * a class, a teacher's entire roster, or the entire site.
 *
 * Security invariants:
 * - Never includes password hashes, initial passwords, or active session tokens.
 */
export async function buildBackupExport(
  dbOrClient: DbClient | DatabaseSync,
  options: BuildExportOptions
) {
  const db = asDbClient(dbOrClient);
  const includePdfs = options.includePdfs !== false;
  const uniqueAccounts = Array.from(new Set(options.accountNumbers)).sort();
  const accountSet = new Set(uniqueAccounts);

  // Load classes relevant to this export
  const allClassRows = await db.all<{
    id: string;
    name: string;
    teacher_account_number: string;
    enabled_apps_json: string;
    created_at: string;
  }>('SELECT id, name, teacher_account_number, enabled_apps_json, created_at FROM classes ORDER BY created_at ASC');

  const classById = new Map<string, (typeof allClassRows)[number]>();
  for (const row of allClassRows) classById.set(row.id, row);

  const selectedClassIds = new Set<string>(options.classIds ?? []);
  const selectedTeacherNums = new Set<string>(options.teacherAccountNumbers ?? []);

  // Load user rows (explicitly excluding password_hash and initial_password)
  const userRows: SafeUserRow[] = [];
  if (uniqueAccounts.length > 0) {
    for (const acct of uniqueAccounts) {
      const row = await db.get<SafeUserRow>(
        `SELECT account_number, role, class_id, platform_points, created_by, created_at,
                password_changed_at, last_login_at, login_count
         FROM users
         WHERE account_number = ?`,
        acct
      );
      if (row) {
        userRows.push(row);
        if (row.class_id && !options.classIds) {
          selectedClassIds.add(row.class_id);
        }
      }
    }
  }

  // Filter classes to export
  const exportedClasses = allClassRows
    .filter((c) => {
      if (options.includeAllPlatformRecords) return true;
      if (selectedClassIds.has(c.id)) return true;
      if (selectedTeacherNums.has(c.teacher_account_number)) return true;
      return false;
    })
    .map((c) => ({
      id: c.id,
      name: c.name,
      teacherAccountNumber: c.teacher_account_number,
      enabledApps: safeParseJson<AppId[]>(c.enabled_apps_json, [...ALL_APP_IDS]),
      createdAt: c.created_at,
    }));

  let totalTransactions = 0;
  let totalAppProgress = 0;
  let totalRedemptions = 0;
  let totalBids = 0;
  let totalAllotments = 0;
  let totalSubmissions = 0;
  let totalMessages = 0;

  const accountAuctionIds = new Set<string>();
  const accounts: Array<Record<string, unknown>> = [];
  for (const u of userRows) {
    const classRow = u.class_id ? classById.get(u.class_id) : undefined;
    const classApps = classRow
      ? safeParseJson<AppId[]>(classRow.enabled_apps_json, [...ALL_APP_IDS])
      : [];

    const overrideRows = await db.all<{ app_id: string; enabled: number }>(
      'SELECT app_id, enabled FROM user_app_overrides WHERE account_number = ?',
      u.account_number
    );
    const appOverrides: Record<string, boolean> = {};
    for (const r of overrideRows) appOverrides[r.app_id] = r.enabled === 1;

    const wallets: Record<CurrencyCode, number> = {
      phi: 0, alpha: 0, delta: 0, zeta: 0, omega: 0, sigma: 0,
    };
    const walletRows = await db.all<{ currency_code: CurrencyCode; balance: number }>(
      'SELECT currency_code, balance FROM user_wallets WHERE account_number = ?',
      u.account_number
    );
    for (const w of walletRows) {
      if (ALL_CURRENCY_CODES.includes(w.currency_code)) {
        wallets[w.currency_code] = round2(Number(w.balance));
      }
    }

    const holdingRow = await db.get<{
      formative_held: number;
      summative_held: number;
      formative_purchased: number;
      summative_purchased: number;
      formative_cap: number;
      summative_cap: number;
      trophies: number;
    }>(
      `SELECT formative_held, summative_held, formative_purchased, summative_purchased,
              formative_cap, summative_cap, trophies
       FROM user_ec_holdings
       WHERE account_number = ?`,
      u.account_number
    );

    const extraCreditHoldings = {
      formativeHeld: holdingRow?.formative_held ?? 0,
      summativeHeld: holdingRow?.summative_held ?? 0,
      formativePurchased: holdingRow?.formative_purchased ?? 0,
      summativePurchased: holdingRow?.summative_purchased ?? 0,
      formativeCap: holdingRow?.formative_cap ?? 100,
      summativeCap: holdingRow?.summative_cap ?? 20,
      trophies: holdingRow?.trophies ?? 0,
    };

    const progressRows = await db.all<{ app_id: string; state_json: string; updated_at: string }>(
      'SELECT app_id, state_json, updated_at FROM app_progress WHERE account_number = ? ORDER BY app_id ASC',
      u.account_number
    );
    const appProgress: Record<string, { state: unknown; updatedAt: string }> = {};
    for (const p of progressRows) {
      appProgress[p.app_id] = {
        state: safeParseJson<unknown>(p.state_json, {}),
        updatedAt: p.updated_at,
      };
    }

    const txRows = await db.all<{
      id: string;
      app_id: string;
      rule_key: string | null;
      currency_code: CurrencyCode;
      delta_points: number;
      reason: string;
      created_at: string;
    }>(
      `SELECT id, app_id, rule_key, currency_code, delta_points, reason, created_at
       FROM point_transactions
       WHERE account_number = ?
       ORDER BY created_at ASC, id ASC`,
      u.account_number
    );
    const pointTransactions = txRows.map((t) => ({
      id: t.id,
      appId: t.app_id,
      ruleKey: t.rule_key,
      currencyCode: t.currency_code,
      deltaPoints: round2(Number(t.delta_points)),
      reason: t.reason,
      createdAt: t.created_at,
    }));

    const earnedByCurrency: Record<CurrencyCode, number> = {
      phi: 0, alpha: 0, delta: 0, zeta: 0, omega: 0, sigma: 0,
    };
    const spentByCurrency: Record<CurrencyCode, number> = {
      phi: 0, alpha: 0, delta: 0, zeta: 0, omega: 0, sigma: 0,
    };
    const countByApp: Record<string, number> = {};
    for (const t of pointTransactions) {
      if (ALL_CURRENCY_CODES.includes(t.currencyCode)) {
        if (t.deltaPoints >= 0) {
          earnedByCurrency[t.currencyCode] = round2(earnedByCurrency[t.currencyCode] + t.deltaPoints);
        } else {
          spentByCurrency[t.currencyCode] = round2(spentByCurrency[t.currencyCode] + Math.abs(t.deltaPoints));
        }
      }
      countByApp[t.appId] = (countByApp[t.appId] ?? 0) + 1;
    }

    const redemptionRows = await db.all<{
      id: string;
      item_id: string;
      item_title: string;
      cost_points: number;
      currency_code: CurrencyCode;
      paid_amount: number;
      teacher_account_number: string;
      status: string;
      created_at: string;
      resolved_at: string | null;
    }>(
      `SELECT id, item_id, item_title, cost_points, currency_code, paid_amount,
              teacher_account_number, status, created_at, resolved_at
       FROM store_redemptions
       WHERE student_account_number = ?
       ORDER BY created_at ASC, id ASC`,
      u.account_number
    );
    const storeRedemptions = redemptionRows.map((r) => ({
      id: r.id,
      itemId: r.item_id,
      itemTitle: r.item_title,
      costPoints: r.cost_points,
      currencyCode: r.currency_code,
      paidAmount: round2(Number(r.paid_amount)),
      teacherAccountNumber: r.teacher_account_number,
      status: r.status,
      createdAt: r.created_at,
      resolvedAt: r.resolved_at,
    }));

    const cyclePurchaseRows = await db.all<{ auction_cycle_id: string; quantity_bought: number }>(
      `SELECT auction_cycle_id, quantity_bought
       FROM ec_store_cycle_purchases
       WHERE account_number = ?
       ORDER BY auction_cycle_id ASC`,
      u.account_number
    );
    const storeCyclePurchases = cyclePurchaseRows.map((p) => ({
      auctionCycleId: p.auction_cycle_id,
      quantityBought: p.quantity_bought,
    }));

    const bidRows = await db.all<{
      id: string;
      auction_id: string;
      currency_code: CurrencyCode;
      amount: number;
      formative_equivalent: number;
      is_automated: number;
      created_at: string;
    }>(
      `SELECT id, auction_id, currency_code, amount, formative_equivalent, is_automated, created_at
       FROM ec_bids
       WHERE account_number = ?
       ORDER BY created_at ASC, id ASC`,
      u.account_number
    );
    const auctionBids = bidRows.map((b) => ({
      id: b.id,
      auctionId: b.auction_id,
      currencyCode: b.currency_code,
      amount: round2(Number(b.amount)),
      formativeEquivalent: round2(Number(b.formative_equivalent)),
      isAutomated: b.is_automated === 1,
      createdAt: b.created_at,
    }));

    const allotmentRows = await db.all<{
      id: string;
      auction_id: string;
      ec_type: string;
      rank: number;
      max_allotment: number;
      purchased_count: number;
      unit_price_formative: number;
      default_currency: CurrencyCode;
      status: string;
      created_at: string;
    }>(
      `SELECT id, auction_id, ec_type, rank, max_allotment, purchased_count,
              unit_price_formative, default_currency, status, created_at
       FROM ec_auction_allotments
       WHERE account_number = ?
       ORDER BY created_at ASC, id ASC`,
      u.account_number
    );
    const auctionAllotments = allotmentRows.map((a) => ({
      id: a.id,
      auctionId: a.auction_id,
      ecType: a.ec_type,
      rank: a.rank,
      maxAllotment: a.max_allotment,
      purchasedCount: a.purchased_count,
      unitPriceFormative: round2(Number(a.unit_price_formative)),
      defaultCurrency: a.default_currency,
      status: a.status,
      createdAt: a.created_at,
    }));

    const subRows = includePdfs
      ? await db.all<{
          id: string;
          app_id: string;
          section_id: string;
          section_title: string;
          original_filename: string;
          size_bytes: number;
          pdf_data?: Uint8Array;
          student_note: string;
          ocr_text: string;
          created_at: string;
        }>(
          `SELECT id, app_id, section_id, section_title, original_filename, size_bytes,
                  pdf_data, student_note, ocr_text, created_at
           FROM pdf_submissions
           WHERE account_number = ?
           ORDER BY created_at ASC, id ASC`,
          u.account_number
        )
      : await db.all<{
          id: string;
          app_id: string;
          section_id: string;
          section_title: string;
          original_filename: string;
          size_bytes: number;
          pdf_data?: Uint8Array;
          student_note: string;
          ocr_text: string;
          created_at: string;
        }>(
          `SELECT id, app_id, section_id, section_title, original_filename, size_bytes,
                  student_note, ocr_text, created_at
           FROM pdf_submissions
           WHERE account_number = ?
           ORDER BY created_at ASC, id ASC`,
          u.account_number
        );

    const pdfSubmissions = [];
    for (const s of subRows) {
      const msgRows = await db.all<{
        id: string;
        submission_id: string;
        sender_account_number: string;
        sender_role: UserRole;
        body: string;
        created_at: string;
      }>(
        `SELECT id, submission_id, sender_account_number, sender_role, body, created_at
         FROM submission_messages
         WHERE submission_id = ?
         ORDER BY created_at ASC, id ASC`,
        s.id
      );
      totalMessages += msgRows.length;
      pdfSubmissions.push({
        id: s.id,
        appId: s.app_id,
        sectionId: s.section_id,
        sectionTitle: s.section_title,
        originalFilename: s.original_filename,
        sizeBytes: s.size_bytes,
        studentNote: s.student_note,
        ocrText: s.ocr_text ?? '',
        createdAt: s.created_at,
        ...(includePdfs && s.pdf_data
          ? { dataBase64: Buffer.from(s.pdf_data).toString('base64') }
          : {}),
        messages: msgRows.map((m) => ({
          id: m.id,
          senderAccountNumber: m.sender_account_number,
          senderRole: m.sender_role,
          body: m.body,
          createdAt: m.created_at,
        })),
      });
    }

    for (const b of auctionBids) accountAuctionIds.add(b.auctionId);
    totalTransactions += pointTransactions.length;
    totalAppProgress += progressRows.length;
    totalRedemptions += storeRedemptions.length;
    totalBids += auctionBids.length;
    totalAllotments += auctionAllotments.length;
    totalSubmissions += pdfSubmissions.length;

    accounts.push({
      profile: {
        accountNumber: u.account_number,
        role: u.role,
        classId: u.class_id,
        className: classRow?.name ?? null,
        platformPoints: u.platform_points,
        createdBy: u.created_by,
        createdAt: u.created_at,
        passwordChangedAt: u.password_changed_at,
        lastLoginAt: u.last_login_at,
        loginCount: u.login_count,
        enabledApps: computeEffectiveApps(u.role, classApps, appOverrides),
        appOverrides,
      },
      wallets,
      extraCreditHoldings,
      appProgress,
      pointTransactions,
      storeRedemptions,
      storeCyclePurchases,
      auctionBids,
      auctionAllotments,
      pdfSubmissions,
      stats: {
        earnedByCurrency,
        spentByCurrency,
        activityCountByApp: countByApp,
        transactionCount: pointTransactions.length,
        appsWithProgress: Object.keys(appProgress),
        redemptionCount: storeRedemptions.length,
        auctionBidCount: auctionBids.length,
        auctionAllotmentCount: auctionAllotments.length,
        totalTrophies: extraCreditHoldings.trophies,
        pdfSubmissionCount: pdfSubmissions.length,
      },
    });
  }

  const allStoreItemRows = await db.all<{
    id: string;
    teacher_account_number: string;
    title: string;
    description: string;
    cost_points: number;
    stock: number | null;
    active: number;
    ec_type: string | null;
    auction_cycle_id: string | null;
    created_at: string;
  }>(
    `SELECT id, teacher_account_number, title, description, cost_points, stock, active,
            ec_type, auction_cycle_id, created_at
     FROM store_items
     ORDER BY created_at ASC`
  );

  const storeItems = allStoreItemRows
    .filter((i) => {
      if (options.includeAllPlatformRecords) return true;
      if (selectedTeacherNums.has(i.teacher_account_number)) return true;
      return exportedClasses.some((c) => c.teacherAccountNumber === i.teacher_account_number);
    })
    .map((i) => ({
      id: i.id,
      teacherAccountNumber: i.teacher_account_number,
      title: i.title,
      description: i.description,
      costPoints: i.cost_points,
      stock: i.stock,
      active: i.active === 1,
      ecType: i.ec_type,
      auctionCycleId: i.auction_cycle_id,
      createdAt: i.created_at,
    }));

  const allAuctionRows = await db.all<{
    id: string;
    teacher_account_number: string;
    ec_type: string;
    quantity: number;
    auction_currency: string | null;
    starting_price: number | null;
    status: string;
    highest_bid_currency: string | null;
    highest_bid_amount: number | null;
    highest_bid_formative_eq: number | null;
    highest_bidder: string | null;
    next_auto_bid_at: string | null;
    closing_price_formative: number | null;
    retail_price_formative: number | null;
    store_item_id: string | null;
    created_at: string;
    ends_at: string | null;
    settled_at: string | null;
  }>(
    `SELECT id, teacher_account_number, ec_type, quantity, auction_currency, starting_price, status,
            highest_bid_currency, highest_bid_amount, highest_bid_formative_eq,
            highest_bidder, next_auto_bid_at, closing_price_formative,
            retail_price_formative, store_item_id, created_at, ends_at, settled_at
     FROM ec_auctions
     ORDER BY created_at ASC`
  );

  const auctionRows = allAuctionRows.filter((a) => {
    if (options.includeAllPlatformRecords) return true;
    if (selectedTeacherNums.has(a.teacher_account_number)) return true;
    if (exportedClasses.some((c) => c.teacherAccountNumber === a.teacher_account_number)) return true;
    return accountAuctionIds.has(a.id);
  });

  const auctions = [];
  for (const a of auctionRows) {
    const rawBids = await db.all<{
      id: string;
      auction_id: string;
      account_number: string;
      currency_code: CurrencyCode;
      amount: number;
      formative_equivalent: number;
      is_automated: number;
      created_at: string;
    }>(
      `SELECT id, auction_id, account_number, currency_code, amount, formative_equivalent, is_automated, created_at
       FROM ec_bids
       WHERE auction_id = ?
       ORDER BY created_at ASC, id ASC`,
      a.id
    );
    const bids = options.includeAllPlatformRecords
      ? rawBids
      : rawBids.filter((b) => accountSet.has(b.account_number) || b.is_automated === 1);

    auctions.push({
      id: a.id,
      teacherAccountNumber: a.teacher_account_number,
      ecType: a.ec_type,
      quantity: a.quantity,
      auctionCurrency: a.auction_currency,
      startingPrice: a.starting_price,
      status: a.status,
      highestBidCurrency: a.highest_bid_currency,
      highestBidAmount: a.highest_bid_amount,
      highestBidFormativeEq: a.highest_bid_formative_eq,
      highestBidder: a.highest_bidder,
      nextAutoBidAt: a.next_auto_bid_at,
      closingPriceFormative: a.closing_price_formative,
      retailPriceFormative: a.retail_price_formative,
      storeItemId: a.store_item_id,
      createdAt: a.created_at,
      endsAt: a.ends_at,
      settledAt: a.settled_at,
      bids: bids.map((b) => ({
        id: b.id,
        accountNumber: b.account_number,
        currencyCode: b.currency_code,
        amount: round2(Number(b.amount)),
        formativeEquivalent: round2(Number(b.formative_equivalent)),
        isAutomated: b.is_automated === 1,
        createdAt: b.created_at,
      })),
    });
  }

  const currencyRates = (
    await db.all<{
      currency_code: CurrencyCode;
      app_id: AppId;
      name: string;
      symbol: string;
      rate_per_formative: number;
      updated_at: string;
    }>('SELECT currency_code, app_id, name, symbol, rate_per_formative, updated_at FROM currency_rates ORDER BY currency_code ASC')
  ).map((r) => ({
    currencyCode: r.currency_code,
    appId: r.app_id,
    name: r.name,
    symbol: r.symbol,
    ratePerFormative: r.rate_per_formative,
    updatedAt: r.updated_at,
  }));

  const ecMarketState = (
    await db.all<{
      ec_type: string;
      base_formative_units: number;
      market_multiplier: number;
      total_sold: number;
      updated_at: string;
    }>('SELECT ec_type, base_formative_units, market_multiplier, total_sold, updated_at FROM ec_market_state ORDER BY ec_type ASC')
  ).map((m) => ({
    ecType: m.ec_type,
    baseFormativeUnits: m.base_formative_units,
    marketMultiplier: m.market_multiplier,
    totalSold: m.total_sold,
    updatedAt: m.updated_at,
  }));

  const ecPriceHistory = (
    await db.all<{
      id: string;
      ec_type: string;
      formative_value: number;
      event_label: string;
      created_at: string;
    }>('SELECT id, ec_type, formative_value, event_label, created_at FROM ec_price_history ORDER BY created_at ASC, id ASC')
  ).map((h) => ({
    id: h.id,
    ecType: h.ec_type,
    formativeValue: h.formative_value,
    eventLabel: h.event_label,
    createdAt: h.created_at,
  }));

  const pointRules = (
    await db.all<{
      rule_key: string;
      app_id: AppId;
      label: string;
      description: string;
      points: number;
    }>('SELECT rule_key, app_id, label, description, points FROM point_rules ORDER BY app_id ASC, rule_key ASC')
  ).map((r) => ({
    ruleKey: r.rule_key,
    appId: r.app_id,
    label: r.label,
    description: r.description,
    points: r.points,
  }));

  const data = {
    accounts,
    classes: exportedClasses,
    storeItems,
    auctions,
    currencyRates,
    ecMarketState,
    ecPriceHistory,
    pointRules,
  };

  const checksumSha256 = crypto
    .createHash('sha256')
    .update(JSON.stringify(data))
    .digest('hex');

  return {
    schemaVersion: 'fennlandia-backup-v1' as const,
    exportScope: options.scope,
    exportedAt: new Date().toISOString(),
    exportedBy: options.exportedBy,
    includePdfs,
    ...(options.scopeMetadata ? { scopeMetadata: options.scopeMetadata } : {}),
    summary: {
      accountCount: accounts.length,
      classCount: exportedClasses.length,
      transactionCount: totalTransactions,
      appProgressCount: totalAppProgress,
      redemptionCount: totalRedemptions,
      auctionCount: auctions.length,
      bidCount: totalBids,
      allotmentCount: totalAllotments,
      pdfSubmissionCount: totalSubmissions,
      feedbackMessageCount: totalMessages,
    },
    checksumSha256,
    data,
  };
}
