import { useEffect, useMemo, useState } from 'react';
import { evaluate, exitDates, maturity, projectPrice, RULE_CHANGE, type Holding, type Result } from '../lib/sgb';

type Point = [string, number];

interface Props {
  today: string; // date of the latest gold price
  goldToday: number; // IBJA 999, ₹ per gram
  daily: Point[]; // IBJA daily closes (recent)
  weekly: Point[]; // long history (ETF-scaled before IBJA starts)
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const rs = (x: number) => `${x < 0 ? '−' : ''}₹${inr.format(Math.abs(Math.round(x)))}`;
const pctf = (x: number, d = 1) => `${x < 0 ? '−' : ''}${Math.abs(x * 100).toFixed(d)}%`;
const dfmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const d = (iso: string) => dfmt.format(new Date(`${iso}T00:00:00Z`));

// New tax regime slabs (FY 2026-27): what each income range pays on its top rupee.
const SLABS: [number, string][] = [
  [0, 'Up to ₹4 lakh a year'],
  [5, '₹4–8 lakh'],
  [10, '₹8–12 lakh'],
  [15, '₹12–16 lakh'],
  [20, '₹16–20 lakh'],
  [25, '₹20–24 lakh'],
  [30, 'Over ₹24 lakh'],
];

/**
 * RBI's redemption price is the simple average of IBJA's 999 closing price over the
 * three business days before redemption. For past dates we estimate it from our
 * history (exact for IBJA days we have, approximate before that); for future dates
 * we project today's price at the growth rate you choose.
 */
function goldOn(when: string, daily: Point[], weekly: Point[]): { price: number; exact: boolean } | null {
  const before = daily.filter(([x]) => x < when).slice(-3);
  if (before.length === 3 && daily[0][0] < when) return { price: before.reduce((s, [, v]) => s + v, 0) / 3, exact: true };
  const w = weekly.filter(([x]) => x <= when);
  return w.length ? { price: w[w.length - 1][1], exact: false } : null;
}

interface State {
  mode: 'issue' | 'exchange';
  issueDate: string;
  issuePrice: number;
  grams: number;
  buyDate: string;
  buyPrice: number;
  exit: string;
  growth: number; // % a year, for future exits
  slab: number; // %
  priceOverride: string;
}

const DEFAULTS: State = {
  mode: 'issue',
  issueDate: '2020-12-31',
  issuePrice: 5000,
  grams: 10,
  buyDate: '2024-06-28',
  buyPrice: 7000,
  exit: '',
  growth: 0,
  slab: 20,
  priceOverride: '',
};

const KEYS: Record<keyof State, string> = {
  mode: 'm', issueDate: 'id', issuePrice: 'ip', grams: 'g', buyDate: 'bd', buyPrice: 'bp', exit: 'x', growth: 'gr', slab: 's', priceOverride: 'p',
};

function fromUrl(): Partial<State> {
  if (typeof window === 'undefined') return {};
  const q = new URLSearchParams(window.location.search);
  const out: Record<string, unknown> = {};
  for (const [k, short] of Object.entries(KEYS)) {
    const v = q.get(short);
    if (v === null) continue;
    out[k] = typeof DEFAULTS[k as keyof State] === 'number' ? Number(v) : v;
  }
  return out as Partial<State>;
}

export default function SgbCalculator({ today, goldToday, daily, weekly }: Props) {
  const [s, setS] = useState<State>(DEFAULTS);
  const [copied, setCopied] = useState(false);
  const set = <K extends keyof State>(k: K, v: State[K]) => setS((old) => ({ ...old, [k]: v }));

  useEffect(() => setS((old) => ({ ...old, ...fromUrl() })), []);
  useEffect(() => {
    const q = new URLSearchParams();
    for (const [k, short] of Object.entries(KEYS)) {
      const v = s[k as keyof State];
      if (v !== DEFAULTS[k as keyof State] && v !== '') q.set(short, String(v));
    }
    const url = `${window.location.pathname}${q.size ? `?${q}` : ''}`;
    window.history.replaceState(null, '', url);
  }, [s]);

  const holding: Holding = {
    issueDate: s.issueDate,
    issuePrice: s.issuePrice,
    grams: s.grams,
    boughtAtIssue: s.mode === 'issue',
    purchaseDate: s.mode === 'exchange' ? s.buyDate : undefined,
    purchasePrice: s.mode === 'exchange' ? s.buyPrice : undefined,
  };

  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(s.issueDate);
  const exits = validDate ? exitDates(holding).filter((x) => s.mode === 'issue' || x > s.buyDate) : [];
  const exit = exits.includes(s.exit) ? s.exit : exits.find((x) => x >= today) ?? exits[exits.length - 1] ?? '';

  /** Price for any exit date: typed-in override for the chosen one, else history or projection. */
  const priceFor = (when: string) => {
    if (when === exit && s.priceOverride) return { price: Number(s.priceOverride), source: 'yours' as const };
    if (when <= today) {
      const g = goldOn(when, daily, weekly);
      if (g) return { price: g.price, source: g.exact ? ('ibja' as const) : ('approx' as const) };
    }
    return { price: projectPrice(goldToday, today, when, s.growth / 100), source: 'projected' as const };
  };

  let result: Result | null = null;
  let error = '';
  try {
    if (!exit) throw new Error('Pick a valid issue date to see the exit dates.');
    result = evaluate(holding, exit, priceFor(exit).price, s.slab / 100);
  } catch (e) {
    error = (e as Error).message;
  }

  const table = useMemo(
    () =>
      exits.map((x) => {
        try {
          const r = evaluate(holding, x, priceFor(x).price, s.slab / 100);
          return { x, r, src: priceFor(x).source };
        } catch {
          return null;
        }
      }).filter(Boolean) as { x: string; r: Result; src: string }[],
    [JSON.stringify(s), exit],
  );

  const exitPrice = exit ? priceFor(exit) : null;
  const share = async () => {
    await navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <>
    <div className="grid calc-grid">
      <form className="card sgb-form" onSubmit={(e) => e.preventDefault()} aria-label="Your gold bond">
        <fieldset className="field">
          <legend>How did you get it?</legend>
          <div className="choice">
            <label>
              <input type="radio" name="mode" checked={s.mode === 'issue'} onChange={() => set('mode', 'issue')} />
              <span>From the RBI at issue<small>Bank, post office or broker, when the series opened</small></span>
            </label>
            <label>
              <input type="radio" name="mode" checked={s.mode === 'exchange'} onChange={() => set('mode', 'exchange')} />
              <span>On the stock exchange<small>Bought later from another investor on NSE/BSE</small></span>
            </label>
          </div>
        </fieldset>

        <div className="grid grid-2" style={{ gap: 12 }}>
          <div className="field">
            <label htmlFor="sg-id">Issue date</label>
            <input id="sg-id" type="date" value={s.issueDate} onChange={(e) => set('issueDate', e.target.value)} />
            <span className="hint">On your SGB statement or broker app</span>
          </div>
          <div className="field">
            <label htmlFor="sg-ip">Issue price (₹ per gram)</label>
            <input id="sg-ip" type="number" min={1} value={s.issuePrice} onChange={(e) => set('issuePrice', Number(e.target.value))} />
            <span className="hint">Interest is 2.5% a year of this</span>
          </div>
          <div className="field">
            <label htmlFor="sg-g">How many grams?</label>
            <input id="sg-g" type="number" min={1} step={1} value={s.grams} onChange={(e) => set('grams', Number(e.target.value))} />
          </div>
          <div className="field">
            <label htmlFor="sg-slab">Your yearly income</label>
            <select id="sg-slab" value={s.slab} onChange={(e) => set('slab', Number(e.target.value))}>
              {SLABS.map(([x, t]) => <option key={x} value={x}>{t} ({x}% tax)</option>)}
            </select>
            <span className="hint">Decides the tax on the interest (new tax regime)</span>
          </div>
          {s.mode === 'exchange' && (
            <>
              <div className="field">
                <label htmlFor="sg-bd">Date you bought</label>
                <input id="sg-bd" type="date" value={s.buyDate} onChange={(e) => set('buyDate', e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="sg-bp">Price you paid (₹ per gram)</label>
                <input id="sg-bp" type="number" min={1} value={s.buyPrice} onChange={(e) => set('buyPrice', Number(e.target.value))} />
              </div>
            </>
          )}
        </div>

        <div className="field" style={{ marginTop: 14 }}>
          <label htmlFor="sg-exit">When do you want to cash out?</label>
          <select id="sg-exit" value={exit} onChange={(e) => { set('exit', e.target.value); set('priceOverride', ''); }} disabled={!exits.length}>
            {exits.map((x) => (
              <option key={x} value={x}>{d(x)}{x === maturity(holding) ? ' (maturity)' : ''}{x < today ? ' (past)' : ''}</option>
            ))}
          </select>
          <span className="hint">The RBI buys bonds back only on these dates: every six months from year 5, or at the end of year 8.</span>
        </div>

        <details className="more">
          <summary>More options: gold price {exit && exit > today ? 'forecast' : 'used'}</summary>
        {exit && exit > today ? (
          <div className="field" style={{ marginTop: 8 }}>
            <label htmlFor="sg-gr">Gold growth until then: {s.growth > 0 ? '+' : ''}{s.growth}% a year</label>
            <input id="sg-gr" type="range" min={-10} max={15} step={1} value={s.growth} onChange={(e) => set('growth', Number(e.target.value))} />
            <span className="hint">
              From today's {rs(goldToday)}/g (IBJA, {d(today)}). Nobody knows this: try a few values. Gold has averaged about 15% a year over 10 years, and fell
              this year.
            </span>
          </div>
        ) : null}

        <div className="field" style={{ marginTop: 14 }}>
          <label htmlFor="sg-price">Redemption price (₹ per gram)</label>
          <input
            id="sg-price"
            type="number"
            min={1}
            placeholder={exitPrice ? String(Math.round(exitPrice.price)) : ''}
            value={s.priceOverride}
            onChange={(e) => set('priceOverride', e.target.value)}
          />
          <span className="hint">
            {exitPrice?.source === 'ibja' && 'Average of IBJA closing prices over the 3 business days before, which is how the RBI sets it. '}
            {exitPrice?.source === 'approx' && 'Estimated from our gold history; type the RBI’s published price for an exact answer. '}
            {exitPrice?.source === 'projected' && 'Projected from today’s price at the growth rate above. '}
            {exitPrice?.source === 'yours' && 'Using the price you typed. '}
            Leave blank to use ours.
          </span>
        </div>
        </details>
      </form>

      <section className="card calc-result" aria-live="polite" aria-label="Result">
        {error || !result ? (
          <p className="error">{error}</p>
        ) : (
          <>
            <p className="muted small" style={{ margin: 0 }}>You'd get back, after all tax</p>
            <div className="result-hero num">{rs(result.netReceived)}</div>
            <p className="result-sentence" style={{ marginTop: 8 }}>
              You put in {rs(result.invested)}. Cashing out on <strong>{d(exit)}</strong>, you'd {result.netProfit >= 0 ? 'gain' : 'lose'}{' '}
              <strong className={result.netProfit >= 0 ? 'pos' : 'neg'}>{rs(Math.abs(result.netProfit))}</strong>, like earning{' '}
              <strong>{isFinite(result.xirr) ? pctf(result.xirr) : '–'} a year</strong>.
            </p>

            <div className={`callout ${result.tax.contested ? 'warn' : result.tax.exempt ? 'info' : 'info'} small`} style={{ margin: '12px 0' }}>
              <p>
                {result.tax.contested ? (
                  <>
                    <strong>Heads up:</strong> experts disagree whether cashing out early is taxed. We've assumed it is (12.5%), so
                    the real answer can only be better. A tax adviser can confirm.
                  </>
                ) : (
                  <>
                    <strong>Tax on the gain: </strong>
                    {result.tax.rule}
                  </>
                )}
              </p>
            </div>

            <details className="more">
              <summary>How we got this number</summary>
            <table className="breakdown">
              <tbody>
                <tr><th scope="row">You invested</th><td>{rs(result.invested)}</td></tr>
                <tr><th scope="row">Interest received (2.5% a year)</th><td>{rs(result.interestGross)}</td></tr>
                <tr className="minus"><th scope="row">Tax on interest ({s.slab}% + cess)</th><td>{rs(-result.interestTax)}</td></tr>
                <tr><th scope="row">Redemption: {s.grams} g × {rs(result.redemptionPrice)}</th><td>{rs(result.redemptionValue)}</td></tr>
                <tr className="minus"><th scope="row">Tax on gain of {rs(result.capitalGain)}</th><td>{rs(-result.gainTax)}</td></tr>
                <tr className="total"><th scope="row">Total you get back</th><td>{rs(result.netReceived)}</td></tr>
              </tbody>
            </table>
            <p className="muted small" style={{ marginTop: 10 }}>
              Interest is paid every six months and has no TDS, so you must declare it in your tax return yourself.
              {exit < RULE_CHANGE && ' This exit was before 1 April 2026, so the old tax-free rule applies.'}
            </p>
            </details>
            <button type="button" className="link-button" onClick={share}>{copied ? 'Link copied' : 'Copy a link to this calculation'}</button>
          </>
        )}
      </section>
    </div>

      {table.length > 1 && (
        <section className="card section" aria-labelledby="sgb-all-h">
          <h2 id="sgb-all-h" style={{ fontSize: "1.3rem" }}>When is the best time to cash out?</h2>
          <p className="muted small">
            Same bond, same assumptions, after all tax. {s.mode === 'issue' && 'For subscribers, only holding to maturity keeps the gain tax-free under the 2026 rules.'}
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Cash out on</th><th>Gold / gram</th><th>Tax on gain</th><th>You get back</th><th>Like a yearly return of</th></tr>
              </thead>
              <tbody>
                {table.map(({ x, r, src }) => (
                  <tr key={x} aria-current={x === exit ? 'true' : undefined} className={x === exit ? 'current' : ''}>
                    <th scope="row">
                      <button type="button" className="link-button" style={{ margin: 0 }} onClick={() => { set('exit', x); set('priceOverride', ''); }}>
                        {d(x)}
                      </button>
                      {x === maturity(holding) && <span className="muted"> · maturity</span>}
                    </th>
                    <td>{rs(r.redemptionPrice)}{src === 'projected' ? '*' : src === 'approx' ? '~' : ''}</td>
                    <td>{r.gainTax ? rs(r.gainTax) : r.tax.exempt ? 'Tax-free' : '₹0'}</td>
                    <td>{rs(r.netReceived)}</td>
                    <td>{isFinite(r.xirr) ? pctf(r.xirr) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small" style={{ marginTop: 8, marginBottom: 0 }}>
            * projected at {s.growth}% a year from today. ~ estimated from our history.
          </p>
        </section>
      )}
    </>
  );
}
