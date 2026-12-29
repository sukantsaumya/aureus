// The site assistant's question bank. Every answer restates what the site's own pages say
// (Start here, Today's rates, Check a price, Gold bonds, News), filled with today's numbers.
// No answer recommends what to buy. Unmatched questions return null, which is where an AI
// fallback can plug in later (see Assistant.tsx, `aiEndpoint`). Hindi text lives in faq-hi.ts.
import type { Lang } from './i18n';
import { HI, hiLink } from './faq-hi';
import { CG_RATE, FRSB_PERIOD, FRSB_RATE } from './bondTypes';

export interface Facts {
  asOf: string; // date of the CCIL closing yields, already formatted
  bill3m: string; // "6.13%"
  bill1y: string;
  bond10y: string;
  goldPerGram: string; // "₹12,490"
  goldDate: string;
  repo: string; // "6.00%"
  repoSince: string;
}

export interface Link {
  href: string;
  label: string;
}

export interface Faq {
  id: string;
  q: string; // the question as shown on a suggestion chip
  keys: string[]; // phrases; a key matches when all its words appear in the question
  weak?: string[]; // one-word hints that only count when nothing more specific matches
  answer: (f: Facts) => string; // paragraphs separated by a blank line
  links?: Link[];
}

const START = { href: '/start', label: 'Start here guide' };
const RATES = { href: '/india', label: "Today's rates" };
const CHECK = { href: '/india/check-quote', label: 'Check a bond price' };
const GOLD = { href: '/india/gold-bond', label: 'Gold bond calculator' };
const ETFS = { href: '/india/etfs', label: 'ETFs, explained' };
const NEWS = { href: '/india/news', label: 'Bond news, explained' };
const TYPES = { href: '/india/bond-types', label: 'Types of bonds, compared' };
const PARK = { href: '/india/park-money', label: 'Where to park money, after tax' };
const FIND = { href: '/india/bonds', label: 'Find a bond' };
const RDG = { href: 'https://www.rbiretaildirect.org.in/', label: 'RBI Retail Direct ↗' };

