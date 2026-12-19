import { D, formatCurrency, formatPercent } from '../math/decimalConfig';
import { createSeededRng, randChoice, randInt, randStep } from '../math/prng';
import {
  calcAmortizationShadows,
  calcDtiRatios,
  calcExponentialDepreciation,
  calcMonthlyAmortization,
  calcMortgagePointsBreakeven,
} from '../math/tier3';
import type { GeneratedProblem, TierDefinition } from './types';

function makeAmortizationProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T3-M1', problemIndex);
  const isHome = problemIndex >= 1;
  const principal = isHome ? randStep(rng, 220000, 380000, 20000) : randStep(rng, 22000, 36000, 2000);
  const rate = isHome ? randChoice(rng, [0.0625, 0.065, 0.0675, 0.0725]) : randChoice(rng, [0.059, 0.065, 0.0725]);
  const years = isHome ? 30 : 5;
  const exact = calcMonthlyAmortization(principal, rate, years);
  const shadows = calcAmortizationShadows(principal, rate, years);
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;

  return {
    logEntryId: `T3-M1-P${problemIndex + 1}`,
    moduleId: 'T3-M1',
    problemIndex,
    stage,
    prompt: `Calculate the exact monthly payment M for a ${years}-year ${isHome ? 'home mortgage' : 'auto loan'} of ${formatCurrency(principal)} at ${formatPercent(rate)} APR. Keep r/12 unrounded!`,
    dataFacts: [
      { label: 'Loan Principal (P)', value: formatCurrency(principal) },
      { label: 'Annual Rate (r)', value: `${(rate * 100).toFixed(2)}% (${rate})` },
      { label: 'Term (t)', value: `${years} yrs (${years * 12} mo)` },
    ],
    workedExample: {
      title: 'Example Pair — Amortization (No Mid-Calculation Rounding)',
      scenario: 'Home Mortgage: P = $320,000, r = 6.75% (0.0675), t = 30 yrs (360 mo).',
      steps: [
        { label: 'Step 1 (Periodic Rate)', work: 'i = 0.0675 / 12 (store full fraction! Do NOT round to 0.0056)' },
        { label: 'Step 2 (Growth Factor)', work: 'F = (1 + 0.0675/12)^360 = 7.529055...' },
        { label: 'Step 3 (Numerator)', work: '320,000 × (0.0675/12) × F = 1,800 × F = 13,552.299...' },
        { label: 'Step 4 (Divide by F − 1)', work: '13,552.299... ÷ 6.529055... = $2,075.51' },
      ],
      finalResult: '2075.51',
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'Step 1', work: `n = 12 × ${years} = ${years * 12} monthly payments` },
            { label: 'Step 2', work: `First-month interest P·(r/12) = ${formatCurrency(D(principal).mul(rate).div(12))}` },
          ]
        : problemIndex === 1
          ? [{ label: 'Step 1', work: `n = 12 × ${years} = ${years * 12} monthly payments` }]
          : [],
    answerLabel: 'Monthly Payment M ($)',
    answerPlaceholder: 'e.g., 2075.51',
    answerUnit: 'currency',
    checkpointField:
      stage === 2
        ? {
            id: 'firstMonthInterest',
            label: 'Intermediate Checkpoint: Month-1 Interest P·(r/12) ($)',
            placeholder: 'e.g., 1800.00',
            unit: 'currency',
            evaluation: {
              exactValue: D(principal).mul(rate).div(12),
              unit: 'currency',
              fallbackHint: 'Multiply loan principal P by (r/12) using the full unrounded rate.',
            },
          }
        : undefined,
    evaluation: {
      exactValue: exact,
      unit: 'currency',
      shadowChecks: shadows,
      traps: [
        {
          value: D(principal).div(years * 12),
          hint: 'That divides principal evenly with 0% interest! You must use the amortization formula.',
        },
        {
          value: D(principal).mul(rate).div(12),
          hint: 'That is only Month 1 interest! The amortization formula also repays principal over 12t months.',
        },
      ],
      fallbackHint: 'Compute F = (1 + r/12)^(12t) unrounded, then M = [P·(r/12)·F] / (F − 1).',
    },
    masteryPointsReward: stage === 1 ? 25 : 40,
    teacherWorkedKey: {
      formulaUsed: 'M = [P(r/12)(1+r/12)^(12t)] / [(1+r/12)^(12t) − 1]',
      steps: [
        `P·(r/12) = ${formatCurrency(D(principal).mul(rate).div(12))}`,
        `12t = ${years * 12}`,
        `Exact unrounded M = ${formatCurrency(exact)}`,
      ],
      checkpointAnswer: formatCurrency(D(principal).mul(rate).div(12)),
      finalAnswerFormatted: formatCurrency(exact),
      exactNumeric: exact.toFixed(2),
    },
  };
}

function makeDepreciationProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T3-M2', problemIndex);
  const initialVal = randStep(rng, 24000, 42000, 2000);
  const rate = randChoice(rng, [0.12, 0.14, 0.15, 0.18]);
  const years = randInt(rng, 3, 6);
  const exact = calcExponentialDepreciation(initialVal, rate, years);
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;

  return {
    logEntryId: `T3-M2-P${problemIndex + 1}`,
    moduleId: 'T3-M2',
    problemIndex,
    stage,
    prompt: `A vehicle purchased for ${formatCurrency(initialVal)} depreciates exponentially at ${formatPercent(rate, 0)} per year. Estimate its resale value after ${years} years.`,
    dataFacts: [
      { label: 'Purchase Price (A)', value: formatCurrency(initialVal) },
      { label: 'Depreciation Rate (r)', value: `${(rate * 100).toFixed(0)}% (${rate})` },
      { label: 'Age (x)', value: `${years} years` },
    ],
    workedExample: {
      title: 'Example Pair — Exponential Depreciation',
      scenario: 'A = $30,000, r = 15% (0.15), x = 3 years.',
      steps: [
        { label: 'Step 1 (Decay Factor)', work: '1 − r = 1 − 0.15 = 0.85' },
        { label: 'Step 2 (Apply Exponent)', work: '0.85³ = 0.614125' },
        { label: 'Step 3 (Multiply by A)', work: '$30,000 × 0.614125 = $18,423.75' },
      ],
      finalResult: '18423.75',
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'Step 1', work: `Decay factor = 1 − ${rate} = ${(1 - rate).toFixed(2)}` },
            { label: 'Step 2', work: `y = ${formatCurrency(initialVal)} × (${(1 - rate).toFixed(2)})^${years}` },
          ]
        : problemIndex === 1
          ? [{ label: 'Step 1', work: `Decay factor = 1 − ${rate} = ${(1 - rate).toFixed(2)}` }]
          : [],
    answerLabel: 'Resale Value After Depreciation ($)',
    answerPlaceholder: 'e.g., 18423.75',
    answerUnit: 'currency',
    checkpointField:
      stage === 2
        ? {
            id: 'decayFactor',
            label: 'Intermediate Checkpoint: Annual Decay Factor (1 − r)',
            placeholder: 'e.g., 0.85',
            unit: 'ratio',
            evaluation: {
              exactValue: D(1).sub(rate),
              unit: 'ratio',
              exactTolerance: 0.005,
              fallbackHint: 'Subtract the decimal depreciation rate r from 1.',
            },
          }
        : undefined,
    evaluation: {
      exactValue: exact,
      unit: 'currency',
      traps: [
        {
          value: D(initialVal).mul(D(1).sub(D(rate).mul(years))),
          hint: 'That is linear depreciation! Exponential decay multiplies by (1 − r) each year: y = A(1 − r)^x.',
        },
        {
          value: D(initialVal).mul(D(rate).pow(years)),
          hint: 'You used r instead of (1 − r). Subtract the rate lost from 1 to get the value RETAINED each year.',
        },
      ],
      fallbackHint: 'Evaluate A × (1 − r)^x keeping the full power unrounded.',
    },
    masteryPointsReward: stage === 1 ? 25 : 40,
    teacherWorkedKey: {
      formulaUsed: 'y = A(1 − r)^x',
      steps: [
        `Decay factor = ${(1 - rate).toFixed(2)}`,
        `y = ${formatCurrency(initialVal)} × (${(1 - rate).toFixed(2)})^${years} = ${formatCurrency(exact)}`,
      ],
      checkpointAnswer: (1 - rate).toFixed(2),
      finalAnswerFormatted: formatCurrency(exact),
      exactNumeric: exact.toFixed(2),
    },
  };
}

function makeDtiProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T3-M3', problemIndex);
  const annualGross = randStep(rng, 78000, 120000, 6000);
  const housing = randStep(rng, 1650, 2650, 100);
  const otherDebt = randStep(rng, 350, 850, 50);
  const res = calcDtiRatios(annualGross, housing, otherDebt);
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;

  return {
    logEntryId: `T3-M3-P${problemIndex + 1}`,
    moduleId: 'T3-M3',
    problemIndex,
    stage,
    prompt: `A borrower earns ${formatCurrency(annualGross)}/yr gross. Proposed monthly housing cost is ${formatCurrency(housing)} and other monthly debts are ${formatCurrency(otherDebt)}. Calculate the BACK-END DTI (Debt-to-Income) ratio as a percentage.`,
    dataFacts: [
      { label: 'Annual Gross Income (a)', value: formatCurrency(annualGross) },
      { label: 'Housing Cost (h+p+m+x)', value: formatCurrency(housing) },
      { label: 'Other Monthly Debts (d+c)', value: formatCurrency(otherDebt) },
      { label: 'Lending Guideline', value: 'Front ≤ 28% | Back ≤ 36%' },
    ],
    workedExample: {
      title: 'Example Pair — Back-End DTI Rational Function',
      scenario: 'Annual gross = $96,000, Housing = $2,000/mo, Other debts = $640/mo.',
      steps: [
        { label: 'Step 1 (Monthly Gross)', work: '$96,000 ÷ 12 = $8,000.00/mo' },
        { label: 'Step 2 (Total Debt)', work: '$2,000 + $640 = $2,640.00/mo' },
        { label: 'Step 3 (Divide & Convert)', work: '($2,640 ÷ $8,000) × 100 = 33.00%' },
      ],
      finalResult: '33.00',
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'Step 1', work: `Monthly gross a/12 = ${formatCurrency(res.grossMonthlyIncome)}` },
            { label: 'Step 2', work: `Total monthly debt = ${formatCurrency(D(housing).add(otherDebt))}` },
          ]
        : problemIndex === 1
          ? [{ label: 'Step 1', work: `Monthly gross a/12 = ${formatCurrency(res.grossMonthlyIncome)}` }]
          : [],
    answerLabel: 'Back-End DTI Ratio (%)',
    answerPlaceholder: 'e.g., 33.00',
    answerUnit: 'percent',
    checkpointField:
      stage === 2
        ? {
            id: 'monthlyGross',
            label: 'Intermediate Checkpoint: Gross Monthly Income a/12 ($)',
            placeholder: 'e.g., 8000.00',
            unit: 'currency',
            evaluation: {
              exactValue: res.grossMonthlyIncome,
              unit: 'currency',
              fallbackHint: 'Divide annual gross income by 12.',
            },
          }
        : undefined,
    evaluation: {
      exactValue: res.backEndPercent,
      unit: 'percent',
      traps: [
        {
          value: res.frontEndPercent,
          hint: 'That is the FRONT-END ratio (housing only). Back-end DTI adds other recurring monthly debts to the numerator!',
        },
      ],
      fallbackHint: 'Compute [(housing + otherDebt) ÷ (annualGross / 12)] × 100.',
    },
    masteryPointsReward: stage === 1 ? 25 : 40,
    teacherWorkedKey: {
      formulaUsed: 'b = (d + c + h + p + m) / (a / 12)',
      steps: [
        `Gross monthly = ${formatCurrency(res.grossMonthlyIncome)}`,
        `Total debt = ${formatCurrency(D(housing).add(otherDebt))}`,
        `Back-end DTI = ${res.backEndPercent.toFixed(2)}% (Front-end: ${res.frontEndPercent.toFixed(2)}%)`,
      ],
      checkpointAnswer: formatCurrency(res.grossMonthlyIncome),
      finalAnswerFormatted: `${res.backEndPercent.toFixed(2)}%`,
      exactNumeric: res.backEndPercent.toFixed(2),
    },
  };
}

