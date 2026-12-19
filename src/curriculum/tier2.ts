import {
  SINGLE_TAX_BRACKETS_2026,
  STANDARD_DEDUCTION_2026,
} from '../math/constants2026';
import { D, formatCurrency, formatPercent } from '../math/decimalConfig';
import { createSeededRng, randChoice, randStep } from '../math/prng';
import {
  calcAdbFinanceChargeShadows,
  calcCompoundInterest,
  calcCompoundInterestShadows,
  calcCreditCardAdbFinanceCharge,
  calcFederalTax2026Single,
  calcFicaEmployee2026,
} from '../math/tier2';
import type { GeneratedProblem, TierDefinition } from './types';

function makeTaxProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T2-M1', problemIndex);
  const agi = randStep(rng, 52000, 148000, 2500);
  const res = calcFederalTax2026Single(agi);
  const ex = calcFederalTax2026Single(66500);
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;

  return {
    logEntryId: `T2-M1-P${problemIndex + 1}`,
    moduleId: 'T2-M1',
    problemIndex,
    stage,
    prompt: `Using the 2026 Single-Filer Federal Tax Bracket table below (Standard Deduction ${formatCurrency(STANDARD_DEDUCTION_2026.single)}), calculate the federal income tax owed for an Adjusted Gross Income (AGI) of ${formatCurrency(agi)}.`,
    dataFacts: [
      { label: 'Filing Status', value: 'Single (2026)' },
      { label: 'AGI (Adjusted Gross Income)', value: formatCurrency(agi) },
      { label: 'Standard Deduction', value: '$16,100.00' },
      { label: 'Bracket Formula', value: 'Tax = base + rate·(x − floor)' },
    ],
    referenceTable: {
      title: '2026 IRS Single-Filer Federal Tax Brackets (Rev. Proc. 2025-32)',
      columns: ['Rate', 'Taxable Income Range (x)', 'Base Tax at Floor'],
      rows: SINGLE_TAX_BRACKETS_2026.map((b) => [
        `${Math.round(b.rate * 100)}%`,
        b.max === Infinity
          ? `Over $${b.min.toLocaleString()}`
          : `$${b.min.toLocaleString()} – $${b.max.toLocaleString()}`,
        formatCurrency(b.baseTax),
      ]),
    },
    workedExample: {
      title: 'Example Pair — 2026 Piecewise Tax',
      scenario: 'Single filer with AGI = $66,500.',
      steps: [
        { label: 'Step 1 (Taxable Income)', work: 'x = $66,500 − $16,100 = $50,400' },
        { label: 'Step 2 (Find Bracket)', work: '$50,400 sits at the top of 12% ($12,400–$50,400, base $1,240)' },
        { label: 'Step 3 (Substitute)', work: 'f(50,400) = 1,240 + 0.12 × (50,400 − 12,400)' },
        { label: 'Step 4 (Compute)', work: '1,240 + 0.12 × 38,000 = 1,240 + 4,560 = $5,800.00' },
      ],
      finalResult: ex.taxOwed.toFixed(2),
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'Step 1', work: `Taxable income x = ${formatCurrency(agi)} − $16,100 = ${formatCurrency(res.taxableIncome)}` },
            { label: 'Step 2', work: `Bracket: ${res.activeBracket.label} (base tax ${formatCurrency(res.activeBracket.baseTax)})` },
          ]
        : problemIndex === 1
          ? [{ label: 'Step 1', work: `Taxable income x = ${formatCurrency(agi)} − $16,100 = ${formatCurrency(res.taxableIncome)}` }]
          : [],
    answerLabel: 'Total 2026 Federal Tax Owed ($)',
    answerPlaceholder: 'e.g., 5800.00',
    answerUnit: 'currency',
    checkpointField:
      stage === 2
        ? {
            id: 'taxableIncome',
            label: 'Intermediate Checkpoint: Taxable Income x ($)',
            placeholder: 'e.g., 50400',
            unit: 'currency',
            evaluation: {
              exactValue: res.taxableIncome,
              unit: 'currency',
              fallbackHint: 'Subtract the 2026 single standard deduction ($16,100) from AGI.',
            },
          }
        : undefined,
    evaluation: {
      exactValue: res.taxOwed,
      unit: 'currency',
      traps: [
        {
          value: res.taxableIncome.mul(res.marginalRate),
          hint: 'Common myth! Do NOT multiply ALL taxable income by the marginal bracket rate — only dollars ABOVE the bracket floor are taxed at that rate.',
        },
        {
          value: calcFederalTax2026Single(agi + 16100).taxOwed,
          hint: 'Did you forget to subtract the $16,100 standard deduction before looking up the bracket?',
        },
      ],
      fallbackHint: 'Compute x = AGI − $16,100, locate the bracket [min, max], then evaluate baseTax + rate × (x − min).',
    },
    masteryPointsReward: stage === 1 ? 20 : 35,
    teacherWorkedKey: {
      formulaUsed: `f(x) = ${res.activeBracket.baseTax} + ${res.activeBracket.rate}(x − ${res.activeBracket.min})`,
      steps: [
        `x = ${formatCurrency(agi)} − $16,100 = ${formatCurrency(res.taxableIncome)}`,
        `Bracket: ${res.activeBracket.label}`,
        `Tax = ${formatCurrency(res.activeBracket.baseTax)} + ${res.activeBracket.rate} × (${res.taxableIncome.toFixed(0)} − ${res.activeBracket.min}) = ${formatCurrency(res.taxOwed)}`,
        `Marginal: ${formatPercent(res.marginalRate)} | Effective (of taxable): ${formatPercent(res.effectiveRate)}`,
      ],
      checkpointAnswer: formatCurrency(res.taxableIncome),
      finalAnswerFormatted: formatCurrency(res.taxOwed),
      exactNumeric: res.taxOwed.toFixed(2),
    },
  };
}

function makeCompoundProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T2-M2', problemIndex);
  const principal = randStep(rng, 4500, 15000, 500);
  const rate = randChoice(rng, [0.0475, 0.0525, 0.055, 0.0625, 0.065]);
  const n = randChoice(rng, [12, 4] as const);
  const years = randChoice(rng, [6, 8, 10, 12] as const);
  const exact = calcCompoundInterest(principal, rate, n, years);
  const shadows = calcCompoundInterestShadows(principal, rate, n, years);
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;
  const exExact = calcCompoundInterest(10000, '0.055', 12, 10);

  return {
    logEntryId: `T2-M2-P${problemIndex + 1}`,
    moduleId: 'T2-M2',
    problemIndex,
    stage,
    prompt: `Deposit ${formatCurrency(principal)} into a savings account earning ${formatPercent(rate)} APR (Annual Percentage Rate) compounded ${n === 12 ? 'monthly (n = 12)' : 'quarterly (n = 4)'} for ${years} years. Find the ending balance B.`,
    dataFacts: [
      { label: 'Principal (P)', value: formatCurrency(principal) },
      { label: 'Annual Rate (r)', value: `${(rate * 100).toFixed(2)}% (${rate})` },
      { label: 'Compounding (n)', value: `${n}/year` },
      { label: 'Time (t)', value: `${years} years` },
    ],
    workedExample: {
      title: 'Example Pair — Compound Interest (Unrounded!)',
      scenario: 'P = $10,000, r = 5.5% (0.055), n = 12, t = 10 years.',
      steps: [
        { label: 'Step 1 (Substitute)', work: 'B = 10,000 × (1 + 0.055/12)^(12×10)' },
        { label: 'Step 2 (Keep Unrounded)', work: 'Keep 1 + 0.055/12 in calculator memory; exponent = 120' },
        { label: 'Step 3 (Evaluate Power)', work: '(1 + 0.055/12)^120 = 1.731076...' },
        { label: 'Step 4 (Multiply by P)', work: `10,000 × 1.731076... = ${formatCurrency(exExact)}` },
      ],
      finalResult: exExact.toFixed(2),
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'Step 1', work: `B = ${formatCurrency(principal)} × (1 + ${rate}/${n})^(${n}×${years})` },
            { label: 'Step 2', work: `Total compounding periods n·t = ${n * years}` },
          ]
        : problemIndex === 1
          ? [{ label: 'Step 1', work: `Total compounding periods n·t = ${n * years}` }]
          : [],
    answerLabel: 'Ending Balance B ($)',
    answerPlaceholder: 'e.g., 17310.76',
    answerUnit: 'currency',
    checkpointField:
      stage === 2
        ? {
            id: 'totalPeriods',
            label: 'Intermediate Checkpoint: Total Periods (n × t)',
            placeholder: 'e.g., 120',
            unit: 'units',
            evaluation: {
              exactValue: D(n * years),
              unit: 'units',
              exactTolerance: 0.01,
              fallbackHint: 'Multiply compounding frequency n by years t.',
            },
          }
        : undefined,
    evaluation: {
      exactValue: exact,
      unit: 'currency',
      shadowChecks: shadows,
      traps: [
        {
          value: D(principal).mul(D(1).add(D(rate).mul(years))),
          hint: 'That is simple interest P(1 + rt)! For compounding, raise (1 + r/n) to the power n·t.',
        },
        {
          value: D(principal).mul(D(1).add(rate).pow(years)),
          hint: 'You compounded annually (n = 1). Divide r by n and multiply t by n.',
        },
      ],
      fallbackHint: 'Compute B = P × (1 + r/n)^(n·t), keeping the fraction r/n completely unrounded inside the parentheses.',
    },
    masteryPointsReward: stage === 1 ? 20 : 35,
    teacherWorkedKey: {
      formulaUsed: 'B = P(1 + r/n)^(nt)',
      steps: [
        `B = ${principal} × (1 + ${rate}/${n})^(${n * years})`,
        `Unrounded result = ${formatCurrency(exact)}`,
      ],
      checkpointAnswer: String(n * years),
      finalAnswerFormatted: formatCurrency(exact),
      exactNumeric: exact.toFixed(2),
    },
  };
}

function makeCreditAdbProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T2-M3', problemIndex);
  const b1 = randStep(rng, 400, 900, 50);
  const b2 = b1 + randStep(rng, 200, 500, 50);
  const b3 = Math.max(250, b2 - randStep(rng, 100, 350, 50));
  const apr = randChoice(rng, [0.1999, 0.2199, 0.2399, 0.2499]);
  const balances = [...Array(10).fill(b1), ...Array(10).fill(b2), ...Array(10).fill(b3)];
  const res = calcCreditCardAdbFinanceCharge(balances, apr);
  const shadows = calcAdbFinanceChargeShadows(res.averageDailyBalance, apr);
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;

  return {
    logEntryId: `T2-M3-P${problemIndex + 1}`,
    moduleId: 'T2-M3',
    problemIndex,
    stage,
    prompt: `A 30-day credit card cycle had balances of ${formatCurrency(b1)} for 10 days, ${formatCurrency(b2)} for 10 days, and ${formatCurrency(b3)} for 10 days at ${formatPercent(apr)} APR. Compute the monthly finance charge (FC).`,
    dataFacts: [
      { label: 'Days 1–10', value: formatCurrency(b1) },
      { label: 'Days 11–20', value: formatCurrency(b2) },
      { label: 'Days 21–30', value: formatCurrency(b3) },
      { label: 'APR', value: formatPercent(apr) },
    ],
    workedExample: {
      title: 'Example Pair — Average Daily Balance & FC',
      scenario: '10 days @ $500, 10 days @ $800, 10 days @ $650; APR = 21.99%.',
      steps: [
        { label: 'Step 1 (Weighted Sum)', work: '10(500) + 10(800) + 10(650) = $19,500' },
        { label: 'Step 2 (ADB)', work: '$19,500 ÷ 30 = $650.00' },
        { label: 'Step 3 (Finance Charge)', work: 'FC = (0.2199 ÷ 12) × $650.00 = $11.91' },
      ],
      finalResult: '11.91',
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'Step 1', work: `Sum = 10(${b1}) + 10(${b2}) + 10(${b3}) = ${formatCurrency(res.sumOfDailyBalances)}` },
            { label: 'Step 2', work: `ADB = ${formatCurrency(res.sumOfDailyBalances)} ÷ 30 = ${formatCurrency(res.averageDailyBalance)}` },
          ]
        : problemIndex === 1
          ? [{ label: 'Step 1', work: `Sum of daily balances = ${formatCurrency(res.sumOfDailyBalances)}` }]
          : [],
    answerLabel: 'Monthly Finance Charge FC ($)',
    answerPlaceholder: 'e.g., 11.91',
    answerUnit: 'currency',
    checkpointField:
      stage === 2
        ? {
            id: 'adb',
            label: 'Intermediate Checkpoint: Average Daily Balance ($)',
            placeholder: 'e.g., 650.00',
            unit: 'currency',
            evaluation: {
              exactValue: res.averageDailyBalance,
              unit: 'currency',
              fallbackHint: 'Sum (days × balance) for all three intervals, then divide by 30.',
            },
          }
        : undefined,
    evaluation: {
      exactValue: res.financeCharge,
      unit: 'currency',
      shadowChecks: shadows,
      traps: [
        {
          value: res.averageDailyBalance.mul(apr),
          hint: 'Did you forget to divide APR by 12? Credit card monthly finance charges use the monthly periodic rate (APR/12).',
        },
      ],
      fallbackHint: 'First compute ADB = (Σ daily balances) / 30, then multiply by (APR / 12) unrounded.',
    },
    masteryPointsReward: stage === 1 ? 20 : 35,
    teacherWorkedKey: {
      formulaUsed: 'ADB = (Σ d_i)/30,  FC = (APR/12) × ADB',
      steps: [
        `Sum = ${formatCurrency(res.sumOfDailyBalances)}`,
        `ADB = ${formatCurrency(res.averageDailyBalance)}`,
        `FC = (${apr}/12) × ${res.averageDailyBalance.toFixed(2)} = ${formatCurrency(res.financeCharge)}`,
      ],
      checkpointAnswer: formatCurrency(res.averageDailyBalance),
      finalAnswerFormatted: formatCurrency(res.financeCharge),
      exactNumeric: res.financeCharge.toFixed(2),
    },
  };
}

