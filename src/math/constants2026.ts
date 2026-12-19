/**
 * 2026 Statutory Constants — Single Source of Truth
 * Sources:
 * - IRS Revenue Procedure 2025-32 (2026 Tax Brackets & Standard Deduction)
 * - SSA 2026 OASDI Wage Base ($184,500) & Medicare / Additional Medicare
 * - 2026 Retirement Contribution Limits (401(k) $24,500; IRA $7,500)
 * - SBA 7(a) SOP Underwriting Update (Oct 1, 2026) Minimum DSCR
 */

export const STANDARD_DEDUCTION_2026 = {
  single: 16100,
  mfj: 32200,
  hoh: 24150,
} as const;

export interface TaxBracket2026 {
  readonly rate: number;
  readonly min: number;
  readonly max: number; // Infinity for top bracket
  readonly baseTax: number; // Cumulative tax at the lower cusp (min)
  readonly label: string;
}

/**
 * 2026 Single-Filer Federal Income Tax Brackets (continuous piecewise linear).
 * Formula on bracket [min, max]: f(x) = baseTax + rate * (x - min)
 */
export const SINGLE_TAX_BRACKETS_2026: readonly TaxBracket2026[] = [
  { rate: 0.10, min: 0, max: 12400, baseTax: 0, label: '10% ($0 – $12,400)' },
  { rate: 0.12, min: 12400, max: 50400, baseTax: 1240, label: '12% ($12,400 – $50,400)' },
  { rate: 0.22, min: 50400, max: 105700, baseTax: 5800, label: '22% ($50,400 – $105,700)' },
  { rate: 0.24, min: 105700, max: 201775, baseTax: 17966, label: '24% ($105,700 – $201,775)' },
  { rate: 0.32, min: 201775, max: 256225, baseTax: 41024, label: '32% ($201,775 – $256,225)' },
  { rate: 0.35, min: 256225, max: 640600, baseTax: 58448, label: '35% ($256,225 – $640,600)' },
  { rate: 0.37, min: 640600, max: Infinity, baseTax: 192979.25, label: '37% (Over $640,600)' },
] as const;

export const FICA_2026 = {
  oasdiCap: 184500,
  oasdiEmployeeRate: 0.062,
  oasdiSelfEmployedRate: 0.124,
  oasdiMaxEmployee: 11439, // 184500 * 0.062
  oasdiMaxSelfEmployed: 22878, // 184500 * 0.124
  medicareEmployeeRate: 0.0145,
  medicareSelfEmployedRate: 0.029,
  additionalMedicareThresholdSingle: 200000,
  additionalMedicareRate: 0.009,
} as const;

export const RETIREMENT_LIMITS_2026 = {
  plan401k: 24500,
  ira: 7500,
} as const;

export const SBA_DSCR_2026 = {
  initialAcquisitionMin: 1.25,
  existingExpansionMin: 1.15,
} as const;
