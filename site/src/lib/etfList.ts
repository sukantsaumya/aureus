/**
 * A directory of ETFs listed in India: names, what each follows, and a link to the fund house's own page. No prices, fees,
 * sizes or rankings: the terms of NSE, AMFI and most fund houses don't let a site republish them. Compiled by hand from
 * the fund houses' own sites, and each fund's name and index confirmed on its own page, on CHECKED. When a fund launches,
 * closes or changes its name, edit it here and move the date only after checking every link again.
 *
 * To add figures or a pass/fail test later, give Etf an optional field per figure ({ value, source, on }) and show it in the
 * row's second line in EtfList.tsx; the filters and groups stay as they are.
 */
import type { Lang } from './i18n';

export const CHECKED = '2026-12-29';

type L = Record<Lang, string>;
export type Kind = 'gold' | 'silver' | 'bonds' | 'cash' | 'shares';
export type GroupId = 'gold' | 'silver' | 'bonds' | 'cash' | 'nifty50' | 'sensex' | 'next' | 'wide' | 'mid' | 'small';

export const KINDS: { id: Kind; label: L }[] = [
  { id: 'gold', label: { en: 'Gold', hi: 'सोना' } },
  { id: 'silver', label: { en: 'Silver', hi: 'चाँदी' } },
  { id: 'bonds', label: { en: 'Government bonds', hi: 'सरकारी बॉन्ड' } },
  { id: 'cash', label: { en: 'Overnight lending', hi: 'एक दिन का उधार' } },
  { id: 'shares', label: { en: 'Shares', hi: 'शेयर' } },
];

/** What a set of funds follows, in the order shown. Descriptions stay general: an index can change its rules. */
export const GROUPS: { id: GroupId; kind: Kind; title: L; about: L }[] = [
  { id: 'gold', kind: 'gold', title: { en: 'Gold', hi: 'सोना' }, about: { en: 'Follow the price of gold in India.', hi: 'भारत में सोने के भाव के साथ चलते हैं।' } },
  { id: 'silver', kind: 'silver', title: { en: 'Silver', hi: 'चाँदी' }, about: { en: 'Follow the price of silver in India. It usually swings more than gold.', hi: 'भारत में चाँदी के भाव के साथ चलते हैं। इसमें उतार-चढ़ाव अक्सर सोने से ज़्यादा होता है।' } },
  { id: 'bonds', kind: 'bonds', title: { en: 'Government bonds', hi: 'सरकारी बॉन्ड' }, about: { en: "Hold central government bonds. The years in a fund's name are roughly how long its bonds have left. The longer that is, the more the price moves when rates change.", hi: 'केंद्र सरकार के बॉन्ड रखते हैं। नाम में लिखे साल मोटे तौर पर बताते हैं कि बॉन्ड कितने साल के बचे हैं। साल जितने ज़्यादा, दरें बदलने पर भाव उतना ज़्यादा हिलता है।' } },
  { id: 'cash', kind: 'cash', title: { en: 'Overnight lending', hi: 'एक दिन का उधार' }, about: { en: 'Lend money for about a day at a time. Often called liquid ETFs. “Growth” keeps the earnings in the unit price; “IDCW” pays them out.', hi: 'पैसा लगभग एक-एक दिन के लिए उधार देते हैं। इन्हें अक्सर लिक्विड ईटीएफ़ कहते हैं। “Growth” में कमाई यूनिट के भाव में जुड़ती है, “IDCW” में बाँट दी जाती है।' } },
  { id: 'nifty50', kind: 'shares', title: { en: 'Nifty 50', hi: 'निफ़्टी 50' }, about: { en: '50 of the largest companies listed on NSE.', hi: 'NSE पर लिस्टेड सबसे बड़ी कंपनियों में से 50।' } },
  { id: 'sensex', kind: 'shares', title: { en: 'Sensex', hi: 'सेंसेक्स' }, about: { en: '30 large companies listed on BSE.', hi: 'BSE पर लिस्टेड 30 बड़ी कंपनियाँ।' } },
  { id: 'next', kind: 'shares', title: { en: 'Just below the biggest', hi: 'सबसे बड़ी कंपनियों के ठीक बाद' }, about: { en: 'Companies that come after the Nifty 50 or Sensex group.', hi: 'निफ़्टी 50 या सेंसेक्स वाली कंपनियों के बाद आने वाली कंपनियाँ।' } },
  { id: 'wide', kind: 'shares', title: { en: 'A wider mix', hi: 'ज़्यादा कंपनियों का मेल' }, about: { en: 'Around 100 companies or more in one fund.', hi: 'एक ही फ़ंड में लगभग 100 या उससे ज़्यादा कंपनियाँ।' } },
  { id: 'mid', kind: 'shares', title: { en: 'Mid-sized companies', hi: 'मझोली कंपनियाँ' }, about: { en: 'Prices usually swing more than those of large companies.', hi: 'इनके भाव में उतार-चढ़ाव अक्सर बड़ी कंपनियों से ज़्यादा होता है।' } },
  { id: 'small', kind: 'shares', title: { en: 'Smaller companies', hi: 'छोटी कंपनियाँ' }, about: { en: 'Prices can swing sharply, and the shares can be harder to sell in a fall.', hi: 'भाव तेज़ी से ऊपर-नीचे हो सकते हैं, और गिरावट में शेयर बेचना मुश्किल हो सकता है।' } },
];

