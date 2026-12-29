import { useRef, useState } from 'react';
import { HORIZONS, park, SAVINGS_RATE, type Outcome, type PlaceId } from '../lib/park';
import type { Lang } from '../lib/i18n';
import { BigNumber, Certificate, Explain, Field, MoneyInput, Notice, Segmented } from './ui';
import { Fit, Steady } from './Steady';

/** Today's government yields from the page (CCIL), plus the default FD rate. */
export interface ParkLive {
  bill91: number;
  bill182: number;
  bill364: number;
  /** Central government curve points: years to maturity and yield. */
  points: { years: number; ytm: number }[];
  fd: number;
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const rs = (x: number) => `₹${inr.format(Math.round(x))}`;
const PRESETS = [50000, 200000, 1000000];
const SLABS = [0, 5, 10, 15, 20, 25, 30];

type Access = 'any' | 'penalty' | 'days' | 'fee' | 'market';
type Backing = 'insured' | 'govt' | 'none';

const PLACES: Record<PlaceId, { name: Record<Lang, string>; access: Access; backing: Backing; safe: Record<Lang, string>; what?: Record<Lang, string> }> = {
  savings: {
    name: { en: 'Savings account', hi: 'बचत खाता' },
    access: 'any',
    backing: 'insured',
    safe: { en: 'Per person, per bank. Anything above that is not insured', hi: 'हर बैंक में, प्रति व्यक्ति। उससे ऊपर की रक़म का बीमा नहीं' },
  },
  fd: {
    name: { en: 'Fixed deposit', hi: 'फ़िक्स्ड डिपॉज़िट (एफडी)' },
    access: 'penalty',
    backing: 'insured',
    safe: { en: 'Per person, per bank. Anything above that is not insured', hi: 'हर बैंक में, प्रति व्यक्ति। उससे ऊपर की रक़म का बीमा नहीं' },
  },
  tbill: {
    name: { en: 'Treasury bills', hi: 'ट्रेज़री बिल' },
    access: 'market',
    backing: 'govt',
    safe: { en: 'You lend to the Government of India', hi: 'आप भारत सरकार को उधार देते हैं' },
    what: { en: 'A loan to the government for up to a year. You pay less than its face value and get the full value at the end.', hi: 'सरकार को एक साल तक का कर्ज़। आप अंकित मूल्य से कम देते हैं और अंत में पूरा मूल्य पाते हैं।' },
  },
  gsec: {
    name: { en: 'Government bond, held to maturity', hi: 'सरकारी बॉन्ड, मैच्योरिटी तक' },
    access: 'market',
    backing: 'govt',
    safe: { en: 'You lend to the Government of India', hi: 'आप भारत सरकार को उधार देते हैं' },
    what: { en: 'A loan to the government for a fixed number of years. It pays interest every six months and returns your money on the maturity date.', hi: 'सरकार को तय सालों का कर्ज़। हर छह महीने ब्याज मिलता है और मैच्योरिटी की तारीख़ पर पैसा वापस।' },
  },
  liquid: {
    name: { en: 'Liquid fund', hi: 'लिक्विड फ़ंड' },
    access: 'days',
    backing: 'none',
    safe: { en: 'Very short loans to government, banks and big companies', hi: 'सरकार, बैंकों और बड़ी कंपनियों को बहुत छोटे कर्ज़' },
    what: { en: 'A mutual fund that lends for very short periods, usually up to three months.', hi: 'ऐसा म्यूचुअल फ़ंड जो बहुत कम समय के लिए उधार देता है, आम तौर पर तीन महीने तक।' },
  },
  arbitrage: {
    name: { en: 'Arbitrage fund', hi: 'आर्बिट्राज फ़ंड' },
    access: 'fee',
    backing: 'none',
    safe: { en: 'Low risk, but returns vary month to month', hi: 'कम जोखिम, पर रिटर्न हर महीने बदलता है' },
    what: { en: 'A mutual fund that buys shares and sells them for a later date at the same time, keeping the small difference in price.', hi: 'ऐसा म्यूचुअल फ़ंड जो शेयर ख़रीदता है और साथ ही आगे की तारीख़ के लिए बेच देता है। दोनों कीमतों का छोटा अंतर उसकी कमाई है।' },
  },
};

const T = {
  en: {
    amount: 'Amount',
    howLong: 'For how long',
    slab: 'Your tax slab',
    fd: "Your bank's FD rate",
    savings: 'Savings account rate',
    fdHint: 'A typical big-bank rate for 1–2 years. Shorter FDs usually pay less: type your bank’s rate for this period.',
    cert: 'Park your money',
    foot: 'All places, ranked, below',
    inr: 'INR',
    amountHint: '₹1,000 or more',
    min: 'Enter ₹1,000 or more.',
    max: 'Enter ₹1,000 crore or less.',
    rateErr: 'Enter 0 to 15%.',
    slabHint: 'The tax rate on the top part of your income',
    after: (term: string) => `After ${term} and all tax, you could have`,
    winner: { savings: 'in a savings account', fd: 'in a fixed deposit', tbill: 'in Treasury bills', gsec: 'in a government bond', liquid: 'in a liquid fund', arbitrage: 'in an arbitrage fund' } as Record<PlaceId, string>,
    youGain: 'You gain',
    perYear: 'After-tax return',
    aYear: (r: string) => `${r} a year`,
    bestGovt: (id: PlaceId) => `Top govt-backed: ${id === 'gsec' ? 'bond' : 'T-bills'}`,
    perYearHint: 'A year',
    estimate: "An estimate on today's rates. Yours can differ.",
    assumptions: (fd: string, sav: string) => `Assumptions: FD ${fd}, savings ${sav}`,
    ranked: "What's left after tax, most first",
    youGet: 'After tax you have',
    gain: (g: string, r: string) => `${g} more · ${r} a year`,
    risk: 'Risk',
    getOut: 'Getting your money out',
    backing: { insured: 'Insured up to ₹5 lakh', govt: 'Government-backed', none: 'Not guaranteed' } as Record<Backing, string>,
    pretax: (r: string) => `${r} before tax`,
    tax: (x: string) => `tax ${x}`,
    noTax: 'no tax',
    vsSavings: (x: string) => `${x} more than a savings account`,
    access: {
      any: 'Withdraw any time',
      penalty: 'Break early, lose about 0.5–1% of interest',
      days: 'Sell any working day, money in 1–2 days',
      fee: 'Sell any working day, money in 1–3 days. Many charge about 0.25–0.5% if you leave in the first few weeks',
      market: 'Can sell early, but the price may have moved',
    } as Record<Access, string>,
    bill: (n: string) => `${n} bill${n === '364-day' ? 's, rolled over each year' : ''}`,
    bond: (n: string) => `${n} bond at today’s yield`,
    resultsLabel: 'Ranked by what you have at the end, after tax',
    shortSlab: 'Arbitrage funds are taxed like shares (20% up to 12 months, 12.5% after), not at your slab, so they help high slabs most when held for more than 12 months. Exactly 1 year still counts as short: wait a few days past 12 months and the tax drops to 12.5%, only on gains above ₹1.25 lakh a year.',
    rebate: 'Is your total income ₹12 lakh or less? In the new tax regime, a rebate usually cancels the tax on interest, T-bills and liquid funds: choose the 0% slab to see that. It usually does not cancel the tax on arbitrage funds.',
  },
  hi: {
    amount: 'रक़म',
    howLong: 'कितने समय के लिए',
    slab: 'आपका टैक्स स्लैब',
    fd: 'आपके बैंक की एफडी दर',
    savings: 'बचत खाते की दर',
    fdHint: 'बड़े बैंकों की 1–2 साल की आम दर। छोटी अवधि की एफडी पर अक्सर कम मिलता है: इस अवधि के लिए अपने बैंक की दर डालें।',
    cert: 'पैसा कहाँ रखें',
    foot: 'नीचे सभी जगहें, क्रम से',
    inr: 'रुपये',
    amountHint: '₹1,000 या ज़्यादा',
    min: '₹1,000 या ज़्यादा डालें।',
    max: '₹1,000 करोड़ या कम डालें।',
    rateErr: '0 से 15% डालें।',
    slabHint: 'आपकी आय के सबसे ऊपरी हिस्से पर टैक्स की दर',
    after: (term: string) => `${term} बाद, सारा टैक्स देकर आपके पास हो सकते हैं`,
    winner: { savings: 'बचत खाते में', fd: 'फ़िक्स्ड डिपॉज़िट (एफडी) में', tbill: 'ट्रेज़री बिल में', gsec: 'सरकारी बॉन्ड में', liquid: 'लिक्विड फ़ंड में', arbitrage: 'आर्बिट्राज फ़ंड में' } as Record<PlaceId, string>,
    youGain: 'फ़ायदा',
    perYear: 'टैक्स के बाद रिटर्न',
    aYear: (r: string) => `${r} सालाना`,
    bestGovt: (id: PlaceId) => `सरकारी गारंटी में सबसे आगे: ${id === 'gsec' ? 'बॉन्ड' : 'टी-बिल'}`,
    perYearHint: 'सालाना',
    estimate: 'आज की दरों पर अनुमान। असल में फ़र्क़ हो सकता है।',
    assumptions: (fd: string, sav: string) => `हमने माना है: एफडी ${fd}, बचत खाता ${sav}`,
    ranked: 'टैक्स के बाद क्या बचेगा, सबसे ज़्यादा पहले',
    youGet: 'टैक्स के बाद आपके पास',
    gain: (g: string, r: string) => `${g} ज़्यादा · ${r} सालाना`,
    risk: 'जोखिम',
    getOut: 'पैसा निकालना',
    backing: { insured: '₹5 लाख तक बीमित', govt: 'सरकारी गारंटी', none: 'गारंटी नहीं' } as Record<Backing, string>,
    pretax: (r: string) => `टैक्स से पहले ${r}`,
    tax: (x: string) => `टैक्स ${x}`,
    noTax: 'कोई टैक्स नहीं',
    vsSavings: (x: string) => `बचत खाते से ${x} ज़्यादा`,
    access: {
      any: 'कभी भी निकालें',
      penalty: 'जल्दी तोड़ें तो ब्याज में लगभग 0.5–1% की कटौती',
      days: 'किसी भी कामकाजी दिन बेचें, 1–2 दिन में पैसा',
      fee: 'किसी भी कामकाजी दिन बेचें, 1–3 दिन में पैसा। पहले कुछ हफ़्तों में निकलने पर कई फ़ंड लगभग 0.25–0.5% काटते हैं',
      market: 'जल्दी बेच सकते हैं, पर तब तक कीमत बदल चुकी हो सकती है',
    } as Record<Access, string>,
    bill: (n: string) =>
      ({ '91-day': '91 दिन का बिल', '182-day': '182 दिन का बिल', '364-day': '364 दिन के बिल, हर साल दोबारा' })[n] ?? n,
    bond: (n: string) => `${n.replace('-year', ' साल')} का बॉन्ड, आज की यील्ड पर`,
    resultsLabel: 'आख़िर में टैक्स के बाद मिलने वाली रक़म के क्रम में',
    shortSlab: 'आर्बिट्राज फ़ंड पर शेयरों की तरह टैक्स लगता है (12 महीने तक 20%, उसके बाद 12.5%), आपके स्लैब से नहीं। इसलिए ऊँचे स्लैब वालों को इनका फ़ायदा ज़्यादातर 12 महीने से ज़्यादा रखने पर मिलता है। ठीक 1 साल भी छोटी अवधि ही है: 12 महीने से कुछ दिन ज़्यादा रुकें तो टैक्स घटकर 12.5% हो जाता है, वह भी सिर्फ़ साल के ₹1.25 लाख से ऊपर के मुनाफ़े पर।',
    rebate: 'आपकी कुल आय ₹12 लाख या कम है? नई टैक्स व्यवस्था में मिलने वाली छूट (रिबेट) आम तौर पर ब्याज, टी-बिल और लिक्विड फ़ंड का टैक्स ख़त्म कर देती है: इसे देखने के लिए 0% स्लैब चुनें। आर्बिट्राज फ़ंड का टैक्स आम तौर पर इससे ख़त्म नहीं होता।',
  },
};

/** Central government yield for a maturity: linear between today's CCIL points, flat beyond the ends. */
function curveAt(points: { years: number; ytm: number }[], years: number): number {
  const p = [...points].sort((a, b) => a.years - b.years);
  if (years <= p[0].years) return p[0].ytm;
  for (let i = 1; i < p.length; i++) {
    if (years <= p[i].years) {
      const w = (years - p[i - 1].years) / (p[i].years - p[i - 1].years);
      return p[i - 1].ytm + w * (p[i].ytm - p[i - 1].ytm);
    }
  }
  return p[p.length - 1].ytm;
}

export default function ParkMoney({ live, lang = 'en' }: { live: ParkLive; lang?: Lang }) {
  const t = T[lang];
  const [amount, setAmount] = useState(200000);
  const [h, setH] = useState(2); // 1 year
  const [slab, setSlab] = useState(20);
  const [fd, setFd] = useState(live.fd);
  const [savings, setSavings] = useState(SAVINGS_RATE);
  const horizon = HORIZONS[h];
  const amountErr = amount < 1000 ? t.min : amount > 1e10 ? t.max : undefined;
  const rateErr = (x: number) => (x >= 0 && x <= 15 ? undefined : t.rateErr);
  const ok = !amountErr && !rateErr(fd) && !rateErr(savings);

  const results: Outcome[] = ok
    ? park(amount, horizon.years, slab, {
        savings,
        fd,
        bill91: live.bill91,
        bill182: live.bill182,
        bill364: live.bill364,
        gsec: (y) => curveAt(live.points, y),
      })
    : [];
  // While a field is half typed, keep the last ranking in place and show dashes for its figures.
  const last = useRef({ results, amount });
  if (ok) last.current = { results, amount };
  const { results: shown, amount: put } = last.current;
  const fig = (x: string) => (ok ? x : '–');

  const top = shown[0];
  const govt = shown.find((r) => PLACES[r.id].backing === 'govt')!;
  const base = shown.find((r) => r.id === 'savings')!.end;
  const mostGain = top.end - put;
  const pct = (x: number) => `${x.toFixed(2)}%`;
  const ids = Object.keys(PLACES) as PlaceId[];
  const riskLine = (id: PlaceId) => <><strong>{t.backing[PLACES[id].backing]}{stop}</strong> {PLACES[id].safe[lang]}{stop}</>;
  const stop = lang === 'hi' ? '।' : '.';

  return (
    <>
      <Certificate title={t.cert} foot={t.foot}>
        <div className="tl-split">
          <section className="tl-answer pk-answer" aria-live="polite">
            <BigNumber center label={t.after(horizon.label[lang])} value={<Fit>{fig(rs(top.end))}</Fit>} />
            <div className="pk-winner"><Steady show={ids.indexOf(top.id)} options={ids.map((id) => t.winner[id])} /></div>
            <div className="pk-risk"><Steady show={ids.indexOf(top.id)} options={ids.map(riskLine)} /></div>
            <div className="tl-lines">
              <p className="ledger-line"><span>{t.youGain}</span><span>{fig(rs(top.end - put))}</span></p>
              <p className="ledger-line"><span>{t.perYear}</span><span>{ok ? t.aYear(pct(top.net)) : '–'}</span></p>
              <p className="ledger-line wraps"><span>{t.bestGovt(govt.id)}</span><span>{fig(rs(govt.end))}</span></p>
            </div>
            <p className="small muted pk-estimate">{t.estimate}</p>
          </section>

          <form className="tl-ask" onSubmit={(e) => e.preventDefault()} aria-label={t.cert}>
            <div>
              <Field label={t.amount} aside={t.inr} prefix="₹" hint={t.amountHint} error={amountErr}>
                <MoneyInput value={amount} onChange={setAmount} />
              </Field>
              <div className="chips-row pk-presets">
                {PRESETS.map((v) => (
                  <button key={v} type="button" aria-pressed={amount === v} onClick={() => setAmount(v)}>{rs(v)}</button>
                ))}
              </div>
            </div>
            <Segmented label={t.howLong} options={HORIZONS.map((x, k) => ({ value: k, label: x.label[lang] }))} value={h} onChange={setH} />
            <Field label={t.slab} hint={t.slabHint}>
              <select value={slab} onChange={(e) => setSlab(Number(e.target.value))}>
                {SLABS.map((x) => <option key={x} value={x}>{x}%</option>)}
              </select>
            </Field>
            <details className="more">
              <summary>{t.assumptions(`${fd}%`, `${savings}%`)}</summary>
              <div className="tl-pair">
                <Field label={t.fd} suffix="%" hint={t.perYearHint} error={rateErr(fd)}>
                  <input type="number" inputMode="decimal" min={0} max={15} step={0.05} value={fd} onChange={(e) => setFd(Number(e.target.value))} />
                </Field>
                <Field label={t.savings} suffix="%" hint={t.perYearHint} error={rateErr(savings)}>
                  <input type="number" inputMode="decimal" min={0} max={15} step={0.05} value={savings} onChange={(e) => setSavings(Number(e.target.value))} />
                </Field>
              </div>
              <p className="small muted" style={{ margin: '8px 0 0' }}>{t.fdHint}</p>
            </details>
          </form>
        </div>
      </Certificate>

      <section className="section" id="ranked" aria-labelledby="ranked-h">
        <div className="section-head"><h2 id="ranked-h">{t.ranked}</h2></div>
        <ol className="pk-list" data-stale={!ok || undefined} aria-label={t.resultsLabel} role="list">
          {shown.map((r, i) => {
            const p = PLACES[r.id];
            const width = ok && mostGain > 0 ? Math.max(1, ((r.end - put) / mostGain) * 100) : 0;
            const sub = r.id === 'tbill' && r.detail ? t.bill(r.detail) : r.id === 'gsec' && r.detail ? t.bond(r.detail) : null;
            return (
              <li key={r.id} data-place={r.id}>
                <span className="pk-rank" aria-hidden="true">{i + 1}</span>
                <div className="pk-name">
                  <h3>{p.what ? <Explain meaning={p.what[lang]}>{p.name[lang]}</Explain> : p.name[lang]}</h3>
                  {sub && <span className="small muted">{sub}</span>}
                </div>
                <div className="pk-figs">
                  <span className="visually-hidden">{t.youGet}</span>
                  <strong className="pk-end"><Fit>{fig(rs(r.end))}</Fit></strong>
                  <span className="pk-bar" aria-hidden="true"><span style={{ width: `${width}%` }} /></span>
                  <span className="small">{t.gain(rs(r.end - put), pct(r.net))}</span>
                  <span className="small muted">{`${r.tax > 0.5 ? t.tax(rs(r.tax)) : t.noTax} · ${t.pretax(pct(r.rate))}`}</span>
                  <span className="small muted">{r.id !== 'savings' && r.end > base + 0.5 ? t.vsSavings(rs(r.end - base)) : '\u00a0'}</span>
                </div>
                <dl className="pk-facts small">
                  <div><dt>{t.risk}</dt><dd>{riskLine(r.id)}</dd></div>
                  <div><dt>{t.getOut}</dt><dd>{t.access[p.access]}</dd></div>
                </dl>
              </li>
            );
          })}
        </ol>
        <div style={{ marginTop: 16, display: 'grid', gap: 12 }}><Notice>{t.rebate}</Notice><Notice>{t.shortSlab}</Notice></div>
      </section>
    </>
  );
}
