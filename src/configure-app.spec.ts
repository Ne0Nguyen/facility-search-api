import { parseCorsOrigins } from './configure-app.js';

describe('parseCorsOrigins', () => {
  it('splits a comma-separated list and trims spaces', () => {
    expect(
      parseCorsOrigins(' https://a.example.com , http://localhost:5173'),
    ).toEqual(['https://a.example.com', 'http://localhost:5173']);
  });

  it.each([undefined, '', ' , '])('returns no origin for %o', (value) => {
    expect(parseCorsOrigins(value)).toEqual([]);
  });
});
