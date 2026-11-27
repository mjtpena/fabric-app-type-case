import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import type { AlmanacCategory, EstateEventKind, EstateItemKind, Schema } from './model';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isoDaysAgo(now: Date, days: number): string {
  const d = new Date(now.getTime() - days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

const DOMAINS = ['Finance', 'Commercial', 'Supply Chain', 'Operations', 'Platform'] as const;
const WORKSPACES: Record<(typeof DOMAINS)[number], string[]> = {
  Finance: ['Finance Core', 'Treasury Close'],
  Commercial: ['Commercial BI', 'Customer Insights'],
  'Supply Chain': ['Supply Logistics', 'Inventory Telemetry'],
  Operations: ['Ops Command', 'Field Service'],
  Platform: ['Platform Shared', 'Governance Hub'],
};

const KINDS: EstateItemKind[] = [
  'lakehouse',
  'semantic_model',
  'pipeline',
  'notebook',
  'report',
  'warehouse',
  'eventstream',
  'dataflow',
  'sql_database',
  'app',
];

const OWNERS = [
  { sub: 'demo-admin', name: 'Alex Rivera' },
  { sub: 'demo-engineer', name: 'Sam Taylor' },
  { sub: 'demo-owner', name: 'Jordan Patel' },
  { sub: 'demo-analyst', name: 'Morgan Chen' },
  { sub: 'demo-steward', name: 'Casey Brooks' },
];

const NOUNS = [
  'Ledger', 'Forecast', 'Pulse', 'Manifest', 'Dispatch', 'Margin', 'Cohort', 'Rollup',
  'Snapshot', 'Audit', 'Bridge', 'Intake', 'Curation', 'Telemetry', 'Scorecard', 'Index',
];

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const rand = mulberry32(12032026);
  const now = ctx.now;

  const peopleRepo = store.repo('Person');
  const existingPeople = await peopleRepo.list();
  const existingSubs = new Set(existingPeople.map((p) => p.sub));
  for (const o of OWNERS) {
    if (!existingSubs.has(o.sub)) {
      await peopleRepo.create({
        sub: o.sub,
        email: `${o.sub}@example.com`,
        displayName: o.name,
        isAdmin: o.sub === 'demo-admin',
        createdAt: isoDaysAgo(now, 360),
      });
    }
  }

  const itemsRepo = store.repo('EstateItem');
  const total = 160;
  for (let i = 0; i < total; i++) {
    const domain = DOMAINS[i % DOMAINS.length]!;
    const wsList = WORKSPACES[domain];
    const workspace = wsList[i % wsList.length]!;
    const kind = KINDS[i % KINDS.length]!;
    const noun = NOUNS[Math.floor(rand() * NOUNS.length)]!;
    const name = `${domain} ${noun} ${String(i + 1).padStart(3, '0')}`;

    let createdDaysAgo = Math.floor(rand() * 340) + 10;
    let retiredOn: string | null = null;
    let usersLast90 = Math.floor(rand() * 48) + 2;
    const owner = OWNERS[i % OWNERS.length]!;
    let ownerSub: string | null = owner.sub;
    let ownerName: string | null = owner.name;

    if (i < 22) {
      createdDaysAgo = Math.floor(rand() * 220) + 120;
      const retiredDaysAgo = Math.floor(rand() * 80) + 5;
      retiredOn = isoDaysAgo(now, retiredDaysAgo);
      usersLast90 = 0;
    } else if (i < 39) {
      createdDaysAgo = Math.floor(rand() * 200) + 105;
      usersLast90 = 0;
    } else if (i < 48) {
      createdDaysAgo = Math.floor(rand() * 240) + 30;
      if (i < 43) {
        ownerSub = null;
        ownerName = null;
      } else {
        ownerSub = 'demo-former-staff';
        ownerName = 'Riley Vance (inactive)';
      }
    } else if (i === 48) {
      createdDaysAgo = 60;
      usersLast90 = 0;
    }

    const sizeGb =
      kind === 'lakehouse' || kind === 'warehouse' || kind === 'sql_database'
        ? Number((rand() * 420 + 18).toFixed(1))
        : Number((rand() * 14 + 0.4).toFixed(1));

    await itemsRepo.create({
      name,
      kind,
      workspace,
      domain,
      createdOn: isoDaysAgo(now, createdDaysAgo),
      retiredOn,
      sizeGb,
      usersLast90,
      ownerSub,
      ownerName,
    });
  }

  const monthsRepo = store.repo('CapacityMonth');
  const seasonalPattern = [52, 54, 68, 55, 58, 72, 57, 60, 75, 62, 84, 78];
  for (let i = 0; i < 12; i++) {
    const mDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (11 - i), 1));
    const avg = seasonalPattern[i]!;
    const peak = Math.min(99, avg + 14 + (i % 3) * 3);
    const throttled = i === 10 ? 38 : 0;
    const spend = Math.round(7800 + avg * 42);
    await monthsRepo.create({
      month: mDate.toISOString().slice(0, 10),
      capacity: 'F64-Prod-East',
      avgUtilPct: avg,
      peakUtilPct: peak,
      throttledMinutes: throttled,
      spendUsd: spend,
    });
  }

  const eventsRepo = store.repo('EstateEvent');
  const eventTemplates: { kind: EstateEventKind; title: string; detail: string; daysAgo: number }[] = [
    { kind: 'launch', title: 'Finance Core lakehouse cutover', detail: 'Consolidated three legacy marts into Direct Lake.', daysAgo: 342 },
    { kind: 'policy', title: 'Workspace naming standard adopted', detail: 'Enforced domain prefix and owner tag on new items.', daysAgo: 318 },
    { kind: 'milestone', title: 'Estate crossed 60 active items', detail: 'All five business domains live on F64-Prod-East.', daysAgo: 295 },
    { kind: 'migration', title: 'Commercial BI moved to Direct Lake', detail: 'Retired 4 import-mode semantic models.', daysAgo: 274 },
    { kind: 'retirement', title: 'Q1 legacy dataflow sweep', detail: 'Deaccessioned 6 unused staging dataflows.', daysAgo: 251 },
    { kind: 'launch', title: 'Supply Logistics eventstream live', detail: 'Real-time dock telemetry streaming at 1.2k msg/s.', daysAgo: 230 },
    { kind: 'milestone', title: 'Zero-throttling streak reached 6 months', detail: 'Autoscale guardrails kept Q2 close smooth.', daysAgo: 208 },
    { kind: 'policy', title: '90-day dormancy review cadence set', detail: 'Monthly audit of zero-user assets over 90 days.', daysAgo: 189 },
    { kind: 'migration', title: 'Ops Command notebooks upgraded to Spark 3.5', detail: 'Cut nightly batch runtime by 28%.', daysAgo: 171 },
    { kind: 'launch', title: 'Treasury Close semantic model certified', detail: 'Endorsed for executive board pack reporting.', daysAgo: 155 },
    { kind: 'retirement', title: 'Deprecated Q2 ad-hoc reports', detail: 'Replaced by unified Commercial Scorecard app.', daysAgo: 138 },
    { kind: 'milestone', title: 'Estate passed 100 active assets', detail: 'Platform Shared templates accelerated onboarding.', daysAgo: 121 },
    { kind: 'policy', title: 'Orphaned asset reassignment protocol', detail: 'Departed-staff items flagged in weekly almanac.', daysAgo: 104 },
    { kind: 'launch', title: 'Customer Insights SQL database provisioned', detail: 'Transactional write-back for account teams.', daysAgo: 88 },
    { kind: 'migration', title: 'Governance Hub pipelines refactored', detail: 'Parameterized metadata-driven ingestion.', daysAgo: 73 },
    { kind: 'retirement', title: 'Archived legacy inventory warehouse', detail: 'Historical tables compacted into Lakehouse.', daysAgo: 58 },
    { kind: 'outage', title: 'November close capacity throttling (38 min)', detail: 'Concurrent quarter-end refreshes spiked peak CU to 98%.', daysAgo: 41 },
    { kind: 'policy', title: 'Staggered refresh windows enforced', detail: 'Separated Finance and Commercial schedules by 20 min.', daysAgo: 32 },
    { kind: 'launch', title: 'Year-end Type Case almanac opened', detail: 'First full 12-month accession register compiled.', daysAgo: 14 },
    { kind: 'milestone', title: 'Annual deaccession review complete', detail: '22 retired items logged with median lifetime tracked.', daysAgo: 4 },
  ];

  for (let i = 0; i < eventTemplates.length; i++) {
    const ev = eventTemplates[i]!;
    const author = OWNERS[i % 3]!;
    await eventsRepo.create({
      on: isoDaysAgo(now, ev.daysAgo),
      kind: ev.kind,
      title: ev.title,
      detail: ev.detail,
      authorSub: author.sub,
      authorName: author.name,
    });
  }

  const entriesRepo = store.repo('AlmanacEntry');
  const year = now.getUTCFullYear();
  const almanacEntries: { category: AlmanacCategory; headline: string; body: string; figure: string }[] = [
    {
      category: 'record',
      headline: 'Ten consecutive unthrottled months before November close',
      body: 'F64-Prod-East ran cleanly from January through October before concurrent close jobs triggered 38 minutes of throttling.',
      figure: '10 months',
    },
    {
      category: 'first',
      headline: 'First Direct Lake semantic model certified for Treasury',
      body: 'Treasury Close became the inaugural endorsed semantic model in the estate register.',
      figure: 'Q2',
    },
    {
      category: 'ratio',
      headline: 'Strong first-half survival across core workspaces',
      body: 'Over two-thirds of items accessioned in the first six months remain active with verified 90-day readership.',
      figure: '70%+',
    },
    {
      category: 'ratio',
      headline: 'Seventeen dormant blocks ready for year-end deaccession',
      body: 'Items older than 90 days with zero users represent reclaimable storage and refresh capacity.',
      figure: '17 dormant',
    },
    {
      category: 'record',
      headline: 'Nine orphaned items require ownership transfer',
      body: 'Five items have no assigned owner and four still point to departed staff accounts.',
      figure: '9 orphans',
    },
    {
      category: 'forecast',
      headline: 'Quarter-end seasonality drives 1.2x utilisation peaks',
      body: 'OLS trend with 12-month seasonal indices projects elevated Q1 close load unless refresh windows stay staggered.',
      figure: '1.2x peak',
    },
  ];

  for (const entry of almanacEntries) {
    await entriesRepo.create({
      year,
      category: entry.category,
      headline: entry.headline,
      body: entry.body,
      figure: entry.figure,
      editorSub: 'demo-admin',
    });
  }
}
