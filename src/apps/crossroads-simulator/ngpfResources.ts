export interface NgpfResource {
  id: string;
  title: string;
  url: string;
  category: 'Arcade Game' | 'Interactive' | 'Calculator';
  ngpfUnit: string;
  chapters: number[];
  summary: string;
  sensitiveTopicNotice?: boolean;
  alternativeSuggestion?: string;
}

export const GUEST_MODE_REMINDER =
  'Play as a guest — never type your real name or email on outside websites.';

/**
 * Verified NGPF companion resources aligned to the Crossroads 12-chapter semester sequence.
 * Every link opens in a new tab with rel="noopener noreferrer".
 */
export const NGPF_RESOURCES: readonly NgpfResource[] = [
  {
    id: 'ngpf-payback',
    title: 'PAYBACK',
    url: 'https://www.timeforpayback.com/',
    category: 'Arcade Game',
    ngpfUnit: 'Paying for College',
    chapters: [2, 4],
    summary: 'Make smart college, work, and loan choices across four years to graduate with manageable debt.',
  },
  {
    id: 'ngpf-spent',
    title: 'SPENT',
    url: 'https://playspent.org/',
    category: 'Arcade Game',
    ngpfUnit: 'Budgeting & Consumer Skills',
    chapters: [1, 3, 6],
    summary: 'Try surviving 30 days on tight wages while unexpected bills test your emergency plan.',
    sensitiveTopicNotice: true,
    alternativeSuggestion: 'Money Magic',
  },
  {
    id: 'ngpf-money-magic',
    title: 'Money Magic',
    url: 'https://www.ngpf.org/arcade/',
    category: 'Arcade Game',
    ngpfUnit: 'Budgeting',
    chapters: [1, 3, 6],
    summary: 'Help Enzo balance his budget, handle surprises, and reach his Las Vegas show goal.',
  },
  {
    id: 'ngpf-uber-game',
    title: 'The Uber Game',
    url: 'https://ig.ft.com/uber-game/',
    category: 'Arcade Game',
    ngpfUnit: 'Career & Budgeting',
    chapters: [1, 2, 6],
    summary: 'Experience gig-economy income swings, gas costs, and weekly bill deadlines.',
  },
  {
    id: 'ngpf-credit-clash',
    title: 'Credit Clash',
    url: 'https://www.ngpf.org/arcade/',
    category: 'Arcade Game',
    ngpfUnit: 'Managing Credit',
    chapters: [5, 11],
    summary: 'Build a stronger credit score than your opponent by managing utilization, inquiries, and on-time payments.',
  },
  {
    id: 'ngpf-shady-sam',
    title: 'Shady Sam',
    url: 'https://www.ngpf.org/arcade/',
    category: 'Arcade Game',
    ngpfUnit: 'Types of Credit',
    chapters: [5, 6],
    summary: 'See how lenders maximize interest and fees—so you know how to spot costly loan terms as a borrower.',
  },
  {
    id: 'ngpf-stax',
    title: 'STAX',
    url: 'https://www.buildyourstax.com/',
    category: 'Arcade Game',
    ngpfUnit: 'Investing',
    chapters: [10, 12],
    summary: 'Invest 20 years of market history in 20 minutes and compare index funds against active trading.',
  },
  {
    id: 'ngpf-betimeful-tax',
    title: 'NGPF Interactive Tax & Paycheck Hub',
    url: 'https://www.ngpf.org/interactive-library/',
    category: 'Interactive',
    ngpfUnit: 'Taxes & Banking',
    chapters: [1, 3, 7, 8],
    summary: 'Explore pay stub deductions, bank account fees, and Form 1040 line-by-line practice.',
  },
  {
    id: 'ngpf-insurance-lab',
    title: 'Bummer! Insurance Game',
    url: 'https://www.ngpf.org/arcade/',
    category: 'Arcade Game',
    ngpfUnit: 'Insurance',
    chapters: [6, 7, 9],
    summary: 'Test how deductibles, coinsurance, and out-of-pocket limits protect you when surprises hit.',
  },
  {
    id: 'ngpf-cat-insanity',
    title: 'Cat Insanity',
    url: 'https://www.ngpf.org/arcade/',
    category: 'Arcade Game',
    ngpfUnit: 'Managing Credit',
    chapters: [5, 11],
    summary: 'Keep track of credit card balances and due dates before interest piles up.',
  },
  {
    id: 'ngpf-fake-fraud',
    title: 'NGPF Scam & Identity Theft Hub',
    url: 'https://www.ngpf.org/curriculum/consumer-skills/',
    category: 'Interactive',
    ngpfUnit: 'Consumer Skills',
    chapters: [5, 12],
    summary: 'Practice spotting phishing texts, payment-app scams, and identity-theft warning signs.',
  },
  {
    id: 'ngpf-calc-library',
    title: 'NGPF Calculators Collection',
    url: 'https://www.ngpf.org/math-collections/',
    category: 'Calculator',
    ngpfUnit: 'All Units',
    chapters: [2, 4, 5, 6, 8, 10, 12],
    summary: 'Double-check loan payoffs, student loan capitalization, and 40-year compounding scenarios.',
  },
];

export function getResourcesForChapter(chapterId: number): NgpfResource[] {
  return NGPF_RESOURCES.filter((r) => r.chapters.includes(chapterId));
}
