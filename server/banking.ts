import crypto from 'node:crypto';
import Decimal from 'decimal.js';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import QRCode from 'qrcode';
import { ALL_CURRENCY_CODES } from './db';
import { asDbClient, type DbClient } from './dbAdapter';
import {
  GAME_CURRENCIES,
  MARKET_CURRENCIES,
  METAL_CURRENCIES,
  NATIONAL_RESERVE_BANK_ID,
  type MetalCurrency,
} from './bankingSchema';
import { assertFundsNotFrozen } from './police';
import type { DatabaseSync } from 'node:sqlite';

Decimal.set({ rounding: Decimal.ROUND_HALF_UP });

export {
  GAME_CURRENCIES,
  MARKET_CURRENCIES,
  METAL_CURRENCIES,
  NATIONAL_RESERVE_BANK_ID,
  type MetalCurrency,
};

export const ALL_BANK_CURRENCIES: readonly string[] = [...GAME_CURRENCIES];

export const MAX_CUSTOM_ACTIVE_BANKS = 6;

const CURRENCY_HMAC_SECRET =
  process.env.CURRENCY_HMAC_SECRET?.trim() || 'fennlandia-classroom-currency-hmac-v1';

const PUBLIC_SERIAL_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const METAL_PREFIX: Record<MetalCurrency, string> = {
  BRONZE: 'BRZ',
  SILVER: 'SLV',
  GOLD: 'GLD',
};

const METAL_COLORS: Record<MetalCurrency, { border: [number, number, number]; fill: [number, number, number]; text: [number, number, number] }> = {
  BRONZE: { border: [0.68, 0.36, 0.14], fill: [0.99, 0.95, 0.90], text: [0.45, 0.22, 0.06] },
  SILVER: { border: [0.39, 0.45, 0.55], fill: [0.96, 0.97, 0.99], text: [0.15, 0.22, 0.31] },
  GOLD: { border: [0.76, 0.53, 0.04], fill: [1.0, 0.98, 0.90], text: [0.48, 0.30, 0.02] },
};

export interface BankRow {
  id: string;
  name: string;
  short_code: string;
  app_id: string | null;
  native_currency: string | null;
  is_national: number;
  status: 'ACTIVE' | 'MERGED' | 'SUSPENDED';
  reserve_multiplier: number;
  allow_cross_bank_bill_deposits: number;
  merged_into_bank_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface BillRow {
  id: string;
  issuing_bank_id: string;
  current_bank_id: string;
  mint_batch_id: string;
  metal: MetalCurrency;
  denomination: number;
  qr_serial: string;
  public_serial: string;
  hmac_signature: string;
  status: 'MINTED_UNISSUED' | 'IN_CIRCULATION' | 'PENDING_DEPOSIT' | 'HELD_BY_BANK' | 'SPENT' | 'VOID';
  active_cycle_id: string | null;
  spent_note: string | null;
  last_status_changed_at: string;
  created_at: string;
}

export interface BankTemplateLayout {
  qr_box: { x: number; y: number; size: number };
  public_serial_pos: { x: number; y: number; font_size: number; color?: string };
  bank_name_pos: { x: number; y: number; font_size: number; color?: string };
  metal_label_pos: { x: number; y: number; font_size: number; color?: string };
}

export interface MetalReserveStatus {
  metal: MetalCurrency;
  enabled: boolean;
  verifiedCoinCount: number;
  reserveMultiplier: number;
  maxIssuableValue: number;
  outstandingBillCount: number;
  outstandingValue: number;
  heldByBankCount: number;
  heldByBankValue: number;
  unissuedCount: number;
  inCirculationCount: number;
  pendingDepositCount: number;
  spentCount: number;
  remainingMintableValue: number;
  remainingMintableSheetsAt1: number;
  underReserved: boolean;
  deltaUnitPrice: number;
  outstandingDeltaValue: number;
}

function round4(val: Decimal | number | string): number {
  return new Decimal(val).toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toNumber();
}

export function isMetalCurrency(code: string): code is MetalCurrency {
  return (METAL_CURRENCIES as readonly string[]).includes(code.toUpperCase());
}

export function generateQrSerial(): string {
  return crypto.randomBytes(16).toString('hex').toUpperCase();
}

function randomChars(len: number): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += PUBLIC_SERIAL_ALPHABET[crypto.randomInt(0, PUBLIC_SERIAL_ALPHABET.length)];
  }
  return out;
}

export function generatePublicSerial(metal: MetalCurrency): string {
  return `${METAL_PREFIX[metal]}-${randomChars(4)}-${randomChars(4)}`;
}

export function computeBillHmac(
  shortCode: string,
  metal: MetalCurrency,
  denomination: number,
  qrSerial: string
): string {
  const body = `v1|${shortCode}|${metal}|${denomination}|${qrSerial}`;
  return crypto
    .createHmac('sha256', CURRENCY_HMAC_SECRET)
    .update(body)
    .digest('hex')
    .slice(0, 16)
    .toUpperCase();
}

export function signQrPayload(
  shortCode: string,
  metal: MetalCurrency,
  denomination: number,
  qrSerial: string
): string {
  const hmac = computeBillHmac(shortCode, metal, denomination, qrSerial);
  return `v1|${shortCode}|${metal}|${denomination}|${qrSerial}|${hmac}`;
}

export function verifyQrPayload(payload: string): {
  valid: boolean;
  reason?: string;
  shortCode?: string;
  metal?: MetalCurrency;
  denomination?: number;
  qrSerial?: string;
  hmac?: string;
} {
  const parts = String(payload ?? '').trim().split('|');
  if (parts.length !== 6 || parts[0] !== 'v1') {
    return { valid: false, reason: 'INVALID_FORMAT' };
  }
  const [, shortCode, metalRaw, denomRaw, qrSerial, providedHmac] = parts;
  const metal = metalRaw.toUpperCase();
  if (!isMetalCurrency(metal)) {
    return { valid: false, reason: 'INVALID_METAL' };
  }
  const denomination = Number(denomRaw);
  if (!Number.isInteger(denomination) || denomination < 1) {
    return { valid: false, reason: 'INVALID_DENOMINATION' };
  }
  const expected = computeBillHmac(shortCode, metal, denomination, qrSerial);
  const a = Buffer.from(providedHmac.toUpperCase(), 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: 'INVALID_SIGNATURE' };
  }
  return { valid: true, shortCode, metal, denomination, qrSerial, hmac: expected };
}

export async function isUserBankerFor(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string,
  bankId: string
): Promise<boolean> {
  const db = asDbClient(dbOrClient);
  const row = await db.get<{ active: number }>(
    'SELECT active FROM bank_staff WHERE bank_id = ? AND account_number = ? AND active = 1',
    bankId,
    accountNumber
  );
  return Boolean(row);
}

export async function getUserBankerAssignments(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string
): Promise<Array<{ bankId: string; bankName: string; shortCode: string }>> {
  const db = asDbClient(dbOrClient);
  const rows = await db.all<{ bank_id: string; name: string; short_code: string }>(
    `SELECT bs.bank_id, b.name, b.short_code
     FROM bank_staff bs
     JOIN banks b ON b.id = bs.bank_id
     WHERE bs.account_number = ? AND bs.active = 1 AND b.status = 'ACTIVE'
     ORDER BY b.name ASC`,
    accountNumber
  );
  return rows.map((r) => ({ bankId: r.bank_id, bankName: r.name, shortCode: r.short_code }));
}

