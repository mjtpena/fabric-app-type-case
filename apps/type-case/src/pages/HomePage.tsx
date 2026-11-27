import { useCallback, useMemo, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Badge,
  Button,
  DataState,
  FilterSelect,
  Legend,
  LensBar,
  SearchInput,
  Sheet,
  StagePage,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  ViewAsSwitch,
  ViewToggle,
  useHotkeys,
} from '@x10/shared/ui';

import { TypeCaseStage, type TypeCaseLens } from '../components/TypeCaseStage';
import { ITEM_KINDS, KIND_LABEL } from '../domain/config';
import {
  computeConcentration,
  computeGrowth,
  getItemState,
  isDormant,
  isOrphan,
  isRetired,
} from '../domain/rules';
import { loadEstateSnapshot, retireEstateItem } from '../domain/store';
import type { EstateItem, EstateItemKind, Schema } from '../model';

const LENSES: { value: TypeCaseLens; label: string; key: string }[] = [
  { value: 'kind', label: 'Item kind', key: '1' },
  { value: 'activity', label: 'Activity', key: '2' },
  { value: 'workspace', label: 'Workspace', key: '3' },
  { value: 'capacity', label: 'Capacity', key: '4' },
  { value: 'growth', label: 'Growth', key: '5' },
];

export function HomePage() {
  const { store, me } = useApp<Schema>();
  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<TypeCaseLens>('kind');
  const [viewAs, setViewAs] = useState<'platform' | 'owner'>('platform');
  const [focusedKind, setFocusedKind] = useState<EstateItemKind | null>(null);
  const [focusedItem, setFocusedItem] = useState<EstateItem | null>(null);
  const [activeTodayId, setActiveTodayId] = useState<string | null>(null);
  const [highlightMode, setHighlightMode] = useState<'none' | 'dormant' | 'orphan' | 'workspace'>('none');
  const [highlightWorkspace, setHighlightWorkspace] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState<string>('all');
  const [kindFilter, setKindFilter] = useState<string>('all');
  const [retireBusy, setRetireBusy] = useState(false);

  const load = useCallback(() => loadEstateSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const now = useMemo(() => new Date(), []);

  useHotkeys({
    '1': () => setLens('kind'),
    '2': () => setLens('activity'),
    '3': () => setLens('workspace'),
    '4': () => setLens('capacity'),
    '5': () => setLens('growth'),
    v: () => setViewAs((v) => (v === 'platform' ? 'owner' : 'platform')),
  });

  const data = state.data;
  const activePersonSubs = useMemo(
    () => new Set((data?.people ?? []).map((p) => p.sub)),
    [data?.people],
  );

  const metrics = useMemo(() => {
    const items = data?.items ?? [];
    const months = data?.months ?? [];
    const active = items.filter((i) => !isRetired(i));
    const dormant = items.filter((i) => isDormant(i, now));
    const retired = items.filter((i) => isRetired(i));
    const orphans = items.filter((i) => isOrphan(i, activePersonSubs));
    const concentration = computeConcentration(items);
    const growth = computeGrowth(items, now);
    const peakMonth = [...months].sort((a, b) => b.avgUtilPct - a.avgUtilPct)[0] ?? null;

    const wsCounts = new Map<string, number>();
    const cutoff = new Date(now.getTime() - 180 * 86_400_000).toISOString().slice(0, 10);
    for (const item of active) {
      if (item.createdOn >= cutoff) {
        wsCounts.set(item.workspace, (wsCounts.get(item.workspace) ?? 0) + 1);
      }
    }
    const fastestWs = [...wsCounts.entries()].sort((a, b) => b[1] - a[1])[0] ?? null;

    return { active, dormant, retired, orphans, concentration, growth, peakMonth, fastestWs };
  }, [data, now, activePersonSubs]);

  const todayItems = useMemo(() => {
    const list: { id: string; title: string; detail: string; severity: 'ok' | 'warn' | 'bad' | 'info' }[] = [];
    if (metrics.fastestWs) {
      list.push({
        id: 'fastest-ws',
        title: `Fastest workspace: ${metrics.fastestWs[0]}`,
        detail: `${metrics.fastestWs[1]} new active items in the last 6 months`,
        severity: 'info',
      });
    }
    list.push({
      id: 'dormant-ready',
      title: `${metrics.dormant.length} dormant blocks ready to retire`,
      detail: 'Active > 90 days with 0 users',
      severity: metrics.dormant.length > 0 ? 'warn' : 'ok',
    });
    list.push({
      id: 'orphan-assets',
      title: `${metrics.orphans.length} orphaned assets need an owner`,
      detail: 'No owner or inactive staff account',
      severity: metrics.orphans.length > 0 ? 'bad' : 'ok',
    });
    if (metrics.peakMonth) {
      list.push({
        id: 'peak-cu',
        title: `Peak CU month: ${metrics.peakMonth.month.slice(0, 7)}`,
        detail: `${metrics.peakMonth.avgUtilPct}% avg · ${metrics.peakMonth.throttledMinutes}m throttled`,
        severity: metrics.peakMonth.throttledMinutes > 0 ? 'warn' : 'info',
      });
    }
    return list;
  }, [metrics]);

  const handleTodaySelect = (id: string) => {
    if (activeTodayId === id) {
      setActiveTodayId(null);
      setHighlightMode('none');
      setHighlightWorkspace(null);
      return;
    }
    setActiveTodayId(id);
    if (id === 'dormant-ready') {
      setLens('activity');
      setHighlightMode('dormant');
      setHighlightWorkspace(null);
    } else if (id === 'orphan-assets') {
      setLens('activity');
      setHighlightMode('orphan');
      setHighlightWorkspace(null);
    } else if (id === 'fastest-ws' && metrics.fastestWs) {
      setLens('workspace');
      setHighlightMode('workspace');
      setHighlightWorkspace(metrics.fastestWs[0]);
    } else if (id === 'peak-cu') {
      setLens('capacity');
      setHighlightMode('none');
      setHighlightWorkspace(null);
    }
  };

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.items ?? []).filter((item) => {
      if (viewAs === 'owner' && item.ownerSub !== me.sub) return false;
      const st = getItemState(item, now);
      if (stateFilter === 'orphan') {
        if (!isOrphan(item, activePersonSubs)) return false;
      } else if (stateFilter !== 'all' && st !== stateFilter) {
        return false;
      }
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (q && !`${item.name} ${item.workspace} ${item.domain} ${item.ownerName ?? ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [data?.items, viewAs, me.sub, now, stateFilter, kindFilter, search, activePersonSubs]);

  const handleRetire = async (item: EstateItem) => {
    setRetireBusy(true);
    try {
      await retireEstateItem(store, me, item, now.toISOString().slice(0, 10));
      setFocusedItem(null);
      await state.reload();
    } finally {
      setRetireBusy(false);
    }
  };

  const legendItems = [
    { label: 'Active (ink sheen)', swatch: 'var(--accent-9)' },
    { label: 'Dormant (>90d, 0 users)', swatch: '#94a3b8' },
    { label: 'Retired (stamped blank)', swatch: '#9e8b76' },
    { label: 'Orphaned (brass notch)', swatch: '#d97706' },
  ];

  const resetFocus = () => {
    setFocusedKind(null);
    setFocusedItem(null);
    setActiveTodayId(null);
    setHighlightMode('none');
    setHighlightWorkspace(null);
  };

  return (
    <AppShell immersive>
      <DataState state={state}>
        {(snap) => (
          <>
            <StagePage
              label="Letterpress type case"
              view={view}
              title="Type Case"
              meta={`${metrics.active.length} active · ${metrics.dormant.length} dormant · ${metrics.retired.length} retired`}
              breadcrumb={[
                { label: 'Estate', onClick: resetFocus },
                ...(focusedKind ? [{ label: KIND_LABEL[focusedKind] }] : []),
              ]}
              topRight={
                <ViewToggle
                  value={view}
                  onChange={setView}
                  stageLabel="Case"
                  listLabel="Register"
                  glass={view === 'stage'}
                />
              }
              lenses={<LensBar lenses={LENSES} value={lens} onChange={setLens} />}
              legend={<Legend title="Lead-type key" items={legendItems} collapsible />}
              bottomRight={
                <ViewAsSwitch
                  options={[
                    { value: 'platform', label: 'Platform lead' },
                    { value: 'owner', label: 'Item owner' },
                  ]}
                  value={viewAs}
                  onChange={setViewAs}
                />
              }
              side={
                <TodayPanel
                  bare
                  items={todayItems}
                  activeId={activeTodayId}
                  onSelect={(item) => handleTodaySelect(item.id)}
                />
              }
              sideCount={todayItems.length}
              stage={
                <TypeCaseStage
                  items={snap.items}
                  months={snap.months}
                  activePersonSubs={activePersonSubs}
                  now={now}
                  lens={lens}
                  viewAs={viewAs}
                  currentUserSub={me.sub}
                  focusedKind={focusedKind}
                  focusedItemId={focusedItem?.id ?? null}
                  highlightMode={highlightMode}
                  highlightWorkspace={highlightWorkspace}
                  onSelectKind={setFocusedKind}
                  onSelectItem={setFocusedItem}
                />
              }
              list={
                <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6">
                  <StatStrip>
                    <Stat label="Total estate" value={String(snap.items.length)} />
                    <Stat label="Active" value={String(metrics.active.length)} />
                    <Stat label="Dormant (>90d)" value={String(metrics.dormant.length)} />
                    <Stat label="Retired" value={String(metrics.retired.length)} />
                    <Stat label="Orphaned" value={String(metrics.orphans.length)} />
                  </StatStrip>
                  <div className="flex flex-wrap items-center gap-3">
                    <SearchInput value={search} onChange={setSearch} placeholder="Search items, workspaces, owners…" />
                    <FilterSelect
                      label="State"
                      value={stateFilter}
                      onChange={setStateFilter}
                      options={[
                        { value: 'all', label: 'All states' },
                        { value: 'active', label: 'Active' },
                        { value: 'dormant', label: 'Dormant' },
                        { value: 'retired', label: 'Retired' },
                        { value: 'orphan', label: 'Orphaned' },
                      ]}
                    />
                    <FilterSelect
                      label="Kind"
                      value={kindFilter}
                      onChange={setKindFilter}
                      options={[
                        { value: 'all', label: 'All kinds' },
                        ...ITEM_KINDS.map((k) => ({ value: k.value, label: k.label })),
                      ]}
                    />
                  </div>
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Item</Th>
                          <Th>Kind</Th>
                          <Th>Workspace</Th>
                          <Th>Domain</Th>
                          <Th>State</Th>
                          <Th>Owner</Th>
                          <Th numeric>Users (90d)</Th>
                          <Th>Created</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {filteredList.map((item) => {
                          const st = getItemState(item, now);
                          const orphan = isOrphan(item, activePersonSubs);
                          return (
                            <Tr
                              key={item.id}
                              className="cursor-pointer"
                              onClick={() => setFocusedItem(item)}
                            >
                              <Td className="font-medium">{item.name}</Td>
                              <Td>{KIND_LABEL[item.kind]}</Td>
                              <Td>{item.workspace}</Td>
                              <Td>{item.domain}</Td>
                              <Td>
                                <div className="flex items-center gap-1.5">
                                  <Badge
                                    tone={st === 'active' ? 'ok' : st === 'dormant' ? 'warn' : 'neutral'}
                                  >
                                    {st}
                                  </Badge>
                                  {orphan && <Badge tone="bad">orphan</Badge>}
                                </div>
                              </Td>
                              <Td>{item.ownerName ?? 'Unassigned'}</Td>
                              <Td numeric>{item.usersLast90}</Td>
                              <Td className="font-mono text-xs">{item.createdOn.slice(0, 10)}</Td>
                            </Tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  </TableWrap>
                </div>
              }
            />

            <Sheet
              open={!!focusedItem}
              onClose={() => setFocusedItem(null)}
              title={focusedItem?.name ?? 'Item detail'}
            >
              {focusedItem && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={getItemState(focusedItem, now) === 'active' ? 'ok' : getItemState(focusedItem, now) === 'dormant' ? 'warn' : 'neutral'}>
                      {getItemState(focusedItem, now)}
                    </Badge>
                    {isOrphan(focusedItem, activePersonSubs) && <Badge tone="bad">Orphaned</Badge>}
                    <Badge tone="neutral">{KIND_LABEL[focusedItem.kind]}</Badge>
                  </div>
                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <dt className="text-muted text-xs">Workspace</dt>
                      <dd className="font-medium">{focusedItem.workspace}</dd>
                    </div>
                    <div>
                      <dt className="text-muted text-xs">Domain</dt>
                      <dd className="font-medium">{focusedItem.domain}</dd>
                    </div>
                    <div>
                      <dt className="text-muted text-xs">Owner</dt>
                      <dd className="font-medium">{focusedItem.ownerName ?? 'Unassigned'}</dd>
                    </div>
                    <div>
                      <dt className="text-muted text-xs">Users (last 90d)</dt>
                      <dd className="font-mono font-medium">{focusedItem.usersLast90}</dd>
                    </div>
                    <div>
                      <dt className="text-muted text-xs">Created</dt>
                      <dd className="font-mono">{focusedItem.createdOn.slice(0, 10)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted text-xs">Retired</dt>
                      <dd className="font-mono">{focusedItem.retiredOn?.slice(0, 10) ?? '—'}</dd>
                    </div>
                  </dl>
                  {!isRetired(focusedItem) && (me.isAdmin || focusedItem.ownerSub === me.sub) && (
                    <div className="pt-2">
                      <Button
                        variant="secondary"
                        disabled={retireBusy}
                        onClick={() => handleRetire(focusedItem)}
                      >
                        {retireBusy ? 'Deaccessioning…' : 'Deaccession (retire today)'}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </Sheet>
          </>
        )}
      </DataState>
    </AppShell>
  );
}
