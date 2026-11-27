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
  Table,
  TableWrap,
  Td,
  TextArea,
  Th,
  Tr,
} from '@x10/shared/ui';

import { ITEM_KINDS, KIND_LABEL } from '../domain/config';
import { getItemState, isRetired, parseItemsCsv } from '../domain/rules';
import {
  createEstateItem,
  importEstateItemsCsv,
  loadEstateSnapshot,
  retireEstateItem,
} from '../domain/store';
import type { EstateItemKind, Schema } from '../model';

const SAMPLE_CSV = `name,kind,workspace,domain,createdOn
Treasury Forecast LH,lakehouse,Treasury Close,Finance,2026-11-01
Dock Telemetry Stream,eventstream,Supply Logistics,Supply Chain,2026-11-12`;

export function AccessionPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadEstateSnapshot(store), [store]);
  const state = useAsync(load, [load]);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const now = useMemo(() => new Date(), []);

  const [name, setName] = useState('');
  const [kind, setKind] = useState<EstateItemKind>('lakehouse');
  const [workspace, setWorkspace] = useState('Finance Core');
  const [domain, setDomain] = useState('Finance');
  const [createdOn, setCreatedOn] = useState(todayIso);
  const [usersLast90, setUsersLast90] = useState('4');
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [csv, setCsv] = useState('');
  const [csvResult, setCsvResult] = useState<{ created: number; errors: { line: number; message: string }[] } | null>(
    null,
  );

  const [retireDate, setRetireDate] = useState(todayIso);
  const [retireErr, setRetireErr] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    setBusy(true);
    try {
      await createEstateItem(store, me, {
        name,
        kind,
        workspace,
        domain,
        createdOn,
        usersLast90: Math.max(0, Number(usersLast90) || 0),
      });
      setName('');
      await state.reload();
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Failed to accession item.');
    } finally {
      setBusy(false);
    }
  };

  const csvPreview = useMemo(() => (csv.trim() ? parseItemsCsv(csv) : null), [csv]);

  const handleImport = async () => {
    if (!csv.trim()) return;
    setBusy(true);
    try {
      const res = await importEstateItemsCsv(store, me, csv);
      setCsvResult(res);
      if (res.created > 0) {
        setCsv('');
        await state.reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRetire = async (id: string) => {
    const item = state.data?.items.find((i) => i.id === id);
    if (!item) return;
    setRetireErr(null);
    setBusy(true);
    try {
      await retireEstateItem(store, me, item, retireDate);
      await state.reload();
    } catch (err) {
      setRetireErr(err instanceof Error ? err.message : 'Failed to retire item.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-8 p-4 sm:p-6">
        <PageHeader title="Accession & Deaccession" />
        <DataState state={state}>
          {(snap) => {
            const activeItems = snap.items.filter((i) => !isRetired(i)).slice(0, 20);
            return (
              <div className="space-y-8">
                <div className="grid gap-6 lg:grid-cols-2">
                  <Section title="Accession new item">
                    <Card>
                      <form className="space-y-4" onSubmit={handleAdd}>
                        <Field label="Item name" htmlFor="acc-name">
                          <Input
                            id="acc-name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Revenue Lakehouse"
                            required
                          />
                        </Field>
                        <div className="grid grid-cols-2 gap-3">
                          <Field label="Kind" htmlFor="acc-kind">
                            <Select id="acc-kind" value={kind} onChange={(e) => setKind(e.target.value as EstateItemKind)}>
                              {ITEM_KINDS.map((k) => (
                                <option key={k.value} value={k.value}>
                                  {k.label}
                                </option>
                              ))}
                            </Select>
                          </Field>
                          <Field label="Domain" htmlFor="acc-domain">
                            <Input id="acc-domain" value={domain} onChange={(e) => setDomain(e.target.value)} required />
                          </Field>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <Field label="Workspace" htmlFor="acc-ws">
                            <Input id="acc-ws" value={workspace} onChange={(e) => setWorkspace(e.target.value)} required />
                          </Field>
                          <Field label="Created on" htmlFor="acc-created">
                            <Input id="acc-created" type="date" value={createdOn} onChange={(e) => setCreatedOn(e.target.value)} required />
                          </Field>
                        </div>
                        <Field label="Users (last 90 days)" htmlFor="acc-users">
                          <Input
                            id="acc-users"
                            type="number"
                            min={0}
                            value={usersLast90}
                            onChange={(e) => setUsersLast90(e.target.value)}
                          />
                        </Field>
                        <InlineError error={formErr} />
                        <Button type="submit" disabled={busy}>
                          {busy ? 'Recording…' : 'Accession item'}
                        </Button>
                      </form>
                    </Card>
                  </Section>

                  <Section title="Import workspace-items CSV">
                    <Card className="space-y-4">
                      <Field label="CSV (name,kind,workspace,domain,createdOn)" htmlFor="acc-csv">
                        <TextArea
                          id="acc-csv"
                          rows={5}
                          value={csv}
                          onChange={(e) => setCsv(e.target.value)}
                          placeholder={SAMPLE_CSV}
                        />
                      </Field>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" type="button" onClick={() => setCsv(SAMPLE_CSV)}>
                          Use sample CSV
                        </Button>
                        <Button type="button" disabled={busy || !csv.trim()} onClick={handleImport}>
                          Import valid rows
                        </Button>
                      </div>
                      {csvPreview && (
                        <div className="space-y-2 text-xs">
                          <div className="text-muted">
                            Preview: {csvPreview.rows.length} valid, {csvPreview.errors.length} errors
                          </div>
                          {csvPreview.errors.map((err, idx) => (
                            <InlineError key={idx} error={`Line ${err.line}: ${err.message}`} />
                          ))}
                        </div>
                      )}
                      {csvResult && (
                        <Callout tone={csvResult.errors.length > 0 ? 'warn' : 'ok'}>
                          Imported {csvResult.created} item(s). {csvResult.errors.length} row(s) skipped.
                        </Callout>
                      )}
                    </Card>
                  </Section>
                </div>

                <Section title="Deaccession (retire active or dormant items)">
                  <div className="mb-3 flex flex-wrap items-end gap-3">
                    <Field label="Retirement date" htmlFor="deacc-date">
                      <Input id="deacc-date" type="date" value={retireDate} onChange={(e) => setRetireDate(e.target.value)} />
                    </Field>
                    <InlineError error={retireErr} />
                  </div>
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Item</Th>
                          <Th>Kind</Th>
                          <Th>Workspace</Th>
                          <Th>State</Th>
                          <Th>Created</Th>
                          <Th>Action</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {activeItems.map((item) => {
                          const st = getItemState(item, now);
                          const canRetire = me.isAdmin || item.ownerSub === me.sub;
                          return (
                            <Tr key={item.id}>
                              <Td className="font-medium">{item.name}</Td>
                              <Td>{KIND_LABEL[item.kind]}</Td>
                              <Td>{item.workspace}</Td>
                              <Td>
                                <Badge tone={st === 'dormant' ? 'warn' : 'ok'}>{st}</Badge>
                              </Td>
                              <Td className="font-mono text-xs">{item.createdOn.slice(0, 10)}</Td>
                              <Td>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  disabled={busy || !canRetire}
                                  onClick={() => handleRetire(item.id)}
                                >
                                  Deaccession
                                </Button>
                              </Td>
                            </Tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  </TableWrap>
                </Section>
              </div>
            );
          }}
        </DataState>
      </div>
    </AppShell>
  );
}