export async function ensureBankAccount(
  db: DbClient,
  bankId: string,
  accountNumber: string,
  currencyCode: string
): Promise<{ id: string; balance: number; pending_balance: number }> {
  let row = await db.get<{ id: string; balance: number; pending_balance: number }>(
    'SELECT id, balance, pending_balance FROM bank_accounts WHERE bank_id = ? AND account_number = ? AND currency_code = ?',
    bankId,
    accountNumber,
    currencyCode
  );
  if (!row) {
    const id = `bacc-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    await db.run(
      `INSERT INTO bank_accounts (id, bank_id, account_number, currency_code, balance, pending_balance, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, 0, 'ACTIVE', ?, ?)
       ON CONFLICT (bank_id, account_number, currency_code) DO NOTHING`,
      id,
      bankId,
      accountNumber,
      currencyCode,
      now,
      now
    );
    row = await db.get<{ id: string; balance: number; pending_balance: number }>(
      'SELECT id, balance, pending_balance FROM bank_accounts WHERE bank_id = ? AND account_number = ? AND currency_code = ?',
      bankId,
      accountNumber,
      currencyCode
    );
  }
  return {
    id: row!.id,
    balance: Number(row!.balance ?? 0),
    pending_balance: Number(row!.pending_balance ?? 0),
  };
}

export async function isCurrencyEnabledForBank(
  db: DbClient,
  bankId: string,
  currencyCode: string
): Promise<boolean> {
  const row = await db.get<{ enabled: number }>(
    'SELECT enabled FROM bank_enabled_currencies WHERE bank_id = ? AND currency_code = ?',
    bankId,
    currencyCode
  );
  return row?.enabled === 1;
}

export async function getBankEnabledCurrencies(
  db: DbClient,
  bankId: string
): Promise<Array<{ currencyCode: string; enabled: boolean }>> {
  const rows = await db.all<{ currency_code: string; enabled: number }>(
    'SELECT currency_code, enabled FROM bank_enabled_currencies WHERE bank_id = ?',
    bankId
  );
  const map = new Map(rows.map((r) => [r.currency_code, r.enabled === 1]));
  return ALL_BANK_CURRENCIES.map((code) => ({
    currencyCode: code,
    enabled: map.get(code) ?? false,
  }));
}

export async function getMetalReserveStatus(
  db: DbClient,
  bankId: string,
  metal: MetalCurrency
): Promise<MetalReserveStatus> {
  const bank = await db.get<BankRow>('SELECT * FROM banks WHERE id = ?', bankId);
  if (!bank) throw new Error('Bank not found.');
  const reserveRow = await db.get<{ verified_coin_count: number }>(
    'SELECT verified_coin_count FROM bank_vault_reserves WHERE bank_id = ? AND metal = ?',
    bankId,
    metal
  );
  const enabled = await isCurrencyEnabledForBank(db, bankId, metal);
  const verifiedCoinCount = Number(reserveRow?.verified_coin_count ?? 0);
  const reserveMultiplier = Number(bank.reserve_multiplier);
  const maxIssuableValue = new Decimal(verifiedCoinCount)
    .mul(reserveMultiplier)
    .floor()
    .toNumber();

  const billRows = await db.all<{ status: string; denomination: number }>(
    'SELECT status, denomination FROM bills WHERE current_bank_id = ? AND metal = ?',
    bankId,
    metal
  );

  let outstandingBillCount = 0;
  let outstandingValue = 0;
  let heldByBankCount = 0;
  let heldByBankValue = 0;
  let unissuedCount = 0;
  let inCirculationCount = 0;
  let pendingDepositCount = 0;
  let spentCount = 0;

  for (const b of billRows) {
    const d = Number(b.denomination);
    if (b.status === 'MINTED_UNISSUED') {
      unissuedCount += 1;
      outstandingBillCount += 1;
      outstandingValue += d;
    } else if (b.status === 'IN_CIRCULATION') {
      inCirculationCount += 1;
      outstandingBillCount += 1;
      outstandingValue += d;
    } else if (b.status === 'PENDING_DEPOSIT') {
      pendingDepositCount += 1;
      outstandingBillCount += 1;
      outstandingValue += d;
    } else if (b.status === 'HELD_BY_BANK') {
      heldByBankCount += 1;
      heldByBankValue += d;
    } else if (b.status === 'SPENT') {
      spentCount += 1;
    }
  }

  const priceRow = await db.get<{ current_price: number }>('SELECT current_price FROM sim_assets WHERE symbol = ?', metal);
  const deltaUnitPrice = Number(priceRow?.current_price ?? (metal === 'GOLD' ? 100 : metal === 'SILVER' ? 10 : 1));
  const remainingMintableValue = Math.max(0, maxIssuableValue - outstandingValue);
  return {
    metal,
    enabled,
    verifiedCoinCount,
    reserveMultiplier,
    maxIssuableValue,
    outstandingBillCount,
    outstandingValue,
    heldByBankCount,
    heldByBankValue,
    unissuedCount,
    inCirculationCount,
    pendingDepositCount,
    spentCount,
    remainingMintableValue,
    remainingMintableSheetsAt1: Math.floor(remainingMintableValue / 8),
    underReserved: outstandingValue > maxIssuableValue,
    deltaUnitPrice,
    outstandingDeltaValue: round4(new Decimal(outstandingValue).mul(deltaUnitPrice)),
  };
}

export async function createCustomBank(
  dbOrClient: DbClient | DatabaseSync,
  params: {
    name: string;
    shortCode: string;
    reserveMultiplier?: number;
    allowCrossBankBillDeposits?: boolean;
    enabledCurrencies?: string[];
  }
): Promise<BankRow> {
  const db = asDbClient(dbOrClient);
  const name = params.name.trim();
  const shortCode = params.shortCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (name.length < 2) throw new Error('Bank name must be at least 2 characters.');
  if (shortCode.length < 2) throw new Error('Short code must be 2–8 letters or numbers.');

  const multiplier = new Decimal(params.reserveMultiplier ?? 5.0).toDecimalPlaces(2).toNumber();
  if (multiplier < 1 || multiplier > 5) {
    throw new Error('Reserve multiplier must be between 1.0 and 5.0.');
  }

  const countRow = await db.get<{ c: number | string }>(
    "SELECT COUNT(*) as c FROM banks WHERE status = 'ACTIVE' AND is_national = 0"
  );
  if (Number(countRow?.c ?? 0) >= MAX_CUSTOM_ACTIVE_BANKS) {
    throw new Error(`Maximum of ${MAX_CUSTOM_ACTIVE_BANKS} active custom banks reached. Merge or suspend a bank first.`);
  }

  const dup = await db.get<{ id: string }>(
    "SELECT id FROM banks WHERE (LOWER(name) = LOWER(?) OR short_code = ?) AND status = 'ACTIVE'",
    name,
    shortCode
  );
  if (dup) throw new Error('A bank with that name or short code already exists.');

  const now = new Date().toISOString();
  const id = `bank-${crypto.randomUUID().slice(0, 8)}`;

  await db.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO banks (id, name, short_code, app_id, native_currency, is_national, status, reserve_multiplier, allow_cross_bank_bill_deposits, created_at, updated_at)
       VALUES (?, ?, ?, NULL, NULL, 0, 'ACTIVE', ?, ?, ?, ?)`,
      id,
      name,
      shortCode,
      multiplier,
      params.allowCrossBankBillDeposits ? 1 : 0,
      now,
      now
    );
    const enabledSet = new Set(
      params.enabledCurrencies && params.enabledCurrencies.length > 0
        ? params.enabledCurrencies
        : [...METAL_CURRENCIES, 'DELTA', ...ALL_CURRENCY_CODES]
    );
    for (const c of ALL_BANK_CURRENCIES) {
      await tx.run(
        'INSERT INTO bank_enabled_currencies (bank_id, currency_code, enabled) VALUES (?, ?, ?)',
        id,
        c,
        enabledSet.has(c) ? 1 : 0
      );
    }
    for (const m of METAL_CURRENCIES) {
      await tx.run(
        'INSERT INTO bank_vault_reserves (bank_id, metal, verified_coin_count, updated_at) VALUES (?, ?, 0, ?)',
        id,
        m,
        now
      );
    }
  });

  return (await db.get<BankRow>('SELECT * FROM banks WHERE id = ?', id))!;
}

async function generate8UpBillsPdf(
  bank: BankRow,
  metal: MetalCurrency,
  bills: Array<{ publicSerial: string; qrPayload: string; denomination: number }>,
  template?: { file_type: string; file_data_b64: string; layout_config_json: string } | null
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontMono = await doc.embedFont(StandardFonts.CourierBold);

  const pageW = 612; // US Letter width (pt)
  const pageH = 792; // US Letter height (pt)
  const margin = 18;
  const cols = 2;
  const rows = 4;
  const cellW = (pageW - margin * 2) / cols; // 288 pt (4.0 in)
  const cellH = (pageH - margin * 2) / rows; // 189 pt (2.625 in)

  let embeddedImage: Awaited<ReturnType<typeof doc.embedPng>> | null = null;
  let embeddedPdfPage: Awaited<ReturnType<typeof doc.embedPdf>>[0] | null = null;
  let layout: BankTemplateLayout | null = null;

  if (template) {
    try {
      layout = JSON.parse(template.layout_config_json) as BankTemplateLayout;
    } catch {
      layout = null;
    }
    try {
      const bytes = Buffer.from(template.file_data_b64, 'base64');
      if (template.file_type === 'PNG') {
        embeddedImage = await doc.embedPng(bytes);
      } else if (template.file_type === 'JPG') {
        embeddedImage = await doc.embedJpg(bytes);
      } else if (template.file_type === 'PDF') {
        const [p] = await doc.embedPdf(bytes);
        embeddedPdfPage = p;
      }
    } catch {
      // Fallback cleanly to generated guilloche-style design
    }
  }

  const palette = METAL_COLORS[metal];
  const borderColor = rgb(palette.border[0], palette.border[1], palette.border[2]);
  const fillColor = rgb(palette.fill[0], palette.fill[1], palette.fill[2]);
  const textColor = rgb(palette.text[0], palette.text[1], palette.text[2]);
  const ink = rgb(0.08, 0.11, 0.18);
  const muted = rgb(0.35, 0.40, 0.48);

  const sheetCount = Math.ceil(bills.length / 8);
  for (let pageIdx = 0; pageIdx < sheetCount; pageIdx++) {
    const page = doc.addPage([pageW, pageH]);
    const slice = bills.slice(pageIdx * 8, (pageIdx + 1) * 8);

    // Subtle dashed cut guides
    for (let c = 1; c < cols; c++) {
      const gx = margin + c * cellW;
      page.drawLine({
        start: { x: gx, y: margin },
        end: { x: gx, y: pageH - margin },
        thickness: 0.5,
        color: rgb(0.75, 0.78, 0.82),
        dashArray: [4, 4],
      });
    }
    for (let r = 1; r < rows; r++) {
      const gy = margin + r * cellH;
      page.drawLine({
        start: { x: margin, y: gy },
        end: { x: pageW - margin, y: gy },
        thickness: 0.5,
        color: rgb(0.75, 0.78, 0.82),
        dashArray: [4, 4],
      });
    }

    for (let i = 0; i < slice.length; i++) {
      const bill = slice[i];
      const col = i % cols;
      const rowFromTop = Math.floor(i / cols);
      const x = margin + col * cellW;
      const y = pageH - margin - (rowFromTop + 1) * cellH;
      const pad = 6;
      const innerX = x + pad;
      const innerY = y + pad;
      const innerW = cellW - pad * 2;
      const innerH = cellH - pad * 2;

      if (embeddedImage) {
        page.drawImage(embeddedImage, { x: innerX, y: innerY, width: innerW, height: innerH });
      } else if (embeddedPdfPage) {
        page.drawPage(embeddedPdfPage, { x: innerX, y: innerY, width: innerW, height: innerH });
      } else {
        // Default crisp bank certificate design
        page.drawRectangle({
          x: innerX,
          y: innerY,
          width: innerW,
          height: innerH,
          color: fillColor,
          borderColor,
          borderWidth: 2,
        });
        page.drawRectangle({
          x: innerX + 5,
          y: innerY + 5,
          width: innerW - 10,
          height: innerH - 10,
          borderColor,
          borderWidth: 0.6,
        });
        // Header strip
        page.drawRectangle({
          x: innerX + 6,
          y: innerY + innerH - 34,
          width: innerW - 12,
          height: 28,
          color: borderColor,
        });
      }

      // QR code PNG (ECC Level Q for robust classroom scanning)
      const qrDataUrl = await QRCode.toDataURL(bill.qrPayload, {
        errorCorrectionLevel: 'Q',
        margin: 1,
        width: 240,
      });
      const qrImage = await doc.embedPng(qrDataUrl);
      const qrSize = layout?.qr_box?.size
        ? Math.max(54, Math.min(110, layout.qr_box.size * innerH))
        : 86;
      const qrX = layout?.qr_box?.x !== undefined
        ? innerX + layout.qr_box.x * innerW
        : innerX + innerW - qrSize - 14;
      const qrY = layout?.qr_box?.y !== undefined
        ? innerY + (1 - layout.qr_box.y) * innerH - qrSize
        : innerY + 34;

      page.drawRectangle({
        x: qrX - 3,
        y: qrY - 3,
        width: qrSize + 6,
        height: qrSize + 6,
        color: rgb(1, 1, 1),
        borderColor,
        borderWidth: 0.7,
      });
      page.drawImage(qrImage, { x: qrX, y: qrY, width: qrSize, height: qrSize });

      // Bank name header
      const bankNameText = bank.name.toUpperCase().slice(0, 32);
      const bankNameX = layout?.bank_name_pos
        ? innerX + layout.bank_name_pos.x * innerW
        : innerX + 14;
      const bankNameY = layout?.bank_name_pos
        ? innerY + (1 - layout.bank_name_pos.y) * innerH
        : innerY + innerH - 25;
      page.drawText(bankNameText, {
        x: bankNameX,
        y: bankNameY,
        size: layout?.bank_name_pos?.font_size ?? 9.5,
        font: fontBold,
        color: embeddedImage || embeddedPdfPage ? ink : rgb(1, 1, 1),
      });

      // Stamped value badge (e.g. "5 BRONZE", "2 SILVER", "1 GOLD")
      const valueLabel = `${bill.denomination} ${metal}`;
      const labelX = layout?.metal_label_pos
        ? innerX + layout.metal_label_pos.x * innerW
        : innerX + 14;
      const labelY = layout?.metal_label_pos
        ? innerY + (1 - layout.metal_label_pos.y) * innerH
        : innerY + innerH - 72;

      page.drawText(String(bill.denomination), {
        x: labelX,
        y: labelY - 6,
        size: 36,
        font: fontBold,
        color: textColor,
      });
      page.drawText(`${metal} COIN${bill.denomination === 1 ? '' : 'S'}`, {
        x: labelX,
        y: labelY - 26,
        size: layout?.metal_label_pos?.font_size ?? 11.5,
        font: fontBold,
        color: textColor,
      });
      page.drawText(`STAMPED VALUE: ${valueLabel}`, {
        x: innerX + 14,
        y: labelY - 42,
        size: 7.5,
        font: fontBold,
        color: muted,
      });

      // Corner denomination marks
      page.drawText(`${bill.denomination}${METAL_PREFIX[metal][0]}`, {
        x: innerX + innerW - 34,
        y: innerY + innerH - 24,
        size: 10,
        font: fontBold,
        color: embeddedImage || embeddedPdfPage ? ink : rgb(1, 1, 1),
      });

      // Public Serial (separate non-derivable lookup serial)
      const serialX = layout?.public_serial_pos
        ? innerX + layout.public_serial_pos.x * innerW
        : innerX + 14;
      const serialY = layout?.public_serial_pos
        ? innerY + (1 - layout.public_serial_pos.y) * innerH
        : innerY + 30;
      page.drawText(`SERIAL: ${bill.publicSerial}`, {
        x: serialX,
        y: serialY,
        size: layout?.public_serial_pos?.font_size ?? 9.5,
        font: fontMono,
        color: ink,
      });

      page.drawText('PAPER CERTIFICATE ONLY • VERIFY SERIAL ONLINE • FENNLANDIA', {
        x: innerX + 14,
        y: innerY + 13,
        size: 5.8,
        font: fontRegular,
        color: muted,
      });

      page.drawText('SCAN QR', {
        x: qrX + qrSize / 2 - 15,
        y: qrY - 12,
        size: 6,
        font: fontBold,
        color: muted,
      });
    }
  }

  return doc.save();
}

