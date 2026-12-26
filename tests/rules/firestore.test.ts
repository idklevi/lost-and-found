import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import {
  Timestamp, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let env: RulesTestEnvironment;
const as = (id: string, verified = true) => env.authenticatedContext(id, { email_verified: verified }).firestore();
const guest = () => env.unauthenticatedContext().firestore();
const now = serverTimestamp;

const listing = (ownerId: string, over = {}) => ({
  kind: 'found', title: 'Keys', category: 'keys', colour: '', brand: '', description: 'Two keys', location: 'Gym',
  date: '2026-03-10', ownerName: 'O', thumb: '', ownerId, status: 'open', createdAt: now(), ...over,
});
const claim = (by: string, over = {}) => ({
  listingId: 'L', listingTitle: 'Keys', listingKind: 'found', ownerId: 'owner', ownerName: 'O', claimantId: by, claimantName: 'C',
  status: 'pending', createdAt: now(), lastMessage: 'Mine', lastMessageId: 'm1', lastMessageAt: now(), lastSenderId: by, claimantReadAt: now(),
  ownerReadAt: Timestamp.fromMillis(0), ...over,
});
function post(db: any, id: string, by: string, over = {}) {
  const b = writeBatch(db);
  b.set(doc(db, `listings/${id}`), listing(by, over));
  b.set(doc(db, `limits/${by}`), { listingId: id, at: now() });
  return b.commit();
}
function claimBatch(db: any, by: string, over = {}) {
  const b = writeBatch(db);
  b.set(doc(db, `claims/L_${by}`), claim(by, over));
  b.set(doc(db, `claims/L_${by}/messages/m1`), { senderId: by, text: 'Mine', createdAt: now() });
  return b.commit();
}
function messageBatch(db: any, by: string, readField: string, preview = 'Hi') {
  const b = writeBatch(db);
  b.set(doc(db, `claims/L_ann/messages/from-${by}`), { senderId: by, text: 'Hi', createdAt: now() });
  b.update(doc(db, 'claims/L_ann'), { lastMessage: preview, lastMessageId: `from-${by}`, lastMessageAt: now(), lastSenderId: by, [readField]: now() });
  return b.commit();
}

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-lost-and-found', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
afterAll(() => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, 'listings/L'), listing('owner'));
    await setDoc(doc(db, 'listings/L/private/check'), { text: 'cat' });
    await setDoc(doc(db, 'admins/boss'), {});
  });
});

describe('listings', () => {
  it('anyone can browse, only verified users can post as themselves', async () => {
    await assertSucceeds(getDocs(collection(guest(), 'listings')));
    await assertSucceeds(post(as('ann'), 'n', 'ann'));
    await assertFails(post(as('cat', false), 'u', 'cat'));
    await assertFails(post(as('dan'), 'x', 'dan', { ownerId: 'bob' }));
    await assertFails(setDoc(doc(guest(), 'listings/g'), listing('ann')));
  });
  it('rejects extra fields, bad values and fake dates', async () => {
    const db = as('ann');
    await assertFails(post(db, 'a', 'ann', { contact: 'a@b.c' }));
    await assertFails(post(db, 'b', 'ann', { category: 'x' }));
    await assertFails(post(db, 'c', 'ann', { thumb: 'https://tracker.example/x.png' }));
    await assertFails(post(db, 'd', 'ann', { createdAt: Timestamp.fromMillis(9e12) }));
  });
  it('limits people to one new listing a minute', async () => {
    await assertFails(setDoc(doc(as('ann'), 'listings/bare'), listing('ann')));
    await assertSucceeds(post(as('ann'), 'one', 'ann'));
    await assertFails(post(as('ann'), 'two', 'ann'));
  });
  it('accepts a photo and private check in the same batch', async () => {
    const db = as('ann');
    const b = writeBatch(db);
    b.set(doc(db, 'listings/n'), listing('ann'));
    b.set(doc(db, 'limits/ann'), { listingId: 'n', at: now() });
    b.set(doc(db, 'listings/n/media/photo'), { data: 'data:image/jpeg;base64,AAAA' });
    b.set(doc(db, 'listings/n/private/check'), { text: 'cat' });
    await assertSucceeds(b.commit());
    await assertFails(setDoc(doc(as('bob'), 'listings/L/media/photo'), { data: 'data:image/jpeg;base64,BBBB' }));
  });
  it('keeps the private check to the poster', async () => {
    await assertSucceeds(getDoc(doc(as('owner'), 'listings/L/private/check')));
    await assertFails(getDoc(doc(as('ann'), 'listings/L/private/check')));
    await assertFails(getDoc(doc(as('boss'), 'listings/L/private/check')));
  });
  it('lets the poster change status only, and the poster or an admin delete', async () => {
    await assertSucceeds(updateDoc(doc(as('owner'), 'listings/L'), { status: 'resolved' }));
    await assertFails(updateDoc(doc(as('owner'), 'listings/L'), { ownerId: 'ann' }));
    await assertFails(updateDoc(doc(as('ann'), 'listings/L'), { status: 'resolved' }));
    await assertFails(deleteDoc(doc(as('ann'), 'listings/L')));
    const db = as('boss');
    const b = writeBatch(db);
    b.delete(doc(db, 'listings/L/media/photo'));
    b.delete(doc(db, 'listings/L/private/check'));
    b.delete(doc(db, 'listings/L'));
    await assertSucceeds(b.commit());
  });
});