export const FAQS: Faq[] = [
  {
    id: 'what-is-bond',
    q: 'What is a bond?',
    keys: ['bond mean', 'bond work', 'explain bond', 'bond explain', 'what bond', 'define bond'],
    weak: ['bond'],
    answer: () =>
      'A bond is a loan that you give. You lend money, you get interest, and you get your money back on a fixed date.\n\nWhen the government needs money, it borrows from people like you. The simplest version is a Treasury bill.',
    links: [START],
  },
  {
    id: 'tbill',
    q: 'What is a Treasury bill?',
    keys: ['what tbill', 'tbill mean', 'tbill work', 'tbill explain'],
    weak: ['tbill'],
    answer: (f) =>
      `A Treasury bill (T-bill) is a short loan to the central government for 91, 182 or 364 days. There are no interest payments: you pay less than the face value and get the full amount back at the end.\n\nToday (CCIL, ${f.asOf}) a 3-month T-bill yields ${f.bill3m} a year and a 1-year one ${f.bill1y}. The minimum is ₹10,000.`,
    links: [PARK, RATES, START],
  },
  {
    id: 'gsec',
    q: 'What are government bonds (G-secs)?',
    keys: ['what gsec', 'gsec mean', 'gsec work', 'central government', 'long term bond'],
    weak: ['gsec'],
    answer: (f) =>
      `Government bonds (G-secs) are loans to the Government of India for 2 to 40 years. They pay interest every six months. A 10-year one pays about ${f.bond10y} a year today (CCIL, ${f.asOf}).\n\nA name like "7.10% GS 2034" means it pays 7.10% a year until 2034.`,
    links: [FIND, RATES, START],
  },
  {
    id: 'sdl',
    q: 'What are state bonds (SDLs)?',
    keys: ['what sdl', 'sdl mean'],
    weak: ['sdl', 'state'],
    answer: () =>
      'State Development Loans (SDLs) are bonds issued by a state government, with the RBI managing payments. They pay a little more than central government bonds and are still considered very safe, though they can be less easy to sell.',
    links: [FIND, RATES],
  },
  {
    id: 'ncd',
    q: 'What are company bonds (NCDs)?',
    keys: ['what ncd', 'ncd mean', 'ncd risk', 'ncd safe'],
    weak: ['ncd', 'company', 'corporate'],
    answer: () =>
      'Company bonds (NCDs) are loans to companies. They pay more because a company can fail to repay. The credit rating tells you how risky one is: AAA is the safest, and below A gets risky.',
    links: [TYPES, CHECK],
  },
  {
    id: 'bond-types',
    q: 'What types of bonds are there in India?',
    keys: ['type bond', 'kind bond', 'bond type', 'bond kind', 'compare bond', 'bond compare', 'different bond', 'option bond', 'all bond'],
    weak: ['type', 'kind', 'compare', 'option'],
    answer: (f) =>
      `The main ones: T-bills and central government bonds (the safest), state government bonds (a little more), RBI Floating Rate Savings Bonds (7 years, rate reset every six months), Sovereign Gold Bonds (only on the exchange now), 54EC bonds (to save tax after selling property), tax-free PSU bonds, PSU and company bonds, and bond funds.\n\nToday a 1-year T-bill pays ${f.bill1y} and the 10-year government bond ${f.bond10y}. The Types of bonds page lists them all with safety, yield, tax and minimums, and lets you compare any four side by side.`,
    links: [TYPES, START],
  },
  {
    id: 'frsb',
    q: 'What are RBI Floating Rate Savings Bonds?',
    keys: ['floating rate', 'floating rate bond', 'frsb', 'what frsb', 'rbi savings bond', 'savings bond', 'floating bond'],
    weak: ['floating'],
    answer: () =>
      `A 7-year Government of India savings bond whose rate resets every six months to the NSC rate plus 0.35%. It pays ${FRSB_RATE}% a year for ${FRSB_PERIOD.en}, paid out every six months.\n\nYou can start with ₹1,000 at most big banks. The catch: it can't be sold, and only senior citizens can exit early (after 4 to 6 years, depending on age). Interest is taxed at your slab rate.`,
    links: [TYPES, START],
  },
  {
    id: 'cg-bond',
    q: 'What are 54EC capital gains bonds?',
    keys: ['54ec', '54ec bond', 'what 54ec bond', 'capital gain bond', 'section 85', 'sold property tax', 'sold house tax', 'property sale tax', 'sold land tax', 'save capital gain'],
    answer: () =>
      `Bonds from REC, PFC, IRFC and HUDCO that you can buy with the profit from selling land or a building, so you don't pay long-term capital gains tax on that profit. You have 6 months from the sale.\n\nThey pay ${CG_RATE}% a year, are locked for 5 years, and take ₹20,000 to ₹50 lakh a year. The interest is taxed; the tax you save on the gain is the real benefit.`,
    links: [TYPES],
  },
  {
    id: 'taxfree-bond',
    q: 'What are tax-free bonds?',
    keys: ['tax free bond', 'what tax free bond', 'taxfree bond', 'tax exempt bond', 'nhai bond', 'irfc bond'],
    answer: () =>
      'Bonds from government-owned companies like NHAI, IRFC and REC whose interest is completely tax-free. None have been issued since 2016, so you can only buy them second-hand on NSE or BSE.\n\nThey often trade above face value, so look at the yield (about 4.5–6.5%, tax-free), not the coupon. For someone in the 30% slab that can beat a taxable bond. Trading is thin, so selling can take time.',
    links: [FIND, TYPES],
  },
  {
    id: 'at1',
    q: 'Are bank perpetual (AT1) bonds safe?',
    keys: ['at1', 'at1 bond', 'perpetual', 'perpetual bond', 'additional tier', 'yes bank bond'],
    answer: () =>
      'No, they are among the riskiest bonds. AT1 bonds have no maturity date, and if the bank gets into trouble they can be written down to zero. That happened to Yes Bank\'s AT1 bonds in 2020, hurting many small savers who had been sold them as FD-like.\n\nSince 2021 new issues need at least ₹1 crore, so they are not meant for small investors.',
    links: [TYPES],
  },
  {
    id: 'bond-fund',
    q: 'What about bond funds and ETFs?',
    keys: ['bond fund', 'debt fund', 'gilt fund', 'bharat bond', 'bond etf', 'target maturity', 'mutual fund bond'],
    answer: () =>
      'Funds hold many bonds for you: gilt funds hold government bonds, and Bharat Bond ETFs hold AAA PSU bonds until a set year. They are the easiest way in, from a few hundred rupees, and you can sell any working day.\n\nThe trade-off: there is no fixed amount at the end, the value moves with interest rates, and gains on funds bought since April 2023 are taxed at your slab rate however long you hold.',
    links: [TYPES],
  },
  {
    id: 'etf',
    q: 'What is an ETF?',
    keys: ['etf', 'what etf', 'etf mean', 'etf work', 'expense ratio', 'inav', 'tracking difference', 'liquid etf', 'overnight etf'],
    answer: () =>
      "An ETF (exchange-traded fund) is a small slice of a fund that holds gold or bonds, bought and sold on the stock exchange like a share. You need a demat account.\n\nThe cost people miss is the yearly fee, called the expense ratio: it is taken out of the fund a little every day, so you never get a bill. The price can fall, and no ETF guarantees a return. The ETF page shows what's left after the fee, trading costs and tax.",
    links: [ETFS],
  },
  {
    id: 'gold-etf',
    q: 'How do gold ETFs work, and how are they taxed?',
    keys: ['gold etf', 'what gold etf', 'gold etf work', 'gold etf tax', 'gold etf sgb', 'gold fund', 'gold mutual fund', 'digital gold'],
    answer: () =>
      'A gold ETF is a fund that keeps gold in a vault. Its price follows gold, minus a yearly fee, and it pays no interest. A Sovereign Gold Bond pays 2.5% a year on top, but no new ones have been issued since February 2024.\n\nTax on the gain: 12.5% if you held the ETF for more than 12 months, else your slab rate, plus 4% cess. The ₹1.25 lakh allowance for shares does not apply. A learning tool, not tax advice.',
    links: [ETFS, GOLD],
  },
  {
    id: 'psu-bond',
    q: 'What are PSU and AAA company bonds?',
    keys: ['psu bond', 'what psu bond', 'psu', 'aaa bond', 'aaa rated', 'aaa', 'online bond platform', 'bond platform', 'obpp'],
    answer: () =>
      'Bonds from government-owned companies (like NABARD, REC, PFC) and the highest-rated private companies. They usually pay a little more than government bonds of the same length, about 0.6–0.8% more for 5 years, for a little more risk.\n\nYou buy them on SEBI-registered online bond platforms or through your broker, often from ₹10,000. Check the rating (AAA is the top) and the yield after the platform\'s price.',
    links: [TYPES, CHECK, FIND],
  },
  {
    id: 'demat',
    q: 'Do I need a demat account to buy bonds?',
    keys: ['demat', 'need demat', 'demat account', 'without demat', 'trading account'],
    answer: () =>
      'Not for government bonds and T-bills: an RBI Retail Direct account is free and holds them for you. You need a demat account for bonds bought on the stock exchange or online bond platforms (company bonds, tax-free bonds, gold bonds on NSE/BSE).\n\nRBI Floating Rate Savings Bonds are bought at a bank and don\'t need demat either.',
    links: [RDG, START],
  },
  {
    id: 'tds',
    q: 'Is TDS deducted on bond interest?',
    keys: ['tds', 'tds deducted', 'tax deducted', 'tds bond', 'declare interest', 'itr'],
    answer: () =>
      'Not on government bonds, T-bills or gold bonds: no TDS is cut, so you must add the interest to your income in your tax return yourself. RBI Floating Rate Savings Bonds and bank FDs do have TDS.\n\nEither way the interest is taxed at your slab rate; TDS is just tax collected in advance.',
    links: [PARK, START],
  },
  {
    id: 'default',
    q: 'What if the government can\'t repay?',
    keys: ['government default', 'gsec default', 'default', 'cant repay', 'not repay', 'government fail', 'never repay', 'money safe government'],
    answer: () =>
      'The Government of India has never missed a payment on its rupee bonds. It borrows in rupees, which it can always raise, so these are treated as the safest loans in India.\n\nState bonds are close behind: the RBI handles their payments, and no state has ever missed one. Company bonds are different: some, like IL&FS in 2018, have failed.',
    links: [TYPES, START],
  },
  {
    id: 'inflation',
    q: 'Do bonds beat inflation?',
    keys: ['inflation', 'bond inflation', 'beat inflation', 'real return', 'price rise', 'mehngai'],
    answer: (f) =>
      `It depends on the year. Your real return is the yield minus inflation and minus tax. Today the 10-year government bond yields ${f.bond10y}; after tax at a 20% slab that is about ${(parseFloat(f.bond10y) * 0.792).toFixed(1)}%.\n\nIf inflation runs below that, you come out ahead in what your money can buy. The RBI aims to keep inflation around 4%.`,
    links: [PARK, RATES],
  },
  {
    id: 'fd',
    q: 'How is a bond different from an FD?',
    keys: ['fd', 'fd tbill', 'fd gsec', 'fd bond', 'fd difference', 'fd compare', 'fd better', 'bank deposit'],
    answer: (f) =>
      `A bank FD is a loan to your bank, insured up to ₹5 lakh per bank. A government bond or T-bill is a loan to the Government of India, the safest borrower in India.\n\nIf you need money early, you break an FD and pay a small penalty; a bond you sell, and the price may be a bit higher or lower. Interest on all of them is added to your income and taxed at your rate.\n\nToday a 1-year T-bill pays ${f.bill1y}, against big-bank FDs of about 6.5–6.75% for 1–2 years.`,
    links: [PARK, TYPES, RATES],
  },
  {
    id: 'safe',
    q: 'Are government bonds safe?',
    keys: ['safe', 'gsec safe', 'tbill safe', 'bond safe', 'risk', 'default', 'lose money', 'guarantee', 'secure'],
    answer: () =>
      "The Government of India has never failed to repay its rupee loans, which is why its bonds and T-bills are seen as the safest way to lend in India.\n\nThe one thing that moves is the price: if interest rates rise, a bond you already own is worth less if you sell it early. Hold it to the end and you get every interest payment and the full amount back. T-bills barely move.",
    links: [START],
  },
  {
    id: 'rates-prices',
    q: 'Why do bond prices fall when rates rise?',
    keys: ['price fall', 'price drop', 'price go down', 'rate rise', 'rate go up', 'yield rise', 'yield go up', 'bond fall', 'price yield', 'inverse'],
    answer: () =>
      'When interest rates go up, the price of bonds you already own goes down, and the other way round. If new bonds start paying more, nobody will pay full price for your older, lower-paying one.\n\nThis only matters if you sell early. Headlines use both words, so "bonds fall" and "yields rise" mean the same thing.',
    links: [START, NEWS],
  },
  {
    id: 'how-to-buy',
    q: 'How do I buy my first T-bill?',
    keys: ['buy', 'invest', 'get started', 'purchase', 'how start', 'where start'],
    answer: () =>
      'Directly from the RBI, with no fees:\n\n1. Open a free RBI Retail Direct account online, with your PAN, Aadhaar-linked mobile and a savings bank account.\n2. Pick a T-bill in the weekly auction: 91, 182 or 364 days, from ₹10,000.\n3. Bid "non-competitive": you get the auction\'s average rate.\n4. On the end date the full amount lands in your bank account.\n\nBond apps and brokers sell them too, but often build a fee into the price. Check their price with our checker first.',
    links: [START, RDG, CHECK],
  },
  {
    id: 'retail-direct',
    q: 'What is RBI Retail Direct?',
    keys: ['rdg', 'rbi account', 'open account', 'document', 'pan', 'aadhaar', 'kyc'],
    answer: () =>
      'RBI Retail Direct is the RBI\'s own free platform for buying T-bills and government bonds at auction, from ₹10,000, with no fees. You open an account online with your PAN, an Aadhaar-linked mobile and a savings bank account.\n\nSelling before maturity there can be slow (the RBI itself says liquidity needs improving), so plan to hold to maturity.',
    links: [RDG, START],
  },
  {
    id: 'minimum',
    q: 'How much money do I need to start?',
    keys: ['minimum', 'how much need', 'how much money', 'smallest amount', 'small amount', 'start with'],
    answer: () =>
      'T-bills and government bonds on RBI Retail Direct start at ₹10,000. Bond apps often sell from ₹10,000 too.',
    links: [START],
  },
  {
    id: 'fees',
    q: 'Do bond apps charge hidden fees?',
    keys: ['fee', 'charge', 'markup', 'commission', 'hidden', 'app price', 'fair price', 'overpay', 'broker', 'platform'],
    answer: () =>
      'Often, yes, inside the price. A platform can buy a bond from the market and sell it to you a little higher. You see no fee, but you pay more and so earn a lower yield.\n\nType in what the app shows on our price checker and it compares it with what similar bonds really traded at yesterday. Buying at RBI auctions through Retail Direct has no fees.',
    links: [CHECK, RDG],
  },
  {
    id: 'sell-early',
    q: 'Can I sell before maturity?',
    keys: ['sell', 'early', 'before maturity', 'need money', 'liquidity', 'exit', 'withdraw', 'break'],
    answer: () =>
      'Yes: you sell it on the market, and the price may be a bit higher or lower than you paid, depending on where rates have moved. T-bills barely move.\n\nOn RBI Retail Direct, selling before maturity can be slow, so plan to hold to the end. Gold bonds have their own exit rules: see the gold bond page.',
    links: [FIND, GOLD, START],
  },
  {
    id: 'tax',
    q: 'How is bond interest taxed?',
    keys: ['tax', 'taxable', 'tds', 'slab'],
    answer: () =>
      'Interest from bonds, T-bills and FDs is treated the same way: it\'s added to your income and taxed at your slab rate.\n\nGold bonds have special rules for the gain at the end; ask "How are gold bonds taxed?" This is how the rules work, not tax advice.',
    links: [PARK, GOLD, START],
  },
  {
    id: 'sgb',
    q: 'What is a Sovereign Gold Bond?',
    keys: ['what sgb', 'sgb mean', 'sgb work', 'sgb interest'],
    weak: ['sgb'],
    answer: (f) =>
      `A Sovereign Gold Bond (SGB) tracks the price of gold and pays 2.5% interest a year on top. No new ones have been issued since February 2024, but you can buy old ones on the stock exchange.\n\nGold today is ${f.goldPerGram} a gram (IBJA, ${f.goldDate}).`,
    links: [GOLD, START],
  },
  {
    id: 'sgb-tax',
    q: 'How are gold bonds taxed?',
    keys: ['sgb tax', 'gold tax', 'capital gain', 'sgb maturity', 'tax free'],
    answer: () =>
      'Under Budget 2026 (from 1 April 2026):\n\n• Bought from the RBI at issue and held to maturity (8 years): tax-free.\n• Bought from the RBI, early exit with the RBI (year 5 to 8): 12.5% + cess. This is disputed; some read it as still exempt.\n• Bought on the exchange, or sold on the exchange: 12.5% + cess if held over 12 months, else your slab rate.\n• Exited before 1 April 2026: tax-free (old rule).\n\nThe 2.5% interest is always taxed at your slab rate. A learning tool, not tax advice.',
    links: [GOLD],
  },
  {
    id: 'sgb-worth',
    q: 'What is my gold bond worth?',
    keys: ['sgb worth', 'sgb value', 'sgb redeem', 'sgb redemption', 'sgb cash', 'sgb calculator', 'gold calculator', 'my sgb', 'my gold'],
    answer: () =>
      'Our gold bond calculator works it out from your statement: issue date, issue price and grams. It shows what you\'d get back after tax and the best date to cash out.',
    links: [GOLD],
  },
  {
    id: 'yield',
    q: 'What does yield (YTM) mean?',
    keys: ['yield', 'ytm', 'return'],
    answer: () =>
      'Yield to maturity (YTM) is what you actually earn a year if you buy at today\'s price and hold to the end, counting interest and any gain or loss to face value. It\'s the number to compare between bonds.',
    links: [START, RATES],
  },
  {
    id: 'coupon',
    q: 'What is a coupon?',
    keys: ['coupon'],
    answer: () =>
      'The coupon is the fixed interest a bond pays each year, as a % of face value. It\'s the % in a bond\'s name: "7.10% GS 2034" pays 7.10% a year. Government bonds pay it every six months.',
    links: [START, FIND],
  },
  {
    id: 'face-value',
    q: 'What is face value?',
    keys: ['facevalue', 'par'],
    answer: () =>
      'Face value is the amount you get back at the end, usually ₹100 per unit. Bond prices are quoted per ₹100 of face value.',
    links: [START],
  },
  {
    id: 'maturity',
    q: 'What is maturity?',
    keys: ['maturity', 'mature', 'end date'],
    answer: () => 'Maturity is the date the loan ends and you get your money back.',
    links: [START],
  },
  {
    id: 'accrued',
    q: 'What is accrued interest?',
    keys: ['accrued'],
    answer: () =>
      'Accrued interest is interest built up since the last payment. You pay it to the seller when you buy, and get it back at the next payment.',
    links: [START, CHECK],
  },
  {
    id: 'repo',
    q: 'What is the repo rate?',
    keys: ['repo', 'rbi rate', 'policy rate'],
    answer: (f) =>
      `The repo rate is the rate the RBI charges banks. When it changes, most other interest rates follow. It is ${f.repo}, since ${f.repoSince}.`,
    links: [NEWS],
  },
  {
    id: 'bp',
    q: 'What is a basis point?',
    keys: ['bp', 'basis'],
    answer: () => 'A basis point (bp) is one hundredth of a percent: 25 bp = 0.25%, and 100 bp = 1%. News headlines use it a lot.',
    links: [NEWS],
  },
  {
    id: 'rating',
    q: 'What is a credit rating?',
    keys: ['rating', 'aaa'],
    answer: () =>
      'A credit rating is a grade for how likely a company is to repay its bonds. AAA is the safest; below A gets risky.',
    links: [TYPES, START],
  },
  {
    id: 'rates-today',
    q: "What are today's rates?",
    keys: ['today rate', 'current rate', 'rate today', 'interest rate', 'how much interest', 'how much earn', 'what pay', 'latest rate', 'rate'],
    answer: (f) =>
      `CCIL closing yields for ${f.asOf}: a 3-month T-bill pays ${f.bill3m} a year, a 1-year T-bill ${f.bill1y}, and a 10-year government bond ${f.bond10y}. The RBI's repo rate is ${f.repo}.`,
    links: [RATES, PARK],
  },
  {
    id: 'gold-price',
    q: "What's the gold price today?",
    keys: ['gold price', 'gold rate', 'price gold', 'gold today', 'gold'],
    answer: (f) =>
      `Gold is ${f.goldPerGram} a gram (IBJA 999, ${f.goldDate}), the rate the RBI itself uses for gold bonds.`,
    links: [{ href: '/india#gold', label: 'Gold in rupees' }, GOLD],
  },
  {
    id: 'advice',
    q: 'Which bond should I buy?',
    keys: ['should', 'should buy', 'should invest', 'which bond', 'best', 'recommend', 'advice', 'suggest', 'good investment', 'which one'],
    answer: () =>
      "I can't tell you what to buy: this site explains how things work and isn't investment advice. What it can do is help you compare. Yield to maturity is the fair number to compare offers on, and the Start here guide lays out T-bills, government bonds, FDs and company bonds side by side.",
    links: [START, RATES, CHECK],
  },
  {
    id: 'sources',
    q: 'Where do your numbers come from?',
    keys: ['source', 'data', 'ccil', 'ibja', 'update', 'how often', 'accurate'],
    answer: () =>
      "Bond rates are the closing yields published by CCIL, which settles India's government bond trades. Gold prices are IBJA's, the rate the RBI uses for gold bonds. Both are fetched every evening, and each figure shows the date it's from.",
    links: [RATES],
  },
  {
    id: 'about',
    q: 'Is this site free? What do you sell?',
    keys: ['free', 'sign up', 'signup', 'ads', 'who run', 'who made', 'sell anything', 'cost'],
    answer: () =>
      "Yes, it's free. We have nothing to sell: no ads and no products. An account is optional: it only keeps your portfolio and alerts. It's a learning tool, not investment or tax advice.",
    links: [START],
  },
  {
    id: 'news',
    q: 'What is in the news about bonds?',
    keys: ['news', 'headline', 'latest'],
    answer: () =>
      'The news page lists recent headlines about Indian bonds and the RBI, each explained in plain language and checked against the day\'s closing yields.',
    links: [NEWS],
  },
];

