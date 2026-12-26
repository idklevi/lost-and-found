import { useState } from 'react';
import { CATEGORIES } from '../lib/types';
import { findMatches } from '../lib/match';
import { Picture } from '../ui/Art';
import { Empty, Kind, Loading, Meter, day } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { Link, isUnread, useAction, useApp } from '../ui/context';

export function Mine() {
  const { store, listings, claims, error, user, ready, toast, openSignIn } = useApp();
  const [busy, run] = useAction();
  const [done, setDone] = useState(false);
  if (error && !listings) return <Empty title="Your items did not load"><p>{error}</p></Empty>;
  if (!ready || !listings) return <Loading />;
  if (!user) return <Empty title="Sign in to see your items" art="bags"><button className="btn accent" onClick={openSignIn}>Sign in</button></Empty>;
  const mine = listings.filter((l) => l.ownerId === user.id);
  if (!mine.length) {
    return (
      <Empty title="Nothing reported yet">
        <p>Things you lose or find will show here, with any matches.</p>
        <Link className="btn accent" to="/report">Report an item</Link>
      </Empty>
    );
  }
  const open = mine.filter((l) => l.status === 'open');
  const shown = mine.filter((l) => (l.status === 'resolved') === done);
  const matches = open.flatMap((l) => findMatches(l, listings, undefined, 3).map((m) => ({ ...m, mine: l }))).sort((a, b) => b.score - a.score);
  const unread = (claims ?? []).filter((c) => isUnread(c, user.id)).length;
  const stats: [string, number, string, string, string][] = [
    ['Open listings', open.length, `${open.filter((l) => l.kind === 'lost').length} lost, ${open.filter((l) => l.kind === 'found').length} found`, 'Add one', '/report'],
    ['Possible matches', matches.length, matches[0] ? `Best ${matches[0].score}%` : 'None yet', 'Browse', '/browse'],
    ['Unread messages', unread, `${claims?.length ?? 0} conversation${claims?.length === 1 ? '' : 's'}`, 'Open', '/messages'],
    ['Returned', mine.length - open.length, 'All time', '', ''],
  ];
  return (
    <>
      <h1 className="sr">My items</h1>
      <div className="stats">
        {stats.map(([label, value, note, action, to]) => (
          <div key={label}>
            <p>{label}</p><strong>{value}</strong>
            <footer><span className="muted">{note}</span>{to && <Link to={to}>{action} <Icon name="next" /></Link>}</footer>
          </div>
        ))}
      </div>
      <div className="panes">
        <section>
          <h2>My listings</h2>
          <div className="toolbar">
            <div className="pills" role="group" aria-label="Status">
              <button aria-pressed={!done} onClick={() => setDone(false)}>Open <small>{open.length}</small></button>
              <button aria-pressed={done} onClick={() => setDone(true)}>Returned <small>{mine.length - open.length}</small></button>
            </div>
            <Link className="btn primary" to="/report"><Icon name="plus" />New</Link>
          </div>
          {!shown.length && <p className="muted nomatch">{done ? 'Nothing has been returned yet.' : 'Nothing open. Everything you reported is back with its owner.'}</p>}
          {shown.map((l) => (
            <article key={l.id} className="listing">
              <Link to={`/item/${l.id}`} className="mine-item">
                <Picture listing={l} />
                <span><strong>{l.title}</strong><span className="muted small">{[CATEGORIES[l.category] ?? 'Other', l.colour && l.colour[0]!.toUpperCase() + l.colour.slice(1), l.brand].filter(Boolean).join(' • ')}</span><span className="small at"><Icon name="pin" />{l.location}</span></span>
              </Link>
              <div className="state"><Kind listing={l} /><span className="muted small">{day(l.date)}</span></div>
              <button className="btn" disabled={busy} onClick={() => run(async () => {
                await store.setListingStatus(l.id, l.status === 'open' ? 'resolved' : 'open');
                toast(l.status === 'open' ? 'Marked as returned.' : 'Listing reopened.');
              })}>{l.status === 'open' ? 'Mark returned' : 'Reopen'}</button>
            </article>
          ))}
        </section>
        <section>
          <h2>Best matches</h2>
          {matches.length ? matches.slice(0, 6).map((m) => (
            <Link key={m.mine.id + m.listing.id} to={`/item/${m.listing.id}`} className="best">
              <Picture listing={m.listing} />
              <span><strong>{m.listing.title}</strong><span className="muted small">for {m.mine.title}</span></span>
              <Meter score={m.score} />
            </Link>
          )) : <p className="muted">Still looking. Matches will appear here.</p>}
        </section>
      </div>
    </>
  );
}