export const tier3: TierDefinition = {
  id: 3,
  name: 'Tier 3',
  roleTitle: 'Asset Manager & Independent Living',
  phaseLabel: 'Personal Finance Algebra',
  cengageChapters: 'Ch. 3 (3-2–3-4), Ch. 4 (4-1–4-9), Ch. 7 (7-1–7-7), Ch. 11 (11-3–11-5)',
  ngpfUnits: 'Unit 7 (Auto/Mortgages, Recursion), Unit 10 (Insurance & Probability)',
  mpToUnlock: 350,
  mpToComplete: 600,
  summary: 'Master amortized loan payments without rounding drift, exponential vehicle depreciation, and housing DTI rational functions.',
  modules: [
    {
      id: 'T3-M1',
      tierId: 3,
      code: 'T3-M1',
      title: 'Monthly Loan Amortization',
      cengageRef: 'Cengage 4-2, 7-4',
      ngpfRef: 'NGPF Unit 7',
      formulaDisplay: 'M = [P(r/12)(1+r/12)^(12t)] / [(1+r/12)^(12t) − 1]',
      variablesLegend: 'P = principal, r = APR (decimal), t = years, M = fixed monthly payment',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you evaluated fractions with simple powers.',
        algebra2Leap: 'Amortization combines compound exponents in BOTH numerator and denominator! Rounding r/12 to 4 decimals creates up to $6.38/mo drift on a 30-year mortgage.',
        whyItMatters: 'Use parentheses and calculator memory (ANS) so the bank’s exact payment matches your proof to within ±$0.02.',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'Compute total months n = 12t', instruction: 'For 30 years, n = 360. For 5 years, n = 60.' },
        { stepNumber: 2, title: 'Store F = (1 + r/12)^n', instruction: 'Evaluate the compound factor without rounding r/12!' },
        { stepNumber: 3, title: 'Compute numerator', instruction: 'Multiply P × (r/12) × F (notice P·r/12 is Month 1 interest).' },
        { stepNumber: 4, title: 'Divide by (F − 1)', instruction: 'Round ONLY the final monthly payment M to cents.' },
      ],
      generateProblem: makeAmortizationProblem,
    },
    {
      id: 'T3-M2',
      tierId: 3,
      code: 'T3-M2',
      title: 'Exponential Auto Depreciation',
      cengageRef: 'Cengage 4-5, 4-6',
      ngpfRef: 'NGPF Unit 7',
      formulaDisplay: 'y = A(1 − r)^x',
      variablesLegend: 'A = purchase price, r = annual depreciation rate, x = years owned',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you used straight-line decay y = −mx + b.',
        algebra2Leap: 'Real vehicles lose a percentage of CURRENT value each year — exponential decay uses a retention factor (1 − r) raised to x.',
        whyItMatters: 'Prevents "upside-down" auto loans where you owe more than the car’s resale value.',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'Find retention factor (1 − r)', instruction: 'Convert r to decimal and subtract from 1.' },
        { stepNumber: 2, title: 'Raise to exponent x', instruction: 'Calculate (1 − r)^x unrounded.' },
        { stepNumber: 3, title: 'Multiply by original price A', instruction: 'Round final dollar resale value to cents.' },
      ],
      generateProblem: makeDepreciationProblem,
    },
    {
      id: 'T3-M3',
      tierId: 3,
      code: 'T3-M3',
      title: 'Front-End & Back-End DTI (Debt-to-Income)',
      cengageRef: 'Cengage 7-4',
      ngpfRef: 'NGPF Unit 7',
      formulaDisplay: 'b = (d + c + h + p + m) / (a / 12)',
      variablesLegend: 'Housing costs + recurring debts divided by gross monthly income (a/12)',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you solved unit-rate proportions (part ÷ whole).',
        algebra2Leap: 'DTI (Debt-to-Income) compares monthly debt to monthly income — remember to convert annual salary to monthly BEFORE dividing!',
        whyItMatters: 'Mortgage lenders automatically deny loans above 28% front-end or 36% back-end DTI guidelines.',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'Convert income to monthly', instruction: 'Divide annual gross income a by 12.' },
        { stepNumber: 2, title: 'Sum monthly obligations', instruction: 'Housing only = front-end; Housing + other debts = back-end.' },
        { stepNumber: 3, title: 'Divide and multiply by 100', instruction: 'Compare against 28% (front) and 36% (back) lender caps.' },
      ],
      generateProblem: makeDtiProblem,
    },
  ],
  liveEvents: [
    {
      id: 'T3-EV1',
      tierId: 3,
      moduleId: 'T3-M1',
      title: 'Mortgage Discount Points Breakeven',
      scenario: 'Your lender offers to lower your mortgage payment if you pay upfront discount points. Calculate how many MONTHS it takes for monthly savings to break even before you plan to move.',
      rewardCashCents: 90000,
      frictionCostCents: 12000,
      rewardMp: 40,
      consequencePositive: 'Smart closing strategy! Saved $900 in lifetime borrowing costs.',
      consequenceNegative: 'Miscalculated breakeven horizon — lost $120 in rate-lock extension fees.',
      generateChallenge: (studentCode) => {
        const rng = createSeededRng(studentCode, 'T3-EV1', 0);
        const pointsCost = randStep(rng, 2400, 4800, 400);
        const monthlySavings = randChoice(rng, [40, 50, 60, 75, 80]);
        const exact = calcMortgagePointsBreakeven(pointsCost, monthlySavings);
        return {
          logEntryId: 'T3-EV1',
          moduleId: 'T3-M1',
          problemIndex: 3,
          stage: 2,
          prompt: `Paying upfront mortgage points costs ${formatCurrency(pointsCost)} and saves ${formatCurrency(monthlySavings)}/month. How many months until you break even?`,
          dataFacts: [
            { label: 'Upfront Points Cost', value: formatCurrency(pointsCost) },
            { label: 'Monthly Savings', value: formatCurrency(monthlySavings) },
          ],
          workedExample: { title: 'Reference', scenario: '$3,200 ÷ $50 = 64 months', steps: [], finalResult: '64' },
          prefilledSteps: [],
          answerLabel: 'Breakeven Time (months)',
          answerPlaceholder: 'e.g., 64',
          answerUnit: 'units',
          evaluation: { exactValue: exact, unit: 'units', exactTolerance: 0.1, fallbackHint: 'Divide upfront points cost by monthly payment savings.' },
          masteryPointsReward: 40,
          teacherWorkedKey: {
            formulaUsed: 'Breakeven Months = Points Cost ÷ Monthly Savings',
            steps: [`${formatCurrency(pointsCost)} ÷ ${formatCurrency(monthlySavings)} = ${exact.toFixed(1)} months`],
            finalAnswerFormatted: `${exact.toFixed(1)} months`,
            exactNumeric: exact.toFixed(1),
          },
        };
      },
    },
  ],
  artifact: {
    artifactNumber: 3,
    tierId: 3,
    triggerMp: 600,
    title: 'Artifact 3: Major Asset Acquisition Portfolio',
    format: 'Trifold Comparative Buyer’s Brief (Auto + Housing)',
    presentationTask: '3-minute advisory pitch justifying 15- vs. 30-year mortgage (and point breakeven) for your profile.',
    proofChecklist: [
      'Front-end and back-end DTI rational function proofs',
      'Exact unrounded amortization payment proof for auto & mortgage',
      '3-month recursive amortization balance ledger table',
      'Exponential depreciation model comparing resale value vs. loan balance',
    ],
    getExportRows: (studentCode) => {
      const m = makeAmortizationProblem(studentCode, 2);
      const d = makeDepreciationProblem(studentCode, 2);
      const dti = makeDtiProblem(studentCode, 2);
      return [
        { label: 'Mortgage Loan Scenario', value: `${m.dataFacts[0].value} @ ${m.dataFacts[1].value}, ${m.dataFacts[2].value}` },
        { label: 'Vehicle Depreciation', value: `${d.dataFacts[0].value}, ${d.dataFacts[1].value}/yr, ${d.dataFacts[2].value}` },
        { label: 'DTI Income / Housing', value: `${dti.dataFacts[0].value}/yr, ${dti.dataFacts[1].value}/mo housing` },
      ];
    },
  },
};
