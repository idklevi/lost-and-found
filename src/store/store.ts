import type { Ai } from '../lib/ai';
import type { Claim, Flag, Listing, ListingInput, Message, User } from '../lib/types';

type Stop = () => void;
type Fail = (message: string) => void;

/** Everything the UI needs from a backend. Firebase and the demo both implement it. */
export interface Store {
  mode: 'live' | 'demo';
  /** Null when Gemini is unavailable; the word-based matcher still runs. */
  ai: Ai | null;

  onUser(cb: (user: User | null) => void): Stop;
  signInGoogle(): Promise<void>;
  signInEmail(email: string, password: string): Promise<void>;
  register(name: string, email: string, password: string): Promise<void>;
  resetPassword(email: string): Promise<void>;
  sendVerification(): Promise<void>;
  refreshUser(): Promise<void>;
  signOut(): Promise<void>;
  isAdmin(userId: string): Promise<boolean>;

  onListings(cb: (listings: Listing[]) => void, fail: Fail): Stop;
  /** Everything one person posted, however old. */
  onOwnListings(userId: string, cb: (listings: Listing[]) => void, fail: Fail): Stop;
  /** For links to listings that are no longer among the newest ones. */
  getListing(id: string): Promise<Listing | null>;
  getPhoto(listingId: string): Promise<string>;
  getSecret(listingId: string): Promise<string>;
  createListing(input: ListingInput, photo: string, secret: string): Promise<string>;
  setListingStatus(id: string, status: Listing['status']): Promise<void>;
  deleteListing(id: string): Promise<void>;

  onClaims(userId: string, cb: (claims: Claim[]) => void, fail: Fail): Stop;
  createClaim(listing: Listing, name: string, message: string): Promise<string>;
  setClaimStatus(claim: Claim, status: 'accepted' | 'declined'): Promise<void>;
  onMessages(claimId: string, cb: (messages: Message[]) => void, fail: Fail): Stop;
  sendMessage(claim: Claim, text: string): Promise<void>;
  markRead(claim: Claim): Promise<void>;

  flagListing(listingId: string, reason: string): Promise<void>;
  onFlags(cb: (flags: Flag[]) => void, fail: Fail): Stop;
  dismissFlag(id: string): Promise<void>;
}

export const claimIdFor = (listingId: string, userId: string) => `${listingId}_${userId}`;
