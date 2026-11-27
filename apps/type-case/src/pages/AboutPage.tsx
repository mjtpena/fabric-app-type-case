import { AppShell } from '@x10/shared/runtime';
import { Callout, Card, PageHeader, Section } from '@x10/shared/ui';

import {
  BUS_FACTOR_SHARE,
  DORMANT_DAYS,
  MIN_DOMAIN_GROWTH_BASE,
  MIN_FORECAST_MONTHS,
} from '../domain/config';

export function AboutPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
        <PageHeader title="About Type Case" />
        <Card className="space-y-3 text-sm">
          <p>
            <strong>Type Case</strong> is a year-end almanac for a Microsoft Fabric data estate. It pairs an accession
            register of items with monthly capacity readings, dated platform events, and computed records, ratios, and
            seasonal forecasts.
          </p>
          <p className="text-muted">
            Every Fabric item is set as a lead-type block inside a California job case: crisp dark ink sheen marks
            active use, pale oxidised blocks mark dormant items, and stamped-out blanks record retired assets.
          </p>
        </Card>

        <Section title="Rules & thresholds">
          <Card className="space-y-2 text-sm">
            <div>
              <strong>Dormancy:</strong> Active items older than <code>{DORMANT_DAYS}</code> days with{' '}
              <code>usersLast90 = 0</code>.
            </div>
            <div>
              <strong>Orphaned assets:</strong> Active items with no owner or an owner who is no longer an active
              Person.
            </div>
            <div>
              <strong>Seasonal forecast:</strong> OLS trend multiplied by 12-month seasonal index. Refused with fewer
              than <code>{MIN_FORECAST_MONTHS}</code> months of capacity readings.
            </div>
            <div>
              <strong>Domain growth record:</strong> Fastest-growing domain by relative growth with a base of at least{' '}
              <code>{MIN_DOMAIN_GROWTH_BASE}</code> items.
            </div>
            <div>
              <strong>Ownership concentration:</strong> Top-3 owner share warning above{' '}
              <code>{Math.round(BUS_FACTOR_SHARE * 100)}%</code>.
            </div>
          </Card>
        </Section>

        <Callout tone="info">
          Type Case supports platform governance and year-end estate reviews; it is not legal, compliance, or audit
          advice.
        </Callout>
      </div>
    </AppShell>
  );
}
