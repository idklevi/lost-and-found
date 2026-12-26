import type { Claim, Flag, Listing, Message, User } from '../lib/types';
import { claimIdFor, type Store } from './store';

const KEY = 'lost-and-found-demo-2';

export const DEMO_USERS: User[] = [
  { id: 'maya', name: 'Maya', email: 'maya@example.edu', verified: true },
  { id: 'sam', name: 'Sam', email: 'sam@example.edu', verified: true },
];

interface Data {
  userId: string | null;
  listings: Listing[];
  photos: Record<string, string>;
  secrets: Record<string, string>;
  claims: Claim[];
  messages: Record<string, Message[]>;
  flags: Flag[];
}

function seed(): Data {
  const day = (n: number) => new Date(Date.now() - n * 86_400_000).toLocaleDateString('en-CA');
  const base = { thumb: '', status: 'open' as const };
  const rows: Omit<Listing, 'id' | 'createdAt' | 'thumb' | 'status'>[] = [
    { kind: 'lost', title: 'Navy Nike backpack', category: 'bags', colour: 'blue', brand: 'Nike', description: 'Laptop sleeve inside, small tear on the left strap and a cat keychain on the front zip.', location: 'Main library, 2nd floor', date: day(2), ownerId: 'maya', ownerName: 'Maya' },
    { kind: 'found', title: 'Blue Nike rucksack', category: 'bags', colour: 'blue', brand: 'Nike', description: 'Found under a desk. Has textbooks and a keychain on the zip.', location: 'Library second floor', date: day(1), ownerId: 'sam', ownerName: 'Sam' },
    { kind: 'found', title: 'AirPods case', category: 'electronics', colour: 'white', brand: 'Apple', description: 'White charging case with a sticker on the lid. Left on a lab bench.', location: 'Physics block, lab 3', date: day(3), ownerId: 'lee', ownerName: 'Lee' },
    { kind: 'lost', title: 'Stewart Calculus, 8th edition', category: 'books', colour: 'red', brand: '', description: 'Highlighted chapters 1 to 4 and a bus ticket used as a bookmark.', location: 'Maths building, room 201', date: day(5), ownerId: 'priya', ownerName: 'Priya' },
    { kind: 'found', title: 'Set of three keys', category: 'keys', colour: 'silver', brand: '', description: 'Two door keys and one small padlock key on a plain ring.', location: 'Bike racks by the gym', date: day(4), ownerId: 'sam', ownerName: 'Sam' },
    { kind: 'lost', title: 'Green metal water bottle', category: 'bottles', colour: 'green', brand: 'Hydro Flask', description: 'Dented near the base, covered in climbing stickers.', location: 'Sports hall', date: day(6), ownerId: 'anon', ownerName: 'Anonymous' },
    { kind: 'found', title: 'Yellow umbrella', category: 'other', colour: 'yellow', brand: '', description: 'Full length, wooden handle. Left in the stand after lunch.', location: 'Cafeteria entrance', date: day(2), ownerId: 'lee', ownerName: 'Lee' },
    { kind: 'lost', title: 'Brown leather wallet', category: 'accessories', colour: 'brown', brand: 'Fossil', description: 'Holds a bus pass and two cards. Worn on one corner.', location: 'Lecture hall B', date: day(3), ownerId: 'priya', ownerName: 'Priya' },
  ];
  return {
    userId: null,
    listings: rows.map((r, i) => ({ ...base, ...r, id: `demo${i + 1}`, createdAt: Date.now() - (i + 1) * 7_200_000 })),
    photos: {}, secrets: { demo2: 'What animal is the keychain?' }, claims: [], messages: {}, flags: [],
  };
}

