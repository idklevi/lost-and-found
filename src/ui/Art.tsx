import type { ReactNode } from 'react';
import { tokens } from '../lib/match';
import type { Category, Colour, Listing } from '../lib/types';

export const SWATCH: Record<Exclude<Colour, ''>, string> = {
  black: '#2b333d', white: '#f6f8fa', grey: '#8e9aa6', silver: '#c3ccd6', gold: '#dfae3c', red: '#e5392b', orange: '#ff7a2f',
  yellow: '#ffc92e', green: '#2f9e62', blue: '#2d62e0', purple: '#7e57c2', pink: '#f58bb0', brown: '#8b5a3c', beige: '#dcc7a6',
  multicolour: '#e5392b',
};
/** Studio backdrops. Pale objects get the dark one so they stand out. */
const DARK: readonly string[] = ['white', 'silver', 'yellow', 'beige', 'gold'];
const DEFAULTS: Record<Category, string> = {
  electronics: '#3b4a5e', bags: '#8b5a3c', cards: '#2d62e0', keys: '#dfae3c', clothing: '#5b6b5e',
  accessories: 'var(--art-ink, #2b333d)', books: '#b4472f', bottles: '#3f7f7b', sports: '#d9742f', other: '#cf9d68',
};

const INK = 'var(--art-ink, #1d2833)';
/** The second key on the ring, in whichever metal the first one is not. */
const other = (c: string) => (c === SWATCH.silver || c === SWATCH.grey || c === SWATCH.white ? SWATCH.gold : SWATCH.silver);
const Shade = ({ d }: { d: string }) => <path d={d} fill="#000" opacity=".15" />;
const Shine = ({ d }: { d: string }) => <path d={d} stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".5" fill="none" />;

