import { describe, expect, it } from 'vitest';
import {
  calcAdbFinanceChargeShadows,
  calcCompoundInterest,
  calcCompoundInterestShadows,
  calcContinuousCompound,
  calcCreditCardAdbFinanceCharge,
  calcFederalTax2026Single,
  calcFederalTaxFromTaxable2026Single,
  calcFicaEmployee2026,
  evaluateSubmission,
} from '../../src/math';

describe('Tier 2 Math: 2026 Federal Tax, FICA, Compound Interest, Credit Card ADB', () => {
  it('matches all 2026 Single-Filer piecewise tax cusps from the PDF', () => {
    expect(calcFederalTaxFromTaxable2026Single(12400).taxOwed.toFixed(2)).toBe('1240.00');
    expect(calcFederalTaxFromTaxable2026Single(50400).taxOwed.toFixed(2)).toBe('5800.00');
    expect(calcFederalTaxFromTaxable2026Single(105700).taxOwed.toFixed(2)).toBe('17966.00');
    expect(calcFederalTaxFromTaxable2026Single(201775).taxOwed.toFixed(2)).toBe('41024.00');
    expect(calcFederalTaxFromTaxable2026Single(256225).taxOwed.toFixed(2)).toBe('58448.00');
    expect(calcFederalTaxFromTaxable2026Single(640600).taxOwed.toFixed(2)).toBe('192979.25');

    // PDF chart example: $256,225 taxable -> $58,448 owed, 32% marginal, 22.81% effective
    const top32 = calcFederalTaxFromTaxable2026Single(256225);
    expect(top32.marginalRate.toNumber()).toBe(0.32);
    expect(top32.effectiveRate.mul(100).toFixed(2)).toBe('22.81');
  });

  it('subtracts 2026 single standard deduction ($16,100) from AGI', () => {
    const res = calcFederalTax2026Single(66500);
    expect(res.taxableIncome.toFixed(2)).toBe('50400.00');
    expect(res.taxOwed.toFixed(2)).toBe('5800.00');
    expect(res.marginalRate.toNumber()).toBe(0.12);
  });

  it('caps 2026 employee OASDI at $184,500 ($11,439) and applies Additional Medicare over $200,000', () => {
    const belowCap = calcFicaEmployee2026(100000);
    expect(belowCap.oasdiTax.toFixed(2)).toBe('6200.00');
    expect(belowCap.totalMedicareTax.toFixed(2)).toBe('1450.00');
    expect(belowCap.totalFicaTax.toFixed(2)).toBe('7650.00');

    const atCap = calcFicaEmployee2026(184500);
    expect(atCap.oasdiTax.toFixed(2)).toBe('11439.00');

    const over200k = calcFicaEmployee2026(250000);
    expect(over200k.oasdiTax.toFixed(2)).toBe('11439.00');
    expect(over200k.medicareBaseTax.toFixed(2)).toBe('3625.00');
    expect(over200k.additionalMedicareTax.toFixed(2)).toBe('450.00');
    expect(over200k.totalFicaTax.toFixed(2)).toBe('15514.00');
  });

  it('calculates discrete & continuous compounding and detects rounding drift', () => {
    const exact = calcCompoundInterest(10000, '0.055', 12, 10);
    const cont = calcContinuousCompound(10000, '0.055', 10);
    expect(cont.gt(exact)).toBe(true);

    const shadows = calcCompoundInterestShadows(10000, '0.055', 12, 10);
    expect(shadows.length).toBeGreaterThan(0);
    const shadow4 = shadows.find((s) => s.places === 4);
    expect(shadow4).toBeDefined();
    if (shadow4) {
      const evalRes = evaluateSubmission(shadow4.value.toFixed(2), {
        exactValue: exact,
        unit: 'currency',
        shadowChecks: shadows,
        fallbackHint: 'Keep r/n unrounded.',
      });
      expect(evalRes.status).toBe('ROUNDING_DRIFT');
    }
  });

  it('calculates credit card Average Daily Balance and finance charge', () => {
    const balances = [...Array(10).fill(500), ...Array(10).fill(800), ...Array(10).fill(650)];
    const res = calcCreditCardAdbFinanceCharge(balances, '0.2199');
    expect(res.averageDailyBalance.toFixed(2)).toBe('650.00');
    expect(res.financeCharge.toFixed(2)).toBe('11.91');
    const shadows = calcAdbFinanceChargeShadows(650, '0.2199');
    expect(shadows.length).toBeGreaterThan(0);
  });
});
