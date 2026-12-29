/** Two languages: English at /, Hindi under /hi. Every page exists in both. */
export type Lang = 'en' | 'hi';

export const langOf = (path: string): Lang => (/^\/hi(\/|$)/.test(path) ? 'hi' : 'en');

/** The English path for any page: /hi/start → /start, /hi → /. */
export const enPath = (path: string) => path.replace(/^\/hi(?=\/|$)/, '') || '/';

/** A site path in the given language: href('hi', '/start') → /hi/start. Anchors and external links pass through. */
export function href(lang: Lang, path: string): string {
  if (lang === 'en' || !path.startsWith('/')) return path;
  const [p, hash = ''] = path.split('#');
  const base = enPath(p);
  return `${base === '/' ? '/hi' : `/hi${base}`}${hash ? `#${hash}` : ''}`;
}

/** The same page in the other language. */
export const otherLang = (lang: Lang): Lang => (lang === 'en' ? 'hi' : 'en');

/* ---------- the menu: five items, with the other pages one level below ---------- */

export interface NavPage {
  path: string; // the English path
  label: Record<Lang, string>;
  note: Record<Lang, string>;
}
export interface NavSection {
  id: 'learn' | 'rates' | 'bonds' | 'etfs' | 'tools';
  label: Record<Lang, string>;
  /** The section's own page. Tools has none, so its menu item goes to its first page (see startOf). */
  path?: string;
  pages: NavPage[];
}

export const NAV: NavSection[] = [
  {
    id: 'learn',
    label: { en: 'Learn', hi: 'सीखें' },
    path: '/start',
    pages: [{ path: '/start', label: { en: 'Bonds from scratch', hi: 'बॉन्ड, शुरू से' }, note: { en: 'Five minutes, no jargon', hi: 'पाँच मिनट, आसान शब्दों में' } }],
  },
  {
    id: 'rates',
    label: { en: 'Rates', hi: 'दरें' },
    path: '/india',
    pages: [
      { path: '/india', label: { en: "Today's rates", hi: 'आज की दरें' }, note: { en: 'Bonds, gold, India and the US', hi: 'बॉन्ड, सोना, भारत और अमेरिका' } },
      { path: '/india/news', label: { en: 'News', hi: 'ख़बरें' }, note: { en: 'What the headlines mean for bonds', hi: 'सुर्ख़ियों का बॉन्ड पर असर' } },
    ],
  },
  {
    id: 'bonds',
    label: { en: 'Bonds', hi: 'बॉन्ड' },
    path: '/india/bonds',
    pages: [
      { path: '/india/bonds', label: { en: 'Find a bond', hi: 'बॉन्ड खोजें' }, note: { en: 'Every bond that trades on NSE', hi: 'NSE पर बिकने वाले सभी बॉन्ड' } },
      { path: '/india/bond-types', label: { en: 'Compare types', hi: 'प्रकारों की तुलना' }, note: { en: 'Side by side, with the risks', hi: 'आमने-सामने, जोखिम के साथ' } },
      { path: '/india/gold-bond', label: { en: 'Gold bond', hi: 'गोल्ड बॉन्ड' }, note: { en: 'What yours is worth, and when to sell', hi: 'आपका बॉन्ड कितने का है, कब बेचें' } },
    ],
  },
  {
    id: 'etfs',
    label: { en: 'ETFs', hi: 'ईटीएफ़' },
    path: '/india/etfs',
    pages: [
      { path: '/india/etfs', label: { en: 'How they work', hi: 'कैसे काम करते हैं' }, note: { en: 'What you keep after fees and tax', hi: 'फ़ीस और टैक्स के बाद क्या बचेगा' } },
      { path: '/india/etfs/list', label: { en: 'Find an ETF', hi: 'ईटीएफ़ खोजें' }, note: { en: 'Names, official links and six checks', hi: 'नाम, आधिकारिक लिंक और छह जाँच' } },
      { path: '/india/etfs/compare', label: { en: 'Compare types', hi: 'प्रकारों की तुलना' }, note: { en: 'Gold, silver, bonds and shares', hi: 'सोना, चाँदी, बॉन्ड और शेयर' } },
    ],
  },
  {
    id: 'tools',
    label: { en: 'Tools', hi: 'टूल' },
    pages: [
      { path: '/india/portfolio', label: { en: 'My portfolio', hi: 'मेरा पोर्टफ़ोलियो' }, note: { en: 'Import it from Zerodha or Groww', hi: 'Zerodha या Groww से लाएँ' } },
      { path: '/india/park-money', label: { en: 'Park money', hi: 'पैसा कहाँ रखें' }, note: { en: "See what's left after tax", hi: 'देखें, टैक्स के बाद क्या बचेगा' } },
      { path: '/india/check-quote', label: { en: 'Check a price', hi: 'दाम जाँचें' }, note: { en: 'Is that bond app overcharging?', hi: 'कहीं ऐप ज़्यादा तो नहीं ले रहा?' } },
    ],
  },
];

/** Where a section's menu item goes. Its other pages are in the row below the menu. */
export const startOf = (s: NavSection) => s.path ?? s.pages[0].path;

/** Which menu item a page sits under, from its English path. A single bond's page sits under Bonds. */
export const sectionOf = (path: string): NavSection | undefined =>
  NAV.find((s) => s.pages.some((p) => p.path === path)) ?? (path.startsWith('/india/bonds/') ? NAV.find((s) => s.id === 'bonds') : undefined);

/** Where the footer's contact link goes: the owner's GitHub profile. */
export const CONTACT_URL = 'https://github.com/sukantsaumya';
/** The site's code, also linked in the footer. */
export const SOURCE_URL = 'https://github.com/sukantsaumya/aureus';
