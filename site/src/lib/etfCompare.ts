/**
 * The words and the few sums on /india/etfs/compare. [[id]] marks a source in etfSources.ts.
 * No price history here: the exchanges and fund bodies that publish it do not allow reuse, so past falls are short
 * findings from papers, official documents and news reports.
 * Tax follows lib/etf.ts, plus sections 196 (20%) and 198 (₹1.25 lakh) of the Income-tax Act, 2025 for share funds.
 */
import type { Lang } from './i18n';

export type L = Record<Lang, string>;
export type KindId = 'liquid' | 'bond' | 'gold' | 'shares' | 'silver';

/** What a bond paying `coupon`% a year, in two halves, is worth per ₹100 when the market asks for `asked`%. */
export function bondValue(coupon: number, asked: number, years: number): number {
  const r = asked / 200;
  const n = years * 2;
  const left = (1 + r) ** -n;
  return r === 0 ? 100 + (coupon / 2) * n : (coupon / 2) * ((1 - left) / r) + 100 * left;
}
/** A 10-year 7% bond when rates go from 7% to 8%, in %. */
export const RATE_RISE_FALL = bondValue(7, 8, 10) - 100;

/** RBI yearly averages, Mumbai: gold per 10 g, silver per kg. The old high, the low after it, and the year that passed it. */
export const METAL_YEARS = {
  gold: { high: [2012, 30163.93], low: [2015, 26534.26], back: [2018, 31193.41] },
  silver: { high: [2012, 57602.3], low: [2015, 36318.1], back: [2020, 59283.26] },
} as const;
export const metalFall = (m: keyof typeof METAL_YEARS) => (METAL_YEARS[m].low[1] / METAL_YEARS[m].high[1] - 1) * 100;
export const metalWait = (m: keyof typeof METAL_YEARS) => METAL_YEARS[m].back[0] - METAL_YEARS[m].high[0];

/** Share of the final sum lost to an extra yearly cost, %. It is the same whatever the return. */
export const dragOver = (extra: number, years: number) => (1 - (1 - extra / 100) ** years) * 100;

/** World Bank average prices for a year, US dollars an ounce: said the October before, and what happened. */
export const FORECASTS = [
  { metal: 'gold', year: 2025, said: 2325, got: 3442, estimate: false },
  { metal: 'gold', year: 2026, said: 3575, got: 4600, estimate: true },
  { metal: 'silver', year: 2025, said: 30, got: 39.8, estimate: false },
  { metal: 'silver', year: 2026, said: 41, got: 70, estimate: true },
] as const;
export const missBy = (f: { said: number; got: number }) => (f.got / f.said - 1) * 100;

const whole = (x: number) => Math.abs(x).toFixed(0);

/** One row per fact, in the order shown. */
export const FACTS = ['what', 'moves', 'fall', 'back', 'time', 'cost', 'tax'] as const;
export type FactId = (typeof FACTS)[number];
export interface Kind {
  id: KindId;
  name: L;
  facts: Record<FactId, L>;
  instead: L;
  insteadPath: string;
}

const SLAB: L = {
  en: 'Your income tax rate on the gain, however long you hold. [[tax]]',
  hi: 'मुनाफ़े पर आपकी इनकम टैक्स स्लैब दर, चाहे कितने भी साल रखें। [[tax]]',
};
const METAL: L = {
  en: 'Up to 12 months, your income tax rate. After that, 12.5%. [[tax,sbi]]',
  hi: '12 महीने तक आपकी स्लैब दर। उसके बाद 12.5%। [[tax,sbi]]',
};

