/**
 * ETFs: what is left of a sum after the fund's yearly fee, trading costs and tax, and the tax rules behind it.
 * For units bought now and sold on or after 1 April 2026, by an individual living in India.
 *
 * Tax rules, checked 29 December 2026 (Income-tax Act, 2025, as amended by the Finance Act, 2026):
 * - Holding period: more than 12 months for a security listed in India, otherwise more than 24. Section 2(101).
 *   https://wm.incometaxindia.gov.in/w/section-2-1
 * - Long-term gains: 12.5%, no indexation. Section 197. https://wm.incometaxindia.gov.in/w/section-197-78
 * - The ₹1.25 lakh tax-free limit is only for shares and share-based funds. Section 198.
 *   https://wm.incometaxindia.gov.in/w/section-198-78
 * - A fund with more than 65% in debt and money market instruments, bought from 1 April 2023: always short-term,
 *   so taxed at the slab rate. Section 76. https://wm.incometaxindia.gov.in/w/section-76-106
 *   Gold is not a debt or money market instrument, so gold ETFs and gold funds are outside it.
 * - Fund houses' 2026-27 tax guides read these rules the same way and name gold ETFs: SBI, Tata and HSBC (links in GUIDES).
 * - Cess of 4% on the tax. Surcharge, the rebate for incomes up to ₹12 lakh and any unused tax-free income are left out.
 */
export const CESS = 0.04;
export const LONG_RATE = 12.5; // %, section 197

/** Months a holding must exceed to be long-term; null means never. */
export const LONG_AFTER = {
  goldEtf: 12, // listed
  goldFund: 24, // a gold fund of funds; its units are not listed
  physical: 24, // coins, bars, jewellery
  sgbExchange: 12, // listed; the full rules are in lib/sgb.ts
  bondEtf: null, // section 76
} as const;
export type Holding = keyof typeof LONG_AFTER;

export const GUIDES = {
  sbi: 'https://www.sbimf.com/docs/default-source/pdf/sbi-mf-tax-reckoner-fy-2026-27.pdf?Status=Master&sfvrsn=99ff7222_4',
  tata: 'https://www.tatamutualfund.com/system/files/2026-02/Tax%20Reckoner%202026-27_0.pdf',
  hsbc: 'https://www.assetmanagement.hsbc.co.in/assets/documents/mutual-funds/en/da5d1d18-343c-41d2-aaf9-e6967d009ee8/tax-reckoner-fy-2026-2027.pdf',
};

/** GST on gold coins and jewellery, % of the full price, making charges included. GST Council's jewellery FAQ. */
export const GOLD_GST = 3;
export const GOLD_GST_SOURCE = 'https://gstcouncil.gov.in/sites/default/files/2024-02/sectoral-fq-gems-jewellery.pdf';

/** Most a fund may charge an ETF investor as its base fee, % a year, before GST and trading costs. SEBI (Mutual Funds) Regulations, 2026, reg. 66(7)(b). */
export const BASE_FEE_CAP = 0.9;

/* Starting values the visitor can change. Assumptions, not quotes. */
export const FEE = 0.5; // % a year; the gold ETF fees we saw on fund houses' pages ran from 0.45% to 0.59% (Sep to Dec 2026)
export const TRADE_COST = 0.25; // % each time: brokerage, charges (0.015% stamp duty when buying, per NSE) and the price gap

export interface GainTax {
  /** % of the gain, cess included. */
  rate: number;
  longTerm: boolean;
}

/** `slab` in %. Exactly 12 or 24 months is still short-term: the law says "not more than". */
export function gainTax(what: Holding, months: number, slab: number): GainTax {
  const after = LONG_AFTER[what];
  const longTerm = after !== null && months > after;
  return { rate: (longTerm ? LONG_RATE : slab) * (1 + CESS), longTerm };
}

export interface Inputs {
  amount: number;
  months: number;
  /** Price change of the gold or bonds the fund holds, % a year. */
  growth: number;
  /** The fund's yearly fee, %. */
  fee: number;
  /** Cost of each trade, %: once when buying, once when selling. */
  cost: number;
  slab: number;
  what: 'goldEtf' | 'bondEtf';
}

export interface Outcome {
  /** amount + priceChange - fee - costs - tax = end */
  end: number;
  priceChange: number;
  /** How much less you have because of the fee. */
  fee: number;
  costs: number;
  tax: number;
  gain: number; // before tax, after costs: what is taxed
  rule: GainTax;
}

export function etf({ amount, months, growth, fee, cost, slab, what }: Inputs): Outcome {
  const years = months / 12;
  const priced = amount * (1 + growth / 100) ** years;
  const afterFee = priced * (1 - fee / 100) ** years;
  const sold = (afterFee / (1 + cost / 100)) * (1 - cost / 100);
  const gain = sold - amount;
  const rule = gainTax(what, months, slab);
  const tax = (Math.max(gain, 0) * rule.rate) / 100;
  return { end: sold - tax, priceChange: priced - amount, fee: priced - afterFee, costs: afterFee - sold, tax, gain, rule };
}
