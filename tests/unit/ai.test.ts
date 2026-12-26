import { describe, expect, it } from 'vitest';
import { cleanFilters, cleanPhoto, cleanRanking } from '../../src/lib/ai';
import type { Match } from '../../src/lib/match';

const candidate = (id: string) => ({ listing: { id }, score: 50, reasons: ['Same category'] }) as unknown as Match;

describe('Gemini output checks', () => {
  it('drops invented ids, repeats, bad scores and weak matches', () => {
    const out = cleanRanking(
      [{ id: 'a', score: 250, reason: 'Same dent' }, { id: 'a', score: 90, reason: 'x' }, { id: 'ghost', score: 99, reason: 'x' }, { id: 'b', score: 'high', reason: 'x' }, { id: 'c', score: 10, reason: 'x' }, null],
      ['a', 'b', 'c'].map(candidate),
    );
    expect(out.map((m) => [m.listing.id, m.score, m.reasons])).toEqual([['a', 100, ['Same dent']]]);
  });
  it('survives a reply that is not a list', () => {
    expect(cleanRanking({ error: 1 }, [candidate('a')])).toEqual([]);
  });
  it('replaces unknown categories and colours', () => {
    expect(cleanPhoto({ title: ' Mug ', category: 'weapons', colour: 'mauve', sensitive: 'yes' })).toEqual({
      title: 'Mug', category: 'other', colour: '', brand: '', description: '', sensitive: false,
    });
  });
  it('treats "any" and malformed dates as no filter', () => {
    expect(cleanFilters({ keywords: 'umbrella', kind: 'any', category: 'any', colour: 'black', since: 'last week' })).toMatchObject({
      text: 'umbrella', kind: '', category: '', colour: 'black', since: '',
    });
  });
});