export async function mintBillSheets(
  dbOrClient: DbClient | DatabaseSync,
  params: {
    bankId: string;
    metal: MetalCurrency;
    denomination?: number;
    sheetCount: number;
    mintedBy: string;
    issueImmediately?: boolean;
  }
): Promise<{
  batchId: string;
  billCount: number;
  totalValue: number;
  denomination: number;
  pdfBytes: Uint8Array;
  bills: Array<{ id: string; publicSerial: string; metal: MetalCurrency; denomination: number; status: string; qrPayload: string }>;
}> {
  const db = asDbClient(dbOrClient);
  const denomination = Math.floor(Number(params.denomination ?? 1));
  const sheetCount = Math.floor(Number(params.sheetCount));
  if (!Number.isInteger(denomination) || denomination < 1 || denomination > 100) {
    throw new Error('Bill denomination must be an integer between 1 and 100.');
  }
  if (!Number.isInteger(sheetCount) || sheetCount < 1 || sheetCount > 25) {
    throw new Error('Sheet count must be an integer between 1 and 25.');
  }
  const billCount = sheetCount * 8;
  const totalValue = billCount * denomination;

  const bank = await db.get<BankRow>('SELECT * FROM banks WHERE id = ?', params.bankId);
  if (!bank || bank.status !== 'ACTIVE') throw new Error('Bank must be active to mint bills.');
  if (!(await isCurrencyEnabledForBank(db, params.bankId, params.metal))) {
    throw new Error(`${params.metal} is not enabled for ${bank.name}.`);
  }

  const template = await db.get<{ file_type: string; file_data_b64: string; layout_config_json: string }>(
    `SELECT file_type, file_data_b64, layout_config_json
     FROM bank_templates
     WHERE (bank_id = ? OR bank_id IS NULL) AND metal = ?
     ORDER BY CASE WHEN bank_id IS NULL THEN 1 ELSE 0 END, updated_at DESC
     LIMIT 1`,
    params.bankId,
    params.metal
  );

  const batchId = `mint-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const initialStatus = params.issueImmediately ? 'IN_CIRCULATION' : 'MINTED_UNISSUED';

  const generatedBills: Array<{
    id: string;
    qrSerial: string;
    publicSerial: string;
    hmac: string;
    qrPayload: string;
    metal: MetalCurrency;
    denomination: number;
    status: string;
  }> = [];

  for (let i = 0; i < billCount; i++) {
    const qrSerial = generateQrSerial();
    const publicSerial = generatePublicSerial(params.metal);
    const hmac = computeBillHmac(bank.short_code, params.metal, denomination, qrSerial);
    const qrPayload = `v1|${bank.short_code}|${params.metal}|${denomination}|${qrSerial}|${hmac}`;
    generatedBills.push({
      id: `bill-${crypto.randomUUID()}`,
      qrSerial,
      publicSerial,
      hmac,
      qrPayload,
      metal: params.metal,
      denomination,
      status: initialStatus,
    });
  }

  const pdfBytes = await generate8UpBillsPdf(bank, params.metal, generatedBills, template);

  await db.transaction(async (tx) => {
    const status = await getMetalReserveStatus(tx, params.bankId, params.metal);
    if (status.outstandingValue + totalValue > status.maxIssuableValue) {
      throw new Error(
        `Insufficient vault reserves for ${params.metal}: minting ${billCount} × ${denomination} (${totalValue} value) would push outstanding bills to ${status.outstandingValue + totalValue}, above the 5:1 cap of ${status.maxIssuableValue} (${status.verifiedCoinCount} coins × ${status.reserveMultiplier}x).`
      );
    }

    await tx.run(
      `INSERT INTO mint_batches (id, bank_id, metal, denomination, sheet_count, bill_count, total_value, minted_by, pdf_data, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      batchId,
      params.bankId,
      params.metal,
      denomination,
      sheetCount,
      billCount,
      totalValue,
      params.mintedBy,
      Buffer.from(pdfBytes),
      now
    );

    for (const b of generatedBills) {
      await tx.run(
        `INSERT INTO bills (id, issuing_bank_id, current_bank_id, mint_batch_id, metal, denomination, qr_serial, public_serial, hmac_signature, status, active_cycle_id, spent_note, last_status_changed_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?)`,
        b.id,
        params.bankId,
        params.bankId,
        batchId,
        b.metal,
        b.denomination,
        b.qrSerial,
        b.publicSerial,
        b.hmac,
        b.status,
        now,
        now
      );
    }

    await tx.run(
      `INSERT INTO bank_ledger_entries (id, bank_id, bank_account_id, account_number, currency_code, entry_type, amount_delta, balance_after, reference_type, reference_id, actor_account_number, note, created_at)
       VALUES (?, ?, NULL, NULL, ?, 'ADMIN_ADJUSTMENT', ?, NULL, 'MINT_BATCH', ?, ?, ?, ?)`,
      `led-${crypto.randomUUID()}`,
      params.bankId,
      params.metal,
      totalValue,
      batchId,
      params.mintedBy,
      `Minted ${sheetCount} sheet(s) (${billCount} bills × ${denomination} ${params.metal})`,
      now
    );
  });

  return {
    batchId,
    billCount,
    totalValue,
    denomination,
    pdfBytes,
    bills: generatedBills.map((b) => ({
      id: b.id,
      publicSerial: b.publicSerial,
      metal: b.metal,
      denomination: b.denomination,
      status: b.status,
      qrPayload: b.qrPayload,
    })),
  };
}

export async function issueMintBatchToCirculation(
  dbOrClient: DbClient | DatabaseSync,
  bankId: string,
  batchId: string,
  actorAccount: string
): Promise<{ issuedCount: number }> {
  const db = asDbClient(dbOrClient);
  const now = new Date().toISOString();
  const res = await db.run(
    `UPDATE bills
     SET status = 'IN_CIRCULATION', last_status_changed_at = ?
     WHERE current_bank_id = ? AND mint_batch_id = ? AND status = 'MINTED_UNISSUED'`,
    now,
    bankId,
    batchId
  );
  await db.run(
    `INSERT INTO bank_ledger_entries (id, bank_id, bank_account_id, account_number, currency_code, entry_type, amount_delta, balance_after, reference_type, reference_id, actor_account_number, note, created_at)
     VALUES (?, ?, NULL, NULL, 'BRONZE', 'WITHDRAWAL_BILL', 0, NULL, 'MINT_BATCH_ISSUE', ?, ?, ?, ?)`,
    `led-${crypto.randomUUID()}`,
    bankId,
    batchId,
    actorAccount,
    `Issued ${res.changes} unissued bill(s) to circulation`,
    now
  );
  return { issuedCount: res.changes };
}

