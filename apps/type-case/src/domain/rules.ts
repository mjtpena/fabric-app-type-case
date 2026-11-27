import type { CapacityMonth, EstateItem, EstateItemKind } from '../model';
import {
  BUS_FACTOR_SHARE,
  DORMANT_DAYS,
  ITEM_KINDS,
  MIN_DOMAIN_GROWTH_BASE,
  MIN_FORECAST_MONTHS,
  TOP_OWNERS_COUNT,
} from './config';

const MS_PER_DAY = 86_400_000;

export function daysBetween(startIso: string, endIso: string): number {
  const a = new Date(startIso).getTime();
  const b = new Date(endIso).getTime();
  return Math.floor((b - a) / MS_PER_DAY);
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function isRetired(item: EstateItem): boolean {
  return item.retiredOn !== null && item.retiredOn !== '';
}

/** Rule 2: Active, older than DORMANT_DAYS (90) and usersLast90 === 0. */
export function isDormant(item: EstateItem, now: Date): boolean {
  if (isRetired(item)) return false;
  if (item.usersLast90 > 0) return false;
  const ageDays = daysBetween(item.createdOn, now.toISOString());
  return ageDays > DORMANT_DAYS;
}

/** Rule 2: Active with no ownerSub or an owner who is no longer an active Person. */
export function isOrphan(item: EstateItem, activePersonSubs: ReadonlySet<string>): boolean {
  if (isRetired(item)) return false;
  if (!item.ownerSub || item.ownerSub.trim() === '') return true;
  return !activePersonSubs.has(item.ownerSub);
}

export type ItemLifecycleState = 'active' | 'dormant' | 'retired';

export function getItemState(item: EstateItem, now: Date): ItemLifecycleState {
  if (isRetired(item)) return 'retired';
  if (isDormant(item, now)) return 'dormant';
  return 'active';
}

/** Rule 2: Median lifetime in days from createdOn to retiredOn over retired items. */
export function medianLifetimeDays(items: readonly EstateItem[]): number | null {
  const lifetimes = items
    .filter(isRetired)
    .map((item) => Math.max(0, daysBetween(item.createdOn, item.retiredOn!)))
    .sort((a, b) => a - b);
  if (lifetimes.length === 0) return null;
  const mid = Math.floor(lifetimes.length / 2);
  return lifetimes.length % 2 === 1
    ? lifetimes[mid]!
    : Math.round((lifetimes[mid - 1]! + lifetimes[mid]!) / 2);
}

export interface MonthlyGrowthPoint {
  month: string;
  created: number;
  retired: number;
  net: number;
  cumulativeActive: number;
  byKind: Partial<Record<EstateItemKind, number>>;
}

export interface GrowthSummary {
  months: MonthlyGrowthPoint[];
  survivalRate: number;
  firstHalfCreated: number;
  firstHalfSurviving: number;
}

/** Rule 1: Net growth per kind and month, cumulative active count, and first-half survival rate. */
export function computeGrowth(items: readonly EstateItem[], now: Date): GrowthSummary {
  const monthKeys: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    monthKeys.push(d.toISOString().slice(0, 7));
  }
  const firstMonth = monthKeys[0]!;
  const halfCutoff = monthKeys[6]!;

  // Count items created before the 12-month window and not retired before it
  let runningActive = items.filter(
    (item) =>
      monthKey(item.createdOn) < firstMonth &&
      (!isRetired(item) || monthKey(item.retiredOn!) >= firstMonth),
  ).length;

  const months: MonthlyGrowthPoint[] = monthKeys.map((mk) => {
    const createdItems = items.filter((item) => monthKey(item.createdOn) === mk);
    const retiredItems = items.filter((item) => isRetired(item) && monthKey(item.retiredOn!) === mk);
    const byKind: Partial<Record<EstateItemKind, number>> = {};
    for (const item of createdItems) {
      byKind[item.kind] = (byKind[item.kind] ?? 0) + 1;
    }
    for (const item of retiredItems) {
      byKind[item.kind] = (byKind[item.kind] ?? 0) - 1;
    }
    const net = createdItems.length - retiredItems.length;
    runningActive += net;
    return {
      month: mk,
      created: createdItems.length,
      retired: retiredItems.length,
      net,
      cumulativeActive: Math.max(0, runningActive),
      byKind,
    };
  });

  const firstHalf = items.filter((item) => {
    const mk = monthKey(item.createdOn);
    return mk >= firstMonth && mk < halfCutoff;
  });
  const firstHalfSurviving = firstHalf.filter((item) => !isRetired(item) && item.usersLast90 > 0);
  const survivalRate = firstHalf.length > 0 ? firstHalfSurviving.length / firstHalf.length : 0;

  return {
    months,
    survivalRate,
    firstHalfCreated: firstHalf.length,
    firstHalfSurviving: firstHalfSurviving.length,
  };
}

export interface SeasonalIndexPoint {
  month: string;
  monthNumber: number;
  avgUtilPct: number;
  seasonalIndex: number;
}

