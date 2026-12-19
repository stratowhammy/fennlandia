import { D, formatCurrency } from '../math/decimalConfig';
import { createSeededRng, randChoice, randStep } from '../math/prng';
import {
  buildQuadraticProfitModel,
  calcThreeStatementSnapshot,
  evaluateLinearProgrammingVertices,
} from '../math/tier6';
import type { GeneratedProblem, TierDefinition } from './types';

function makeVertexProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T6-M1', problemIndex);
  const m = problemIndex === 0 ? -25 : -randChoice(rng, [20, 25, 30]);
  const d = problemIndex === 0 ? 1200 : randChoice(rng, [1000, 1200, 1400, 1500]);
  const v = problemIndex === 0 ? 12 : randChoice(rng, [10, 12, 14, 16]);
  const F = problemIndex === 0 ? 4500 : randStep(rng, 3500, 5500, 500);
  const model = buildQuadraticProfitModel(m, d, F, v);
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;

  return {
    logEntryId: `T6-M1-P${problemIndex + 1}`,
    moduleId: 'T6-M1',
    problemIndex,
    stage,
    prompt: `Given demand q(p) = ${m}p + ${d}, variable cost v = ${formatCurrency(v)}/unit, and fixed cost F = ${formatCurrency(F)}, find the unit price p* that MAXIMIZES monthly NET PROFIT P(p) = R(p) − E(p).`,
    dataFacts:
      stage === 2
        ? [
            { label: 'Demand Function', value: `q(p) = ${m}p + ${d}` },
            { label: 'Variable Cost (v)', value: `${formatCurrency(v)}/unit` },
            { label: 'Fixed Cost (F)', value: formatCurrency(F) },
            { label: 'Target Formula', value: 'P(p) = R(p) − E(p)' },
          ]
        : [
            { label: 'Demand Function', value: `q(p) = ${m}p + ${d}` },
            { label: 'Variable Cost (v)', value: `${formatCurrency(v)}/unit` },
            { label: 'Fixed Cost (F)', value: formatCurrency(F) },
            { label: 'Profit Parabola P(p)', value: `${model.profitA}p² + ${model.profitB}p − ${model.expenseIntercept}` },
          ],
    workedExample: {
      title: 'Example Pair — Quadratic Profit Vertex (NOT Max Revenue!)',
      scenario: 'q(p) = −25p + 1200, F = $4,500, v = $12/unit.',
      steps: [
        { label: 'Step 1 (Revenue)', work: 'R(p) = p(−25p + 1200) = −25p² + 1200p' },
        { label: 'Step 2 (Expense)', work: 'E(p) = 12(−25p + 1200) + 4500 = −300p + 18,900' },
        { label: 'Step 3 (Profit)', work: 'P(p) = R(p) − E(p) = −25p² + 1500p − 18,900' },
        { label: 'Step 4 (Vertex)', work: 'p* = −b / (2a) = −1500 / (2·−25) = $30.00 (Max Profit = $3,600)' },
      ],
      finalResult: '30.00',
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'Step 1', work: `R(p) = ${m}p² + ${d}p` },
            { label: 'Step 2', work: `P(p) = ${model.profitA}p² + ${model.profitB}p − ${model.expenseIntercept}` },
          ]
        : problemIndex === 1
          ? [{ label: 'Step 1', work: `P(p) = ${model.profitA}p² + ${model.profitB}p − ${model.expenseIntercept}` }]
          : [],
    answerLabel: 'Profit-Maximizing Unit Price p* ($)',
    answerPlaceholder: 'e.g., 30.00',
    answerUnit: 'currency',
    checkpointField:
      stage === 2
        ? {
            id: 'coeffB',
            label: 'Intermediate Checkpoint: Coefficient b in P(p) = ap² + bp + c',
            placeholder: 'e.g., 1500',
            unit: 'units',
            evaluation: {
              exactValue: model.profitB,
              unit: 'units',
              exactTolerance: 0.5,
              fallbackHint: 'Remember P(p) = R(p) − E(p), so subtract the negative expense slope (−v·m) from d!',
            },
          }
        : undefined,
    evaluation: {
      exactValue: model.optimalPrice,
      unit: 'currency',
      traps: [
        {
          value: model.maxRevenuePrice,
          hint: 'Watch out! That price maximizes GROSS REVENUE R(p), NOT net profit P(p)! Subtract E(p) first, then compute −b/(2a) on P(p).',
        },
      ],
      fallbackHint: 'Compute p* = −b / (2a) using the coefficients of P(p) = R(p) − E(p).',
    },
    masteryPointsReward: stage === 1 ? 35 : 50,
    teacherWorkedKey: {
      formulaUsed: 'p* = −b / (2a) on P(p) = R(p) − E(p)',
      steps: [
        `P(p) = ${model.profitA}p² + ${model.profitB}p − ${model.expenseIntercept}`,
        `p* = −${model.profitB} / (2 × ${model.profitA}) = ${formatCurrency(model.optimalPrice)}`,
        `Max Profit = ${formatCurrency(model.maxProfit)} at ${model.optimalQuantity.toFixed(0)} units`,
      ],
      checkpointAnswer: model.profitB.toString(),
      finalAnswerFormatted: formatCurrency(model.optimalPrice),
      exactNumeric: model.optimalPrice.toFixed(2),
    },
  };
}

function makeBreakevenProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T6-M2', problemIndex);
  // Use clean integer-root cases derived from PDF pattern
  const cases = [
    { m: -25, d: 1200, F: 4500, v: 12 }, // roots 18, 42
    { m: -20, d: 1000, F: 4000, v: 10 }, // clean
    { m: -25, d: 1300, F: 4800, v: 14 },
  ];
  const c = problemIndex === 0 ? cases[0] : randChoice(rng, cases);
  const model = buildQuadraticProfitModel(c.m, c.d, c.F, c.v);
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;
  const lower = model.lowerBreakeven ?? D(0);

  return {
    logEntryId: `T6-M2-P${problemIndex + 1}`,
    moduleId: 'T6-M2',
    problemIndex,
    stage,
    prompt: `For P(p) = ${model.profitA}p² + ${model.profitB}p − ${model.expenseIntercept}, use the Quadratic Formula to solve for the LOWER breakeven price where P(p) = 0.`,
    dataFacts: [
      { label: 'a', value: model.profitA.toString() },
      { label: 'b', value: model.profitB.toString() },
      { label: 'c', value: model.profitC.toString() },
    ],
    workedExample: {
      title: 'Example Pair — Quadratic Breakeven Roots',
      scenario: 'P(p) = −25p² + 1500p − 18,900 = 0.',
      steps: [
        { label: 'Step 1 (Discriminant)', work: 'b² − 4ac = 1500² − 4(−25)(−18900) = 2,250,000 − 1,890,000 = 360,000' },
        { label: 'Step 2 (Square Root)', work: '√360,000 = 600' },
        { label: 'Step 3 (Both Roots)', work: 'p = (−1500 ± 600) / −50 → $18.00 and $42.00' },
      ],
      finalResult: '18.00',
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'Step 1', work: `Discriminant b² − 4ac = ${model.discriminant.toFixed(0)}` },
            { label: 'Step 2', work: `√(b² − 4ac) = ${model.discriminant.sqrt().toFixed(2)}` },
          ]
        : problemIndex === 1
          ? [{ label: 'Step 1', work: `Discriminant b² − 4ac = ${model.discriminant.toFixed(0)}` }]
          : [],
    answerLabel: 'Lower Breakeven Price ($)',
    answerPlaceholder: 'e.g., 18.00',
    answerUnit: 'currency',
    evaluation: {
      exactValue: lower,
      unit: 'currency',
      traps: [
        {
          value: model.upperBreakeven ?? D(0),
          hint: 'That is the UPPER breakeven price! Enter the LOWER breakeven price (the smaller root).',
        },
      ],
      fallbackHint: 'Apply p = (−b ± √(b² − 4ac)) / (2a) and select the smaller (lower) price root.',
    },
    masteryPointsReward: stage === 1 ? 35 : 50,
    teacherWorkedKey: {
      formulaUsed: 'p = (−b ± √(b² − 4ac)) / (2a)',
      steps: [
        `Discriminant = ${model.discriminant.toFixed(0)}`,
        `Lower root = ${formatCurrency(lower)}`,
        `Upper root = ${formatCurrency(model.upperBreakeven ?? D(0))}`,
      ],
      finalAnswerFormatted: formatCurrency(lower),
      exactNumeric: lower.toFixed(2),
    },
  };
}