/** Suggestion chips shown when the assistant opens. */
export const STARTERS = ['what-is-bond', 'how-to-buy', 'fd', 'safe', 'sgb-tax'];

/** Starter questions that fit the page the reader is on (English path, without /hi). */
const PAGE_STARTERS: Record<string, string[]> = {
  '/india': ['yield', 'rates-prices', 'repo', 'fd', 'sdl'],
  '/india/bonds': ['gsec', 'sdl', 'yield', 'demat', 'sell-early'],
  '/india/park-money': ['fd', 'tax', 'tbill', 'safe', 'minimum'],
  '/india/bond-types': ['bond-types', 'frsb', 'cg-bond', 'taxfree-bond', 'safe'],
  '/india/check-quote': ['accrued', 'yield', 'fees', 'sell-early', 'psu-bond'],
  '/india/gold-bond': ['sgb-worth', 'sgb-tax', 'sgb', 'tds', 'gold-price'],
  '/india/etfs': ['etf', 'gold-etf', 'bond-fund', 'demat', 'sgb-tax'],
  '/india/news': ['rates-prices', 'repo', 'news', 'bp', 'inflation'],
  '/start': ['what-is-bond', 'how-to-buy', 'demat', 'fd', 'default'],
};
export const startersFor = (path: string) => {
  const p = path.replace(/\/$/, '') || '/';
  return (PAGE_STARTERS[p] ?? (p.startsWith('/india/bonds/') ? PAGE_STARTERS['/india/bonds'] : STARTERS)).filter((id) => byId(id));
};

