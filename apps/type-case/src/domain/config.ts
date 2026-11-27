import type { AlmanacCategory, EstateEventKind, EstateItemKind } from '../model';

export const DORMANT_DAYS = 90;
export const BUS_FACTOR_SHARE = 0.5;
export const MIN_FORECAST_MONTHS = 12;
export const MIN_DOMAIN_GROWTH_BASE = 5;
export const TOP_OWNERS_COUNT = 3;

export const ITEM_KINDS: readonly { value: EstateItemKind; label: string; short: string }[] = [
  { value: 'lakehouse', label: 'Lakehouse', short: 'LH' },
  { value: 'semantic_model', label: 'Semantic Model', short: 'SM' },
  { value: 'pipeline', label: 'Pipeline', short: 'PL' },
  { value: 'notebook', label: 'Notebook', short: 'NB' },
  { value: 'report', label: 'Report', short: 'RP' },
  { value: 'warehouse', label: 'Warehouse', short: 'WH' },
  { value: 'eventstream', label: 'Eventstream', short: 'ES' },
  { value: 'dataflow', label: 'Dataflow', short: 'DF' },
  { value: 'sql_database', label: 'SQL Database', short: 'SQ' },
  { value: 'app', label: 'Fabric App', short: 'AP' },
] as const;

export const KIND_LABEL: Record<EstateItemKind, string> = Object.fromEntries(
  ITEM_KINDS.map((k) => [k.value, k.label]),
) as Record<EstateItemKind, string>;

export const KIND_SHORT: Record<EstateItemKind, string> = Object.fromEntries(
  ITEM_KINDS.map((k) => [k.value, k.short]),
) as Record<EstateItemKind, string>;

export const EVENT_KINDS: readonly { value: EstateEventKind; label: string }[] = [
  { value: 'launch', label: 'Launch' },
  { value: 'migration', label: 'Migration' },
  { value: 'retirement', label: 'Retirement' },
  { value: 'outage', label: 'Outage' },
  { value: 'policy', label: 'Policy' },
  { value: 'milestone', label: 'Milestone' },
] as const;

export const ALMANAC_CATEGORIES: readonly { value: AlmanacCategory; label: string }[] = [
  { value: 'record', label: 'Record' },
  { value: 'first', label: 'First' },
  { value: 'ratio', label: 'Ratio' },
  { value: 'forecast', label: 'Forecast' },
] as const;
