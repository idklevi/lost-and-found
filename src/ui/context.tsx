import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type AnchorHTMLAttributes, type ReactNode } from 'react';
import { LIMITS, type Claim, type Listing, type User } from '../lib/types';
import type { Store } from '../store/store';

export function useRoute() {
  const [url, setUrl] = useState(() => location.pathname + location.search);
  useEffect(() => {
    const update = () => setUrl(location.pathname + location.search);
    addEventListener('popstate', update);
    return () => removeEventListener('popstate', update);
  }, []);
  return new URL(url, location.origin);
}

export function go(to: string, replace = false) {
  history[replace ? 'replaceState' : 'pushState'](null, '', to);
  dispatchEvent(new PopStateEvent('popstate'));
  if (!replace) scrollTo(0, 0);
}

export function Link({ to, ...rest }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      {...rest}
      href={to}
      onClick={(e) => {
        rest.onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        go(to);
      }}
    />
  );
}

interface Question {
  title: string;
  body?: string;
  yes: string;
  danger?: boolean;
  /** Asks for a short text too, with this label. */
  field?: string;
}

interface AppState {
  store: Store;
  user: User | null;
  /** False until the session is restored, so pages do not flash a signed-out state. */
  ready: boolean;
  admin: boolean;
  listings: Listing[] | null;
  /** Null while loading. */
  claims: Claim[] | null;
  claimsError: string;
  error: string;
  toast: (text: string) => void;
  /** Resolves to null when cancelled, otherwise to the typed text (empty without a field). */
  ask: (question: Question) => Promise<string | null>;
  /** Opens sign-in when needed. Returns true if the user may proceed. */
  requireUser: () => boolean;
  openSignIn: () => void;
}

const Ctx = createContext<AppState | null>(null);
export const useApp = () => useContext(Ctx)!;

export const isUnread = (c: Claim, userId: string) =>
  c.lastSenderId !== userId && c.lastMessageAt > (userId === c.ownerId ? c.ownerReadAt : c.claimantReadAt);

export function AppProvider({ store, openSignIn, children }: { store: Store; openSignIn: () => void; children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [recent, setRecent] = useState<Listing[] | null>(null);
  const [own, setOwn] = useState<Listing[]>([]);
  const [claims, setClaims] = useState<Claim[] | null>(null);
  const [claimsError, setClaimsError] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [question, setQuestion] = useState<(Question & { answer: (text: string | null) => void }) | null>(null);
  const timer = useRef(0);

  const toast = useCallback((text: string) => {
    setNote(text);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNote(''), 5000);
  }, []);

  const ask = useCallback((q: Question) => new Promise<string | null>((answer) => setQuestion({ ...q, answer })), []);

  useEffect(() => store.onUser((u) => { setUser(u); setReady(true); }), [store]);
  useEffect(() => store.onListings((l) => { setRecent(l); setError(''); }, setError), [store]);

  const userId = user?.id;
  useEffect(() => {
    setClaims(null);
    setClaimsError('');
    setOwn([]);
    setAdmin(false);
    if (!userId) return;
    let live = true;
    store.isAdmin(userId).then((yes) => live && setAdmin(yes));
    const stops = [
      store.onClaims(userId, (c) => { setClaims(c); setClaimsError(''); }, setClaimsError),
      store.onOwnListings(userId, setOwn, console.error),
    ];
    return () => { live = false; stops.forEach((stop) => stop()); };
  }, [store, userId]);

  const listings = useMemo(() => {
    if (!recent) return null;
    const seen = new Set(recent.map((l) => l.id));
    return [...recent, ...own.filter((l) => !seen.has(l.id))];
  }, [recent, own]);

  const requireUser = useCallback(() => {
    if (user) return true;
    openSignIn();
    return false;
  }, [user, openSignIn]);

  const value = useMemo(
    () => ({ store, user, ready, admin, listings, claims, claimsError, error, toast, ask, requireUser, openSignIn }),
    [store, user, ready, admin, listings, claims, claimsError, error, toast, ask, requireUser, openSignIn],
  );
  return (
    <Ctx.Provider value={value}>
      {children}
      {question && <Ask {...question} answer={(text) => { question.answer(text); setQuestion(null); }} />}
      <div className="toast" role="status" data-show={note ? '' : undefined}>{note}</div>
    </Ctx.Provider>
  );
}

function Ask({ title, body, yes, danger, field, answer }: Question & { answer: (text: string | null) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-labelledby="ask-title" onCancel={(e) => { e.preventDefault(); answer(null); }}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); answer(text.trim()); }}>
        <h2 id="ask-title">{title}</h2>
        {body && <p className="muted">{body}</p>}
        {field && <label>{field}<textarea rows={3} required maxLength={LIMITS.reason} value={text} onChange={(e) => setText(e.target.value)} /></label>}
        <div className="row end">
          <button type="button" className="btn" onClick={() => answer(null)}>Cancel</button>
          <button className={`btn ${danger ? 'danger' : 'primary'}`} disabled={!!field && !text.trim()}>{yes}</button>
        </div>
      </form>
    </dialog>
  );
}

/** Finds a listing even when it is too old for the live list. Undefined while looking, null if gone. */
export function useListing(id: string): Listing | null | undefined {
  const { store, listings } = useApp();
  const live = listings?.find((l) => l.id === id);
  const [older, setOlder] = useState<{ id: string; listing: Listing | null }>();
  const missing = listings !== null && !live;
  useEffect(() => {
    if (!missing) return;
    let current = true;
    store.getListing(id).then((listing) => current && setOlder({ id, listing }), console.error);
    return () => { current = false; };
  }, [store, id, missing]);
  return live ?? (missing && older?.id === id ? older.listing : undefined);
}

export const message = (err: unknown) => {
  if ((err as { code?: string })?.code === 'permission-denied') return 'That was refused. Refresh the page and try again.';
  return err instanceof Error ? err.message : 'Something went wrong. Try again.';
};

/** Wraps an async action with a busy flag and error reporting. */
export function useAction() {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (work: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await work();
    } catch (err) {
      console.error(err);
      toast(message(err));
    } finally {
      setBusy(false);
    }
  }, [toast]);
  return [busy, run] as const;
}