// Ordered phrase rewrites, applied to the lower-cased, punctuation-free question.
// Romanised Hindi ("Hinglish"), as people often type it: "t-bill kaise kharide", "sone ka bond".
const HINGLISH: [RegExp, string][] = [
  [/\bsarkari bonds?\b/g, 'gsec'], [/\bsarkari\b/g, 'government'],
  [/\bbech(i|a|di|diya|dia)\b/g, 'sold'], [/\bbech\w*/g, 'sell'], [/\bkh(a|ee|i)r(i|ee)d\w*/g, 'buy'],
  [/\bkya\b/g, 'what'], [/\bk(ai|e)s(e|a|i)\b/g, 'how'], [/\bkitn(a|e|i)\b/g, 'how much'], [/\bk(au|o)n ?s(a|i|e)\b/g, 'which'],
  [/\bkab\b/g, 'when'], [/\bkaha+n?\b/g, 'where'], [/\bson(a|e)\b/g, 'gold'], [/\bb(i)?ya+[jz]\b/g, 'interest'],
  [/\bsuraksh(it|a)\b/g, 'safe'], [/\bpais(a|e)\b/g, 'money'], [/\bach+h?(a|i)\b/g, 'best'], [/\bnuksa+n\b/g, 'loss'],
  [/\bfa(i|y)da\b/g, 'return'], [/\bmatlab\b/g, 'mean'], [/\bsamjha\w*/g, 'explain'], [/\bmeh?nga(i|ai)\b/g, 'inflation'],
  [/\bghar\b|\bmaka+n\b/g, 'house'], [/\b(z|j)a+meen\b/g, 'land'], [/\bniv(e|a)sh\b/g, 'invest'], [/\bfark\b|\bfarq\b/g, 'difference'],
];

