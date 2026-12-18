import { useMemo, useState } from 'react';
import { HORIZONS, park, SAVINGS_RATE, type Outcome, type PlaceId } from '../lib/park';
import type { Lang } from '../lib/i18n';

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

type Access = 'any' | 'penalty' | 'days' | 'market';

const PLACES: Record<PlaceId, { name: Record<Lang, string>; access: Access; safe: Record<Lang, string> }> = {
  savings: {
    name: { en: 'Savings account', hi: 'बचत खाता' },
    access: 'any',
    safe: { en: 'Insured up to ₹5 lakh per person per bank', hi: 'हर बैंक में प्रति व्यक्ति ₹5 लाख तक बीमित' },
  },
  fd: {
    name: { en: 'Fixed deposit', hi: 'फ़िक्स्ड डिपॉज़िट (FD)' },
    access: 'penalty',
    safe: { en: 'Insured up to ₹5 lakh per person per bank', hi: 'हर बैंक में प्रति व्यक्ति ₹5 लाख तक बीमित' },
  },
  tbill: {
    name: { en: 'Treasury bills', hi: 'ट्रेज़री बिल' },
    access: 'market',
    safe: { en: 'Government of India', hi: 'भारत सरकार' },
  },
  gsec: {
    name: { en: 'Government bond, held to maturity', hi: 'सरकारी बॉन्ड, मैच्योरिटी तक' },
    access: 'market',
    safe: { en: 'Government of India', hi: 'भारत सरकार' },
  },
  liquid: {
    name: { en: 'Liquid fund', hi: 'लिक्विड फ़ंड' },
    access: 'days',
    safe: { en: 'Very short loans to government, banks and big companies; not guaranteed', hi: 'सरकार, बैंकों और बड़ी कंपनियों को बहुत छोटे कर्ज़; गारंटी नहीं' },
  },
  arbitrage: {
    name: { en: 'Arbitrage fund', hi: 'आर्बिट्राज फ़ंड' },
    access: 'days',
    safe: { en: 'Low risk, but returns vary month to month; not guaranteed', hi: 'कम जोखिम, पर रिटर्न हर महीने बदलता है; गारंटी नहीं' },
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
    min: 'Enter an amount of ₹1,000 or more.',
    youGet: 'After tax you have',
    gain: (g: string, r: string) => `${g} more, ${r} a year after tax`,
    pretax: (r: string) => `${r} before tax`,
    tax: (x: string) => `tax ${x}`,
    noTax: 'no tax',
    vsSavings: (x: string) => `${x} more than a savings account`,
    access: {
      any: 'Withdraw any time',
      penalty: 'Break early, lose about 0.5–1% of interest',
      days: 'Sell any working day, money in 1–2 days',
      market: 'Can sell early, but the price may have moved',
    } as Record<Access, string>,
    bill: (n: string) => `${n} bill${n === '364-day' ? 's, rolled over each year' : ''}`,
    bond: (n: string) => `${n} bond at today’s yield`,
    best: 'Most after tax',
    resultsLabel: 'Ranked by what you have at the end, after tax',
    shortSlab: 'Arbitrage funds are taxed like shares (20% within a year, 12.5% after), not at your slab: that is why they can come out on top for high slabs.',
  },
  hi: {
    amount: 'रक़म',
    howLong: 'कितने समय के लिए',
    slab: 'आपका टैक्स स्लैब',
    fd: 'आपके बैंक की FD दर',
    savings: 'बचत खाते की दर',
    fdHint: 'बड़े बैंकों की 1–2 साल की आम दर। छोटी अवधि की FD पर अक्सर कम मिलता है: इस अवधि के लिए अपने बैंक की दर डालें।',
    min: '₹1,000 या उससे ज़्यादा रक़म डालें।',
    youGet: 'टैक्स के बाद आपके पास',
    gain: (g: string, r: string) => `${g} ज़्यादा, टैक्स के बाद ${r} सालाना`,
    pretax: (r: string) => `टैक्स से पहले ${r}`,
    tax: (x: string) => `टैक्स ${x}`,
    noTax: 'कोई टैक्स नहीं',
    vsSavings: (x: string) => `बचत खाते से ${x} ज़्यादा`,
    access: {
      any: 'कभी भी निकालें',
      penalty: 'जल्दी तोड़ें तो ब्याज में लगभग 0.5–1% की कटौती',
      days: 'किसी भी कामकाजी दिन बेचें, 1–2 दिन में पैसा',
      market: 'जल्दी बेच सकते हैं, पर तब तक क़ीमत बदल चुकी हो सकती है',
    } as Record<Access, string>,
    bill: (n: string) =>
      ({ '91-day': '91 दिन का बिल', '182-day': '182 दिन का बिल', '364-day': '364 दिन के बिल, हर साल दोबारा' })[n] ?? n,
    bond: (n: string) => `${n.replace('-year', ' साल')} का बॉन्ड, आज की यील्ड पर`,
    best: 'टैक्स के बाद सबसे ज़्यादा',
    resultsLabel: 'आख़िर में टैक्स के बाद मिलने वाली रक़म के क्रम में',
    shortSlab: 'आर्बिट्राज फ़ंड पर शेयरों की तरह टैक्स लगता है (एक साल के अंदर 20%, उसके बाद 12.5%), आपके स्लैब से नहीं: इसलिए ऊँचे स्लैब में ये सबसे ऊपर आ सकते हैं।',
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
  const ok = amount >= 1000 && amount <= 1e10 && fd >= 0 && fd <= 15 && savings >= 0 && savings <= 15;

  const results: Outcome[] = useMemo(
    () =>
      ok
        ? park(amount, horizon.years, slab, {
            savings,
            fd,
            bill91: live.bill91,
            bill182: live.bill182,
            bill364: live.bill364,
            gsec: (y) => curveAt(live.points, y),
          })
        : [],
    [ok, amount, horizon.years, slab, fd, savings, live],
  );
  const base = results.find((r) => r.id === 'savings')?.end ?? amount;
  const top = results[0]?.end ?? amount;
  const pct = (x: number) => `${x.toFixed(2)}%`;
  const showArbNote = slab >= 20 && results[0]?.id === 'arbitrage';

  return (
    <div className="park">
      <div className="card park-inputs">
        <div className="field">
          <label htmlFor="pk-amt">{t.amount}</label>
          <div className="park-amount">
            <span aria-hidden="true">₹</span>
            <input id="pk-amt" type="number" inputMode="numeric" min={1000} step={1000} value={amount} aria-invalid={amount < 1000} onChange={(e) => setAmount(Number(e.target.value))} />
          </div>
          <div className="park-presets">
            {PRESETS.map((v) => (
              <button key={v} type="button" aria-pressed={amount === v} onClick={() => setAmount(v)}>{rs(v)}</button>
            ))}
          </div>
        </div>
        <fieldset className="field">
          <legend>{t.howLong}</legend>
          <div className="segmented park-terms" role="group" aria-label={t.howLong}>
            {HORIZONS.map((x, k) => (
              <button key={x.id} type="button" aria-pressed={k === h} onClick={() => setH(k)}>{x.label[lang]}</button>
            ))}
          </div>
        </fieldset>
        <div className="park-row">
          <div className="field">
            <label htmlFor="pk-slab">{t.slab}</label>
            <select id="pk-slab" value={slab} onChange={(e) => setSlab(Number(e.target.value))}>
              {SLABS.map((s) => <option key={s} value={s}>{s}%</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="pk-fd">{t.fd}</label>
            <div className="park-rate">
              <input id="pk-fd" type="number" inputMode="decimal" min={0} max={15} step={0.05} value={fd} aria-describedby="pk-fd-hint" onChange={(e) => setFd(Number(e.target.value))} />
              <span aria-hidden="true">%</span>
            </div>
          </div>
          <div className="field">
            <label htmlFor="pk-sav">{t.savings}</label>
            <div className="park-rate">
              <input id="pk-sav" type="number" inputMode="decimal" min={0} max={15} step={0.05} value={savings} onChange={(e) => setSavings(Number(e.target.value))} />
              <span aria-hidden="true">%</span>
            </div>
          </div>
        </div>
        <p id="pk-fd-hint" className="hint muted small" style={{ margin: 0 }}>{t.fdHint}</p>
      </div>

      <div aria-live="polite">
        {!ok ? (
          <p className="callout warn">{t.min}</p>
        ) : (
          <ol className="park-list" aria-label={t.resultsLabel}>
            {results.map((r, i) => {
              const p = PLACES[r.id];
              const gain = r.end - amount;
              const width = top > amount ? Math.max(2, ((r.end - amount) / (top - amount)) * 100) : 0;
              const sub = r.id === 'tbill' && r.detail ? t.bill(r.detail) : r.id === 'gsec' && r.detail ? t.bond(r.detail) : null;
              return (
                <li key={r.id} className={i === 0 ? 'park-item park-top' : 'park-item'}>
                  <div className="park-head">
                    <span className="park-rank num" aria-hidden="true">{i + 1}</span>
                    <div>
                      <h3 className="park-name">{p.name[lang]}</h3>
                      {sub && <span className="muted small">{sub}</span>}
                    </div>
                    {i === 0 && <span className="park-badge">{t.best}</span>}
                  </div>
                  <div className="park-figs">
                    <span className="visually-hidden">{t.youGet}</span>
                    <strong className="park-end num">{rs(r.end)}</strong>
                    <span className="small">{t.gain(rs(gain), pct(r.net))}</span>
                    <span className="park-bar" aria-hidden="true"><span style={{ width: `${width}%` }} /></span>
                    <span className="muted small">
                      {t.pretax(pct(r.rate))} · {r.tax > 0.5 ? t.tax(rs(r.tax)) : t.noTax}
                      {r.id !== 'savings' && r.end > base + 0.5 && <> · <span className="pos">{t.vsSavings(rs(r.end - base))}</span></>}
                    </span>
                  </div>
                  <ul className="park-facts small">
                    <li>{t.access[p.access]}</li>
                    <li>{p.safe[lang]}</li>
                  </ul>
                </li>
              );
            })}
          </ol>
        )}
        {ok && showArbNote && <p className="callout info small">{t.shortSlab}</p>}
      </div>
    </div>
  );
}
