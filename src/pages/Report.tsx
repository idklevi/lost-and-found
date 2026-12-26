import { useMemo, useRef, useState } from 'react';
import { CATEGORIES, COLOURS, LIMITS, type Kind, type Listing, type ListingInput } from '../lib/types';
import { preparePhoto } from '../lib/image';
import { findMatches } from '../lib/match';
import { Art, Picture, SWATCH, categoryArt } from '../ui/Art';
import { CardFace, Empty, categories } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { Verify } from '../ui/Verify';
import { Link, go, useAction, useApp, useRoute } from '../ui/context';

const today = () => new Date().toLocaleDateString('en-CA');
const yesterday = () => new Date(Date.now() - 86_400_000).toLocaleDateString('en-CA');

export function Report() {
  const { user, ready, openSignIn } = useApp();
  if (!ready) return null;
  if (!user) {
    return (
      <Empty title="Sign in to post a listing" art="cards">
        <p>An account lets people message you without your email being shown.</p>
        <button className="btn accent" onClick={openSignIn}>Sign in</button>
      </Empty>
    );
  }
  if (!user.verified) return <Verify />;
  return <Form key={user.id} name={user.name} userId={user.id} />;
}

function Form({ name, userId }: { name: string; userId: string }) {
  const { store, listings, toast } = useApp();
  const kind: Kind = useRoute().searchParams.get('kind') === 'found' ? 'found' : 'lost';
  const [draft, setDraft] = useState<Omit<ListingInput, 'kind' | 'ownerName'>>({
    title: '', category: 'other', colour: '', brand: '', description: '', location: '', date: today(), thumb: '',
  });
  const [photo, setPhoto] = useState('');
  const [secret, setSecret] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [warn, setWarn] = useState(false);
  const [over, setOver] = useState(false);
  const [busy, run] = useAction();
  const [reading, runAi] = useAction();
  const file = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));

  const similar = useMemo(() => {
    if (draft.title.trim().length < 3) return [];
    const probe: Listing = { ...draft, kind, ownerName: name, id: 'draft', ownerId: userId, status: 'open', createdAt: 0 };
    return findMatches(probe, listings ?? [], undefined, 3);
  }, [draft, kind, listings, name, userId]);

  const lost = kind === 'lost';
  const pickPhoto = (picked: File | null | undefined) => picked && run(async () => {
    const ready = await preparePhoto(picked);
    setPhoto(ready.photo);
    setWarn(false);
    set({ thumb: ready.thumb });
  });

  return (
    <>
      <div className="section-head">
      <h1>{lost ? 'What did you lose?' : 'What did you find?'}</h1>
      <div className="tabs" role="group" aria-label="Report type">
        <button type="button" aria-pressed={lost} onClick={() => go('/report?kind=lost', true)}>I lost it</button>
        <button type="button" aria-pressed={!lost} onClick={() => go('/report?kind=found', true)}>I found it</button>
      </div>
      </div>

      <div className="report">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              const text = Object.fromEntries(
                (['title', 'brand', 'description', 'location'] as const).map((k) => [k, draft[k].trim()]),
              ) as Pick<ListingInput, 'title' | 'brand' | 'description' | 'location'>;
              if (text.title.length < 2 || text.location.length < 2 || !text.description) throw new Error('Fill in the item, description and place.');
              const id = await store.createListing(
                { ...draft, ...text, kind, ownerName: anonymous ? 'Anonymous' : name.slice(0, LIMITS.name) }, photo, lost ? '' : secret.trim(),
              );
              toast('Posted. We will keep looking for matches.');
              go(`/item/${id}`);
            });
          }}
        >
          <section>
            <h2>The item</h2>
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ''; }} />
            {photo ? (
              <div className="photo-on">
                <img src={photo} alt="Your photo of the item" />
                <div className="row">
                  {store.ai && (
                    <button type="button" className="btn primary" disabled={reading} onClick={() => runAi(async () => {
                      const { sensitive, ...found } = await store.ai!.describePhoto(photo);
                      setWarn(sensitive);
                      // Only fill what the person has not typed themselves.
                      setDraft((d) => ({
                        ...d,
                        title: d.title || found.title,
                        category: d.category === 'other' ? found.category : d.category,
                        colour: d.colour || found.colour,
                        brand: d.brand || found.brand,
                        description: d.description || found.description,
                      }));
                      toast('Details filled in from the photo. Check them before posting.');
                    })}><Icon name="spark" />{reading ? 'Reading photo…' : 'Fill in from photo'}</button>
                  )}
                  <button type="button" className="btn" disabled={busy} onClick={() => file.current?.click()}>Change</button>
                  <button type="button" className="btn" onClick={() => { setPhoto(''); setWarn(false); set({ thumb: '' }); }}>Remove</button>
                </div>
              </div>
            ) : (
              <button
                type="button" className="drop" disabled={busy} data-over={over ? '' : undefined}
                onClick={() => file.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setOver(true); }}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); pickPhoto(e.dataTransfer.files[0]); }}
              >
                <Icon name="camera" /><strong>{busy ? 'Preparing photo…' : 'Add a photo'}</strong>
                <span className="muted small">{store.ai ? 'Gemini can fill in the details for you.' : 'It helps people recognise the item.'} Cover names and card numbers.</span>
              </button>
            )}
            {warn && <p className="error" role="alert">This photo seems to show personal details. Crop or cover them before you post.</p>}

            <label>Name it<input id="title" required minLength={2} maxLength={LIMITS.title} value={draft.title} placeholder={lost ? 'Navy Nike backpack' : 'Blue backpack'} onChange={(e) => set({ title: e.target.value })} /></label>
            <fieldset>
              <legend>Type</legend>
              <div className="kinds">
                {categories.map((key) => (
                  <button key={key} type="button" aria-pressed={draft.category === key} onClick={() => set({ category: key })}>
                    <Art of={categoryArt(key)} /><span>{CATEGORIES[key].split(' & ')[0]!.replace(' gear', '')}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Main colour</legend>
              <div className="swatches">
                {COLOURS.map((c) => (
                  <button key={c} type="button" className={`swatch ${c}`} style={{ background: c === 'multicolour' ? undefined : SWATCH[c] }} aria-pressed={draft.colour === c}
                    aria-label={c} title={c} onClick={() => set({ colour: draft.colour === c ? '' : c })} />
                ))}
              </div>
            </fieldset>
            <label>Brand (optional)<input id="brand" maxLength={LIMITS.brand} value={draft.brand} onChange={(e) => set({ brand: e.target.value })} /></label>
            <label>Describe it
              <textarea id="description" required rows={3} maxLength={LIMITS.description} value={draft.description} onChange={(e) => set({ description: e.target.value })}
                placeholder={lost ? 'Markings, stickers, what was inside' : 'What it looks like. Leave out one detail only the owner would know.'} />
            </label>
          </section>

          <section>
            <h2>Where and when</h2>
            <label>{lost ? 'Last place you had it' : 'Where you found it'}
              <input id="place" required minLength={2} maxLength={LIMITS.location} value={draft.location} placeholder="Main library, 2nd floor" onChange={(e) => set({ location: e.target.value })} />
            </label>
            <div className="when">
              <label>{lost ? 'Date lost' : 'Date found'}<input id="date" type="date" required max={today()} value={draft.date} onChange={(e) => set({ date: e.target.value })} /></label>
              <button type="button" className="btn" aria-pressed={draft.date === today()} onClick={() => set({ date: today() })}>Today</button>
              <button type="button" className="btn" aria-pressed={draft.date === yesterday()} onClick={() => set({ date: yesterday() })}>Yesterday</button>
            </div>
          </section>

          {!lost && (
            <section className="proof">
              <h2><Icon name="lock" /> Check the owner</h2>
              <label>A detail only the owner would know (optional)
                <input id="secret" maxLength={LIMITS.secret} value={secret} placeholder="There is a cat keychain on the zip" onChange={(e) => setSecret(e.target.value)} />
              </label>
              <p className="small">Only you can see this. It appears next to each claim so you can compare answers.</p>
            </section>
          )}

          <label className="inline"><input id="anonymous" type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} /> Post without my name</label>
          {anonymous && <p className="muted small">Your name is hidden, but someone technical could tell that your listings come from the same account.</p>}
          <button className="btn accent big" disabled={busy}>{busy ? 'Working…' : 'Post listing'}</button>
        </form>

        <aside>
          <div className="preview" aria-hidden="true">
            <p className="muted small">Preview</p>
            <div className="card"><CardFace listing={{ ...draft, kind, status: 'open', title: draft.title || 'Your item', location: draft.location || 'Where it was', date: draft.date || today() }} /></div>
          </div>
          {similar.length > 0 && (
            <div className="similar" role="status">
              <h2>{lost ? 'Is it one of these?' : 'Someone may be looking for it'}</h2>
              {similar.map((m) => (
                <Link key={m.listing.id} to={`/item/${m.listing.id}`} className="mini">
                  <Picture listing={m.listing} /><span><strong>{m.listing.title}</strong><span className="muted small">{m.listing.location}</span></span><b>{m.score}%</b>
                </Link>
              ))}
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
