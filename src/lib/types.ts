export const CATEGORIES = {
  electronics: 'Electronics',
  bags: 'Bags',
  cards: 'Cards & ID',
  keys: 'Keys',
  clothing: 'Clothing',
  accessories: 'Accessories',
  books: 'Books & stationery',
  bottles: 'Bottles & containers',
  sports: 'Sports gear',
  other: 'Other',
} as const;
export type Category = keyof typeof CATEGORIES;

export const COLOURS = [
  'black', 'white', 'grey', 'silver', 'gold', 'red', 'orange', 'yellow',
  'green', 'blue', 'purple', 'pink', 'brown', 'beige', 'multicolour',
] as const;
export type Colour = (typeof COLOURS)[number] | '';

export type Kind = 'lost' | 'found';

export interface ListingInput {
  kind: Kind;
  title: string;
  category: Category;
  colour: Colour;
  brand: string;
  description: string;
  location: string;
  /** Day it was lost or found, YYYY-MM-DD. */
  date: string;
  ownerName: string;
  /** Small preview kept on the listing itself, as a data URL. */
  thumb: string;
}

export interface Listing extends ListingInput {
  id: string;
  ownerId: string;
  status: 'open' | 'resolved';
  createdAt: number;
}

export interface Claim {
  id: string;
  listingId: string;
  listingTitle: string;
  listingKind: Kind;
  ownerId: string;
  ownerName: string;
  claimantId: string;
  claimantName: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: number;
  lastMessage: string;
  lastMessageAt: number;
  lastSenderId: string;
  ownerReadAt: number;
  claimantReadAt: number;
}

export interface Message {
  id: string;
  senderId: string;
  text: string;
  createdAt: number;
}

export interface Flag {
  id: string;
  listingId: string;
  reporterId: string;
  reason: string;
  createdAt: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  verified: boolean;
}

export const LIMITS = {
  title: 80, brand: 40, description: 1000, location: 120, name: 60, secret: 300, message: 1000, reason: 300,
  thumb: 30_000, photo: 600_000,
} as const;