function makeLpProblem(studentCode: string, problemIndex: number): GeneratedProblem {
  const rng = createSeededRng(studentCode, 'T6-M3', problemIndex);
  const px = randChoice(rng, [35, 40, 45, 50]);
  const py = randChoice(rng, [25, 30, 35]);
  const vertices = [
    { x: 0, y: 0, label: '(0, 0)' },
    { x: 0, y: 40, label: '(0, 40)' },
    { x: 20, y: 30, label: '(20, 30)' },
    { x: 35, y: 0, label: '(35, 0)' },
  ];
  const res = evaluateLinearProgrammingVertices(vertices, px, py);
  const stage: 1 | 2 = problemIndex < 2 ? 1 : 2;

  return {
    logEntryId: `T6-M3-P${problemIndex + 1}`,
    moduleId: 'T6-M3',
    problemIndex,
    stage,
    prompt: `A shop earns ${formatCurrency(px)} profit per Standard unit (x) and ${formatCurrency(py)} per Pro unit (y). Feasible-region vertices are (0,0), (0,40), (20,30), and (35,0). Find the MAXIMUM profit Z = ${px}x + ${py}y.`,
    dataFacts: [
      { label: 'Objective Function', value: `Z = ${px}x + ${py}y` },
      { label: 'Vertices', value: '(0,0), (0,40), (20,30), (35,0)' },
    ],
    workedExample: {
      title: 'Example Pair — Feasible-Region Vertex Evaluation',
      scenario: 'Z = 40x + 30y on vertices (0,0), (0,40), (20,30), (35,0).',
      steps: [
        { label: '(0,0)', work: 'Z = $0' },
        { label: '(0,40)', work: 'Z = 40(0) + 30(40) = $1,200' },
        { label: '(20,30)', work: 'Z = 40(20) + 30(30) = $1,700 ← MAX' },
        { label: '(35,0)', work: 'Z = 40(35) + 30(0) = $1,400' },
      ],
      finalResult: '1700.00',
    },
    prefilledSteps:
      problemIndex === 0
        ? [
            { label: 'At (0,40)', work: `Z = ${formatCurrency(py * 40)}` },
            { label: 'At (35,0)', work: `Z = ${formatCurrency(px * 35)}` },
          ]
        : [],
    answerLabel: 'Maximum Feasible Profit Z ($)',
    answerPlaceholder: 'e.g., 1700.00',
    answerUnit: 'currency',
    evaluation: {
      exactValue: res.optimalVertex.value,
      unit: 'currency',
      fallbackHint: 'Test ALL four corner vertices inside Z = px·x + py·y and pick the highest total.',
    },
    masteryPointsReward: stage === 1 ? 35 : 50,
    teacherWorkedKey: {
      formulaUsed: 'Z = cx·x + cy·y evaluated at all vertices',
      steps: res.evaluated.map((v) => `${v.label}: ${formatCurrency(v.value)}`),
      finalAnswerFormatted: `${formatCurrency(res.optimalVertex.value)} at ${res.optimalVertex.label}`,
      exactNumeric: res.optimalVertex.value.toFixed(2),
    },
  };
}