export interface ForecastPoint {
  month: string;
  trendPct: number;
  seasonalIndex: number;
  forecastPct: number;
}

export interface SeasonalForecastResult {
  ready: boolean;
  message: string | null;
  meanUtilPct: number;
  slopePerMonth: number;
  indices: SeasonalIndexPoint[];
  forecasts: ForecastPoint[];
}

/** Rule 3: Seasonal index & OLS forecast. Refuses with fewer than 12 months. */
export function computeSeasonalForecast(
  readings: readonly CapacityMonth[],
  horizonMonths = 3,
): SeasonalForecastResult {
  const sorted = [...readings].sort((a, b) => a.month.localeCompare(b.month));
  if (sorted.length < MIN_FORECAST_MONTHS) {
    return {
      ready: false,
      message: `Forecast needs a full year of capacity readings (${sorted.length}/${MIN_FORECAST_MONTHS} months recorded).`,
      meanUtilPct: 0,
      slopePerMonth: 0,
      indices: [],
      forecasts: [],
    };
  }

  const n = sorted.length;
  const meanUtilPct = sorted.reduce((acc, r) => acc + r.avgUtilPct, 0) / n;
  const xMean = (n - 1) / 2;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = i - xMean;
    num += dx * (sorted[i]!.avgUtilPct - meanUtilPct);
    den += dx * dx;
  }
  const slopePerMonth = den > 0 ? num / den : 0;
  const intercept = meanUtilPct - slopePerMonth * xMean;

  const indices: SeasonalIndexPoint[] = sorted.map((r) => {
    const mNum = Number(r.month.slice(5, 7));
    return {
      month: monthKey(r.month),
      monthNumber: mNum,
      avgUtilPct: r.avgUtilPct,
      seasonalIndex: meanUtilPct > 0 ? Number((r.avgUtilPct / meanUtilPct).toFixed(3)) : 1,
    };
  });

  // Map calendar month (1..12) to its seasonal index from the last 12 months
  const indexByCalMonth = new Map<number, number>();
  for (const pt of indices.slice(-12)) {
    indexByCalMonth.set(pt.monthNumber, pt.seasonalIndex);
  }

  const lastDate = new Date(sorted[n - 1]!.month);
  const forecasts: ForecastPoint[] = [];
  for (let h = 1; h <= horizonMonths; h++) {
    const target = new Date(Date.UTC(lastDate.getUTCFullYear(), lastDate.getUTCMonth() + h, 1));
    const calMonth = target.getUTCMonth() + 1;
    const trendPct = intercept + slopePerMonth * (n - 1 + h);
    const seasonalIndex = indexByCalMonth.get(calMonth) ?? 1;
    const forecastPct = Math.max(0, Math.min(100, Number((trendPct * seasonalIndex).toFixed(1))));
    forecasts.push({
      month: target.toISOString().slice(0, 7),
      trendPct: Number(trendPct.toFixed(1)),
      seasonalIndex,
      forecastPct,
    });
  }

  return {
    ready: true,
    message: null,
    meanUtilPct: Number(meanUtilPct.toFixed(1)),
    slopePerMonth: Number(slopePerMonth.toFixed(2)),
    indices,
    forecasts,
  };
}

export interface EstateRecords {
  biggestNetGrowthMonth: { month: string; net: number } | null;
  longestUnthrottledRun: number;
  firstOfEachKind: { kind: EstateItemKind; item: EstateItem }[];
  fastestGrowingDomain: { domain: string; baseCount: number; endCount: number; growthPct: number } | null;
}

/** Rule 4: Almanac records. */
export function computeRecords(
  items: readonly EstateItem[],
  months: readonly CapacityMonth[],
  now: Date,
): EstateRecords {
  const growth = computeGrowth(items, now);
  let biggestNetGrowthMonth: { month: string; net: number } | null = null;
  for (const m of growth.months) {
    if (!biggestNetGrowthMonth || m.net > biggestNetGrowthMonth.net) {
      biggestNetGrowthMonth = { month: m.month, net: m.net };
    }
  }

  const sortedMonths = [...months].sort((a, b) => a.month.localeCompare(b.month));
  let longestUnthrottledRun = 0;
  let currentRun = 0;
  for (const m of sortedMonths) {
    if (m.throttledMinutes === 0) {
      currentRun += 1;
      if (currentRun > longestUnthrottledRun) longestUnthrottledRun = currentRun;
    } else {
      currentRun = 0;
    }
  }

  const firstOfEachKind: { kind: EstateItemKind; item: EstateItem }[] = [];
  for (const k of ITEM_KINDS) {
    const matches = items
      .filter((item) => item.kind === k.value)
      .sort((a, b) => a.createdOn.localeCompare(b.createdOn));
    if (matches.length > 0) {
      firstOfEachKind.push({ kind: k.value, item: matches[0]! });
    }
  }

  // Fastest-growing domain by relative growth over the 12-month period (base >= 5 items at midpoint/start)
  const domains = [...new Set(items.map((i) => i.domain))];
  const halfCutoff = growth.months[6]?.month ?? monthKey(now.toISOString());
  let fastestGrowingDomain: EstateRecords['fastestGrowingDomain'] = null;
  for (const domain of domains) {
    const domainItems = items.filter((i) => i.domain === domain);
    const baseCount = domainItems.filter(
      (i) => monthKey(i.createdOn) < halfCutoff && (!isRetired(i) || monthKey(i.retiredOn!) >= halfCutoff),
    ).length;
    if (baseCount < MIN_DOMAIN_GROWTH_BASE) continue;
    const endCount = domainItems.filter((i) => !isRetired(i)).length;
    const growthPct = Math.round(((endCount - baseCount) / baseCount) * 100);
    if (!fastestGrowingDomain || growthPct > fastestGrowingDomain.growthPct) {
      fastestGrowingDomain = { domain, baseCount, endCount, growthPct };
    }
  }

  return {
    biggestNetGrowthMonth,
    longestUnthrottledRun,
    firstOfEachKind,
    fastestGrowingDomain,
  };
}

