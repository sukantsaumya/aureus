import { useRef, useState } from 'react';
import { FEE, TRADE_COST, etf, type Inputs } from '../lib/etf';
import type { Lang } from '../lib/i18n';
import { BigNumber, Certificate, Field, MoneyInput, Notice, Segmented } from './ui';
import { Fit, Steady } from './Steady';

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const rs = (x: number) => `₹${inr.format(Math.abs(Math.round(x)))}`;
const signed = (x: number) => `${Math.round(x) > 0 ? '+' : Math.round(x) < 0 ? '−' : ''}${rs(x)}`;
const minus = (x: number) => signed(-Math.round(x));
const SLABS = [0, 5, 10, 15, 20, 25, 30]; // new tax regime, 2026-27
const HOLD = [6, 24, 60, 120]; // months. None sits on the 12-month line where the tax changes.

const T = {
  en: {
    cert: 'What an ETF leaves you',
    foot: 'What an ETF is, below',
    what: 'What does the fund hold?',
    kinds: { goldEtf: 'Gold', bondEtf: 'Bonds' },
    amount: 'Amount you put in',
    amountHint: 'Our example. Type your own.',
    amountErr: 'Enter between ₹1,000 and ₹1,000 crore.',
    hold: 'You sell after',
    holds: ['6 months', '2 years', '5 years', '10 years'],
    growth: 'Suppose the price changes by',
    aYear: (g: number) => `${g > 0 ? '+' : g < 0 ? '−' : ''}${Math.abs(g)}% a year`,
    growthHint: 'You choose this. Nobody knows what prices will do, so try a fall as well as a rise.',
    fee: "The fund's yearly fee",
    feeHint: `Called “total expense ratio” on the fund's page. ${FEE}% is our example.`,
    feeErr: 'Enter a fee from 0 to 3.',
    more: (slab: number, cost: string) => `Assumptions: ${slab}% income tax, ${cost}% cost per trade`,
    slab: 'Your income tax rate',
    slabHint: 'Used for bond ETFs, and for gold ETFs sold within 12 months.',
    cost: 'Cost of each trade',
    costHint: 'Our guess at brokerage, charges and the price gap, paid when you buy and again when you sell.',
    costErr: 'Enter a cost from 0 to 5.',
    left: (h: string) => `Sell after ${h} and you'd have left, after fee, costs and tax`,
    basis: (what: string, g: number) => <><strong>Not a forecast.</strong> This supposes the price of the fund's {what.toLowerCase()} {g ? `${g > 0 ? 'rises' : 'falls'} ${Math.abs(g)}% every year` : 'stays the same'}.</>,
    putIn: 'You put in',
    change: 'Price change',
    feeLine: 'Yearly fee, in all',
    costLine: 'Buying and selling',
    tax: 'Tax on the gain',
    rules: {
      loss: <Notice title="Tax:">none, because there is no gain to tax.</Notice>,
      long: <Notice title="Tax:">12.5% of the gain plus 4% cess, because you held a gold ETF for more than 12 months.</Notice>,
      short: <Notice title="Tax:">your slab rate plus 4% cess, because you held a gold ETF for 12 months or less.</Notice>,
      bond: <Notice title="Tax:">your slab rate plus 4% cess. For bond ETFs it's the same however long you hold.</Notice>,
    },
    say: (end: string, fee: string, h: string) => `After ${h} you'd have ${end} left. The fee takes ${fee}.`,
  },
  hi: {
    cert: 'ईटीएफ़ से हाथ में क्या बचेगा',
    foot: 'नीचे: ईटीएफ़ क्या है',
    what: 'फ़ंड के पास क्या है?',
    kinds: { goldEtf: 'सोना', bondEtf: 'बॉन्ड' },
    amount: 'आप कितना लगाएँगे',
    amountHint: 'यह उदाहरण है। अपनी रक़म डालें।',
    amountErr: '₹1,000 से ₹1,000 करोड़ के बीच रक़म डालें।',
    hold: 'कितने समय बाद बेचेंगे',
    holds: ['6 महीने', '2 साल', '5 साल', '10 साल'],
    growth: 'मान लें कि भाव बदले',
    aYear: (g: number) => `${g > 0 ? '+' : g < 0 ? '−' : ''}${Math.abs(g)}% सालाना`,
    growthHint: 'यह आप चुनते हैं। भाव कहाँ जाएगा, कोई नहीं जानता, इसलिए गिरावट भी आज़माकर देखें।',
    fee: 'फ़ंड की सालाना फ़ीस',
    feeHint: `फ़ंड के पेज पर “total expense ratio” नाम से मिलेगी। ${FEE}% हमारा उदाहरण है।`,
    feeErr: '0 से 3 के बीच फ़ीस डालें।',
    more: (slab: number, cost: string) => `हमने माना है: ${slab}% इनकम टैक्स, हर सौदे पर ${cost}% ख़र्च`,
    slab: 'आपकी इनकम टैक्स दर',
    slabHint: 'बॉन्ड ईटीएफ़ पर, और 12 महीने के अंदर बेचे गोल्ड ईटीएफ़ पर लागू।',
    cost: 'हर सौदे का ख़र्च',
    costHint: 'ब्रोकरेज, शुल्क और भाव के फ़र्क़ का हमारा अंदाज़ा; ख़रीदते समय भी लगता है और बेचते समय भी।',
    costErr: '0 से 5 के बीच ख़र्च डालें।',
    left: (h: string) => `${h} बाद बेचें तो फ़ीस, ख़र्च और टैक्स के बाद बचेगा`,
    basis: (what: string, g: number) => <><strong>यह भविष्यवाणी नहीं है।</strong> हमने माना है कि फ़ंड के {what === 'सोना' ? 'सोने' : 'बॉन्ड'} का भाव {g ? `हर साल ${Math.abs(g)}% ${g > 0 ? 'बढ़ेगा' : 'गिरेगा'}` : 'जितना है उतना ही रहेगा'}।</>,
    putIn: 'आपने लगाया',
    change: 'भाव में बदलाव',
    feeLine: 'फ़ीस, कुल मिलाकर',
    costLine: 'ख़रीदने-बेचने का ख़र्च',
    tax: 'मुनाफ़े पर टैक्स',
    rules: {
      loss: <Notice title="टैक्स:">कुछ नहीं, क्योंकि मुनाफ़ा ही नहीं हुआ।</Notice>,
      long: <Notice title="टैक्स:">मुनाफ़े का 12.5% और उस पर 4% सेस, क्योंकि गोल्ड ईटीएफ़ 12 महीने से ज़्यादा रखा।</Notice>,
      short: <Notice title="टैक्स:">आपकी स्लैब दर और उस पर 4% सेस, क्योंकि गोल्ड ईटीएफ़ 12 महीने या उससे कम रखा।</Notice>,
      bond: <Notice title="टैक्स:">आपकी स्लैब दर और उस पर 4% सेस। बॉन्ड ईटीएफ़ कितने भी समय रखें, यही नियम है।</Notice>,
    },
    say: (end: string, fee: string, h: string) => `${h} बाद आपके पास ${end} बचेंगे। फ़ीस में ${fee} जाएँगे।`,
  },
};

