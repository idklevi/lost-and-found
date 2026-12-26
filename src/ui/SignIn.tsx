import { useEffect, useRef, useState } from 'react';
import { DEMO_USERS } from '../store/demo';
import { Icon } from './Icon';
import { Avatar } from './bits';
import { message, useApp } from './context';

type Mode = 'in' | 'new' | 'reset';

export function SignIn({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { store, toast } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<Mode>('in');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) { setError(''); setMode('in'); ref.current?.showModal(); } else ref.current?.close();
  }, [open]);

  async function attempt(work: () => Promise<void>, done?: string) {
    setBusy(true);
    setError('');
    try {
      await work();
      if (done) toast(done);
      onClose();
    } catch (err) {
      const text = message(err);
      if (text !== 'cancelled') setError(text);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="signin-title">
      <button className="x" type="button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
      {/* Unmounted while closed, so a shared computer never keeps a typed password. */}
      {!open ? null : store.mode === 'demo' ? (
        <>
          <h2 id="signin-title">Try it as</h2>
          <p className="muted">Demo people exist only in this browser. Switch between them to see both sides of a claim.</p>
          <div className="stack">
            {DEMO_USERS.map((u) => (
              <button key={u.id} className="persona" onClick={() => attempt(() => store.signInEmail(u.email, ''))}>
                <Avatar name={u.name} /><span><strong>{u.name}</strong><span className="muted small">{u.id === 'sam' ? 'Found a rucksack, and moderates the site' : 'Lost a backpack in the library'}</span></span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <h2 id="signin-title">{mode === 'in' ? 'Sign in' : mode === 'new' ? 'Create an account' : 'Reset your password'}</h2>
          {mode !== 'reset' && (
            <>
              <button className="btn wide" disabled={busy} onClick={() => attempt(store.signInGoogle)}>Continue with Google</button>
              <p className="or">or use your email</p>
            </>
          )}
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const get = (k: string) => String(f.get(k) ?? '');
              if (mode === 'in') attempt(() => store.signInEmail(get('email'), get('password')));
              else if (mode === 'new') attempt(() => store.register(get('name').trim(), get('email'), get('password')), 'Account created. Check your email for the confirmation link.');
              else attempt(() => store.resetPassword(get('email')), 'If that email has an account, a reset link is on its way.');
            }}
          >
            {mode === 'new' && <label>First name<input name="name" required maxLength={60} autoComplete="given-name" /></label>}
            <label>Email<input name="email" type="email" required autoComplete="email" /></label>
            {mode !== 'reset' && (
              <label>Password<input name="password" type="password" required minLength={6} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} /></label>
            )}
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn accent" disabled={busy}>{mode === 'in' ? 'Sign in' : mode === 'new' ? 'Create account' : 'Send reset link'}</button>
          </form>
          <p className="switches">
            {mode !== 'in' && <button className="link" onClick={() => setMode('in')}>Sign in</button>}
            {mode !== 'new' && <button className="link" onClick={() => setMode('new')}>Create an account</button>}
            {mode !== 'reset' && <button className="link" onClick={() => setMode('reset')}>Forgot password?</button>}
          </p>
        </>
      )}
    </dialog>
  );
}
