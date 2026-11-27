import { useCallback, useMemo } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import { Badge, Button, Card, DataState, PageHeader, Section, Stat, StatStrip } from '@x10/shared/ui';

import {
  computeConcentration,
  computeGrowth,
  computeRecords,
  isDormant,
  isOrphan,
  isRetired,
} from '../domain/rules';
import { loadEstateSnapshot } from '../domain/store';
import type { Schema } from '../model';

export function AlmanacPrintPage() {
  const { store } = useApp<Schema>();
  const load = useCallback(() => loadEstateSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  const now = useMemo(() => new Date(), []);

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-8 p-4 sm:p-6">
        <PageHeader
          title={`Data Estate Almanac · ${now.getUTCFullYear()}`}
          actions={
            <Button variant="secondary" onClick={() => window.print()}>
              Print almanac
            </Button>
          }
        />
        <DataState state={state}>
          {(snap) => {
            const activeSubs = new Set(snap.people.map((p) => p.sub));
            const active = snap.items.filter((i) => !isRetired(i)).length;
            const dormant = snap.items.filter((i) => isDormant(i, now)).length;
            const retired = snap.items.filter((i) => isRetired(i)).length;
            const orphans = snap.items.filter((i) => isOrphan(i, activeSubs)).length;
            const growth = computeGrowth(snap.items, now);
            const records = computeRecords(snap.items, snap.months, now);
            const concentration = computeConcentration(snap.items);

            return (
              <div className="space-y-8">
                <StatStrip>
                  <Stat label="Active items" value={String(active)} />
                  <Stat label="Dormant" value={String(dormant)} />
                  <Stat label="Retired" value={String(retired)} />
                  <Stat label="Orphaned" value={String(orphans)} />
                  <Stat label="H1 survival" value={`${Math.round(growth.survivalRate * 100)}%`} />
                </StatStrip>

                <Section title="Curated Almanac Entries">
                  <div className="grid gap-4 md:grid-cols-2">
                    {snap.entries.map((entry) => (
                      <Card key={entry.id} className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <Badge tone="neutral">{entry.category}</Badge>
                          {entry.figure && <span className="font-mono text-sm font-semibold">{entry.figure}</span>}
                        </div>
                        <h3 className="font-semibold">{entry.headline}</h3>
                        {entry.body && <p className="text-muted text-sm">{entry.body}</p>}
                      </Card>
                    ))}
                  </div>
                </Section>

                <Section title="Year-end Records">
                  <Card className="space-y-2 text-sm">
                    <div>
                      <strong>Biggest net-growth month:</strong>{' '}
                      {records.biggestNetGrowthMonth
                        ? `${records.biggestNetGrowthMonth.month} (+${records.biggestNetGrowthMonth.net})`
                        : '—'}
                    </div>
                    <div>
                      <strong>Longest unthrottled run:</strong> {records.longestUnthrottledRun} months
                    </div>
                    <div>
                      <strong>Fastest-growing domain:</strong>{' '}
                      {records.fastestGrowingDomain
                        ? `${records.fastestGrowingDomain.domain} (+${records.fastestGrowingDomain.growthPct}%)`
                        : '—'}
                    </div>
                    <div>
                      <strong>Top-3 owner concentration:</strong>{' '}
                      {Math.round(concentration.top3Share * 100)}%{' '}
                      {concentration.warning ? '(above 50% bus-factor threshold)' : '(within threshold)'}
                    </div>
                  </Card>
                </Section>
              </div>
            );
          }}
        </DataState>
      </div>
    </AppShell>
  );
}
