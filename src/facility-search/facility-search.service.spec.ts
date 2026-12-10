import { NotFoundException } from '@nestjs/common';
import type { Facility } from './facility.js';
import {
  FacilitySearchService,
  parseFacilities,
} from './facility-search.service.js';
import type { SearchQuery } from './search-query.schema.js';

function facility(id: string, name: string, amenities: string[]): Facility {
  return {
    id,
    name,
    address: `${id} Example St`,
    location: { latitude: -33.8, longitude: 151.2 },
    facilities: amenities,
  };
}

/** A query with the defaults the schema would apply, plus what the test sets. */
const query = (overrides: Partial<SearchQuery> = {}): SearchQuery => ({
  page: 1,
  limit: 20,
  ...overrides,
});

describe('FacilitySearchService', () => {
  const service = new FacilitySearchService();
  service.setFacilities([
    facility('f1', 'City Fitness Central', ['Pool', 'Sauna']),
    facility('f2', 'Velocity Gym', ['Free Weights']),
    facility('f3', 'Bay Strength', ['Pool', 'Parking']),
    facility('f4', 'Harbour View Wellness', ['Sauna']),
  ]);

  const namesFor = (overrides: Partial<SearchQuery>) =>
    service.search(query(overrides)).data.map((item) => item.name);

  describe('search', () => {
    it('matches part of a name, ignoring case', () => {
      expect(namesFor({ q: 'fitn' })).toEqual(['City Fitness Central']);
      expect(namesFor({ q: 'HARBOUR' })).toEqual(['Harbour View Wellness']);
    });

    it('matches text in the middle of a name', () => {
      expect(namesFor({ q: 'city' })).toEqual([
        'City Fitness Central',
        'Velocity Gym',
      ]);
    });

    it('orders facilities with the same name by id', () => {
      const twins = new FacilitySearchService();
      twins.setFacilities([
        facility('b', 'Same Gym', []),
        facility('c', 'Same Gym', []),
        facility('a', 'Same Gym', []),
      ]);

      expect(twins.search(query()).data.map((item) => item.id)).toEqual([
        'a',
        'b',
        'c',
      ]);
    });

    it('returns only id, name and address', () => {
      expect(service.search(query({ q: 'velocity' })).data).toEqual([
        { id: 'f2', name: 'Velocity Gym', address: 'f2 Example St' },
      ]);
    });

    it('lists every facility in name order when there is no search term', () => {
      expect(namesFor({})).toEqual([
        'Bay Strength',
        'City Fitness Central',
        'Harbour View Wellness',
        'Velocity Gym',
      ]);
    });

    it('returns nothing when no name matches', () => {
      const result = service.search(query({ q: 'zzz' }));
      expect(result.data).toEqual([]);
      expect(result.meta).toEqual({
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      });
    });

    it('keeps facilities that have at least one of the amenities', () => {
      expect(namesFor({ amenities: 'parking, SAUNA' })).toEqual([
        'Bay Strength',
        'City Fitness Central',
        'Harbour View Wellness',
      ]);
    });

    it('combines the name and the amenities', () => {
      expect(namesFor({ q: 'bay', amenities: 'Pool' })).toEqual([
        'Bay Strength',
      ]);
      expect(namesFor({ q: 'bay', amenities: 'Sauna' })).toEqual([]);
    });

    it('splits the matches into pages', () => {
      const first = service.search(query({ limit: 3 }));
      const second = service.search(query({ limit: 3, page: 2 }));

      expect(first.data).toHaveLength(3);
      expect(first.meta).toEqual({
        page: 1,
        limit: 3,
        total: 4,
        totalPages: 2,
      });
      expect(second.data.map((item) => item.name)).toEqual(['Velocity Gym']);
    });
  });

  describe('findOne', () => {
    it('returns every detail of the facility', () => {
      expect(service.findOne('f3')).toEqual(
        facility('f3', 'Bay Strength', ['Pool', 'Parking']),
      );
    });

    it('throws NotFoundException for an unknown id', () => {
      expect(() => service.findOne('missing')).toThrow(NotFoundException);
    });
  });

  it('loads the 100 bundled facilities at startup', async () => {
    const real = new FacilitySearchService();
    await real.onModuleInit();

    expect(real.search(query()).meta.total).toBe(100);
    expect(real.findOne('facility-001').name).toBe('City Fitness Central');
  });
});

describe('parseFacilities', () => {
  const valid = facility('f1', 'City Fitness Central', ['Pool']);

  it('accepts well-formed data', () => {
    expect(parseFacilities([valid])).toEqual([valid]);
  });

  it.each([
    ['is not a list', { facilities: [] }],
    ['misses a field', [{ ...valid, address: undefined }]],
    ['has a field of the wrong type', [{ ...valid, facilities: 'Pool' }]],
    ['has an empty id', [{ ...valid, id: '' }]],
    [
      'has a latitude out of range',
      [{ ...valid, location: { latitude: 120, longitude: 151 } }],
    ],
  ])('refuses data that %s', (_, data) => {
    expect(() => parseFacilities(data)).toThrow(/Invalid facility data/);
  });

  it('refuses an id that appears twice', () => {
    expect(() =>
      parseFacilities([valid, { ...valid, name: 'Another Gym' }]),
    ).toThrow('id "f1" appears twice');
  });
});