const SYNONYMS: [RegExp, string][] = [
  [/\bt ?bills?\b|\btreasury bills?\b/g, 'tbill'],
  [/\bsovereign gold bonds?\b|\bgold bonds?\b|\bsgbs?\b/g, 'sgb'],
  [/\bfixed deposits?\b|\bfds\b/g, 'fd'],
  [/\bstate (development loans?|government bonds?|bonds?)\b|\bsdls\b/g, 'sdl'],
  [/\bg ?secs?\b|\bgovernment bonds?\b|\bgovt bonds?\b|\bgovt securit(y|ies)\b/g, 'gsec'],
  [/\b(company|corporate) bonds?\b|\bncds\b/g, 'ncd'],
  [/\byield to maturity\b/g, 'ytm'],
  [/\b(rbi )?retail direct\b/g, 'rdg'],
  [/\bbasis points?\b|\bbps\b/g, 'bp'],
  [/\bcredit ratings?\b/g, 'rating'],
  [/\bface value\b/g, 'facevalue'],
  [/\btaxes\b|\btaxation\b|\btaxed\b/g, 'tax'],
  [/\brisky\b/g, 'risk'],
  [/\bdocuments\b/g, 'document'],
  [/\binterest rates?\b/g, 'interest rate'],
];

// Hindi words and phrases folded onto the English keywords above, so one set of keys answers both languages.
// Several spellings are listed because Hindi loanwords are written more than one way (बॉन्ड, बांड, बोंड).
// An entry matches whole words only; one ending in * matches any word starting with it (खरीद* → खरीदें, खरीदना).
const HINDI_WORDS: [string, string][] = [
  ['डीमैट', 'demat'], ['डिमैट', 'demat'], ['टीडीएस', 'tds'], ['महँगाई', 'inflation'], ['महंगाई', 'inflation'], ['मुद्रास्फीति', 'inflation'],
  ['परपेचुअल', 'perpetual'], ['पीएसयू', 'psu'], ['डिफ़ॉल्ट', 'default'], ['डिफॉल्ट', 'default'], ['डेट फ़ंड*', 'debt fund'], ['डेट फंड*', 'debt fund'],
  ['गिल्ट फ़ंड*', 'gilt fund'], ['गिल्ट फंड*', 'gilt fund'], ['बॉन्ड फ़ंड*', 'bond fund'], ['बॉन्ड फंड*', 'bond fund'], ['ईटीएफ़', 'etf'], ['ईटीएफ', 'etf'],
  ['प्रॉपर्टी', 'property'], ['संपत्ति', 'property'], ['मकान', 'house'], ['ज़मीन', 'land'], ['जमीन', 'land'], ['बेची', 'sold'], ['बेचा', 'sold'],
  ['टैक्स-फ़्री', 'tax free'], ['टैक्स फ़्री', 'tax free'], ['फ्लोटिंग', 'floating'], ['फ़्लोटिंग', 'floating'],
  ['सॉवरेन गोल्ड बॉन्ड*', 'sgb'], ['सावरेन गोल्ड बॉन्ड*', 'sgb'], ['गोल्ड बॉन्ड*', 'sgb'], ['गोल्ड बांड*', 'sgb'], ['स्वर्ण बॉन्ड*', 'sgb'], ['एसजीबी', 'sgb'],
  ['ट्रेज़री बिल*', 'tbill'], ['ट्रेजरी बिल*', 'tbill'], ['टी बिल*', 'tbill'], ['टीबिल*', 'tbill'],
  ['फिक्स्ड डिपॉज़िट', 'fd'], ['फिक्स्ड डिपॉजिट', 'fd'], ['सावधि जमा', 'fd'], ['एफडी', 'fd'], ['एफ डी', 'fd'],
  ['राज्य सरकार के बॉन्ड*', 'sdl'], ['राज्य बॉन्ड*', 'sdl'], ['राज्य बांड*', 'sdl'], ['एसडीएल', 'sdl'],
  ['सरकारी बॉन्ड*', 'gsec'], ['सरकारी बांड*', 'gsec'], ['जी सेक', 'gsec'], ['जीसेक', 'gsec'],
  ['कंपनी बॉन्ड*', 'ncd'], ['कंपनी बांड*', 'ncd'], ['कॉरपोरेट बॉन्ड*', 'ncd'], ['एनसीडी', 'ncd'],
  ['रिटेल डायरेक्ट', 'rdg'], ['यील्ड टू मैच्योरिटी', 'ytm'], ['बेसिस पॉइंट', 'bp'], ['क्रेडिट रेटिंग', 'rating'], ['फेस वैल्यू', 'facevalue'],
  ['ब्याज दरें बढ़*', 'interest rate rise'], ['ब्याज दर बढ़*', 'interest rate rise'], ['ब्याज दरें घट*', 'interest rate fall'], ['उपार्जित ब्याज', 'accrued'], ['ब्याज दर', 'interest rate'], ['ब्याज दरें', 'interest rate'], ['रेपो रेट', 'repo'], ['रेपो दर', 'repo'],
  ['कैपिटल गेन', 'capital gain'], ['पूंजीगत लाभ', 'capital gain'], ['टैक्स फ्री', 'tax free'], ['कर मुक्त', 'tax free'],
  ['कितना पैसा', 'how much money'], ['कितने पैसे', 'how much money'], ['कौन सा', 'which'], ['कौनसा', 'which'], ['सबसे अच्छा', 'best'],
  ['शुरू करें', 'get started'], ['शुरुआत', 'get started'], ['पैसा डूब*', 'lose money'], ['पैसे डूब*', 'lose money'],
  ['मैच्योरिटी से पहले', 'before maturity'], ['जल्दी निकल*', 'exit early'], ['कीमत गिर*', 'price fall'], ['दाम गिर*', 'price fall'],
  ['दरें बढ़*', 'rate rise'], ['दर बढ़*', 'rate rise'], ['यील्ड बढ़*', 'yield rise'], ['आज की दर', 'today rate'], ['सोने का भाव', 'gold price'], ['सोने की कीमत', 'gold price'],
  ['बॉन्ड*', 'bond'], ['बांड*', 'bond'], ['बोंड*', 'bond'], ['सोना', 'gold'], ['सोने', 'gold'], ['गोल्ड', 'gold'],
  ['क्या', 'what'], ['कैसे', 'how'], ['कितना', 'how much'], ['कितने', 'how much'], ['कितनी', 'how much'], ['चाहिए', 'need should'],
  ['मतलब', 'mean'], ['समझाओ', 'explain'], ['समझाएँ', 'explain'], ['सुरक्षित', 'safe'], ['जोखिम', 'risk'], ['रिस्क', 'risk'], ['गारंटी', 'guarantee'],
  ['ख़रीदें', 'buy'], ['खरीदें', 'buy'], ['ख़रीदना', 'buy'], ['खरीदना', 'buy'], ['ख़रीद*', 'buy'], ['खरीद*', 'buy'], ['निवेश', 'invest'],
  ['बेचना', 'sell'], ['बेचें', 'sell'], ['बेच*', 'sell'], ['फ़ीस', 'fee'], ['फीस', 'fee'], ['शुल्क', 'fee'], ['कमीशन', 'commission'], ['छिपी', 'hidden'], ['ब्रोकर', 'broker'],
  ['टैक्स', 'tax'], ['कर', 'tax'], ['स्लैब', 'slab'], ['यील्ड', 'yield'], ['रिटर्न', 'return'], ['कूपन', 'coupon'], ['मैच्योरिटी', 'maturity'],
  ['रेपो', 'repo'], ['रेटिंग', 'rating'], ['न्यूनतम', 'minimum'], ['सलाह', 'advice'], ['सुझाव', 'suggest'], ['चाहिये', 'need should'],
  ['स्रोत', 'source'], ['आँकड़े', 'data'], ['आंकड़े', 'data'], ['डेटा', 'data'], ['मुफ़्त', 'free'], ['मुफ्त', 'free'], ['विज्ञापन', 'ads'],
  ['ख़बर*', 'news'], ['खबर*', 'news'], ['ख़बरें', 'news'], ['खबरें', 'news'], ['राज्य', 'state'], ['कंपनी', 'company'], ['कीमत', 'price'], ['दाम', 'price'],
  ['प्रकार*', 'type'], ['तरह के', 'kind'], ['क़िस्म*', 'kind'], ['किस्म*', 'kind'], ['तुलना*', 'compare'], ['फ्लोटिंग रेट*', 'floating rate'], ['फ़्लोटिंग रेट*', 'floating rate'], ['विकल्प*', 'option'],
  ['भाव', 'price'], ['ब्याज', 'interest'], ['आज', 'today'], ['मेरे', 'my'], ['मेरा', 'my'], ['मेरी', 'my'], ['गिर*', 'fall'], ['घट*', 'fall'], ['बढ़*', 'rise'], ['पैन', 'pan'], ['आधार', 'aadhaar'], ['केवाईसी', 'kyc'],
];

