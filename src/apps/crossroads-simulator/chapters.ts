import type { CrossroadsSkillId } from './engine';

export interface ChapterDefinition {
  id: number;
  act: 1 | 2 | 3 | 4;
  actTitle: string;
  age: number;
  title: string;
  subtitle: string;
  ngpfUnit: string;
  primarySkill: CrossroadsSkillId;
  secondarySkill?: CrossroadsSkillId;
  briefing: string;
  guidingQuestion: string;
  hints: [string, string];
  pointRuleKey?: string;
  debriefTakeaway: string;
}

export const CROSSROADS_CHAPTERS: readonly ChapterDefinition[] = [
  {
    id: 1,
    act: 1,
    actTitle: 'Act I: First Steps (Age 18–19)',
    age: 18,
    title: 'First Paycheck, First Choices',
    subtitle: 'Read your pay stub, route your take-home pay, and pause before an impulse buy.',
    ngpfUnit: 'Taxes & Consumer Skills',
    primarySkill: 'taxes-paychecks',
    secondarySkill: 'behavioral-consumer',
    briefing: 'You just earned your first full-time biweekly paycheck on a $32,000 annual salary. Before spending a dollar, check how much federal income tax and payroll taxes come out automatically—and decide how to handle a flashy limited-edition sneaker drop.',
    guidingQuestion: 'After taxes, how much truly lands in your checking account, and what happens if you pause 48 hours on an impulse purchase?',
    hints: [
      'Subtract the $16,100 standard deduction from $32,000 before looking at the 10% and 12% tax brackets.',
      'Social Security (6.2%) and Medicare (1.45%) apply to your full $32,000 gross pay—no standard deduction.',
    ],
    debriefTakeaway: 'Gross pay is what you earn; net pay is what you can actually budget. Always build savings into your plan first before reacting to countdown timers.',
  },
  {
    id: 2,
    act: 1,
    actTitle: 'Act I: First Steps (Age 18–19)',
    age: 18,
    title: 'The Crossroads Path',
    subtitle: 'Compare four post-high school paths across tuition, starting salary, and 10-year net value.',
    ngpfUnit: 'Paying for College',
    primarySkill: 'college-career-roi',
    briefing: 'Four doors are open after graduation: Community College to State University, a 4-Year Public University, a Paid Trade Apprenticeship, or jumping straight into the Workforce. None is automatically "best"—compare the real dollars over 10 years.',
    guidingQuestion: 'Which path gives you the strongest balance of earning power, debt control, and career flexibility for your goals?',
    hints: [
      'Look past year 1 earnings—calculate total income over 10 years minus total borrowed tuition and interest.',
      'Paid apprenticeships let you earn while training with almost zero loan balance.',
    ],
    debriefTakeaway: 'Total cost of attendance includes both loans and lost earning years. Compare 10-year outcomes, not just the first job sticker price.',
  },
  {
    id: 3,
    act: 1,
    actTitle: 'Act I: First Steps (Age 18–19)',
    age: 19,
    title: 'Keeping Cash Afloat',
    subtitle: 'Watch how transaction posting order triggers cascading $35 overdraft fees.',
    ngpfUnit: 'Banking',
    primarySkill: 'cashflow-banking',
    briefing: 'Your checking account holds $120. Four debit purchases hit today: $25 groceries, $18 streaming, $12 coffee, and $115 textbook. Toggle between chronological and high-to-low posting to see why one order costs three times as much in fees.',
    guidingQuestion: 'How does changing the posting order turn a single mistake into $105 in overdraft charges—and how do you prevent it?',
    hints: [
      'Under high-to-low posting, the $115 textbook hits first, leaving only $5 for the three smaller purchases.',
      'Opting out of debit overdraft coverage declines a card at the register for $0 instead of charging $35 per transaction.',
    ],
    pointRuleKey: 'crossroads_overdraft_avoided',
    debriefTakeaway: 'Banks that reorder debits high-to-low can stack multiple $35 fees in one day. Low-balance alerts and overdraft opt-out protect your checking balance.',
  },
  {
    id: 4,
    act: 2,
    actTitle: 'Act II: Independence & Traps (Age 20–22)',
    age: 20,
    title: 'The Fine Print of Aid & Loans',
    subtitle: 'Decode grants vs loans and compare Subsidized vs Unsubsidized capitalization.',
    ngpfUnit: 'Paying for College',
    primarySkill: 'college-career-roi',
    secondarySkill: 'borrowing-debt',
    briefing: 'Your financial aid letter mixes free money (grants & scholarships) with borrowed debt (Subsidized and Unsubsidized loans). Test what happens to a $5,500 loan at 6.52% APR across 54 months of school and grace before repayment begins.',
    guidingQuestion: 'Why does an Unsubsidized loan of the exact same size cost over $2,200 more over its lifetime?',
    hints: [
      'Grants and scholarships never need to be repaid; loans always include interest.',
      'Unsubsidized loans accumulate simple interest during school, which then capitalizes into a bigger starting balance when repayment begins.',
    ],
    debriefTakeaway: 'Always accept free grants first, then Subsidized loans before Unsubsidized. Paying interest while in school avoids capitalization altogether.',
  },
  {
    id: 5,
    act: 2,
    actTitle: 'Act II: Independence & Traps (Age 20–22)',
    age: 21,
    title: 'Plastic, Anchors & Dark Patterns',
    subtitle: 'Break the minimum-payment anchor on a 22.36% APR card and spot deceptive checkout tricks.',
    ngpfUnit: 'Types of Credit & Consumer Skills',
    primarySkill: 'borrowing-debt',
    secondarySkill: 'behavioral-consumer',
    briefing: 'A $2,400 balance sits on a credit card charging 22.36% APR. Compare paying only the minimum against a fixed $120/month or $30/month—then inspect an online checkout screen filled with dark patterns trying to trick you into spending more.',
    guidingQuestion: 'Why does paying just the minimum keep you in debt for over 31 years, and what happens if you pay less than the monthly interest?',
    hints: [
      'Calculate month 1 interest first: $2,400 × (0.2236 ÷ 12) is about $44.72 in interest alone.',
      'A $30/month payment doesn’t even cover the monthly interest, so the balance grows forever (negative amortization).',
    ],
    pointRuleKey: 'crossroads_credit_anchor_broken',
    debriefTakeaway: 'The minimum payment box is a psychological anchor. Paying even a fixed $120/month instead of the minimum saves over $11,500 in interest.',
  },
  {
    id: 6,
    act: 2,
    actTitle: 'Act II: Independence & Traps (Age 22)',
    age: 22,
    title: 'Wheels, Leases & Living Paycheck to Paycheck',
    subtitle: 'Compare 48-month vs 72-month auto financing and decide on renters insurance.',
    ngpfUnit: 'Types of Credit & Insurance',
    primarySkill: 'borrowing-debt',
    secondarySkill: 'insurance-risk',
    briefing: 'You need a reliable commuter car financed at $18,000 and 7.54% APR. The finance manager highlights the lower monthly payment on a 72-month loan. Meanwhile, your landlord requires you to decide whether to protect your belongings with a $15/month renters policy.',
    guidingQuestion: 'How much extra total interest do you pay to stretch an auto loan from 48 to 72 months?',
    hints: [
      'A lower monthly payment does not mean a cheaper loan—multiply the payment by the number of months.',
      'Renters insurance costs pennies a day compared to replacing a stolen laptop, bike, or furniture out of pocket.',
    ],
    debriefTakeaway: 'Focus on the total out-the-door price and total interest paid, not just "what monthly payment fits today."',
  },
  {
    id: 7,
    act: 3,
    actTitle: 'Act III: Career Launch & Shocks (Age 23–25)',
    age: 23,
    title: 'Career Launch & Total Compensation',
    subtitle: 'Evaluate two job offers, capture a 4% 401(k) match, and choose PPO vs HDHP+HSA.',
    ngpfUnit: 'Investing & Insurance',
    primarySkill: 'investing-compounding',
    secondarySkill: 'insurance-risk',
    briefing: 'Two companies want to hire you! Compare base salary against total compensation (including the 401(k) employer match and health coverage). Then lock in your health plan—this choice carries forward into Chapter 9 when a real medical bill arrives.',
    guidingQuestion: 'How much free money does a 4% employer match add, and which health plan best fits your risk tolerance and savings?',
    hints: [
      'Skipping an employer match is like turning down part of your paycheck—it is an instant 100% return on matched dollars.',
      'A PPO has a lower deductible ($1,000) and lower OOP max ($5,000); an HDHP pairs a higher deductible ($3,500) with HSA tax savings.',
    ],
    debriefTakeaway: 'Always evaluate total compensation—salary + retirement match + benefits value—not just base pay.',
  },
  {
    id: 8,
    act: 3,
    actTitle: 'Act III: Career Launch & Shocks (Age 24)',
    age: 24,
    title: 'The Tax Raise Myth & Form 1040',
    subtitle: 'Prove that moving into a higher tax bracket never shrinks your paycheck, and file Form 1040.',
    ngpfUnit: 'Taxes',
    primarySkill: 'taxes-paychecks',
    briefing: 'A coworker tells you to turn down a raise from $66,000 to $70,000 because "it pushes you into the 22% bracket and you’ll take home less." Use the 2026 tax bracket calculator to test that claim—then walk through a guided Form 1040 for a $55,000 salary with a $2,200 pre-tax 401(k).',
    guidingQuestion: 'How many dollars of that $4,000 raise are actually taxed at 22%, and how much extra net pay do you really keep?',
    hints: [
      'Only the dollars ABOVE the bracket cutoff ($50,400 taxable) are taxed at 22%—not your entire salary.',
      'Pre-tax 401(k) contributions reduce taxable income directly, cutting your federal tax bill right away.',
    ],
    pointRuleKey: 'crossroads_tax_myth_busted',
    debriefTakeaway: 'Marginal tax brackets only apply to the slice of income inside each bracket. A raise ALWAYS increases your take-home pay.',
  },
  {
    id: 9,
    act: 3,
    actTitle: 'Act III: Career Launch & Shocks (Age 25)',
    age: 25,
    title: 'When Life Hits: The Risk Gauntlet',
    subtitle: 'Read an Explanation of Benefits (EOB) using your Chapter 7 plan and catch a duplicate charge.',
    ngpfUnit: 'Insurance',
    primarySkill: 'insurance-risk',
    briefing: 'An unexpected ER visit ($12,000 billed) and follow-up surgery ($45,000 billed) arrive on your Explanation of Benefits (EOB). Walk through the exact 4-step deductible → coinsurance → out-of-pocket max math using the plan you chose in Chapter 7—and inspect the itemized bill for an error.',
    guidingQuestion: 'Once you hit your out-of-pocket maximum, how much of the remaining in-network medical bill does your insurer pay?',
    hints: [
      'Pay your deductible first, then multiply only the remaining amount by your 20% coinsurance rate.',
      'Always compare your itemized bill line by line—duplicate procedure codes are one of the most common billing errors.',
    ],
    pointRuleKey: 'crossroads_eob_error_caught',
    debriefTakeaway: 'Your out-of-pocket maximum is your financial safety net against catastrophic bills. Never pay a medical bill before checking the itemized EOB.',
  },
  {
    id: 10,
    act: 4,
    actTitle: 'Act IV: Wealth & Protection (Age 26–30→67)',
    age: 27,
    title: 'Market Storms, Fees & Compounding',
    subtitle: 'Compare a 0.03% index ETF to a 1.00% active fund over 40 years and weather a -30% crash.',
    ngpfUnit: 'Investing',
    primarySkill: 'investing-compounding',
    secondarySkill: 'behavioral-consumer',
    briefing: 'Two funds earn the same 8.0% gross market return for 40 years on $366.67/month ($183.33 you + $183.34 match). One charges a 0.03% expense ratio; the other charges 1.00%. See the massive gap in dollars—then choose how to react when a headline announces a -30% market drop.',
    guidingQuestion: 'How can a difference of less than 1% per year cost over $300,000 over a 40-year career?',
    hints: [
      'Fees compound against you every year—reducing both your contributions and future earnings on those lost dollars.',
      'Selling in panic during a downturn locks in losses and misses the recovery days.',
    ],
    pointRuleKey: 'crossroads_match_and_calm',
    debriefTakeaway: 'Low-cost diversified index funds plus staying invested during downturns turn time into your strongest wealth-building advantage.',
  },
  {
    id: 11,
    act: 4,
    actTitle: 'Act IV: Wealth & Protection (Age 26–30→67)',
    age: 28,
    title: 'Credit Power & Debt War Room',
    subtitle: 'Spot and dispute credit report errors, then compare Debt Avalanche vs Snowball.',
    ngpfUnit: 'Managing Credit',
    primarySkill: 'credit-health',
    secondarySkill: 'borrowing-debt',
    briefing: 'Before applying for a future mortgage, you pull your free credit report and spot suspicious entries. Flag the inaccurate items to boost your score—then choose whether to target your highest-APR debt first (Avalanche) or smallest balance first (Snowball).',
    guidingQuestion: 'Which inaccuracies drag down your credit score the most, and when does Debt Avalanche beat Snowball mathematically?',
    hints: [
      'Look closely at unfamiliar collections accounts and paid balances that still report as open debt.',
      'Targeting the highest APR first always minimizes total interest paid mathematically.',
    ],
    debriefTakeaway: 'Check your credit report regularly to catch costly errors early. Avalanche saves the most interest; Snowball delivers faster psychological wins.',
  },
  {
    id: 12,
    act: 4,
    actTitle: 'Act IV: Wealth & Protection (Age 26–30→67)',
    age: 30,
    title: 'Fraud Defense & Resilience Capstone',
    subtitle: 'Screen four suspicious messages, freeze your credit, audit retirement, and earn your capstone score.',
    ngpfUnit: 'Consumer Skills & Investing',
    primarySkill: 'behavioral-consumer',
    secondarySkill: 'investing-compounding',
    briefing: 'Your final test puts every skill together. Review four incoming messages (phishing, payment-app impersonation, fake job check, and one legitimate alert), decide whether to place a free credit freeze, run your 40-year retirement audit, and lock in your Financial Resilience Capstone.',
    guidingQuestion: 'What three habits keep your identity, savings, and long-term investments protected for life?',
    hints: [
      'Urgent threats, demands for gift cards or instant transfers, and checks asking you to send money back are classic scam signs.',
      'A free credit freeze blocks identity thieves from opening new loans in your name without hurting your credit score.',
    ],
    pointRuleKey: 'crossroads_scam_shield',
    debriefTakeaway: 'You completed Crossroads! Automate savings, keep fees and high-APR debt low, verify before clicking or paying, and review your plan yearly.',
  },
];

export function getChapterById(id: number): ChapterDefinition {
  return CROSSROADS_CHAPTERS.find((c) => c.id === id) ?? CROSSROADS_CHAPTERS[0];
}
