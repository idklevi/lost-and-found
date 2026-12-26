import { useEffect, useMemo, useState } from 'react';
import { CATEGORIES, LIMITS, type Listing } from '../lib/types';
import { findMatches, type Match } from '../lib/match';
import { claimIdFor } from '../store/store';
import { Picture } from '../ui/Art';
import { Avatar, Card, Empty, Kind, Loading, daysSince } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { Verify } from '../ui/Verify';
import { Link, go, useAction, useApp, useListing } from '../ui/context';

export function Item({ id }: { id: string }) {
  const { error } = useApp();
  const listing = useListing(id);
  if (error && !listing) return <Empty title="This listing did not load"><p>{error}</p></Empty>;
  if (listing === undefined) return <Loading />;
  if (!listing) return <Empty title="This listing is gone"><p>It may have been removed by the person who posted it.</p><Link className="btn" to="/browse">Back to listings</Link></Empty>;
  return <Detail key={id} listing={listing} />;
}

function Detail({ listing }: { listing: Listing }) {
  const { store, user, admin, listings, claims, toast, ask, requireUser } = useApp();
  const [photo, setPhoto] = useState(listing.thumb);
  const [secret, setSecret] = useState('');
  // Kept here so the text survives if the server turns the claim down.
  const [text, setText] = useState('');
  const [busy, run] = useAction();
  const mine = user?.id === listing.ownerId;
  const claimed = user && claims?.find((c) => c.id === claimIdFor(listing.id, user.id));

  useEffect(() => {
    let live = true;
    if (listing.thumb) store.getPhoto(listing.id).then((p) => live && p && setPhoto(p), console.error);
    return () => { live = false; };
  }, [store, listing.id, listing.thumb]);

  useEffect(() => {
    let live = true;
    setSecret('');
    if (mine && listing.kind === 'found') store.getSecret(listing.id).then((s) => live && setSecret(s), console.error);
    return () => { live = false; };
  }, [store, listing.id, listing.kind, mine]);

  const best = useMemo(() => (listing.status === 'open' ? findMatches(listing, listings ?? []) : []), [listing, listings]);
  const age = Math.max(0, daysSince(listing.date));
  const reveal = (sel: string) => document.querySelector(sel)?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  return (
    <>
      <article className="detail">
        <div className="gallery" data-solo={best.length ? undefined : ''}>
          <Picture listing={listing} src={photo} alt={listing.title} />
          {best[0] && (
            <>
              <Link to={`/item/${best[0].listing.id}`} className="tile" aria-label={`Closest match: ${best[0].listing.title}, ${best[0].score}%`}>
                <Picture listing={best[0].listing} /><span className="tag">Closest match, {best[0].score}%</span>
              </Link>
              <button className="bar-btn" onClick={() => reveal('.matches')}>Show all matches <span>{best.length}</span></button>
            </>
          )}
        </div>
        <div className="under">
          <Link to="/browse"><Icon name="prev" /> All items</Link>
          <span><Icon name="pin" /> {listing.location}</span>
        </div>

        <div className="lead">
          <Kind listing={listing} />
          <h1>{listing.title}</h1>
          <div className="contact">
            <Avatar name={listing.ownerName} />
            <span><span className="muted small">{listing.kind === 'lost' ? 'Lost by' : 'Found by'}</span><strong>{listing.ownerName}{mine && ' (you)'}</strong></span>
            {mine ? (
              <button className="btn primary" disabled={busy} onClick={() => run(async () => {
                const next = listing.status === 'open' ? 'resolved' : 'open';
                await store.setListingStatus(listing.id, next);
                toast(next === 'resolved' ? 'Marked as returned.' : 'Listing reopened.');
              })}>{listing.status === 'open' ? 'Mark as returned' : 'Reopen listing'}</button>
            ) : claimed ? (
              <Link className="btn primary" to={`/messages/${claimed.id}`}>Open conversation</Link>
            ) : listing.status === 'open' && (
              <button className="btn primary" onClick={() => { reveal('.claim'); document.querySelector<HTMLElement>('.claim textarea')?.focus({ preventScroll: true }); }}>
                {listing.kind === 'found' ? 'This is mine' : 'I found this'}
              </button>
            )}
          </div>
          {mine && secret && <p className="secret"><Icon name="lock" /><span><strong>Your private check:</strong> {secret}</span></p>}
          <div className="row quiet">
            {(mine || admin) && <Remove listing={listing} />}
            {!mine && (
              <button className="link" disabled={busy} onClick={async () => {
                if (!requireUser()) return;
                if (!user!.verified) return toast('Confirm your email before reporting a listing.');
                const reason = await ask({ title: 'Report this listing', field: 'What is wrong with it?', yes: 'Send report' });
                if (reason) run(async () => { await store.flagListing(listing.id, reason); toast('Thanks. A moderator will look at it.'); });
              }}>Something wrong with this listing?</button>
            )}
          </div>
        </div>

        <div className="info">
          <dl className="figures">
            <div><dd>{age === 0 ? 'Today' : age}</dd><dt>{age === 0 ? listing.kind : `${age === 1 ? 'day' : 'days'} since ${listing.kind}`}</dt></div>
            <div><dd>{(CATEGORIES[listing.category] ?? 'Other').split(' & ')[0]}</dd><dt>type</dt></div>
            {listing.colour && <div><dd className="cap">{listing.colour}</dd><dt>colour</dt></div>}
            {listing.brand && <div><dd>{listing.brand}</dd><dt>brand</dt></div>}
          </dl>
          <p className="desc">{listing.description}</p>
          {!mine && !claimed && (listing.status === 'open'
            ? <ClaimForm listing={listing} text={text} setText={setText} />
            : <p className="muted">This item is back with its owner.</p>)}
        </div>
      </article>
      {listing.status === 'open' && <Matches listing={listing} mine={mine} />}
    </>
  );
}

