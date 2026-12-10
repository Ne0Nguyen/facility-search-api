import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { z } from 'zod';
import {
  facilitySchema,
  type Facility,
  type SearchResult,
} from './facility.js';
import type { SearchQuery } from './search-query.schema.js';

const DATA_FILE = join(import.meta.dirname, 'data', 'facilities.json');

/** A fixed locale, so the order does not depend on the server's settings. */
const collator = new Intl.Collator('en');

/**
 * Checks the loaded data before the app serves it: every facility has the
 * fields the API promises, with the right types, and no id appears twice.
 * Bad data stops the app at startup with a message naming the problem,
 * instead of failing on the request that happens to read it.
 */
export function parseFacilities(data: unknown): Facility[] {
  const result = z.array(facilitySchema).safeParse(data);
  if (!result.success) {
    throw new Error(`Invalid facility data:\n${z.prettifyError(result.error)}`);
  }

  const seen = new Set<string>();
  for (const { id } of result.data) {
    if (seen.has(id)) {
      throw new Error(`Invalid facility data: id "${id}" appears twice`);
    }
    seen.add(id);
  }
  return result.data;
}

/** A facility plus lower-cased copies of the fields we search on. */
interface SearchableFacility {
  facility: Facility;
  name: string;
  amenities: string[];
}

/**
 * Holds the facilities in memory and answers the two questions the API asks:
 * "which facilities match this search?" and "what is facility X?".
 *
 * The data is small and never changes, so it lives in memory instead of a
 * database. If it moved to a database, only this class would change.
 */
@Injectable()
export class FacilitySearchService implements OnModuleInit {
  private items: SearchableFacility[] = [];
  private byId = new Map<string, Facility>();

  /** Nest calls this once at startup, before the first request arrives. */
  async onModuleInit(): Promise<void> {
    const json = await readFile(DATA_FILE, 'utf8');
    this.setFacilities(parseFacilities(JSON.parse(json)));
  }

  /**
   * Prepares the data for fast searching. This work is done once here, so it
   * is not repeated on every request:
   * - sort by name, then id for equal names, so results (and pages) are
   *   always in the same order;
   * - lower-case names and amenities, so matching ignores case;
   * - index by id, so finding one facility is a single Map lookup.
   */
  setFacilities(facilities: Facility[]): void {
    this.items = [...facilities]
      .sort(
        (a, b) =>
          collator.compare(a.name, b.name) || collator.compare(a.id, b.id),
      )
      .map((facility) => ({
        facility,
        name: facility.name.toLowerCase(),
        amenities: facility.facilities.map((amenity) => amenity.toLowerCase()),
      }));
    this.byId = new Map(facilities.map((facility) => [facility.id, facility]));
  }

  search(query: SearchQuery): SearchResult {
    const term = query.q?.toLowerCase() ?? '';
    const wanted = (query.amenities ?? '')
      .split(',')
      .map((amenity) => amenity.trim().toLowerCase())
      .filter((amenity) => amenity !== '');

    // One pass over the list. "city" matches "City Fitness Central" because
    // both sides are lower case and includes() finds text anywhere in a name.
    const matches = this.items.filter(
      (item) =>
        item.name.includes(term) &&
        (wanted.length === 0 ||
          wanted.some((amenity) => item.amenities.includes(amenity))),
    );

    // Pagination: page 1 is items 0-19, page 2 is items 20-39, and so on.
    const start = (query.page - 1) * query.limit;
    const pageItems = matches.slice(start, start + query.limit);

    return {
      data: pageItems.map(({ facility }) => ({
        id: facility.id,
        name: facility.name,
        address: facility.address,
      })),
      meta: {
        page: query.page,
        limit: query.limit,
        total: matches.length,
        totalPages: Math.ceil(matches.length / query.limit),
      },
    };
  }

  findOne(id: string): Facility {
    const facility = this.byId.get(id);
    if (!facility) {
      // Nest turns this exception into a 404 response.
      throw new NotFoundException(`Facility "${id}" not found`);
    }
    return facility;
  }
}
