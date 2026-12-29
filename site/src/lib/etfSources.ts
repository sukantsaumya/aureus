/**
 * Everything /india/etfs/compare relies on. Each was opened and read on the date in CHECKED; `caution` says what it
 * does not show, or what its author has to sell. Numbers on the page follow the order of this list.
 */
import type { Lang } from './i18n';

type L = Record<Lang, string>;
export const CHECKED = '2026-12-29';

export interface Source {
  id: string;
  /** Kept in English: these are the names to look for. */
  title: string;
  by: string;
  date: string;
  url: string;
  kind: 'research' | 'official' | 'company' | 'news';
  caution: L;
}

export const SOURCES: Source[] = [
  { id: 'fi13', kind: 'company', by: 'FundsIndia', title: 'Your debt funds fell: what now?', date: 'July 2013', url: 'https://fundsindia.com/blog/mf-research/advisory/your-debt-funds-fell-what-now/3096',
    caution: { en: 'Written by a firm that sells mutual funds. It gives no figure for liquid funds alone.', hi: 'लिखने वाली कंपनी म्यूचुअल फ़ंड बेचती है। सिर्फ़ लिक्विड फ़ंड का अलग आँकड़ा इसमें नहीं है।' } },
  { id: 'ms13', kind: 'company', by: 'Morningstar India', title: 'A Rude Shock for Fixed Income Investors', date: 'July 2013', url: 'https://morningstar.in/posts/18561/a-rude-shock-for-fixed-income-investors.aspx',
    caution: { en: 'One bond on one extreme day. Morningstar sells fund research.', hi: 'एक बॉन्ड का, एक असामान्य दिन का आँकड़ा। Morningstar फ़ंड पर रिसर्च बेचती है।' } },
  { id: 'fpj', kind: 'news', by: 'The Free Press Journal', title: 'Gold and silver’s roller-coaster ride in 2026', date: 'December 2026', url: 'https://freepressjournal.in/business/gold-silvers-roller-coaster-ride-how-precious-metals-shaped-investor-fortunes-in-2026',
    caution: { en: 'A newspaper’s figures for the metals, not for any ETF.', hi: 'अख़बार के आँकड़े, और वे धातु के भाव के हैं, किसी ईटीएफ़ के नहीं।' } },
  { id: 'rbigold', kind: 'official', by: 'Reserve Bank of India', title: 'Handbook of Statistics: average price of gold and silver in domestic and foreign markets', date: '31 July 2026', url: 'https://www.rbi.org.in/Scripts/PublicationsView.aspx?id=23860',
    caution: { en: 'Averages over a whole year in Mumbai, so they hide the deepest falls. The percentages are our own working.', hi: 'मुंबई का पूरे साल का औसत, इसलिए सबसे गहरी गिरावट इसमें नहीं दिखती। प्रतिशत हमने निकाले हैं।' } },
  { id: 'survey09', kind: 'official', by: 'Government of India', title: 'Economic Survey 2008-09, chapter 5', date: '2009', url: 'https://www.indiabudget.gov.in/budget_archive/es2008-09/chapt2009/chap57.pdf',
    caution: { en: 'The Sensex from the end of 2007 to the end of 2008, without dividends.', hi: '2007 के अंत से 2008 के अंत तक का सेंसेक्स, डिविडेंड के बिना।' } },
  { id: 'rbi20', kind: 'official', by: 'Reserve Bank of India', title: 'RBI Bulletin article on markets in the first months of COVID-19', date: '2020', url: 'https://www.rbi.org.in/Scripts/BS_ViewBulletin.aspx?Id=19658',
    caution: { en: 'One month only. The fall had begun in January.', hi: 'सिर्फ़ एक महीने की बात। गिरावट जनवरी से ही शुरू हो चुकी थी।' } },
  { id: 'bs10', kind: 'news', by: 'Business Standard', title: 'Markets dazzle in Diwali week', date: '6 November 2010', url: 'https://www.business-standard.com/article/markets/markets-dazzle-in-diwali-week-110110600051_1.html',
    caution: { en: 'Closing levels, without dividends or inflation.', hi: 'दिन के आख़िरी भाव, डिविडेंड और महँगाई के बिना।' } },
  { id: 'tax', kind: 'official', by: 'Income Tax Department', title: 'Income-tax Act, 2025: sections 2(101), 76, 196, 197 and 198', date: '2026', url: 'https://wm.incometaxindia.gov.in/w/section-198-78',
    caution: { en: 'The law itself. We leave out surcharge, rebates and units bought before April 2023.', hi: 'ख़ुद क़ानून। सरचार्ज, रिबेट और अप्रैल 2023 से पहले ख़रीदी यूनिट इसमें नहीं गिनीं।' } },
  { id: 'sbi', kind: 'company', by: 'SBI Mutual Fund', title: 'Tax Reckoner 2026-27', date: '2026', url: 'https://www.sbimf.com/docs/default-source/pdf/sbi-mf-tax-reckoner-fy-2026-27.pdf?Status=Master&sfvrsn=99ff7222_4',
    caution: { en: 'A fund house’s reading of the law. It names gold and silver ETFs.', hi: 'क़ानून को एक फ़ंड कंपनी ने जैसे पढ़ा। इसमें गोल्ड और सिल्वर ईटीएफ़ का नाम है।' } },
  { id: 'spiva19', kind: 'company', by: 'S&P Dow Jones Indices', title: 'SPIVA India Scorecard, Mid-Year 2019', date: '2019', url: 'https://www.bseindia.com/downloads1/spiva_India_Mid_Year_2019.pdf',
    caution: { en: 'S&P earns money from indexes. The index carries no costs, so a real index fund would do slightly worse.', hi: 'S&P की कमाई इंडेक्स से होती है। इंडेक्स में कोई ख़र्च नहीं जुड़ा, इसलिए असली इंडेक्स फ़ंड थोड़ा पीछे रहेगा।' } },
  { id: 'spiva26', kind: 'company', by: 'Akshay Nayak, freefincal', title: 'SPIVA India Scorecards (on the Mid-Year 2026 report)', date: '2026', url: 'https://freefincal.com/spiva-india-scorecards-the-data-that-kills-the-dogma-of-active-outperformance/',
    caution: { en: 'Second-hand, by an adviser who favours index funds. S&P’s site would not open for us, so we could not check the original.', hi: 'दूसरे के हवाले से, और लेखक इंडेक्स फ़ंड के पक्ष में हैं। S&P की साइट नहीं खुली, इसलिए मूल रिपोर्ट से मिलान नहीं हो सका।' } },
  { id: 'iimk', kind: 'research', by: 'Nagrale and Baag, IIM Kozhikode', title: 'The Impact of Fund Size on Mutual Fund Performance in India (working paper 682)', date: '2026', url: 'https://iimk.ac.in/uploads/publications/IIMKWPS682FIN202603.pdf',
    caution: { en: 'Grew out of a student thesis and is not peer-reviewed. It counts only funds that survived all ten years, which flatters the average.', hi: 'यह एक छात्र की थीसिस से निकला पेपर है और पीयर-रिव्यू नहीं हुआ। इसमें सिर्फ़ वे फ़ंड हैं जो दसों साल चले, इसलिए औसत असल से बेहतर दिखता है।' } },
  { id: 'khalid', kind: 'research', by: 'Khalid and Khan', title: 'Performance evaluation of Indian equity mutual funds: a bootstrap analysis', date: '2022', url: 'https://ideas.repec.org/a/ids/ijfsmg/v11y2022i3p216-231.html',
    caution: { en: 'About the best funds, not the average one, and only visible afterwards. We read the abstract only.', hi: 'यह सबसे अच्छे फ़ंडों के बारे में है, औसत फ़ंड के नहीं, और वे भी बाद में पता चलते हैं। हमने सिर्फ़ सारांश पढ़ा।' } },
  { id: 'mstar', kind: 'company', by: 'Morningstar India', title: 'Active fund managers in India beat their indexes', date: 'data to June 2016', url: 'https://www.morningstar.in/posts/39251/active-fund-management.aspx',
    caution: { en: 'Ends in 2016. Morningstar sells fund research and used its own index, minus 1 point a year for costs.', hi: 'आँकड़े 2016 तक। Morningstar फ़ंड पर रिसर्च बेचती है; उसने अपना ही इंडेक्स लिया और उसमें से साल का 1 अंक ख़र्च घटाया।' } },
  { id: 'sane', kind: 'research', by: 'Sane and Singh', title: 'Does financial and macro policy explain household investment in gold?', date: '2022', url: 'https://iima.ac.in/sites/default/files/2023-06/ss2022_gold_IIMA%20Manish%20Singh.pdf',
    caution: { en: 'India, June 1999 to March 2021: mostly good years for gold, ending before the 2026 fall.', hi: 'भारत, जून 1999 से मार्च 2021: सोने के लिए ज़्यादातर अच्छे साल, और 2026 की गिरावट से पहले तक।' } },
  { id: 'manuj', kind: 'research', by: 'Manuj, in Risks', title: 'Is Gold a Hedge against Stock Price Risk in U.S. or Indian Markets?', date: '2021', url: 'https://www.mdpi.com/2227-9091/9/10/174',
    caution: { en: 'Uses monthly figures for 1980 to 2020, so it cannot see protection that lasts a few days.', hi: '1980 से 2020 के महीनेवार आँकड़े, इसलिए कुछ दिन का बचाव इसमें नहीं दिखता।' } },
  { id: 'baur', kind: 'research', by: 'Baur and McDermott, Trinity College Dublin', title: 'Is gold a safe haven? International evidence', date: '2009, published 2010', url: 'https://www.tcd.ie/triss/assets/PDFs/iiis/iiisdp310.pdf',
    caution: { en: '53 share markets, 1979 to 2009, with gold priced in dollars. A holder in rupees also gains when the rupee falls.', hi: '1979 से 2009, दुनिया के 53 शेयर बाज़ार, और सोना डॉलर में। रुपये वाले निवेशक को रुपया गिरने पर अलग से फ़ायदा होता है।' } },
  { id: 'tripathi', kind: 'research', by: 'Tripathi and Sethi, in Vision', title: 'An Evaluation of the Tracking Performance of ETFs: The Case of Indian Index ETFs', date: '2022', url: 'https://econpapers.repec.org/RePEc:sae:vision:v:26:y:2022:i:3:p:339-350',
    caution: { en: 'We read the abstract only, and it does not say which years were studied.', hi: 'हमने सिर्फ़ सारांश पढ़ा, और उसमें यह नहीं लिखा कि किन सालों को देखा गया।' } },
  { id: 'reddy', kind: 'research', by: 'Reddy and Dhabolkar', title: 'Pricing Efficiency of Exchange Traded Funds in India', date: '2020', url: 'https://www.journals.vu.lt/omee/article/view/15433/17323',
    caution: { en: '39 share ETFs, April 2017 to March 2019, compared at the day’s close. Not gold, silver or bonds.', hi: 'शेयरों के 39 ईटीएफ़, अप्रैल 2017 से मार्च 2019, दिन के आख़िरी भाव पर। सोना, चाँदी या बॉन्ड नहीं।' } },
  { id: 'narend', kind: 'research', by: 'Narend, IIT Madras, for NSE', title: 'Performance of ETFs and Index Funds: a comparative analysis', date: '2014', url: 'https://nsearchives.nseindia.com/research/content/RP_15_Mar2014.pdf',
    caution: { en: 'Data to July 2013, from a small number of share funds. Much may have changed.', hi: 'जुलाई 2013 तक के आँकड़े, शेयरों के गिने-चुने फ़ंड। तब से बहुत कुछ बदला हो सकता है।' } },
  { id: 'silver25', kind: 'news', by: 'Business Standard', title: 'Silver ETFs trade at steep premiums amid physical supply shortage', date: '9 October 2025', url: 'https://www.business-standard.com/markets/news/silver-etfs-trade-at-steep-premiums-amid-global-supply-squeeze-125100901276_1.html',
    caution: { en: 'One unusual day, not a normal one.', hi: 'यह एक असामान्य दिन की बात है, आम दिन की नहीं।' } },
  { id: 'sebi22', kind: 'official', by: 'SEBI', title: 'Circular on development of passive funds', date: '23 May 2022', url: 'https://nsearchives.nseindia.com/web/sites/default/files/inline-files/SEBI_Circular_23052022.pdf',
    caution: { en: 'The 2022 text. We did not find whether the 2026 regulations changed these limits.', hi: 'यह 2022 का पाठ है। 2026 के नियमों में ये सीमाएँ बदलीं या नहीं, यह हमें नहीं मिला।' } },
  { id: 'bb23', kind: 'news', by: 'Business Standard', title: 'First Bharat Bond ETF matures, delivers 6.5% annualised returns', date: '20 April 2023', url: 'https://www.business-standard.com/markets/news/first-bharat-bond-etf-matures-delivers-6-5-annualised-returns-123042000826_1.html',
    caution: { en: 'One fund, holding top-rated bonds of government companies.', hi: 'एक ही फ़ंड, जिसमें सरकारी कंपनियों के सबसे ऊँची रेटिंग वाले बॉन्ड थे।' } },
  { id: 'bis', kind: 'research', by: 'Todorov, Bank for International Settlements', title: 'The anatomy of bond ETF arbitrage', date: 'March 2021', url: 'https://www.bis.org/publ/qtrpdf/r_qt2103d.htm',
    caution: { en: 'Looks at large bond ETFs abroad. Not a study of India.', hi: 'विदेश के बड़े बॉन्ड ईटीएफ़ पर है। भारत पर अध्ययन नहीं।' } },
  { id: 'sebival', kind: 'official', by: 'SEBI', title: 'Valuation of physical Gold and Silver held by mutual fund schemes', date: '26 February 2026', url: 'https://www.sebi.gov.in/sebi_data/attachdocs/feb-2026/1772102397057.pdf',
    caution: { en: 'The rule itself. It does not say how much values would change.', hi: 'ख़ुद नियम। इससे क़ीमत कितनी बदलेगी, यह इसमें नहीं लिखा।' } },
  { id: 'nse', kind: 'official', by: 'NSE', title: 'Trading in ETFs: update in trading parameters (circular 122/2026)', date: '1 September 2026', url: 'https://nsearchives.nseindia.com/content/circulars/CMTR76101.pdf',
    caution: { en: 'NSE’s version of a SEBI rule.', hi: 'SEBI के नियम का NSE वाला रूप।' } },
  { id: 'duty', kind: 'news', by: 'Reuters, in The Financial Express', title: 'India raises gold and silver tariffs to 15pc to curb imports, support rupee', date: '13 May 2026', url: 'https://thefinancialexpress.com.bd/trade/india-raises-gold-and-silver-tariffs-to-15pc-to-curb-imports-support-rupee',
    caution: { en: 'A news report of the government order.', hi: 'सरकारी आदेश की ख़बर।' } },
  { id: 'pib', kind: 'official', by: 'Government of India, PIB', title: 'Reforms to Expand Foreign Participation in G-Secs', date: '6 June 2026', url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2269719',
    caution: { en: 'The government describing its own policy.', hi: 'सरकार का अपनी ही नीति का ब्योरा।' } },
  { id: 'bbg', kind: 'news', by: 'Business Today', title: 'Why Bloomberg isn’t ready to add Indian bonds yet', date: '31 July 2026', url: 'https://www.businesstoday.in/india/story/why-bloomberg-isnt-ready-to-add-indian-bonds-yet-despite-sweeping-market-reforms-546625-2026-07-31',
    caution: { en: 'A news report. We found no decision after this date.', hi: 'ख़बर। इसके बाद का कोई फ़ैसला हमें नहीं मिला।' } },
  { id: 'bbg2', kind: 'company', by: '5paisa', title: 'Bloomberg Defers India Bond Inclusion in Global Index Again', date: 'updated 2 September 2026', url: 'https://www.5paisa.com/blog/india-bond-inclusion-global-index',
    caution: { en: 'Written by a stockbroker, which gains when people trade.', hi: 'लिखने वाला एक ब्रोकर है, जिसे लोगों की ट्रेडिंग से कमाई होती है।' } },
  { id: 'rbi', kind: 'official', by: 'Reserve Bank of India', title: 'Monetary policy resolution, 2 to 4 December 2026', date: '4 December 2026', url: 'https://rbi.org.in/scripts/BS_PressReleaseDisplay.aspx?prid=64220',
    caution: { en: 'Its inflation figures are projections, and it says so.', hi: 'महँगाई के आँकड़े अनुमान हैं, और RBI ख़ुद यह कहता है।' } },
  { id: 'budget', kind: 'company', by: '5paisa', title: 'Mutual fund industry seeks tax parity for debt and equity funds', date: 'November 2026', url: 'https://www.5paisa.com/blog/mutual-fund-industry-tax-parity-debt-equity-budget-2027',
    caution: { en: 'Written by a stockbroker. It reports a request, not a plan.', hi: 'लिखने वाला एक ब्रोकर है। यह माँग की ख़बर है, योजना की नहीं।' } },
  { id: 'wb24', kind: 'official', by: 'World Bank', title: 'Commodity Markets Outlook, October 2024: forecast table (CC BY 3.0 IGO)', date: 'October 2024', url: 'https://thedocs.worldbank.org/en/doc/1c533d236291c53757b147f8acb8a82f-0050012024/related/CMO-October-2024-Executive-Summary.pdf',
    caution: { en: 'A forecast in dollars, not rupees.', hi: 'डॉलर में अनुमान, रुपये में नहीं।' } },
  { id: 'wb25', kind: 'official', by: 'World Bank', title: 'Commodity Markets Outlook, October 2025: forecast table (CC BY 3.0 IGO)', date: 'October 2025', url: 'https://thedocs.worldbank.org/en/doc/55ed8b04df8228fea1607a97b5561f73-0050012025/related/CMO-October-2025-Forecasts.pdf',
    caution: { en: 'A forecast in dollars, not rupees.', hi: 'डॉलर में अनुमान, रुपये में नहीं।' } },
  { id: 'wb26', kind: 'official', by: 'World Bank', title: 'Commodity Markets Outlook, October 2026: forecast table (CC BY 3.0 IGO)', date: 'October 2026', url: 'https://thedocs.worldbank.org/en/doc/2ac43f46629cf90c2ea5b8929a343593-0050012026/related/CMO-October-2026-Forecasts.pdf',
    caution: { en: 'The 2025 averages are actual. The 2026 ones are estimates made with two months to go.', hi: '2025 के औसत असली हैं। 2026 के आँकड़े साल ख़त्म होने से दो महीने पहले के अनुमान हैं।' } },
  { id: 'hassani', kind: 'research', by: 'Hassani and others, in Applied Economics', title: 'Forecasting the price of gold', date: '2015', url: 'https://econpapers.repec.org/RePEc:taf:applec:v:47:y:2015:i:39:p:4141-4152',
    caution: { en: 'Tests statistical methods, not people’s opinions. Averaged over 24 months, one simple method had the smallest errors. We read the abstract only.', hi: 'यह गणित के तरीक़ों की जाँच है, लोगों की राय की नहीं। 24 महीनों के औसत में एक सीधा तरीक़ा सबसे कम चूका। हमने सिर्फ़ सारांश पढ़ा।' } },
];

const order = new Map(SOURCES.map((s, i) => [s.id, i + 1]));
export function sourceNumber(id: string): number {
  const n = order.get(id);
  if (!n) throw new Error(`Unknown source: ${id}`);
  return n;
}

/** Turns [[id]] or [[id,id]] in our own copy into numbered links to the source list. */
export const cite = (text: string, lang: Lang): string =>
  text.replace(/\s*\[\[([\w,]+)\]\]/g, (_, ids: string) =>
    `<sup class="ec-cite">${ids.split(',').map((id) => `<a href="#source-${id}" aria-label="${lang === 'hi' ? 'स्रोत' : 'Source'} ${sourceNumber(id)}">${sourceNumber(id)}</a>`).join(' ')}</sup>`);
