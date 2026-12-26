import { useCallback, useEffect, useRef, useState } from 'react';
import { Admin } from './pages/Admin';
import { Board } from './pages/Board';
import { Home } from './pages/Home';
import { Item } from './pages/Item';
import { Messages } from './pages/Messages';
import { Mine } from './pages/Mine';
import { Report } from './pages/Report';
import { leaveDemo } from './store';
import type { Store } from './store/store';
import { Icon, type IconName } from './ui/Icon';
import { ThemeButton } from './ui/Theme';
import { SignIn } from './ui/SignIn';
import { Avatar, Empty } from './ui/bits';
import { AppProvider, Link, go, isUnread, useAction, useApp, useRoute } from './ui/context';

function Browse() {
  // A new address means a new search, so the page starts again from it.
  const { search } = useRoute();
  return <Board key={search} />;
}

function Page({ path }: { path: string }) {
  const [, root = '', id] = path.split('/');
  switch (root) {
    case '': return <Home />;
    case 'browse': return <Browse />;
    case 'report': return <Report />;
    case 'item': return <Item id={id ?? ''} />;
    case 'mine': return <Mine />;
    case 'messages': return <Messages id={id} />;
    case 'moderate': return <Admin />;
    default: return <Empty title="Page not found"><Link className="btn" to="/">Go to the front page</Link></Empty>;
  }
}

const TITLES: Record<string, string> = { browse: 'Browse', report: 'Report an item', item: 'Listing', mine: 'My items', messages: 'Messages', moderate: 'Moderate' };

function Shell() {
  const { store, user, ready, admin, claims, openSignIn } = useApp();
  const { pathname } = useRoute();
  const [busy, run] = useAction();
  const main = useRef<HTMLElement>(null);
  const last = useRef(pathname);
  useEffect(() => {
    const title = TITLES[pathname.split('/')[1] ?? ''];
    document.title = title ? `${title} | Campus Lost & Found` : 'Campus Lost & Found';
    if (last.current !== pathname) main.current?.focus({ preventScroll: true });
    last.current = pathname;
  }, [pathname]);

  const unread = user ? (claims ?? []).filter((c) => isUnread(c, user.id)).length : 0;
  const here = (to: string) => (pathname === to || (to !== '/' && pathname.startsWith(`${to}/`)) ? 'page' : undefined);
  const badge = unread > 0 && <span className="count" aria-label={`${unread} unread`}>{unread}</span>;
  const tab = (to: string, icon: IconName, label: string, extra?: React.ReactNode) => (
    <Link to={to} aria-current={here(to)}><Icon name={icon} />{extra}<span>{label}</span></Link>
  );

  const demo = store.mode === 'demo' && <span className="demo-pill" title="Sample data, saved only in this browser">Demo</span>;
  const account = ready && (user ? (
    <details className="me" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}>
      <summary aria-label={`Account: ${user.name}`}><Avatar name={user.name} /></summary>
      <div>
        <strong>{user.name}</strong>
        <span className="muted small">{user.email}</span>
        {admin && <Link to="/moderate" className="btn only-phone">Moderate</Link>}
        <button className="btn" disabled={busy} onClick={() => run(store.signOut)}>Sign out</button>
      </div>
    </details>
  ) : <button className="btn" onClick={openSignIn}>Sign in</button>);
  const tabbar = (
    <nav className="tabbar" aria-label="Quick links">
      {tab('/browse', 'search', 'Browse')}
      {tab('/report', 'plus', 'Report')}
      {tab('/messages', 'chat', 'Messages', badge)}
      {tab('/mine', 'list', 'My items')}
    </nav>
  );
  const skip = <a className="skip" href="#main">Skip to content</a>;
  const brand = <Link to="/" className="brand" aria-label="Lost and Found, home">LOST&amp;FOUND</Link>;

  // Account pages get the dashboard frame: side navigation, search on top.
  if (user && ['mine', 'messages', 'moderate'].includes(pathname.split('/')[1] ?? '')) {
    return (
      <div className="app dash">
        {skip}
        <aside className="side">
          <div className="side-top">{brand}{demo}</div>
          <nav aria-label="Main">
            {tab('/mine', 'list', 'My items')}
            {tab('/messages', 'chat', 'Messages', badge)}
            {admin && tab('/moderate', 'shield', 'Moderate')}
            <hr />
            {tab('/browse', 'search', 'Browse')}
            {tab('/report?kind=lost', 'plus', 'Report lost')}
            {tab('/report?kind=found', 'check', 'Report found')}
          </nav>
          <div className="side-user">
            <Avatar name={user.name} /><strong>{user.name}</strong>
            <button aria-label="Sign out" title="Sign out" disabled={busy} onClick={() => run(store.signOut)}><Icon name="out" /></button>
          </div>
        </aside>
        <div className="dash-body">
          <header className="dash-bar">
            <span className="only-phone">{brand}</span>
            <form role="search" onSubmit={(e) => { e.preventDefault(); go(`/browse?q=${encodeURIComponent(String(new FormData(e.currentTarget).get('q') ?? ''))}`); }}>
              <Icon name="search" /><input name="q" type="search" aria-label="Search listings" placeholder="Search listings" maxLength={300} />
            </form>
            <ThemeButton />
            {account}
          </header>
          <main id="main" ref={main} tabIndex={-1}><Page path={pathname} /></main>
        </div>
        {tabbar}
      </div>
    );
  }

  return (
    <div className="app" data-home={pathname === '/' ? '' : undefined}>
      {skip}
      <header className="bar">
        <nav aria-label="Main">
          <Link to="/browse" aria-current={here('/browse')}>Browse</Link>
          <Link to="/mine" aria-current={here('/mine')}>My items</Link>
          <Link to="/messages" aria-current={here('/messages')}>Messages{badge}</Link>
          {admin && <Link to="/moderate" aria-current={here('/moderate')}>Moderate</Link>}
        </nav>
        <span className="mid">{brand}{demo}</span>
        <div className="bar-end">
          <ThemeButton />
          {account}
          <Link to="/report" className="btn primary">Report an item</Link>
        </div>
      </header>
      <main id="main" ref={main} tabIndex={-1} className={pathname === '/' ? undefined : 'wrap inner'}><Page path={pathname} /></main>
      <footer>
        <div className="wrap">
          <p>Meet in a public place on campus, and check the item before you hand it over. Names are chosen by users and are not verified.</p>
          {store.mode === 'demo' && (
            <p className="demo-note">Demo with sample data, saved only in this browser. Gemini is off.{' '}
              {sessionStorage.getItem('demo') && <button className="link" onClick={leaveDemo}>Leave demo</button>}
            </p>
          )}
        </div>
      </footer>
      {tabbar}
    </div>
  );
}

export function App({ store }: { store: Store }) {
  const [signIn, setSignIn] = useState(false);
  const open = useCallback(() => setSignIn(true), []);
  const close = useCallback(() => setSignIn(false), []);
  return (
    <AppProvider store={store} openSignIn={open}>
      <Shell />
      <SignIn open={signIn} onClose={close} />
    </AppProvider>
  );
}
