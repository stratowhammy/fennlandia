import { describe, expect, it } from 'vitest';
import { parseHashToRoute, routesEqual, routeToHash } from '../../src/utils/appRouter';

describe('appRouter hash serialization & history helpers', () => {
  it('round-trips student hub, apps, Financial Algebra tabs, store, market, banking, and exchange tabs', () => {
    const cases = [
      { route: { view: 'hub' as const }, hash: '#/hub' },
      { route: { view: 'store' as const }, hash: '#/store' },
      { route: { view: 'market' as const }, hash: '#/market' },
      { route: { view: 'banking' as const, bankingTab: 'verify' as const }, hash: '#/banking/verify' },
      { route: { view: 'exchange' as const, exchangeTab: 'portfolio' as const }, hash: '#/exchange/portfolio' },
      { route: { view: 'exchange' as const, exchangeTab: 'vault' as const }, hash: '#/exchange/vault' },
      { route: { view: 'financial-algebra' as const, faTab: 'live' as const }, hash: '#/app/financial-algebra/live' },
      { route: { view: 'set-game' as const }, hash: '#/app/set-game' },
      { route: { view: 'calculus1-course' as const }, hash: '#/app/calculus1-course' },
    ];
    for (const c of cases) {
      expect(routeToHash(c.route, 'student')).toBe(c.hash);
      expect(routesEqual(parseHashToRoute(c.hash, 'student'), c.route)).toBe(true);
    }
  });

  it('round-trips staff tabs and sanitizes invalid paths for staff and students', () => {
    expect(routeToHash({ view: 'hub', staffTab: 'auctions' }, 'teacher')).toBe('#/staff/auctions');
    expect(parseHashToRoute('#/staff/banking', 'admin')).toEqual({ view: 'hub', staffTab: 'banking' });
    expect(parseHashToRoute('#/banking/banker', 'teacher')).toEqual({ view: 'banking', bankingTab: 'banker' });

    // Staff cannot land on student-only routes via hash
    expect(parseHashToRoute('#/exchange/markets', 'teacher')).toEqual({ view: 'hub', staffTab: 'classes' });

    // Unknown hash falls back safely
    expect(parseHashToRoute('#/nonexistent/route', 'student')).toEqual({ view: 'hub' });
    expect(parseHashToRoute('#/app/financial-algebra/badtab', 'student')).toEqual({
      view: 'financial-algebra',
      faTab: 'practice',
    });
  });

  it('compares routes accurately with routesEqual', () => {
    expect(routesEqual({ view: 'exchange', exchangeTab: 'markets' }, { view: 'exchange', exchangeTab: 'markets' })).toBe(true);
    expect(routesEqual({ view: 'exchange', exchangeTab: 'markets' }, { view: 'exchange', exchangeTab: 'vault' })).toBe(false);
    expect(routesEqual({ view: 'hub', staffTab: 'classes' }, { view: 'hub', staffTab: 'admin' })).toBe(false);
  });
});
