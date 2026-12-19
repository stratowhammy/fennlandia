import { D, formatCurrency } from '../math/decimalConfig';
import { createSeededRng, randChoice, randInt, randStep } from '../math/prng';
import {
  calcMaxBudgetUnits,
  calcOvertimeGrossPay,
  normalizeMonthlyPay,
  reconcileBankStatement,
} from '../math/tier1';
import type { GeneratedProblem, TierDefinition } from './types';

function makeOvertimeProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T1-M1', problemIndex);
  const wage = randStep(rng, 16.5, 24.5, 0.5);
  const hours = randInt(rng, 43, 52);
  const res = calcOvertimeGrossPay(wage, hours);
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;
  const ex = calcOvertimeGrossPay(18, 46);

  return {
    logEntryId: `T1-M1-P${problemIndex + 1}`,
    moduleId: 'T1-M1',
    problemIndex,
    stage,
    prompt: `Compute weekly gross pay for a logistics associate earning ${formatCurrency(wage)}/hr who worked ${hours} hours (time-and-a-half over 40 hours).`,
    dataFacts: [
      { label: 'Hourly Rate (w)', value: formatCurrency(wage) },
      { label: 'Total Hours (h)', value: `${hours} hrs` },
      { label: 'Overtime Rule', value: '1.5× for h > 40' },
    ],
    workedExample: {
      title: 'Example Pair — Overtime Gross Pay',
      scenario: 'Wage = $18.00/hr, Total Hours = 46 hrs (time-and-a-half over 40).',
      steps: [
        { label: 'Step 1 (Split Domain)', work: 'Regular = 40 hrs; Overtime = 46 − 40 = 6 hrs' },
        { label: 'Step 2 (Regular Pay)', work: '40 × $18.00 = $720.00' },
        { label: 'Step 3 (Overtime Pay)', work: '6 × ($18.00 × 1.5) = 6 × $27.00 = $162.00' },
        { label: 'Step 4 (Sum)', work: '$720.00 + $162.00 = $882.00' },
      ],
      finalResult: ex.grossPay.toFixed(2),
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'Step 1', work: `Regular = 40 hrs; Overtime = ${hours} − 40 = ${res.overtimeHours.toString()} hrs` },
            { label: 'Step 2', work: `Regular Pay = 40 × ${formatCurrency(wage)} = ${formatCurrency(res.regularPay)}` },
          ]
        : problemIndex === 1
          ? [{ label: 'Step 1', work: `Regular = 40 hrs; Overtime = ${hours} − 40 = ${res.overtimeHours.toString()} hrs` }]
          : [],
    answerLabel: 'Total Weekly Gross Pay ($)',
    answerPlaceholder: 'e.g., 882.00',
    answerUnit: 'currency',
    checkpointField:
      stage === 2
        ? {
            id: 'overtimePay',
            label: 'Intermediate Checkpoint: Overtime Pay Only ($)',
            placeholder: 'e.g., 162.00',
            unit: 'currency',
            evaluation: {
              exactValue: res.overtimePay,
              unit: 'currency',
              fallbackHint: 'Multiply only the hours above 40 by (1.5 × hourly rate).',
            },
          }
        : undefined,
    evaluation: {
      exactValue: res.grossPay,
      unit: 'currency',
      traps: [
        {
          value: D(wage).mul(hours),
          hint: 'You multiplied all hours by the regular rate. Remember hours above 40 earn 1.5× the base rate.',
        },
        {
          value: D(wage).mul('1.5').mul(hours),
          hint: 'Only hours above 40 earn 1.5×. The first 40 hours stay at the regular rate w.',
        },
      ],
      fallbackHint: 'Split hours into 40 regular hours and (h − 40) overtime hours, compute each piece separately, then add.',
    },
    masteryPointsReward: stage === 1 ? 15 : 25,
    teacherWorkedKey: {
      formulaUsed: 'G(h) = 40w + 1.5w(h − 40) for h > 40',
      steps: [
        `Regular hours: 40 × ${formatCurrency(wage)} = ${formatCurrency(res.regularPay)}`,
        `Overtime hours: ${res.overtimeHours.toString()} × ${formatCurrency(D(wage).mul('1.5'))} = ${formatCurrency(res.overtimePay)}`,
        `Total Gross Pay = ${formatCurrency(res.grossPay)}`,
      ],
      checkpointAnswer: formatCurrency(res.overtimePay),
      finalAnswerFormatted: formatCurrency(res.grossPay),
      exactNumeric: res.grossPay.toFixed(2),
    },
  };
}

function makeReconciliationProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T1-M2', problemIndex);
  const statementBal = randStep(rng, 950, 2400, 25);
  const deposits = randStep(rng, 180, 480, 15);
  const checks = randStep(rng, 90, 360, 15);
  const res = reconcileBankStatement(statementBal, deposits, checks);
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;

  return {
    logEntryId: `T1-M2-P${problemIndex + 1}`,
    moduleId: 'T1-M2',
    problemIndex,
    stage,
    prompt: `Find the Adjusted Bank Balance after adding Deposits in Transit and subtracting Outstanding Checks.`,
    dataFacts: [
      { label: 'Statement Balance', value: formatCurrency(statementBal) },
      { label: 'Deposits in Transit (+)', value: formatCurrency(deposits) },
      { label: 'Outstanding Checks (−)', value: formatCurrency(checks) },
    ],
    workedExample: {
      title: 'Example Pair — Bank Reconciliation',
      scenario: 'Statement = $1,450.25, Deposits in Transit = $320.00, Outstanding Checks = $175.50.',
      steps: [
        { label: 'Step 1 (Add Deposits)', work: '$1,450.25 + $320.00 = $1,770.25' },
        { label: 'Step 2 (Subtract Checks)', work: '$1,770.25 − $175.50 = $1,594.75' },
      ],
      finalResult: '1594.75',
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'Step 1', work: `Add deposits in transit: ${formatCurrency(statementBal)} + ${formatCurrency(deposits)} = ${formatCurrency(D(statementBal).add(deposits))}` },
            { label: 'Step 2', work: `Now subtract outstanding checks (${formatCurrency(checks)}).` },
          ]
        : problemIndex === 1
          ? [{ label: 'Step 1', work: `Start with Statement Balance (${formatCurrency(statementBal)}) + Deposits (${formatCurrency(deposits)}).` }]
          : [],
    answerLabel: 'Adjusted Bank Balance ($)',
    answerPlaceholder: 'e.g., 1594.75',
    answerUnit: 'currency',
    checkpointField:
      stage === 2
        ? {
            id: 'subtotal',
            label: 'Intermediate Checkpoint: Statement + Deposits ($)',
            placeholder: 'e.g., 1770.25',
            unit: 'currency',
            evaluation: {
              exactValue: D(statementBal).add(deposits),
              unit: 'currency',
              fallbackHint: 'Add deposits in transit to the statement balance first.',
            },
          }
        : undefined,
    evaluation: {
      exactValue: res.adjustedBankBalance,
      unit: 'currency',
      traps: [
        {
          value: D(statementBal).sub(deposits).add(checks),
          hint: 'Signs are flipped! Deposits in transit ADD cash the bank hasn’t posted yet; outstanding checks SUBTRACT cash promised out.',
        },
        {
          value: D(statementBal).add(deposits).add(checks),
          hint: 'Outstanding checks are money leaving your account — subtract them instead of adding.',
        },
      ],
      fallbackHint: 'Use: Adjusted Balance = Statement Balance + Deposits in Transit − Outstanding Checks.',
    },
    masteryPointsReward: stage === 1 ? 15 : 25,
    teacherWorkedKey: {
      formulaUsed: 'Adjusted Bank = S + D_transit − C_out',
      steps: [
        `${formatCurrency(statementBal)} + ${formatCurrency(deposits)} = ${formatCurrency(D(statementBal).add(deposits))}`,
        `${formatCurrency(D(statementBal).add(deposits))} − ${formatCurrency(checks)} = ${formatCurrency(res.adjustedBankBalance)}`,
      ],
      checkpointAnswer: formatCurrency(D(statementBal).add(deposits)),
      finalAnswerFormatted: formatCurrency(res.adjustedBankBalance),
      exactNumeric: res.adjustedBankBalance.toFixed(2),
    },
  };
}

function makeBudgetInequalityProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T1-M3', problemIndex);
  const budget = randStep(rng, 220, 420, 20);
  const fixedCost = randStep(rng, 35, 85, 5);
  const unitCost = randStep(rng, 12, 24, 1.5);
  const res = calcMaxBudgetUnits(budget, fixedCost, unitCost);
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;

  return {
    logEntryId: `T1-M3-P${problemIndex + 1}`,
    moduleId: 'T1-M3',
    problemIndex,
    stage,
    prompt: `Your monthly dining/grocery budget is ${formatCurrency(budget)}. Fixed bulk staples cost ${formatCurrency(fixedCost)}, and each meal prep kit costs ${formatCurrency(unitCost)}. What is the MAXIMUM whole number of meal kits you can buy?`,
    dataFacts: [
      { label: 'Total Budget Cap', value: formatCurrency(budget) },
      { label: 'Fixed Staples Cost', value: formatCurrency(fixedCost) },
      { label: 'Cost per Meal Kit', value: formatCurrency(unitCost) },
    ],
    workedExample: {
      title: 'Example Pair — Linear Budget Inequality',
      scenario: 'Budget ≤ $250, Fixed = $40, Cost per kit = $18.50.',
      steps: [
        { label: 'Step 1 (Write Inequality)', work: '40 + 18.50x ≤ 250' },
        { label: 'Step 2 (Subtract Fixed)', work: '18.50x ≤ 210' },
        { label: 'Step 3 (Divide)', work: 'x ≤ 210 / 18.50 = 11.351...' },
        { label: 'Step 4 (Round Down)', work: 'Maximum whole kits = 11 (12 would exceed budget!)' },
      ],
      finalResult: '11',
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'Step 1', work: `${formatCurrency(fixedCost)} + ${formatCurrency(unitCost)}x ≤ ${formatCurrency(budget)}` },
            { label: 'Step 2', work: `${formatCurrency(unitCost)}x ≤ ${formatCurrency(D(budget).sub(fixedCost))}` },
          ]
        : problemIndex === 1
          ? [{ label: 'Step 1', work: `${formatCurrency(fixedCost)} + ${formatCurrency(unitCost)}x ≤ ${formatCurrency(budget)}` }]
          : [],
    answerLabel: 'Max Whole Meal Kits (integer)',
    answerPlaceholder: 'e.g., 11',
    answerUnit: 'units',
    checkpointField:
      stage === 2
        ? {
            id: 'remainingBudget',
            label: 'Intermediate Checkpoint: Budget Left After Fixed Cost ($)',
            placeholder: 'e.g., 210.00',
            unit: 'currency',
            evaluation: {
              exactValue: D(budget).sub(fixedCost),
              unit: 'currency',
              fallbackHint: 'Subtract the fixed staples cost from the total budget cap first.',
            },
          }
        : undefined,
    evaluation: {
      exactValue: D(res.maxWholeUnits),
      unit: 'units',
      exactTolerance: 0.01,
      traps: [
        {
          value: D(res.maxWholeUnits + 1),
          tolerance: 0.01,
          hint: 'Watch the inequality direction! Rounding UP exceeds your budget cap — always round down (floor) for whole units.',
        },
        {
          value: res.exactMax,
          tolerance: 0.05,
          hint: 'You entered the exact decimal. You cannot buy a fraction of a meal kit — round DOWN to the largest whole number.',
        },
      ],
      fallbackHint: 'Solve F + u·x ≤ B for x, then round DOWN to the greatest whole integer.',
    },
    masteryPointsReward: stage === 1 ? 15 : 25,
    teacherWorkedKey: {
      formulaUsed: 'F + u·x ≤ B  ⇒  x ≤ (B − F) / u',
      steps: [
        `Remaining budget: ${formatCurrency(budget)} − ${formatCurrency(fixedCost)} = ${formatCurrency(D(budget).sub(fixedCost))}`,
        `Divide by unit cost: ${D(budget).sub(fixedCost).toFixed(2)} / ${D(unitCost).toFixed(2)} = ${res.exactMax.toFixed(3)}`,
        `Floor to whole kits = ${res.maxWholeUnits}`,
      ],
      checkpointAnswer: formatCurrency(D(budget).sub(fixedCost)),
      finalAnswerFormatted: `${res.maxWholeUnits} kits`,
      exactNumeric: String(res.maxWholeUnits),
    },
  };
}

