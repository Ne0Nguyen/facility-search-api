import { z } from 'zod';

/*
 * The response shapes. Each is a Zod schema so that Swagger can document it
 * (see the controller); the TypeScript types below are derived from them.
 */

/** One facility, exactly as it is stored in data/facilities.json. */
export const facilitySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  address: z.string(),
  location: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),
  /** The amenities of this facility, e.g. "Pool", "Sauna". */
  facilities: z.array(z.string()),
});
export type Facility = z.infer<typeof facilitySchema>;

/** What the search returns for each match: just enough to show a result list. */
export const facilitySummarySchema = facilitySchema.pick({
  id: true,
  name: true,
  address: true,
});
export type FacilitySummary = z.infer<typeof facilitySummarySchema>;

export const searchResultSchema = z.object({
  data: z.array(facilitySummarySchema),
  meta: z.object({
    page: z.number().int(),
    limit: z.number().int(),
    /** How many facilities match, on all pages together. */
    total: z.number().int(),
    totalPages: z.number().int(),
  }),
});
export type SearchResult = z.infer<typeof searchResultSchema>;
