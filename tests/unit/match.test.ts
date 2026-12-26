import { describe, expect, it } from 'vitest';
import { NO_FILTERS, findMatches, scorePair, search, tokens } from '../../src/lib/match';
import type { Listing } from '../../src/lib/types';

let n = 0;
const item = (over: Partial<Listing>): Listing => ({
  id: `i${++n}`, kind: 'lost', title: 'Navy Nike backpack', category: 'bags', colour: 'blue', brand: 'Nike',
  description: 'Laptop sleeve, cat keychain on the zip', location: 'Main library 2nd floor', date: '2026-03-10',
  ownerId: 'a', ownerName: 'A', thumb: '', status: 'open', createdAt: n, ...over,
});

describe('matching', () => {
  const lost = item({});
  const same = item({ kind: 'found', ownerId: 'b', title: 'Blue Nike rucksack', description: 'Textbooks, keychain on zip', location: 'Library', date: '2026-03-11' });

  it('links different words for the same object', () => {
    expect(scorePair(lost, same).score).toBeGreaterThan(65);
    expect(scorePair(lost, same).reasons).toContain('Same area');
  });
  it('gives the same score in both directions', () => {
    expect(scorePair(lost, same).score).toBe(scorePair(same, lost).score);
  });
  it('rejects unrelated items', () => {
    const keys = item({ kind: 'found', ownerId: 'b', title: 'Three keys', category: 'keys', colour: 'silver', brand: '', description: 'On a ring', location: 'Gym' });
    expect(findMatches(lost, [keys])).toEqual([]);
  });
  it('penalises something found well before it was lost', () => {
    expect(scorePair(lost, { ...same, date: '2026-02-01' }).score).toBeLessThan(scorePair(lost, same).score - 25);
  });
  it('never returns the same kind, own listings, returned ones or itself', () => {
    const all = [lost, item({ ownerId: 'b' }), { ...same, ownerId: 'a' }, { ...same, status: 'resolved' as const }];
    expect(findMatches(lost, all)).toEqual([]);
  });
});

describe('search', () => {
  const all = [item({ title: 'Black iPhone 13', category: 'electronics', colour: 'black', brand: 'Apple' }), item({}), item({ title: 'Red scarf', status: 'resolved', brand: '' })];
  const titles = (f: object) => search(all, { ...NO_FILTERS, ...f }).map((l) => l.title);
  it('finds by synonym and by partial word', () => {
    expect(titles({ text: 'smartphone' })).toEqual(['Black iPhone 13']);
    expect(titles({ text: 'backp' })).toEqual(['Navy Nike backpack']);
  });
  it('needs every word to match', () => {
    expect(titles({ text: 'nike phone' })).toEqual([]);
  });
  it('hides returned items unless asked', () => {
    expect(titles({ text: 'scarf' })).toEqual([]);
    expect(titles({ text: 'scarf', showResolved: true })).toEqual(['Red scarf']);
  });
  it('handles accents and other scripts', () => {
    expect(tokens('Café')).toEqual(tokens('cafe'));
    expect(tokens('नीला बैग').length).toBe(2);
  });
});
