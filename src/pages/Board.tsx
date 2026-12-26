import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { CATEGORIES, COLOURS, type Listing } from '../lib/types';
import { NO_FILTERS, search, type Filters } from '../lib/match';
import { SWATCH } from '../ui/Art';
import { Card, Empty, categories } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { Select } from '../ui/Select';
import { Link, useAction, useApp } from '../ui/context';

const PAGE = 24;
const DAYS = 30;
const iso = (back: number) => new Date(Date.now() - back * 86_400_000).toLocaleDateString('en-CA');

/** Reads the search the front page put in the address. */
function fromAddress(): Filters {
  const p = new URLSearchParams(location.search);
  const kind = p.get('kind');
  const category = p.get('category') ?? '';
  return {
    ...NO_FILTERS, text: (p.get('q') ?? '').slice(0, 300),
    kind: kind === 'lost' || kind === 'found' ? kind : '', category: category in CATEGORIES ? category : '',
  };
}

export function Board() {
  const { listings, error, user, ready, store, requireUser } = useApp();
  const [start] = useState(fromAddress);
  // Types are held apart from the other filters so several can be ticked at once.
  const [filters, setFilters] = useState<Filters>({ ...start, category: '' });
  const [types, setTypes] = useState<string[]>(start.category ? [start.category] : []);
  const [until, setUntil] = useState('');
  const [oldest, setOldest] = useState(false);
  const [rows, setRows] = useState(false);
  const [more, setMore] = useState(false);
  const [count, setCount] = useState(PAGE);
  const [busy, run] = useAction();
  const set = (patch: Partial<Filters>) => { setCount(PAGE); setFilters((f) => ({ ...f, ...patch })); };
  const reset = () => { setCount(PAGE); setFilters(NO_FILTERS); setTypes([]); setUntil(''); };

  const deferred = useDeferredValue(filters);
  const anyDay = useMemo(
    () => search(listings ?? [], { ...deferred, since: '' }).filter((l) => !types.length || types.includes(l.category)),
    [listings, deferred, types],
  );
  const shown = useMemo(() => {
    const hits = anyDay.filter((l) => l.date >= deferred.since && (!until || l.date <= until));
    // With words typed, search() has already put the best hits first.
    if (deferred.text.trim() && !oldest) return hits;
    return [...hits].sort((a, b) => (oldest ? 1 : -1) * (a.date.localeCompare(b.date) || a.createdAt - b.createdAt));
  }, [anyDay, deferred, until, oldest]);
  const open = useMemo(() => (listings ?? []).filter((l) => l.status === 'open'), [listings]);
  const active = types.length + [filters.kind, filters.colour, filters.since, until, filters.showResolved].filter(Boolean).length;

  /** Lets Gemini turn a full sentence into filters. Short searches stay local. */
  const understand = (text: string) => {
    const { ai } = store;
    if (!ai || text.trim().split(/\s+/).length < 3) return;
    run(async () => {
      const { category, ...rest } = await ai.parseSearch(text);
      setFilters({ ...rest, category: '' });
      setTypes(category ? [category] : []);
    });
  };
  useEffect(() => {
    if (ready && user && start.text) understand(start.text);
    // Only for the search that came with the address.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  return (
    <div className="browse">
      <h1 className="sr">Browse listings</h1>
      <button className="btn filter-btn" aria-expanded={more} aria-controls="filters" onClick={() => setMore(!more)}>
        <Icon name="filter" /> Filters{active > 0 && <span className="count">{active}</span>}
      </button>
      <aside className="filters" id="filters" data-open={more ? '' : undefined} aria-label="Filters">
        <div className="segments" role="group" aria-label="Lost or found">
          {([['', 'All'], ['found', 'Found'], ['lost', 'Lost']] as const).map(([value, label]) => (
            <button key={value} aria-pressed={filters.kind === value} onClick={() => set({ kind: value })}>{label}</button>
          ))}
        </div>
        <fieldset>
          <legend>Item type</legend>
          {categories.map((c) => (
            <label key={c} className="tick">
              <input type="checkbox" checked={types.includes(c)} onChange={() => { setCount(PAGE); setTypes((t) => (t.includes(c) ? t.filter((x) => x !== c) : [...t, c])); }} />
              {CATEGORIES[c]}{listings && <small>{open.filter((l) => l.category === c).length}</small>}
            </label>
          ))}
        </fieldset>
        <When listings={anyDay} since={filters.since} until={until} onSince={(since) => set({ since })} onUntil={(v) => { setCount(PAGE); setUntil(v); }} />
        <fieldset>
          <legend>Colour</legend>
          <div className="swatches">
            {COLOURS.map((c) => (
              <button key={c} className={`swatch ${c}`} style={{ background: c === 'multicolour' ? undefined : SWATCH[c] }} aria-pressed={filters.colour === c}
                aria-label={c} title={c} onClick={() => set({ colour: filters.colour === c ? '' : c })} />
            ))}
          </div>
        </fieldset>
        <label className="tick"><input id="returned" type="checkbox" checked={filters.showResolved} onChange={(e) => set({ showResolved: e.target.checked })} />Include returned items</label>
        {active > 0 && <button className="btn" onClick={reset}>Clear filters</button>}
      </aside>

      <section aria-label="Listings">
        <div className="plan">
          <form role="search" onSubmit={(e) => { e.preventDefault(); if (store.ai && filters.text.trim().split(/\s+/).length >= 3 && requireUser()) understand(filters.text); }}>
            <Icon name="search" />
            <input id="search" type="search" aria-label="Search listings" value={filters.text} maxLength={300} placeholder="Item, brand or place" onChange={(e) => set({ text: e.target.value })} />
            {store.ai && <button className="btn primary" disabled={busy}>{busy ? 'Reading…' : 'Search'}</button>}
          </form>
          <Link className="btn primary" to="/report?kind=lost">Not here? Report it lost</Link>
        </div>
        <div className="toolbar">
          <div className="sort"><span aria-hidden="true">Sort by:</span>
            <Select label="Sort by" value={oldest ? 'old' : 'new'} onChange={(v) => setOldest(v === 'old')} options={[{ value: 'new', label: 'Newest' }, { value: 'old', label: 'Oldest' }]} />
          </div>
          <p className="muted" role="status">{listings && !error ? `${shown.length} ${shown.length === 1 ? 'listing' : 'listings'}` : ''}</p>
          <div className="views" role="group" aria-label="Layout">
            <button aria-label="List" aria-pressed={rows} onClick={() => setRows(true)}><Icon name="rows" /></button>
            <button aria-label="Grid" aria-pressed={!rows} onClick={() => setRows(false)}><Icon name="list" /></button>
          </div>
        </div>

        {error ? (
          <Empty title="Listings did not load"><p>{error}</p><button className="btn" onClick={() => location.reload()}>Try again</button></Empty>
        ) : !listings ? (
          <div className="grid" aria-busy="true">{[1, 2, 3, 4, 5, 6].map((n) => <div key={n} className="ghost" />)}</div>
        ) : shown.length ? (
          <>
            <div className={rows ? 'grid as-rows' : 'grid'}>{shown.slice(0, count).map((l) => <Card key={l.id} listing={l} />)}</div>
            {shown.length > count && <p className="row center"><button className="btn" onClick={() => setCount(count + PAGE)}>Show more</button></p>}
          </>
        ) : active > 0 || filters.text ? (
          <Empty title="Nothing like that yet" art={categories.find((c) => c === types[0])}>
            <p>Report it, and matches will show up when someone hands it in.</p>
            <Link className="btn primary" to="/report?kind=lost">Report it lost</Link>
          </Empty>
        ) : (
          <Empty title="No listings yet"><p>Be the first to report something you lost or found.</p></Empty>
        )}
      </section>
    </div>
  );
}

/** Listings per day for the last month. Dragging the handle sets the earliest date. */
function When({ listings, since, until, onSince, onUntil }: { listings: Listing[]; since: string; until: string; onSince: (v: string) => void; onUntil: (v: string) => void }) {
  const days = Array.from({ length: DAYS }, (_, i) => iso(DAYS - 1 - i));
  const counts = days.map((d) => listings.filter((l) => l.date === d).length);
  const top = Math.max(1, ...counts);
  const from = since ? days.findIndex((d) => d >= since) : 0;
  return (
    <fieldset className="when-filter">
      <legend>Date</legend>
      <div className="bars" aria-hidden="true">
        {counts.map((n, i) => <i key={days[i]} style={{ height: `${n ? 25 + (75 * n) / top : 5}%` }} data-in={days[i]! >= since && (!until || days[i]! <= until) ? '' : undefined} />)}
      </div>
      <input
        type="range" min={0} max={DAYS - 1} value={from < 0 ? DAYS - 1 : from} aria-label="Earliest date" aria-valuetext={since || 'Any time'}
        onChange={(e) => onSince(+e.target.value ? days[+e.target.value]! : '')}
      />
      <div className="pair">
        <label>From<input id="since" type="date" value={since} max={until || iso(0)} onChange={(e) => onSince(e.target.value)} /></label>
        <label>To<input id="until" type="date" value={until} min={since || undefined} max={iso(0)} onChange={(e) => onUntil(e.target.value)} /></label>
      </div>
    </fieldset>
  );
}
