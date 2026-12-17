/**
 * Every kind of bond a person in India is likely to meet, with the same facts for each, so they can be compared.
 * Government yields come from the day's CCIL data (see `Live`); the rest are fixed or indicative, each with an
 * "as of" note. Figures checked in December 2026 against RBI releases and several bond platforms; update the
 * FRSB rate every January and July, when the RBI resets it.
 */
import type { Lang } from './i18n';

type L = Record<Lang, string>;
export type Goal = 'safest' | 'beat-fd' | 'income' | 'short' | 'tax-gain' | 'high-slab' | 'gold';
export type Tone = 'gov' | 'gold' | 'psu' | 'risk' | 'fund' | 'base';

/** Today's yields from the site's data, passed in by the page. */
export interface Live {
  tbill: number; // 364-day T-bill
  gsec5: number; // ~5-year central government bond
  gsec10: number; // 10-year central government bond
  sdl: number; // state bond of similar length: 10-year + today's average state spread
  tbillName: string;
  gsec10Name: string;
  sdlName: string;
  asOf: string; // date of the data, formatted for the page language
}

export type Yield =
  | { kind: 'live'; key: 'tbill' | 'gsec5' | 'gsec10' | 'sdl' }
  | { kind: 'aaa' } // 5-year G-Sec + 0.6–0.8%
  | { kind: 'fixed'; v: number; asOf: L }
  | { kind: 'range'; lo: number; hi: number; note: L }
  | { kind: 'none'; big: L; note: L };

export interface BondType {
  id: string;
  tone: Tone;
  name: L;
  what: L;
  examples: (live: Live) => string[];
  issuer: L;
  /** Chance of being repaid in full, 1 (low) to 5 (as safe as it gets in India). */
  safety: 1 | 2 | 3 | 4 | 5;
  /** How much the price moves if you sell early: 0 means it can't be sold. */
  swings: 0 | 1 | 2 | 3 | 4 | 5;
  yield: Yield;
  min: L;
  tenure: L;
  tax: L;
  taxKind: 'slab' | 'free' | 'gold' | 'fund';
  sell: 'easy' | 'ok' | 'hard' | 'no';
  sellNote: L;
  buy: L;
  watch: L;
  goals: Goal[];
}

export const GOALS: { id: Goal; label: L }[] = [
  { id: 'safest', label: { en: 'As safe as possible', hi: 'जितना हो सके सुरक्षित' } },
  { id: 'beat-fd', label: { en: 'Beat my FD', hi: 'एफडी से ज़्यादा' } },
  { id: 'income', label: { en: 'Regular income', hi: 'नियमित आमदनी' } },
  { id: 'short', label: { en: 'Under a year', hi: 'एक साल से कम' } },
  { id: 'tax-gain', label: { en: 'Just sold property', hi: 'अभी प्रॉपर्टी बेची है' } },
  { id: 'high-slab', label: { en: 'I pay 30% tax', hi: 'मैं 30% टैक्स देता/देती हूँ' } },
  { id: 'gold', label: { en: 'Gold', hi: 'सोना' } },
];

// Rates that change on announcements: update here and both the Bond types page and the question helper follow.
export const FRSB_RATE = 8.05;
export const FRSB_PERIOD = { en: 'July–December 2026', hi: 'जुलाई–दिसंबर 2026' };
export const CG_RATE = 5.25;
export const FD_RATE = 6.6; // big-bank 1–2 year FDs, about 6.5–6.75% (December 2026)