const HINDI_RES: [RegExp, string][] = HINDI_WORDS.map(([hi, to]) => {
  const stem = hi.endsWith('*');
  const word = (stem ? hi.slice(0, -1) : hi).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return [new RegExp(` ${word}${stem ? '[^ ]*' : ''}(?= )`, 'gu'), ` ${to}`];
});

/** Lower-case, strip punctuation, (optionally) fix typos, rewrite synonyms (English, Hinglish, Hindi), drop English plural "s". */
export function tokens(text: string, correct = false): string[] {
  let s = ` ${text.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{M}\p{N}₹%]+/gu, ' ')} `;
  if (correct) s = ` ${s.trim().split(' ').map(fix).join(' ')} `;
  for (const [re, to] of SYNONYMS) s = s.replace(re, to);
  for (const [re, to] of HINGLISH) s = s.replace(re, to);
  // Hindi: longest phrases first (the list is ordered that way); match whole words or word stems.
  for (const [re, to] of HINDI_RES) s = s.replace(re, to);
  return s
    .split(' ')
    .filter(Boolean)
    .filter((w) => !/[\u0900-\u097F]/.test(w)) // drop Hindi words with no English counterpart (है, के, में…)
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
}

export interface Match {
  best: Faq | null;
  related: Faq[];
  /** How strongly the best answer matched: under 1 means only a one-word hint did. */
  score: number;
  /** Meaningful words in the question that no answer covers ("ladder" in "what is a bond ladder"). */
  unknown: string[];
}

