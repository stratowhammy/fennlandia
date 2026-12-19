import { D, formatCurrency } from '../math/decimalConfig';
import { createSeededRng, randChoice, randStep } from '../math/prng';
import {
  calcMarketEquilibrium,
  calcPartnershipAllocation,
  calcSbaDscr,
  calcSelfEmploymentFica2026,
} from '../math/tier5';
import type { GeneratedProblem, TierDefinition } from './types';

function makePartnershipProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T5-M1', problemIndex);
  const [r1, r2, r3] = randChoice(rng, [
    [2, 3, 5],
    [1, 3, 4],
    [2, 2, 6],
    [3, 4, 3],
  ] as const);
  const totalCap = randStep(rng, 100000, 240000, 20000);
  const res = calcPartnershipAllocation([r1, r2, r3], totalCap);
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;

  return {
    logEntryId: `T5-M1-P${problemIndex + 1}`,
    moduleId: 'T5-M1',
    problemIndex,
    stage,
    prompt: `Three founders invest in a ${r1}:${r2}:${r3} ratio totaling ${formatCurrency(totalCap)}. How much capital must the LARGEST-share partner contribute?`,
    dataFacts: [
      { label: 'Investment Ratio', value: `${r1} : ${r2} : ${r3}` },
      { label: 'Total Startup Capital (T)', value: formatCurrency(totalCap) },
    ],
    workedExample: {
      title: 'Example Pair — Partnership Ratio Equations',
      scenario: 'Ratio 2:3:5, Total T = $100,000.',
      steps: [
        { label: 'Step 1 (Write Equation)', work: '2x + 3x + 5x = 100,000' },
        { label: 'Step 2 (Combine Like Terms)', work: '10x = 100,000 → x = $10,000' },
        { label: 'Step 3 (Largest Share)', work: '5x = 5 × $10,000 = $50,000' },
      ],
      finalResult: '50000.00',
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'Step 1', work: `${r1}x + ${r2}x + ${r3}x = ${formatCurrency(totalCap)}` },
            { label: 'Step 2', work: `${res.ratioSum.toString()}x = ${formatCurrency(totalCap)} → x = ${formatCurrency(res.unitShare)}` },
          ]
        : problemIndex === 1
          ? [{ label: 'Step 1', work: `${res.ratioSum.toString()}x = ${formatCurrency(totalCap)}` }]
          : [],
    answerLabel: 'Largest Partner Capital Contribution ($)',
    answerPlaceholder: 'e.g., 50000.00',
    answerUnit: 'currency',
    checkpointField:
      stage === 2
        ? {
            id: 'unitShare',
            label: 'Intermediate Checkpoint: Value of 1 Ratio Part (x) ($)',
            placeholder: 'e.g., 10000.00',
            unit: 'currency',
            evaluation: {
              exactValue: res.unitShare,
              unit: 'currency',
              fallbackHint: 'Sum the ratio parts and divide Total Capital T by that sum.',
            },
          }
        : undefined,
    evaluation: {
      exactValue: res.allocations.reduce((m, v) => (v.gt(m) ? v : m), D(0)),
      unit: 'currency',
      fallbackHint: 'Solve (r1 + r2 + r3)x = T for x, then multiply x by the largest ratio number.',
    },
    masteryPointsReward: stage === 1 ? 30 : 45,
    teacherWorkedKey: {
      formulaUsed: 'r1·x + r2·x + r3·x = T',
      steps: [
        `Sum of ratio = ${res.ratioSum.toString()}`,
        `x = ${formatCurrency(res.unitShare)}`,
        `Largest share = ${formatCurrency(res.allocations.reduce((m, v) => (v.gt(m) ? v : m), D(0)))}`,
      ],
      checkpointAnswer: formatCurrency(res.unitShare),
      finalAnswerFormatted: formatCurrency(res.allocations.reduce((m, v) => (v.gt(m) ? v : m), D(0))),
      exactNumeric: res.allocations.reduce((m, v) => (v.gt(m) ? v : m), D(0)).toFixed(2),
    },
  };
}

function makeDscrProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T5-M2', problemIndex);
  const noi = randStep(rng, 110000, 220000, 10000);
  const debtService = randStep(rng, 80000, 150000, 5000);
  const res = calcSbaDscr(noi, debtService, 'acquisition');
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;

  return {
    logEntryId: `T5-M2-P${problemIndex + 1}`,
    moduleId: 'T5-M2',
    problemIndex,
    stage,
    prompt: `A business acquisition has Net Operating Income (NOI — annual cash profit before debt) of ${formatCurrency(noi)} and Annual Debt Service (total loan payments/yr) of ${formatCurrency(debtService)}. Calculate the SBA 7(a) DSCR (Debt Service Coverage Ratio) rounded to 2 decimals. Oct 2026 minimum is 1.25x.`,
    dataFacts: [
      { label: 'Net Operating Income (NOI)', value: formatCurrency(noi) },
      { label: 'Annual Debt Service', value: formatCurrency(debtService) },
      { label: 'SBA 7(a) Acquisition Min (Oct 2026)', value: '1.25x' },
    ],
    workedExample: {
      title: 'Example Pair — SBA 7(a) DSCR Underwriting',
      scenario: 'NOI = $130,000, Annual Debt Service = $100,000.',
      steps: [
        { label: 'Step 1 (Set Up Ratio)', work: 'DSCR = $130,000 ÷ $100,000 = 1.30x' },
        { label: 'Step 2 (Compare Floor)', work: '1.30x ≥ 1.25x → Qualifies for SBA 7(a) acquisition loan!' },
      ],
      finalResult: '1.30',
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'Step 1', work: `DSCR = ${formatCurrency(noi)} ÷ ${formatCurrency(debtService)}` },
            { label: 'Step 2', work: 'Divide NOI by Annual Debt Service (keep ratio, do NOT multiply by 100).' },
          ]
        : problemIndex === 1
          ? [{ label: 'Step 1', work: `DSCR = NOI ÷ Annual Debt Service` }]
          : [],
    answerLabel: 'DSCR Ratio (e.g., 1.30)',
    answerPlaceholder: 'e.g., 1.30',
    answerUnit: 'ratio',
    evaluation: {
      exactValue: res.dscr,
      unit: 'ratio',
      exactTolerance: 0.02,
      traps: [
        {
          value: D(debtService).div(noi),
          hint: 'Inverted ratio! Put Net Operating Income (NOI) in the numerator and Annual Debt Service in the denominator.',
        },
        {
          value: res.dscr.mul(100),
          hint: 'DSCR is expressed as a multiple (like 1.30x), NOT a percentage (130%).',
        },
      ],
      fallbackHint: 'Compute DSCR = NOI ÷ Annual Debt Service.',
    },
    masteryPointsReward: stage === 1 ? 30 : 45,
    teacherWorkedKey: {
      formulaUsed: 'DSCR = NOI / Annual Debt Service',
      steps: [
        `DSCR = ${formatCurrency(noi)} ÷ ${formatCurrency(debtService)} = ${res.dscr.toFixed(2)}x`,
        res.qualifies ? 'Qualifies (≥ 1.25x SBA Oct 2026 floor)' : 'Denied (< 1.25x SBA Oct 2026 floor)',
      ],
      finalAnswerFormatted: `${res.dscr.toFixed(2)}x (${res.qualifies ? 'PASS' : 'FAIL'})`,
      exactNumeric: res.dscr.toFixed(2),
    },
  };
}

function makeEquilibriumProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T5-M3', problemIndex);
  const eqP = randChoice(rng, [18, 20, 24, 28, 32]);
  const md = -randChoice(rng, [10, 12, 15]);
  const ms = randChoice(rng, [10, 15, 20]);
  const eqQ = randStep(rng, 240, 480, 40);
  const bd = eqQ - md * eqP;
  const bs = eqQ - ms * eqP;
  const res = calcMarketEquilibrium(md, bd, ms, bs);
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;

  return {
    logEntryId: `T5-M3-P${problemIndex + 1}`,
    moduleId: 'T5-M3',
    problemIndex,
    stage,
    prompt: `Demand is q_d(p) = ${md}p + ${bd} and Supply is q_s(p) = ${ms}p ${bs >= 0 ? `+ ${bs}` : `− ${Math.abs(bs)}`}. Solve the linear system for the equilibrium unit price p*.`,
    dataFacts: [
      { label: 'Demand Equation', value: `q = ${md}p + ${bd}` },
      { label: 'Supply Equation', value: `q = ${ms}p ${bs >= 0 ? `+ ${bs}` : `− ${Math.abs(bs)}`}` },
    ],
    workedExample: {
      title: 'Example Pair — Supply-Demand Equilibrium',
      scenario: 'q_d = −10p + 500 and q_s = 15p.',
      steps: [
        { label: 'Step 1 (Set Equal)', work: '−10p + 500 = 15p' },
        { label: 'Step 2 (Collect p)', work: '500 = 25p' },
        { label: 'Step 3 (Solve for p)', work: 'p = 500 ÷ 25 = $20.00' },
      ],
      finalResult: '20.00',
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'Step 1', work: `${md}p + ${bd} = ${ms}p ${bs >= 0 ? `+ ${bs}` : `− ${Math.abs(bs)}`}` },
            { label: 'Step 2', work: `${bd - bs} = ${ms - md}p` },
          ]
        : problemIndex === 1
          ? [{ label: 'Step 1', work: `${md}p + ${bd} = ${ms}p ${bs >= 0 ? `+ ${bs}` : `− ${Math.abs(bs)}`}` }]
          : [],
    answerLabel: 'Equilibrium Price p* ($)',
    answerPlaceholder: 'e.g., 20.00',
    answerUnit: 'currency',
    evaluation: {
      exactValue: res.equilibriumPrice,
      unit: 'currency',
      fallbackHint: 'Set demand equal to supply, move all p terms to one side and constants to the other, then divide.',
    },
    masteryPointsReward: stage === 1 ? 30 : 45,
    teacherWorkedKey: {
      formulaUsed: 'q_d(p) = q_s(p)',
      steps: [
        `${md}p + ${bd} = ${ms}p ${bs >= 0 ? `+ ${bs}` : `− ${Math.abs(bs)}`}`,
        `p* = ${formatCurrency(res.equilibriumPrice)} (q* = ${res.equilibriumQuantity.toFixed(0)} units)`,
      ],
      finalAnswerFormatted: formatCurrency(res.equilibriumPrice),
      exactNumeric: res.equilibriumPrice.toFixed(2),
    },
  };
}

