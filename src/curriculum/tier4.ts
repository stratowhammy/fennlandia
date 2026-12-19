import { D, formatCurrency, formatPercent } from '../math/decimalConfig';
import { createSeededRng, randChoice, randStep } from '../math/prng';
import {
  calc401kWithMatch,
  calcAmortizationTermShadows,
  calcAmortizationTermYears,
  calcDividendYield,
  calcFutureValuePeriodicDeposits,
  calcFutureValuePeriodicShadows,
  calcStockSplit,
} from '../math/tier4';
import type { GeneratedProblem, TierDefinition } from './types';

function makePeriodicDepositProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T4-M1', problemIndex);
  const deposit = randStep(rng, 250, 750, 50);
  const rate = randChoice(rng, [0.06, 0.065, 0.07, 0.075, 0.08]);
  const years = randChoice(rng, [8, 10, 12, 15]);
  const exact = calcFutureValuePeriodicDeposits(deposit, rate, 12, years);
  const shadows = calcFutureValuePeriodicShadows(deposit, rate, 12, years);
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;
  const ex = calcFutureValuePeriodicDeposits(500, '0.07', 12, 10);

  return {
    logEntryId: `T4-M1-P${problemIndex + 1}`,
    moduleId: 'T4-M1',
    problemIndex,
    stage,
    prompt: `You invest ${formatCurrency(deposit)} at the end of every month into a business launch fund earning ${formatPercent(rate)} compounded monthly (n = 12) for ${years} years. Find the future value B.`,
    dataFacts: [
      { label: 'Monthly Deposit (P)', value: formatCurrency(deposit) },
      { label: 'Annual Rate (r)', value: `${(rate * 100).toFixed(2)}% (${rate})` },
      { label: 'Time (t)', value: `${years} yrs (${years * 12} mo)` },
    ],
    workedExample: {
      title: 'Example Pair — Future Value of Periodic Deposits',
      scenario: 'P = $500/mo, r = 7% (0.07), n = 12, t = 10 years.',
      steps: [
        { label: 'Step 1 (Set Up)', work: 'B = 500 × [((1 + 0.07/12)^120 − 1) / (0.07/12)]' },
        { label: 'Step 2 (Numerator)', work: '(1 + 0.07/12)^120 − 1 = 1.009661...' },
        { label: 'Step 3 (Divide by r/12)', work: '1.009661... ÷ (0.07/12) = 173.0848...' },
        { label: 'Step 4 (Multiply by P)', work: `500 × 173.0848... = ${formatCurrency(ex)}` },
      ],
      finalResult: ex.toFixed(2),
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'Step 1', work: `n·t = 12 × ${years} = ${years * 12} deposits` },
            { label: 'Step 2', work: `Total principal contributed = ${formatCurrency(D(deposit).mul(years * 12))}` },
          ]
        : problemIndex === 1
          ? [{ label: 'Step 1', work: `n·t = 12 × ${years} = ${years * 12} deposits` }]
          : [],
    answerLabel: 'Future Value B ($)',
    answerPlaceholder: 'e.g., 86542.40',
    answerUnit: 'currency',
    checkpointField:
      stage === 2
        ? {
            id: 'totalContributed',
            label: 'Intermediate Checkpoint: Total Principal Deposited (P × 12t) ($)',
            placeholder: 'e.g., 60000.00',
            unit: 'currency',
            evaluation: {
              exactValue: D(deposit).mul(years * 12),
              unit: 'currency',
              fallbackHint: 'Multiply monthly deposit P by total number of months (12t).',
            },
          }
        : undefined,
    evaluation: {
      exactValue: exact,
      unit: 'currency',
      shadowChecks: shadows,
      traps: [
        {
          value: D(deposit).mul(years * 12),
          hint: 'That is only your contributions with 0% growth. Apply the periodic deposit annuity formula!',
        },
      ],
      fallbackHint: 'Compute P × [((1 + r/12)^(12t) − 1) / (r/12)] with r/12 kept unrounded.',
    },
    masteryPointsReward: stage === 1 ? 25 : 40,
    teacherWorkedKey: {
      formulaUsed: 'B = P[((1+r/12)^(12t) − 1) / (r/12)]',
      steps: [`Total contributed = ${formatCurrency(D(deposit).mul(years * 12))}`, `Future Value B = ${formatCurrency(exact)}`],
      checkpointAnswer: formatCurrency(D(deposit).mul(years * 12)),
      finalAnswerFormatted: formatCurrency(exact),
      exactNumeric: exact.toFixed(2),
    },
  };
}

function makeLogTermProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T4-M2', problemIndex);
  const principal = randStep(rng, 180000, 260000, 20000);
  const rate = randChoice(rng, [0.06, 0.065, 0.07]);
  const monthlyPayment = randStep(rng, 1650, 2150, 50);
  const exact = calcAmortizationTermYears(principal, rate, monthlyPayment);
  const shadows = calcAmortizationTermShadows(principal, rate, monthlyPayment);
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;

  return {
    logEntryId: `T4-M2-P${problemIndex + 1}`,
    moduleId: 'T4-M2',
    problemIndex,
    stage,
    prompt: `You borrow ${formatCurrency(principal)} at ${formatPercent(rate)} APR and pay ${formatCurrency(monthlyPayment)}/month (extra principal!). Use natural logs to solve for the exact payoff term t in YEARS.`,
    dataFacts: [
      { label: 'Principal (P)', value: formatCurrency(principal) },
      { label: 'Annual Rate (r)', value: `${(rate * 100).toFixed(2)}% (${rate})` },
      { label: 'Monthly Payment (M)', value: formatCurrency(monthlyPayment) },
    ],
    workedExample: {
      title: 'Example Pair — Solving for Time t with Natural Logs',
      scenario: 'P = $200,000, r = 6.5% (0.065), M = $1,514.14/mo.',
      steps: [
        { label: 'Step 1 (Month-1 Interest)', work: 'P·r/12 = 200,000 × (0.065/12) = $1,083.33...' },
        { label: 'Step 2 (Numerator Log)', work: 'ln(M / (M − P·r/12)) = ln(1514.14 / 430.806...) = 1.25695...' },
        { label: 'Step 3 (Denominator Log)', work: '12 × ln(1 + 0.065/12) = 12 × 0.005402... = 0.064825...' },
        { label: 'Step 4 (Divide)', work: 't = 1.25695 / 0.064825 = 19.39 years' },
      ],
      finalResult: '19.39',
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'Step 1', work: `P·(r/12) = ${formatCurrency(D(principal).mul(rate).div(12))}` },
            { label: 'Step 2', work: `M − P·(r/12) = ${formatCurrency(D(monthlyPayment).sub(D(principal).mul(rate).div(12)))}` },
          ]
        : problemIndex === 1
          ? [{ label: 'Step 1', work: `P·(r/12) = ${formatCurrency(D(principal).mul(rate).div(12))}` }]
          : [],
    answerLabel: 'Loan Payoff Term t (years)',
    answerPlaceholder: 'e.g., 19.39',
    answerUnit: 'years',
    checkpointField:
      stage === 2
        ? {
            id: 'principalPaidM1',
            label: 'Intermediate Checkpoint: Month-1 Principal (M − P·r/12) ($)',
            placeholder: 'e.g., 430.81',
            unit: 'currency',
            evaluation: {
              exactValue: D(monthlyPayment).sub(D(principal).mul(rate).div(12)),
              unit: 'currency',
              fallbackHint: 'Subtract first-month interest P·(r/12) from monthly payment M.',
            },
          }
        : undefined,
    evaluation: {
      exactValue: exact,
      unit: 'years',
      shadowChecks: shadows,
      traps: [
        {
          value: exact.mul(12),
          hint: 'That is in MONTHS! Divide by 12 (include the 12 in the denominator) to get YEARS.',
        },
      ],
      fallbackHint: 'Use t = ln(M / (M − P·r/12)) ÷ [12 · ln(1 + r/12)] with full unrounded precision.',
    },
    masteryPointsReward: stage === 1 ? 25 : 40,
    teacherWorkedKey: {
      formulaUsed: 't = ln(M / (M − Pr/12)) / (12·ln(1 + r/12))',
      steps: [
        `P·(r/12) = ${formatCurrency(D(principal).mul(rate).div(12))}`,
        `M − P·(r/12) = ${formatCurrency(D(monthlyPayment).sub(D(principal).mul(rate).div(12)))}`,
        `Term t = ${exact.toFixed(2)} years`,
      ],
      checkpointAnswer: formatCurrency(D(monthlyPayment).sub(D(principal).mul(rate).div(12))),
      finalAnswerFormatted: `${exact.toFixed(2)} years`,
      exactNumeric: exact.toFixed(2),
    },
  };
}

function makeStockSplitProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T4-M3', problemIndex);
  const shares = randChoice(rng, [100, 150, 200, 250]);
  const price = randChoice(rng, [96, 120, 144, 180]);
  const [a, b] = randChoice(rng, [
    [3, 1],
    [3, 2],
    [4, 1],
    [5, 2],
  ] as const);
  const res = calcStockSplit(shares, price, a, b);
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;

  return {
    logEntryId: `T4-M3-P${problemIndex + 1}`,
    moduleId: 'T4-M3',
    problemIndex,
    stage,
    prompt: `You own ${shares} shares priced at ${formatCurrency(price)}/share. The company announces a ${a}-for-${b} stock split. Calculate the NEW price per share.`,
    dataFacts: [
      { label: 'Current Shares (D)', value: String(shares) },
      { label: 'Current Price (P)', value: formatCurrency(price) },
      { label: 'Split Ratio (a-for-b)', value: `${a}-for-${b}` },
    ],
    workedExample: {
      title: 'Example Pair — Traditional a-for-b Stock Split',
      scenario: '100 shares at $120.00 execute a 3-for-1 split.',
      steps: [
        { label: 'Step 1 (New Shares)', work: 'new shares = (a/b)·D = (3/1) × 100 = 300 shares' },
        { label: 'Step 2 (New Price)', work: 'new price = (b/a)·P = (1/3) × $120.00 = $40.00' },
        { label: 'Step 3 (Value Check)', work: '300 × $40.00 = $12,000 = 100 × $120.00 ✓' },
      ],
      finalResult: '40.00',
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'Step 1', work: `New shares = (${a}/${b}) × ${shares} = ${res.newShares.toFixed(0)} shares` },
            { label: 'Step 2', work: `Total value stays ${formatCurrency(res.totalValue)}` },
          ]
        : problemIndex === 1
          ? [{ label: 'Step 1', work: `New shares = (${a}/${b}) × ${shares} = ${res.newShares.toFixed(0)} shares` }]
          : [],
    answerLabel: 'New Price per Share ($)',
    answerPlaceholder: 'e.g., 40.00',
    answerUnit: 'currency',
    checkpointField:
      stage === 2
        ? {
            id: 'newShares',
            label: 'Intermediate Checkpoint: New Share Count',
            placeholder: 'e.g., 300',
            unit: 'units',
            evaluation: {
              exactValue: res.newShares,
              unit: 'units',
              fallbackHint: 'Multiply current shares by (a / b).',
            },
          }
        : undefined,
    evaluation: {
      exactValue: res.newPrice,
      unit: 'currency',
      traps: [
        {
          value: D(price).mul(a).div(b),
          hint: 'Inverted ratio! In an a-for-b split, shares multiply by a/b, so price multiplies by b/a so total value stays constant.',
        },
      ],
      fallbackHint: 'Multiply the current share price P by (b / a) and verify newShares × newPrice = old total value.',
    },
    masteryPointsReward: stage === 1 ? 25 : 40,
    teacherWorkedKey: {
      formulaUsed: 'newPrice = (b/a)·P,  newShares = (a/b)·D',
      steps: [
        `newShares = (${a}/${b}) × ${shares} = ${res.newShares.toFixed(0)}`,
        `newPrice = (${b}/${a}) × ${formatCurrency(price)} = ${formatCurrency(res.newPrice)}`,
      ],
      checkpointAnswer: res.newShares.toFixed(0),
      finalAnswerFormatted: formatCurrency(res.newPrice),
      exactNumeric: res.newPrice.toFixed(2),
    },
  };
}