describe('claims', () => {
  it('opens a conversation only on honest terms', async () => {
    await assertSucceeds(claimBatch(as('ann'), 'ann'));
    await assertFails(claimBatch(as('owner'), 'owner'));
    await assertFails(claimBatch(as('bob'), 'bob', { status: 'accepted' }));
    await assertFails(claimBatch(as('bob'), 'bob', { listingTitle: 'Other' }));
    await assertFails(claimBatch(as('bob'), 'bob', { ownerId: 'victim' }));
  });
  it('is readable by the two people in it and no one else', async () => {
    await claimBatch(as('ann'), 'ann');
    await assertSucceeds(getDocs(query(collection(as('owner'), 'claims'), where('ownerId', '==', 'owner'))));
    await assertSucceeds(getDocs(query(collection(as('ann'), 'claims'), where('claimantId', '==', 'ann'))));
    await assertSucceeds(getDocs(collection(as('ann'), 'claims/L_ann/messages')));
    await assertFails(getDoc(doc(as('bob'), 'claims/L_ann')));
    await assertFails(getDocs(collection(as('bob'), 'claims/L_ann/messages')));
    await assertFails(getDocs(collection(as('bob'), 'claims')));
  });
  it('lets both sides write, and only the poster decide', async () => {
    await claimBatch(as('ann'), 'ann');
    await assertSucceeds(messageBatch(as('owner'), 'owner', 'ownerReadAt'));
    await assertSucceeds(messageBatch(as('ann'), 'ann', 'claimantReadAt'));
    await assertFails(messageBatch(as('ann'), 'ann', 'claimantReadAt', 'Something else'));
    await assertFails(messageBatch(as('bob'), 'bob', 'claimantReadAt'));
    await assertFails(updateDoc(doc(as('ann'), 'claims/L_ann'), { status: 'accepted', ownerReadAt: now() }));
    await assertSucceeds(updateDoc(doc(as('owner'), 'claims/L_ann'), { status: 'accepted', ownerReadAt: now() }));
    await assertSucceeds(updateDoc(doc(as('ann'), 'claims/L_ann'), { status: 'declined', claimantReadAt: now() }));
  });
  it('closes the conversation once declined', async () => {
    await claimBatch(as('ann'), 'ann');
    await updateDoc(doc(as('owner'), 'claims/L_ann'), { status: 'declined', ownerReadAt: now() });
    await assertFails(messageBatch(as('ann'), 'ann', 'claimantReadAt'));
    await assertFails(updateDoc(doc(as('owner'), 'claims/L_ann'), { status: 'accepted', ownerReadAt: now() }));
    await assertSucceeds(updateDoc(doc(as('ann'), 'claims/L_ann'), { claimantReadAt: now() }));
  });
});

describe('moderation', () => {
  it('takes reports from users and shows them to admins only', async () => {
    const flag = { listingId: 'L', reporterId: 'ann', reason: 'Spam', createdAt: now() };
    await assertSucceeds(setDoc(doc(as('ann'), 'flags/L_ann'), flag));
    await assertSucceeds(setDoc(doc(as('ann'), 'flags/L_ann'), { ...flag, reason: 'Still spam' }));
    await assertFails(getDocs(collection(as('ann'), 'flags')));
    await assertSucceeds(getDocs(collection(as('boss'), 'flags')));
    await assertFails(setDoc(doc(as('ann'), 'admins/ann'), {}));
  });
  it('denies every other collection, including the old "items" one', async () => {
    await assertFails(getDocs(collection(guest(), 'items')));
    await assertFails(getDocs(collection(as('boss'), 'items')));
  });
});
