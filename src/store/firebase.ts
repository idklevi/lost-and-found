import { initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  GoogleAuthProvider, createUserWithEmailAndPassword, getAuth, onIdTokenChanged, sendEmailVerification,
  sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, updateProfile, type User as FbUser,
} from 'firebase/auth';
import {
  Timestamp, collection, deleteDoc, doc, getDoc, getFirestore, limit, limitToLast, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch, type DocumentData,
  type DocumentSnapshot,
} from 'firebase/firestore';
import { createAi } from '../lib/ai';
import type { Claim, Flag, Listing, Message, User } from '../lib/types';
import { claimIdFor, type Store } from './store';

const TIMES = ['createdAt', 'lastMessageAt', 'ownerReadAt', 'claimantReadAt'];

/** Timestamps become millis. Pending server timestamps read as "now" until the server answers. */
function read<T>(snap: DocumentSnapshot<DocumentData>): T {
  const data: Record<string, unknown> = { ...snap.data({ serverTimestamps: 'estimate' }), id: snap.id };
  for (const key of TIMES) if (data[key] instanceof Timestamp) data[key] = data[key].toMillis();
  return data as T;
}

const AUTH_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'That email and password do not match.',
  'auth/email-already-in-use': 'That email already has an account. Sign in instead.',
  'auth/weak-password': 'Use at least 6 characters for the password.',
  'auth/invalid-email': 'That email address does not look right.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow pop-ups and try again.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/operation-not-allowed': 'This sign-in method is not switched on for the project yet.',
  'auth/configuration-not-found': 'Sign-in is not switched on for the project yet.',
};

async function auth$<T>(work: Promise<T>): Promise<void> {
  try {
    await work;
  } catch (err) {
    const code = (err as { code?: string }).code ?? '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') throw new Error('cancelled');
    console.error(err);
    throw new Error(AUTH_MESSAGES[code] ?? 'Sign-in failed. Try again.');
  }
}

/** Firestore writes wait silently for a connection, which would leave buttons stuck. */
function online() {
  if (!navigator.onLine) throw new Error('You are offline. Connect and try again.');
}

function explain(err: { code?: string }): string {
  console.error(err);
  if (err.code === 'permission-denied') return 'The database refused this request. Its security rules may not be deployed yet.';
  if (err.code === 'not-found' || err.code === 'failed-precondition') return 'The database is not set up for this project yet.';
  return 'Could not load data. Check your connection.';
}

