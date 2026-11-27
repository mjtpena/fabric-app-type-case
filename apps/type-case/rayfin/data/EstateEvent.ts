import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

export type EstateEventKind =
  | 'launch'
  | 'migration'
  | 'retirement'
  | 'outage'
  | 'policy'
  | 'milestone';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.authorSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.authorSub),
  exclude: ['authorSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.authorSub) })
export class EstateEvent {
  @uuid() id!: string;
  @date() on!: Date;
  @set('launch', 'migration', 'retirement', 'outage', 'policy', 'milestone')
  kind!: EstateEventKind;
  @text({ min: 3, max: 100 }) title!: string;
  @text({ max: 400, optional: true }) detail?: string;
  @text({ min: 1, max: 60 }) authorSub!: string;
  @text({ min: 1, max: 100 }) authorName!: string;
}