export const KINDS: Kind[] = [
  {
    id: 'liquid',
    name: { en: 'Overnight or liquid', hi: 'ओवरनाइट या लिक्विड' },
    facts: {
      what: { en: 'Very short loans, often for one day.', hi: 'बहुत छोटे कर्ज़, अक्सर एक दिन के।' },
      moves: { en: 'The RBI’s rate. When it goes up, you earn more.', hi: 'RBI की दर। वह बढ़े तो आपकी कमाई बढ़ती है।' },
      fall: { en: 'Falls are small and rare, but they happen. In July 2013, when the RBI suddenly made borrowing dearer, liquid funds slipped too. [[fi13]]', hi: 'गिरावट छोटी और कम होती है, पर होती है। जुलाई 2013 में RBI ने अचानक कर्ज़ महँगा किया, तो लिक्विड फ़ंड भी थोड़े गिरे। [[fi13]]' },
      back: { en: 'Usually soon, because the loans are repaid within days or weeks.', hi: 'आमतौर पर जल्दी, क्योंकि ये कर्ज़ कुछ दिनों या हफ़्तों में लौट आते हैं।' },
      time: { en: 'Money you may need within days or months.', hi: 'वह पैसा जो कुछ दिनों या महीनों में चाहिए।' },
      cost: { en: 'A yearly fee, plus trading costs. They matter most here, because the return is small.', hi: 'सालाना फ़ीस और ट्रेडिंग का ख़र्च। यहाँ इनका असर सबसे ज़्यादा है, क्योंकि कमाई ही कम है।' },
      tax: SLAB,
    },
    instead: { en: 'An FD or a T-bill', hi: 'एफडी या टी-बिल' }, insteadPath: '/india/park-money',
  },
  {
    id: 'bond',
    name: { en: 'Government bond', hi: 'सरकारी बॉन्ड' },
    facts: {
      what: { en: 'Loans to the government that run for years.', hi: 'सरकार को दिए गए कई साल के कर्ज़।' },
      moves: { en: 'Interest rates. When they go up, the price goes down.', hi: 'ब्याज दरें। वे बढ़ें तो भाव गिरता है।' },
      fall: {
        en: `If rates rise by 1 point, a 10-year bond loses about ${whole(RATE_RISE_FALL)}% of its price. On 16 July 2013 one lost 3.5% in a day. [[ms13]]`,
        hi: `दरें 1 अंक बढ़ें तो 10 साल के बॉन्ड का भाव क़रीब ${whole(RATE_RISE_FALL)}% गिरता है। 16 जुलाई 2013 को ऐसा एक बॉन्ड एक ही दिन में 3.5% गिरा। [[ms13]]`,
      },
      back: { en: 'No set time. The interest keeps coming in and slowly fills the gap, unless rates rise again.', hi: 'कोई तय समय नहीं। ब्याज आता रहता है और धीरे-धीरे कमी भरता है, बशर्ते दरें फिर न बढ़ें।' },
      time: { en: 'Money you can leave for several years. Most of these funds have no end date.', hi: 'वह पैसा जो कई साल छोड़ सकें। ऐसे ज़्यादातर फ़ंड की कोई आख़िरी तारीख़ नहीं होती।' },
      cost: { en: 'A yearly fee, plus trading costs. Holding the bond itself has no yearly fee.', hi: 'सालाना फ़ीस और ट्रेडिंग का ख़र्च। बॉन्ड ख़ुद रखें तो सालाना फ़ीस नहीं लगती।' },
      tax: SLAB,
    },
    instead: { en: 'The bond itself', hi: 'ख़ुद बॉन्ड' }, insteadPath: '/india/bonds',
  },
  {
    id: 'gold',
    name: { en: 'Gold', hi: 'सोना' },
    facts: {
      what: { en: 'Gold bars in a vault.', hi: 'तिजोरी में रखा सोना।' },
      moves: { en: 'The world gold price, the rupee against the dollar, and import duty.', hi: 'दुनिया में सोने का भाव, डॉलर के मुक़ाबले रुपया, और आयात शुल्क।' },
      fall: { en: 'In December 2026 gold in rupees was about 30% below its January high, by our own price records.', hi: 'हमारे अपने भाव के रिकॉर्ड के अनुसार, दिसंबर 2026 में रुपये में सोना जनवरी के अपने सबसे ऊँचे भाव से लगभग 30% नीचे था।' },
      back: {
        en: `Not back yet. [[fpj]] The time before, its yearly average took ${metalWait('gold')} years to pass the old high. [[rbigold]]`,
        hi: `अभी तक नहीं लौटा। [[fpj]] इससे पहले वाली बार सालाना औसत को पुराना स्तर पार करने में ${metalWait('gold')} साल लगे। [[rbigold]]`,
      },
      time: { en: 'Money you can leave for many years.', hi: 'वह पैसा जो बहुत साल छोड़ सकें।' },
      cost: { en: 'A yearly fee, plus trading costs. Gold pays no interest to cover them.', hi: 'सालाना फ़ीस और ट्रेडिंग का ख़र्च। सोना कोई ब्याज नहीं देता जिससे यह निकल आए।' },
      tax: METAL,
    },
    instead: { en: 'A Sovereign Gold Bond', hi: 'सॉवरेन गोल्ड बॉन्ड' }, insteadPath: '/india/gold-bond',
  },
  {
    id: 'shares',
    name: { en: 'Large-company shares', hi: 'बड़ी कंपनियों के शेयर' },
    facts: {
      what: { en: 'Shares of all the companies on a list, such as the Nifty 50.', hi: 'किसी सूची की सभी कंपनियों के शेयर, जैसे निफ़्टी 50।' },
      moves: { en: 'Company profits, and how hopeful or afraid investors are.', hi: 'कंपनियों का मुनाफ़ा, और निवेशकों की उम्मीद या डर।' },
      fall: { en: 'The Sensex lost 52% in 2008, [[survey09]] and almost 23% in March 2020 alone. [[rbi20]]', hi: '2008 में सेंसेक्स 52% गिरा, [[survey09]] और अकेले मार्च 2020 में क़रीब 23%। [[rbi20]]' },
      back: { en: 'After the January 2008 high, it took until November 2010 to close higher. [[bs10]]', hi: 'जनवरी 2008 के सबसे ऊँचे स्तर से ऊपर बंद होने में नवंबर 2010 तक का समय लगा। [[bs10]]' },
      time: { en: 'Money you can leave for many years, through a fall like 2008.', hi: 'वह पैसा जो बहुत साल छोड़ सकें, 2008 जैसी गिरावट में भी।' },
      cost: { en: 'A yearly fee, plus trading costs.', hi: 'सालाना फ़ीस और ट्रेडिंग का ख़र्च।' },
      tax: {
        en: 'Up to 12 months, 20%. After that, 12.5%, and only on gains above ₹1.25 lakh a year. [[tax]]',
        hi: '12 महीने तक 20%। उसके बाद 12.5%, और वह भी साल में ₹1.25 लाख से ऊपर के मुनाफ़े पर। [[tax]]',
      },
    },
    instead: { en: 'An index mutual fund', hi: 'इंडेक्स म्यूचुअल फ़ंड' }, insteadPath: '#instead',
  },
  {
    id: 'silver',
    name: { en: 'Silver', hi: 'चाँदी' },
    facts: {
      what: { en: 'Silver bars in a vault.', hi: 'तिजोरी में रखी चाँदी।' },
      moves: { en: 'The world silver price, factory demand, the rupee, and import duty.', hi: 'दुनिया में चाँदी का भाव, कारख़ानों की माँग, रुपया, और आयात शुल्क।' },
      fall: { en: 'In December 2026 silver was around 64% below its January high, by one newspaper’s count. [[fpj]]', hi: 'एक अख़बार के अनुसार, दिसंबर 2026 में चाँदी जनवरी के अपने सबसे ऊँचे भाव से क़रीब 64% नीचे थी। [[fpj]]' },
      back: {
        en: `Not back yet. [[fpj]] The time before, its yearly average took ${metalWait('silver')} years to pass the old high. [[rbigold]]`,
        hi: `अभी तक नहीं लौटी। [[fpj]] इससे पहले वाली बार सालाना औसत को पुराना स्तर पार करने में ${metalWait('silver')} साल लगे। [[rbigold]]`,
      },
      time: { en: 'Money you can leave for many years. The falls here are the deepest of the five.', hi: 'वह पैसा जो बहुत साल छोड़ सकें। पाँचों में सबसे गहरी गिरावट इसी में है।' },
      cost: { en: 'A yearly fee, plus trading costs. On one day in October 2025, buyers of several funds paid 10% or more above the silver’s value. [[silver25]]', hi: 'सालाना फ़ीस और ट्रेडिंग का ख़र्च। अक्टूबर 2025 के एक दिन कई फ़ंड के ख़रीदारों ने चाँदी की असली क़ीमत से 10% या ज़्यादा ऊपर दिया। [[silver25]]' },
      tax: METAL,
    },
    instead: { en: 'Coins or bars', hi: 'सिक्के या बार' }, insteadPath: '/india/etfs#gold',
  },
];

