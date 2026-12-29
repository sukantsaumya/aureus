import { useEffect, useMemo, useRef, useState } from 'react';
import { deleteAccount, hasAccounts, keepHere, loadHoldings, loadSaved, readHere, saveBond, saveHoldings, unsaveBond, whoIsIn, backend } from '../lib/account';
import { priceText } from '../lib/bondRows';
import { date, fracPct, rupees } from '../lib/format';
import { href, type Lang } from '../lib/i18n';
import { ImportProblem, readHoldings, type ImportError, type Imported } from '../lib/importHoldings';
import { finder, summarise, type Group, type Holding, type Known, type PortfolioData } from '../lib/portfolio';
import { ALERTS_ON } from '../lib/features';
import AccountForm from './AccountForm';
import PortfolioAlerts from './PortfolioAlerts';
import { BigNumber, Button, Certificate, Field, Notice, Segmented } from './ui';
import './Portfolio.css';

const GROUPS: Record<Group, { en: string; hi: string }> = {
  gov: { en: 'Government bonds', hi: 'सरकारी बॉन्ड' },
  company: { en: 'Company and PSU bonds', hi: 'कंपनी और पीएसयू बॉन्ड' },
  gold: { en: 'Gold bonds', hi: 'गोल्ड बॉन्ड' },
  funds: { en: 'ETFs and funds', hi: 'ईटीएफ़ और फ़ंड' },
  shares: { en: 'Shares', hi: 'शेयर' },
  other: { en: 'Other', hi: 'अन्य' },
};

const WRONG: Record<ImportError, { en: string; hi: string }> = {
  'not-table': { en: 'We couldn’t find a list of holdings in that file. Download the holdings report as Excel or CSV (not PDF) and choose it again.', hi: 'इस फ़ाइल में होल्डिंग की सूची नहीं मिली। होल्डिंग रिपोर्ट Excel या CSV में डाउनलोड करें (PDF नहीं) और फिर चुनें।' },
  'old-excel': { en: 'That Excel file is locked with a password or in an old format. Open it, save it as .xlsx without a password, and choose it again.', hi: 'यह Excel फ़ाइल पासवर्ड से बंद है या पुराने फ़ॉर्मेट में है। इसे खोलकर बिना पासवर्ड .xlsx में सेव करें और फिर चुनें।' },
  'too-big': { en: 'That file is too big. A holdings report is usually well under 5 MB.', hi: 'यह फ़ाइल बहुत बड़ी है। होल्डिंग रिपोर्ट आम तौर पर 5 MB से काफ़ी छोटी होती है।' },
  empty: { en: 'That file has the right columns but no holdings in it. Check the date you chose when downloading it.', hi: 'फ़ाइल में कॉलम सही हैं, पर कोई होल्डिंग नहीं है। डाउनलोड करते समय चुनी तारीख़ देखें।' },
  broken: { en: 'We couldn’t open that file. Download it again, or save it as CSV and choose that.', hi: 'यह फ़ाइल नहीं खुली। इसे दोबारा डाउनलोड करें, या CSV में सेव करके चुनें।' },
};

const HOW: Record<'zerodha' | 'groww' | 'other', { label: string; hiLabel?: string; en: string[]; hi: string[] }> = {
  zerodha: {
    label: 'Zerodha',
    en: ['Open Console (console.zerodha.com) and sign in.', 'Go to Portfolio, then Holdings.', 'Choose XLSX beside Download.'],
    hi: ['Console (console.zerodha.com) खोलें और साइन इन करें।', 'Portfolio, फिर Holdings पर जाएँ।', 'Download के पास XLSX चुनें।'],
  },
  groww: {
    label: 'Groww',
    en: ['Open Groww and go to your profile, then Reports.', 'Under Holdings, choose the stocks holding statement.', 'Download it. If you get a choice, pick Excel, not PDF.'],
    hi: ['Groww खोलें, प्रोफ़ाइल और फिर Reports पर जाएँ।', 'Holdings में stocks holding statement चुनें।', 'डाउनलोड करें। विकल्प मिले तो Excel चुनें, PDF नहीं।'],
  },
  other: {
    label: 'Another broker', hiLabel: 'दूसरा ब्रोकर',
    en: ['Find the holdings report in your broker’s app or website.', 'Download it as Excel (.xlsx) or CSV.', 'It needs a column for the ISIN or symbol, and one for the quantity.'],
    hi: ['अपने ब्रोकर के ऐप या वेबसाइट पर होल्डिंग रिपोर्ट खोजें।', 'उसे Excel (.xlsx) या CSV में डाउनलोड करें।', 'उसमें ISIN या सिंबल, और मात्रा का कॉलम होना चाहिए।'],
  },
};