export const tier4: TierDefinition = {
  id: 4,
  name: 'Tier 4',
  roleTitle: 'Capital Investor & Pre-Launch Planner',
  phaseLabel: 'Personal Finance Algebra',
  cengageChapters: 'Ch. 2 (2-7–2-10), Ch. 8 (8-1–8-9), Ch. 10 (10-1–10-5)',
  ngpfUnits: 'Unit 5–6 (Investing, Exponentials & Logarithms)',
  mpToUnlock: 600,
  mpToComplete: 850,
  summary: 'Accumulate startup seed capital using periodic deposit annuities, solve for payoff time with natural logarithms, analyze stock splits, and model 2026 retirement caps.',
  modules: [
    {
      id: 'T4-M1',
      tierId: 4,
      code: 'T4-M1',
      title: 'Future Value of Periodic Deposits',
      cengageRef: 'Cengage 2-7 to 2-9',
      ngpfRef: 'NGPF Unit 5–6',
      formulaDisplay: 'B = P[((1+r/n)^(nt) − 1) / (r/n)]',
      variablesLegend: 'P = recurring deposit, r = annual rate, n = periods/yr, t = years',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you summed arithmetic sequences (constant additions).',
        algebra2Leap: 'Regular monthly deposits stack compound growth on top of each other — this formula adds up all those deposits and their interest in one step!',
        whyItMatters: 'Quantifies how consistent monthly investing builds launch capital far faster than lump-sum savings.',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'Find total deposits n·t', instruction: 'Multiply deposit frequency by years.' },
        { stepNumber: 2, title: 'Evaluate (1 + r/n)^(nt) − 1', instruction: 'Keep r/n unrounded inside the parentheses.' },
        { stepNumber: 3, title: 'Divide by r/n', instruction: 'Use the exact fraction (r/n) in the denominator.' },
        { stepNumber: 4, title: 'Multiply by P', instruction: 'Round final balance to cents.' },
      ],
      generateProblem: makePeriodicDepositProblem,
    },
    {
      id: 'T4-M2',
      tierId: 4,
      code: 'T4-M2',
      title: 'Logarithmic Loan Term Solving',
      cengageRef: 'Cengage 2-10',
      ngpfRef: 'NGPF Unit 6',
      formulaDisplay: 't = ln(M / (M − P·r/12)) / (12·ln(1 + r/12))',
      variablesLegend: 'Solves for unknown exponent t (years) when extra monthly payments accelerate payoff',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you used inverse operations (+/−, ×/÷, √/x²) to isolate x.',
        algebra2Leap: 'When the unknown t is in the EXPONENT, you must apply LOGARITHMS (ln) — the inverse of exponentials — to bring t down to the ground!',
        whyItMatters: 'Reveals how adding just $200/month to a mortgage can shave 7+ years off debt.',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'Find Month-1 interest', instruction: 'Compute P·(r/12). Make sure M is greater than this!' },
        { stepNumber: 2, title: 'Compute numerator log', instruction: 'Calculate ln(M / (M − P·r/12)).' },
        { stepNumber: 3, title: 'Compute denominator', instruction: 'Calculate 12 × ln(1 + r/12).' },
        { stepNumber: 4, title: 'Divide for years t', instruction: 'Round final payoff time to 2 decimal places.' },
      ],
      generateProblem: makeLogTermProblem,
    },
    {
      id: 'T4-M3',
      tierId: 4,
      code: 'T4-M3',
      title: 'Stock Splits & Equity Ratios',
      cengageRef: 'Cengage 8-6, 8-7',
      ngpfRef: 'NGPF Unit 5',
      formulaDisplay: 'newShares = (a/b)·D,  newPrice = (b/a)·P',
      variablesLegend: 'Total portfolio value remains invariant across a-for-b stock splits.',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you multiplied fractions and checked inverse variation (x·y = k).',
        algebra2Leap: 'Total Value Stays the Same: shares multiply by a/b while price multiplies by the flip (b/a), so your total investment value never changes.',
        whyItMatters: 'Prevents investors from mistakenly thinking a 3-for-1 split tripled their wealth overnight.',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'Identify split ratio a-for-b', instruction: 'Note which number is a (new) and which is b (old).' },
        { stepNumber: 2, title: 'Scale share count', instruction: 'Multiply shares D by (a / b).' },
        { stepNumber: 3, title: 'Scale price inversely', instruction: 'Multiply share price P by (b / a).' },
        { stepNumber: 4, title: 'Check invariant', instruction: 'Verify newShares × newPrice equals original total value.' },
      ],
      generateProblem: makeStockSplitProblem,
    },
  ],
  liveEvents: [
    {
      id: 'T4-EV1',
      tierId: 4,
      moduleId: 'T4-M3',
      title: '2026 401(k) Cap & Dividend Yield Check',
      scenario: 'Before leaving W-2 work to launch your venture, verify your annual 401(k) contribution respecting the 2026 $24,500 employee cap plus employer match (or dividend yield check).',
      rewardCashCents: 120000,
      frictionCostCents: 15000,
      rewardMp: 45,
      consequencePositive: 'Maximized tax-advantaged retirement match! Portfolio boosted by $1,200.',
      consequenceNegative: 'Over-contributed past the 2026 $24,500 cap — paid a $150 corrective distribution fee.',
      generateChallenge: (studentCode) => {
        const rng = createSeededRng(studentCode, 'T4-EV1', 0);
        const salary = randChoice(rng, [180000, 200000, 220000]);
        const rate = 0.15;
        const res = calc401kWithMatch(salary, rate, '0.5', '0.06');
        const yieldCheck = calcDividendYield(2.5, 50);
        void yieldCheck;
        return {
          logEntryId: 'T4-EV1',
          moduleId: 'T4-M3',
          problemIndex: 3,
          stage: 2,
          prompt: `With salary ${formatCurrency(salary)}, you elect 15% into your 401(k). Your employer matches 50% of the first 6% of salary. What is your TOTAL annual contribution respecting the 2026 employee cap ($24,500)?`,
          dataFacts: [
            { label: 'Salary', value: formatCurrency(salary) },
            { label: 'Your Election', value: '15% (capped at $24,500)' },
            { label: 'Employer Match', value: '50% up to 6% of salary' },
          ],
          workedExample: { title: 'Reference', scenario: 'min(0.15×200k, 24,500) + 0.03×200k = $30,500', steps: [], finalResult: '30500.00' },
          prefilledSteps: [],
          answerLabel: 'Total Annual 401(k) Contribution ($)',
          answerPlaceholder: 'e.g., 30500.00',
          answerUnit: 'currency',
          evaluation: {
            exactValue: res.totalAnnualContribution,
            unit: 'currency',
            traps: [
              {
                value: res.rawEmployeeContribution.add(res.employerMatch),
                hint: 'You forgot the 2026 employee elective deferral cap of $24,500! Employer match does NOT count against the $24,500 employee cap.',
              },
            ],
            fallbackHint: 'Compute min(salary × 0.15, $24,500) + (salary × 0.06 × 0.50).',
          },
          masteryPointsReward: 45,
          teacherWorkedKey: {
            formulaUsed: 'Total = min(S×0.15, 24500) + S×0.06×0.50',
            steps: [
              `Employee raw = ${formatCurrency(res.rawEmployeeContribution)} → capped = ${formatCurrency(res.cappedEmployeeContribution)}`,
              `Employer match = ${formatCurrency(res.employerMatch)}`,
              `Total = ${formatCurrency(res.totalAnnualContribution)}`,
            ],
            finalAnswerFormatted: formatCurrency(res.totalAnnualContribution),
            exactNumeric: res.totalAnnualContribution.toFixed(2),
          },
        };
      },
    },
  ],
  artifact: {
    artifactNumber: 4,
    tierId: 4,
    triggerMp: 850,
    title: 'Artifact 4: Capital Accumulation & Venture Launch Pitch',
    format: 'Printed Seed-Capital & SBA Underwriting Binder',
    presentationTask: '4-minute "Loan Committee" presentation to classmates acting as commercial underwriters.',
    proofChecklist: [
      'Future value of periodic deposits proof (unrounded r/n)',
      'Natural-log term calculation t solving for extra-payment debt compression',
      'Stock split invariant check & 2026 401(k) cap calculation',
      'Preliminary SBA DSCR (≥ 1.25x) qualification calculation',
    ],
    getExportRows: (studentCode) => {
      const fv = makePeriodicDepositProblem(studentCode, 2);
      const lg = makeLogTermProblem(studentCode, 2);
      const st = makeStockSplitProblem(studentCode, 2);
      return [
        { label: 'Launch Fund Deposit', value: `${fv.dataFacts[0].value}/mo @ ${fv.dataFacts[1].value}, ${fv.dataFacts[2].value}` },
        { label: 'Log Term Loan', value: `${lg.dataFacts[0].value} @ ${lg.dataFacts[1].value}, ${lg.dataFacts[2].value}/mo` },
        { label: 'Stock Split Case', value: `${st.dataFacts[0].value} sh @ ${st.dataFacts[1].value}, ${st.dataFacts[2].value}` },
      ];
    },
  },
};
