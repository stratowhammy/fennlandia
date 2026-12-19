import { FICA_2026, SBA_DSCR_2026 } from './constants2026';
import { D, Decimal, DecimalInput } from './decimalConfig';

export interface PartnershipResult {
  ratioSum: Decimal;
  unitShare: Decimal;
  allocations: Decimal[];
  percentages: Decimal[];
}

/**
 * Partnership investment ratio equation (Cengage Ch. 8-1 / 9-1):
 * r1*x + r2*x + ... + rn*x = T
 */
export function calcPartnershipAllocation(
  ratios: DecimalInput[],
  totalCapital: DecimalInput
): PartnershipResult {
  const rDec = ratios.map(D);
  const ratioSum = rDec.reduce((acc, v) => acc.add(v), D(0));
  const unitShare = D(totalCapital).div(ratioSum);
  const allocations = rDec.map((r) => r.mul(unitShare));
  const percentages = rDec.map((r) => r.div(ratioSum).mul(100));
  return { ratioSum, unitShare, allocations, percentages };
}

export interface SelfEmploymentFicaResult {
  netEarnings: Decimal;
  oasdiTax: Decimal; // 12.4% up to $184,500 cap (max $22,878)
  medicareBaseTax: Decimal; // 2.9% uncapped
  additionalMedicareTax: Decimal; // 0.9% over $200,000 single
  totalSeFica: Decimal;
  effectiveRate: Decimal;
}

/**
 * 2026 Self-Employed FICA tax model (Tier 5 Pivot):
 * Full 15.3% combined rate (12.4% OASDI capped at $184,500 = $22,878 max, plus 2.9% Medicare uncapped,
 * plus 0.9% Additional Medicare over $200,000 single).
 */
export function calcSelfEmploymentFica2026(netEarningsInput: DecimalInput): SelfEmploymentFicaResult {
  const netEarnings = Decimal.max(D(0), D(netEarningsInput));
  const oasdiBase = Decimal.min(netEarnings, D(FICA_2026.oasdiCap));
  const oasdiTax = oasdiBase.mul(FICA_2026.oasdiSelfEmployedRate);
  const medicareBaseTax = netEarnings.mul(FICA_2026.medicareSelfEmployedRate);
  const additionalMedicareTax = Decimal.max(
    D(0),
    netEarnings.sub(FICA_2026.additionalMedicareThresholdSingle)
  ).mul(FICA_2026.additionalMedicareRate);
  const totalSeFica = oasdiTax.add(medicareBaseTax).add(additionalMedicareTax);
  const effectiveRate = netEarnings.gt(0) ? totalSeFica.div(netEarnings) : D(0);
  return {
    netEarnings,
    oasdiTax,
    medicareBaseTax,
    additionalMedicareTax,
    totalSeFica,
    effectiveRate,
  };
}

export interface DscrResult {
  dscr: Decimal;
  requiredMin: Decimal;
  qualifies: boolean;
  cushion: Decimal;
}

/**
 * Commercial underwriting Debt Service Coverage Ratio (SBA 7(a) Oct 2026 SOP):
 * DSCR = NOI / Annual Debt Service
 * Minimum 1.25x for initial acquisitions/buyouts; 1.15x for existing business expansions.
 */
export function calcSbaDscr(
  netOperatingIncome: DecimalInput,
  annualDebtService: DecimalInput,
  loanType: 'acquisition' | 'expansion' = 'acquisition'
): DscrResult {
  const dscr = D(netOperatingIncome).div(annualDebtService);
  const requiredMin = D(
    loanType === 'acquisition' ? SBA_DSCR_2026.initialAcquisitionMin : SBA_DSCR_2026.existingExpansionMin
  );
  return {
    dscr,
    requiredMin,
    qualifies: dscr.gte(requiredMin),
    cushion: dscr.sub(requiredMin),
  };
}

/** Linear supply-and-demand equilibrium: m_d*p + b_d = m_s*p + b_s */
export function calcMarketEquilibrium(
  demandSlope: DecimalInput,
  demandIntercept: DecimalInput,
  supplySlope: DecimalInput,
  supplyIntercept: DecimalInput
): { equilibriumPrice: Decimal; equilibriumQuantity: Decimal } {
  const md = D(demandSlope);
  const bd = D(demandIntercept);
  const ms = D(supplySlope);
  const bs = D(supplyIntercept);
  const equilibriumPrice = bs.sub(bd).div(md.sub(ms));
  const equilibriumQuantity = md.mul(equilibriumPrice).add(bd);
  return { equilibriumPrice, equilibriumQuantity };
}

/** Linear operating expense function (Cengage Ch. 9-4): E(q) = v*q + F */
export function calcTotalExpense(
  fixedCost: DecimalInput,
  variableCostPerUnit: DecimalInput,
  quantity: DecimalInput
): Decimal {
  return D(variableCostPerUnit).mul(quantity).add(fixedCost);
}
