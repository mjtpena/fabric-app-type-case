import { PermissionError, RuleError, type DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import type {
  AlmanacCategory,
  AlmanacEntry,
  CapacityMonth,
  EstateEvent,
  EstateEventKind,
  EstateItem,
  EstateItemKind,
  Schema,
} from '../model';
import { parseItemsCsv } from './rules';

export interface EstateSnapshot {
  items: EstateItem[];
  months: CapacityMonth[];
  events: EstateEvent[];
  entries: AlmanacEntry[];
  people: Person[];
}

export async function loadEstateSnapshot(store: DataStore<Schema>): Promise<EstateSnapshot> {
  const [items, months, events, entries, people] = await Promise.all([
    store.repo('EstateItem').list(),
    store.repo('CapacityMonth').list(),
    store.repo('EstateEvent').list(),
    store.repo('AlmanacEntry').list(),
    store.repo('Person').list(),
  ]);
  return {
    items: [...items].sort((a, b) => b.createdOn.localeCompare(a.createdOn)),
    months: [...months].sort((a, b) => a.month.localeCompare(b.month)),
    events: [...events].sort((a, b) => b.on.localeCompare(a.on)),
    entries: [...entries].sort((a, b) => b.year - a.year || a.category.localeCompare(b.category)),
    people,
  };
}

export async function createEstateItem(
  store: DataStore<Schema>,
  actor: Person,
  input: {
    name: string;
    kind: EstateItemKind;
    workspace: string;
    domain: string;
    createdOn: string;
    sizeGb?: number | null;
    usersLast90?: number;
    ownerSub?: string | null;
    ownerName?: string | null;
  },
): Promise<EstateItem> {
  const ownerSub = input.ownerSub ?? actor.sub;
  if (!actor.isAdmin && ownerSub !== actor.sub) {
    throw new PermissionError('Only platform admins can accession items for another owner.');
  }
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) {
    throw new RuleError('Item name must be 2–80 characters.');
  }
  return store.repo('EstateItem').create({
    name,
    kind: input.kind,
    workspace: input.workspace.trim(),
    domain: input.domain.trim(),
    createdOn: input.createdOn,
    retiredOn: null,
    sizeGb: input.sizeGb ?? null,
    usersLast90: input.usersLast90 ?? 0,
    ownerSub: input.ownerSub === '' ? null : ownerSub,
    ownerName: input.ownerSub === '' ? null : (input.ownerName ?? actor.displayName),
  });
}

export async function importEstateItemsCsv(
  store: DataStore<Schema>,
  actor: Person,
  csvText: string,
): Promise<{ created: number; errors: { line: number; message: string }[] }> {
  const parsed = parseItemsCsv(csvText);
  const repo = store.repo('EstateItem');
  let created = 0;
  for (const row of parsed.rows) {
    await repo.create({
      name: row.name,
      kind: row.kind,
      workspace: row.workspace,
      domain: row.domain,
      createdOn: row.createdOn,
      retiredOn: null,
      sizeGb: null,
      usersLast90: 0,
      ownerSub: actor.sub,
      ownerName: actor.displayName,
    });
    created += 1;
  }
  return { created, errors: parsed.errors };
}

export async function retireEstateItem(
  store: DataStore<Schema>,
  actor: Person,
  item: EstateItem,
  retiredOn: string,
): Promise<EstateItem> {
  if (!actor.isAdmin && item.ownerSub !== actor.sub) {
    throw new PermissionError('Only platform admins or the item owner can deaccession an item.');
  }
  if (item.retiredOn) {
    throw new RuleError('This item is already retired.');
  }
  if (retiredOn < item.createdOn.slice(0, 10)) {
    throw new RuleError('Retirement date cannot be earlier than creation date.');
  }
  return store.repo('EstateItem').update(item.id, { retiredOn });
}

export async function createEstateEvent(
  store: DataStore<Schema>,
  actor: Person,
  input: {
    on: string;
    kind: EstateEventKind;
    title: string;
    detail?: string | null;
  },
): Promise<EstateEvent> {
  const title = input.title.trim();
  if (title.length < 3 || title.length > 100) {
    throw new RuleError('Event title must be 3–100 characters.');
  }
  return store.repo('EstateEvent').create({
    on: input.on,
    kind: input.kind,
    title,
    detail: input.detail?.trim() || null,
    authorSub: actor.sub,
    authorName: actor.displayName,
  });
}

export async function createAlmanacEntry(
  store: DataStore<Schema>,
  actor: Person,
  input: {
    year: number;
    category: AlmanacCategory;
    headline: string;
    body?: string | null;
    figure?: string | null;
  },
): Promise<AlmanacEntry> {
  if (!actor.isAdmin) {
    throw new PermissionError('Only Almanac editors (admins) can publish almanac entries.');
  }
  const headline = input.headline.trim();
  if (headline.length < 3 || headline.length > 120) {
    throw new RuleError('Headline must be 3–120 characters.');
  }
  return store.repo('AlmanacEntry').create({
    year: input.year,
    category: input.category,
    headline,
    body: input.body?.trim() || null,
    figure: input.figure?.trim() || null,
    editorSub: actor.sub,
  });
}

export async function deleteAlmanacEntry(
  store: DataStore<Schema>,
  actor: Person,
  entry: AlmanacEntry,
): Promise<void> {
  if (!actor.isAdmin && entry.editorSub !== actor.sub) {
    throw new PermissionError('Only the editor or an admin can remove an almanac entry.');
  }
  await store.repo('AlmanacEntry').remove(entry.id);
}
