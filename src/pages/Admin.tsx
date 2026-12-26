import { useEffect, useState } from 'react';
import type { Flag } from '../lib/types';
import { Picture } from '../ui/Art';
import { Empty, Kind, Loading, ago } from '../ui/bits';
import { Link, useAction, useApp, useListing } from '../ui/context';

export function Admin() {
  const { store, admin } = useApp();
  const [flags, setFlags] = useState<Flag[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => (admin ? store.onFlags(setFlags, setError) : undefined), [store, admin]);

  if (!admin) return <Empty title="Moderators only" />;
  if (error) return <Empty title="Reports did not load"><p>{error}</p></Empty>;
  if (!flags) return <Loading />;
  if (!flags.length) return <Empty title="Nothing to review"><p>Reported listings will show here.</p></Empty>;
  return (
    <>
      <h1>Reported listings</h1>
      {flags.map((f) => <Row key={f.id} flag={f} />)}
    </>
  );
}

function Row({ flag }: { flag: Flag }) {
  const { store, ask } = useApp();
  const listing = useListing(flag.listingId);
  const [busy, run] = useAction();
  return (
    <section className="mine">
      {listing ? <Link to={`/item/${listing.id}`} className="mine-item"><Picture listing={listing} /><span><Kind listing={listing} /><strong>{listing.title}</strong><span className="muted small">Posted by {listing.ownerName}</span></span></Link> : <p className="muted">{listing === null ? 'Listing already removed.' : 'Loading…'}</p>}
      <div>
        <p className="desc">{flag.reason}</p>
        <p className="muted small">{ago(flag.createdAt)}</p>
        <div className="row">
          {listing && <button className="btn danger" disabled={busy} onClick={async () => {
            if (await ask({ title: `Delete "${listing.title}"?`, body: 'This cannot be undone.', yes: 'Delete', danger: true }) !== null) run(async () => { await store.deleteListing(listing.id); await store.dismissFlag(flag.id); });
          }}>Delete listing</button>}
          <button className="btn" disabled={busy} onClick={() => run(() => store.dismissFlag(flag.id))}>Dismiss</button>
        </div>
      </div>
    </section>
  );
}
