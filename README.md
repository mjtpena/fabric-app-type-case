# Type Case — Data Estate Almanac

A year-end almanac for a Microsoft Fabric data estate: an accession register of items with creation and retirement dates, monthly capacity readings, dated platform events, and computed records, ratios, and a seasonal CU forecast.

![Screenshot](apps/type-case/docs/screenshot.png)


## This repository

```text
apps/type-case/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem

"How did our Fabric estate grow this year?" is too often answered from ad-hoc admin-portal screenshots. Items are created and quietly abandoned, capacity peaks are remembered rather than recorded, and platform teams cannot say which month is genuinely the busiest or how many active assets have no owner. Type Case supports platform governance and year-end estate reviews with deterministic rules for dormancy (90 days), orphan detection, bus-factor concentration (50% top-3 share), and 12-month seasonal capacity forecasting.

## What it looks like

Type Case renders a printer's wooden California job case seen from above in warm studio light (and dark walnut in dark mode). Each compartment holds one Fabric item kind; individual items appear as lead-type blocks whose dark ink sheen marks active use, pale oxidised hatching marks dormant items, and stamped-out blanks record retired assets. Five lenses (Item kind, Activity, Workspace, Capacity, Growth), a Today panel, View As (Platform lead / Item owner), and a full Register list view keep every item accessible, with SVG rendering working identically under `?nowebgl` and reduced motion.

## Prerequisites

- Microsoft Fabric Apps workload enabled on a capacity workspace with Edit permission
- Node.js 20+

## Run locally

```bash
npm install
cd apps/type-case
npm run dev          # demo mode with deterministic seed and persona switcher (port 5345)
npm run dev:fabric   # connected to Fabric
```

## Deploy

```bash
cd apps/type-case
npx rayfin up --workspace-id <workspace-id>
```

## Seed

```bash
cd apps/type-case
npm run seed:fabric -- --admin-email you@org.com
```

Assign the `isAdmin` flag on your `Person` record to curate almanac entries and accession/deaccession items across owners.

## How it works

| Entity | Purpose | Row security |
| --- | --- | --- |
| `EstateItem` | Accessioned Fabric items with creation, retirement, usage, and owner | Read authenticated; admin or owner enforced in domain |
| `CapacityMonth` | Monthly CU average, peak, throttled minutes, and spend | Read authenticated; admin enforced in domain |
| `EstateEvent` | Dated platform chronicle entries | `claims.sub.eq(item.authorSub)` on create/update/delete |
| `AlmanacEntry` | Curated year-end records, firsts, ratios, and forecasts | `claims.sub.eq(item.editorSub)` on create/update/delete |

Rules in `src/domain/rules.ts` compute net growth, H1 survival rate, 90-day dormancy, orphan detection (missing or inactive owner), median retired lifetime, 12-month seasonal index + OLS forecast, estate records, and top-3 ownership concentration.

## Known limits

- Rayfin's row-level policy DSL cannot query the `Person` table for `isAdmin`, so admin-or-owner checks on `EstateItem` and admin checks on `CapacityMonth` are enforced in `src/domain/store.ts`.
- Seasonal forecasting requires at least 12 monthly readings and refuses to extrapolate with fewer.

## Later

- Automated Fabric Admin API ingestion for workspace items and capacity metrics.
- Multi-year almanac edition comparison.

## Gallery

**Title:** 12 Days of Fabric Apps: Day 12.3 – Type Case

**Blurb:** Built by Datachain Consulting for AI at Work, Type Case turns your Microsoft Fabric data estate into a letterpress year-end almanac. Every lakehouse, semantic model, pipeline, notebook, and report is set as a lead-type block in a California job case—showing active ink sheen, 90-day oxidised dormancy, stamped-out retirements, and orphaned assets at a glance. Import workspace CSVs, log platform milestones, check top-3 ownership concentration, and project next quarter's capacity with a 12-month seasonal forecast.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
