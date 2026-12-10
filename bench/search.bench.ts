/**
 * Measures FacilitySearchService on 100,000 facilities, the scale the
 * challenge asks for. Run with `npm run bench`.
 *
 * The facilities are copies of the 100 bundled ones with a number added to the
 * name and id, so names stay realistic and every search term still matches a
 * realistic share of them.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bench, describe } from 'vitest';
import type { Facility } from '../src/facility-search/facility.js';
import {
  FacilitySearchService,
  parseFacilities,
} from '../src/facility-search/facility-search.service.js';

const COUNT = 100_000;

const bundled = parseFacilities(
  JSON.parse(
    readFileSync(
      join(import.meta.dirname, '../src/facility-search/data/facilities.json'),
      'utf8',
    ),
  ),
);

const facilities: Facility[] = Array.from({ length: COUNT }, (_, i) => {
  const source = bundled[i % bundled.length];
  return { ...source, id: `${source.id}-${i}`, name: `${source.name} ${i}` };
});

const service = new FacilitySearchService();
service.setFacilities(facilities);

describe(`search over ${COUNT.toLocaleString('en')} facilities`, () => {
  bench('name matches few facilities (q=harbour)', () => {
    service.search({ q: 'harbour', page: 1, limit: 20 });
  });

  bench('name matches many facilities (q=fit)', () => {
    service.search({ q: 'fit', page: 1, limit: 20 });
  });

  bench('no search term: every facility matches', () => {
    service.search({ page: 1, limit: 20 });
  });

  bench('name and amenities (q=city, amenities=Pool,Sauna)', () => {
    service.search({ q: 'city', amenities: 'Pool,Sauna', page: 1, limit: 20 });
  });

  bench('last page of all facilities', () => {
    service.search({ page: COUNT / 100, limit: 100 });
  });

  bench('findOne by id', () => {
    service.findOne('facility-050-49949');
  });
});
