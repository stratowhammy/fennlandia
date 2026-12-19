import Decimal from 'decimal.js';

Decimal.set({
  precision: 28,
  rounding: Decimal.ROUND_HALF_UP,
});

export { Decimal };

export type DecimalInput = Decimal.Value;

/** Construct an arbitrary-precision Decimal configured with 28-digit ROUND_HALF_UP precision. */
export function D(value: DecimalInput): Decimal {
  return new Decimal(value);
}

/** Convert a dollar Decimal to integer cents using HALF_UP rounding. */
export function toCents(dollars: DecimalInput): number {
  return D(dollars).mul(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
}

/** Convert integer cents back to an exact dollar Decimal. */
export function fromCents(cents: number): Decimal {
  return D(cents).div(100);
}

/** Round a Decimal to a specific number of decimal places (HALF_UP). */
export function roundTo(value: DecimalInput, places: number): Decimal {
  return D(value).toDecimalPlaces(places, Decimal.ROUND_HALF_UP);
}

/** Truncate a Decimal toward zero to a specific number of decimal places. */
export function truncateTo(value: DecimalInput, places: number): Decimal {
  return D(value).toDecimalPlaces(places, Decimal.ROUND_DOWN);
}

/** Format integer cents or a Decimal dollar value as USD string (e.g., $1,234.56). */
export function formatCurrency(value: DecimalInput, isCents = false): string {
  const dec = isCents ? fromCents(Number(value)) : D(value);
  const rounded = dec.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const neg = rounded.isNegative();
  const absStr = rounded.abs().toFixed(2);
  const [intPart, fracPart] = absStr.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${neg ? '-' : ''}$${formattedInt}.${fracPart}`;
}

/** Format a decimal rate (e.g., 0.0675) or percent value as a readable percent string. */
export function formatPercent(rate: DecimalInput, places = 2, alreadyPercent = false): string {
  const pct = alreadyPercent ? D(rate) : D(rate).mul(100);
  return `${pct.toDecimalPlaces(places, Decimal.ROUND_HALF_UP).toFixed(places)}%`;
}

/** Parse a user-entered numeric string (stripping $, commas, %, x, spaces). Returns null if invalid. */
export function parseNumericInput(raw: string): Decimal | null {
  const cleaned = raw.trim().replace(/[$,\s%xX]/g, '');
  if (!cleaned || !/^-?(\d+\.?\d*|\.\d+)$/.test(cleaned)) {
    return null;
  }
  try {
    return D(cleaned);
  } catch {
    return null;
  }
}