/** Every object stands on y=176 in a 200 by 200 box, so it can sit on a shelf. `c` is the item's colour. */
const DRAW: Record<string, (c: string) => ReactNode> = {
  bags: (c) => <>
    <path d="M80 46V34a20 20 0 0 1 40 0v12" fill="none" stroke={INK} strokeWidth="8" />
    <rect x="34" y="114" width="26" height="50" rx="10" fill={c} /><rect x="140" y="114" width="26" height="50" rx="10" fill={c} />
    <path d="M34 124a10 10 0 0 1 10-10h16v50H44a10 10 0 0 1-10-10zM140 114h16a10 10 0 0 1 10 10v30a10 10 0 0 1-10 10h-16z" fill="#000" opacity=".25" />
    <path d="M48 94c0-34 20-54 52-54s52 20 52 54v66a16 16 0 0 1-16 16H64a16 16 0 0 1-16-16z" fill={c} />
    <Shade d="M124 44c18 7 28 25 28 50v66a16 16 0 0 1-16 16h-20c16-34 18-90 8-132z" />
    <path d="M68 92c4-30 60-30 64 0" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" opacity=".55" />
    <rect x="64" y="110" width="72" height="50" rx="11" fill="#fff" opacity=".2" />
    <path d="M66 127h68" stroke={INK} strokeWidth="4" opacity=".55" /><rect x="116" y="125" width="8" height="18" rx="3" fill="#ffc92e" />
    <Shine d="M60 92c1-16 7-27 17-34" />
  </>,
  bottles: (c) => <>
    <path d="M84 34c0-22 32-22 32 0" fill="none" stroke={INK} strokeWidth="7" />
    <rect x="80" y="32" width="40" height="24" rx="6" fill={INK} /><rect x="86" y="54" width="28" height="12" fill={c} />
    <path d="M86 54h28v7H86z" fill="#000" opacity=".25" />
    <path d="M70 88c0-16 16-18 16-26h28c0 8 16 10 16 26v74a14 14 0 0 1-14 14H84a14 14 0 0 1-14-14z" fill={c} />
    <Shade d="M114 62c0 8 16 10 16 26v74a14 14 0 0 1-14 14h-12c10-30 14-80 10-114z" />
    <circle cx="97" cy="126" r="17" fill="#ffc92e" /><path d="M88 128l7 7 12-15" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    <Shine d="M80 92v14" />
  </>,
  keys: (c) => <>
    <circle cx="100" cy="46" r="24" fill="none" stroke="#7d8996" strokeWidth="7" />
    <g transform="rotate(24 100 62)"><circle cx="100" cy="88" r="17" fill="none" stroke={other(c)} strokeWidth="13" /><path d="M94 108h12v62l-6 6-6-6zM106 142h11v9h-11zM106 156h14v9h-14z" fill={other(c)} /><path d="M100 108h6v62l-6 6z" fill="#000" opacity=".15" /></g>
    <g transform="rotate(-20 100 62)"><circle cx="100" cy="90" r="19" fill="none" stroke={c} strokeWidth="14" /><path d="M93 112h14v60l-7 6-7-6zM107 142h12v9h-12zM107 157h16v9h-16z" fill={c} /><path d="M100 112h7v60l-7 6z" fill="#000" opacity=".15" /></g>
  </>,
  phone: (c) => <>
    <rect x="58" y="20" width="84" height="156" rx="17" fill={c} /><Shade d="M125 20a17 17 0 0 1 17 17v122a17 17 0 0 1-17 17h-8V20z" />
    <rect x="66" y="28" width="68" height="140" rx="10" fill="#e9f5ff" /><rect x="88" y="33" width="24" height="7" rx="3.500" fill={INK} />
    <rect x="74" y="54" width="52" height="30" rx="7" fill="#fff" /><circle cx="85" cy="69" r="6" fill="#e5392b" /><path d="M97 64h20M97 74h13" stroke="#8e9aa6" strokeWidth="4" strokeLinecap="round" />
    <g fill="#7fc0fb"><rect x="74" y="96" width="23" height="23" rx="6" /><rect x="103" y="125" width="23" height="23" rx="6" /></g><rect x="103" y="96" width="23" height="23" rx="6" fill="#ffc92e" /><rect x="74" y="125" width="23" height="23" rx="6" fill="#2f9e62" />
  </>,
  laptop: (c) => <>
    <rect x="38" y="56" width="124" height="92" rx="10" fill={c} /><rect x="46" y="64" width="108" height="76" rx="4" fill="#e9f5ff" />
    <path d="M46 120c22-26 36 6 58-14s34-12 50-2v36H46z" fill="#7fc0fb" /><circle cx="128" cy="84" r="9" fill="#ffc92e" />
    <path d="M18 150h164v10a16 16 0 0 1-16 16H34a16 16 0 0 1-16-16z" fill="#c3ccd6" /><path d="M18 163h164a16 16 0 0 1-16 13H34a16 16 0 0 1-16-13z" fill="#000" opacity=".16" /><path d="M82 150h36v5a4 4 0 0 1-4 4H86a4 4 0 0 1-4-4z" fill={INK} opacity=".4" />
  </>,
  earbuds: (c) => <>
    <path d="M44 122C36 24 164 24 156 122" fill="none" stroke={INK} strokeWidth="15" /><path d="M58 70c14-32 70-32 84 0" fill="none" stroke={c} strokeWidth="13" strokeLinecap="round" />
    <rect x="26" y="106" width="42" height="70" rx="19" fill={c} /><rect x="132" y="106" width="42" height="70" rx="19" fill={c} />
    <Shade d="M50 106a19 19 0 0 1 18 19v32a19 19 0 0 1-18 19c6-20 6-50 0-70zM156 106a19 19 0 0 1 18 19v32a19 19 0 0 1-18 19c6-20 6-50 0-70z" />
    <rect x="62" y="114" width="15" height="54" rx="7.500" fill={INK} /><rect x="123" y="114" width="15" height="54" rx="7.500" fill={INK} /><Shine d="M37 126v14" />
  </>,
  buds: (c) => <>
    <path d="M66 84V52a15 15 0 0 1 30 0v34zM104 86V52a15 15 0 0 1 30 0v32z" fill={c} /><path d="M66 52a15 15 0 0 1 9-13.700V64a9 9 0 0 1-9-9zM134 52a15 15 0 0 0-9-13.700V64a9 9 0 0 0 9-9z" fill={INK} />
    <path d="M30 104a20 20 0 0 1 20-20h100a20 20 0 0 1 20 20v44a28 28 0 0 1-28 28H58a28 28 0 0 1-28-28z" fill={c} />
    <Shade d="M136 84h14a20 20 0 0 1 20 20v44a28 28 0 0 1-28 28h-20c18-24 24-62 14-92z" /><path d="M30 106h140" stroke={INK} strokeWidth="3" opacity=".35" /><circle cx="100" cy="128" r="6" fill="#2f9e62" /><Shine d="M46 122v18" />
  </>,
  wallet: (c) => <>
    <rect x="54" y="62" width="88" height="50" rx="7" fill="#2f9e62" transform="rotate(-5 98 87)" /><rect x="46" y="70" width="96" height="50" rx="7" fill="#ffc92e" /><path d="M56 82h34" stroke={INK} strokeWidth="5" opacity=".5" strokeLinecap="round" />
    <rect x="28" y="88" width="144" height="88" rx="14" fill={c} /><Shade d="M28 150c50 12 100 8 144-14v26a14 14 0 0 1-14 14H42a14 14 0 0 1-14-14z" />
    <path d="M38 98h124" stroke="#fff" strokeWidth="3" strokeDasharray="7 6" opacity=".55" /><path d="M134 116h42v32h-42a16 16 0 0 1 0-32z" fill={INK} /><circle cx="137" cy="132" r="7" fill="#ffc92e" />
  </>,
  umbrella: (c) => <>
    <path d="M100 26v128a15 15 0 0 0 30 0" fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" />
    <path d="M16 108c2-46 38-74 84-74s82 28 84 74c-10-14-32-14-42 0-10-14-32-14-42 0-10-14-32-14-42 0-10-14-32-14-42 0z" fill={c} />
    <Shade d="M100 34c46 0 82 28 84 74-10-14-32-14-42 0-2-32-18-60-42-74z" /><path d="M100 34c-24 14-40 42-42 74 10-14 32-14 42 0z" fill="#fff" opacity=".22" />
  </>,
  cards: (c) => <>
    <path d="M68 14l26 46M132 14l-26 46" stroke={c} strokeWidth="12" /><path d="M132 14l-26 46" stroke="#000" strokeWidth="12" opacity=".18" /><rect x="90" y="52" width="20" height="20" rx="5" fill="#7d8996" />
    <rect x="52" y="66" width="96" height="110" rx="12" fill="#fff" /><path d="M52 78a12 12 0 0 1 12-12h72a12 12 0 0 1 12 12v14H52z" fill={c} /><rect x="88" y="72" width="24" height="7" rx="3.500" fill={INK} opacity=".45" />
    <rect x="64" y="102" width="36" height="42" rx="6" fill="#a9d6ff" /><circle cx="82" cy="117" r="8" fill="#8b5a3c" /><path d="M67 144c0-20 30-20 30 0z" fill="#e5392b" /><path d="M110 108h26M110 122h18M64 158h72" stroke="#c3ccd6" strokeWidth="7" strokeLinecap="round" />
  </>,
  clothing: (c) => <>
    <path d="M70 46L34 62 14 146l30 8 12-44v66h88v-66l12 44 30-8-20-84-36-16c-8 22-52 22-60 0z" fill={c} />
    <Shade d="M130 46l36 16 20 84-30 8-12-44v66h-26c14-40 18-84 12-130z" /><path d="M14 146l30 8 3-11-30-8zM186 146l-30 8-3-11 30-8zM56 166h88v10H56z" fill="#000" opacity=".22" />
    <path d="M70 46c-4-36 64-36 60 0-8 24-52 24-60 0z" fill={INK} opacity=".55" /><path d="M66 48c-6-44 74-44 68 0-4-28-64-28-68 0z" fill={c} />
    <path d="M90 62v26M110 62v20" stroke="#fff" strokeWidth="5" strokeLinecap="round" /><path d="M78 126h44l12 30H66z" fill="#000" opacity=".16" />
  </>,
  accessories: (c) => <>
    <path d="M28 112L44 66M172 112l-16-46" stroke={c} strokeWidth="9" strokeLinecap="round" />
    <path d="M84 118c6-13 26-13 32 0" fill="none" stroke={c} strokeWidth="10" />
    <path d="M16 106h74v30a37 37 0 0 1-74 0zM110 106h74v30a37 37 0 0 1-74 0z" fill={c} /><path d="M25 115h56v20a28 28 0 0 1-56 0zM119 115h56v20a28 28 0 0 1-56 0z" fill="#ff7a2f" />
    <path d="M25 115h30l-26 32c-3-4-4-8-4-12zM119 115h30l-26 32c-3-4-4-8-4-12z" fill="#fff" opacity=".4" />
  </>,
  books: (c) => <>
    <rect x="30" y="146" width="140" height="30" rx="5" fill="#2d62e0" /><path d="M42 151h128v20H42z" fill="#fff" /><path d="M42 158h128M42 165h128" stroke="#c3ccd6" strokeWidth="2" />
    <g transform="rotate(-7 60 146)"><path d="M58 26h84a7 7 0 0 1 7 7v104a7 7 0 0 1-7 7H58z" fill={c} /><path d="M58 26h16v118H58z" fill="#000" opacity=".22" /><path d="M66 134h83v3a7 7 0 0 1-7 7H66z" fill="#fff" opacity=".85" /><rect x="86" y="46" width="48" height="32" rx="4" fill="#fff" /><path d="M94 58h32M94 67h20" stroke={INK} strokeWidth="4" strokeLinecap="round" /><path d="M122 104h14v38l-7-7-7 7z" fill={INK} /></g>
  </>,
  sports: (c) => <>
    <circle cx="100" cy="112" r="64" fill={c} /><path d="M36 112h128M100 48v128M55 67c26 24 26 66 0 90M145 67c-26 24-26 66 0 90" fill="none" stroke={INK} strokeWidth="5" />
    <Shade d="M138 60a64 64 0 1 1-90 89c60 14 100-34 90-89z" /><Shine d="M62 82c5-8 11-13 18-17" />
  </>,
  other: (c) => <>
    <path d="M40 92L22 66l64-12 14 32zM160 92l18-26-64-12-14 32z" fill={c} /><path d="M40 92L22 66l64-12 14 32z" fill="#000" opacity=".12" /><path d="M40 88h120v14H40z" fill={INK} opacity=".7" />
    <path d="M40 92h120v78a6 6 0 0 1-6 6H46a6 6 0 0 1-6-6z" fill={c} /><Shade d="M124 92h36v78a6 6 0 0 1-6 6h-42z" />
    <path d="M86 122c0-20 30-20 30-1 0 13-15 12-15 24" fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" /><circle cx="101" cy="159" r="5.500" fill={INK} />
  </>,
};
const SPECIFIC = ['laptop', 'earbuds', 'wallet', 'umbrella', 'phone'];

