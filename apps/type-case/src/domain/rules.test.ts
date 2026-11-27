import { describe, expect, it } from 'vitest';

import type { CapacityMonth, EstateItem } from '../model';
import {
  computeConcentration,
  computeGrowth,
  computeRecords,
  computeSeasonalForecast,
  isDormant,
  isOrphan,
  medianLifetimeDays,
  parseItemsCsv,
} from './rules';

function makeItem(overrides: Partial<EstateItem> = {}): EstateItem {
  return {
    id: 'item-1',
    name: 'Core Lakehouse',
    kind: 'lakehouse',
    workspace: 'Analytics Prod',
    domain: 'Finance',
    createdOn: '2026-01-15',
    retiredOn: null,
    sizeGb: 120,
    usersLast90: 12,
    ownerSub: 'u-1',
    ownerName: 'Alex Rivera',
    ...overrides,
  };
}

function makeMonths(count: number): CapacityMonth[] {
  return Array.from({ length: count }, (_, i) => {
    const m = String(i + 1).padStart(2, '0');
    return {
      id: `m-${i + 1}`,
      month: `2026-${m}-01`,
      capacity: 'F64-Prod',
      avgUtilPct: 45 + (i % 3) * 8 + i * 0.5,
      peakUtilPct: 75 + (i % 3) * 6,
      throttledMinutes: i === 10 ? 42 : 0,
      spendUsd: 8400,
    };
  });
}

