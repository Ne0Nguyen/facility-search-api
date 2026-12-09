import { searchQuerySchema } from './search-query.schema.js';

describe('searchQuerySchema', () => {
  it('converts page and limit from strings', () => {
    expect(searchQuerySchema.parse({ page: '2', limit: '5' })).toEqual({
      page: 2,
      limit: 5,
    });
  });

  it('uses the defaults when page and limit are missing or empty', () => {
    expect(searchQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
    expect(searchQuerySchema.parse({ page: '', limit: '' })).toEqual({
      page: 1,
      limit: 20,
    });
  });

  it.each([{ page: '0' }, { page: '1.5' }, { limit: '101' }, { limit: 'abc' }])(
    'refuses %o',
    (input) => {
      expect(searchQuerySchema.safeParse(input).success).toBe(false);
    },
  );
});