export const TYPES: BondType[] = [
  {
    id: 'fd',
    tone: 'base',
    name: { en: 'Bank fixed deposit', hi: 'बैंक फिक्स्ड डिपॉज़िट' },
    what: {
      en: 'Not a bond, but what most people compare against: you lend to a bank for a fixed time at a fixed rate.',
      hi: 'बॉन्ड नहीं, लेकिन ज़्यादातर लोग इसी से तुलना करते हैं: आप एक तय समय और तय दर पर बैंक को पैसा देते हैं।',
    },
    examples: () => ['SBI 1-year FD', 'HDFC Bank 2-year FD'],
    issuer: { en: 'Your bank', hi: 'आपका बैंक' },
    safety: 5,
    swings: 1,
    yield: { kind: 'fixed', v: FD_RATE, asOf: { en: 'big banks, 1–2 years, about 6.5–6.75% (Dec 2026)', hi: 'बड़े बैंक, 1–2 साल, लगभग 6.5–6.75% (दिसंबर 2026)' } },
    min: { en: 'Often ₹1,000', hi: 'अक्सर ₹1,000' },
    tenure: { en: '7 days to 10 years', hi: '7 दिन से 10 साल' },
    tax: { en: 'Interest taxed at your slab rate; the bank deducts TDS.', hi: 'ब्याज पर आपकी स्लैब दर से टैक्स; बैंक TDS काटता है।' },
    taxKind: 'slab',
    sell: 'easy',
    sellNote: { en: 'Break it any time, usually for a small penalty.', hi: 'कभी भी तोड़ सकते हैं, आमतौर पर थोड़े जुर्माने के साथ।' },
    buy: { en: 'Your bank’s app or branch.', hi: 'अपने बैंक का ऐप या शाखा।' },
    watch: {
      en: 'Deposit insurance covers up to ₹5 lakh per person per bank.',
      hi: 'डिपॉज़िट बीमा हर बैंक में प्रति व्यक्ति ₹5 लाख तक कवर करता है।',
    },
    goals: ['safest', 'short'],
  },
  {
    id: 'tbill',
    tone: 'gov',
    name: { en: 'Treasury bills (T-bills)', hi: 'ट्रेज़री बिल (टी-बिल)' },
    what: {
      en: 'Short loans to the central government. You pay less than face value and get the full amount back; the difference is your return.',
      hi: 'केंद्र सरकार को छोटी अवधि का कर्ज़। आप फेस वैल्यू से कम देते हैं और पूरी रक़म वापस पाते हैं; यही अंतर आपकी कमाई है।',
    },
    examples: (l) => [l.tbillName, '91 DTB', '182 DTB'],
    issuer: { en: 'Government of India', hi: 'भारत सरकार' },
    safety: 5,
    swings: 1,
    yield: { kind: 'live', key: 'tbill' },
    min: { en: '₹10,000 at auction', hi: 'नीलामी में ₹10,000' },
    tenure: { en: '91, 182 or 364 days', hi: '91, 182 या 364 दिन' },
    tax: { en: 'The gain is taxed at your slab rate. No TDS.', hi: 'कमाई पर आपकी स्लैब दर से टैक्स। TDS नहीं कटता।' },
    taxKind: 'slab',
    sell: 'hard',
    sellNote: { en: 'Possible, but few buyers for small amounts. Plan to hold; it’s short anyway.', hi: 'संभव है, पर छोटी रक़म के ख़रीदार कम हैं। रखने की योजना बनाएँ; अवधि वैसे भी छोटी है।' },
    buy: { en: 'RBI Retail Direct (no fees), NSE goBID, or your broker.', hi: 'आरबीआई रिटेल डायरेक्ट (बिना फ़ीस), NSE goBID, या आपका ब्रोकर।' },
    watch: { en: 'No interest payments in between: you get it all at the end.', hi: 'बीच में कोई ब्याज नहीं: पूरा पैसा आख़िर में मिलता है।' },
    goals: ['safest', 'short'],
  },
  {
    id: 'gsec',
    tone: 'gov',
    name: { en: 'Central government bonds (G-Secs)', hi: 'केंद्र सरकार के बॉन्ड (जी-सेक)' },
    what: {
      en: 'Longer loans to the Government of India that pay interest every six months and return your money at maturity.',
      hi: 'भारत सरकार को लंबी अवधि का कर्ज़, जो हर छह महीने ब्याज देता है और मैच्योरिटी पर आपका पैसा लौटाता है।',
    },
    examples: (l) => [l.gsec10Name, 'FRB 2034 (floating rate)', 'Sovereign green bonds'],
    issuer: { en: 'Government of India', hi: 'भारत सरकार' },
    safety: 5,
    swings: 3,
    yield: { kind: 'live', key: 'gsec10' },
    min: { en: '₹10,000 at auction', hi: 'नीलामी में ₹10,000' },
    tenure: { en: '2 to 40 years', hi: '2 से 40 साल' },
    tax: { en: 'Interest taxed at your slab rate. No TDS, so declare it yourself.', hi: 'ब्याज पर आपकी स्लैब दर से टैक्स। TDS नहीं कटता, इसलिए ख़ुद बताना होगा।' },
    taxKind: 'slab',
    sell: 'ok',
    sellNote: { en: 'Can be sold, but the price moves with interest rates, and longer bonds move more.', hi: 'बेच सकते हैं, पर कीमत ब्याज दरों के साथ बदलती है, और लंबे बॉन्ड ज़्यादा बदलते हैं।' },
    buy: { en: 'RBI Retail Direct (no fees), NSE goBID, or your broker.', hi: 'आरबीआई रिटेल डायरेक्ट (बिना फ़ीस), NSE goBID, या आपका ब्रोकर।' },
    watch: { en: 'Selling before maturity can mean a loss if rates have risen.', hi: 'मैच्योरिटी से पहले बेचने पर, अगर दरें बढ़ गई हों, तो नुक़सान हो सकता है।' },
    goals: ['safest', 'beat-fd', 'income'],
  },
  {
    id: 'sdl',
    tone: 'gov',
    name: { en: 'State government bonds (SDLs)', hi: 'राज्य सरकार के बॉन्ड (एसडीएल)' },
    what: {
      en: 'Like G-Secs, but issued by a state. They usually pay a little more for being a little harder to sell.',
      hi: 'जी-सेक जैसे ही, पर किसी राज्य द्वारा जारी। बेचना थोड़ा मुश्किल होने के कारण आमतौर पर थोड़ा ज़्यादा देते हैं।',
    },
    examples: (l) => [l.sdlName],
    issuer: { en: 'A state government, with the RBI handling payments', hi: 'कोई राज्य सरकार, भुगतान आरबीआई संभालता है' },
    safety: 5,
    swings: 3,
    yield: { kind: 'live', key: 'sdl' },
    min: { en: '₹10,000 at auction', hi: 'नीलामी में ₹10,000' },
    tenure: { en: '2 to 30 years', hi: '2 से 30 साल' },
    tax: { en: 'Interest taxed at your slab rate. No TDS.', hi: 'ब्याज पर आपकी स्लैब दर से टैक्स। TDS नहीं कटता।' },
    taxKind: 'slab',
    sell: 'hard',
    sellNote: { en: 'Fewer buyers than for central bonds. Plan to hold to maturity.', hi: 'केंद्र के बॉन्ड से कम ख़रीदार। मैच्योरिटी तक रखने की योजना बनाएँ।' },
    buy: { en: 'RBI Retail Direct, NSE goBID, or your broker.', hi: 'आरबीआई रिटेल डायरेक्ट, NSE goBID, या आपका ब्रोकर।' },
    watch: { en: 'No Indian state has ever missed a payment on these.', hi: 'किसी भी भारतीय राज्य ने इन पर कभी भुगतान नहीं चूका है।' },
    goals: ['safest', 'beat-fd', 'income'],
  },
  {
    id: 'frsb',
    tone: 'gov',
    name: { en: 'RBI Floating Rate Savings Bonds', hi: 'आरबीआई फ्लोटिंग रेट सेविंग्स बॉन्ड' },
    what: {
      en: 'A 7-year government savings bond whose rate resets every six months to the NSC rate plus 0.35%.',
      hi: '7 साल का सरकारी बचत बॉन्ड, जिसकी दर हर छह महीने NSC दर + 0.35% पर फिर से तय होती है।',
    },
    examples: () => ['FRSB 2020 (Taxable)'],
    issuer: { en: 'Government of India', hi: 'भारत सरकार' },
    safety: 5,
    swings: 0,
    yield: { kind: 'fixed', v: FRSB_RATE, asOf: { en: `${FRSB_PERIOD.en}, set by the RBI`, hi: `${FRSB_PERIOD.hi}, आरबीआई द्वारा तय` } },
    min: { en: '₹1,000', hi: '₹1,000' },
    tenure: { en: '7 years', hi: '7 साल' },
    tax: { en: 'Interest taxed at your slab rate; TDS applies.', hi: 'ब्याज पर आपकी स्लैब दर से टैक्स; TDS कटता है।' },
    taxKind: 'slab',
    sell: 'no',
    sellNote: { en: 'Can’t be sold. Only senior citizens can exit early, after 4–6 years depending on age.', hi: 'बेच नहीं सकते। सिर्फ़ वरिष्ठ नागरिक उम्र के हिसाब से 4–6 साल बाद जल्दी निकल सकते हैं।' },
    buy: { en: 'At the main public and private banks (SBI, HDFC Bank, ICICI Bank, Axis and others).', hi: 'मुख्य सरकारी और निजी बैंकों में (SBI, HDFC बैंक, ICICI बैंक, Axis और अन्य)।' },
    watch: { en: 'Interest is paid out every six months; there’s no option to let it build up. Residents only.', hi: 'ब्याज हर छह महीने मिलता है; इसे जमा होने देने का विकल्प नहीं। सिर्फ़ भारत के निवासियों के लिए।' },
    goals: ['safest', 'beat-fd', 'income'],
  },
  {
    id: 'sgb',
    tone: 'gold',
    name: { en: 'Sovereign Gold Bonds (SGBs)', hi: 'सॉवरेन गोल्ड बॉन्ड (एसजीबी)' },
    what: {
      en: 'Government bonds priced in grams of gold: you get the gold price at the end, plus 2.5% a year interest on what you paid at issue.',
      hi: 'सोने के ग्राम में तय सरकारी बॉन्ड: आख़िर में सोने का भाव मिलता है, साथ में इश्यू कीमत पर 2.5% सालाना ब्याज।',
    },
    examples: () => ['SGB 2023-24 Series IV', 'SGBs on NSE/BSE'],
    issuer: { en: 'Government of India (through the RBI)', hi: 'भारत सरकार (आरबीआई के ज़रिए)' },
    safety: 5,
    swings: 5,
    yield: { kind: 'none', big: { en: 'Gold price + 2.5%', hi: 'सोने का भाव + 2.5%' }, note: { en: 'Follows the gold price, plus 2.5% a year interest', hi: 'सोने के भाव के साथ चलता है, साथ में 2.5% सालाना ब्याज' } },
    min: { en: '1 gram', hi: '1 ग्राम' },
    tenure: { en: '8 years (RBI buys back from year 5)', hi: '8 साल (आरबीआई 5वें साल से वापस लेता है)' },
    tax: { en: 'Interest at your slab rate. The gain is tax-free only if you subscribed at issue and hold to maturity (rules from 1 April 2026).', hi: 'ब्याज पर स्लैब दर से टैक्स। मुनाफ़ा तभी टैक्स-फ़्री है जब इश्यू में लिया हो और मैच्योरिटी तक रखा हो (1 अप्रैल 2026 से नियम)।' },
    taxKind: 'gold',
    sell: 'ok',
    sellNote: { en: 'Trade on NSE/BSE, often a little below the gold price.', hi: 'NSE/BSE पर बिकते हैं, अक्सर सोने के भाव से थोड़ा नीचे।' },
    buy: { en: 'Only on the stock exchange now: no new series since February 2024.', hi: 'अब सिर्फ़ स्टॉक एक्सचेंज पर: फ़रवरी 2024 के बाद कोई नई सीरीज़ नहीं।' },
    watch: { en: 'Bought on the exchange, the gain is taxed even at maturity under the 2026 rules.', hi: '2026 के नियमों में एक्सचेंज से ख़रीदे बॉन्ड पर मैच्योरिटी पर भी मुनाफ़े पर टैक्स लगता है।' },
    goals: ['gold'],
  },
  {
    id: 'cg54',
    tone: 'psu',
    name: { en: 'Capital gains bonds (54EC)', hi: 'कैपिटल गेन बॉन्ड (54EC)' },
    what: {
      en: 'Bonds you buy with the profit from selling land or a building, to avoid paying long-term capital gains tax on it. Now under Section 85 of the new Income Tax Act.',
      hi: 'ज़मीन या मकान बेचने के मुनाफ़े से ख़रीदे जाने वाले बॉन्ड, ताकि उस पर लॉन्ग-टर्म कैपिटल गेन टैक्स न देना पड़े। अब नए आयकर अधिनियम की धारा 85 के तहत।',
    },
    examples: () => ['REC 54EC', 'PFC 54EC', 'IRFC 54EC', 'HUDCO 54EC'],
    issuer: { en: 'Government-owned companies: REC, PFC, IRFC, HUDCO', hi: 'सरकारी कंपनियाँ: REC, PFC, IRFC, HUDCO' },
    safety: 4,
    swings: 0,
    yield: { kind: 'fixed', v: CG_RATE, asOf: { en: 'paid yearly (Nov 2026)', hi: 'सालाना भुगतान (नवंबर 2026)' } },
    min: { en: '₹20,000; up to ₹50 lakh a year', hi: '₹20,000; साल में ₹50 लाख तक' },
    tenure: { en: '5 years, locked', hi: '5 साल, लॉक' },
    tax: { en: 'Saves the capital gains tax on the sale. The interest itself is taxed at your slab rate.', hi: 'बिक्री पर कैपिटल गेन टैक्स बचता है। ब्याज पर आपकी स्लैब दर से टैक्स लगता है।' },
    taxKind: 'slab',
    sell: 'no',
    sellNote: { en: 'Can’t be sold or transferred for 5 years.', hi: '5 साल तक न बेच सकते हैं, न किसी को दे सकते हैं।' },
    buy: { en: 'Through the issuer’s website, banks, or a broker, within 6 months of your sale.', hi: 'बिक्री के 6 महीने के भीतर, जारीकर्ता की वेबसाइट, बैंक या ब्रोकर से।' },
    watch: { en: 'The low rate only makes sense because of the tax saved: 12.5% of the gain or more.', hi: 'कम दर तभी समझदारी है जब टैक्स बचे: मुनाफ़े का 12.5% या ज़्यादा।' },
    goals: ['tax-gain'],
  },
  {
    id: 'taxfree',
    tone: 'psu',
    name: { en: 'Tax-free PSU bonds', hi: 'टैक्स-फ़्री पीएसयू बॉन्ड' },
    what: {
      en: 'Bonds from government-owned companies whose interest is completely tax-free. None issued since 2016, so you buy them second-hand.',
      hi: 'सरकारी कंपनियों के बॉन्ड जिनका ब्याज पूरी तरह टैक्स-फ़्री है। 2016 के बाद नए जारी नहीं हुए, इसलिए दूसरों से ख़रीदने होते हैं।',
    },
    examples: () => ['NHAI tax-free bonds', 'IRFC tax-free bonds', 'REC tax-free bonds'],
    issuer: { en: 'Government-owned companies like NHAI, IRFC, REC, PFC', hi: 'NHAI, IRFC, REC, PFC जैसी सरकारी कंपनियाँ' },
    safety: 4,
    swings: 3,
    yield: { kind: 'range', lo: 4.5, hi: 6.5, note: { en: 'tax-free; depends on the bond and its price', hi: 'टैक्स-फ़्री; बॉन्ड और उसकी कीमत पर निर्भर' } },
    min: { en: 'One bond, often ₹1,000 face value', hi: 'एक बॉन्ड, अक्सर ₹1,000 फेस वैल्यू' },
    tenure: { en: 'Whatever is left, up to about 10 years', hi: 'जितनी अवधि बची हो, लगभग 10 साल तक' },
    tax: { en: 'Interest is tax-free. A gain from selling is taxed.', hi: 'ब्याज टैक्स-फ़्री। बेचने पर हुए मुनाफ़े पर टैक्स।' },
    taxKind: 'free',
    sell: 'hard',
    sellNote: { en: 'Trade on NSE/BSE, but trading is thin: you may wait or accept a lower price.', hi: 'NSE/BSE पर बिकते हैं, पर कारोबार कम है: इंतज़ार करना या कम कीमत लेनी पड़ सकती है।' },
    buy: { en: 'On NSE/BSE through your broker, or a bond platform.', hi: 'अपने ब्रोकर से NSE/BSE पर, या किसी बॉन्ड प्लेटफ़ॉर्म से।' },
    watch: { en: 'They often trade above face value: check the yield, not the coupon.', hi: 'ये अक्सर फेस वैल्यू से ऊपर बिकते हैं: कूपन नहीं, यील्ड देखें।' },
    goals: ['high-slab', 'income'],
  },
  {
    id: 'psu',
    tone: 'psu',
    name: { en: 'PSU and AAA company bonds', hi: 'पीएसयू और AAA कंपनियों के बॉन्ड' },
    what: {
      en: 'Bonds from government-owned companies and the highest-rated private companies. A little more than government bonds, for a little more risk.',
      hi: 'सरकारी कंपनियों और सबसे ऊँची रेटिंग वाली निजी कंपनियों के बॉन्ड। सरकारी बॉन्ड से थोड़ा ज़्यादा, थोड़े ज़्यादा जोखिम के बदले।',
    },
    examples: () => ['NABARD', 'REC', 'PFC', 'AAA-rated company bonds'],
    issuer: { en: 'PSUs and top-rated companies', hi: 'पीएसयू और ऊँची रेटिंग वाली कंपनियाँ' },
    safety: 4,
    swings: 2,
    yield: { kind: 'aaa' },
    min: { en: '₹10,000 for many new issues; ₹1 lakh for some older ones', hi: 'कई नए इश्यू में ₹10,000; कुछ पुराने में ₹1 लाख' },
    tenure: { en: '1 to 15 years', hi: '1 से 15 साल' },
    tax: { en: 'Interest taxed at your slab rate.', hi: 'ब्याज पर आपकी स्लैब दर से टैक्स।' },
    taxKind: 'slab',
    sell: 'ok',
    sellNote: { en: 'Listed bonds can be sold on NSE/BSE, though not always quickly.', hi: 'लिस्टेड बॉन्ड NSE/BSE पर बेच सकते हैं, हालाँकि हमेशा जल्दी नहीं।' },
    buy: { en: 'SEBI-registered online bond platforms, or your broker.', hi: 'सेबी-रजिस्टर्ड ऑनलाइन बॉन्ड प्लेटफ़ॉर्म, या आपका ब्रोकर।' },
    watch: { en: 'Check the credit rating (AAA is the top) and the yield after the platform’s price.', hi: 'क्रेडिट रेटिंग देखें (AAA सबसे ऊँची) और प्लेटफ़ॉर्म की कीमत के बाद की यील्ड भी।' },
    goals: ['beat-fd', 'income'],
  },
  {
    id: 'ncd',
    tone: 'risk',
    name: { en: 'Lower-rated company bonds and NCDs', hi: 'कम रेटिंग वाली कंपनियों के बॉन्ड और एनसीडी' },
    what: {
      en: 'Bonds and non-convertible debentures from companies rated A or below. Higher interest, because some of them do fail.',
      hi: 'A या उससे कम रेटिंग वाली कंपनियों के बॉन्ड और नॉन-कन्वर्टिबल डिबेंचर। ज़्यादा ब्याज, क्योंकि इनमें से कुछ डूब भी जाते हैं।',
    },
    examples: () => ['NBFC NCD public issues', 'A / BBB-rated bonds on bond platforms'],
    issuer: { en: 'Finance companies (NBFCs) and other businesses', hi: 'फ़ाइनेंस कंपनियाँ (एनबीएफ़सी) और अन्य कारोबार' },
    safety: 2,
    swings: 3,
    yield: { kind: 'range', lo: 9, hi: 12, note: { en: 'before any defaults', hi: 'किसी डिफ़ॉल्ट से पहले' } },
    min: { en: 'Often ₹10,000', hi: 'अक्सर ₹10,000' },
    tenure: { en: '1 to 7 years', hi: '1 से 7 साल' },
    tax: { en: 'Interest taxed at your slab rate.', hi: 'ब्याज पर आपकी स्लैब दर से टैक्स।' },
    taxKind: 'slab',
    sell: 'hard',
    sellNote: { en: 'Few buyers, and fewer still if the company runs into trouble.', hi: 'ख़रीदार कम, और कंपनी मुश्किल में हो तो और भी कम।' },
    buy: { en: 'Public NCD issues through your broker, or online bond platforms.', hi: 'ब्रोकर से पब्लिक एनसीडी इश्यू, या ऑनलाइन बॉन्ड प्लेटफ़ॉर्म।' },
    watch: { en: 'IL&FS (2018) and DHFL (2019) bonds were rated highly until they defaulted. Spread money across many issuers.', hi: 'IL&FS (2018) और DHFL (2019) के बॉन्ड डिफ़ॉल्ट से पहले तक ऊँची रेटिंग वाले थे। पैसा कई जारीकर्ताओं में बाँटें।' },
    goals: [],
  },
  {
    id: 'at1',
    tone: 'risk',
    name: { en: 'Bank perpetual bonds (AT1)', hi: 'बैंक परपेचुअल बॉन्ड (AT1)' },
    what: {
      en: 'Bonds with no maturity date that banks use as capital. If the bank gets into trouble, they can be written down to zero.',
      hi: 'बिना मैच्योरिटी तारीख़ वाले बॉन्ड जिन्हें बैंक पूँजी की तरह इस्तेमाल करते हैं। बैंक मुश्किल में पड़े तो इन्हें शून्य किया जा सकता है।',
    },
    examples: () => ['Bank AT1 / perpetual bonds'],
    issuer: { en: 'Banks', hi: 'बैंक' },
    safety: 1,
    swings: 4,
    yield: { kind: 'none', big: { en: 'Varies', hi: 'बदलती रहती है' }, note: { en: 'Higher than the bank’s other bonds; varies', hi: 'बैंक के दूसरे बॉन्ड से ज़्यादा; बदलता रहता है' } },
    min: { en: '₹1 crore for new issues since 2021', hi: '2021 से नए इश्यू में ₹1 करोड़' },
    tenure: { en: 'No end date; the bank may repay after 5 or 10 years', hi: 'कोई अंतिम तारीख़ नहीं; बैंक 5 या 10 साल बाद लौटा सकता है' },
    tax: { en: 'Interest taxed at your slab rate.', hi: 'ब्याज पर आपकी स्लैब दर से टैक्स।' },
    taxKind: 'slab',
    sell: 'hard',
    sellNote: { en: 'Thin trading.', hi: 'कारोबार बहुत कम।' },
    buy: { en: 'Not meant for small investors: SEBI set a ₹1 crore minimum after mis-selling.', hi: 'छोटे निवेशकों के लिए नहीं: ग़लत बिक्री के बाद सेबी ने ₹1 करोड़ न्यूनतम तय किया।' },
    watch: { en: 'Yes Bank’s AT1 bonds were written off in 2020, wiping out many small savers. Not a substitute for an FD.', hi: '2020 में यस बैंक के AT1 बॉन्ड पूरी तरह शून्य कर दिए गए, जिससे कई छोटे बचतकर्ताओं का पैसा डूबा। यह एफडी का विकल्प नहीं है।' },
    goals: [],
  },
  {
    id: 'fund',
    tone: 'fund',
    name: { en: 'Bond funds and ETFs', hi: 'बॉन्ड फ़ंड और ईटीएफ़' },
    what: {
      en: 'Not bonds themselves, but funds that hold many of them: gilt funds hold government bonds, Bharat Bond ETFs hold AAA PSU bonds until a set year.',
      hi: 'ख़ुद बॉन्ड नहीं, पर ऐसे फ़ंड जो कई बॉन्ड रखते हैं: गिल्ट फ़ंड सरकारी बॉन्ड रखते हैं, भारत बॉन्ड ईटीएफ़ एक तय साल तक AAA पीएसयू बॉन्ड रखते हैं।',
    },
    examples: () => ['Gilt funds', 'Bharat Bond ETF', 'Target maturity funds'],
    issuer: { en: 'Mutual fund companies', hi: 'म्यूचुअल फ़ंड कंपनियाँ' },
    safety: 4,
    swings: 3,
    yield: { kind: 'none', big: { en: 'Varies', hi: 'बदलती रहती है' }, note: { en: 'Close to the bonds they hold, minus a small fee', hi: 'उनके बॉन्ड के क़रीब, थोड़ी फ़ीस घटाकर' } },
    min: { en: 'From about ₹100–₹500', hi: 'लगभग ₹100–₹500 से' },
    tenure: { en: 'Any; target maturity funds end in a set year', hi: 'कोई भी; टार्गेट मैच्योरिटी फ़ंड एक तय साल में ख़त्म होते हैं' },
    tax: { en: 'Gains are taxed at your slab rate, however long you hold (for funds bought from April 2023).', hi: 'मुनाफ़े पर आपकी स्लैब दर से टैक्स, चाहे जितने समय रखें (अप्रैल 2023 से ख़रीदे फ़ंड पर)।' },
    taxKind: 'fund',
    sell: 'easy',
    sellNote: { en: 'Sell any working day; the value moves with interest rates.', hi: 'किसी भी कामकाजी दिन बेचें; क़ीमत ब्याज दरों के साथ बदलती है।' },
    buy: { en: 'Any mutual fund app or your broker.', hi: 'कोई भी म्यूचुअल फ़ंड ऐप या आपका ब्रोकर।' },
    watch: { en: 'The easiest way in, and spread across many bonds, but there’s no fixed amount at the end.', hi: 'शुरू करने का सबसे आसान तरीका, और कई बॉन्ड में बँटा हुआ, पर आख़िर में कोई तय रक़म नहीं।' },
    goals: ['income'],
  },
];

/** A single yield number for a type, or null when it doesn't have one (gold, funds, AT1). */
export function yieldOf(t: BondType, live: Live): number | null {
  const y = t.yield;
  if (y.kind === 'live') return live[y.key];
  if (y.kind === 'aaa') return live.gsec5 + 0.7;
  if (y.kind === 'fixed') return y.v;
  if (y.kind === 'range') return (y.lo + y.hi) / 2;
  return null;
}

/** What ₹1 lakh grows to after `years`, after tax on the interest, if the interest is reinvested at the same rate. */
export function grow(t: BondType, live: Live, slab: number, years = 5, amount = 100000): number | null {
  const y = yieldOf(t, live);
  if (y === null || t.taxKind === 'gold' || t.taxKind === 'fund') return null;
  const net = t.taxKind === 'free' ? y : y * (1 - (slab / 100) * 1.04);
  return amount * (1 + net / 100) ** years;
}