export const tier1: TierDefinition = {
  id: 1,
  name: 'Tier 1',
  roleTitle: 'Entry-Level Hourly Wage Earner',
  phaseLabel: 'Personal Finance Algebra',
  cengageChapters: 'Ch. 1 (1-1–1-5), Ch. 2 (2-1–2-2), Ch. 5 (5-1–5-2), Ch. 11 (11-1–11-2)',
  ngpfUnits: 'Unit 2 (Checking & Linear Eq.), Unit 4 (Budgeting & Inequalities)',
  mpToUnlock: 0,
  mpToComplete: 150,
  summary: 'Master piecewise overtime pay, bank statement reconciliation, and linear budget inequalities to stabilize your first paycheck.',
  modules: [
    {
      id: 'T1-M1',
      tierId: 1,
      code: 'T1-M1',
      title: 'Piecewise Overtime Gross Pay',
      cengageRef: 'Cengage 5-1, 5-2',
      ngpfRef: 'NGPF Unit 2',
      formulaDisplay: 'G(h) = w·h (h ≤ 40) | 40w + 1.5w(h − 40) (h > 40)',
      variablesLegend: 'w = hourly rate ($/hr), h = total weekly hours, G = gross pay ($)',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you evaluated single linear equations like y = mx (pay = rate × hours).',
        algebra2Leap: 'Real paychecks use PIECEWISE functions — one rate for hours 0–40, then a steeper rate (1.5×) once you pass 40 hours.',
        whyItMatters: 'This exact domain-split logic prepares you directly for progressive federal tax brackets in Tier 2!',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'Identify the domain split', instruction: 'Check whether total hours h > 40. Split into regular (40) and overtime (h − 40).' },
        { stepNumber: 2, title: 'Compute regular pay', instruction: 'Multiply 40 hours by the base hourly wage w.', formulaHint: '40 × w' },
        { stepNumber: 3, title: 'Compute overtime rate & pay', instruction: 'Multiply base wage by 1.5, then multiply by overtime hours.', formulaHint: '(h − 40) × (1.5w)' },
        { stepNumber: 4, title: 'Add both pieces', instruction: 'Sum regular pay and overtime pay for total weekly gross pay.' },
      ],
      generateProblem: makeOvertimeProblem,
    },
    {
      id: 'T1-M2',
      tierId: 1,
      code: 'T1-M2',
      title: 'Bank Statement Reconciliation',
      cengageRef: 'Cengage 2-1, 2-2',
      ngpfRef: 'NGPF Unit 2',
      formulaDisplay: 'Adjusted Bank = Statement + Deposits in Transit − Outstanding Checks',
      variablesLegend: 'Reconcile timing differences to catch unrecorded fees or errors.',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you verified equation balance: Left Side = Right Side.',
        algebra2Leap: 'Financial reconciliation models two parallel ledgers converging to one true balance by assigning signed cash-flow adjustments.',
        whyItMatters: 'Catching a single unrecorded bank fee or transposition error protects liquid cash immediately.',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'Start with Statement Balance', instruction: 'Copy the ending balance printed on the bank statement.' },
        { stepNumber: 2, title: 'Add Deposits in Transit', instruction: 'Deposits made after the cutoff will increase the bank balance.' },
        { stepNumber: 3, title: 'Subtract Outstanding Checks', instruction: 'Checks you wrote that haven’t cleared will reduce the bank balance.' },
        { stepNumber: 4, title: 'Verify against Checkbook', instruction: 'Compare your result to your register minus any bank fees.' },
      ],
      generateProblem: makeReconciliationProblem,
    },
    {
      id: 'T1-M3',
      tierId: 1,
      code: 'T1-M3',
      title: 'Linear Budget Inequalities',
      cengageRef: 'Cengage 11-1, 11-2',
      ngpfRef: 'NGPF Unit 4',
      formulaDisplay: 'F + u·x ≤ B',
      variablesLegend: 'F = fixed cost ($), u = variable cost per unit ($), x = units, B = budget cap ($)',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you solved two-step equations like 40 + 18x = 250.',
        algebra2Leap: 'Real budgets use inequalities (≤) and whole items only — rounding up pushes you over your spending limit!',
        whyItMatters: 'This constraint thinking scales straight into Debt-to-Income caps (Tier 3) and Linear Programming (Tier 6).',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'Write the inequality', instruction: 'Set Fixed Cost + (Unit Cost × x) ≤ Budget Cap.' },
        { stepNumber: 2, title: 'Isolate the variable term', instruction: 'Subtract Fixed Cost from both sides.' },
        { stepNumber: 3, title: 'Divide by unit cost', instruction: 'Solve for the continuous upper bound of x.' },
        { stepNumber: 4, title: 'Always Round Down', instruction: 'Round down to a whole number so you stay inside the budget cap.' },
      ],
      generateProblem: makeBudgetInequalityProblem,
    },
  ],
  liveEvents: [
    {
      id: 'T1-EV1',
      tierId: 1,
      moduleId: 'T1-M1',
      title: 'Biweekly Paycheck Normalization Shock',
      scenario: 'Your employer switches from weekly to biweekly paychecks. To plan rent accurately, normalize your biweekly net paycheck into an average MONTHLY amount (annualize × 26, then ÷ 12).',
      rewardCashCents: 35000,
      frictionCostCents: 4500,
      rewardMp: 25,
      consequencePositive: 'Budget locked accurately! You saved $350 into your starter emergency fund.',
      consequenceNegative: 'Assumed 2 paychecks/month instead of 26/12 — triggered a $45 overdraft cushion fee.',
      generateChallenge: (studentCode) => {
        const rng = createSeededRng(studentCode, 'T1-EV1', 0);
        const biweekly = randChoice(rng, [920, 980, 1050, 1140, 1220]);
        const exact = normalizeMonthlyPay(biweekly, 'biweekly');
        return {
          logEntryId: 'T1-EV1',
          moduleId: 'T1-M1',
          problemIndex: 3,
          stage: 2,
          prompt: `Normalize a ${formatCurrency(biweekly)} biweekly paycheck into average monthly income using 26 pay periods per year.`,
          dataFacts: [
            { label: 'Biweekly Paycheck', value: formatCurrency(biweekly) },
            { label: 'Pay Periods / Year', value: '26' },
            { label: 'Months / Year', value: '12' },
          ],
          workedExample: {
            title: 'Reference',
            scenario: '$1,200 biweekly → ($1,200 × 26) / 12 = $2,600.00/mo',
            steps: [],
            finalResult: '2600.00',
          },
          prefilledSteps: [],
          answerLabel: 'Average Monthly Income ($)',
          answerPlaceholder: 'e.g., 2600.00',
          answerUnit: 'currency',
          evaluation: {
            exactValue: exact,
            unit: 'currency',
            traps: [
              {
                value: D(biweekly).mul(2),
                hint: 'That is semimonthly (24/yr)! Biweekly has 26 paychecks per year, not 24. Multiply by 26 then divide by 12.',
              },
            ],
            fallbackHint: 'Compute (Biweekly Paycheck × 26) ÷ 12 without rounding early.',
          },
          masteryPointsReward: 25,
          teacherWorkedKey: {
            formulaUsed: 'Monthly = (Biweekly × 26) / 12',
            steps: [
              `Annual = ${formatCurrency(biweekly)} × 26 = ${formatCurrency(D(biweekly).mul(26))}`,
              `Monthly = ${formatCurrency(D(biweekly).mul(26))} / 12 = ${formatCurrency(exact)}`,
            ],
            finalAnswerFormatted: formatCurrency(exact),
            exactNumeric: exact.toFixed(2),
          },
        };
      },
    },
  ],
  artifact: {
    artifactNumber: 1,
    tierId: 1,
    triggerMp: 150,
    title: 'Artifact 1: Personal Cash-Flow & Budget Audit',
    format: 'Printed 1-page Personal Budget Poster + Circle/Bar Chart',
    presentationTask: '2-minute peer gallery walk defending one discretionary cut that restored positive cash flow.',
    proofChecklist: [
      'Hand-calculated piecewise gross pay (40 regular hrs + overtime at 1.5w)',
      'Bank reconciliation table matching Statement vs. Checkbook balance',
      'Central angles (360° × category share) verified for circle graph budget poster',
      'Linear budget inequality showing feasible discretionary cap',
    ],
    getExportRows: (studentCode) => {
      const p1 = makeOvertimeProblem(studentCode, 2);
      const p2 = makeReconciliationProblem(studentCode, 2);
      const p3 = makeBudgetInequalityProblem(studentCode, 2);
      return [
        { label: 'Seeded Overtime Case', value: `${p1.dataFacts[0].value}/hr × ${p1.dataFacts[1].value} (Verify Gross Pay)` },
        { label: 'Reconciliation Statement', value: `${p2.dataFacts[0].value} | +${p2.dataFacts[1].value} | −${p2.dataFacts[2].value}` },
        { label: 'Budget Inequality Case', value: `Cap ${p3.dataFacts[0].value}, Fixed ${p3.dataFacts[1].value}, Unit ${p3.dataFacts[2].value}` },
      ];
    },
  },
};