const fresh = (x: Imported): Holding => ({ ...x, matures: null });
/** Adds `more` to a list; units of the same thing are added up, at the average cost of both. */
export function combine(list: Holding[], more: Holding[]): Holding[] {
  const all = new Map(list.map((h) => [h.code, h]));
  for (const h of more) {
    const old = all.get(h.code);
    if (!old) { all.set(h.code, h); continue; }
    const units = old.units + h.units;
    all.set(h.code, { ...old, units, avg: old.avg != null && h.avg != null ? (old.avg * old.units + h.avg * h.units) / units : null, last: h.last ?? old.last });
  }
  return [...all.values()];
}

export default function Portfolio({ lang }: { lang: Lang }) {
  const hi = lang === 'hi';
  const say = (en: string, h: string) => (hi ? h : en);
  const [data, setData] = useState<PortfolioData | null>(null);
  const [failed, setFailed] = useState(false);
  const [list, setList] = useState<Holding[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [email, setEmail] = useState<string | null>(null);
  const [offline, setOffline] = useState(false); // signed in or not, the accounts host didn't answer
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState('');
  const [waiting, setWaiting] = useState<{ name: string; items: Holding[] } | null>(null);
  const [how, setHow] = useState<keyof typeof HOW>('zerodha');
  const [notice, setNotice] = useState('');
  const [asked, setAsked] = useState(''); // ?bond=, from a bond's own page
  const file = useRef<HTMLInputElement>(null);
  const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10); // the date in India

  /** After signing in: the saved list, plus anything on this device that isn't in it yet. */
  const enter = async (who: string) => {
    setEmail(who);
    try {
      const [mine, bonds] = await Promise.all([loadHoldings(), loadSaved()]);
      const have = new Set(mine.map((h) => h.code));
      const here = readHere().filter((h) => !have.has(h.code));
      const both = [...mine, ...here];
      if (here.length) await saveHoldings(both, mine);
      keepHere([]);
      setList(both); setSaved(bonds); setOffline(false);
    } catch { setOffline(true); setList(readHere()); }
  };

  useEffect(() => {
    fetch('/data/portfolio.json').then((r) => (r.ok ? r.json() : Promise.reject())).then(setData).catch(() => setFailed(true));
    setAsked(new URLSearchParams(location.search).get('bond') ?? '');
    setList(readHere());
    whoIsIn().then(async (who) => { if (who) await enter(who); }).catch(() => {}).finally(() => setReady(true));
  }, []);

  /** Shows the new list at once and keeps it; puts the old one back if it can't be saved. */
  const change = async (next: Holding[]) => {
    const before = list;
    setList(next);
    setNotice('');
    if (!email || offline) return keepHere(next);
    try { await saveHoldings(next, before); } catch {
      setList(before);
      setNotice(say('That change wasn’t saved. Check your connection and try again.', 'यह बदलाव सेव नहीं हुआ। कनेक्शन देखकर फिर कोशिश करें।'));
    }
  };

  const choose = async (f: File | undefined) => {
    if (!f) return;
    setProblem(''); setWaiting(null);
    try {
      const items = (await readHoldings(f)).slice(0, 500).map(fresh);
      if (list.length) setWaiting({ name: f.name, items });
      else await change(items);
    } catch (e) {
      setProblem(WRONG[e instanceof ImportProblem ? e.why : 'broken'][lang]);
    }
    if (file.current) file.current.value = '';
  };

  const sum = useMemo(() => (data && list.length ? summarise(list, data, today) : null), [data, list, today]);
  const find = useMemo(() => (data ? finder(data.bonds) : () => null), [data]);
  const nameOf = (h: Holding, b: Known | null) => (b ? b[lang] : h.name);
  const follow = async (isin: string, on: boolean) => {
    const before = saved;
    setSaved(on ? [...saved, isin] : saved.filter((x) => x !== isin));
    try { await (on ? saveBond(isin) : unsaveBond(isin)); } catch { setSaved(before); setNotice(say('That change wasn’t saved. Check your connection and try again.', 'यह बदलाव सेव नहीं हुआ। कनेक्शन देखकर फिर कोशिश करें।')); }
  };

  const picker = (
    <div className="pf-pick">
      <input ref={file} id="pf-file" className="visually-hidden" type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => choose(e.target.files?.[0])} />
      <label className={`btn ${list.length ? 'btn-ghost' : 'btn-primary'}`} htmlFor="pf-file">{list.length ? say('Import another file', 'दूसरी फ़ाइल लाएँ') : say('Choose your holdings file', 'अपनी होल्डिंग फ़ाइल चुनें')}</label>
      <p className="small muted">{say('Excel or CSV. The file is read in your browser and never uploaded.', 'Excel या CSV। फ़ाइल आपके ब्राउज़र में ही पढ़ी जाती है, कहीं अपलोड नहीं होती।')}{email ? say(' The list in it is saved to your account.', ' उसमें से सूची आपके खाते में सेव होती है।') : ''}</p>
      {problem && <p className="error" role="alert">{problem}</p>}
    </div>
  );
  const steps = (
    <div className="pf-how">
      <Segmented label={say('Where do you invest?', 'आप कहाँ निवेश करते हैं?')} value={how} onChange={setHow} options={(Object.keys(HOW) as (keyof typeof HOW)[]).map((k) => ({ value: k, label: (hi && HOW[k].hiLabel) || HOW[k].label }))} />
      <ol className="steps">{HOW[how][lang].map((s) => <li key={s}><p>{s}</p></li>)}</ol>
    </div>
  );

  if (failed) return <Notice tone="warn" title={say('This page couldn’t load today’s prices.', 'आज की कीमतें नहीं खुलीं।')}>{say('Check your connection, then reload the page.', 'कनेक्शन देखें, फिर पेज दोबारा लोड करें।')}</Notice>;

  const askedBond = asked ? find(asked) : null;
  const old = sum?.lines.filter((l) => l.bond && !l.over && data && Date.parse(data.asof) - Date.parse(l.bond.traded) > 14 * 86_400_000) ?? [];
  const undated = sum?.lines.filter((l) => l.bond && !l.due && !l.over && (l.bond.kind === 'gsec' || l.bond.kind === 'sdl')) ?? [];

  return (
    <div className="pf">
      <div aria-live="polite">{notice && <Notice tone="warn">{notice}</Notice>}
        {offline && <Notice tone="warn" title={say('Your account can’t be reached right now.', 'अभी आपका खाता नहीं खुल रहा।')}>{say('Your saved list is safe. You can still import a file; it will stay on this device for now.', 'आपकी सेव की गई सूची सुरक्षित है। आप फ़ाइल ला सकते हैं; वह अभी इसी डिवाइस पर रहेगी।')}</Notice>}
      </div>

      <Certificate label={say('Your holdings', 'आपकी होल्डिंग')} foot={sum && data ? !sum.lines.some((l) => l.bond) ? say('Prices: from the file you imported', 'कीमतें: आपकी लाई हुई फ़ाइल से') : say(`Bond prices: NSE, up to ${date(data.asof)}`, `बॉन्ड की कीमतें: NSE, ${date(data.asof, 'hi')} तक`) : undefined}>
        {sum ? (
          <div className="pf-face">
            <BigNumber center label={say('Worth today, before tax', 'आज की कीमत, टैक्स से पहले')} value={rupees(sum.value)}
              note={sum.missing ? say(`Leaves out ${sum.missing} with no known price.`, `इसमें ${sum.missing} होल्डिंग शामिल नहीं, जिनकी कीमत पता नहीं।`) : undefined} />
            <dl className="pf-lines">
              {sum.lines.some((l) => l.bond) && <div><dt>{say('Interest from bonds, a year', 'बॉन्ड से सालाना ब्याज')}</dt><dd>{sum.yearly ? rupees(sum.yearly) : '–'}</dd></div>}
              {sum.cost > 0 && <div><dt>{sum.gain >= 0 ? say('Up since you bought', 'ख़रीद के बाद बढ़त') : say('Down since you bought', 'ख़रीद के बाद गिरावट')}</dt><dd>{rupees(Math.abs(sum.gain))} <small>{fracPct(Math.abs(sum.gain) / sum.cost)}</small></dd></div>}
              <div><dt>{say('Holdings', 'होल्डिंग')}</dt><dd>{list.length}</dd></div>
            </dl>
          </div>
        ) : !ready || (!data && list.length) ? <p className="muted pf-wait">{say('Opening your list…', 'आपकी सूची खुल रही है…')}</p> : <div className="pf-start">{steps}{picker}</div>}
      </Certificate>

      {waiting && (
        <div className="card pf-choice" role="group" aria-label={waiting.name}>
          <p><strong>{say(`${waiting.items.length} holdings found in ${waiting.name}.`, `${waiting.name} में ${waiting.items.length} होल्डिंग मिलीं।`)}</strong> {say('What should we do with your current list?', 'मौजूदा सूची का क्या करें?')}</p>
          <div className="btn-row">
            <Button onClick={() => { change(waiting.items.map((h) => ({ ...h, matures: list.find((x) => x.code === h.code)?.matures ?? null }))); setWaiting(null); }}>{say('Replace it', 'नई सूची रखें')}</Button>
            <Button variant="ghost" onClick={() => { change(combine(list, waiting.items)); setWaiting(null); }}>{say('Add to it', 'इसमें जोड़ें')}</Button>
            <Button variant="ghost" onClick={() => setWaiting(null)}>{say('Keep it as it is', 'जैसी है रहने दें')}</Button>
          </div>
        </div>
      )}

      {askedBond && (
        <section className="card" aria-labelledby="pf-asked">
          <h2 id="pf-asked" className="pf-h3">{askedBond[lang]}</h2>
          <AddOne key={askedBond.isin} lang={lang} bond={askedBond} onAdd={(h) => { change(combine(list, [h])); setAsked(''); }} />
          {email && !offline && <p><button type="button" className="link-button" onClick={() => follow(askedBond.isin, !saved.includes(askedBond.isin))}>{saved.includes(askedBond.isin) ? say('Stop following this bond', 'इस बॉन्ड को फ़ॉलो करना बंद करें') : say('Follow it without owning it', 'बिना ख़रीदे फ़ॉलो करें')}</button></p>}
        </section>
      )}

      {sum && (
        <>
          <section aria-labelledby="pf-split">
            <h2 id="pf-split">{say('Where your money is', 'आपका पैसा कहाँ है')}</h2>
            <ul className="pf-bars">
              {sum.groups.map((g) => (
                <li key={g.group}>
                  <span>{GROUPS[g.group][lang]}</span><span className="num">{rupees(g.value)} · {fracPct(g.share, 0)}</span>
                  <span className="pf-bar" aria-hidden="true"><i style={{ width: `${Math.max(1, g.share * 100)}%` }} /></span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="pf-know">
            <h2 id="pf-know">{say('Worth knowing', 'जानने लायक')}</h2>
            <ul className="pf-facts">
              {sum.biggest && <li>{say(`${sum.biggest.issuer} is your largest company lender: ${fracPct(sum.biggest.share, 0)} of everything here. Unlike a bank deposit, company bonds have no deposit insurance.`, `कंपनी बॉन्ड में सबसे ज़्यादा पैसा ${sum.biggest.issuer} के पास है: कुल का ${fracPct(sum.biggest.share, 0)}। बैंक जमा की तरह कंपनी बॉन्ड पर जमा बीमा नहीं होता।`)}</li>}
              {sum.yearly > 0 && <li>{say(`Your bonds pay about ${rupees(sum.yearly / 12)} a month on average. The money arrives on each bond’s own dates, not monthly.`, `आपके बॉन्ड औसतन महीने के करीब ${rupees(sum.yearly / 12)} देते हैं। पैसा हर बॉन्ड की अपनी तारीख़ पर आता है, हर महीने नहीं।`)}</li>}
              {sum.lines.some((l) => l.bond?.kind === 'sgb') && <li>{say('Gold bonds also pay 2.5% a year on their issue price. NSE doesn’t publish that price, so the interest isn’t in the total. ', 'गोल्ड बॉन्ड अपनी जारी कीमत पर सालाना 2.5% भी देते हैं। NSE वह कीमत नहीं बताता, इसलिए यह ब्याज जोड़ में नहीं है। ')}<a href={href(lang, '/india/gold-bond')}>{say('Work yours out', 'अपना हिसाब लगाएँ')}</a></li>}
              {old.length > 0 && <li>{say(`${old.length} of your bonds last traded over two weeks ago, so the price shown may not be what you’d get today.`, `आपके ${old.length} बॉन्ड दो हफ़्ते से ज़्यादा पहले बिके थे, इसलिए आज कीमत अलग मिल सकती है।`)}</li>}
              {sum.lines.some((l) => l.over) && <li>{say('Some of your bonds have matured or were due by now. Check that the money has reached your bank account.', 'आपके कुछ बॉन्ड की अवधि पूरी हो चुकी है। देख लें कि पैसा आपके बैंक खाते में आ गया है।')}</li>}
              <li>{say('These are sums, not advice. They don’t say whether to buy or sell anything.', 'यह सिर्फ़ हिसाब है, सलाह नहीं। यह कुछ ख़रीदने या बेचने को नहीं कहता।')}</li>
            </ul>
          </section>

          {(sum.ladder.length > 0 || sum.payments.length > 0) && (
            <section aria-labelledby="pf-when">
              <h2 id="pf-when">{say('When the money comes back', 'पैसा कब वापस आएगा')}</h2>
              <div className="pf-two">
                <div>
                  <h3>{say('Bonds maturing, by year', 'किस साल कितने बॉन्ड पूरे होंगे')}</h3>
                  <dl className="pf-lines">{sum.ladder.map((y) => <div key={y.year}><dt>{y.year}</dt><dd>{rupees(y.amount)}</dd></div>)}</dl>
                </div>
                <div>
                  <h3>{say('Payments in the next 12 months', 'अगले 12 महीनों के भुगतान')}</h3>
                  {sum.payments.length > 0 && <dl className="pf-lines">{sum.payments.map((p, i) => { const l = sum.lines.find((x) => x.h.code === p.code)!; return <div key={i}><dt>{date(p.date, lang)}<small>{nameOf(l.h, l.bond)}{p.final ? say(', matures', ', मैच्योरिटी') : ''}</small></dt><dd>{rupees(p.amount)}</dd></div>; })}</dl>}
                  {undated.length > 0 && <p className="small muted">{say(`NSE gives only the maturity year for ${undated.length} of your government bonds. Enter the full date in the list below (it is on your broker’s page for the bond) to see payment dates.`, `NSE आपके ${undated.length} सरकारी बॉन्ड का सिर्फ़ मैच्योरिटी साल बताता है। भुगतान की तारीख़ें देखने के लिए नीचे सूची में पूरी तारीख़ भरें (वह ब्रोकर के पेज पर मिलेगी)।`)}</p>}
                  {!sum.payments.length && !undated.length && <p className="muted">{say('None that we have exact dates for.', 'ऐसा कोई नहीं जिसकी पक्की तारीख़ पता हो।')}</p>}
                </div>
              </div>
            </section>
          )}

          <section aria-labelledby="pf-list">
            <h2 id="pf-list">{say('Your list', 'आपकी सूची')}</h2>
            <ul className="pf-list">
              {[...sum.lines].sort((a, b) => (b.value ?? 0) - (a.value ?? 0)).map((l) => (
                <li key={l.h.code}>
                  <div className="pf-name">
                    {l.bond ? <a href={href(lang, `/india/bonds/${l.bond.isin}`)}>{l.bond[lang]}</a> : <strong>{l.h.name}</strong>}
                    <small>{l.h.units.toLocaleString('en-IN')} × {l.price == null ? say('no price', 'कीमत नहीं') : priceText(l.price)}{l.bond ? '' : l.price == null ? '' : say(', from your file', ', आपकी फ़ाइल से')}</small>
                  </div>
                  <div className="pf-figure"><strong className="num">{l.value == null ? '–' : rupees(l.value)}</strong>{l.gain != null && <small className={l.gain >= 0 ? 'pos' : 'neg'}>{l.gain >= 0 ? '+' : '−'}{rupees(Math.abs(l.gain))}</small>}</div>
                  <div className="pf-do">
                    {l.bond && !l.bond.exact && (l.bond.kind === 'gsec' || l.bond.kind === 'sdl') && (
                      <label className="small">{say('Matures on', 'मैच्योरिटी')} <input type="date" defaultValue={l.h.matures ?? ''} min={`${l.bond.maturity.slice(0, 4)}-01-01`} max={`${l.bond.maturity.slice(0, 4)}-12-31`}
                        onBlur={(e) => { const v = e.target.value || null; if (v !== l.h.matures && e.target.validity.valid) change(list.map((h) => (h.code === l.h.code ? { ...h, matures: v } : h))); }} /></label>
                    )}
                    <button type="button" className="link-button" onClick={() => change(list.filter((h) => h.code !== l.h.code))}>{say('Remove', 'हटाएँ')}<span className="visually-hidden"> {nameOf(l.h, l.bond)}</span></button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="pf-again">{picker}</div>
          </section>
        </>
      )}

      {data && !askedBond && ready && (
        <details className="more pf-hand">
          <summary>{say('Add a bond by hand', 'बॉन्ड ख़ुद जोड़ें')}</summary>
          <AddOne lang={lang} bonds={data.bonds} onAdd={(h) => change(combine(list, [h]))} />
        </details>
      )}

      {hasAccounts && ready && (
        <section aria-labelledby="pf-account">
          <h2 id="pf-account">{email ? say('Your account', 'आपका खाता') : say('Keep it on all your devices', 'अपने सभी डिवाइस पर रखें')}</h2>
          {email ? (
            <>
              {!offline && data && <PortfolioAlerts lang={lang} data={data} list={list} saved={saved} onUnfollow={(isin) => follow(isin, false)} asked={askedBond} />}
              <AccountEnd lang={lang} email={email} onOut={() => { setEmail(null); setList([]); setSaved([]); keepHere([]); }} />
            </>
          ) : (
            <>
              <p>{ALERTS_ON ? say('Right now your list is kept only in this browser. With a free account you can open it anywhere, follow bonds and get an email when a rate or price reaches a level you choose.', 'अभी आपकी सूची सिर्फ़ इसी ब्राउज़र में है। मुफ़्त खाते से आप इसे कहीं भी खोल सकते हैं, बॉन्ड फ़ॉलो कर सकते हैं और तय दर या कीमत आने पर ईमेल पा सकते हैं।') : say('Right now your list is kept only in this browser. With a free account you can open it anywhere and follow bonds you don’t own.', 'अभी आपकी सूची सिर्फ़ इसी ब्राउज़र में है। मुफ़्त खाते से आप इसे कहीं भी खोल सकते हैं और बिना ख़रीदे बॉन्ड फ़ॉलो कर सकते हैं।')}</p>
              <AccountForm lang={lang} onIn={enter} />
            </>
          )}
        </section>
      )}
    </div>
  );
}

/** One bond typed in: which one, how many, and what was paid. */
function AddOne({ lang, bonds, bond, onAdd }: { lang: Lang; bonds?: Known[]; bond?: Known; onAdd: (h: Holding) => void }) {
  const say = (en: string, h: string) => (lang === 'hi' ? h : en);
  const [text, setText] = useState('');
  const [units, setUnits] = useState('');
  const [paid, setPaid] = useState('');
  const [tried, setTried] = useState(false);
  const picked = bond ?? bonds?.find((b) => b.isin === text.trim().toUpperCase() || b.symbol === text.trim().toUpperCase() || b[lang] === text);
  const n = Number(units);
  const cost = Number(paid.replace(/[,₹\s]/g, ''));
  const matches = useMemo(() => {
    const q = text.toLowerCase().trim();
    return !bonds || q.length < 2 ? [] : bonds.filter((b) => `${b[lang]} ${b.en} ${b.symbol} ${b.isin}`.toLowerCase().includes(q)).slice(0, 30);
  }, [text, bonds, lang]);
  return (
    <form className="pf-add" noValidate onSubmit={(e) => {
      e.preventDefault();
      setTried(true);
      if (!picked || !(n > 0) || !(cost >= 0)) return;
      onAdd({ code: picked.isin, name: picked.en, units: n, avg: cost || null, last: null, matures: null });
      setText(''); setUnits(''); setPaid(''); setTried(false);
    }}>
      {!bond && (
        <>
          <Field label={say('Bond', 'बॉन्ड')} hint={say('Name, symbol or ISIN', 'नाम, सिंबल या ISIN')} error={tried && !picked ? say('Choose a bond from the list.', 'सूची से बॉन्ड चुनें।') : undefined}>
            <input type="text" list="pf-bonds" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          <datalist id="pf-bonds">{matches.map((b) => <option key={b.isin} value={b[lang]}>{b.symbol}</option>)}</datalist>
        </>
      )}
      <Field label={say('How many units', 'कितनी यूनिट')} error={tried && !(n > 0) ? say('Enter a number above 0.', '0 से बड़ी संख्या भरें।') : undefined}>
        <input type="text" inputMode="decimal" autoComplete="off" value={units} onChange={(e) => setUnits(e.target.value)} />
      </Field>
      <Field label={say('Price you paid, per unit', 'ख़रीद कीमत, प्रति यूनिट')} aside={say('optional', 'वैकल्पिक')} prefix="₹" error={tried && !(cost >= 0) ? say('Enter a price such as 99.50.', '99.50 जैसी कीमत भरें।') : undefined}>
        <input type="text" inputMode="decimal" autoComplete="off" value={paid} onChange={(e) => setPaid(e.target.value)} />
      </Field>
      <button type="submit" className="btn btn-ghost">{say('Add this bond', 'बॉन्ड जोड़ें')}</button>
    </form>
  );
}

function AccountEnd({ lang, email, onOut }: { lang: Lang; email: string; onOut: () => void }) {
  const say = (en: string, h: string) => (lang === 'hi' ? h : en);
  const [sure, setSure] = useState(false);
  const [state, setState] = useState<'' | 'busy' | 'failed'>('');
  return (
    <div className="pf-end">
      <p className="muted">{say(`Signed in as ${email}`, `${email} से साइन इन हैं`)}</p>
      <div className="btn-row">
        <Button variant="ghost" onClick={async () => { await backend().auth.signOut(); onOut(); }}>{say('Sign out', 'साइन आउट करें')}</Button>
        {!sure && <button type="button" className="link-button" onClick={() => setSure(true)}>{say('Delete my account', 'मेरा खाता मिटाएँ')}</button>}
      </div>
      {sure && (
        <div className="callout warn" role="group">
          <strong>{say('Delete your account?', 'खाता मिटा दें?')} </strong>
          {say('Your holdings and everything else you saved go with it. This can’t be undone.', 'आपकी होल्डिंग और सेव की गई बाकी चीज़ें भी मिट जाएँगी। यह वापस नहीं हो सकता।')}
          <div className="btn-row">
            <Button disabled={state === 'busy'} onClick={async () => { setState('busy'); if (await deleteAccount().catch(() => false)) onOut(); else setState('failed'); }}>{say('Delete account', 'खाता मिटाएँ')}</Button>
            <Button variant="ghost" onClick={() => { setSure(false); setState(''); }}>{say('Keep my account', 'खाता रखें')}</Button>
          </div>
          {state === 'failed' && <p className="error" role="alert">{say('Your account wasn’t deleted. Try again in a minute.', 'खाता नहीं मिटा। एक मिनट बाद फिर कोशिश करें।')}</p>}
        </div>
      )}
    </div>
  );
}
