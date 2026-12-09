import { z } from 'zod';

/**
 * The query string of GET /facilities, e.g. ?q=city&amenities=Pool,Sauna&page=2
 *
 * Everything in a URL is a string, so `z.coerce.number()` converts "2" to 2.
 * A value that breaks a rule (limit=500, page=abc) is answered with 400
 * before the controller method runs.
 */
export const searchQuerySchema = z.object({
  /** Part of a facility name. Optional: without it, every facility is listed. */
  q: z.string().trim().max(100).optional(),
  /** Comma-separated amenities. A facility matches when it has at least one. */
  amenities: z.string().max(200).optional(),
  page: blankAsMissing(z.coerce.number().int().min(1).default(1)),
  limit: blankAsMissing(z.coerce.number().int().min(1).max(100).default(20)),
});

/**
 * Treats an empty value (`?page=`) as an absent one, so it gets the default.
 * Without this, coercion would turn "" into 0 and answer 400.
 */
function blankAsMissing<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => (value === '' ? undefined : value), schema);
}

/** The TypeScript type of a validated query, derived from the schema above. */
export type SearchQuery = z.infer<typeof searchQuerySchema>;