/** Runs entirely in this browser so anyone can try the site without an account. */
export function createDemoStore(): Store {
  const load = (): Data => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw) as Data;
    } catch { /* Unreadable data: start over. */ }
    return seed();
  };
  let data = load();
  const watchers = new Set<() => void>();
  const notify = () => watchers.forEach((w) => w());
  addEventListener('storage', (e) => {
    if (e.key === KEY || e.key === null) { data = load(); notify(); }
  });

  function change<T>(work: () => T): Promise<T> {
    const before = structuredClone(data);
    try {
      const result = work();
      localStorage.setItem(KEY, JSON.stringify(data));
      notify();
      return Promise.resolve(result);
    } catch (err) {
      data = before;
      return Promise.reject(err instanceof DOMException ? new Error('The demo has run out of browser storage.') : err);
    }
  }
  function watch(run: () => void) {
    watchers.add(run);
    queueMicrotask(() => watchers.has(run) && run());
    return () => { watchers.delete(run); };
  }
  const user = () => DEMO_USERS.find((u) => u.id === data.userId) ?? null;
  const me = () => {
    const u = user();
    if (!u) throw new Error('Sign in first.');
    return u;
  };
  const as = (id: string) => change(() => { data.userId = id; });
  const patchClaim = (id: string, patch: Partial<Claim>) => {
    data.claims = data.claims.map((c) => (c.id === id ? { ...c, ...patch } : c));
  };
  const addMessage = (claimId: string, text: string) => {
    data.messages[claimId] = [...(data.messages[claimId] ?? []), { id: crypto.randomUUID(), senderId: me().id, text, createdAt: Date.now() }];
  };

  return {
    mode: 'demo',
    ai: null,
    onUser: (cb) => watch(() => cb(user())),
    signInGoogle: () => as('maya'),
    signInEmail: (email) => as(DEMO_USERS.find((u) => u.email === email)?.id ?? 'maya'),
    register: () => as('maya'),
    resetPassword: async () => {},
    sendVerification: async () => {},
    refreshUser: async () => {},
    signOut: () => change(() => { data.userId = null; }),
    isAdmin: async (id) => id === 'sam',

    onListings: (cb) => watch(() => cb([...data.listings].sort((a, b) => b.createdAt - a.createdAt))),
    onOwnListings: (userId, cb) => watch(() => cb(data.listings.filter((l) => l.ownerId === userId))),
    getListing: async (id) => data.listings.find((l) => l.id === id) ?? null,
    getPhoto: async (id) => data.photos[id] ?? '',
    getSecret: async (id) => (data.listings.find((l) => l.id === id)?.ownerId === data.userId ? data.secrets[id] ?? '' : ''),
    createListing: (input, photo, secret) => change(() => {
      const id = crypto.randomUUID();
      data.listings = [...data.listings, { ...input, id, ownerId: me().id, status: 'open', createdAt: Date.now() }];
      if (photo) data.photos[id] = photo;
      if (secret) data.secrets[id] = secret;
      return id;
    }),
    setListingStatus: (id, status) => change(() => {
      data.listings = data.listings.map((l) => (l.id === id ? { ...l, status } : l));
    }),
    deleteListing: (id) => change(() => {
      data.listings = data.listings.filter((l) => l.id !== id);
      delete data.photos[id];
      delete data.secrets[id];
    }),

    onClaims: (userId, cb) => watch(() => cb(
      data.claims.filter((c) => c.ownerId === userId || c.claimantId === userId).sort((a, b) => b.lastMessageAt - a.lastMessageAt),
    )),
    createClaim: (l, name, message) => change(() => {
      const id = claimIdFor(l.id, me().id);
      const now = Date.now();
      data.claims = [...data.claims.filter((c) => c.id !== id), {
        id, listingId: l.id, listingTitle: l.title, listingKind: l.kind, ownerId: l.ownerId, ownerName: l.ownerName,
        claimantId: me().id, claimantName: name, status: 'pending', createdAt: now, lastMessage: message, lastMessageAt: now,
        lastSenderId: me().id, ownerReadAt: 0, claimantReadAt: now,
      }];
      addMessage(id, message);
      return id;
    }),
    setClaimStatus: (claim, status) => change(() => patchClaim(claim.id, { status, [me().id === claim.ownerId ? 'ownerReadAt' : 'claimantReadAt']: Date.now() })),
    onMessages: (claimId, cb) => watch(() => cb(data.messages[claimId] ?? [])),
    sendMessage: (claim, text) => change(() => {
      addMessage(claim.id, text);
      const now = Date.now();
      patchClaim(claim.id, {
        lastMessage: text, lastMessageAt: now, lastSenderId: me().id,
        ...(me().id === claim.ownerId ? { ownerReadAt: now } : { claimantReadAt: now }),
      });
    }),
    markRead: (claim) => change(() => patchClaim(claim.id, me().id === claim.ownerId ? { ownerReadAt: Date.now() } : { claimantReadAt: Date.now() })),

    flagListing: (listingId, reason) => change(() => {
      const id = claimIdFor(listingId, me().id);
      data.flags = [...data.flags.filter((f) => f.id !== id), { id, listingId, reporterId: me().id, reason, createdAt: Date.now() }];
    }),
    onFlags: (cb) => watch(() => cb([...data.flags])),
    dismissFlag: (id) => change(() => { data.flags = data.flags.filter((f) => f.id !== id); }),
  };
}