/** Every word used in a key, so a misspelt word in a question can be corrected to the nearest one. */
let VOCAB: Set<string> | null = null;
const SYNONYM_WORDS =
  'treasury bill sovereign gold bond fixed deposit state development loan government securities security company corporate ' +
  'yield maturity retail direct basis point points credit rating face value interest rate taxes taxation risky documents';
const vocab = () =>
  (VOCAB ??= new Set(
    [...FAQS.flatMap((f) => [...f.keys, ...(f.weak ?? [])]), SYNONYM_WORDS].flatMap((k) => k.toLowerCase().split(/[^a-z0-9]+/)).filter(Boolean),
  ));

function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

// Everyday words that are one letter away from a keyword ("tell"/"sell", "real"/"rate") and must never be "corrected".
const COMMON = new Set(
  ('tell told about with have this that they them then than does from much many also when will more most some what which ' +
    'there their where were your youre into just like know want need make should could would very good well here only ' +
    'time year years long give take mean real read help next much over same sure than then lose lost loss ' +
    'cost rich hold held keep kept invested invest money better worse right left part fall rise high lower').split(' '),
);

/** Correct a misspelt English word ("tresury", "maturty") to a known keyword: 1 edit for short words, 2 for long. */
export function fix(word: string): string {
  const v = vocab();
  if (v.has(word) || COMMON.has(word) || word.length < 4 || !/^[a-z]+$/.test(word)) return word;
  if (HINGLISH.some(([re]) => new RegExp(re.source).test(word))) return word; // romanised Hindi is handled separately
  const allowed = word.length >= 7 ? 2 : 1;
  let best = word;
  let bestD = allowed + 1;
  for (const w of v) {
    if (w.length < 4) continue;
    const d = distance(word, w);
    if (d < bestD) [best, bestD] = [w, d];
  }
  return best;
}