export async function createFirebaseStore(config: FirebaseOptions): Promise<Store> {
  const app = initializeApp(config);
  const siteKey: string | undefined = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
  if (siteKey || import.meta.env.DEV) {
    const { initializeAppCheck, ReCaptchaEnterpriseProvider } = await import('firebase/app-check');
    // In development the SDK prints a debug token to register in the console.
    if (import.meta.env.DEV) (self as unknown as Record<string, unknown>).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(siteKey || 'debug'), isTokenAutoRefreshEnabled: true });
  }

  const auth = getAuth(app);
  // Default in-memory cache on purpose: a disk cache would leave private chats on shared computers.
  const db = getFirestore(app);
  const toUser = (u: FbUser): User => ({
    id: u.uid, name: u.displayName || u.email?.split('@')[0] || 'Student', email: u.email ?? '', verified: u.emailVerified,
  });
  const me = () => {
    if (!auth.currentUser) throw new Error('Sign in first.');
    return auth.currentUser;
  };
  const listeners = new Set<(user: User | null) => void>();
  const announce = () => listeners.forEach((cb) => cb(auth.currentUser ? toUser(auth.currentUser) : null));

  return {
    mode: 'live',
    ai: createAi(app),

    onUser(cb) {
      listeners.add(cb);
      const stop = onIdTokenChanged(auth, async (u) => {
        // After the email link is opened the profile updates before the cached token does,
        // and the database rules only look at the token.
        if (u?.emailVerified) {
          const { claims } = await u.getIdTokenResult().catch(() => ({ claims: { email_verified: true } }));
          if (claims.email_verified !== true) await u.getIdToken(true).catch(console.error);
          if (auth.currentUser !== u) return;
        }
        cb(u ? toUser(u) : null);
      });
      return () => { listeners.delete(cb); stop(); };
    },
    signInGoogle: () => auth$(signInWithPopup(auth, new GoogleAuthProvider())),
    signInEmail: (email, password) => auth$(signInWithEmailAndPassword(auth, email, password)),
    register: (name, email, password) => auth$((async () => {
      const { user } = await createUserWithEmailAndPassword(auth, email, password);
      // The account exists from here on, so a hiccup below must not look like a failed sign-up.
      await updateProfile(user, { displayName: name }).catch(console.error);
      announce();
      await sendEmailVerification(user).catch(console.error);
    })()),
    resetPassword: (email) => auth$(sendPasswordResetEmail(auth, email)),
    sendVerification: () => auth$(sendEmailVerification(me())),
    async refreshUser() {
      await me().reload();
      await me().getIdToken(true); // Rules read email_verified from the token.
      announce();
    },
    signOut: () => signOut(auth),
    isAdmin: async (id) => (await getDoc(doc(db, 'admins', id)).catch(() => null))?.exists() ?? false,

    onListings: (cb, fail) => onSnapshot(
      query(collection(db, 'listings'), orderBy('createdAt', 'desc'), limit(300)),
      { includeMetadataChanges: true },
      (s) => {
        // An empty answer from the local cache means "not reached yet", not "no listings".
        if (s.empty && s.metadata.fromCache) fail('Could not reach the database. Check your connection.');
        else cb(s.docs.map((d) => read<Listing>(d)));
      },
      (e) => fail(explain(e)),
    ),
    onOwnListings: (userId, cb, fail) => onSnapshot(
      query(collection(db, 'listings'), where('ownerId', '==', userId)),
      (s) => cb(s.docs.map((d) => read<Listing>(d))), (e) => fail(explain(e)),
    ),
    async getListing(id) {
      const snap = await getDoc(doc(db, 'listings', id));
      return snap.exists() ? read<Listing>(snap) : null;
    },
    getPhoto: async (id) => (await getDoc(doc(db, 'listings', id, 'media', 'photo'))).data()?.data ?? '',
    getSecret: async (id) => (await getDoc(doc(db, 'listings', id, 'private', 'check'))).data()?.text ?? '',
    async createListing(input, photo, secret) {
      online();
      const ref = doc(collection(db, 'listings'));
      const batch = writeBatch(db);
      batch.set(ref, { ...input, ownerId: me().uid, status: 'open', createdAt: serverTimestamp() });
      batch.set(doc(db, 'limits', me().uid), { listingId: ref.id, at: serverTimestamp() });
      if (photo) batch.set(doc(ref, 'media', 'photo'), { data: photo });
      if (secret) batch.set(doc(ref, 'private', 'check'), { text: secret });
      try {
        await batch.commit();
      } catch (err) {
        if ((err as { code?: string }).code !== 'permission-denied') throw err;
        throw new Error('The listing was refused. You can post once a minute, so wait a moment and try again.');
      }
      return ref.id;
    },
    setListingStatus: (id, status) => updateDoc(doc(db, 'listings', id), { status }),
    async deleteListing(id) {
      const ref = doc(db, 'listings', id);
      const batch = writeBatch(db);
      batch.delete(doc(ref, 'media', 'photo'));
      batch.delete(doc(ref, 'private', 'check'));
      batch.delete(ref);
      await batch.commit();
    },

    onClaims(userId, cb, fail) {
      // Two listeners, because rules only allow queries pinned to one side of the conversation.
      const sides: Record<string, Claim[] | undefined> = {};
      const watch = (field: 'ownerId' | 'claimantId') => onSnapshot(
        query(collection(db, 'claims'), where(field, '==', userId)),
        (s) => {
          sides[field] = s.docs.map((d) => read<Claim>(d));
          if (sides.ownerId && sides.claimantId) {
            cb([...sides.ownerId, ...sides.claimantId].sort((a, b) => b.lastMessageAt - a.lastMessageAt));
          }
        },
        (e) => fail(explain(e)),
      );
      const stops = [watch('ownerId'), watch('claimantId')];
      return () => stops.forEach((stop) => stop());
    },
    async createClaim(l, name, message) {
      online();
      const id = claimIdFor(l.id, me().uid);
      const ref = doc(db, 'claims', id);
      const first = doc(collection(ref, 'messages'));
      const batch = writeBatch(db);
      batch.set(ref, {
        listingId: l.id, listingTitle: l.title, listingKind: l.kind, ownerId: l.ownerId, ownerName: l.ownerName,
        claimantId: me().uid, claimantName: name, status: 'pending', createdAt: serverTimestamp(),
        lastMessage: message, lastMessageId: first.id, lastMessageAt: serverTimestamp(), lastSenderId: me().uid,
        claimantReadAt: serverTimestamp(), ownerReadAt: Timestamp.fromMillis(0),
      });
      batch.set(first, { senderId: me().uid, text: message, createdAt: serverTimestamp() });
      await batch.commit();
      return id;
    },
    setClaimStatus: (claim, status) => updateDoc(doc(db, 'claims', claim.id), {
      status, [me().uid === claim.ownerId ? 'ownerReadAt' : 'claimantReadAt']: serverTimestamp(),
    }),
    onMessages: (claimId, cb, fail) => onSnapshot(
      query(collection(db, 'claims', claimId, 'messages'), orderBy('createdAt'), limitToLast(500)),
      (s) => cb(s.docs.map((d) => read<Message>(d))), (e) => fail(explain(e)),
    ),
    async sendMessage(claim, text) {
      online();
      const ref = doc(db, 'claims', claim.id);
      const next = doc(collection(ref, 'messages'));
      const batch = writeBatch(db);
      batch.set(next, { senderId: me().uid, text, createdAt: serverTimestamp() });
      batch.update(ref, {
        lastMessage: text, lastMessageId: next.id, lastMessageAt: serverTimestamp(), lastSenderId: me().uid,
        [me().uid === claim.ownerId ? 'ownerReadAt' : 'claimantReadAt']: serverTimestamp(),
      });
      await batch.commit();
    },
    markRead: (claim) => updateDoc(doc(db, 'claims', claim.id), {
      [me().uid === claim.ownerId ? 'ownerReadAt' : 'claimantReadAt']: serverTimestamp(),
    }),

    flagListing: (listingId, reason) => setDoc(doc(db, 'flags', claimIdFor(listingId, me().uid)), {
      listingId, reporterId: me().uid, reason, createdAt: serverTimestamp(),
    }),
    onFlags: (cb, fail) => onSnapshot(
      query(collection(db, 'flags'), orderBy('createdAt', 'desc'), limit(200)),
      (s) => cb(s.docs.map((d) => read<Flag>(d))), (e) => fail(explain(e)),
    ),
    dismissFlag: (id) => deleteDoc(doc(db, 'flags', id)),
  };
}
