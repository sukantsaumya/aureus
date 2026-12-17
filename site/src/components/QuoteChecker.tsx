import { useEffect, useState } from 'react';
import { fairYield, priceFromYield, yieldFromPrice, type Benchmark, type QuoteBond } from '../lib/quote';
import type { CurvePoint } from '../lib/data';

interface Props {
  points: CurvePoint[];
  curveDate: string;
}

type Issuer = 'central' | 'state' | 'corporate';

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const rs = (x: number) => `${x < 0 ? '−' : ''}₹${inr.format(Math.abs(Math.round(x)))}`;
const dfmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const d = (iso: string) => dfmt.format(new Date(`${iso}T00:00:00Z`));
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const coupon = (name: string) => parseFloat(name.match(/(\d+(?:\.\d+)?)\s*%/)?.[1] ?? 'NaN');
/** A gap in basis points, shown as a percent for beginners. */
const gap = (bp: number) => `${Math.abs(bp / 100).toFixed(2)}%`;
const year = (name: string) => name.match(/(\d{4})\D*$/)?.[1];

export default function QuoteChecker({ points, curveDate }: Props) {
  const [issuer, setIssuer] = useState<Issuer>('central');
  const [cpn, setCpn] = useState(7.1);
  const [mat, setMat] = useState('2034-04-08');
  const [freq, setFreq] = useState<1 | 2 | 4 | 12>(2);
  const [kind, setKind] = useState<'price' | 'yield'>('price');
  const [quote, setQuote] = useState(99.2);
  const [allIn, setAllIn] = useState(false);
  const [face, setFace] = useState(100000);
  const [settle, setSettle] = useState(addDays(curveDate, 1));
  useEffect(() => setSettle(addDays(new Date().toISOString().slice(0, 10), 1)), []);

  const centre: Benchmark[] = points.filter((p) => p.issuer === 'Centre').map(({ security, years, ytm }) => ({ security, years, ytm }));
  const sdlSpreads = points.filter((p) => p.issuer !== 'Centre' && p.spread_bp !== null).map((p) => p.spread_bp!);
  const bond: QuoteBond = { coupon: cpn, maturity: mat, freq: issuer === 'corporate' ? freq : 2 };

  let out: React.ReactNode;
  try {
    if (!(cpn >= 0) || !/^\d{4}-\d{2}-\d{2}$/.test(mat)) throw new Error('Enter the coupon and maturity date.');
    if (!(quote > 0)) throw new Error('Enter the price or yield the app shows.');
    const ytm = kind === 'yield' ? quote : yieldFromPrice(bond, settle, quote, allIn);
    const p = priceFromYield(bond, settle, ytm);

    // The government benchmark: an exact CCIL match if this is a listed central bond, else interpolate.
    const exact =
      issuer === 'central'
        ? points.find((pt) => pt.issuer === 'Centre' && Math.abs(coupon(pt.security) - cpn) < 1e-6 && year(pt.security) === mat.slice(0, 4))
        : undefined;
    const fy = fairYield(centre, p.years);
    const gov = exact ? exact.ytm : fy.ytm;

    // What "fair" means for each issuer.
    let lo = gov;
    let hi = gov;
    let tol = exact ? 5 : fy.nearestGap <= 1 ? 10 : 20;
    if (issuer === 'state' && sdlSpreads.length) {
      lo = gov + Math.min(...sdlSpreads) / 100;
      hi = gov + Math.max(...sdlSpreads) / 100;
      tol = 10;
    }
    const fairMid = (lo + hi) / 2;
    // Positive = the quote yields less than the market: you'd be paying more than fair.
    const overBp = issuer === 'corporate' ? 0 : (lo - ytm) * 100;
    const fairPrice = priceFromYield(bond, settle, issuer === 'state' ? Math.max(Math.min(ytm, hi), lo) : gov);
    const shown = allIn ? p.dirty : p.clean;
    const extraPer100 = issuer === 'corporate' ? 0 : shown - (allIn ? fairPrice.dirty : fairPrice.clean);
    const pay = (p.dirty / 100) * face;
    const perBp = (priceFromYield(bond, settle, ytm - 0.01).dirty - p.dirty) / 100 * face;

    let verdict: { label: string; cls: string; text: string } | null = null;
    if (issuer !== 'corporate') {
      const spreadOver = (ytm - hi) * 100; // positive = yields more than even the top of the fair band
      if (overBp > 3 * tol)
        verdict = { label: 'Too expensive', cls: 'bad', text: `You'd overpay by about ${rs((extraPer100 / 100) * face)}. This bond earns ${gap(overBp)} a year less than the same kind of bond in the market. Look for a better price, or buy at an RBI auction.` };
      else if (overBp > tol)
        verdict = { label: 'A little pricey', cls: 'meh', text: `About ${rs((extraPer100 / 100) * face)} more than the market price: you'd earn ${gap(overBp)} a year less. Apps usually add a small markup like this; compare a couple of apps before buying.` };
      else if (spreadOver > 3 * tol)
        verdict = { label: 'Looks too good, double-check', cls: 'bad', text: `It would earn ${gap(spreadOver)} a year more than similar government bonds, which is rare. Check you typed the interest rate, end date and price correctly.` };
      else if (spreadOver > tol)
        verdict = { label: 'A good price', cls: 'ok', text: `It earns ${gap(spreadOver)} a year more than similar bonds did at yesterday's close. Prices move during the day, so this may already have changed.` };
      else verdict = { label: 'A fair price', cls: 'ok', text: `This is close to what the market paid for similar bonds yesterday. No sign of a big hidden markup.` };
    }

    out = (
      <>
        {verdict && (
          <div className={`verdict-box ${verdict.cls}`}>
            <span className="verdict-label">{verdict.label}</span>
            <p>{verdict.text}</p>
          </div>
        )}
        <p className="result-sentence" style={{ marginTop: 14 }}>
          Buying {rs(face)} of this bond costs about <strong>{rs(pay)}</strong> today, and earns{' '}
          <strong>{ytm.toFixed(2)}% a year</strong> if you hold it until {d(mat)}.
        </p>
        <details className="more">
          <summary>See the numbers</summary>
        <table className="breakdown">
          <tbody>
            <tr><th scope="row">This bond earns (yield to maturity)</th><td>{ytm.toFixed(2)}%</td></tr>
            <tr>
              <th scope="row">
                {issuer === 'state' ? 'Similar state bonds earn' : 'Similar government bonds earn'}
              </th>
              <td>{issuer === 'state' ? `${lo.toFixed(2)}–${hi.toFixed(2)}%` : `${gov.toFixed(2)}%`}</td>
            </tr>
            <tr><th scope="row">{issuer === 'corporate' ? 'Extra over government bonds' : 'Difference'}</th><td>{ytm - (issuer === 'corporate' ? gov : fairMid) >= 0 ? '+' : '−'}{gap((ytm - (issuer === 'corporate' ? gov : fairMid)) * 100)}</td></tr>
            <tr><th scope="row">Price + interest built up since last payment</th><td>₹{p.clean.toFixed(2)} + ₹{p.accrued.toFixed(2)}</td></tr>
            <tr className="total"><th scope="row">You'd pay for {rs(face)} face value</th><td>{rs(pay)}</td></tr>
          </tbody>
        </table>
        <p className="muted small" style={{ marginTop: 10 }}>
          {exact
            ? <>Compared with CCIL's closing yield for <strong>{exact.security}</strong> on {d(curveDate)}.</>
            : <>Compared with CCIL closing yields on {d(curveDate)}{fy.below && fy.above && fy.below !== fy.above
                ? <>, between <strong>{fy.below.security}</strong> ({fy.below.ytm.toFixed(2)}%) and <strong>{fy.above.security}</strong> ({fy.above.ytm.toFixed(2)}%)</>
                : <>, nearest: <strong>{(fy.above ?? fy.below)!.security}</strong></>}.
              </>}{' '}
          {issuer === 'state' && `State bonds pay ${gap(Math.min(...sdlSpreads))}–${gap(Math.max(...sdlSpreads))} more than central ones today, depending on the state. `}
          Each 0.01% of yield is worth about {rs(perBp)} on this amount.
        </p>
        </details>
        {issuer === 'corporate' && (
          <div className="callout info small">
            <p>
              <strong>We can't judge company bonds.</strong> They pay more than government bonds because the company might not repay you.
              A higher rate means more risk, not a better deal. Stick to AAA-rated bonds if you're new, and compare the same bond
              (same ISIN code) on two apps.
            </p>
          </div>
        )}
      </>
    );
  } catch (e) {
    out = <p className="error">{(e as Error).message}</p>;
  }

  return (
    <div className="grid calc-grid">
      <form className="card" onSubmit={(e) => e.preventDefault()} aria-label="The quote">
        <fieldset className="field">
          <legend>1. Who are you lending to?</legend>
          <div className="choice">
            {([
              ['central', 'Government of India', 'Name has "GS" or "GOI", e.g. 7.10% GS 2034'],
              ['state', 'A state', 'Name has "SDL", e.g. 7.45% MH SDL 2036'],
              ['corporate', 'A company', 'NCD or corporate bond'],
            ] as const).map(([v, t, s]) => (
              <label key={v}>
                <input type="radio" name="issuer" checked={issuer === v} onChange={() => setIssuer(v)} />
                <span>{t}<small>{s}</small></span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-2" style={{ gap: 12, marginTop: 14 }}>
          <div className="field">
            <label htmlFor="q-c">Interest rate (coupon) %</label>
            <input id="q-c" type="number" step="0.01" min={0} value={cpn} onChange={(e) => setCpn(Number(e.target.value))} />
            <span className="hint">The % in the bond's name</span>
          </div>
          <div className="field">
            <label htmlFor="q-m">Ends on (maturity date)</label>
            <input id="q-m" type="date" value={mat} onChange={(e) => setMat(e.target.value)} />
            <span className="hint">Shown in the app's bond details</span>
          </div>
          <div className="field">
            <label htmlFor="q-face">How much do you want to buy? (₹)</label>
            <input id="q-face" type="number" min={1000} step={10000} value={face} onChange={(e) => setFace(Number(e.target.value))} />
          </div>
        </div>

        <fieldset className="field" style={{ marginTop: 14 }}>
          <legend>2. What price does the app show?</legend>
          <div className="segmented" role="group" aria-label="Quote type">
            <button type="button" aria-pressed={kind === 'price'} onClick={() => { setKind('price'); setQuote(99.2); }}>A price</button>
            <button type="button" aria-pressed={kind === 'yield'} onClick={() => { setKind('yield'); setQuote(7.0); }}>A yield</button>
          </div>
        </fieldset>
        <div className="field" style={{ marginTop: 10 }}>
          <label htmlFor="q-v">{kind === 'price' ? 'Price per ₹100 of face value' : 'Yield shown (% a year)'}</label>
          <input id="q-v" type="number" step="0.01" min={0} value={quote} onChange={(e) => setQuote(Number(e.target.value))} />
          <span className="hint">
            {kind === 'price'
              ? 'Usually around 100, e.g. 99.20 or 101.50.'
              : 'Called "yield", "YTM" or "returns" in apps. Not the coupon.'}
          </span>
        </div>
        <details className="more">
          <summary>More options</summary>
          <div className="grid" style={{ gap: 12 }}>
            {issuer === 'corporate' && (
            <div className="field">
              <label htmlFor="q-f">Interest paid</label>
              <select id="q-f" value={freq} onChange={(e) => setFreq(Number(e.target.value) as 1 | 2 | 4 | 12)}>
                <option value={12}>Every month</option>
                <option value={4}>Every quarter</option>
                <option value={2}>Every six months</option>
                <option value={1}>Once a year</option>
              </select>
            </div>
          )}
          {kind === 'price' && (
            <label className="hint" style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 400 }}>
              <input type="checkbox" checked={allIn} onChange={(e) => setAllIn(e.target.checked)} />
              The price already includes interest built up since the last payment
            </label>
          )}
        <div className="field">
          <label htmlFor="q-s">Settlement date</label>
          <input id="q-s" type="date" value={settle} onChange={(e) => setSettle(e.target.value)} />
          <span className="hint">Usually the next working day</span>
        </div>
          </div>
        </details>
      </form>

      <section className="card calc-result" aria-live="polite" aria-label="Result">
        <h2 style={{ fontSize: '1.1rem' }}>Our verdict</h2>
        {out}
      </section>
    </div>
  );
}