export async function openDepositCycle(
  dbOrClient: DbClient | DatabaseSync,
  bankId: string,
  openedBy: string
) {
  const db = asDbClient(dbOrClient);
  const existing = await db.get<Record<string, unknown>>(
    "SELECT * FROM deposit_cycles WHERE bank_id = ? AND status = 'OPEN' AND opened_by = ? ORDER BY opened_at DESC LIMIT 1",
    bankId,
    openedBy
  );
  if (existing) return existing;

  const id = `cyc-${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  const zeroJson = JSON.stringify({ BRONZE: 0, SILVER: 0, GOLD: 0 });
  await db.run(
    `INSERT INTO deposit_cycles (id, bank_id, status, opened_by, verified_by, expected_coins_json, verified_coins_json, expected_bills_json, verified_bills_json, expected_bill_value_json, discrepancy_notes, opened_at, submitted_at, closed_at)
     VALUES (?, ?, 'OPEN', ?, NULL, ?, NULL, ?, NULL, ?, NULL, ?, NULL, NULL)`,
    id,
    bankId,
    openedBy,
    zeroJson,
    zeroJson,
    zeroJson,
    now
  );
  return (await db.get<Record<string, unknown>>('SELECT * FROM deposit_cycles WHERE id = ?', id))!;
}

export async function scanBillIntoCycle(
  dbOrClient: DbClient | DatabaseSync,
  params: {
    bankId: string;
    cycleId: string;
    qrPayload: string;
    depositorAccount: string;
    scannedBy: string;
  }
): Promise<{
  ok: boolean;
  code: string;
  message: string;
  metal?: MetalCurrency;
  denomination?: number;
  publicSerial?: string;
}> {
  const db = asDbClient(dbOrClient);
  const verified = verifyQrPayload(params.qrPayload);
  if (!verified.valid || !verified.qrSerial) {
    return {
      ok: false,
      code: 'COUNTERFEIT',
      message: 'COUNTERFEIT ALERT: QR signature is invalid or altered.',
    };
  }

  return db.transaction(async (tx) => {
    const cycle = await tx.get<{
      id: string;
      bank_id: string;
      status: string;
      expected_bills_json: string;
      expected_bill_value_json: string;
    }>('SELECT * FROM deposit_cycles WHERE id = ? AND bank_id = ?', params.cycleId, params.bankId);
    if (!cycle || cycle.status !== 'OPEN') {
      return { ok: false, code: 'CYCLE_NOT_OPEN', message: 'Deposit cycle is not open.' };
    }

    const bank = await tx.get<BankRow>('SELECT * FROM banks WHERE id = ?', params.bankId);
    const bill = await tx.get<BillRow>('SELECT * FROM bills WHERE qr_serial = ?', verified.qrSerial!);
    if (!bill) {
      return { ok: false, code: 'COUNTERFEIT', message: 'COUNTERFEIT ALERT: Bill serial not found in central registry.' };
    }
    if (bill.status === 'HELD_BY_BANK') {
      return { ok: false, code: 'REPLAY_PHOTOCOPY', message: `REPLAY ALERT: Bill ${bill.public_serial} is already held by the bank and not in circulation.` };
    }
    if (bill.status === 'PENDING_DEPOSIT') {
      return { ok: false, code: 'DUPLICATE_SCAN', message: `DUPLICATE SCAN: Bill ${bill.public_serial} is already scanned in an active deposit cycle.` };
    }
    if (bill.status === 'MINTED_UNISSUED') {
      return { ok: false, code: 'UNISSUED_BILL', message: `UNISSUED BILL: Bill ${bill.public_serial} was never dispensed into circulation.` };
    }
    if (bill.status === 'SPENT') {
      return { ok: false, code: 'ALREADY_SPENT', message: `SPENT BILL: Bill ${bill.public_serial} was already redeemed for a purchase.` };
    }
    if (bill.status === 'VOID') {
      return { ok: false, code: 'VOID_BILL', message: `VOID BILL: Bill ${bill.public_serial} has been permanently retired.` };
    }
    if (bill.current_bank_id !== params.bankId && bank?.allow_cross_bank_bill_deposits !== 1) {
      const ownerBank = await tx.get<{ name: string }>('SELECT name FROM banks WHERE id = ?', bill.current_bank_id);
      return {
        ok: false,
        code: 'WRONG_BANK',
        message: `WRONG BANK: Bill ${bill.public_serial} belongs to ${ownerBank?.name ?? 'another bank'}.`,
      };
    }

    const now = new Date().toISOString();
    const acc = await ensureBankAccount(tx, params.bankId, params.depositorAccount, bill.metal);
    await tx.run(
      "UPDATE bills SET status = 'PENDING_DEPOSIT', active_cycle_id = ?, last_status_changed_at = ? WHERE id = ?",
      params.cycleId,
      now,
      bill.id
    );
    await tx.run(
      `INSERT INTO deposit_cycle_items (id, cycle_id, bank_account_id, account_number, item_type, metal, quantity, denomination, bill_id, scanned_by, created_at)
       VALUES (?, ?, ?, ?, 'BILL', ?, 1, ?, ?, ?, ?)`,
      `ci-${crypto.randomUUID()}`,
      params.cycleId,
      acc.id,
      params.depositorAccount,
      bill.metal,
      bill.denomination,
      bill.id,
      params.scannedBy,
      now
    );
    await tx.run(
      'UPDATE bank_accounts SET pending_balance = ?, updated_at = ? WHERE id = ?',
      round4(new Decimal(acc.pending_balance).plus(bill.denomination)),
      now,
      acc.id
    );

    const expCounts = JSON.parse(cycle.expected_bills_json) as Record<MetalCurrency, number>;
    const expValues = JSON.parse(cycle.expected_bill_value_json) as Record<MetalCurrency, number>;
    expCounts[bill.metal] = (expCounts[bill.metal] ?? 0) + 1;
    expValues[bill.metal] = (expValues[bill.metal] ?? 0) + bill.denomination;
    await tx.run(
      'UPDATE deposit_cycles SET expected_bills_json = ?, expected_bill_value_json = ? WHERE id = ?',
      JSON.stringify(expCounts),
      JSON.stringify(expValues),
      params.cycleId
    );

    return {
      ok: true,
      code: 'ACCEPTED',
      message: `Accepted ${bill.denomination} ${bill.metal} (${bill.public_serial})`,
      metal: bill.metal,
      denomination: bill.denomination,
      publicSerial: bill.public_serial,
    };
  });
}

export async function recordCoinDeposit(
  dbOrClient: DbClient | DatabaseSync,
  params: {
    bankId: string;
    cycleId: string;
    depositorAccount: string;
    metal: MetalCurrency;
    quantity: number;
    scannedBy: string;
  }
) {
  const db = asDbClient(dbOrClient);
  const qty = Math.floor(Number(params.quantity));
  if (!Number.isInteger(qty) || qty < 1) throw new Error('Coin quantity must be a positive integer.');

  return db.transaction(async (tx) => {
    const cycle = await tx.get<{ id: string; status: string; expected_coins_json: string }>(
      'SELECT * FROM deposit_cycles WHERE id = ? AND bank_id = ?',
      params.cycleId,
      params.bankId
    );
    if (!cycle || cycle.status !== 'OPEN') throw new Error('Deposit cycle is not open.');

    const now = new Date().toISOString();
    const acc = await ensureBankAccount(tx, params.bankId, params.depositorAccount, params.metal);
    await tx.run(
      `INSERT INTO deposit_cycle_items (id, cycle_id, bank_account_id, account_number, item_type, metal, quantity, denomination, bill_id, scanned_by, created_at)
       VALUES (?, ?, ?, ?, 'COIN', ?, ?, 1, NULL, ?, ?)`,
      `ci-${crypto.randomUUID()}`,
      params.cycleId,
      acc.id,
      params.depositorAccount,
      params.metal,
      qty,
      params.scannedBy,
      now
    );
    await tx.run(
      'UPDATE bank_accounts SET pending_balance = ?, updated_at = ? WHERE id = ?',
      round4(new Decimal(acc.pending_balance).plus(qty)),
      now,
      acc.id
    );
    const expCoins = JSON.parse(cycle.expected_coins_json) as Record<MetalCurrency, number>;
    expCoins[params.metal] = (expCoins[params.metal] ?? 0) + qty;
    await tx.run(
      'UPDATE deposit_cycles SET expected_coins_json = ? WHERE id = ?',
      JSON.stringify(expCoins),
      params.cycleId
    );
    return { ok: true, expectedCoins: expCoins };
  });
}

export async function markBillSpent(
  dbOrClient: DbClient | DatabaseSync,
  params: { bankId: string; qrPayload: string; actorAccount: string; note?: string }
) {
  const db = asDbClient(dbOrClient);
  const verified = verifyQrPayload(params.qrPayload);
  if (!verified.valid || !verified.qrSerial) {
    return { ok: false, code: 'COUNTERFEIT', message: 'Invalid QR signature — possible counterfeit bill.' };
  }
  const bill = await db.get<BillRow>('SELECT * FROM bills WHERE qr_serial = ?', verified.qrSerial);
  if (!bill) {
    return { ok: false, code: 'COUNTERFEIT', message: 'Bill not found in central registry.' };
  }
  if (bill.status !== 'IN_CIRCULATION') {
    return { ok: false, code: 'NOT_CIRCULATING', message: `Bill ${bill.public_serial} cannot be spent (current status: ${bill.status}).` };
  }
  const now = new Date().toISOString();
  const spentNote = (params.note ?? 'Store/classroom purchase').trim().slice(0, 140);
  await db.transaction(async (tx) => {
    await tx.run(
      "UPDATE bills SET status = 'SPENT', spent_note = ?, last_status_changed_at = ? WHERE id = ?",
      spentNote,
      now,
      bill.id
    );
    await tx.run(
      `INSERT INTO bank_ledger_entries (id, bank_id, bank_account_id, account_number, currency_code, entry_type, amount_delta, balance_after, reference_type, reference_id, actor_account_number, note, created_at)
       VALUES (?, ?, NULL, NULL, ?, 'BILL_SPENT', ?, NULL, 'BILL', ?, ?, ?, ?)`,
      `led-${crypto.randomUUID()}`,
      bill.current_bank_id,
      bill.metal,
      -bill.denomination,
      bill.id,
      params.actorAccount,
      `Bill ${bill.public_serial} (${bill.denomination} ${bill.metal}) marked SPENT: ${spentNote}`,
      now
    );
  });
  return {
    ok: true,
    code: 'SPENT',
    message: `Bill ${bill.public_serial} (${bill.denomination} ${bill.metal}) marked as spent.`,
    metal: bill.metal,
    denomination: bill.denomination,
    publicSerial: bill.public_serial,
  };
}

export async function submitDepositCycle(
  dbOrClient: DbClient | DatabaseSync,
  bankId: string,
  cycleId: string
) {
  const db = asDbClient(dbOrClient);
  const now = new Date().toISOString();
  const cycle = await db.get<{ status: string }>(
    'SELECT status FROM deposit_cycles WHERE id = ? AND bank_id = ?',
    cycleId,
    bankId
  );
  if (!cycle || cycle.status !== 'OPEN') throw new Error('Only OPEN cycles can be submitted.');
  await db.run(
    "UPDATE deposit_cycles SET status = 'PENDING_VERIFICATION', submitted_at = ? WHERE id = ?",
    now,
    cycleId
  );
  return db.get<Record<string, unknown>>('SELECT * FROM deposit_cycles WHERE id = ?', cycleId);
}

export async function verifyDepositCycle(
  dbOrClient: DbClient | DatabaseSync,
  params: {
    bankId: string;
    cycleId: string;
    verifierAccount: string;
    verifiedCoins: Record<MetalCurrency, number>;
    verifiedBills: Record<MetalCurrency, number>;
    adminOverride?: boolean;
    notes?: string;
  }
): Promise<{ status: 'VERIFIED_CLOSED' | 'DISCREPANCY'; errorStatus?: number; message: string }> {
  const db = asDbClient(dbOrClient);
  const cycle = await db.get<{
    id: string;
    bank_id: string;
    status: string;
    opened_by: string;
    expected_coins_json: string;
    expected_bills_json: string;
  }>('SELECT * FROM deposit_cycles WHERE id = ? AND bank_id = ?', params.cycleId, params.bankId);
  if (!cycle) throw new Error('Deposit cycle not found.');
  if (cycle.status !== 'PENDING_VERIFICATION' && !(params.adminOverride && cycle.status === 'DISCREPANCY')) {
    throw new Error(`Cycle cannot be verified from status ${cycle.status}.`);
  }
  if (cycle.opened_by === params.verifierAccount && !params.adminOverride) {
    return {
      status: 'DISCREPANCY',
      errorStatus: 403,
      message: 'Dual-control rule: the banker who opened a deposit cycle cannot verify it. Ask a second banker to count and verify.',
    };
  }

  const expCoins = JSON.parse(cycle.expected_coins_json) as Record<MetalCurrency, number>;
  const expBills = JSON.parse(cycle.expected_bills_json) as Record<MetalCurrency, number>;
  const mismatches: string[] = [];

  for (const m of METAL_CURRENCIES) {
    const vc = Number(params.verifiedCoins[m] ?? 0);
    const ec = Number(expCoins[m] ?? 0);
    const vb = Number(params.verifiedBills[m] ?? 0);
    const eb = Number(expBills[m] ?? 0);
    if (vc !== ec) mismatches.push(`${m} coins: counted ${vc}, expected ${ec}`);
    if (vb !== eb) mismatches.push(`${m} bills: counted ${vb}, expected ${eb}`);
  }

  const now = new Date().toISOString();
  if (mismatches.length > 0 && !params.adminOverride) {
    await db.run(
      `UPDATE deposit_cycles
       SET status = 'DISCREPANCY', verified_by = ?, verified_coins_json = ?, verified_bills_json = ?, discrepancy_notes = ?
       WHERE id = ?`,
      params.verifierAccount,
      JSON.stringify(params.verifiedCoins),
      JSON.stringify(params.verifiedBills),
      mismatches.join('; '),
      params.cycleId
    );
    return {
      status: 'DISCREPANCY',
      message: `Physical count mismatch recorded (${mismatches.join('; ')}). No balances or reserves were credited.`,
    };
  }

  await db.transaction(async (tx) => {
    const items = await tx.all<{
      id: string;
      bank_account_id: string;
      account_number: string;
      item_type: 'COIN' | 'BILL';
      metal: MetalCurrency;
      quantity: number;
      denomination: number;
      bill_id: string | null;
    }>('SELECT * FROM deposit_cycle_items WHERE cycle_id = ?', params.cycleId);

    for (const item of items) {
      const value = new Decimal(item.quantity).mul(item.denomination).toNumber();
      if (item.item_type === 'COIN') {
        await tx.run(
          `UPDATE bank_vault_reserves
           SET verified_coin_count = verified_coin_count + ?, updated_at = ?
           WHERE bank_id = ? AND metal = ?`,
          item.quantity,
          now,
          params.bankId,
          item.metal
        );
      } else if (item.bill_id) {
        await tx.run(
          "UPDATE bills SET status = 'HELD_BY_BANK', active_cycle_id = NULL, last_status_changed_at = ? WHERE id = ?",
          now,
          item.bill_id
        );
      }

      const acc = await tx.get<{ balance: number; pending_balance: number }>(
        'SELECT balance, pending_balance FROM bank_accounts WHERE id = ?',
        item.bank_account_id
      );
      if (acc) {
        const nextPending = Math.max(0, round4(new Decimal(acc.pending_balance).minus(value)));
        const nextBal = round4(new Decimal(acc.balance).plus(value));
        await tx.run(
          'UPDATE bank_accounts SET balance = ?, pending_balance = ?, updated_at = ? WHERE id = ?',
          nextBal,
          nextPending,
          now,
          item.bank_account_id
        );
        await tx.run(
          `INSERT INTO bank_ledger_entries (id, bank_id, bank_account_id, account_number, currency_code, entry_type, amount_delta, balance_after, reference_type, reference_id, actor_account_number, note, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'DEPOSIT_CYCLE', ?, ?, ?, ?)`,
          `led-${crypto.randomUUID()}`,
          params.bankId,
          item.bank_account_id,
          item.account_number,
          item.metal,
          item.item_type === 'COIN' ? 'COIN_DEPOSIT' : 'BILL_DEPOSIT',
          value,
          nextBal,
          params.cycleId,
          params.verifierAccount,
          item.item_type === 'COIN'
            ? `Verified ${item.quantity} physical ${item.metal} coin(s)`
            : `Verified ${item.denomination} ${item.metal} paper bill`,
          now
        );
      }
    }

    await tx.run(
      `UPDATE deposit_cycles
       SET status = 'VERIFIED_CLOSED', verified_by = ?, verified_coins_json = ?, verified_bills_json = ?, discrepancy_notes = ?, closed_at = ?
       WHERE id = ?`,
      params.verifierAccount,
      JSON.stringify(params.verifiedCoins),
      JSON.stringify(params.verifiedBills),
      params.notes ?? null,
      now,
      params.cycleId
    );
  });

  return {
    status: 'VERIFIED_CLOSED',
    message: 'Deposit cycle verified and closed. Vault reserves and account balances have been updated.',
  };
}

/**
 * Paper-only withdrawal: physical coins NEVER leave the vault.
 * Bankers dispense paper certificates representing the physical coinage.
 */
export async function processPaperWithdrawal(
  dbOrClient: DbClient | DatabaseSync,
  params: {
    bankId: string;
    customerAccount: string;
    metal: MetalCurrency;
    bankerAccount: string;
    withdrawalType?: 'BILL' | 'COIN';
    qrPayloads?: string[];
    billIds?: string[];
  }
) {
  if (params.withdrawalType === 'COIN') {
    throw new Error('Physical coins stay permanently in the bank vault. Only paper bills representing physical coinage may be withdrawn.');
  }
  const db = asDbClient(dbOrClient);
  await assertFundsNotFrozen(db, params.customerAccount);
  const now = new Date().toISOString();

  return db.transaction(async (tx) => {
    const billsToIssue: BillRow[] = [];

    if (params.qrPayloads && params.qrPayloads.length > 0) {
      for (const payload of params.qrPayloads) {
        const v = verifyQrPayload(payload);
        if (!v.valid || !v.qrSerial) throw new Error('Invalid or tampered QR code in withdrawal list.');
        const bill = await tx.get<BillRow>('SELECT * FROM bills WHERE qr_serial = ?', v.qrSerial);
        if (!bill) throw new Error('Bill not found in central registry.');
        billsToIssue.push(bill);
      }
    } else if (params.billIds && params.billIds.length > 0) {
      for (const id of params.billIds) {
        const bill = await tx.get<BillRow>('SELECT * FROM bills WHERE id = ?', id);
        if (!bill) throw new Error(`Bill ${id} not found.`);
        billsToIssue.push(bill);
      }
    } else {
      throw new Error('Scan or select at least one paper bill to dispense.');
    }

    const seen = new Set<string>();
    let totalValue = new Decimal(0);
    for (const bill of billsToIssue) {
      if (seen.has(bill.id)) throw new Error(`Duplicate bill ${bill.public_serial} in withdrawal.`);
      seen.add(bill.id);
      if (bill.current_bank_id !== params.bankId) {
        throw new Error(`Bill ${bill.public_serial} does not belong to this bank.`);
      }
      if (bill.metal !== params.metal) {
        throw new Error(`Bill ${bill.public_serial} is ${bill.metal}, expected ${params.metal}.`);
      }
      if (bill.status !== 'HELD_BY_BANK' && bill.status !== 'MINTED_UNISSUED') {
        throw new Error(`Bill ${bill.public_serial} is not available in the bank (status: ${bill.status}).`);
      }
      totalValue = totalValue.plus(bill.denomination);
    }

    const acc = await ensureBankAccount(tx, params.bankId, params.customerAccount, params.metal);
    const totalNum = round4(totalValue);
    if (acc.balance < totalNum) {
      throw new Error(`Insufficient ${params.metal} balance: account has ${acc.balance}, withdrawal needs ${totalNum}.`);
    }

    const nextBal = round4(new Decimal(acc.balance).minus(totalValue));
    await tx.run(
      'UPDATE bank_accounts SET balance = ?, updated_at = ? WHERE id = ?',
      nextBal,
      now,
      acc.id
    );

    for (const bill of billsToIssue) {
      await tx.run(
        "UPDATE bills SET status = 'IN_CIRCULATION', last_status_changed_at = ? WHERE id = ?",
        now,
        bill.id
      );
      await tx.run(
        `INSERT INTO bank_ledger_entries (id, bank_id, bank_account_id, account_number, currency_code, entry_type, amount_delta, balance_after, reference_type, reference_id, actor_account_number, note, created_at)
         VALUES (?, ?, ?, ?, ?, 'WITHDRAWAL_BILL', ?, ?, 'BILL', ?, ?, ?, ?)`,
        `led-${crypto.randomUUID()}`,
        params.bankId,
        acc.id,
        params.customerAccount,
        params.metal,
        -bill.denomination,
        nextBal,
        bill.id,
        params.bankerAccount,
        `Withdrew paper bill ${bill.public_serial} (${bill.denomination} ${bill.metal})`,
        now
      );
    }

    return {
      ok: true,
      dispensedCount: billsToIssue.length,
      totalValue: totalNum,
      balanceAfter: nextBal,
      publicSerials: billsToIssue.map((b) => b.public_serial),
    };
  });
}

/**
 * Public bill legitimacy lookup — strictly NEVER exposes qr_serial, hmac_signature, or owner identity.
 */
export async function verifyPublicSerial(
  dbOrClient: DbClient | DatabaseSync,
  publicSerialRaw: string
) {
  const db = asDbClient(dbOrClient);
  const serial = String(publicSerialRaw ?? '').trim().toUpperCase();
  if (!serial) {
    return { found: false, legitimateInCirculation: false, status: 'NOT_FOUND' };
  }
  const bill = await db.get<{
    metal: MetalCurrency;
    denomination: number;
    status: string;
    current_bank_id: string;
    issuing_bank_id: string;
    created_at: string;
    last_status_changed_at: string;
    spent_note: string | null;
  }>(
    `SELECT metal, denomination, status, current_bank_id, issuing_bank_id, created_at, last_status_changed_at, spent_note
     FROM bills
     WHERE UPPER(public_serial) = ?`,
    serial
  );
  if (!bill) {
    return { found: false, legitimateInCirculation: false, status: 'NOT_FOUND', publicSerial: serial };
  }
  const curBank = await db.get<{ name: string }>('SELECT name FROM banks WHERE id = ?', bill.current_bank_id);
  const issBank = await db.get<{ name: string }>('SELECT name FROM banks WHERE id = ?', bill.issuing_bank_id);
  const priceRow = await db.get<{ current_price: number }>('SELECT current_price FROM sim_assets WHERE symbol = ?', bill.metal);
  const deltaUnitPrice = Number(priceRow?.current_price ?? (bill.metal === 'GOLD' ? 100 : bill.metal === 'SILVER' ? 10 : 1));
  const deltaValue = round4(new Decimal(bill.denomination).mul(deltaUnitPrice));
  return {
    found: true,
    publicSerial: serial,
    legitimateInCirculation: bill.status === 'IN_CIRCULATION',
    status: bill.status,
    metal: bill.metal,
    denomination: Number(bill.denomination),
    valueLabel: `${bill.denomination} ${bill.metal}`,
    deltaUnitPrice,
    deltaValue,
    currentBankName: curBank?.name ?? 'National Reserve Bank',
    issuingBankName: issBank?.name ?? 'National Reserve Bank',
    issuedAt: bill.created_at,
    lastStatusChangedAt: bill.last_status_changed_at,
  };
}

/**
 * Keeps a user's unified Delta (Δ) balance synchronized across
 * National Reserve Bank (bank_accounts) and the Exchange (sim_user_balances).
 * When `absoluteBalance` is provided, both mirrors are set directly to it.
 */
export async function syncDeltaWithBankAndExchange(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string,
  deltaChange: number,
  reason: string,
  absoluteBalance?: number
): Promise<void> {
  if (!Number.isFinite(deltaChange)) return;
  if (absoluteBalance === undefined && !deltaChange) return;
  const db = asDbClient(dbOrClient);
  const now = new Date().toISOString();

  // 1. Update National Reserve Bank DELTA account
  const acc = await ensureBankAccount(db, NATIONAL_RESERVE_BANK_ID, accountNumber, 'DELTA');
  const nextBank =
    absoluteBalance !== undefined
      ? Math.max(0, round4(absoluteBalance))
      : Math.max(0, round4(new Decimal(acc.balance).plus(deltaChange)));
  await db.run('UPDATE bank_accounts SET balance = ?, updated_at = ? WHERE id = ?', nextBank, now, acc.id);
  if (Math.abs(deltaChange) > 0.00005) {
    await db.run(
      `INSERT INTO bank_ledger_entries (id, bank_id, bank_account_id, account_number, currency_code, entry_type, amount_delta, balance_after, reference_type, reference_id, actor_account_number, note, created_at)
       VALUES (?, ?, ?, ?, 'DELTA', ?, ?, ?, 'APP_DELTA', ?, ?, ?, ?)`,
      `led-${crypto.randomUUID()}`,
      NATIONAL_RESERVE_BANK_ID,
      acc.id,
      accountNumber,
      deltaChange >= 0 ? 'APP_EARNING_DEPOSIT' : 'APP_SPEND',
      round4(deltaChange),
      nextBank,
      `delta-${Date.now()}`,
      accountNumber,
      reason,
      now
    );
  }

  // 2. Mirror DELTA balance on the Exchange trading wallet
  const existing = await db.get<{ balance: number }>(
    "SELECT balance FROM sim_user_balances WHERE account_number = ? AND symbol = 'DELTA'",
    accountNumber
  );
  if (!existing) {
    const seed =
      absoluteBalance !== undefined
        ? Math.max(0, round4(absoluteBalance))
        : Math.max(0, round4(deltaChange));
    await db.run(
      `INSERT INTO sim_user_balances (account_number, symbol, balance, staked_balance, escrowed_balance, updated_at)
       VALUES (?, 'DELTA', ?, 0, 0, ?)
       ON CONFLICT (account_number, symbol) DO UPDATE SET balance = ?, updated_at = ?`,
      accountNumber,
      seed,
      now,
      seed,
      now
    );
  } else {
    const nextSim =
      absoluteBalance !== undefined
        ? Math.max(0, round4(absoluteBalance))
        : Math.max(0, round4(new Decimal(existing.balance).plus(deltaChange)));
    await db.run(
      "UPDATE sim_user_balances SET balance = ?, updated_at = ? WHERE account_number = ? AND symbol = 'DELTA'",
      nextSim,
      now,
      accountNumber
    );
  }
}

/**
 * Ensures a user's unified Delta (Δ) row exists on the Exchange and National Reserve Bank,
 * seeding from the highest existing overall balance (user_wallets.delta, bank_accounts.DELTA, users.platform_points)
 * if they don't have a sim_user_balances.DELTA row yet.
 */
export async function ensureUnifiedDeltaSynced(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string
): Promise<{ balance: number; stakedBalance: number; escrowedBalance: number }> {
  const db = asDbClient(dbOrClient);
  const existing = await db.get<{ balance: number; staked_balance: number; escrowed_balance: number }>(
    "SELECT balance, staked_balance, escrowed_balance FROM sim_user_balances WHERE account_number = ? AND symbol = 'DELTA'",
    accountNumber
  );
  if (existing) {
    return {
      balance: Number(existing.balance),
      stakedBalance: Number(existing.staked_balance),
      escrowedBalance: Number(existing.escrowed_balance),
    };
  }

  const now = new Date().toISOString();
  const walletRow = await db.get<{ balance: number }>(
    "SELECT balance FROM user_wallets WHERE account_number = ? AND currency_code = 'delta'",
    accountNumber
  );
  const userRow = await db.get<{ platform_points: number }>(
    'SELECT platform_points FROM users WHERE account_number = ?',
    accountNumber
  );
  const bankAcc = await ensureBankAccount(db, NATIONAL_RESERVE_BANK_ID, accountNumber, 'DELTA');

  const walletDelta = Number(walletRow?.balance ?? 0);
  const platformPoints = Number(userRow?.platform_points ?? 0);
  const bankDelta = Number(bankAcc.balance ?? 0);
  const seed = Math.max(0, round4(Math.max(walletDelta, bankDelta, platformPoints)));

  await db.run(
    `INSERT INTO sim_user_balances (account_number, symbol, balance, staked_balance, escrowed_balance, updated_at)
     VALUES (?, 'DELTA', ?, 0, 0, ?)
     ON CONFLICT (account_number, symbol) DO NOTHING`,
    accountNumber,
    seed,
    now
  );

  if (seed > bankDelta + 0.0001) {
    await db.run('UPDATE bank_accounts SET balance = ?, updated_at = ? WHERE id = ?', seed, now, bankAcc.id);
    await db.run(
      `INSERT INTO bank_ledger_entries (id, bank_id, bank_account_id, account_number, currency_code, entry_type, amount_delta, balance_after, reference_type, reference_id, actor_account_number, note, created_at)
       VALUES (?, ?, ?, ?, 'DELTA', 'APP_EARNING_DEPOSIT', ?, ?, 'APP_DELTA', ?, ?, ?, ?)`,
      `led-${crypto.randomUUID()}`,
      NATIONAL_RESERVE_BANK_ID,
      bankAcc.id,
      accountNumber,
      round4(seed - bankDelta),
      seed,
      `unified-sync-${Date.now()}`,
      accountNumber,
      'Unified Delta balance synced to National Reserve Bank',
      now
    );
  }

  if (seed > walletDelta + 0.0001) {
    const roundedWallet = new Decimal(seed).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
    await db.run(
      `INSERT INTO user_wallets (account_number, currency_code, balance)
       VALUES (?, 'delta', ?)
       ON CONFLICT (account_number, currency_code) DO UPDATE SET balance = ?`,
      accountNumber,
      roundedWallet,
      roundedWallet
    );
  }

  const finalRow = await db.get<{ balance: number; staked_balance: number; escrowed_balance: number }>(
    "SELECT balance, staked_balance, escrowed_balance FROM sim_user_balances WHERE account_number = ? AND symbol = 'DELTA'",
    accountNumber
  );
  return {
    balance: Number(finalRow?.balance ?? seed),
    stakedBalance: Number(finalRow?.staked_balance ?? 0),
    escrowedBalance: Number(finalRow?.escrowed_balance ?? 0),
  };
}

/**
 * Mirrors an updated available Exchange DELTA balance back to the user's overall account
 * (user_wallets.delta, users.platform_points) and National Reserve Bank (bank_accounts.DELTA).
 */
export async function syncExchangeDeltaToOverallAccount(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string,
  newAvailableDelta: number,
  deltaChange: number,
  note: string
): Promise<void> {
  const db = asDbClient(dbOrClient);
  const now = new Date().toISOString();
  const safeVal = Math.max(0, round4(newAvailableDelta));
  const walletVal = new Decimal(safeVal).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();

  await db.run(
    `INSERT INTO user_wallets (account_number, currency_code, balance)
     VALUES (?, 'delta', ?)
     ON CONFLICT (account_number, currency_code) DO UPDATE SET balance = ?`,
    accountNumber,
    walletVal,
    walletVal
  );

  await db.run(
    'UPDATE users SET platform_points = ? WHERE account_number = ?',
    Math.max(0, Math.round(safeVal)),
    accountNumber
  );

  const acc = await ensureBankAccount(db, NATIONAL_RESERVE_BANK_ID, accountNumber, 'DELTA');
  await db.run('UPDATE bank_accounts SET balance = ?, updated_at = ? WHERE id = ?', safeVal, now, acc.id);
  if (Math.abs(deltaChange) > 0.00005) {
    await db.run(
      `INSERT INTO bank_ledger_entries (id, bank_id, bank_account_id, account_number, currency_code, entry_type, amount_delta, balance_after, reference_type, reference_id, actor_account_number, note, created_at)
       VALUES (?, ?, ?, ?, 'DELTA', ?, ?, ?, 'MARKET_SIM', ?, ?, ?, ?)`,
      `led-${crypto.randomUUID()}`,
      NATIONAL_RESERVE_BANK_ID,
      acc.id,
      accountNumber,
      deltaChange >= 0 ? 'EXCHANGE_CREDIT' : 'EXCHANGE_DEBIT',
      round4(deltaChange),
      safeVal,
      `ex-${Date.now()}`,
      accountNumber,
      note,
      now
    );
  }
}

/**
 * Syncs newly earned app currency into the user's National Reserve Bank account (always normalized to DELTA).
 */
export async function syncAppCurrencyDepositToPrimaryBank(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string,
  _currencyCode: string,
  deltaAmount: number,
  reason: string
): Promise<void> {
  if (!deltaAmount || deltaAmount <= 0) return;
  await syncDeltaWithBankAndExchange(dbOrClient, accountNumber, deltaAmount, reason);
}

export async function selectUserPrimaryBank(
  dbOrClient: DbClient | DatabaseSync,
  accountNumber: string,
  bankId: string
): Promise<{ bankId: string; syncedCurrencies: Record<string, number> }> {
  const db = asDbClient(dbOrClient);
  const bank = await db.get<BankRow>('SELECT * FROM banks WHERE id = ? AND status = \'ACTIVE\'', bankId);
  if (!bank) throw new Error('Selected bank is not active.');

  const syncedCurrencies: Record<string, number> = {};
  const now = new Date().toISOString();

  await db.transaction(async (tx) => {
    await tx.run('UPDATE users SET primary_bank_id = ? WHERE account_number = ?', bankId, accountNumber);

    const enabledList = await getBankEnabledCurrencies(tx, bankId);
    for (const item of enabledList) {
      if (item.enabled) {
        await ensureBankAccount(tx, bankId, accountNumber, item.currencyCode);
      }
    }

    // Sync any positive app wallet balance not yet deposited into this user's bank accounts
    const wallets = await tx.all<{ currency_code: string; balance: number }>(
      'SELECT currency_code, balance FROM user_wallets WHERE account_number = ? AND balance > 0',
      accountNumber
    );
    for (const w of wallets) {
      if (!(await isCurrencyEnabledForBank(tx, bankId, w.currency_code))) continue;
      const alreadyRow = await tx.get<{ total: number | null }>(
        `SELECT SUM(amount_delta) as total
         FROM bank_ledger_entries
         WHERE account_number = ? AND currency_code = ? AND reference_type = 'APP_WALLET'`,
        accountNumber,
        w.currency_code
      );
      const alreadySynced = new Decimal(alreadyRow?.total ?? 0);
      const diff = new Decimal(w.balance).minus(alreadySynced);
      if (diff.gt(0.0001)) {
        const acc = await ensureBankAccount(tx, bankId, accountNumber, w.currency_code);
        const addVal = round4(diff);
        const nextBal = round4(new Decimal(acc.balance).plus(addVal));
        await tx.run(
          'UPDATE bank_accounts SET balance = ?, updated_at = ? WHERE id = ?',
          nextBal,
          now,
          acc.id
        );
        await tx.run(
          `INSERT INTO bank_ledger_entries (id, bank_id, bank_account_id, account_number, currency_code, entry_type, amount_delta, balance_after, reference_type, reference_id, actor_account_number, note, created_at)
           VALUES (?, ?, ?, ?, ?, 'APP_EARNING_DEPOSIT', ?, ?, 'APP_WALLET', ?, ?, ?, ?)`,
          `led-${crypto.randomUUID()}`,
          bankId,
          acc.id,
          accountNumber,
          w.currency_code,
          addVal,
          nextBal,
          `sync-${bankId}-${w.currency_code}`,
          accountNumber,
          `Initial deposit sync of ${w.currency_code} earned balance to ${bank.name}`,
          now
        );
        syncedCurrencies[w.currency_code] = addVal;
      }
    }
  });

  return { bankId, syncedCurrencies };
}

export async function runAprAccrual(
  dbOrClient: DbClient | DatabaseSync,
  params: {
    bankId: string;
    currencyCode: string;
    periodKey: string;
    triggerType: 'SCHEDULED' | 'MANUAL';
    executedBy: string;
  }
): Promise<{ alreadyRan: boolean; totalInterestCredited: number; accountsCreditedCount: number; aprPercent: number }> {
  const db = asDbClient(dbOrClient);
  const existing = await db.get<{ id: string }>(
    'SELECT id FROM bank_apr_runs WHERE bank_id = ? AND currency_code = ? AND period_key = ?',
    params.bankId,
    params.currencyCode,
    params.periodKey
  );
  if (existing) {
    return { alreadyRan: true, totalInterestCredited: 0, accountsCreditedCount: 0, aprPercent: 0 };
  }

  const cfg = await db.get<{
    apr_percent: number;
    compounding_frequency: 'DAILY' | 'WEEKLY' | 'MANUAL';
    enabled: number;
  }>(
    'SELECT apr_percent, compounding_frequency, enabled FROM bank_apr_configs WHERE bank_id = ? AND currency_code = ?',
    params.bankId,
    params.currencyCode
  );
  if (!cfg || !cfg.enabled || Number(cfg.apr_percent) <= 0) {
    return { alreadyRan: false, totalInterestCredited: 0, accountsCreditedCount: 0, aprPercent: 0 };
  }

  const apr = new Decimal(cfg.apr_percent);
  const divisor = cfg.compounding_frequency === 'WEEKLY' ? 52 : cfg.compounding_frequency === 'DAILY' ? 365 : 12;
  const periodRate = apr.div(100).div(divisor);
  const now = new Date().toISOString();
  const runId = `apr-${crypto.randomUUID()}`;
  let totalCredited = new Decimal(0);
  let accountsCredited = 0;

  await db.transaction(async (tx) => {
    const accounts = await tx.all<{ id: string; account_number: string; balance: number }>(
      "SELECT id, account_number, balance FROM bank_accounts WHERE bank_id = ? AND currency_code = ? AND status = 'ACTIVE' AND balance > 0",
      params.bankId,
      params.currencyCode
    );
    for (const acc of accounts) {
      const interest = new Decimal(acc.balance).mul(periodRate).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
      if (interest.lte(0)) continue;
      const nextBal = round4(new Decimal(acc.balance).plus(interest));
      await tx.run(
        'UPDATE bank_accounts SET balance = ?, updated_at = ? WHERE id = ?',
        nextBal,
        now,
        acc.id
      );
      await tx.run(
        `INSERT INTO bank_ledger_entries (id, bank_id, bank_account_id, account_number, currency_code, entry_type, amount_delta, balance_after, reference_type, reference_id, actor_account_number, note, created_at)
         VALUES (?, ?, ?, ?, ?, 'APR_INTEREST', ?, ?, 'APR_RUN', ?, ?, ?, ?)`,
        `led-${crypto.randomUUID()}`,
        params.bankId,
        acc.id,
        acc.account_number,
        params.currencyCode,
        interest.toNumber(),
        nextBal,
        runId,
        params.executedBy,
        `APR interest (${apr.toFixed(2)}% ${cfg.compounding_frequency}) for ${params.periodKey}`,
        now
      );
      totalCredited = totalCredited.plus(interest);
      accountsCredited += 1;
    }

    await tx.run(
      `INSERT INTO bank_apr_runs (id, bank_id, currency_code, period_key, apr_percent_applied, total_interest_credited, accounts_credited_count, trigger_type, executed_by, executed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      runId,
      params.bankId,
      params.currencyCode,
      params.periodKey,
      apr.toNumber(),
      round4(totalCredited),
      accountsCredited,
      params.triggerType,
      params.executedBy,
      now
    );
  });

  return {
    alreadyRan: false,
    totalInterestCredited: round4(totalCredited),
    accountsCreditedCount: accountsCredited,
    aprPercent: apr.toNumber(),
  };
}

