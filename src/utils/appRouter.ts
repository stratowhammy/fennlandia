import type { AppId } from '../api/client';
import type { AppTab } from '../components/TopBar';

export type StudentView = 'hub' | 'store' | 'market' | 'banking' | 'exchange' | 'worldmap' | 'police' | AppId;
export type StaffTab = 'classes' | 'analytics' | 'paperwork' | 'store' | 'auctions' | 'banking' | 'worldmap' | 'police' | 'answerKeys' | 'admin';
export type BankingTab = 'accounts' | 'verify' | 'banker';
export type ExchangeTab = 'markets' | 'portfolio' | 'vault';

export interface AppRoute {
  view: StudentView;
  faTab?: AppTab;
  staffTab?: StaffTab;
  bankingTab?: BankingTab;
  exchangeTab?: ExchangeTab;
}

const VALID_APP_IDS: ReadonlySet<string> = new Set<AppId>([
  'financial-algebra',
  'algebra2-practice',
  'game-24',
  'set-game',
  'crossroads-simulator',
  'calculus1-course',
]);

const VALID_FA_TABS: ReadonlySet<string> = new Set<AppTab>([
  'practice',
  'live',
  'lab',
  'playbook',
  'checkpoints',
]);

const VALID_STAFF_TABS: ReadonlySet<string> = new Set<StaffTab>([
  'classes',
  'analytics',
  'paperwork',
  'store',
  'auctions',
  'banking',
  'worldmap',
  'police',
  'answerKeys',
  'admin',
]);

const VALID_BANKING_TABS: ReadonlySet<string> = new Set<BankingTab>([
  'accounts',
  'verify',
  'banker',
]);

const VALID_EXCHANGE_TABS: ReadonlySet<string> = new Set<ExchangeTab>([
  'markets',
  'portfolio',
  'vault',
]);

export function routeToHash(route: AppRoute, role?: 'student' | 'teacher' | 'admin' | 'mayor'): string {
  const isStaff = role === 'teacher' || role === 'admin';
  if (role === 'mayor') {
    return route.view === 'worldmap' ? '#/mayor/worldmap' : '#/mayor/police';
  }
  if (isStaff) {
    if (route.view === 'banking') {
      return `#/banking/${route.bankingTab ?? 'banker'}`;
    }
    return `#/staff/${route.staffTab ?? 'classes'}`;
  }

  switch (route.view) {
    case 'hub':
      return '#/hub';
    case 'store':
      return '#/store';
    case 'market':
      return '#/market';
    case 'banking':
      return `#/banking/${route.bankingTab ?? 'accounts'}`;
    case 'exchange':
      return `#/exchange/${route.exchangeTab ?? 'markets'}`;
    case 'worldmap':
      return '#/worldmap';
    case 'police':
      return '#/police';
    case 'financial-algebra':
      return `#/app/financial-algebra/${route.faTab ?? 'practice'}`;
    default:
      return `#/app/${route.view}`;
  }
}

export function parseHashToRoute(hash: string, role?: 'student' | 'teacher' | 'admin' | 'mayor'): AppRoute {
  const isStaff = role === 'teacher' || role === 'admin';
  const cleaned = hash.replace(/^#\/?/, '').trim();
  const parts = cleaned ? cleaned.split('/').filter(Boolean) : [];

  if (role === 'mayor') {
    return parts[1] === 'worldmap' ? { view: 'worldmap' } : { view: 'police' };
  }

  if (parts[0] === 'banking') {
    const tab = parts[1];
    const bankingTab: BankingTab = VALID_BANKING_TABS.has(tab)
      ? (tab as BankingTab)
      : isStaff
        ? 'banker'
        : 'accounts';
    return { view: 'banking', bankingTab };
  }

  if (isStaff) {
    const tab = parts[0] === 'staff' ? parts[1] : undefined;
    const staffTab: StaffTab = tab && VALID_STAFF_TABS.has(tab) ? (tab as StaffTab) : 'classes';
    return { view: 'hub', staffTab };
  }

  if (parts[0] === 'store') return { view: 'store' };
  if (parts[0] === 'market') return { view: 'market' };
  if (parts[0] === 'exchange') {
    const tab = parts[1];
    const exchangeTab: ExchangeTab = VALID_EXCHANGE_TABS.has(tab) ? (tab as ExchangeTab) : 'markets';
    return { view: 'exchange', exchangeTab };
  }
  if (parts[0] === 'worldmap') return { view: 'worldmap' };
  if (parts[0] === 'police') return { view: 'police' };
  if (parts[0] === 'app' && parts[1] && VALID_APP_IDS.has(parts[1])) {
    const appId = parts[1] as AppId;
    if (appId === 'financial-algebra') {
      const faTab: AppTab = parts[2] && VALID_FA_TABS.has(parts[2]) ? (parts[2] as AppTab) : 'practice';
      return { view: 'financial-algebra', faTab };
    }
    return { view: appId };
  }

  return { view: 'hub' };
}

export function routesEqual(a: AppRoute, b: AppRoute): boolean {
  return (
    a.view === b.view &&
    (a.faTab ?? undefined) === (b.faTab ?? undefined) &&
    (a.staffTab ?? undefined) === (b.staffTab ?? undefined) &&
    (a.bankingTab ?? undefined) === (b.bankingTab ?? undefined) &&
    (a.exchangeTab ?? undefined) === (b.exchangeTab ?? undefined)
  );
}
