import { useCallback, useMemo, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  Button,
  Callout,
  Card,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  TextArea,
  Th,
  Tr,
} from '@x10/shared/ui';

import { ALMANAC_CATEGORIES } from '../domain/config';
import {
  computeConcentration,
  computeGrowth,
  computeRecords,
  computeSeasonalForecast,
  medianLifetimeDays,
} from '../domain/rules';
import { createAlmanacEntry, deleteAlmanacEntry, loadEstateSnapshot } from '../domain/store';
import type { AlmanacCategory, Schema } from '../model';

export function PressPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadEstateSnapshot(store), [store]);
  const state = useAsync(load, [load]);

  const now = useMemo(() => new Date(), []);
  const [category, setCategory] = useState<AlmanacCategory>('record');
  const [headline, setHeadline] = useState('');
  const [figure, setFigure] = useState('');
  const [body, setBody] = useState('');
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    setBusy(true);
    try {
      await createAlmanacEntry(store, me, {
        year: now.getUTCFullYear(),
        category,
        headline,
        figure,
        body,
      });
      setHeadline('');
      setFigure('');
      setBody('');
      await state.reload();
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Failed to publish entry.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-8 p-4 sm:p-6">
        <PageHeader title="Almanac Press" />
        <DataState state={state}>
          {(snap) => {
            const growth = computeGrowth(snap.items, now);
            const records = computeRecords(snap.items, snap.months, now);
            const concentration = computeConcentration(snap.items);
            const forecast = computeSeasonalForecast(snap.months);
            const medianDays = medianLifetimeDays(snap.items);

            return (
              <div className="space-y-8">
                <StatStrip>
                  <Stat label="H1 survival rate" value={`${Math.round(growth.survivalRate * 100)}%`} />
                  <Stat label="Median retired lifetime" value={medianDays !== null ? `${medianDays}d` : '—'} />
                  <Stat label="Longest unthrottled run" value={`${records.longestUnthrottledRun} mo`} />
                  <Stat label="Top-3 owner share" value={`${Math.round(concentration.top3Share * 100)}%`} />
                </StatStrip>

                {concentration.warning && (
                  <Callout tone="warn" data-testid="concentration-warning">
                    Bus-factor warning: top 3 owners hold {Math.round(concentration.top3Share * 100)}% of active
                    items (above the 50% threshold).
                  </Callout>
                )}

                <div className="grid gap-6 lg:grid-cols-2">
                  <Section title="Seasonal capacity forecast">
                    {!forecast.ready ? (
                      <Callout tone="warn">{forecast.message}</Callout>
                    ) : (
                      <TableWrap>
                        <Table>
                          <thead>
                            <Tr>
                              <Th>Month</Th>
                              <Th numeric>OLS trend</Th>
                              <Th numeric>Seasonal idx</Th>
                              <Th numeric>Forecast CU</Th>
                            </Tr>
                          </thead>
                          <tbody>
                            {forecast.forecasts.map((f) => (
                              <Tr key={f.month}>
                                <Td className="font-mono">{f.month}</Td>
                                <Td numeric>{f.trendPct}%</Td>
                                <Td numeric>{f.seasonalIndex.toFixed(2)}x</Td>
                                <Td numeric className="font-semibold">
                                  {f.forecastPct}%
                                </Td>
                              </Tr>
                            ))}
                          </tbody>
                        </Table>
                      </TableWrap>
                    )}
                  </Section>

                  <Section title="Curate almanac entry">
                    <Card>
                      <form className="space-y-4" onSubmit={handlePublish}>
                        <div className="grid grid-cols-2 gap-3">
                          <Field label="Category" htmlFor="pr-cat">
                            <Select id="pr-cat" value={category} onChange={(e) => setCategory(e.target.value as AlmanacCategory)}>
                              {ALMANAC_CATEGORIES.map((c) => (
                                <option key={c.value} value={c.value}>
                                  {c.label}
                                </option>
                              ))}
                            </Select>
                          </Field>
                          <Field label="Figure" htmlFor="pr-fig">
                            <Input id="pr-fig" value={figure} onChange={(e) => setFigure(e.target.value)} placeholder="e.g. 10 months" />
                          </Field>
                        </div>
                        <Field label="Headline" htmlFor="pr-head">
                          <Input id="pr-head" value={headline} onChange={(e) => setHeadline(e.target.value)} required />
                        </Field>
                        <Field label="Body" htmlFor="pr-body">
                          <TextArea id="pr-body" rows={3} value={body} onChange={(e) => setBody(e.target.value)} />
                        </Field>
                        <InlineError error={formErr} />
                        <Button type="submit" disabled={busy || !me.isAdmin}>
                          {me.isAdmin ? 'Publish to almanac' : 'Admin required to publish'}
                        </Button>
                      </form>
                    </Card>
                  </Section>
                </div>

                <Section title={`Curated entries (${snap.entries.length})`}>
                  <div className="space-y-3">
                    {snap.entries.map((entry) => (
                      <Card key={entry.id} className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Badge tone="neutral">{entry.category}</Badge>
                            <span className="font-medium">{entry.headline}</span>
                          </div>
                          {entry.body && <p className="text-muted text-sm">{entry.body}</p>}
                        </div>
                        <div className="flex items-center gap-3">
                          {entry.figure && <span className="font-mono text-sm font-semibold">{entry.figure}</span>}
                          {me.isAdmin && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={async () => {
                                await deleteAlmanacEntry(store, me, entry);
                                await state.reload();
                              }}
                            >
                              Remove
                            </Button>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                </Section>
              </div>
            );
          }}
        </DataState>
      </div>
    </AppShell>
  );
}
