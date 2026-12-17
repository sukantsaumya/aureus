import { useState } from 'react';

export interface Term {
  label: string; // "1 year"
  years: number; // nominal length shown to the reader
  ytm: number; // today's yield, % a year
  bill: boolean; // T-bill (paid at the end) or bond (interest every six months)
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const rs = (x: number) => `₹${inr.format(Math.round(x))}`;
const PRESETS = [10000, 50000, 100000];

/** "If I lend ₹X to the government for Y, what do I get?" at today's yields, before tax. */
export default function LendCalc({ terms, asOf }: { terms: Term[]; asOf: string }) {
  const [amount, setAmount] = useState(10000);
  const [i, setI] = useState(1);
  const t = terms[i];
  const ok = amount >= 1000 && amount <= 1e9;
  const interest = amount * (t.ytm / 100) * t.years; // simple interest; T-bills pay it at the end, bonds every six months
  const perHalf = (amount * t.ytm) / 200;

  return (
    <div className="lend" aria-labelledby="lend-h">
      <h2 id="lend-h" className="lend-title">Try it: lend to the Government of India</h2>
      <div className="field">
        <label htmlFor="lend-amt">If I lend</label>
        <div className="lend-amount">
          <span aria-hidden="true">₹</span>
          <input id="lend-amt" type="number" inputMode="numeric" min={1000} step={1000} value={amount} aria-invalid={!ok} aria-describedby="lend-out" onChange={(e) => setAmount(Number(e.target.value))} />
        </div>
        <div className="lend-presets">
          {PRESETS.map((v) => (
            <button key={v} type="button" aria-pressed={amount === v} onClick={() => setAmount(v)}>{rs(v)}</button>
          ))}
        </div>
      </div>
      <fieldset className="field" style={{ marginTop: 14 }}>
        <legend>for</legend>
        <div className="segmented lend-terms" role="group" aria-label="How long">
          {terms.map((x, k) => (
            <button key={x.label} type="button" aria-pressed={k === i} onClick={() => setI(k)}>{x.label}</button>
          ))}
        </div>
      </fieldset>
      <div className="lend-out" id="lend-out" aria-live="polite">
        {ok ? (
          t.bill ? (
            <>
              <p className="lend-big">I get back <strong>{rs(amount + interest)}</strong></p>
              <p className="lend-note">That's {rs(interest)} of interest, at {t.ytm.toFixed(2)}% a year, paid when the loan ends.</p>
            </>
          ) : (
            <>
              <p className="lend-big">I get <strong>{rs(perHalf)}</strong> every six months</p>
              <p className="lend-note">
                {rs(interest)} of interest over {t.label} at {t.ytm.toFixed(2)}% a year, and my {rs(amount)} back at the end.
              </p>
            </>
          )
        ) : (
          <p className="lend-note error">Enter an amount of ₹1,000 or more.</p>
        )}
      </div>
      <p className="lend-foot">Today's government rates (CCIL, {asOf}), before tax. Bonds assumed bought near face value.</p>
    </div>
  );
}