export const HOUSES = {
  sbi: 'SBI Mutual Fund',
  uti: 'UTI Mutual Fund',
  dsp: 'DSP Mutual Fund',
  absl: 'Aditya Birla Sun Life Mutual Fund',
  bandhan: 'Bandhan Mutual Fund',
  motilal: 'Motilal Oswal Mutual Fund',
  groww: 'Groww Mutual Fund',
  zerodha: 'Zerodha Mutual Fund',
  lic: 'LIC Mutual Fund',
  angel: 'Angel One Mutual Fund',
} as const;
export type House = keyof typeof HOUSES;

/** Fund houses with ETFs that are not listed: their sites turn automated checks away, or want permission before a link. */
export const LEFT_OUT = ['Axis', 'Baroda BNP Paribas', 'Edelweiss', 'HDFC', 'ICICI Prudential', 'Invesco', 'Kotak', 'Mirae Asset', 'Nippon India', 'Quantum', 'Tata'];

export interface Etf { group: GroupId; house: House; name: string; /** Its index, as the fund's page names it. Gold and silver funds follow the metal's price in India. */ follows?: string; url: string }

/** In group order, then A to Z. */
export const ETFS: Etf[] = [
  { group: 'gold', house: 'absl', name: 'Aditya Birla Sun Life Gold ETF', url: 'https://mutualfund.adityabirlacapital.com/products/wealth-creation-solutions/aditya-birla-sun-life-gold-etf' },
  { group: 'gold', house: 'angel', name: 'Angel One Gold ETF', url: 'https://www.angelonemf.com/product-details/angel-one-gold-etf' },
  { group: 'gold', house: 'bandhan', name: 'Bandhan Gold ETF', url: 'https://bandhanmutual.com/mutual-funds/index-funds-and-etfs/bandhan-gold-etf/regular' },
  { group: 'gold', house: 'dsp', name: 'DSP Gold ETF', url: 'https://www.dspim.com/invest/mutual-fund-schemes/exchange-traded-funds/gold-etf/dsgle-direct-growth' },
  { group: 'gold', house: 'groww', name: 'Groww Gold ETF', url: 'https://growwmf.in/mutual-funds/groww-gold-etf' },
  { group: 'gold', house: 'lic', name: 'LIC MF Gold Exchange Traded Fund', url: 'https://www.licmf.com/snapshot/lic-mf-gold-exchange-traded-fund/LIC193' },
  { group: 'gold', house: 'motilal', name: 'Motilal Oswal Gold ETF', url: 'https://www.motilaloswalmf.com/mutual-funds/motilal-oswal-gold-etf' },
  { group: 'gold', house: 'sbi', name: 'SBI Gold ETF', url: 'https://www.sbimf.com/sbimf-scheme-details/sbi-gold-etf-131' },
  { group: 'gold', house: 'uti', name: 'UTI Gold Exchange Traded Fund', url: 'https://www.utimf.com/mutual-funds/uti-gold-exchange-traded-fund' },
  { group: 'gold', house: 'zerodha', name: 'Zerodha CASE Gold ETF', url: 'https://www.zerodhacasefunds.com/etfs/zerodha-gold-etf-ZGOLD' },
  { group: 'silver', house: 'absl', name: 'Aditya Birla Sun Life Silver ETF', url: 'https://mutualfund.adityabirlacapital.com/products/wealth-creation-solutions/aditya-birla-sun-life-silver-etf' },
  { group: 'silver', house: 'angel', name: 'Angel One Silver ETF', url: 'https://www.angelonemf.com/product-details/angel-one-silver-etf' },
  { group: 'silver', house: 'bandhan', name: 'Bandhan Silver ETF', url: 'https://bandhanmutual.com/mutual-funds/index-funds-and-etfs/bandhan-silver-etf/regular' },
  { group: 'silver', house: 'dsp', name: 'DSP Silver ETF', url: 'https://www.dspim.com/invest/mutual-fund-schemes/exchange-traded-funds/silver-etf/dslvr-direct-growth' },
  { group: 'silver', house: 'groww', name: 'Groww Silver ETF', url: 'https://growwmf.in/mutual-funds/groww-silver-etf' },
  { group: 'silver', house: 'motilal', name: 'Motilal Oswal Silver ETF', url: 'https://www.motilaloswalmf.com/mutual-funds/motilal-oswal-silver-etf' },
  { group: 'silver', house: 'sbi', name: 'SBI Silver ETF', url: 'https://www.sbimf.com/sbimf-scheme-details/sbi-silver-etf-652' },
  { group: 'silver', house: 'zerodha', name: 'Zerodha CASE Silver ETF', url: 'https://www.zerodhacasefunds.com/etfs/zerodha-silver-etf-ZSLVR' },
  { group: 'bonds', house: 'dsp', name: 'DSP Nifty 10 Yr Benchmark G-Sec ETF', follows: 'Nifty 10 yr Benchmark G-Sec', url: 'https://www.dspim.com/invest/mutual-fund-schemes/exchange-traded-funds/nifty-10-yr-benchmark-g-sec-etf/dntbg-direct-growth' },
  { group: 'bonds', house: 'lic', name: 'LIC MF Nifty 8-13 yr G-Sec ETF', follows: 'Nifty 8-13 yr G-Sec', url: 'https://www.licmf.com/snapshot/lic-mf-nifty-8-13-yr-g-sec-etf/LIC168' },
  { group: 'bonds', house: 'motilal', name: 'Motilal Oswal Nifty 10 yr Benchmark G-Sec ETF', follows: 'Nifty 10 yr Benchmark G-Sec', url: 'https://www.motilaloswalmf.com/mutual-funds/motilal-oswal-nifty-10-yr-benchmark-g-sec-etf' },
  { group: 'bonds', house: 'motilal', name: 'Motilal Oswal Nifty 5 Yr Benchmark G Sec ETF', follows: 'Nifty 5 yr Benchmark G-Sec', url: 'https://www.motilaloswalmf.com/mutual-funds/motilal-oswal-nifty-5-yr-benchmark-g-sec-etf' },
  { group: 'bonds', house: 'sbi', name: 'SBI Nifty 10 yr Benchmark G-Sec ETF', follows: 'Nifty 10 yr Benchmark G-Sec', url: 'https://www.sbimf.com/sbimf-scheme-details/sbi-nifty-10-yr-benchmark-g-sec-etf-455' },
  { group: 'bonds', house: 'uti', name: 'UTI Nifty 10 yr Benchmark G-Sec ETF', follows: 'Nifty 10 yr Benchmark G-Sec', url: 'https://www.utimf.com/mutual-funds/uti-nifty-10-yr-benchmark-g-sec-etf' },
  { group: 'bonds', house: 'zerodha', name: 'Zerodha CASE Nifty 8-13 Yr G-Sec ETF', follows: 'Nifty 8-13 yr G-Sec', url: 'https://www.zerodhacasefunds.com/etfs/zerodha-nifty-8-13yr-gsec-etf-ZLTGC' },
  { group: 'cash', house: 'angel', name: 'Angel One Nifty 1D Rate Liquid ETF - Growth', follows: 'Nifty 1D Rate', url: 'https://www.angelonemf.com/product-details/angel-one-nifty-1d-rate-liquid-etf-growth' },
  { group: 'cash', house: 'dsp', name: 'DSP BSE Liquid Rate ETF', follows: 'BSE Liquid Rate', url: 'https://www.dspim.com/invest/mutual-fund-schemes/exchange-traded-funds/bse-liquid-rate-etf/dsplr-direct-growth' },
  { group: 'cash', house: 'groww', name: 'Groww Nifty 1D Rate Liquid ETF', follows: 'Nifty 1D Rate', url: 'https://growwmf.in/mutual-funds/groww-nifty-d-rate-liquid-etf' },
  { group: 'cash', house: 'sbi', name: 'SBI Nifty 1D Rate Liquid ETF - Growth', follows: 'Nifty 1D Rate', url: 'https://www.sbimf.com/sbimf-scheme-details/sbi-nifty-1d-rate-liquid-etf---growth-677' },
  { group: 'cash', house: 'sbi', name: 'SBI Nifty 1D Rate Liquid ETF - IDCW', follows: 'Nifty 1D Rate', url: 'https://www.sbimf.com/sbimf-scheme-details/sbi-nifty-1d-rate-etf-643' },
  { group: 'cash', house: 'uti', name: 'UTI Nifty 1D Rate Liquid ETF - Growth', follows: 'Nifty 1D Rate', url: 'https://www.utimf.com/mutual-funds/uti-nifty-1d-rate-liquid-etf' },
  { group: 'cash', house: 'zerodha', name: 'Zerodha CASE Nifty 1D Rate Liquid ETF', follows: 'Nifty 1D Rate', url: 'https://www.zerodhacasefunds.com/etfs/zerodha-nifty-1d-rate-liquid-etf-ZLIQD' },
  { group: 'nifty50', house: 'absl', name: 'Aditya Birla Sun Life Nifty 50 ETF', follows: 'Nifty 50', url: 'https://mutualfund.adityabirlacapital.com/products/wealth-creation-solutions/aditya-birla-sun-life-nifty-50-etf' },
  { group: 'nifty50', house: 'angel', name: 'Angel One Nifty 50 ETF', follows: 'Nifty 50', url: 'https://www.angelonemf.com/product-details/angel-one-nifty-50-etf' },
  { group: 'nifty50', house: 'bandhan', name: 'Bandhan Nifty 50 ETF', follows: 'Nifty 50', url: 'https://bandhanmutual.com/mutual-funds/index-funds-and-etfs/bandhan-nifty-50-etf/regular' },
  { group: 'nifty50', house: 'dsp', name: 'DSP Nifty 50 ETF', follows: 'Nifty 50', url: 'https://www.dspim.com/invest/mutual-fund-schemes/exchange-traded-funds/nifty-50/dnyet-direct-growth' },
  { group: 'nifty50', house: 'groww', name: 'Groww Nifty 50 ETF', follows: 'Nifty 50', url: 'https://growwmf.in/mutual-funds/groww-nifty-50-etf' },
  { group: 'nifty50', house: 'lic', name: 'LIC MF Nifty 50 ETF', follows: 'Nifty 50', url: 'https://www.licmf.com/snapshot/lic-mf-nifty-50-etf-/LIC175' },
  { group: 'nifty50', house: 'motilal', name: 'Motilal Oswal Nifty 50 ETF', follows: 'Nifty 50', url: 'https://www.motilaloswalmf.com/mutual-funds/motilal-oswal-nifty-50-etf' },
  { group: 'nifty50', house: 'sbi', name: 'SBI Nifty 50 ETF', follows: 'Nifty 50', url: 'https://www.sbimf.com/sbimf-scheme-details/sbi-nifty-50-etf-433' },
  { group: 'nifty50', house: 'uti', name: 'UTI Nifty 50 ETF', follows: 'Nifty 50', url: 'https://www.utimf.com/mutual-funds/uti-nifty-50-etf' },
  { group: 'nifty50', house: 'zerodha', name: 'Zerodha CASE Nifty 50 ETF', follows: 'Nifty 50', url: 'https://www.zerodhacasefunds.com/etfs/zerodha-nifty-50-etf-ZEN50' },
  { group: 'sensex', house: 'absl', name: 'Aditya Birla Sun Life BSE Sensex ETF', follows: 'BSE Sensex', url: 'https://mutualfund.adityabirlacapital.com/products/wealth-creation-solutions/aditya-birla-sun-life-bse-sensex-etf' },
  { group: 'sensex', house: 'bandhan', name: 'Bandhan BSE Sensex ETF', follows: 'BSE Sensex', url: 'https://bandhanmutual.com/mutual-funds/index-funds-and-etfs/bandhan-bse-sensex-etf' },
  { group: 'sensex', house: 'dsp', name: 'DSP BSE Sensex ETF', follows: 'BSE Sensex', url: 'https://www.dspim.com/invest/mutual-fund-schemes/exchange-traded-funds/bse-sensex-etf/dspbs-direct-growth' },
  { group: 'sensex', house: 'lic', name: 'LIC MF BSE Sensex ETF', follows: 'BSE Sensex', url: 'https://www.licmf.com/snapshot/lic-mf-bse-sensex-etf/LIC176' },
  { group: 'sensex', house: 'sbi', name: 'SBI BSE Sensex ETF', follows: 'BSE Sensex', url: 'https://www.sbimf.com/sbimf-scheme-details/sbi-bse-sensex-etf-294' },
  { group: 'sensex', house: 'uti', name: 'UTI BSE Sensex ETF', follows: 'BSE Sensex', url: 'https://www.utimf.com/mutual-funds/uti-bse-sensex-etf' },
  { group: 'next', house: 'absl', name: 'Aditya Birla Sun Life Nifty Next 50 ETF', follows: 'Nifty Next 50', url: 'https://mutualfund.adityabirlacapital.com/products/wealth-creation-solutions/aditya-birla-sun-life-nifty-next-50-etf' },
  { group: 'next', house: 'dsp', name: 'DSP BSE Sensex Next 30 ETF', follows: 'BSE Sensex Next 30', url: 'https://www.dspim.com/invest/mutual-fund-schemes/exchange-traded-funds/BSE-Sensex-Next-30-ETF/dssne-direct-growth' },
  { group: 'next', house: 'dsp', name: 'DSP Nifty Next 50 ETF', follows: 'Nifty Next 50', url: 'https://www.dspim.com/invest/mutual-fund-schemes/exchange-traded-funds/nifty-next-50-etf/dnnfe-direct-growth' },
  { group: 'next', house: 'groww', name: 'Groww Nifty Next 50 ETF', follows: 'Nifty Next 50', url: 'https://growwmf.in/mutual-funds/groww-nifty-next-50-etf' },
  { group: 'next', house: 'motilal', name: 'Motilal Oswal Nifty Next 50 ETF', follows: 'Nifty Next 50', url: 'https://www.motilaloswalmf.com/mutual-funds/motilal-oswal-nifty-next-50-etf' },
  { group: 'next', house: 'sbi', name: 'SBI BSE Sensex Next 50 ETF', follows: 'BSE Sensex Next 50', url: 'https://www.sbimf.com/sbimf-scheme-details/sbi-bse-sensex-next-50-etf-499' },
  { group: 'next', house: 'sbi', name: 'SBI Nifty Next 50 ETF', follows: 'Nifty Next 50', url: 'https://www.sbimf.com/sbimf-scheme-details/sbi-nifty-next-50-etf-416' },
  { group: 'next', house: 'uti', name: 'UTI BSE Sensex Next 50 ETF', follows: 'BSE Sensex Next 50', url: 'https://www.utimf.com/mutual-funds/uti-sp-bse-sensex-next-50-exchange-traded-fund' },
  { group: 'next', house: 'zerodha', name: 'Zerodha CASE Nifty Next 100 ETF', follows: 'Nifty Next 100', url: 'https://www.zerodhacasefunds.com/etfs/zerodha-nifty-next-100-etf-ZENXC' },
  { group: 'wide', house: 'angel', name: 'Angel One Nifty Total Market ETF', follows: 'Nifty Total Market', url: 'https://www.angelonemf.com/product-details/angel-one-nifty-total-market-etf' },
  { group: 'wide', house: 'dsp', name: 'DSP MSCI India ETF', follows: 'MSCI India', url: 'https://www.dspim.com/invest/mutual-fund-schemes/exchange-traded-funds/DSPMSCIIndiaETF/dmsci-direct-growth' },
  { group: 'wide', house: 'groww', name: 'Groww Nifty 200 ETF', follows: 'Nifty 200', url: 'https://growwmf.in/mutual-funds/groww-nifty-200-etf' },
  { group: 'wide', house: 'lic', name: 'LIC MF Nifty 100 ETF', follows: 'Nifty 100', url: 'https://www.licmf.com/snapshot/lic-mf-nifty-100-etf/LIC177' },
  { group: 'wide', house: 'motilal', name: 'Motilal Oswal Nifty 100 ETF', follows: 'Nifty 100', url: 'https://www.motilaloswalmf.com/mutual-funds/motilal-oswal-nifty-100-etf' },
  { group: 'wide', house: 'motilal', name: 'Motilal Oswal Nifty 500 ETF', follows: 'Nifty 500', url: 'https://www.motilaloswalmf.com/mutual-funds/motilal-oswal-nifty-500-etf' },
  { group: 'wide', house: 'sbi', name: 'SBI BSE 100 ETF', follows: 'BSE 100', url: 'https://www.sbimf.com/sbimf-scheme-details/sbi-bse-100-etf-418' },
  { group: 'wide', house: 'zerodha', name: 'Zerodha CASE Nifty 100 ETF', follows: 'Nifty 100', url: 'https://www.zerodhacasefunds.com/etfs/zerodha-nifty-100-etf-ZE100' },
  { group: 'mid', house: 'dsp', name: 'DSP Nifty Midcap 150 ETF', follows: 'Nifty Midcap 150', url: 'https://www.dspim.com/invest/mutual-fund-schemes/exchange-traded-funds/DSP-Nifty-Midcap-150-ETF/dnmcp-direct-growth' },
  { group: 'mid', house: 'groww', name: 'Groww Nifty Midcap 150 ETF', follows: 'Nifty Midcap 150', url: 'https://growwmf.in/mutual-funds/groww-nifty-midcap-150-etf' },
  { group: 'mid', house: 'lic', name: 'LIC MF Nifty Midcap 100 ETF', follows: 'Nifty Midcap 100', url: 'https://www.licmf.com/snapshot/lic-mf-nifty-midcap-100-etf/LIC195' },
  { group: 'mid', house: 'motilal', name: 'Motilal Oswal Nifty Midcap 100 ETF', follows: 'Nifty Midcap 100', url: 'https://www.motilaloswalmf.com/mutual-funds/motilal-oswal-nifty-midcap-100-etf' },
  { group: 'mid', house: 'sbi', name: 'SBI Nifty Midcap 150 ETF', follows: 'Nifty Midcap 150', url: 'https://www.sbimf.com/sbimf-scheme-details/sbi-nifty-midcap-150-etf-682' },
  { group: 'mid', house: 'zerodha', name: 'Zerodha CASE Nifty Midcap 150 ETF', follows: 'Nifty Midcap 150', url: 'https://www.zerodhacasefunds.com/etfs/zerodha-nifty-midcap-150-etf-ZE150' },
  { group: 'small', house: 'dsp', name: 'DSP Nifty Smallcap 250 ETF', follows: 'Nifty Smallcap 250', url: 'https://www.dspim.com/invest/mutual-fund-schemes/exchange-traded-funds/DSPNiftySmallcap250%20ETF/dnscp-direct-growth' },
  { group: 'small', house: 'motilal', name: 'Motilal Oswal Nifty Smallcap 250 ETF', follows: 'Nifty Smallcap 250', url: 'https://www.motilaloswalmf.com/mutual-funds/motilal-oswal-nifty-smallcap-250-etf' },
  { group: 'small', house: 'zerodha', name: 'Zerodha CASE Nifty Smallcap 100 ETF', follows: 'Nifty Smallcap 100', url: 'https://www.zerodhacasefunds.com/etfs/zerodha-smallcap-etf-ZESML' },
];

