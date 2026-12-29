/** What search engines and link previews need to know about the site's pages. Used by Seo.astro, the sitemap and llms.txt. */
import { NAV, sectionOf, type Lang } from './i18n';

/**
 * The words on each sharing image in public/social/, by the page's English path. scripts/social-cards.mjs draws the
 * images from this list, so run it again after changing a line here. No rates or prices: a shared image never updates.
 */
export const CARDS: Record<string, { file: string; en: string; hi: string }> = {
  '/': { file: 'home', en: 'Government bonds and gold, explained', hi: 'सरकारी बॉन्ड और सोना, आसान भाषा में' },
  '/start': { file: 'start', en: 'New to bonds? Start from scratch', hi: 'बॉन्ड में नए हैं? शुरू से समझें' },
  '/india': { file: 'rates', en: "Today's bond rates and gold price", hi: 'आज की बॉन्ड दरें और सोने का भाव' },
  '/india/news': { file: 'news', en: 'What the headlines mean for bonds', hi: 'सुर्ख़ियों का बॉन्ड पर असर' },
  '/india/bonds': { file: 'bonds', en: 'Look up any bond that trades on NSE', hi: 'NSE पर बिकने वाला कोई भी बॉन्ड खोजें' },
  '/india/bond-types': { file: 'bond-types', en: 'Types of bonds, side by side', hi: 'हर तरह के बॉन्ड, आमने-सामने' },
  '/india/portfolio': { file: 'portfolio', en: 'See what your holdings add up to', hi: 'देखें, आपका निवेश कुल कितना है' },
  '/india/park-money': { file: 'park-money', en: 'Where to park money, after tax', hi: 'पैसा कहाँ रखें, टैक्स के बाद' },
  '/india/check-quote': { file: 'check-quote', en: 'Is that bond price fair?', hi: 'क्या बॉन्ड का यह दाम सही है?' },
  '/india/gold-bond': { file: 'gold-bond', en: 'What is your gold bond worth?', hi: 'आपका गोल्ड बॉन्ड कितने का है?' },
  '/india/etfs': { file: 'etfs', en: 'Gold and bond ETFs, after fees and tax', hi: 'गोल्ड और बॉन्ड ईटीएफ़, फ़ीस और टैक्स के बाद' },
  '/india/etfs/compare': { file: 'etf-compare', en: 'Gold, bond and share ETFs, side by side', hi: 'सोना, बॉन्ड और शेयर वाले ईटीएफ़, आमने-सामने' },
  '/india/etfs/list': { file: 'etf-list', en: 'Find an ETF, then check it yourself', hi: 'ईटीएफ़ खोजें, फिर ख़ुद जाँचें' },
};

/** The sharing image for a page: its own, the directory's for a single bond, otherwise the home page's. */
export function cardFor(path: string, lang: Lang): { image: string; alt: string } {
  const card = CARDS[path] ?? (path.startsWith('/india/bonds/') ? CARDS['/india/bonds'] : CARDS['/']);
  return { image: `/social/${card.file}-${lang}.png`, alt: `Aureus: ${card[lang]}` };
}

/** The pages above this one, home first. Tools has no page of its own, so its pages sit directly under home. */
export function parents(path: string, lang: Lang): { name: string; path: string }[] {
  if (path === '/') return [];
  const home = { name: lang === 'hi' ? 'होम' : 'Home', path: '/' };
  const up = sectionOf(path);
  if (!up?.path || up.path === path) return [home];
  return [home, { name: up.id === 'etfs' ? up.label[lang] : up.pages.find((p) => p.path === up.path)!.label[lang], path: up.path }];
}

/** Every page except the single-bond ones, by English path. lib/seo.test.ts checks this against src/pages. */
export const MAIN_PAGES = ['/', ...NAV.flatMap((s) => s.pages.map((p) => p.path)), '/support', '/privacy', '/terms'];