/** The plain thing beside each ETF. */
export const PLAIN: { name: L; path?: string; text: L }[] = [
  { name: { en: 'Bank FD', hi: 'बैंक एफडी' }, path: '/india/park-money', text: { en: 'The rate is fixed on day one and the price never moves. Insured up to ₹5 lakh per person per bank. An overnight ETF’s rate changes daily and has no such insurance.', hi: 'दर पहले दिन तय हो जाती है और रक़म घटती-बढ़ती नहीं। हर बैंक में प्रति व्यक्ति ₹5 लाख तक बीमा। ओवरनाइट ईटीएफ़ की दर रोज़ बदलती है और उस पर ऐसा बीमा नहीं।' } },
  { name: { en: 'T-bill', hi: 'टी-बिल' }, path: '/india/park-money', text: { en: 'A loan to the government for up to a year. You know the final amount when you buy. No yearly fee.', hi: 'सरकार को एक साल तक का कर्ज़। ख़रीदते समय ही पता होता है कि आख़िर में कितना मिलेगा। सालाना फ़ीस नहीं।' } },
  { name: { en: 'Government bond', hi: 'सरकारी बॉन्ड' }, path: '/india/bonds', text: { en: 'Interest twice a year and a fixed amount on a fixed date. Most bond ETFs never reach such a date. Selling one bond early can be slow.', hi: 'साल में दो बार ब्याज, और तय तारीख़ पर तय रक़म। ज़्यादातर बॉन्ड ईटीएफ़ में ऐसी तारीख़ आती ही नहीं। पर एक बॉन्ड जल्दी बेचने में समय लग सकता है।' } },
  { name: { en: 'Sovereign Gold Bond', hi: 'सॉवरेन गोल्ड बॉन्ड' }, path: '/india/gold-bond', text: { en: 'Follows the gold price and pays 2.5% interest a year on the issue price, with no fee. No new ones are being issued, so you buy from another holder.', hi: 'सोने के भाव के साथ चलता है और इश्यू कीमत पर साल का 2.5% ब्याज भी देता है, बिना फ़ीस। नए नहीं आ रहे, इसलिए किसी और धारक से ख़रीदना पड़ता है।' } },
  { name: { en: 'Index mutual fund', hi: 'इंडेक्स म्यूचुअल फ़ंड' }, text: { en: 'Holds the same shares as a share ETF. You buy from the fund at the day’s value, so there is no gap between price and value and no demat account is needed.', hi: 'इसमें वही शेयर होते हैं जो शेयर वाले ईटीएफ़ में। आप सीधे फ़ंड से उस दिन की असली क़ीमत पर ख़रीदते हैं, इसलिए भाव और क़ीमत में फ़र्क़ नहीं आता और डीमैट खाता नहीं चाहिए।' } },
];