// Small words that carry no topic, in English and Hindi, so they never count as "not covered".
const STOP = new Set(
  ('please thanks thank hello explain tell does doing done kind sort thing things about something anything give ' +
    'है हैं क्या के की का को में से और या तो भी यह वह ये वो कैसे कौन कब कहाँ कहां कितना कितने कितनी करें करना करते होता होते ' +
    'होती हूँ हूं मैं मुझे मेरा मेरे मेरी आप आपका आपकी इस उस एक कोई कुछ लिए साथ पर बारे जब तक नहीं हो रहा रही रहे गया गई गए ' +
    'था थे थी चाहिए सकता सकती सकते मिलता मिलती मिलेगा अगर बताओ बताइए बताएँ समझाइए जानकारी अच्छा ठीक').split(' '),
);
let KEY_TOKENS: Set<string> | null = null;
const keyTokens = () => (KEY_TOKENS ??= new Set(FAQS.flatMap((f) => [...f.keys, ...(f.weak ?? [])].flatMap((k) => tokens(k)))));

/** Words in the question that matter but that no FAQ key uses: a sign the FAQ would miss the point. */
export function unknownWords(question: string): string[] {
  const known = keyTokens();
  const latin = tokens(question, true).filter((w) => /^[a-z0-9]+$/.test(w) && w.length >= 4 && !known.has(w) && !COMMON.has(w) && !STOP.has(w));
  // Hindi words left untranslated by HINDI_WORDS (dropped by tokens()) that aren't small words
  let s = ` ${question.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')} `;
  for (const [re, to] of HINDI_RES) s = s.replace(re, ` ${to.replace(/ /g, '_')}`);
  const hindi = s.split(' ').filter((w) => /[\u0900-\u097F]/.test(w) && w.length >= 3 && !STOP.has(w));
  return [...latin, ...hindi];
}

/** Score every FAQ against the question; a multi-word key outweighs a one-word one. */
export function match(question: string, faqs: Faq[] = FAQS): Match {
  const words = new Set(tokens(question, true));
  const has = (key: string) => tokens(key).every((w) => words.has(w));
  const scored = faqs
    .map((f, order) => {
      let score = 0;
      for (const k of f.keys) if (has(k)) score += tokens(k).length;
      for (const k of f.weak ?? []) if (has(k)) score += 0.5;
      return { f, score, order };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order);
  const unknown = unknownWords(question);
  if (!scored.length) return { best: null, related: [], score: 0, unknown };
  return { best: scored[0].f, related: scored.slice(1, 3).map((x) => x.f), score: scored[0].score, unknown };
}

export const byId = (id: string, faqs: Faq[] = FAQS) => faqs.find((f) => f.id === id);

/** A FAQ's question, answer and links in the given language. */
export function localize(f: Faq, lang: Lang, facts: Facts) {
  if (lang === 'hi' && HI[f.id]) return { q: HI[f.id].q, answer: HI[f.id].answer(facts), links: (f.links ?? []).map(hiLink) };
  return { q: f.q, answer: f.answer(facts), links: f.links ?? [] };
}
