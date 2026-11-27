/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-admin', name: 'Alex Rivera', email: 'alex@example.com', isAdmin: true, role: 'Almanac Editor' },
  { sub: 'demo-engineer', name: 'Sam Taylor', email: 'sam@example.com', isAdmin: false, role: 'Platform Engineer' },
  { sub: 'demo-owner', name: 'Jordan Patel', email: 'jordan@example.com', isAdmin: false, role: 'Item Owner' },
];

export const config: AppConfig<Schema> = {
  appId: 'type-case',
  title: 'Type Case',
  tagline: 'data estate almanac',
  accent: 'teal',
  logoPaths: [
    'M3 4h18v16H3z',
    'M3 10h18',
    'M9 4v16',
    'M15 4v16',
    'M3 15h6',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Type Case', end: true },
    { to: '/accession', label: 'Accession' },
    { to: '/notebook', label: 'Field Notebook' },
    { to: '/press', label: 'Almanac Press' },
    { to: '/almanac', label: 'Almanac Print' },
    { to: '/about', label: 'About' },
  ],
};