const cost20 = whole(dragOver(1, 20));

/** What the studies say. `not` is what they leave open. */
export const RESEARCH: { id: string; q: L; short: L; found: L[]; not: L }[] = [
  {
    id: 'active',
    q: { en: 'Do simple index funds beat funds run by experts?', hi: 'क्या सीधे-सादे इंडेक्स फ़ंड माहिरों के चलाए फ़ंड से बेहतर रहते हैं?' },
    short: { en: 'For large companies and government bonds, more often than not in recent studies. For smaller companies the evidence is split.', hi: 'हाल के अध्ययनों में बड़ी कंपनियों और सरकारी बॉन्ड के लिए ज़्यादातर हाँ। छोटी कंपनियों के लिए नतीजे बँटे हुए हैं।' },
    found: [
      { en: 'Over 10 years to June 2026, about 74 in 100 large-company funds did worse than the index. [[spiva26]]', hi: 'जून 2026 तक के 10 साल में बड़ी कंपनियों वाले 100 में से क़रीब 74 फ़ंड इंडेक्स से पीछे रहे। [[spiva26]]' },
      { en: 'Over 10 years to June 2019, it was 61 in 100 for large companies, 88 for government bonds and 49 for smaller companies. [[spiva19]]', hi: 'जून 2019 तक के 10 साल में यह गिनती बड़ी कंपनियों में 100 में 61, सरकारी बॉन्ड में 88 और छोटी कंपनियों में 49 थी। [[spiva19]]' },
      { en: 'Allowing for risk, Indian share funds trailed by 0.82 points a year on average from 2015 to 2024, and dearer funds did worse. [[iimk]]', hi: 'जोखिम को गिनकर देखें तो 2015 से 2024 के बीच भारतीय शेयर फ़ंड औसतन साल में 0.82 अंक पीछे रहे, और महँगे फ़ंड ज़्यादा पीछे। [[iimk]]' },
      { en: 'Others disagree. In data to June 2016, 73 in 100 large-company funds beat their index over 10 years. [[mstar]] And from 2000 to 2019 the very best funds were not just lucky. [[khalid]]', hi: 'कुछ नतीजे उलटे हैं। जून 2016 तक के आँकड़ों में बड़ी कंपनियों वाले 100 में से 73 फ़ंड 10 साल में इंडेक्स से आगे थे। [[mstar]] और 2000 से 2019 के सबसे अच्छे फ़ंड सिर्फ़ क़िस्मत से आगे नहीं थे। [[khalid]]' },
    ],
    not: { en: 'None of this tells you in advance which fund will do well. The studies also use different indexes, so their numbers cannot be lined up exactly.', hi: 'इससे पहले से पता नहीं चलता कि कौन-सा फ़ंड अच्छा करेगा। अध्ययनों ने अलग-अलग इंडेक्स लिए हैं, इसलिए आँकड़ों का सीधा मिलान नहीं हो सकता।' },
  },
  {
    id: 'gold-hedge',
    q: { en: 'Does gold protect you from inflation and falling shares?', hi: 'क्या सोना महँगाई और गिरते शेयरों से बचाता है?' },
    short: { en: 'From inflation, over ten years or so, it often has. From falling shares, studies of India disagree.', hi: 'महँगाई से, दस साल जैसे लंबे समय में, अक्सर बचाया है। गिरते शेयरों पर भारत के अध्ययन एकमत नहीं।' },
    found: [
      { en: 'From 1999 to 2021, gold in India beat inflation over almost every ten-year stretch. Month by month, the two hardly moved together. [[sane]]', hi: '1999 से 2021 के बीच भारत में सोना दस साल के लगभग हर दौर में महँगाई से आगे रहा। पर महीने-दर-महीने दोनों का कोई ख़ास मेल नहीं था। [[sane]]' },
      { en: 'The same study found weak protection on days when Indian shares fell hard, and none over weeks or months. [[sane]]', hi: 'उसी अध्ययन में, जिन दिनों भारतीय शेयर तेज़ी से गिरे, सोने ने हल्का बचाव दिया। हफ़्तों या महीनों में वह नहीं दिखा। [[sane]]' },
      { en: 'A study of 1980 to 2020 says gold “has not served as a hedge or a safe haven” for long-term share investors in India. [[manuj]]', hi: '1980 से 2020 पर एक अध्ययन कहता है कि भारत में लंबे समय के शेयर निवेशक के लिए सोना बचाव का काम नहीं कर पाया। [[manuj]]' },
      { en: 'An older study of 53 markets found the same for India in general, but did see protection in the 2008 crisis. [[baur]]', hi: '53 बाज़ारों पर एक पुराने अध्ययन में भी भारत के लिए आमतौर पर यही निकला, पर 2008 के संकट में बचाव दिखा। [[baur]]' },
    ],
    not: { en: 'These studies end before the 2026 fall in gold, and past protection does not promise more of it.', hi: 'ये अध्ययन 2026 की गिरावट से पहले के हैं, और पहले बचाव मिला तो आगे भी मिलेगा, यह पक्का नहीं।' },
  },
  {
    id: 'costs',
    q: { en: 'Do costs and small gaps really matter?', hi: 'क्या ख़र्च और छोटे-छोटे फ़र्क़ सच में मायने रखते हैं?' },
    short: {
      en: `Yes. Paying 1 point more every year for 20 years takes about ${cost20}% off your final amount, whatever the return.`,
      hi: `हाँ। 20 साल तक हर साल 1 अंक ज़्यादा ख़र्च दें तो आख़िरी रक़म क़रीब ${cost20}% कम हो जाती है, रिटर्न चाहे जो हो।`,
    },
    found: [
      { en: 'Most Indian ETFs in one study did not follow their index closely: the gaps were “large and non-trivial”. [[tripathi]]', hi: 'एक अध्ययन में ज़्यादातर भारतीय ईटीएफ़ अपने इंडेक्स के क़रीब नहीं चले: फ़र्क़ बड़ा था। [[tripathi]]' },
      { en: 'When a share ETF’s price moved away from its value, it took one to four days to come back, from 2017 to 2019. [[reddy]]', hi: '2017 से 2019 के बीच, शेयर ईटीएफ़ का भाव असली क़ीमत से हटा तो लौटने में एक से चार दिन लगे। [[reddy]]' },
      { en: 'It can be much worse on a bad day. In October 2025 several silver ETFs traded at 10% or more above their value. [[silver25]]', hi: 'ख़राब दिन में फ़र्क़ बहुत बढ़ सकता है। अक्टूबर 2025 में कई सिल्वर ईटीएफ़ असली क़ीमत से 10% या ज़्यादा ऊपर बिके। [[silver25]]' },
      { en: 'Up to 2013, index mutual funds followed their index more closely than ETFs did. [[narend]] SEBI has since set limits: in 2022, 2% for share, gold and silver ETFs. [[sebi22]]', hi: '2013 तक इंडेक्स म्यूचुअल फ़ंड अपने इंडेक्स के ज़्यादा क़रीब चले, ईटीएफ़ कम। [[narend]] बाद में SEBI ने सीमा तय की: 2022 में शेयर, सोने और चाँदी के ईटीएफ़ के लिए 2%। [[sebi22]]' },
    ],
    not: { en: 'Averages say little about one fund on one day. Check the price against the fund’s iNAV, its live value, before you buy or sell.', hi: 'औसत से एक फ़ंड के एक दिन का पता नहीं चलता। ख़रीदने या बेचने से पहले भाव को फ़ंड के iNAV, यानी उसकी उसी समय की क़ीमत, से मिलाएँ।' },
  },
  {
    id: 'target',
    q: { en: 'Is a bond ETF with an end date like holding a bond?', hi: 'क्या तय साल वाला बॉन्ड ईटीएफ़ बॉन्ड रखने जैसा ही है?' },
    short: { en: 'Close, if you stay to the end. But the return is an estimate, not a promise.', hi: 'आख़िर तक रखें तो काफ़ी हद तक। पर रिटर्न एक अंदाज़ा है, वादा नहीं।' },
    found: [
      { en: 'The first Bharat Bond ETF ended in April 2023. It paid 6.54% a year. The estimate at the start was 6.69%, and its index made 6.61%. [[bb23]]', hi: 'पहला भारत बॉन्ड ईटीएफ़ अप्रैल 2023 में पूरा हुआ। उसने साल का 6.54% दिया। शुरुआत में अंदाज़ा 6.69% का था, और उसके इंडेक्स ने 6.61% दिया। [[bb23]]' },
      { en: 'One reason for the gap is that interest received along the way is invested again at whatever rate the market offers that day. [[bb23]]', hi: 'फ़र्क़ की एक वजह: बीच में मिला ब्याज उस दिन की बाज़ार दर पर दोबारा लगाया जाता है। [[bb23]]' },
      { en: 'Before the end, the price can move a lot. Abroad, bond ETF prices “deviated strongly” from their value in March and April 2020. [[bis]]', hi: 'उससे पहले भाव काफ़ी हिल सकता है। मार्च-अप्रैल 2020 में विदेश के बॉन्ड ईटीएफ़ के भाव अपनी असली क़ीमत से काफ़ी दूर चले गए थे। [[bis]]' },
    ],
    not: { en: 'One fund that finished close to its estimate does not prove the rest will.', hi: 'एक फ़ंड अंदाज़े के क़रीब रहा, इससे यह साबित नहीं होता कि बाक़ी भी रहेंगे।' },
  },
];