function Remove({ listing }: { listing: Listing }) {
  const { store, toast, ask } = useApp();
  const [busy, run] = useAction();
  return (
    <button className="btn danger" disabled={busy} onClick={async () => {
      if (await ask({ title: `Delete "${listing.title}"?`, body: 'This cannot be undone.', yes: 'Delete', danger: true }) !== null) run(async () => {
        await store.deleteListing(listing.id);
        toast('Listing deleted.');
        go('/browse');
      });
    }}>Delete</button>
  );
}

function ClaimForm({ listing, text, setText }: { listing: Listing; text: string; setText: (text: string) => void }) {
  const { store, user, toast, requireUser } = useApp();
  const [busy, run] = useAction();
  const found = listing.kind === 'found';
  if (user && !user.verified) return <Verify />;
  return (
    <form className="claim stack" onSubmit={(e) => {
      e.preventDefault();
      if (!requireUser()) return;
      run(async () => {
        if (!text.trim()) throw new Error('Write a short message first.');
        const id = await store.createClaim(listing, user!.name.slice(0, LIMITS.name), text.trim());
        toast('Message sent.');
        go(`/messages/${id}`);
      });
    }}>
      <h2>{found ? 'Is this yours?' : 'Have you found it?'}</h2>
      <label>{found ? 'Prove it with a detail' : 'Tell the owner where it is'}
        <textarea rows={3} required maxLength={LIMITS.message} value={text} onChange={(e) => setText(e.target.value)}
          placeholder={found ? 'Describe something that is not in the listing, so they know it is yours.' : 'Say where it is and how they can collect it.'} />
      </label>
      <button className="btn accent big" disabled={busy}>{found ? 'Claim this item' : 'Tell the owner'}</button>
      <span className="small"><Icon name="lock" /> Your email address stays private.</span>
    </form>
  );
}

function Matches({ listing, mine }: { listing: Listing; mine: boolean }) {
  const { listings, store, requireUser } = useApp();
  const [ranked, setRanked] = useState<Match[] | null>(null);
  const [busy, run] = useAction();
  const local = useMemo(() => findMatches(listing, listings ?? []), [listing, listings]);
  // Gemini sees a wider net than the word matcher shows on its own.
  const wide = useMemo(() => findMatches(listing, listings ?? [], 12, 12), [listing, listings]);
  const open = new Set((listings ?? []).filter((l) => l.status === 'open').map((l) => l.id));
  const shown = (ranked ?? local).filter((m) => open.has(m.listing.id));
  const { ai } = store;

  return (
    <section className="matches">
      <div className="section-head">
        <h2>Possible matches</h2>
        {ai && wide.length > 0 && (
          <button className="btn" disabled={busy} onClick={() => requireUser() && run(async () => setRanked(await ai.rankMatches(listing, wide)))}>
            <Icon name="spark" />{busy ? 'Comparing…' : ranked ? 'Compare again' : 'Compare with Gemini'}
          </button>
        )}
      </div>
      {shown.length ? (
        <div className="grid">{shown.map((m) => <Card key={m.listing.id} listing={m.listing} match={m} />)}</div>
      ) : (
        <p className="muted nomatch">
          {ranked ? 'Gemini compared the closest listings and none looked like the same item.' : `No likely matches yet.${mine ? ' New ones will show up here and on the front page.' : ''}`}
        </p>
      )}
    </section>
  );
}
