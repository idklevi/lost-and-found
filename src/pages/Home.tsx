import { useMemo, useRef, useState } from 'react';
import { findMatches } from '../lib/match';
import { CATEGORIES } from '../lib/types';
import { Picture, categoryArt } from '../ui/Art';
import { Card, Empty, categories } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { Select } from '../ui/Select';
import { Link, go, isUnread, useApp } from '../ui/context';

export function Home() {
  const { listings, claims, error, user, store } = useApp();
  const [text, setText] = useState('');
  const [category, setCategory] = useState('');
  const [kind, setKind] = useState('');
  const rail = useRef<HTMLDivElement>(null);
  const open = useMemo(() => (listings ?? []).filter((l) => l.status === 'open'), [listings]);
  const matches = useMemo(() => open.filter((l) => l.ownerId === user?.id).reduce((n, l) => n + findMatches(l, open).length, 0), [open, user]);
  const unread = user ? (claims ?? []).filter((c) => isUnread(c, user.id)).length : 0;
  const slide = (by: number) => rail.current?.scrollBy({ left: by * rail.current.clientWidth * 0.8, behavior: 'smooth' });

  const cards: [string, string, string, number | string, string][] = [
    ['Lost something?', 'Describe it once. We compare it with everything handed in.', 'Found items waiting', open.filter((l) => l.kind === 'found').length, '/report?kind=lost'],
    ['Found something?', 'Post it in a minute. The owner has to prove it is theirs.', 'People still looking', open.filter((l) => l.kind === 'lost').length, '/report?kind=found'],
    ['Your matches', 'Listings that look like the things you reported.', 'Possible matches', matches, '/mine'],
    ['Your messages', 'Agree on where to meet. Your email stays private.', 'Unread', unread, '/messages'],
  ];

  return (
    <>
      <section className="hero">
        <img src="/hero.svg" alt="" />
        <div>
          <h1>Keys. Bags. Phones. Found.</h1>
          <form
            className="finder" role="search"
            onSubmit={(e) => {
              e.preventDefault();
              const query = new URLSearchParams(Object.entries({ q: text.trim(), category, kind }).filter(([, v]) => v));
              go(`/browse?${query}`);
            }}
          >
            <input type="search" aria-label="Search listings" value={text} maxLength={300} placeholder={store.ai ? 'Black umbrella, last week' : 'Item, brand or place'} onChange={(e) => setText(e.target.value)} />
            <Select label="Type" value={category} onChange={setCategory} options={[{ value: '', label: 'Any type' }, ...categories.map((c) => ({ value: c, label: CATEGORIES[c] }))]} />
            <Select label="Lost or found" value={kind} onChange={setKind} options={[{ value: '', label: 'Lost or found' }, { value: 'found', label: 'Found' }, { value: 'lost', label: 'Lost' }]} />
            <button>Find</button>
          </form>
          <p><Icon name="pin" />{listings ? `${open.length} open listings on campus` : 'On campus'}</p>
        </div>
      </section>

      <div className="wrap home">
        <section>
          <h2>Start here</h2>
          <div className="promos">
            {cards.map(([title, body, label, value, to]) => (
              <Link key={title} to={to}>
                <h3>{title}</h3><p>{body}</p>
                <span className="muted small">{label}</span><strong>{listings ? value : '–'}</strong><Icon name="next" />
              </Link>
            ))}
          </div>
        </section>

        <section>
          <div className="section-head">
            <h2>Browse by type</h2>
            <div className="arrows">
              <button aria-label="Previous types" onClick={() => slide(-1)}><Icon name="prev" /></button>
              <button aria-label="More types" onClick={() => slide(1)}><Icon name="next" /></button>
            </div>
          </div>
          <div className="rail" ref={rail}>
            {categories.map((c, i) => (
              <Link key={c} to={`/browse?category=${c}`} data-tone={i % 3}>
                <Picture listing={categoryArt(c)} />
                <span><strong>{CATEGORIES[c]}</strong><span className="muted">{open.filter((l) => l.category === c).length} open</span></span>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <div className="section-head"><h2>Just added</h2><Link className="under-link" to="/browse">See all listings</Link></div>
          {error ? <Empty title="Listings did not load"><p>{error}</p><button className="btn" onClick={() => location.reload()}>Try again</button></Empty>
            : !listings ? <div className="grid" aria-busy="true">{[1, 2, 3].map((n) => <div key={n} className="ghost" />)}</div>
            : open.length ? <div className="grid">{[...open].sort((a, b) => b.createdAt - a.createdAt).slice(0, 6).map((l) => <Card key={l.id} listing={l} />)}</div>
            : <Empty title="No listings yet"><p>Be the first to report something you lost or found.</p></Empty>}
        </section>
      </div>
    </>
  );
}