export interface ConcentrationResult {
  activeCount: number;
  topOwners: { ownerSub: string; ownerName: string; count: number; share: number }[];
  top3Share: number;
  warning: boolean;
}

/** Rule 5: Share of active items owned by top 3 owners; warning above BUS_FACTOR_SHARE (50%). */
export function computeConcentration(items: readonly EstateItem[]): ConcentrationResult {
  const active = items.filter((i) => !isRetired(i));
  if (active.length === 0) {
    return { activeCount: 0, topOwners: [], top3Share: 0, warning: false };
  }
  const byOwner = new Map<string, { ownerSub: string; ownerName: string; count: number }>();
  for (const item of active) {
    if (!item.ownerSub) continue;
    const prev = byOwner.get(item.ownerSub);
    if (prev) {
      prev.count += 1;
    } else {
      byOwner.set(item.ownerSub, {
        ownerSub: item.ownerSub,
        ownerName: item.ownerName ?? item.ownerSub,
        count: 1,
      });
    }
  }
  const sorted = [...byOwner.values()].sort((a, b) => b.count - a.count);
  const top = sorted.slice(0, TOP_OWNERS_COUNT).map((o) => ({
    ...o,
    share: o.count / active.length,
  }));
  const top3Count = top.reduce((acc, o) => acc + o.count, 0);
  const top3Share = top3Count / active.length;
  return {
    activeCount: active.length,
    topOwners: top,
    top3Share,
    warning: top3Share > BUS_FACTOR_SHARE,
  };
}

export interface CsvItemRow {
  name: string;
  kind: EstateItemKind;
  workspace: string;
  domain: string;
  createdOn: string;
}

export interface CsvParseResult {
  rows: CsvItemRow[];
  errors: { line: number; message: string }[];
}

const VALID_KINDS = new Set<string>(ITEM_KINDS.map((k) => k.value));

/** Parse workspace-items CSV: name,kind,workspace,domain,createdOn */
export function parseItemsCsv(csv: string): CsvParseResult {
  const lines = csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const rows: CsvItemRow[] = [];
  const errors: { line: number; message: string }[] = [];

  if (lines.length === 0) {
    return { rows, errors: [{ line: 1, message: 'CSV is empty.' }] };
  }

  const startIdx = lines[0]!.toLowerCase().startsWith('name,') ? 1 : 0;
  for (let i = startIdx; i < lines.length; i++) {
    const lineNum = i + 1;
    const parts = lines[i]!.split(',').map((s) => s.trim());
    if (parts.length < 5) {
      errors.push({ line: lineNum, message: 'Expected 5 columns: name,kind,workspace,domain,createdOn.' });
      continue;
    }
    const [name, kind, workspace, domain, createdOn] = parts as [string, string, string, string, string];
    if (name.length < 2 || name.length > 80) {
      errors.push({ line: lineNum, message: `Name "${name}" must be 2–80 characters.` });
      continue;
    }
    if (!VALID_KINDS.has(kind)) {
      errors.push({ line: lineNum, message: `Unknown item kind "${kind}".` });
      continue;
    }
    if (!workspace || workspace.length > 60) {
      errors.push({ line: lineNum, message: 'Workspace is required (max 60 chars).' });
      continue;
    }
    if (!domain || domain.length > 40) {
      errors.push({ line: lineNum, message: 'Domain is required (max 40 chars).' });
      continue;
    }
    if (!/^\d{4}-\d{2}-\d{2}/.test(createdOn) || Number.isNaN(Date.parse(createdOn))) {
      errors.push({ line: lineNum, message: `Invalid createdOn date "${createdOn}" (use YYYY-MM-DD).` });
      continue;
    }
    rows.push({
      name,
      kind: kind as EstateItemKind,
      workspace,
      domain,
      createdOn: createdOn.slice(0, 10),
    });
  }
  return { rows, errors };
}