export const tier5: TierDefinition = {
  id: 5,
  name: 'Tier 5',
  roleTitle: 'Startup Founder (Transition Tier)',
  phaseLabel: 'Business Finance Algebra',
  cengageChapters: 'Ch. 8 (8-1), Ch. 9 (9-1–9-4)',
  ngpfUnits: 'Unit 2 (Linear Regression), Unit 3 (Systems), Unit 9 (Stat. Analysis)',
  mpToUnlock: 850,
  mpToComplete: 1100,
  summary: 'Pivot from W-2 employee to business owner: allocate partnership ratios, absorb the 15.3% self-employment FICA tax, pass SBA 7(a) 1.25x DSCR underwriting, and find market equilibrium.',
  modules: [
    {
      id: 'T5-M1',
      tierId: 5,
      code: 'T5-M1',
      title: 'Partnership Investment Ratios',
      cengageRef: 'Cengage 8-1',
      ngpfRef: 'NGPF Unit 3',
      formulaDisplay: 'r₁x + r₂x + … + rₙx = T',
      variablesLegend: 'r_i = partner ratio weights, x = value of 1 part, T = total startup capital',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you combined like terms to solve 2x + 3x + 5x = 100,000.',
        algebra2Leap: 'Generalizing to n-partner ratio vectors maps ownership equity, liability, and profit splits proportionally.',
        whyItMatters: 'Defines legal equity ownership before raising a single dollar of outside capital.',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'Attach x to each ratio term', instruction: 'Write r₁x + r₂x + … = Total Capital.' },
        { stepNumber: 2, title: 'Combine like terms', instruction: 'Add all coefficients into one sum.' },
        { stepNumber: 3, title: 'Solve for x', instruction: 'Divide Total Capital by the ratio sum.' },
        { stepNumber: 4, title: 'Multiply back', instruction: 'Compute each partner’s exact share and verify they sum to T.' },
      ],
      generateProblem: makePartnershipProblem,
    },
    {
      id: 'T5-M2',
      tierId: 5,
      code: 'T5-M2',
      title: 'SBA 7(a) DSCR Underwriting',
      cengageRef: 'SBA SOP (Oct 2026)',
      ngpfRef: 'Commercial Lending',
      formulaDisplay: 'DSCR = NOI / Annual Debt Service',
      variablesLegend: 'Oct 2026 minimums: 1.25x acquisition/buyout, 1.15x existing expansion',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you evaluated simple division ratios.',
        algebra2Leap: 'DSCR (Debt Service Coverage Ratio) flips personal DTI upside-down — lenders want business cash flow to EXCEED loan payments by a safety cushion (≥ 1.25×).',
        whyItMatters: 'Determines whether your commercial acquisition loan unlocks capital.',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'Verify numerator (NOI)', instruction: 'Use adjusted annual operating cash flow.' },
        { stepNumber: 2, title: 'Verify denominator', instruction: 'Sum total annual principal + interest loan payments.' },
        { stepNumber: 3, title: 'Divide for multiple', instruction: 'Keep as decimal multiple (e.g., 1.30x).' },
        { stepNumber: 4, title: 'Check Oct 2026 threshold', instruction: '1.25x minimum for buyouts; 1.15x for expansions.' },
      ],
      generateProblem: makeDscrProblem,
    },
    {
      id: 'T5-M3',
      tierId: 5,
      code: 'T5-M3',
      title: 'Supply-Demand Equilibrium Systems',
      cengageRef: 'Cengage 9-1 to 9-4',
      ngpfRef: 'NGPF Unit 2 & 3',
      formulaDisplay: 'q_d(p) = q_s(p)',
      variablesLegend: 'Linear demand slope m_d < 0; linear supply slope m_s > 0',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you solved systems of two lines by substitution.',
        algebra2Leap: 'Applying systems to market regression lines lets you forecast the exact clearing price where zero surplus or shortage exists.',
        whyItMatters: 'Feeds directly into Tier 6’s quadratic revenue function R(p) = p · q(p).',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'Set q_d equal to q_s', instruction: 'Substitute both expressions for quantity.' },
        { stepNumber: 2, title: 'Group p terms', instruction: 'Move p terms to one side and constants to the other.' },
        { stepNumber: 3, title: 'Solve for equilibrium p*', instruction: 'Divide to find price.' },
        { stepNumber: 4, title: 'Verify quantity q*', instruction: 'Plug p* back into BOTH equations to confirm match.' },
      ],
      generateProblem: makeEquilibriumProblem,
    },
  ],
  liveEvents: [
    {
      id: 'T5-EV1',
      tierId: 5,
      moduleId: 'T5-M2',
      title: 'Self-Employment Payroll Tax Shock (15.3%)',
      scenario: 'Surprise! As a self-employed founder, you owe BOTH the employee (7.65%) and employer (7.65%) sides of Social Security & Medicare (FICA) — 12.4% OASDI (Social Security) up to the 2026 $184,500 cap plus 2.9% uncapped Medicare.',
      rewardCashCents: 150000,
      frictionCostCents: 22000,
      rewardMp: 45,
      consequencePositive: 'Reserved exact quarterly SE tax! Zero IRS underpayment penalty + $1,500 bonus.',
      consequenceNegative: 'Budgeted only W-2 7.65% FICA — triggered a $220 IRS estimated-tax penalty.',
      generateChallenge: (studentCode) => {
        const rng = createSeededRng(studentCode, 'T5-EV1', 0);
        const earnings = randChoice(rng, [95000, 120000, 140000]);
        const res = calcSelfEmploymentFica2026(earnings);
        return {
          logEntryId: 'T5-EV1',
          moduleId: 'T5-M2',
          problemIndex: 3,
          stage: 2,
          prompt: `Your solo LLC earns ${formatCurrency(earnings)} in net self-employment earnings (below the $184,500 cap). Compute total 2026 self-employment FICA tax (12.4% OASDI + 2.9% Medicare = 15.3%).`,
          dataFacts: [
            { label: 'Net SE Earnings', value: formatCurrency(earnings) },
            { label: 'SE OASDI (12.4%)', value: 'Capped at $184,500 ($22,878 max)' },
            { label: 'SE Medicare (2.9%)', value: 'Uncapped' },
          ],
          workedExample: { title: 'Reference', scenario: '$100,000 × 0.153 = $15,300.00', steps: [], finalResult: '15300.00' },
          prefilledSteps: [],
          answerLabel: 'Total Self-Employment FICA ($)',
          answerPlaceholder: 'e.g., 15300.00',
          answerUnit: 'currency',
          evaluation: {
            exactValue: res.totalSeFica,
            unit: 'currency',
            traps: [
              {
                value: D(earnings).mul('0.0765'),
                hint: 'That is the W-2 employee rate (7.65%)! Self-employed founders owe BOTH sides: 15.3% total.',
              },
            ],
            fallbackHint: 'Multiply net earnings by 0.153 (12.4% OASDI + 2.9% Medicare).',
          },
          masteryPointsReward: 45,
          teacherWorkedKey: {
            formulaUsed: 'SE FICA = 0.124·min(E, 184500) + 0.029·E',
            steps: [`${formatCurrency(earnings)} × 0.153 = ${formatCurrency(res.totalSeFica)}`],
            finalAnswerFormatted: formatCurrency(res.totalSeFica),
            exactNumeric: res.totalSeFica.toFixed(2),
          },
        };
      },
    },
  ],
};
