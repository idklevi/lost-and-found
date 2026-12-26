import type { ReactNode } from 'react';
import { CATEGORIES, type Category, type Listing } from '../lib/types';
import type { Match } from '../lib/match';
import { Art, Picture, categoryArt } from './Art';
import { Link } from './context';

/** Built from parts: parsing the string directly would read it as UTC and can shift the day. */
function parse(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y!, m! - 1, d);
}
export const daysSince = (date: string) => Math.round((new Date().setHours(0, 0, 0, 0) - parse(date).getTime()) / 86_400_000);

export function day(date: string): string {
  const when = parse(date);
  const now = new Date();
  const gap = daysSince(date);
  if (gap === 0) return 'Today';
  if (gap === 1) return 'Yesterday';
  if (gap > 1 && gap < 7) return `${gap} days ago`;
  return when.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: when.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}

export function ago(ms: number): string {
  const mins = Math.round((Date.now() - ms) / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  if (mins < 1440) return `${Math.round(mins / 60)} h ago`;
  return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function Kind({ listing }: { listing: Pick<Listing, 'kind' | 'status'> }) {
  if (listing.status === 'resolved') return <span className="kind done">Returned</span>;
  return <span className={`kind ${listing.kind}`}>{listing.kind === 'lost' ? 'Lost' : 'Found'}</span>;
}

type CardListing = Pick<Listing, 'kind' | 'status' | 'title' | 'category' | 'colour' | 'thumb' | 'location' | 'date'>;

export function CardFace({ listing, match }: { listing: CardListing; match?: Match }) {
  return (
    <>
      <Picture listing={listing} />
      <div className="card-line"><h3>{listing.title}</h3><Kind listing={listing} /></div>
      <p>{listing.location}<i>•</i>{day(listing.date)}</p>
      {match && <Meter score={match.score} />}
      {match && <p className="why">{match.reasons.map((r, i) => (i ? r.toLowerCase() : r)).join(', ')}</p>}
    </>
  );
}

export function Meter({ score }: { score: number }) {
  return <div className="meter"><span style={{ width: `${score}%` }} /><strong>{score}%</strong></div>;
}

export function Card({ listing, match }: { listing: Listing; match?: Match }) {
  return (
    <Link to={`/item/${listing.id}`} className="card" data-done={listing.status === 'resolved' ? '' : undefined}>
      <CardFace listing={listing} match={match} />
    </Link>
  );
}

export function Avatar({ name }: { name: string }) {
  return <span className="avatar" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>;
}

export function Empty({ title, art = 'other', children }: { title: string; art?: Category; children?: ReactNode }) {
  return <div className="empty"><Art of={categoryArt(art)} /><h2>{title}</h2>{children}</div>;
}

export const Loading = () => <div className="ghost tall" aria-busy="true" />;
export const categories = Object.keys(CATEGORIES) as Category[];