export async function originateLoan(
  dbOrClient: DbClient | DatabaseSync,
  params: {
    bankId: string;
    borrowerAccount: string;
    currencyCode: string;
    principal: number;
    aprPercent: number;
    interestModel?: 'SIMPLE' | 'COMPOUND_DAILY' | 'COMPOUND_WEEKLY';
    termDays: number;
    originatedBy: string;
  }
) {
  const db = asDbClient(dbOrClient);
  const principal = new Decimal(params.principal);
  if (principal.lte(0)) throw new Error('Loan principal must be greater than zero.');
  if (isMetalCurrency(params.currencyCode)) {
    const status = await getMetalReserveStatus(db, params.bankId, params.currencyCode);
    if (status.underReserved) {
      throw new Error(`${params.currencyCode} is currently UNDER_RESERVED at this bank. New loans are blocked until reserves are restored.`);
    }
  }

  const now = new Date().toISOString();
  const dueAt = new Date(Date.now() + Math.max(1, params.termDays) * 86400_000).toISOString();
  const loanId = `loan-${crypto.randomUUID().slice(0, 12)}`;

  await db.transaction(async (tx) => {
    const acc = await ensureBankAccount(tx, params.bankId, params.borrowerAccount, params.currencyCode);
    const nextBal = round4(new Decimal(acc.balance).plus(principal));
    await tx.run(
      'UPDATE bank_accounts SET balance = ?, updated_at = ? WHERE id = ?',
      nextBal,
      now,
      acc.id
    );
    await tx.run(
      `INSERT INTO bank_loans (id, bank_id, borrower_account, bank_account_id, currency_code, principal, apr_percent, interest_model, term_days, accrued_interest, remaining_balance, status, originated_by, due_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'ACTIVE', ?, ?, ?)`,
      loanId,
      params.bankId,
      params.borrowerAccount,
      acc.id,
      params.currencyCode,
      round4(principal),
      round4(params.aprPercent),
      params.interestModel ?? 'SIMPLE',
      Math.max(1, Math.floor(params.termDays)),
      round4(principal),
      params.originatedBy,
      dueAt,
      now
    );
    await tx.run(
      `INSERT INTO bank_ledger_entries (id, bank_id, bank_account_id, account_number, currency_code, entry_type, amount_delta, balance_after, reference_type, reference_id, actor_account_number, note, created_at)
       VALUES (?, ?, ?, ?, ?, 'LOAN_DISBURSEMENT', ?, ?, 'LOAN', ?, ?, ?, ?)`,
      `led-${crypto.randomUUID()}`,
      params.bankId,
      acc.id,
      params.borrowerAccount,
      params.currencyCode,
      round4(principal),
      nextBal,
      loanId,
      params.originatedBy,
      `Loan disbursed: ${round4(principal)} ${params.currencyCode} at ${params.aprPercent}% APR`,
      now
    );
  });

  return db.get<Record<string, unknown>>('SELECT * FROM bank_loans WHERE id = ?', loanId);
}

