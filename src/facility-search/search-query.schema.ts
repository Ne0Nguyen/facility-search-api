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
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

/** The TypeScript type of a validated query, derived from the schema above. */
export type SearchQuery = z.infer<typeof searchQuerySchema>;
