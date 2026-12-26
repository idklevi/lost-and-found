import type { Listing } from './types';

const STOP = new Set(
  'a an and the of in on at to my is it its was were with for from near by i lost found item left some have has had this that or side inside front back around'.split(' '),
);

/** Words people use interchangeably. Each row collapses to its first entry. */
const SYNONYMS = [
  'phone iphone smartphone mobile cellphone handset',
  'laptop macbook notebook-computer chromebook',
  'earbuds airpods earphones headphones headset buds',
  'bag backpack rucksack tote satchel knapsack',
  'wallet purse billfold cardholder',
  'bottle flask tumbler hydroflask thermos',
  'glasses spectacles sunglasses eyeglasses',
  'jacket coat hoodie sweatshirt jumper sweater',
  'key keyring keychain fob',
  'charger adapter cable',
  'card id idcard',
  'umbrella brolly',
  'grey gray',
  'library lib',
  'cafeteria canteen cafe',
  'gym gymnasium',
];
const CANON = new Map(SYNONYMS.flatMap((row) => {
  const words = row.split(' ');
  return words.map((w) => [w, words[0]!] as const);
}));

function stem(word: string): string {
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

function words(text: string): string[] {
  return (text.toLowerCase().normalize('NFKD').replace(/\p{Mn}/gu, '').match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])
    .filter((w) => !STOP.has(w) && (w.length > 1 || /\d/.test(w)));
}

const canonical = (w: string) => CANON.get(w) ?? CANON.get(stem(w)) ?? stem(w);

export function tokens(text: string): string[] {
  return words(text).map(canonical);
}

function overlap(a: string, b: string): number {
  const x = new Set(tokens(a));
  const y = new Set(tokens(b));
  if (!x.size || !y.size) return 0;
  let shared = 0;
  for (const w of x) if (y.has(w)) shared++;
  return shared / Math.min(x.size, y.size);
}

const DAY = 86_400_000;

export interface Match {
  listing: Listing;
  /** 0 to 100. */
  score: number;
  reasons: string[];
}

/** Scores how plausibly a lost and a found listing describe the same object. */
export function scorePair(a: Listing, b: Listing): Match {
  const reasons: string[] = [];
  const title = overlap(a.title, b.title);
  const detail = overlap(`${a.title} ${a.brand} ${a.description}`, `${b.title} ${b.brand} ${b.description}`);
  const place = overlap(a.location, b.location);
  let score = title * 34 + detail * 22 + place * 12;

  if (title >= 0.5) reasons.push('Similar name');
  if (a.category === b.category) {
    score += 14;
    reasons.push('Same category');
  } else {
    score -= 12;
  }
  if (a.colour && b.colour) {
    if (a.colour === b.colour) {
      score += 8;
      reasons.push('Same colour');
    } else if (a.colour !== 'multicolour' && b.colour !== 'multicolour') {
      score -= 10;
    }
  }
  if (a.brand && b.brand) {
    if (overlap(a.brand, b.brand) > 0) {
      score += 6;
      reasons.push('Same brand');
    } else {
      score -= 8;
    }
  }
  if (place >= 0.5) reasons.push('Same area');

  const lost = a.kind === 'lost' ? a : b;
  const found = a.kind === 'lost' ? b : a;
  const gap = (Date.parse(found.date) - Date.parse(lost.date)) / DAY;
  if (gap < -7) {
    score -= 30; // Picked up well before it went missing.
  } else if (gap < -2) {
    score -= 4; // Plausible: people often notice a few days late.
  } else if (gap <= 14) {
    score += 6;
    reasons.push(Math.abs(gap) <= 1 ? 'About the same day' : 'Within two weeks');
  } else if (gap > 60) {
    score -= 8;
  }
  return { listing: b, score: Math.round(Math.max(0, Math.min(100, score))), reasons };
}

export const MATCH_THRESHOLD = 45;

export function findMatches(target: Listing, all: Listing[], min = MATCH_THRESHOLD, limit = 6): Match[] {
  return all
    .filter((l) => l.kind !== target.kind && l.status === 'open' && l.ownerId !== target.ownerId)
    .map((l) => scorePair(target, l))
    .filter((m) => m.score >= min)
    .sort((x, y) => y.score - x.score || y.listing.createdAt - x.listing.createdAt)
    .slice(0, limit);
}

export interface Filters {
  text: string;
  kind: '' | Listing['kind'];
  category: string;
  colour: string;
  /** YYYY-MM-DD, inclusive. */
  since: string;
  showResolved: boolean;
}

export const NO_FILTERS: Filters = { text: '', kind: '', category: '', colour: '', since: '', showResolved: false };

/** Every search word has to match somewhere; title hits rank first. */
export function search(all: Listing[], f: Filters): Listing[] {
  const wanted = words(f.text);
  const ranked: { listing: Listing; rank: number }[] = [];
  for (const l of all) {
    if (!f.showResolved && l.status !== 'open') continue;
    if (f.kind && l.kind !== f.kind) continue;
    if (f.category && l.category !== f.category) continue;
    if (f.colour && l.colour !== f.colour) continue;
    if (f.since && l.date < f.since) continue;
    // Typed words match as written, so results stay put mid-word, or through a synonym.
    const matcher = (text: string) => {
      const plain = words(text);
      const same = new Set(plain.map(canonical));
      return (w: string) => same.has(canonical(w)) || plain.some((t) => t.startsWith(w));
    };
    const inTitle = matcher(l.title);
    const inRest = matcher(`${l.brand} ${l.colour} ${l.category} ${l.location} ${l.description}`);
    let rank = 0;
    const hit = wanted.every((w) => {
      if (inTitle(w)) rank += 2;
      else if (inRest(w)) rank += 1;
      else return false;
      return true;
    });
    if (hit) ranked.push({ listing: l, rank });
  }
  return ranked.sort((a, b) => b.rank - a.rank || b.listing.createdAt - a.listing.createdAt).map((r) => r.listing);
}