type Subject = Pick<Listing, 'category' | 'colour' | 'title'>;

export function pickArt({ category, colour, title }: Subject) {
  const words = tokens(title);
  const kind = /airpods?\b(?! max)|buds\b/i.test(title) ? 'buds' : SPECIFIC.find((k) => words.includes(k)) ?? (category === 'electronics' ? 'phone' : category);
  const c = DEFAULTS[category] ?? DEFAULTS.other;
  return { kind: DRAW[kind] ? kind : 'other', colour: colour ? SWATCH[colour] : c, dark: DARK.includes(colour) };
}

export function Art({ of, className }: { of: Subject; className?: string }) {
  const { kind, colour } = pickArt(of);
  return <svg className={className} viewBox="0 0 200 200" aria-hidden="true">{DRAW[kind]!(colour)}</svg>;
}

export const categoryArt = (category: Category): Subject => ({ category, colour: '', title: '' });

/** The listing's photo, or a drawing of the item in its own colour. */
export function Picture({ listing, src, alt = '' }: { listing: Subject & { thumb?: string }; src?: string; alt?: string }) {
  const image = src || listing.thumb;
  return image
    ? <div className="picture"><img src={image} alt={alt} loading="lazy" /></div>
    : <div className="picture drawn" data-dark={pickArt(listing).dark ? '' : undefined}><Art of={listing} /></div>;
}
