import { date, decimal, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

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

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create')
@role('authenticated', 'update')
@role('authenticated', 'delete')
export class EstateItem {
  @uuid() id!: string;
  @text({ min: 2, max: 80 }) name!: string;
  @set(
    'lakehouse',
    'warehouse',
    'pipeline',
    'notebook',
    'semantic_model',
    'report',
    'eventstream',
    'dataflow',
    'sql_database',
    'app',
  )
  kind!: EstateItemKind;
  @text({ min: 1, max: 60 }) workspace!: string;
  @text({ min: 1, max: 40 }) domain!: string;
  @date() createdOn!: Date;
  @date({ optional: true }) retiredOn?: Date;
  @decimal({ optional: true }) sizeGb?: number;
  @int() usersLast90!: number;
  @text({ max: 60, optional: true }) ownerSub?: string;
  @text({ max: 100, optional: true }) ownerName?: string;
}
