import { useMemo } from 'react';
import { useThemeColors } from '@x10/shared/ui';

import { ITEM_KINDS, KIND_SHORT } from '../domain/config';
import { getItemState, isOrphan } from '../domain/rules';
import type { CapacityMonth, EstateItem, EstateItemKind } from '../model';

export type TypeCaseLens = 'kind' | 'activity' | 'workspace' | 'capacity' | 'growth';

interface TypeCaseStageProps {
  items: readonly EstateItem[];
  months: readonly CapacityMonth[];
  activePersonSubs: ReadonlySet<string>;
  now: Date;
  lens: TypeCaseLens;
  viewAs: 'platform' | 'owner';
  currentUserSub: string;
  focusedKind: EstateItemKind | null;
  focusedItemId: string | null;
  highlightMode: 'none' | 'dormant' | 'orphan' | 'workspace';
  highlightWorkspace: string | null;
  onSelectKind: (kind: EstateItemKind | null) => void;
  onSelectItem: (item: EstateItem) => void;
}

interface CompartmentLayout {
  kind: EstateItemKind;
  label: string;
  short: string;
  x: number;
  y: number;
  w: number;
  h: number;
  items: EstateItem[];
}

export function TypeCaseStage({
  items,
  months,
  activePersonSubs,
  now,
  lens,
  viewAs,
  currentUserSub,
  focusedKind,
  focusedItemId,
  highlightMode,
  highlightWorkspace,
  onSelectKind,
  onSelectItem,
}: TypeCaseStageProps) {
  const theme = useThemeColors();
  const isDark = theme.dark;

  const visibleItems = useMemo(() => {
    if (viewAs === 'owner') {
      return items.filter((i) => i.ownerSub === currentUserSub);
    }
    return items;
  }, [items, viewAs, currentUserSub]);

  // California job case compartment geometry (1000 x 600 viewBox)
  const compartments = useMemo<CompartmentLayout[]>(() => {
    const byKind = new Map<EstateItemKind, EstateItem[]>();
    for (const k of ITEM_KINDS) byKind.set(k.value, []);
    for (const item of visibleItems) {
      byKind.get(item.kind)?.push(item);
    }

    // 2 rows x 5 columns proportional to volume in each row
    const topKinds = ITEM_KINDS.slice(0, 5);
    const botKinds = ITEM_KINDS.slice(5, 10);
    const innerX = 56;
    const innerY = 56;
    const innerW = 888;
    const topH = 228;
    const botH = 210;
    const gap = 12;

    const layoutRow = (kinds: typeof topKinds, y: number, h: number): CompartmentLayout[] => {
      const weights = kinds.map((k) => Math.max(6, (byKind.get(k.value)?.length ?? 0) + 4));
      const totalW = weights.reduce((a, b) => a + b, 0);
      const availW = innerW - gap * (kinds.length - 1);
      let cursor = innerX;
      return kinds.map((k, idx) => {
        const w = idx === kinds.length - 1 ? innerX + innerW - cursor : Math.round((weights[idx]! / totalW) * availW);
        const comp: CompartmentLayout = {
          kind: k.value,
          label: k.label,
          short: k.short,
          x: cursor,
          y,
          w,
          h,
          items: byKind.get(k.value) ?? [],
        };
        cursor += w + gap;
        return comp;
      });
    };

    return [
      ...layoutRow(topKinds, innerY, topH),
      ...layoutRow(botKinds, innerY + topH + gap, botH),
    ];
  }, [visibleItems]);

  const woodOuter = isDark ? '#3a2b20' : '#b88b5c';
  const woodInner = isDark ? '#2a1f17' : '#9c6f44';
  const wellFill = isDark ? '#1c1714' : '#e6d8c5';
  const wellStroke = isDark ? '#4a382b' : '#855c35';
  const labelFill = isDark ? '#d8cbb8' : '#3d2a18';
  const activeBlock = isDark ? '#263a3c' : '#1f3538';
  const activeSheen = isDark ? '#38b2ac' : '#0f766e';
  const dormantBlock = isDark ? '#545b5c' : '#b8c0c2';
  const retiredStroke = isDark ? '#665a4e' : '#9e8b76';
  const orphanAccent = isDark ? '#eab308' : '#b45309';

  const halfYearCutoff = useMemo(() => {
    const d = new Date(now.getTime() - 180 * 86_400_000);
    return d.toISOString().slice(0, 10);
  }, [now]);

  const workspacePalette = useMemo(() => {
    const ws = [...new Set(items.map((i) => i.workspace))].sort();
    const colors = isDark
      ? ['#2dd4bf', '#38bdf8', '#a78bfa', '#fbbf24', '#f472b6', '#34d399', '#60a5fa', '#c084fc', '#f59e0b', '#fb7185']
      : ['#0d9488', '#0284c7', '#7c3aed', '#d97706', '#db2777', '#059669', '#2563eb', '#9333ea', '#b45309', '#e11d48'];
    return new Map(ws.map((name, i) => [name, colors[i % colors.length]!]));
  }, [items, isDark]);

  return (
    <div
      className="flex h-full w-full items-center justify-center p-4 sm:p-6 md:w-[calc(100%-var(--side-w,0px))]"
      data-testid="type-case-stage"
    >
      <svg
        viewBox="0 0 1000 620"
        className="max-h-full w-full max-w-[980px] select-none drop-shadow-xl"
        role="img"
        aria-label="Letterpress type case showing Fabric data estate items by kind"
      >
        <defs>
          <linearGradient id="tc-oak" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={isDark ? '#4a3728' : '#c99b68'} />
            <stop offset="50%" stopColor={woodOuter} />
            <stop offset="100%" stopColor={woodInner} />
          </linearGradient>
          <pattern id="tc-oxidised" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke={isDark ? '#8b9596' : '#64748b'} strokeWidth="1.4" />
          </pattern>
        </defs>

        {/* Outer dovetailed wooden frame */}
        <rect x="16" y="16" width="968" height="588" rx="10" fill="url(#tc-oak)" stroke={wellStroke} strokeWidth="2.5" />
        {/* Dovetail corner joinery accents */}
        {[
          [20, 26], [20, 38], [964, 26], [964, 38],
          [20, 574], [20, 586], [964, 574], [964, 586],
        ].map(([dx, dy], idx) => (
          <rect key={idx} x={dx} y={dy} width="16" height="6" rx="1" fill={woodInner} opacity="0.65" />
        ))}

        {/* Recessed tray bed */}
        <rect x="42" y="42" width="916" height="536" rx="4" fill={woodInner} />

        {/* Brass nameplate at top centre */}
        <rect x="370" y="10" width="260" height="24" rx="3" fill={isDark ? '#6b5328' : '#d4af6a'} stroke={isDark ? '#9a7b3e' : '#8a6b2e'} strokeWidth="1.2" />
        <text
          x="500"
          y="26"
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          letterSpacing="2.4"
          fill={isDark ? '#fef3c7' : '#2c1e0f'}
        >
          CALIFORNIA JOB CASE · {visibleItems.length} BLOCKS
        </text>

        {/* Compartments */}
        {compartments.map((comp) => {
          const isCompFocused = focusedKind === comp.kind;
          const activeCount = comp.items.filter((i) => getItemState(i, now) === 'active').length;
          const dormantCount = comp.items.filter((i) => getItemState(i, now) === 'dormant').length;
          const retiredCount = comp.items.filter((i) => getItemState(i, now) === 'retired').length;

          // Layout lead-type blocks inside compartment
          const padX = 10;
          const headerH = 26;
          const usableW = comp.w - padX * 2;
          const usableH = comp.h - headerH - 12;
          const count = Math.max(1, comp.items.length);
          const cols = Math.max(3, Math.ceil(Math.sqrt((count * usableW) / Math.max(1, usableH))));
          const rows = Math.max(2, Math.ceil(count / cols));
          const cellW = Math.min(26, Math.floor((usableW - (cols - 1) * 4) / cols));
          const cellH = Math.min(24, Math.floor((usableH - (rows - 1) * 4) / rows));

          return (
            <g key={comp.kind} data-testid={`compartment-${comp.kind}`}>
              <rect
                x={comp.x}
                y={comp.y}
                width={comp.w}
                height={comp.h}
                rx="3"
                fill={wellFill}
                stroke={isCompFocused ? activeSheen : wellStroke}
                strokeWidth={isCompFocused ? 2.5 : 1.5}
                className="cursor-pointer transition-colors"
                onClick={() => onSelectKind(isCompFocused ? null : comp.kind)}
              />
              {/* Compartment header */}
              <text
                x={comp.x + 8}
                y={comp.y + 17}
                fontSize="9.5"
                fontWeight="700"
                fill={labelFill}
                className="pointer-events-none"
              >
                {comp.label}
              </text>
              <text
                x={comp.x + comp.w - 8}
                y={comp.y + 17}
                textAnchor="end"
                fontSize="8.5"
                fontFamily="monospace"
                fill={labelFill}
                opacity="0.75"
                className="pointer-events-none"
              >
                {activeCount}a·{dormantCount}d·{retiredCount}r
              </text>

              {/* Lead-type blocks */}
              {comp.items.map((item, idx) => {
                const col = idx % cols;
                const row = Math.floor(idx / cols);
                const bx = comp.x + padX + col * (cellW + 4);
                const by = comp.y + headerH + row * (cellH + 4);
                if (by + cellH > comp.y + comp.h - 4) return null;

                const state = getItemState(item, now);
                const orphan = isOrphan(item, activePersonSubs);
                const isSelected = focusedItemId === item.id;

                let opacity = 1;
                if (highlightMode === 'dormant' && state !== 'dormant') opacity = 0.22;
                if (highlightMode === 'orphan' && !orphan) opacity = 0.22;
                if (highlightMode === 'workspace' && highlightWorkspace && item.workspace !== highlightWorkspace) {
                  opacity = 0.2;
                }

                let fill = activeBlock;
                if (state === 'dormant') fill = dormantBlock;
                if (state === 'retired') fill = 'transparent';
                if (lens === 'workspace' && state !== 'retired') {
                  fill = workspacePalette.get(item.workspace) ?? activeBlock;
                }
                if (lens === 'growth' && state !== 'retired') {
                  fill = item.createdOn >= halfYearCutoff ? activeSheen : activeBlock;
                }

                return (
                  <g
                    key={item.id}
                    opacity={opacity}
                    className="cursor-pointer"
                    data-testid={`block-${item.id}`}
                    data-state={state}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectItem(item);
                    }}
                  >
                    <title>
                      {`${item.name} (${comp.label}) — ${state}${orphan ? ', orphan' : ''} · ${item.workspace}`}
                    </title>
                    <rect
                      x={bx}
                      y={by}
                      width={cellW}
                      height={cellH}
                      rx="2"
                      fill={fill}
                      stroke={isSelected ? '#f59e0b' : state === 'retired' ? retiredStroke : activeSheen}
                      strokeWidth={isSelected ? 2.2 : state === 'retired' ? 1.2 : 0.7}
                      strokeDasharray={state === 'retired' ? '3 2' : undefined}
                    />
                    {state === 'dormant' && (
                      <rect x={bx} y={by} width={cellW} height={cellH} rx="2" fill="url(#tc-oxidised)" opacity="0.65" />
                    )}
                    {state === 'active' && (
                      <line
                        x1={bx + 2}
                        y1={by + 2.5}
                        x2={bx + cellW - 2}
                        y2={by + 2.5}
                        stroke={activeSheen}
                        strokeWidth="1.4"
                        opacity="0.7"
                      />
                    )}
                    {orphan && (
                      <polygon
                        points={`${bx + cellW - 6},${by} ${bx + cellW},${by} ${bx + cellW},${by + 6}`}
                        fill={orphanAccent}
                      />
                    )}
                    {cellW >= 18 && cellH >= 16 && (
                      <text
                        x={bx + cellW / 2}
                        y={by + cellH / 2 + 3.5}
                        textAnchor="middle"
                        fontSize="8"
                        fontFamily="monospace"
                        fontWeight="700"
                        fill={state === 'retired' ? retiredStroke : state === 'dormant' ? '#1e293b' : '#f0fdfa'}
                        className="pointer-events-none"
                      >
                        {KIND_SHORT[item.kind]}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* Bottom brass galley rule: 12-month capacity & seasonality strip */}
        <g transform="translate(56, 514)">
          <rect x="0" y="0" width="888" height="52" rx="3" fill={wellFill} stroke={wellStroke} strokeWidth="1.4" />
          <text x="12" y="18" fontSize="10" fontWeight="700" letterSpacing="1" fill={labelFill}>
            {lens === 'capacity' ? 'CAPACITY GALLEY · MONTHLY CU UTILISATION & THROTTLING' : 'YEAR-END GALLEY · 12-MONTH CAPACITY PULSE'}
          </text>
          {months.map((m, idx) => {
            const barW = 54;
            const gap = 14;
            const x = 14 + idx * (barW + gap);
            const barH = Math.max(4, Math.round((m.avgUtilPct / 100) * 24));
            const throttled = m.throttledMinutes > 0;
            return (
              <g key={m.id}>
                <rect
                  x={x}
                  y={44 - barH}
                  width={barW}
                  height={barH}
                  rx="1.5"
                  fill={throttled ? orphanAccent : activeSheen}
                  opacity={lens === 'capacity' ? 0.95 : 0.72}
                />
                <text
                  x={x + barW / 2}
                  y={49}
                  textAnchor="middle"
                  fontSize="8"
                  fontFamily="monospace"
                  fill={labelFill}
                  opacity="0.8"
                >
                  {m.month.slice(5, 7)}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