/** Already in force, oldest first. */
export const DECIDED: { when: L; what: L; means: L }[] = [
  { when: { en: '2024 and 2025', hi: '2024 और 2025' }, what: { en: 'Three big world bond indexes added India', hi: 'दुनिया के तीन बड़े बॉन्ड इंडेक्स में भारत जुड़ा' }, means: { en: 'Funds abroad that copy the JPMorgan, Bloomberg and FTSE emerging-market indexes now buy Indian government bonds. [[bbg2]]', hi: 'विदेश के जो फ़ंड JPMorgan, Bloomberg और FTSE के उभरते बाज़ारों वाले इंडेक्स पर चलते हैं, वे अब भारत के सरकारी बॉन्ड ख़रीदते हैं। [[bbg2]]' } },
  { when: { en: '1 April 2026', hi: '1 अप्रैल 2026' }, what: { en: 'Gold and silver funds use Indian prices', hi: 'गोल्ड और सिल्वर फ़ंड अब भारतीय भाव लेते हैं' }, means: { en: 'They now value their metal at prices published by Indian exchanges instead of London’s. [[sebival]]', hi: 'वे अपने सोने-चाँदी की क़ीमत अब लंदन की जगह भारतीय एक्सचेंजों के छापे भाव से लगाते हैं। [[sebival]]' } },
  { when: { en: '1 April 2026', hi: '1 अप्रैल 2026' }, what: { en: 'No Indian tax for foreign funds on government bonds', hi: 'सरकारी बॉन्ड पर विदेशी फ़ंड को भारत में टैक्स नहीं' }, means: { en: 'This makes the bonds more attractive to foreign investors. Your own tax does not change. [[pib]]', hi: 'इससे विदेशी निवेशकों के लिए ये बॉन्ड ज़्यादा आकर्षक हुए। आपका अपना टैक्स नहीं बदला। [[pib]]' } },
  { when: { en: '13 May 2026', hi: '13 मई 2026' }, what: { en: 'Import duty on gold and silver went from 6% to 15%', hi: 'सोने-चाँदी पर आयात शुल्क 6% से 15% हुआ' }, means: { en: 'Metal costs more in India than before. If the duty is cut again, that part of the price can go too. [[duty]]', hi: 'भारत में सोना-चाँदी पहले से महँगा हुआ। शुल्क फिर घटा तो भाव का वह हिस्सा भी जा सकता है। [[duty]]' } },
  { when: { en: '7 September 2026', hi: '7 सितंबर 2026' }, what: { en: 'New daily price limits for ETFs', hi: 'ईटीएफ़ के भाव की नई दैनिक सीमाएँ' }, means: { en: 'Trading limits now start at 6% either way for gold and silver, 10% for share and bond ETFs, and 5% for overnight ones. [[nse]]', hi: 'दिन में भाव ऊपर-नीचे जाने की शुरुआती सीमा अब सोने-चाँदी के लिए 6%, शेयर और बॉन्ड के लिए 10% और ओवरनाइट के लिए 5% है। [[nse]]' } },
  { when: { en: '4 December 2026', hi: '4 दिसंबर 2026' }, what: { en: 'The RBI raised its rate to 6%', hi: 'RBI ने अपनी दर बढ़ाकर 6% की' }, means: { en: 'Good for what overnight funds earn. Rising rates pull down the price of bonds already held. [[rbi]]', hi: 'ओवरनाइट फ़ंड की कमाई के लिए अच्छा। बढ़ती दरें पहले से रखे बॉन्ड का भाव गिराती हैं। [[rbi]]' } },
];

