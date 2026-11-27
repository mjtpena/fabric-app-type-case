import { date, decimal, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create')
@role('authenticated', 'update')
@role('authenticated', 'delete')
export class CapacityMonth {
  @uuid() id!: string;
  @date() month!: Date;
  @text({ min: 1, max: 40 }) capacity!: string;
  @decimal() avgUtilPct!: number;
  @decimal() peakUtilPct!: number;
  @int() throttledMinutes!: number;
  @decimal() spendUsd!: number;
}