export const tier2: TierDefinition = {
  id: 2,
  name: 'Tier 2',
  roleTitle: 'Salaried Specialist & Credit Builder',
  phaseLabel: 'Personal Finance Algebra',
  cengageChapters: 'Ch. 2 (2-3–2-6), Ch. 3 (3-1, 3-5–3-7), Ch. 5 (5-3–5-5), Ch. 6 (6-1–6-5)',
  ngpfUnits: 'Unit 1 (Taxes), Unit 3 (Saving & Systems), Unit 7–8 (Credit & Stats)',
  mpToUnlock: 150,
  mpToComplete: 350,
  summary: 'Navigate 2026 progressive IRS tax brackets with algebraic cusps, FICA wage-base caps, exponential compounding, and Average Daily Balance credit card math.',
  modules: [
    {
      id: 'T2-M1',
      tierId: 2,
      code: 'T2-M1',
      title: '2026 Piecewise Federal Income Tax',
      cengageRef: 'Cengage 6-1 to 6-5',
      ngpfRef: 'NGPF Unit 1',
      formulaDisplay: 'f(x) = baseTax + rate·(x − min)',
      variablesLegend: 'x = AGI − $16,100 standard deduction (2026 Single, Rev. Proc. 2025-32)',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you graphed lines using point-slope form: y − y₁ = m(x − x₁).',
        algebra2Leap: 'Progressive tax schedules chain 7 point-slope lines together continuously! Each bracket boundary is a CUSP where the slope (marginal rate) jumps.',
        whyItMatters: 'Understanding cusps busts the myth that a raise can put you in a bracket where you take home less money.',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'Compute Taxable Income', instruction: 'Subtract the 2026 Single standard deduction ($16,100) from AGI.' },
        { stepNumber: 2, title: 'Locate the active interval', instruction: 'Find which bracket [min, max] contains x (e.g., $50,400–$105,700 is 22%).' },
        { stepNumber: 3, title: 'Write point-slope equation', instruction: 'Plug in the bracket base tax, marginal rate, and lower cusp.', formulaHint: 'baseTax + rate·(x − min)' },
        { stepNumber: 4, title: 'Evaluate and compare rates', instruction: 'Follow PEMDAS strictly: subtract first, multiply by rate, then add baseTax.' },
      ],
      generateProblem: makeTaxProblem,
    },
    {
      id: 'T2-M2',
      tierId: 2,
      code: 'T2-M2',
      title: 'Discrete Compound Interest',
      cengageRef: 'Cengage 2-3 to 2-6',
      ngpfRef: 'NGPF Unit 3',
      formulaDisplay: 'B = P(1 + r/n)^(n·t)',
      variablesLegend: 'P = principal, r = annual rate (decimal), n = compounds/year, t = years',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you wrote basic exponential growth: y = a·b^x.',
        algebra2Leap: 'Compound interest splits growth rate across n sub-periods per year — turning tiny premature rounding errors into major dollar drift!',
        whyItMatters: 'Always keep r/n unrounded in calculator memory; our grader detects rounding drift separately from conceptual mistakes.',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'Convert APR to decimal', instruction: 'Divide percent by 100 (e.g., 5.5% → 0.055).' },
        { stepNumber: 2, title: 'Find total periods n·t', instruction: 'Multiply compounds per year (n) by years (t).' },
        { stepNumber: 3, title: 'Evaluate base unrounded', instruction: 'Type (1 + r/n)^(n·t) in one expression or use ANS memory.' },
        { stepNumber: 4, title: 'Multiply by Principal P', instruction: 'Round ONLY the final dollar output to the nearest cent.' },
      ],
      generateProblem: makeCompoundProblem,
    },
    {
      id: 'T2-M3',
      tierId: 2,
      code: 'T2-M3',
      title: 'Credit Card Average Daily Balance',
      cengageRef: 'Cengage 3-5 to 3-7',
      ngpfRef: 'NGPF Unit 7–8',
      formulaDisplay: 'ADB = (Σ d_i) / 30,  FC = (APR/12)·ADB',
      variablesLegend: 'd_i = balance at end of day i, FC = monthly finance charge ($)',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you calculated simple averages: sum ÷ count.',
        algebra2Leap: 'ADB is a WEIGHTED mean over a 30-day calendar, paired with a unit-rate conversion from annual APR to monthly periodic rate.',
        whyItMatters: 'Carrying a revolving balance lets compound interest work against you at 20%+ APR.',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'Multiply each balance by its days', instruction: 'Check that the day counts add up to 30.' },
        { stepNumber: 2, title: 'Divide total by 30', instruction: 'This gives the Average Daily Balance (ADB).' },
        { stepNumber: 3, title: 'Convert APR to monthly rate', instruction: 'Divide decimal APR by 12 and keep unrounded.' },
        { stepNumber: 4, title: 'Compute Finance Charge', instruction: 'Multiply ADB × (APR/12) and round to cents.' },
      ],
      generateProblem: makeCreditAdbProblem,
    },
  ],
  liveEvents: [
    {
      id: 'T2-EV1',
      tierId: 2,
      moduleId: 'T2-M1',
      title: '2026 FICA Payroll Audit ($184,500 Cap)',
      scenario: 'You earned a high-bonus year! Verify your exact employee OASDI (Social Security) deduction using the 2026 SSA wage base cap of $184,500 (6.2% up to cap, 0% above).',
      rewardCashCents: 65000,
      frictionCostCents: 9500,
      rewardMp: 35,
      consequencePositive: 'Payroll error caught! Recovered over-withheld FICA and credited $650 to checking.',
      consequenceNegative: 'Forgot the $184,500 OASDI wage base cap — incurred a $95 amended-return processing fee.',
      generateChallenge: (studentCode) => {
        const rng = createSeededRng(studentCode, 'T2-EV1', 0);
        const gross = randChoice(rng, [195000, 210000, 225000]);
        const res = calcFicaEmployee2026(gross);
        return {
          logEntryId: 'T2-EV1',
          moduleId: 'T2-M1',
          problemIndex: 3,
          stage: 2,
          prompt: `Your gross W-2 wages are ${formatCurrency(gross)}. Calculate your 2026 employee Social Security (OASDI) tax ONLY (6.2%, capped at $184,500).`,
          dataFacts: [
            { label: 'Gross W-2 Wages', value: formatCurrency(gross) },
            { label: '2026 OASDI Cap', value: '$184,500.00' },
            { label: 'Employee OASDI Rate', value: '6.2%' },
          ],
          workedExample: {
            title: 'Reference',
            scenario: 'At or above $184,500, OASDI = 0.062 × $184,500 = $11,439.00',
            steps: [],
            finalResult: '11439.00',
          },
          prefilledSteps: [],
          answerLabel: 'Employee OASDI Tax ($)',
          answerPlaceholder: 'e.g., 11439.00',
          answerUnit: 'currency',
          evaluation: {
            exactValue: res.oasdiTax,
            unit: 'currency',
            traps: [
              {
                value: D(gross).mul('0.062'),
                hint: 'You forgot the 2026 Social Security wage base cap ($184,500)! Earnings above $184,500 pay $0 OASDI.',
              },
              {
                value: res.totalFicaTax,
                hint: 'Enter Social Security (OASDI) ONLY — exclude Medicare (1.45% + 0.9%).',
              },
            ],
            fallbackHint: 'Take min(gross wages, $184,500) and multiply by 0.062.',
          },
          masteryPointsReward: 35,
          teacherWorkedKey: {
            formulaUsed: 'OASDI = 0.062 × min(gross, 184500)',
            steps: [`Since ${formatCurrency(gross)} > $184,500, cap applies.`, '0.062 × $184,500 = $11,439.00'],
            finalAnswerFormatted: '$11,439.00',
            exactNumeric: '11439.00',
          },
        };
      },
    },
  ],
  artifact: {
    artifactNumber: 2,
    tierId: 2,
    triggerMp: 350,
    title: 'Artifact 2: 2026 Federal Tax Filing & Credit Audit',
    format: 'Completed Paper Form 1040 Summary + Hand-Drawn Piecewise Tax Graph',
    presentationTask: 'Teacher-led 3-minute "IRS Audit Check" explaining marginal vs. effective rate on your own return.',
    proofChecklist: [
      '2026 Standard Deduction ($16,100) subtracted before bracket lookup',
      'Full piecewise bracket substitution showing point-slope equation',
      'FICA breakdown with $184,500 OASDI cap clearly labeled',
      'Average Daily Balance 30-day summation table & Finance Charge proof',
    ],
    getExportRows: (studentCode) => {
      const t = makeTaxProblem(studentCode, 2);
      const c = makeCompoundProblem(studentCode, 2);
      const a = makeCreditAdbProblem(studentCode, 2);
      return [
        { label: 'Seeded AGI (Single 2026)', value: t.dataFacts[1].value },
        { label: 'Savings Principal & Rate', value: `${c.dataFacts[0].value} @ ${c.dataFacts[1].value} (${c.dataFacts[3].value})` },
        { label: 'Credit Card APR', value: a.dataFacts[3].value },
      ];
    },
  },
};
