import { priceText } from './bondRows';
import { date, rupees } from './format';
import { href } from './i18n';
import { reading, type Alert, type PortfolioData } from './portfolio';

const SITE = 'https://aureus.amplify.app';

/** The email for one alert, as plain text, in the language its owner chose it in. */
export function letter(a: Pick<Alert, 'what' | 'isin' | 'direction' | 'level' | 'lang'>, data: PortfolioData): { subject: string; text: string } {
  const hi = a.lang === 'hi';
  const show = (x: number) => (a.what === 'yield10y' ? `${x.toFixed(2)}%` : a.what === 'gold' ? rupees(x) : priceText(x));
  const bond = data.bonds.find((b) => b.isin === a.isin);
  const what = a.what === 'yield10y' ? (hi ? '10 साल की सरकारी यील्ड' : 'The 10-year government yield') : a.what === 'gold' ? (hi ? 'सोना (प्रति ग्राम)' : 'Gold, per gram,') : bond![a.lang];
  const now = show(reading(a, data)!);
  const page = SITE + href(a.lang, '/india/portfolio');
  return hi
    ? {
        subject: `${what}: ${now}`,
        text: `${what} अब ${now} है। आपने ${show(a.level)} ${a.direction === 'above' ? 'या उससे ऊपर' : 'या उससे नीचे'} पहुँचने पर बताने को कहा था।\n\nये ${date(data.asof, 'hi')} तक की कीमतें हैं। यह सिर्फ़ जानकारी है, ख़रीदने या बेचने की सलाह नहीं।\n\nयह अलर्ट दोबारा नहीं भेजा जाएगा। अपने अलर्ट यहाँ बदलें: ${page}\n`,
      }
    : {
        subject: `${what.replace(/,$/, '')} is at ${now}`,
        text: `${what} is at ${now}. You asked to hear when it ${a.direction === 'above' ? 'rose' : 'fell'} to ${show(a.level)}.\n\nPrices are up to ${date(data.asof)}. This is information, not advice to buy or sell.\n\nThis alert won't be sent again. Change your alerts here: ${page}\n`,
      };
}