/** What a fund follows, in words. */
export const followsText = (e: Etf, lang: Lang) =>
  e.follows ? (lang === 'hi' ? `${e.follows} इंडेक्स` : `${e.follows} index`) : e.group === 'gold' ? (lang === 'hi' ? 'सोने का भाव' : 'Price of gold') : lang === 'hi' ? 'चाँदी का भाव' : 'Price of silver';

const kindOf = new Map(GROUPS.map((g) => [g.id, g.kind]));
export const countOf = (kind: Kind) => ETFS.filter((e) => kindOf.get(e.group) === kind).length;

/** Lower case, with everything but letters, digits and Hindi vowel signs removed, so "G-Sec", "gsec" and "G Sec" match. */
const fold = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
const PLAIN: Record<Kind, string> = {
  gold: 'gold सोना गोल्ड', silver: 'silver चाँदी चांदी सिल्वर', bonds: 'government bond gilt gsec सरकारी बॉन्ड', cash: 'overnight liquid cash लिक्विड ओवरनाइट', shares: 'share stock index equity शेयर इंडेक्स',
};
const text = new Map(ETFS.map((e) => {
  const g = GROUPS.find((x) => x.id === e.group)!;
  return [e, fold([e.name, e.follows ?? '', HOUSES[e.house], g.title.en, g.title.hi, PLAIN[g.kind]].join(' '))];
}));

/** Is the word in the text? A number must be the whole number: "50" is not in "Nifty 500" or "Midcap 150". */
const has = (all: string, word: string) => new RegExp(`${/^\d/.test(word) ? '(?<!\\d)' : ''}${word}${/\d$/.test(word) ? '(?!\\d)' : ''}`, 'u').test(all);

/** The funds that match every word typed, in their groups. Empty groups are left out. */
export function find(query: string, kind: Kind | 'all', house: House | 'all') {
  const words = query.split(/\s+/).map(fold).filter(Boolean);
  const hits = ETFS.filter((e) => (kind === 'all' || kindOf.get(e.group) === kind) && (house === 'all' || e.house === house) && words.every((w) => has(text.get(e)!, w)));
  return GROUPS.map((g) => ({ ...g, etfs: hits.filter((e) => e.group === g.id) })).filter((g) => g.etfs.length);
}

/** How far the price is above (+) or below (-) the fund's value, in %. Null unless both are real amounts. */
export const premium = (price: number, value: number): number | null =>
  Number.isFinite(price) && Number.isFinite(value) && price > 0 && value > 0 ? (price / value - 1) * 100 : null;
