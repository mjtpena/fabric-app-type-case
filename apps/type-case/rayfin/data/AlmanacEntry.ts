import { entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

export type AlmanacCategory = 'record' | 'first' | 'ratio' | 'forecast';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.editorSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.editorSub),
  exclude: ['editorSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.editorSub) })
export class AlmanacEntry {
  @uuid() id!: string;
  @int() year!: number;
  @set('record', 'first', 'ratio', 'forecast')
  category!: AlmanacCategory;
  @text({ min: 3, max: 120 }) headline!: string;
  @text({ max: 500, optional: true }) body?: string;
  @text({ max: 40, optional: true }) figure?: string;
  @text({ min: 1, max: 60 }) editorSub!: string;
}