export async function repayLoan(
  dbOrClient: DbClient | DatabaseSync,
  params: {
    bankId: string;
    loanId: string;
    amount: number;
    method: 'ACCOUNT_DEBIT' | 'PAPER_BILL_SCAN';
    recordedBy: string;
  }
) {
  const db = asDbClient(dbOrClient);
  const pay = new Decimal(params.amount);
  if (pay.lte(0)) throw new Error('Payment amount must be greater than zero.');
  const now = new Date().toISOString();

  return db.transaction(async (tx) => {
    const loan = await tx.get<{
      id: string;
      bank_id: string;
      borrower_account: string;
      bank_account_id: string;
      currency_code: string;
      accrued_interest: number;
      remaining_balance: number;
      status: string;
    }>('SELECT * FROM bank_loans WHERE id = ? AND bank_id = ?', params.loanId, params.bankId);
    if (loan) {
      await assertFundsNotFrozen(tx, loan.borrower_account);
    }
    if (!loan || loan.status !== 'ACTIVE') throw new Error('Active loan not found.');

    const interestDue = new Decimal(loan.accrued_interest);
    const principalDue = new Decimal(loan.remaining_balance);
    const applied = Decimal.min(pay, interestDue.plus(principalDue));
    const interestPortion = Decimal.min(applied, interestDue);
    const principalPortion = applied.minus(interestPortion);

    if (params.method === 'ACCOUNT_DEBIT') {
      const acc = await tx.get<{ balance: number }>(
        'SELECT balance FROM bank_accounts WHERE id = ?',
        loan.bank_account_id
      );
      if (!acc || new Decimal(acc.balance).lt(applied)) {
        throw new Error('Insufficient account balance to make this loan payment.');
      }
      const nextBal = round4(new Decimal(acc.balance).minus(applied));
      await tx.run(
        'UPDATE bank_accounts SET balance = ?, updated_at = ? WHERE id = ?',
        nextBal,
        now,
        loan.bank_account_id
      );
      await tx.run(
        `INSERT INTO bank_ledger_entries (id, bank_id, bank_account_id, account_number, currency_code, entry_type, amount_delta, balance_after, reference_type, reference_id, actor_account_number, note, created_at)
         VALUES (?, ?, ?, ?, ?, 'LOAN_REPAYMENT', ?, ?, 'LOAN', ?, ?, ?, ?)`,
        `led-${crypto.randomUUID()}`,
        params.bankId,
        loan.bank_account_id,
        loan.borrower_account,
        loan.currency_code,
        -round4(applied),
        nextBal,
        loan.id,
        params.recordedBy,
        `Loan repayment (${round4(principalPortion)} principal, ${round4(interestPortion)} interest)`,
        now
      );
    }

    const nextInterest = round4(interestDue.minus(interestPortion));
    const nextPrincipal = round4(principalDue.minus(principalPortion));
    const nextStatus = nextPrincipal <= 0 && nextInterest <= 0 ? 'PAID' : 'ACTIVE';

    await tx.run(
      'UPDATE bank_loans SET accrued_interest = ?, remaining_balance = ?, status = ? WHERE id = ?',
      nextInterest,
      nextPrincipal,
      nextStatus,
      loan.id
    );
    await tx.run(
      `INSERT INTO bank_loan_payments (id, loan_id, amount, principal_portion, interest_portion, method, recorded_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      `lp-${crypto.randomUUID()}`,
      loan.id,
      round4(applied),
      round4(principalPortion),
      round4(interestPortion),
      params.method,
      params.recordedBy,
      now
    );

    return {
      status: nextStatus,
      appliedAmount: round4(applied),
      remainingBalance: nextPrincipal,
      accruedInterest: nextInterest,
    };
  });
}

export async function mergeBanks(
  dbOrClient: DbClient | DatabaseSync,
  params: {
    sourceBankIds: string[];
    newName: string;
    newShortCode: string;
    newReserveMultiplier?: number;
    adminAccount: string;
  }
) {
  const db = asDbClient(dbOrClient);
  const uniqueIds = [...new Set(params.sourceBankIds)];
  if (uniqueIds.length < 2) throw new Error('Select at least 2 active banks to merge.');
  const newShortCode = params.newShortCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  const multiplier = new Decimal(params.newReserveMultiplier ?? 5.0).toDecimalPlaces(2).toNumber();
  if (multiplier < 1 || multiplier > 5) throw new Error('Reserve multiplier must be between 1.0 and 5.0.');

  const now = new Date().toISOString();
  const newBankId = `bank-${crypto.randomUUID().slice(0, 8)}`;
  const mergerId = `merge-${crypto.randomUUID().slice(0, 8)}`;

  await db.transaction(async (tx) => {
    const sources: BankRow[] = [];
    for (const sid of uniqueIds) {
      const b = await tx.get<BankRow>('SELECT * FROM banks WHERE id = ?', sid);
      if (!b || b.status !== 'ACTIVE') throw new Error(`Bank ${sid} is not active and cannot be merged.`);
      const openCycles = await tx.get<{ c: number | string }>(
        "SELECT COUNT(*) as c FROM deposit_cycles WHERE bank_id = ? AND status IN ('OPEN', 'PENDING_VERIFICATION')",
        sid
      );
      if (Number(openCycles?.c ?? 0) > 0) {
        throw new Error(`${b.name} has open or pending deposit cycles. Close them before merging.`);
      }
      sources.push(b);
    }

    await tx.run(
      `INSERT INTO banks (id, name, short_code, app_id, native_currency, is_national, status, reserve_multiplier, allow_cross_bank_bill_deposits, created_at, updated_at)
       VALUES (?, ?, ?, NULL, NULL, 0, 'ACTIVE', ?, 0, ?, ?)`,
      newBankId,
      params.newName.trim(),
      newShortCode,
      multiplier,
      now,
      now
    );

    // Union enabled currencies
    for (const code of ALL_BANK_CURRENCIES) {
      let enabled = 0;
      for (const s of sources) {
        if (await isCurrencyEnabledForBank(tx, s.id, code)) {
          enabled = 1;
          break;
        }
      }
      await tx.run(
        'INSERT INTO bank_enabled_currencies (bank_id, currency_code, enabled) VALUES (?, ?, ?)',
        newBankId,
        code,
        enabled
      );
    }

    // Aggregate vault reserves
    const reserveTotals: Record<string, number> = { BRONZE: 0, SILVER: 0, GOLD: 0 };
    for (const m of METAL_CURRENCIES) {
      let sum = 0;
      for (const s of sources) {
        const r = await tx.get<{ verified_coin_count: number }>(
          'SELECT verified_coin_count FROM bank_vault_reserves WHERE bank_id = ? AND metal = ?',
          s.id,
          m
        );
        sum += Number(r?.verified_coin_count ?? 0);
      }
      reserveTotals[m] = sum;
      await tx.run(
        'INSERT INTO bank_vault_reserves (bank_id, metal, verified_coin_count, updated_at) VALUES (?, ?, ?, ?)',
        newBankId,
        m,
        sum,
        now
      );
    }

    // Consolidate overlapping customer accounts
    const accMap = new Map<string, { accountNumber: string; currencyCode: string; balance: Decimal; pending: Decimal }>();
    for (const s of sources) {
      const rows = await tx.all<{ account_number: string; currency_code: string; balance: number; pending_balance: number }>(
        'SELECT account_number, currency_code, balance, pending_balance FROM bank_accounts WHERE bank_id = ?',
        s.id
      );
      for (const r of rows) {
        const key = `${r.account_number}::${r.currency_code}`;
        const prev = accMap.get(key) ?? {
          accountNumber: r.account_number,
          currencyCode: r.currency_code,
          balance: new Decimal(0),
          pending: new Decimal(0),
        };
        prev.balance = prev.balance.plus(r.balance);
        prev.pending = prev.pending.plus(r.pending_balance);
        accMap.set(key, prev);
      }
    }

    const oldToNewAccountId = new Map<string, string>();
    for (const entry of accMap.values()) {
      const newAccId = `bacc-${crypto.randomUUID()}`;
      await tx.run(
        `INSERT INTO bank_accounts (id, bank_id, account_number, currency_code, balance, pending_balance, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?)`,
        newAccId,
        newBankId,
        entry.accountNumber,
        entry.currencyCode,
        round4(entry.balance),
        round4(entry.pending),
        now,
        now
      );
      oldToNewAccountId.set(`${entry.accountNumber}::${entry.currencyCode}`, newAccId);
      await tx.run(
        `INSERT INTO bank_ledger_entries (id, bank_id, bank_account_id, account_number, currency_code, entry_type, amount_delta, balance_after, reference_type, reference_id, actor_account_number, note, created_at)
         VALUES (?, ?, ?, ?, ?, 'MERGER_TRANSFER', ?, ?, 'BANK_MERGER', ?, ?, ?, ?)`,
        `led-${crypto.randomUUID()}`,
        newBankId,
        newAccId,
        entry.accountNumber,
        entry.currencyCode,
        round4(entry.balance),
        round4(entry.balance),
        mergerId,
        params.adminAccount,
        `Consolidated from merger into ${params.newName.trim()}`,
        now
      );
    }

    // Re-parent bills (keeping issuing_bank_id immutable so old QR codes stay verifiable!)
    let billsMoved = 0;
    for (const s of sources) {
      const res = await tx.run(
        'UPDATE bills SET current_bank_id = ?, last_status_changed_at = ? WHERE current_bank_id = ?',
        newBankId,
        now,
        s.id
      );
      billsMoved += res.changes;
      // Move staff (deduplicated)
      const staffRows = await tx.all<{ account_number: string; active: number }>(
        'SELECT account_number, active FROM bank_staff WHERE bank_id = ?',
        s.id
      );
      for (const st of staffRows) {
        if (st.active !== 1) continue;
        await tx.run(
          `INSERT INTO bank_staff (bank_id, account_number, active, assigned_by, created_at)
           VALUES (?, ?, 1, ?, ?)
           ON CONFLICT (bank_id, account_number) DO UPDATE SET active = 1`,
          newBankId,
          st.account_number,
          params.adminAccount,
          now
        );
      }
      // Move loans to consolidated accounts
      const loans = await tx.all<{ id: string; borrower_account: string; currency_code: string }>(
        'SELECT id, borrower_account, currency_code FROM bank_loans WHERE bank_id = ?',
        s.id
      );
      for (const ln of loans) {
        const mappedAccId = oldToNewAccountId.get(`${ln.borrower_account}::${ln.currency_code}`);
        if (mappedAccId) {
          await tx.run(
            'UPDATE bank_loans SET bank_id = ?, bank_account_id = ? WHERE id = ?',
            newBankId,
            mappedAccId,
            ln.id
          );
        }
      }
      // Update users whose primary_bank_id pointed to source bank
      await tx.run('UPDATE users SET primary_bank_id = ? WHERE primary_bank_id = ?', newBankId, s.id);
      // Mark source bank MERGED
      await tx.run(
        "UPDATE banks SET status = 'MERGED', merged_into_bank_id = ?, updated_at = ? WHERE id = ?",
        newBankId,
        now,
        s.id
      );
    }

    await tx.run(
      `INSERT INTO bank_mergers (id, new_bank_id, source_bank_ids_json, executed_by, summary_snapshot_json, executed_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      mergerId,
      newBankId,
      JSON.stringify(uniqueIds),
      params.adminAccount,
      JSON.stringify({
        reserveTotals,
        consolidatedAccounts: accMap.size,
        billsMoved,
        sourceNames: sources.map((s) => s.name),
      }),
      now
    );
  });

  return db.get<BankRow>('SELECT * FROM banks WHERE id = ?', newBankId);
}
