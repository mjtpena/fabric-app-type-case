import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type EstateItemKind =
  | 'lakehouse'
  | 'warehouse'
  | 'pipeline'
  | 'notebook'
  | 'semantic_model'
  | 'report'
  | 'eventstream'
  | 'dataflow'
  | 'sql_database'
  | 'app';

export type EstateEventKind =
  | 'launch'
  | 'migration'
  | 'retirement'
  | 'outage'
  | 'policy'
  | 'milestone';

export type AlmanacCategory = 'record' | 'first' | 'ratio' | 'forecast';

export interface EstateItem {
  id: string;
  name: string;
  kind: EstateItemKind;
  workspace: string;
  domain: string;
  createdOn: string;
  retiredOn: string | null;
  sizeGb: number | null;
  usersLast90: number;
  ownerSub: string | null;
  ownerName: string | null;
}

export interface CapacityMonth {
  id: string;
  month: string;
  capacity: string;
  avgUtilPct: number;
  peakUtilPct: number;
  throttledMinutes: number;
  spendUsd: number;
}

export interface EstateEvent {
  id: string;
  on: string;
  kind: EstateEventKind;
  title: string;
  detail: string | null;
  authorSub: string;
  authorName: string;
}

export interface AlmanacEntry {
  id: string;
  year: number;
  category: AlmanacCategory;
  headline: string;
  body: string | null;
  figure: string | null;
  editorSub: string;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  EstateItem: EstateItem;
  CapacityMonth: CapacityMonth;
  EstateEvent: EstateEvent;
  AlmanacEntry: AlmanacEntry;
};

export const limits = {
  EstateItem: {
    name: { min: 2, max: 80 },
    workspace: { min: 1, max: 60 },
    domain: { min: 1, max: 40 },
    ownerSub: { max: 60 },
    ownerName: { max: 100 },
  },
  CapacityMonth: {
    capacity: { min: 1, max: 40 },
  },
  EstateEvent: {
    title: { min: 3, max: 100 },
    detail: { max: 400 },
    authorSub: { min: 1, max: 60 },
    authorName: { min: 1, max: 100 },
  },
  AlmanacEntry: {
    headline: { min: 3, max: 120 },
    body: { max: 500 },
    figure: { max: 40 },
    editorSub: { min: 1, max: 60 },
  },
} as const;

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  EstateItem: {
    name: 'EstateItem',
    fields: {
      id: 'uuid',
      name: 'text',
      kind: 'text',
      workspace: 'text',
      domain: 'text',
      createdOn: 'date',
      retiredOn: 'date',
      sizeGb: 'decimal',
      usersLast90: 'int',
      ownerSub: 'text',
      ownerName: 'text',
    },
  },
  CapacityMonth: {
    name: 'CapacityMonth',
    fields: {
      id: 'uuid',
      month: 'date',
      capacity: 'text',
      avgUtilPct: 'decimal',
      peakUtilPct: 'decimal',
      throttledMinutes: 'int',
      spendUsd: 'decimal',
    },
  },
  EstateEvent: {
    name: 'EstateEvent',
    fields: {
      id: 'uuid',
      on: 'date',
      kind: 'text',
      title: 'text',
      detail: 'text',
      authorSub: 'text',
      authorName: 'text',
    },
  },
  AlmanacEntry: {
    name: 'AlmanacEntry',
    fields: {
      id: 'uuid',
      year: 'int',
      category: 'text',
      headline: 'text',
      body: 'text',
      figure: 'text',
      editorSub: 'text',
    },
  },
};
