import { useCallback, useMemo, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  Button,
  Card,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  TextArea,
} from '@x10/shared/ui';

import { EVENT_KINDS } from '../domain/config';
import { createEstateEvent, loadEstateSnapshot } from '../domain/store';
import type { EstateEventKind, Schema } from '../model';

export function NotebookPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadEstateSnapshot(store), [store]);
  const state = useAsync(load, [load]);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [on, setOn] = useState(todayIso);
  const [kind, setKind] = useState<EstateEventKind>('milestone');
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    setBusy(true);
    try {
      await createEstateEvent(store, me, { on, kind, title, detail });
      setTitle('');
      setDetail('');
      await state.reload();
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Failed to log event.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-8 p-4 sm:p-6">
        <PageHeader title="Field Notebook" />
        <DataState state={state}>
          {(snap) => (
            <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
              <Section title="Log dated event">
                <Card>
                  <form className="space-y-4" onSubmit={handleAdd}>
                    <Field label="Date" htmlFor="nb-date">
                      <Input id="nb-date" type="date" value={on} onChange={(e) => setOn(e.target.value)} required />
                    </Field>
                    <Field label="Kind" htmlFor="nb-kind">
                      <Select id="nb-kind" value={kind} onChange={(e) => setKind(e.target.value as EstateEventKind)}>
                        {EVENT_KINDS.map((k) => (
                          <option key={k.value} value={k.value}>
                            {k.label}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Title" htmlFor="nb-title">
                      <Input
                        id="nb-title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Q4 capacity resize"
                        required
                      />
                    </Field>
                    <Field label="Detail" htmlFor="nb-detail">
                      <TextArea id="nb-detail" rows={3} value={detail} onChange={(e) => setDetail(e.target.value)} />
                    </Field>
                    <InlineError error={formErr} />
                    <Button type="submit" disabled={busy}>
                      {busy ? 'Saving…' : 'Record event'}
                    </Button>
                  </form>
                </Card>
              </Section>

              <Section title={`Chronicle (${snap.events.length} entries)`}>
                <div className="space-y-3">
                  {snap.events.map((ev) => (
                    <Card key={ev.id} className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge tone={ev.kind === 'outage' ? 'bad' : ev.kind === 'milestone' ? 'ok' : 'neutral'}>
                            {ev.kind}
                          </Badge>
                          <span className="font-medium">{ev.title}</span>
                        </div>
                        <span className="text-muted font-mono text-xs">{ev.on.slice(0, 10)}</span>
                      </div>
                      {ev.detail && <p className="text-muted text-sm">{ev.detail}</p>}
                      <div className="text-muted text-xs">Logged by {ev.authorName}</div>
                    </Card>
                  ))}
                </div>
              </Section>
            </div>
          )}
        </DataState>
      </div>
    </AppShell>
  );
}