/** Not settled. `one` and `other` are what would push it each way. */
export const OPEN: { q: L; now: L; one: L; other: L }[] = [
  {
    q: { en: 'Will interest rates keep rising?', hi: 'क्या ब्याज दरें और बढ़ेंगी?' },
    now: { en: 'The RBI says how far and how long is “unknown at this juncture”. It decides next on 3 to 5 February 2027. [[rbi]]', hi: 'RBI ख़ुद कहता है कि कितनी और कब तक, यह अभी पता नहीं। अगला फ़ैसला 3 से 5 फ़रवरी 2027 को। [[rbi]]' },
    one: { en: 'Up, if inflation stays above the 5.3% the RBI projects for July to September 2027. Bond ETFs would suffer.', hi: 'ऊपर, अगर महँगाई 5.3% से ऊपर टिकी रहे, जो जुलाई से सितंबर 2027 के लिए RBI का अनुमान है। बॉन्ड ईटीएफ़ को नुक़सान होगा।' },
    other: { en: 'Down or steady, if inflation cools faster. Bond ETFs would gain and overnight ones would earn less.', hi: 'नीचे या स्थिर, अगर महँगाई जल्दी घटे। बॉन्ड ईटीएफ़ को फ़ायदा, और ओवरनाइट की कमाई कम।' },
  },
  {
    q: { en: 'Will the duty on gold and silver come down?', hi: 'क्या सोने-चाँदी पर शुल्क घटेगा?' },
    now: { en: 'It was raised to protect the country’s dollar reserves. We found no date for a review. [[duty]]', hi: 'इसे देश का डॉलर भंडार बचाने के लिए बढ़ाया गया था। समीक्षा की कोई तारीख़ हमें नहीं मिली। [[duty]]' },
    one: { en: 'Down, if the pressure on reserves eases or smuggling grows, as the trade warned. It was cut before, in 2024.', hi: 'घट सकता है, अगर भंडार पर दबाव कम हो या तस्करी बढ़े, जिसकी चेतावनी कारोबारियों ने दी है। 2024 में एक बार घट चुका है।' },
    other: { en: 'It stays, if imports remain high and the rupee stays weak.', hi: 'बना रह सकता है, अगर आयात ज़्यादा रहे और रुपया कमज़ोर।' },
  },
  {
    q: { en: 'Will the biggest world bond index add India?', hi: 'क्या दुनिया का सबसे बड़ा बॉन्ड इंडेक्स भारत को जोड़ेगा?' },
    now: { en: 'Bloomberg put off its Global Aggregate decision in January and again in July 2026. We found none since. [[bbg]]', hi: 'Bloomberg ने ग्लोबल एग्रीगेट इंडेक्स का फ़ैसला जनवरी में टाला और जुलाई 2026 में फिर। उसके बाद का कोई फ़ैसला हमें नहीं मिला। [[bbg]]' },
    one: { en: 'Yes, if foreign investors find that the new rules work in daily use. More buyers could lift bond prices.', hi: 'हाँ, अगर विदेशी निवेशकों को नए नियम रोज़ के काम में ठीक लगें। ख़रीदार बढ़ें तो बॉन्ड का भाव चढ़ सकता है।' },
    other: { en: 'Later or no, if settling trades stays slow. And foreign buyers can also sell.', hi: 'देर से या नहीं, अगर सौदे पूरे होने में समय लगता रहे। और विदेशी ख़रीदार बेच भी सकते हैं।' },
  },
  {
    q: { en: 'Will bond funds be taxed like share funds?', hi: 'क्या बॉन्ड फ़ंड पर टैक्स शेयर फ़ंड जैसा होगा?' },
    now: { en: 'The fund industry asked for this on 18 November 2026. No change has been announced. [[budget]]', hi: 'फ़ंड कंपनियों ने 18 नवंबर 2026 को यह माँग रखी। कोई बदलाव घोषित नहीं हुआ। [[budget]]' },
    one: { en: 'It could, if the next Budget accepts the request. Bond ETFs would keep more after tax for people in high tax slabs.', hi: 'हो सकता है, अगर अगला बजट माँग मान ले। ऊँची स्लैब वालों के पास बॉन्ड ईटीएफ़ से टैक्स के बाद ज़्यादा बचेगा।' },
    other: { en: 'It may not. A request is not a plan, so count on today’s rule.', hi: 'नहीं भी हो सकता। माँग कोई योजना नहीं है, इसलिए हिसाब आज के नियम से लगाएँ।' },
  },
];
