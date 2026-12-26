import { useEffect, useRef, useState } from 'react';
import { LIMITS, type Claim, type Message } from '../lib/types';
import { Picture } from '../ui/Art';
import { Avatar, Empty, Loading, ago } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { Link, isUnread, useAction, useApp, useListing } from '../ui/context';

const other = (c: Claim, me: string) => (me === c.ownerId ? c.claimantName : c.ownerName);

export function Messages({ id }: { id?: string }) {
  const { claims, claimsError, user, ready, openSignIn } = useApp();
  if (!ready) return null;
  if (!user) return <Empty title="Sign in to see your messages" art="cards"><button className="btn accent" onClick={openSignIn}>Sign in</button></Empty>;
  if (claimsError) return <Empty title="Messages did not load"><p>{claimsError}</p></Empty>;
  if (!claims) return <Loading />;
  if (!claims.length) return <Empty title="No messages yet" art="keys"><p>When you claim an item, or someone answers your listing, the conversation shows here.</p></Empty>;
  const current = claims.find((c) => c.id === id);
  return (
    <>
      <h1 className={current ? 'wide-only' : undefined}>Messages</h1>
      <div className="inbox" data-open={current ? '' : undefined}>
        <nav aria-label="Conversations">
          {claims.map((c) => (
            <Link key={c.id} to={`/messages/${c.id}`} className="convo" aria-current={c.id === id ? 'page' : undefined}>
              <Avatar name={other(c, user.id)} />
              <span>
                <span className="convo-top"><strong>{other(c, user.id)}</strong><time>{ago(c.lastMessageAt)}</time></span>
                <span className="clip small">{c.listingTitle}</span>
                <span className="muted small clip">{c.lastMessage}</span>
              </span>
              {isUnread(c, user.id) && <i className="dot" role="img" aria-label="Unread" />}
            </Link>
          ))}
        </nav>
        {current ? <Thread key={current.id} claim={current} userId={user.id} /> : <p className="muted pick">Pick a conversation to read it.</p>}
      </div>
    </>
  );
}

function Thread({ claim, userId }: { claim: Claim; userId: string }) {
  const { store, toast, ask } = useApp();
  const listing = useListing(claim.listingId);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [secret, setSecret] = useState('');
  const [busy, run] = useAction();
  const end = useRef<HTMLDivElement>(null);
  const owner = userId === claim.ownerId;
  const exists = !!listing;

  useEffect(() => store.onMessages(claim.id, setMessages, toast), [store, claim.id, toast]);
  useEffect(() => { end.current?.scrollTo(0, end.current.scrollHeight); }, [messages.length]);
  useEffect(() => {
    if (isUnread(claim, userId)) store.markRead(claim).catch(console.error);
    // Runs once per incoming message, not on every change to the claim.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, claim.id, claim.lastMessageAt, userId]);
  useEffect(() => {
    let live = true;
    if (owner && exists && claim.listingKind === 'found') store.getSecret(claim.listingId).then((s) => live && setSecret(s), console.error);
    return () => { live = false; };
  }, [store, owner, exists, claim.listingId, claim.listingKind]);

  return (
    <div className="thread">
      <header>
        <Link to="/messages" className="back" aria-label="All messages"><Icon name="back" /></Link>
        {listing && <Picture listing={listing} />}
        <div>
          <strong>{other(claim, userId)}</strong>
          <div>{listing !== null ? <Link to={`/item/${claim.listingId}`}>{claim.listingTitle}</Link> : `${claim.listingTitle} (removed)`}</div>
        </div>
        {claim.status !== 'pending' && <span className={`kind ${claim.status === 'accepted' ? 'found' : 'done'}`}>{claim.status === 'accepted' ? 'Accepted' : 'Closed'}</span>}
      </header>
      {secret && <p className="secret"><Icon name="lock" /><span><strong>Your private check:</strong> {secret}</span></p>}
      <div className="log" ref={end} role="log" aria-label="Conversation" tabIndex={0}>
        <p className="muted small safety">Meet in a public place on campus, and check the item before you hand it over. Names are chosen by users and are not verified.</p>
        {messages.map((m) => (
          <div key={m.id} className="bubble" data-mine={m.senderId === userId ? '' : undefined}>
            <p>{m.text}</p><time>{ago(m.createdAt)}</time>
          </div>
        ))}
      </div>
      {claim.status !== 'declined' && (
        <div className="row decide">
          {owner && claim.status === 'pending' && (
            <button className="btn primary" disabled={busy} onClick={() => run(() => store.setClaimStatus(claim, 'accepted'))}>
              {claim.listingKind === 'found' ? 'Accept claim' : 'Accept offer'}
            </button>
          )}
          <button className="btn" disabled={busy} onClick={async () => {
            if (await ask({ title: 'Close this conversation?', body: 'Neither of you will be able to send more messages.', yes: 'Close it', danger: true }) !== null) run(() => store.setClaimStatus(claim, 'declined'));
          }}>{owner && claim.status === 'pending' ? 'Decline' : 'Close conversation'}</button>
        </div>
      )}
      {claim.status === 'declined' ? (
        <p className="muted closed">This conversation is closed.</p>
      ) : (
        <form className="compose" onSubmit={(e) => {
          e.preventDefault();
          const body = text.trim();
          if (body) run(async () => { await store.sendMessage(claim, body); setText(''); });
        }}>
          <input aria-label="Message" value={text} maxLength={LIMITS.message} placeholder="Agree on a public place to meet" onChange={(e) => setText(e.target.value)} />
          <button className="btn accent" aria-label="Send" disabled={busy || !text.trim()}><Icon name="send" /></button>
        </form>
      )}
    </div>
  );
}
