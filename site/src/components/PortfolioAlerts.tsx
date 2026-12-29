import { useEffect, useState } from 'react';
import { addAlert, loadAlerts, removeAlert } from '../lib/account';
import { priceText } from '../lib/bondRows';
import { rupees } from '../lib/format';
import { href, type Lang } from '../lib/i18n';
import { ALERTS_ON } from '../lib/features';
import { finder, reached, reading, type Alert, type Holding, type Known, type PortfolioData } from '../lib/portfolio';
import { Field, Segmented } from './ui';

/** The bonds someone follows, and the emails they asked for. */
export default function PortfolioAlerts({ lang, data, list, saved, onUnfollow, asked }: { lang: Lang; data: PortfolioData; list: Holding[]; saved: string[]; onUnfollow: (isin: string) => void; asked: Known | null }) {
  const say = (en: string, h: string) => (lang === 'hi' ? h : en);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [what, setWhat] = useState(asked?.isin ?? 'yield10y');
  const [direction, setDirection] = useState<Alert['direction']>('above');
  const [level, setLevel] = useState('');
  const [problem, setProblem] = useState('');
  const refresh = () => loadAlerts().then(setAlerts);
  const oops = () => setProblem(say('That wasn’t saved. Check your connection and try again.', 'यह सेव नहीं हुआ। कनेक्शन देखकर फिर कोशिश करें।'));
  useEffect(() => { if (ALERTS_ON) refresh().catch(() => setProblem(say('Your alerts couldn’t be loaded. Reload the page to try again.', 'आपके अलर्ट नहीं खुले। पेज दोबारा लोड करें।'))); }, []);

  const find = finder(data.bonds);
  const bonds = [...new Map([asked, ...list.map((h) => find(h.code)), ...saved.map(find)].filter((b): b is Known => !!b).map((b) => [b.isin, b])).values()];
  const subject = (a: Pick<Alert, 'what' | 'isin'>) => (a.what === 'yield10y' ? say('10-year government yield', '10 साल की सरकारी यील्ड') : a.what === 'gold' ? say('Gold, per gram', 'सोना, प्रति ग्राम') : (find(a.isin!)?.[lang] ?? a.isin!));
  const show = (a: Pick<Alert, 'what'>, x: number) => (a.what === 'yield10y' ? `${x.toFixed(2)}%` : a.what === 'gold' ? rupees(x) : priceText(x));
  const draft: Pick<Alert, 'what' | 'isin'> = what === 'yield10y' || what === 'gold' ? { what, isin: null } : { what: 'bond', isin: what };
  const now = reading(draft, data);

  const add = async () => {
    const x = Number(level.replace(/[,%₹\s]/g, ''));
    if (!(x > 0)) return setProblem(say('Enter a level above 0.', '0 से बड़ा स्तर भरें।'));
    if (reached({ ...draft, direction, level: x }, data)) return setProblem(say(`It is already there: ${show(draft, now!)} today. Pick another level.`, `यह पहले ही वहाँ है: आज ${show(draft, now!)}। दूसरा स्तर चुनें।`));
    if (alerts.length >= 20) return setProblem(say('You can have up to 20 alerts. Remove one first.', 'ज़्यादा से ज़्यादा 20 अलर्ट रख सकते हैं। पहले एक हटाएँ।'));
    setProblem('');
    try { await addAlert({ ...draft, direction, level: x, lang }); setLevel(''); await refresh(); } catch { oops(); }
  };

  return (
    <div className={ALERTS_ON ? 'pf-two' : undefined}>
      {ALERTS_ON && <div>
        <h3>{say('Email me when…', 'मुझे ईमेल करें जब…')}</h3>
        <form className="pf-form" noValidate onSubmit={(e) => { e.preventDefault(); add(); }}>
          <Field label={say('Watch', 'किस पर नज़र')}>
            <select value={what} onChange={(e) => setWhat(e.target.value)}>
              <option value="yield10y">{subject({ what: 'yield10y', isin: null })}</option>
              <option value="gold">{subject({ what: 'gold', isin: null })}</option>
              {bonds.map((b) => <option key={b.isin} value={b.isin}>{b[lang]}</option>)}
            </select>
          </Field>
          <Segmented hideLabel label={say('Direction', 'दिशा')} value={direction} onChange={setDirection} options={[{ value: 'above', label: say('Rises to', 'बढ़कर पहुँचे') }, { value: 'below', label: say('Falls to', 'गिरकर पहुँचे') }]} />
          <Field label={say('Level', 'स्तर')} prefix={what === 'yield10y' ? undefined : '₹'} suffix={what === 'yield10y' ? '%' : undefined} hint={now == null ? undefined : say(`${show(draft, now)} at the last close`, `पिछले बंद पर ${show(draft, now)}`)} error={problem || undefined}>
            <input type="text" inputMode="decimal" autoComplete="off" value={level} onChange={(e) => setLevel(e.target.value)} />
          </Field>
          <button type="submit" className="btn btn-ghost">{say('Add alert', 'अलर्ट जोड़ें')}</button>
        </form>
        <p className="small muted">{say('Checked once a day, after the closing prices. Each alert is sent once.', 'दिन में एक बार, बंद कीमतें आने के बाद जाँच होती है। हर अलर्ट एक ही बार जाता है।')}</p>
      </div>}
      <div>
        {ALERTS_ON && <h3>{say('Your alerts', 'आपके अलर्ट')}</h3>}
        {!ALERTS_ON ? null : alerts.length ? (
          <ul className="pf-rows">{alerts.map((a) => (
            <li key={a.id}>
              <span>{subject(a)}<small>{a.direction === 'above' ? say('rises to', 'बढ़कर') : say('falls to', 'गिरकर')} {show(a, a.level)}{a.sent_at ? say(', sent', ', भेजा गया') : ''}</small></span>
              <button type="button" className="link-button" onClick={() => removeAlert(a.id).then(refresh).catch(oops)}>{say('Remove', 'हटाएँ')}<span className="visually-hidden"> {subject(a)} {show(a, a.level)}</span></button>
            </li>
          ))}</ul>
        ) : <p className="muted">{say('None yet.', 'अभी कोई नहीं।')}</p>}
        <h3>{say('Bonds you follow', 'आप जो बॉन्ड फ़ॉलो करते हैं')}</h3>
        {saved.length ? (
          <ul className="pf-rows">{saved.map((isin) => { const b = find(isin); return (
            <li key={isin}>
              <span>{b ? <a href={href(lang, `/india/bonds/${isin}`)}>{b[lang]}</a> : isin}<small>{b ? priceText(b.price) : say('No longer listed', 'अब सूची में नहीं')}</small></span>
              <button type="button" className="link-button" onClick={() => onUnfollow(isin)}>{say('Remove', 'हटाएँ')}<span className="visually-hidden"> {b?.[lang] ?? isin}</span></button>
            </li>); })}</ul>
        ) : <p className="muted">{say('None yet. On any bond’s page, choose “Add to my portfolio”.', 'अभी कोई नहीं। किसी भी बॉन्ड के पेज पर “मेरे पोर्टफ़ोलियो में जोड़ें” चुनें।')}</p>}
      </div>
    </div>
  );
}