export const tier6: TierDefinition = {
  id: 6,
  name: 'Tier 6',
  roleTitle: 'Scaling Business Owner (Capstone)',
  phaseLabel: 'Business Finance Algebra',
  cengageChapters: 'Ch. 9 (9-5–9-9)',
  ngpfUnits: 'Unit 4 (Constraints & Optimization) + Business Finance Capstone',
  mpToUnlock: 1100,
  mpToComplete: 1400,
  summary: 'Synthesize demand regression, quadratic profit parabolas, breakeven roots, constrained linear programming, and 3-statement financial accounting.',
  modules: [
    {
      id: 'T6-M1',
      tierId: 6,
      code: 'T6-M1',
      title: 'Quadratic Profit Vertex Optimization',
      cengageRef: 'Cengage 9-5 to 9-7',
      ngpfRef: 'Capstone',
      formulaDisplay: 'P(p) = R(p) − E(p) = ap² + bp + c,  p* = −b/(2a)',
      variablesLegend: 'p = unit price, q(p) = demand, R(p) = p·q(p), E(p) = v·q(p) + F',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you found the axis of symmetry x = −b/(2a) of a parabola.',
        algebra2Leap: 'Connecting Demand to Revenue & Cost: plugging q(p) into both Revenue and Expense lets you maximize NET PROFIT — proving why max revenue ≠ max profit!',
        whyItMatters: 'Setting price at the max-revenue point ($24) instead of the profit vertex ($30) leaves real dollars on the table.',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'Build Revenue R(p)', instruction: 'Multiply price p by demand q(p).' },
        { stepNumber: 2, title: 'Build Expense E(p)', instruction: 'Substitute q(p) into v·q + F and simplify.' },
        { stepNumber: 3, title: 'Subtract R(p) − E(p)', instruction: 'Distribute the negative carefully to get ap² + bp + c.' },
        { stepNumber: 4, title: 'Find Vertex p* = −b/(2a)', instruction: 'Plug p* back into P(p) to find maximum net profit.' },
      ],
      generateProblem: makeVertexProblem,
    },
    {
      id: 'T6-M2',
      tierId: 6,
      code: 'T6-M2',
      title: 'Quadratic Breakeven Points',
      cengageRef: 'Cengage 9-6 to 9-8',
      ngpfRef: 'Capstone',
      formulaDisplay: 'p = (−b ± √(b² − 4ac)) / (2a)',
      variablesLegend: 'Roots of P(p) = 0 define the profitable pricing corridor [p_low, p_high].',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you used the Quadratic Formula to find x-intercepts.',
        algebra2Leap: 'In business modeling, the two roots enclose your entire survival zone — pricing below the lower root loses margin; above the upper root kills demand!',
        whyItMatters: 'Gives leadership the exact safe pricing interval before launching a product.',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'Record a, b, and c', instruction: 'Confirm P(p) is in standard form equal to 0.' },
        { stepNumber: 2, title: 'Compute discriminant', instruction: 'Evaluate b² − 4ac (check signs carefully!).' },
        { stepNumber: 3, title: 'Take square root & solve', instruction: 'Compute both + and − roots divided by 2a.' },
        { stepNumber: 4, title: 'Label lower & upper', instruction: 'Smaller root = lower breakeven; larger root = upper breakeven.' },
      ],
      generateProblem: makeBreakevenProblem,
    },
    {
      id: 'T6-M3',
      tierId: 6,
      code: 'T6-M3',
      title: 'Constrained Optimization (LP)',
      cengageRef: 'Cengage 9-9',
      ngpfRef: 'NGPF Unit 4',
      formulaDisplay: 'Max Z = cx·x + cy·y over feasible vertices',
      variablesLegend: 'Linear inequality constraints bound production capacity.',
      algebraBridge: {
        algebra1Anchor: 'In Algebra 1 you graphed single shaded inequalities.',
        algebra2Leap: 'Systems of inequalities overlap into a feasible polygon whose CORNER VERTICES guarantee the global maximum profit.',
        whyItMatters: 'Allocates scarce labor, materials, and floor space to the highest-margin product mix.',
      },
      proceduralSteps: [
        { stepNumber: 1, title: 'List corner vertices', instruction: 'Identify all vertices bounding the feasible region.' },
        { stepNumber: 2, title: 'Substitute into Z', instruction: 'Evaluate objective profit at every vertex.' },
        { stepNumber: 3, title: 'Select optimal mix', instruction: 'Pick the vertex with the highest profit value.' },
      ],
      generateProblem: makeLpProblem,
    },
  ],
  liveEvents: [
    {
      id: 'T6-EV1',
      tierId: 6,
      moduleId: 'T6-M1',
      title: '3-Statement Cash-Flow Reality Check',
      scenario: 'Your quarterly Income Statement shows healthy Net Income, but loan principal payments hit cash directly! Compute your Ending Cash Balance.',
      rewardCashCents: 200000,
      frictionCostCents: 25000,
      rewardMp: 50,
      consequencePositive: 'Boardroom applauded your cash-flow discipline! Treasury reserve boosted by $2,000.',
      consequenceNegative: 'Confused accounting profit with cash flow — triggered a $250 working-capital line draw fee.',
      generateChallenge: (studentCode) => {
        const rng = createSeededRng(studentCode, 'T6-EV1', 0);
        const rev = 50000;
        const cogs = 22000;
        const sga = 15000;
        const debtPrincipal = randChoice(rng, [6000, 8000, 9500]);
        const cashStart = 10000;
        const snap = calcThreeStatementSnapshot(rev, cogs, sga, debtPrincipal, cashStart, 40000, 25000);
        return {
          logEntryId: 'T6-EV1',
          moduleId: 'T6-M1',
          problemIndex: 3,
          stage: 2,
          prompt: `Beginning cash is $10,000. Revenue = $50,000, COGS (Cost of Goods Sold) = $22,000, SG&A (Operating Expenses) = $15,000, and loan principal repayment = ${formatCurrency(debtPrincipal)}. Find Ending Cash Balance.`,
          dataFacts: [
            { label: 'Beginning Cash', value: '$10,000.00' },
            { label: 'Net Income (Rev−COGS−SG&A)', value: formatCurrency(snap.netIncome) },
            { label: 'Debt Principal Paid', value: formatCurrency(debtPrincipal) },
          ],
          workedExample: { title: 'Reference', scenario: '$10,000 + $13,000 − $8,000 = $15,000', steps: [], finalResult: '15000.00' },
          prefilledSteps: [],
          answerLabel: 'Ending Cash Balance ($)',
          answerPlaceholder: 'e.g., 15000.00',
          answerUnit: 'currency',
          evaluation: {
            exactValue: snap.cashEnding,
            unit: 'currency',
            traps: [
              {
                value: D(cashStart).add(snap.netIncome),
                hint: 'You forgot to subtract principal debt repayment from cash flow! Loan principal reduces cash even though it is not an Income Statement expense.',
              },
            ],
            fallbackHint: 'Ending Cash = Beginning Cash + Net Income − Loan Principal Repayment.',
          },
          masteryPointsReward: 50,
          teacherWorkedKey: {
            formulaUsed: 'Cash_end = Cash_start + Net Income − Debt Principal',
            steps: [
              `Net Income = 50,000 − 22,000 − 15,000 = ${formatCurrency(snap.netIncome)}`,
              `Ending Cash = 10,000 + ${formatCurrency(snap.netIncome)} − ${formatCurrency(debtPrincipal)} = ${formatCurrency(snap.cashEnding)}`,
            ],
            finalAnswerFormatted: formatCurrency(snap.cashEnding),
            exactNumeric: snap.cashEnding.toFixed(2),
          },
        };
      },
    },
  ],
  artifact: {
    artifactNumber: 5,
    tierId: 6,
    triggerMp: 1400,
    title: 'Artifact 5: Executive Business Plan & Profit Defense',
    format: 'Physical Boardroom Slide Deck + Printed 3-Statement Packet',
    presentationTask: '5-minute formal boardroom defense answering one live "what-if" cost-shock question from the teacher.',
    proofChecklist: [
      'Step-by-step substitution deriving R(p), E(p), and P(p)',
      'Quadratic Formula breakeven corridor proof (both roots)',
      'Vertex maximization proof p* = −b/(2a) contrasting max revenue vs. max profit',
      'Linear programming feasible vertices & 3-Statement cash-flow reconciliation',
    ],
    getExportRows: (studentCode) => {
      const v = makeVertexProblem(studentCode, 2);
      const b = makeBreakevenProblem(studentCode, 2);
      return [
        { label: 'Profit Parabola P(p)', value: v.dataFacts[3].value },
        { label: 'Breakeven Coefficients', value: `a=${b.dataFacts[0].value}, b=${b.dataFacts[1].value}, c=${b.dataFacts[2].value}` },
      ];
    },
  },
};