describe('Type Case domain rules', () => {
  const now = new Date('2026-12-15T12:00:00Z');

  it('AC1: dormant counts only items older than 90 days with no users; 60-day-old item is not dormant', () => {
    const sixtyDaysOld = makeItem({ createdOn: '2026-10-16', usersLast90: 0 });
    const ninetyDaysOld = makeItem({ createdOn: '2026-09-16', usersLast90: 0 });
    const ninetyOneDaysOld = makeItem({ createdOn: '2026-09-14', usersLast90: 0 });
    const activeOld = makeItem({ createdOn: '2026-01-10', usersLast90: 3 });
    const retiredOld = makeItem({ createdOn: '2026-01-10', retiredOn: '2026-08-01', usersLast90: 0 });

    expect(isDormant(sixtyDaysOld, now)).toBe(false);
    expect(isDormant(ninetyDaysOld, now)).toBe(false);
    expect(isDormant(ninetyOneDaysOld, now)).toBe(true);
    expect(isDormant(activeOld, now)).toBe(false);
    expect(isDormant(retiredOld, now)).toBe(false);
  });

  it('AC2: orphan includes active items with no owner or an inactive owner', () => {
    const activeSubs = new Set(['u-1', 'u-2']);
    const owned = makeItem({ ownerSub: 'u-1' });
    const noOwner = makeItem({ ownerSub: null, ownerName: null });
    const inactiveOwner = makeItem({ ownerSub: 'u-departed', ownerName: 'Former Staff' });
    const retiredOrphan = makeItem({ ownerSub: null, retiredOn: '2026-09-01' });

    expect(isOrphan(owned, activeSubs)).toBe(false);
    expect(isOrphan(noOwner, activeSubs)).toBe(true);
    expect(isOrphan(inactiveOwner, activeSubs)).toBe(true);
    expect(isOrphan(retiredOrphan, activeSubs)).toBe(false);
  });

  it('Rule 2: computes median lifetime over retired items', () => {
    const items = [
      makeItem({ id: '1', createdOn: '2026-01-01', retiredOn: '2026-01-31' }), // 30d
      makeItem({ id: '2', createdOn: '2026-01-01', retiredOn: '2026-03-02' }), // 60d
      makeItem({ id: '3', createdOn: '2026-01-01', retiredOn: '2026-05-01' }), // 120d
      makeItem({ id: '4', createdOn: '2026-01-01', retiredOn: null }),
    ];
    expect(medianLifetimeDays(items)).toBe(60);
    expect(medianLifetimeDays([])).toBeNull();
  });

  it('AC3: seasonal forecast is refused with fewer than 12 months of readings', () => {
    const eleven = computeSeasonalForecast(makeMonths(11));
    expect(eleven.ready).toBe(false);
    expect(eleven.message).toMatch(/full year/i);
    expect(eleven.forecasts).toHaveLength(0);

    const twelve = computeSeasonalForecast(makeMonths(12));
    expect(twelve.ready).toBe(true);
    expect(twelve.message).toBeNull();
    expect(twelve.indices).toHaveLength(12);
    expect(twelve.forecasts).toHaveLength(3);
  });

  it('AC4: top-3 concentration warning appears above 50% and disappears at 50%', () => {
    // 100 active items: top 3 own 50 (20+15+15) => 50% => no warning
    const itemsAt50: EstateItem[] = [];
    for (let i = 0; i < 20; i++) itemsAt50.push(makeItem({ id: `a-${i}`, ownerSub: 'o1', ownerName: 'O1' }));
    for (let i = 0; i < 15; i++) itemsAt50.push(makeItem({ id: `b-${i}`, ownerSub: 'o2', ownerName: 'O2' }));
    for (let i = 0; i < 15; i++) itemsAt50.push(makeItem({ id: `c-${i}`, ownerSub: 'o3', ownerName: 'O3' }));
    for (let i = 0; i < 50; i++) itemsAt50.push(makeItem({ id: `d-${i}`, ownerSub: `o-${i + 4}`, ownerName: `O${i + 4}` }));

    const res50 = computeConcentration(itemsAt50);
    expect(res50.top3Share).toBeCloseTo(0.5, 4);
    expect(res50.warning).toBe(false);

    // Move 1 item to o1 => 51% => warning
    const itemsAt51 = itemsAt50.map((it, idx) => (idx === 99 ? { ...it, ownerSub: 'o1', ownerName: 'O1' } : it));
    const res51 = computeConcentration(itemsAt51);
    expect(res51.top3Share).toBeCloseTo(0.51, 4);
    expect(res51.warning).toBe(true);
  });

  it('Rule 1 & 4: computes net growth, survival rate, and records', () => {
    const items: EstateItem[] = [
      makeItem({ id: '1', createdOn: '2026-02-01', usersLast90: 5, domain: 'Finance' }),
      makeItem({ id: '2', createdOn: '2026-03-01', usersLast90: 0, domain: 'Finance' }),
      makeItem({ id: '3', createdOn: '2026-03-10', retiredOn: '2026-08-01', usersLast90: 0, domain: 'Finance' }),
      makeItem({ id: '4', createdOn: '2026-04-01', usersLast90: 8, domain: 'Finance' }),
      makeItem({ id: '5', createdOn: '2026-04-15', usersLast90: 4, domain: 'Finance' }),
      makeItem({ id: '6', createdOn: '2026-05-01', usersLast90: 6, domain: 'Finance' }),
      makeItem({ id: '7', createdOn: '2026-09-01', usersLast90: 9, domain: 'Finance' }),
      makeItem({ id: '8', createdOn: '2026-09-12', usersLast90: 7, domain: 'Finance' }),
    ];
    const growth = computeGrowth(items, now);
    expect(growth.months).toHaveLength(12);
    expect(growth.firstHalfCreated).toBe(6);
    expect(growth.firstHalfSurviving).toBe(4);
    expect(growth.survivalRate).toBeCloseTo(4 / 6, 4);

    const records = computeRecords(items, makeMonths(12), now);
    expect(records.longestUnthrottledRun).toBe(10);
    expect(records.firstOfEachKind[0]?.kind).toBe('lakehouse');
    expect(records.fastestGrowingDomain?.domain).toBe('Finance');
  });

  it('parses workspace-items CSV and reports row errors', () => {
    const csv = [
      'name,kind,workspace,domain,createdOn',
      'Sales Lakehouse,lakehouse,Sales Prod,Commercial,2026-05-01',
      'Bad Kind Item,unknown_kind,Sales Prod,Commercial,2026-05-01',
      'Missing Cols,report,Sales Prod',
    ].join('\n');
    const res = parseItemsCsv(csv);
    expect(res.rows).toHaveLength(1);
    expect(res.errors).toHaveLength(2);
  });
});
