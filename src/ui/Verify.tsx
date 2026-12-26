import { useAction, useApp } from './context';
import { Empty } from './bits';

export function Verify() {
  const { store, user, toast } = useApp();
  const [busy, run] = useAction();
  return (
    <Empty title="Confirm your email first">
      <p>We sent a link to {user?.email}. Open it, then come back here.</p>
      <div className="row center">
        <button className="btn primary" disabled={busy} onClick={() => run(async () => { await store.refreshUser(); toast('Checked. If this page is still here, the link has not been opened yet.'); })}>I have confirmed it</button>
        <button className="btn" disabled={busy} onClick={() => run(async () => { await store.sendVerification(); toast('Link sent again.'); })}>Send it again</button>
      </div>
    </Empty>
  );
}