const RULES = ['loss', 'long', 'short', 'bond'] as const;

export default function EtfCalc({ lang = 'en' }: { lang?: Lang }) {
  const t = T[lang];
  const [what, setWhat] = useState<Inputs['what']>('goldEtf');
  const [amount, setAmount] = useState(100000);
  const [h, setH] = useState(2);
  const [growth, setGrowth] = useState(0);
  const [fee, setFee] = useState(String(FEE));
  const [cost, setCost] = useState(String(TRADE_COST));
  const [slab, setSlab] = useState(20);

  const within = (s: string, max: number) => s.trim() !== '' && Number(s) >= 0 && Number(s) <= max;
  const amountOk = amount >= 1000 && amount <= 1e10;
  const feeOk = within(fee, 3);
  const costOk = within(cost, 5);
  const ok = amountOk && feeOk && costOk;
  // While a field is half typed, keep the last answer's shape and show dashes for its figures.
  const last = useRef(etf({ what, amount, months: HOLD[h], growth, fee: FEE, cost: TRADE_COST, slab }));
  if (ok) last.current = etf({ what, amount, months: HOLD[h], growth, fee: Number(fee), cost: Number(cost), slab });
  const r = last.current;
  const fig = (x: string) => (ok ? x : '–');
  const rule = r.gain <= 0 ? 'loss' : what === 'bondEtf' ? 'bond' : r.rule.longTerm ? 'long' : 'short';

  return (
    <Certificate title={t.cert} foot={t.foot}>
      <div className="tl-split">
        <section className="tl-answer" aria-label={t.cert}>
          <p className="visually-hidden" aria-live="polite">{ok && t.say(rs(r.end), rs(r.fee), t.holds[h])}</p>
          <BigNumber center label={t.left(t.holds[h])} value={<Fit>{fig(rs(r.end))}</Fit>} />
          <div className="et-basis small">
            <Steady show={1} options={[t.basis(t.kinds.bondEtf, 10), t.basis(t.kinds[what], growth)]} />
          </div>
          <div className="tl-lines">
            <p className="ledger-line"><span>{t.putIn}</span><span>{fig(rs(amount))}</span></p>
            <p className="ledger-line"><span>{t.change}</span><span>{fig(signed(r.priceChange))}</span></p>
            <p className="ledger-line et-fee"><span>{t.feeLine}</span><span>{fig(minus(r.fee))}</span></p>
            <p className="ledger-line"><span>{t.costLine}</span><span>{fig(minus(r.costs))}</span></p>
            <p className="ledger-line"><span>{t.tax}</span><span>{fig(minus(r.tax))}</span></p>
          </div>
          <Steady show={RULES.indexOf(rule)} options={RULES.map((k) => t.rules[k])} />
        </section>

        <form className="tl-ask" onSubmit={(e) => e.preventDefault()} aria-label={t.cert}>
          <Segmented label={t.what} options={[{ value: 'goldEtf', label: t.kinds.goldEtf }, { value: 'bondEtf', label: t.kinds.bondEtf }]} value={what} onChange={(v) => setWhat(v as Inputs['what'])} />
          <Field label={t.amount} prefix="₹" error={amountOk ? undefined : t.amountErr} hint={t.amountHint}>
            <MoneyInput value={amount} onChange={setAmount} />
          </Field>
          <Segmented label={t.hold} options={HOLD.map((_, k) => ({ value: k, label: t.holds[k] }))} value={h} onChange={setH} />
          <div className="et-suppose">
            <label htmlFor="et-growth">
              <span className="label">{t.growth}</span>
              <output htmlFor="et-growth">{t.aYear(growth)}</output>
            </label>
            <input id="et-growth" type="range" min={-10} max={15} step={1} value={growth} aria-valuetext={t.aYear(growth)} aria-describedby="et-growth-note" onChange={(e) => setGrowth(Number(e.target.value))} />
            <p id="et-growth-note" className="small muted">{t.growthHint}</p>
          </div>
          <div className="et-fee-field">
            <Field label={t.fee} suffix="%" hint={t.feeHint} error={feeOk ? undefined : t.feeErr}>
              <input type="number" inputMode="decimal" min={0} max={3} step={0.05} value={fee} onChange={(e) => setFee(e.target.value)} />
            </Field>
          </div>
          <details className="more">
            <summary>{t.more(slab, costOk ? cost : '–')}</summary>
            <Field label={t.slab} hint={t.slabHint}>
              <select value={slab} onChange={(e) => setSlab(Number(e.target.value))}>
                {SLABS.map((x) => <option key={x} value={x}>{x}%</option>)}
              </select>
            </Field>
            <Field label={t.cost} suffix="%" hint={t.costHint} error={costOk ? undefined : t.costErr}>
              <input type="number" inputMode="decimal" min={0} max={5} step={0.05} value={cost} onChange={(e) => setCost(e.target.value)} />
            </Field>
          </details>
        </form>
      </div>
    </Certificate>
  );
}
