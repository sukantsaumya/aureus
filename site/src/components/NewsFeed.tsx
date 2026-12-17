import { useMemo, useState } from 'react';
import { couponFromName, impact, modifiedDuration } from '../lib/bond';
import type { CurvePoint } from '../lib/data';
import type { Lang } from '../lib/i18n';

export interface NewsItem {
  id: string;
  kind: 'official' | 'news';
  feed: string;
  title: string;
  url: string;
  publisher: string;
  published: string;
  summary: string;
  claim: { subject: string; yields: 'up' | 'down' | 'flat'; forecast?: boolean } | null;
  check: { date: string; prev_date: string; change_bp: number; verdict: 'matches' | 'small' | 'differs'; text: string } | null;
  flag: string | null;
  ai: {
    category: string;
    what_happened: string;
    why_it_matters: string;
    bond_effect: 'prices_up' | 'prices_down' | 'mixed' | 'unclear' | 'none';
    affected: string[];
    misreading: string;
  } | null;
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const rupees = (x: number) => `${x < 0 ? '−' : '+'}₹${inr.format(Math.abs(Math.round(x)))}`;
const when = {
  en: new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }),
  hi: new Intl.DateTimeFormat('hi-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }),
};

type Topic = 'all' | 'rbi' | 'moves' | 'gold' | 'rates';
type S = string;
const T = {
  en: {
    affected: { t_bills: 'T-bills', short_bonds: 'Short bonds', long_bonds: 'Long bonds', state_bonds: 'State bonds', gold_bonds: 'Gold bonds', fd_savers: 'FDs' } as Record<string, string>,
    topics: { all: 'All', rbi: 'RBI announcements', moves: 'Market moves', rates: 'Rates & inflation', gold: 'Gold bonds' } as Record<Topic, string>,
    claim: {
      up: 'Yields went up, so prices of bonds people already hold went down.',
      down: 'Yields went down, so prices of bonds people already hold went up.',
      flat: 'Little changed: prices of existing bonds barely moved.',
    } as Record<string, string>,
    verdict: { matches: 'Closing data agrees', small: 'Small move by the close', differs: 'Close went the other way' } as Record<string, string>,
    yourBond: 'What news means for your bond',
    pickHint: 'Pick a bond like yours. Each story below then shows what its yield move did to it.',
    bond: 'Bond',
    central: 'Central government',
    states: 'State governments',
    worth: 'Worth today (₹)',
    ifMoved: 'If its yield moved by…',
    duration: (d: S) => <>Its price moves about {d}% for each 1% change in yield (its <em>duration</em>). Held to maturity, you still get every coupon and the full face value: these moves matter only if you sell early.</>,
    stories: 'Stories',
    filter: 'Filter stories',
    none: 'No stories in this group this week.',
    news: 'News',
    checkDate: 'Check the date: ',
    why: 'Why it matters: ',
    misread: 'Easy to misread: ',
    official: 'An official RBI announcement. Follow the link for the full release.',
    headlineSays: 'Headline says',
    yieldsWent: (forecast: boolean | undefined, dir: React.ReactNode) => <> yields {forecast ? 'will likely go' : 'went'}{' '}<strong>{dir}</strong></>,
    dir: { up: 'up', down: 'down', flat: 'sideways' } as Record<string, string>,
    aboutPrices: ' (it talks about bond prices, which move the other way)',
    forYour: (sec: S, bp: S, amt: React.ReactNode, on: S) => <>{' '}For your {sec}, a {bp} bp move is about{' '}{amt} on {on}.</>,
    forecastNote: 'a forecast, so nothing to check yet',
    noData: 'no closing data for that day yet',
    mostAffected: 'Most affected',
    aiNote: (m: S) => `Explanation written by AI (${m}) from the headline and our data; numbers checked automatically.`,
  },
  hi: {
    affected: { t_bills: 'टी-बिल', short_bonds: 'छोटी अवधि के बॉन्ड', long_bonds: 'लंबी अवधि के बॉन्ड', state_bonds: 'राज्य बॉन्ड', gold_bonds: 'गोल्ड बॉन्ड', fd_savers: 'एफडी' } as Record<string, string>,
    topics: { all: 'सभी', rbi: 'आरबीआई की घोषणाएँ', moves: 'बाज़ार की चाल', rates: 'दरें और महँगाई', gold: 'गोल्ड बॉन्ड' } as Record<Topic, string>,
    claim: {
      up: 'यील्ड बढ़ी, इसलिए लोगों के पास पहले से मौजूद बॉन्ड की कीमतें गिरीं।',
      down: 'यील्ड घटी, इसलिए लोगों के पास पहले से मौजूद बॉन्ड की कीमतें बढ़ीं।',
      flat: 'ज़्यादा बदलाव नहीं: मौजूदा बॉन्ड की कीमतें लगभग नहीं हिलीं।',
    } as Record<string, string>,
    verdict: { matches: 'क्लोज़िंग डेटा सहमत है', small: 'क्लोज़िंग तक छोटी चाल', differs: 'क्लोज़िंग उल्टी दिशा में गई' } as Record<string, string>,
    yourBond: 'ख़बरों का आपके बॉन्ड पर क्या असर',
    pickHint: 'अपने जैसा कोई बॉन्ड चुनें। फिर नीचे हर ख़बर दिखाएगी कि उसकी यील्ड की चाल का इस पर क्या असर हुआ।',
    bond: 'बॉन्ड',
    central: 'केंद्र सरकार',
    states: 'राज्य सरकारें',
    worth: 'आज की क़ीमत (₹)',
    ifMoved: 'अगर इसकी यील्ड इतनी बदले…',
    duration: (d: S) => <>यील्ड में हर 1% बदलाव पर इसकी कीमत लगभग {d}% बदलती है (इसकी <em>ड्यूरेशन</em>)। मैच्योरिटी तक रखें तो आपको हर कूपन और पूरी फेस वैल्यू मिलती है: ये उतार-चढ़ाव तभी मायने रखते हैं जब आप जल्दी बेचें।</>,
    stories: 'ख़बरें',
    filter: 'ख़बरें छाँटें',
    none: 'इस हफ़्ते इस श्रेणी में कोई ख़बर नहीं।',
    news: 'ख़बर',
    checkDate: 'तारीख़ जाँचें: ',
    why: 'यह क्यों मायने रखता है: ',
    misread: 'ग़लत समझना आसान: ',
    official: 'आरबीआई की आधिकारिक घोषणा। पूरी जानकारी के लिए लिंक खोलें।',
    headlineSays: 'सुर्ख़ी कहती है',
    yieldsWent: (forecast: boolean | undefined, dir: React.ReactNode) => <> यील्ड{' '}<strong>{dir}</strong>{' '}{forecast ? 'जाने की संभावना है' : 'गई'}</>,
    dir: { up: 'ऊपर', down: 'नीचे', flat: 'सपाट' } as Record<string, string>,
    aboutPrices: ' (यह बॉन्ड की कीमतों की बात करती है, जो उल्टी दिशा में चलती हैं)',
    forYour: (sec: S, bp: S, amt: React.ReactNode, on: S) => <>{' '}आपके {sec} के लिए, {bp} bp की चाल {on} पर लगभग{' '}{amt} के बराबर है।</>,
    forecastNote: 'यह अनुमान है, इसलिए अभी जाँचने को कुछ नहीं',
    noData: 'उस दिन का क्लोज़िंग डेटा अभी नहीं आया',
    mostAffected: 'सबसे ज़्यादा असर',
    aiNote: (m: S) => `व्याख्या AI (${m}) ने सुर्ख़ी और हमारे डेटा से लिखी है; संख्याएँ अपने-आप जाँची गई हैं। यह व्याख्या फ़िलहाल अंग्रेज़ी में है।`,
  },
};
const TOPIC_ORDER: Topic[] = ['all', 'rbi', 'moves', 'rates', 'gold'];

function topic(i: NewsItem): Topic {
  if (i.kind === 'official') return 'rbi';
  if (/\bsgb\b|gold bond/i.test(i.title) || i.ai?.category === 'gold_bonds') return 'gold';
  if (i.claim || i.ai?.category === 'market_moves') return 'moves';
  return 'rates';
}

const VERDICT_CLS: Record<string, string> = { matches: 'ok', small: 'meh', differs: 'warn' };

export default function NewsFeed({ items, bonds, aiModel, lang = 'en' }: { items: NewsItem[]; bonds: CurvePoint[]; aiModel: string | null; lang?: Lang }) {
  const t = T[lang];
  // Headlines and AI explanations come from the daily pipeline in English; mark them so screen readers pronounce them right.
  const en = lang === 'hi' ? 'en' : undefined;
  const centre = bonds.filter((b) => b.issuer === 'Centre');
  const [pick, setPick] = useState(centre.find((b) => b.bucket.startsWith('9Y'))?.security ?? centre[0]?.security);
  const [amount, setAmount] = useState(100000);
  const [show, setShow] = useState<Topic>('all');

  const bond = bonds.find((b) => b.security === pick)!;
  const sb = useMemo(() => ({ coupon: couponFromName(bond.security), years: bond.years }), [bond]);
  const dur = modifiedDuration(sb, bond.ytm);
  const move = (bp: number) => impact(sb, bond.ytm, bp, amount);

  const shown = items.filter((i) => show === 'all' || topic(i) === show);

  return (
    <div className="news-layout">
      <aside className="card your-bond" aria-labelledby="yb-h">
        <h2 id="yb-h" style={{ fontSize: '1.1rem' }}>{t.yourBond}</h2>
        <p className="muted small">{t.pickHint}</p>
        <div className="field">
          <label htmlFor="yb-bond">{t.bond}</label>
          <select id="yb-bond" value={pick} onChange={(e) => setPick(e.target.value)}>
            <optgroup label={t.central}>
              {centre.map((b) => (
                <option key={b.security} value={b.security}>{b.security} · {b.ytm.toFixed(2)}%</option>
              ))}
            </optgroup>
            <optgroup label={t.states}>
              {bonds.filter((b) => b.issuer !== 'Centre').map((b) => (
                <option key={b.security} value={b.security}>{b.security} · {b.ytm.toFixed(2)}%</option>
              ))}
            </optgroup>
          </select>
        </div>
        <div className="field" style={{ marginTop: 10 }}>
          <label htmlFor="yb-amt">{t.worth}</label>
          <input id="yb-amt" type="number" min={1000} step={10000} value={amount} onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))} />
        </div>
        <table className="what-if" style={{ marginTop: 12 }}>
          <caption className="muted small" style={{ textAlign: 'left', paddingBottom: 6 }}>{t.ifMoved}</caption>
          <tbody>
            {[-50, -25, 25, 50].map((bp) => (
              <tr key={bp}>
                <th scope="row">{bp > 0 ? '+' : '−'}{Math.abs(bp / 100).toFixed(2)}%</th>
                <td className={move(bp) >= 0 ? 'pos' : 'neg'}>{rupees(move(bp))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted small" style={{ marginTop: 10, marginBottom: 0 }}>
          {t.duration(dur.toFixed(1))}
        </p>
      </aside>

      <section aria-label={t.stories}>
        <div className="segmented" role="group" aria-label={t.filter} style={{ marginBottom: 14, flexWrap: 'wrap' }}>
          {TOPIC_ORDER.map((k) => (
            <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)}>{t.topics[k]}</button>
          ))}
        </div>
        {shown.length === 0 && <p className="muted">{t.none}</p>}
        <ol className="stories">
          {shown.map((i) => (
            <li key={i.id} className="card story">
              <div className="story-meta small">
                <span className={`badge ${i.kind === 'official' ? 'badge-official' : ''}`}>{i.kind === 'official' ? 'RBI' : t.news}</span>
                <span lang={en}>{i.publisher}</span>
                <span aria-hidden="true">·</span>
                <time dateTime={i.published}>{when[lang].format(new Date(i.published))}</time>
              </div>
              <h3 className="story-title" lang={en}>
                <a href={i.url} rel="noopener nofollow" target="_blank">{i.title}</a>
              </h3>

              {i.flag && <div className="callout warn small" role="note"><strong>{t.checkDate}</strong><span lang={en}>{i.flag}</span></div>}

              {i.ai ? (
                <div className="explain">
                  <p lang={en}>{i.ai.what_happened}</p>
                  {i.ai.why_it_matters && <p><strong>{t.why}</strong><span lang={en}>{i.ai.why_it_matters}</span></p>}
                  {i.ai.misreading && <p className="muted"><strong>{t.misread}</strong><span lang={en}>{i.ai.misreading}</span></p>}
                </div>
              ) : i.claim ? (
                <div className="explain"><p>{t.claim[i.claim.yields]}</p></div>
              ) : i.kind === 'official' ? (
                <div className="explain"><p className="muted">{t.official}</p></div>
              ) : null}

              {i.claim && (
                <div className="claim small">
                  <span className="claim-label">{t.headlineSays}</span>{t.yieldsWent(i.claim.forecast, t.dir[i.claim.yields])}
                  {i.claim.subject === 'prices' && <span className="muted">{t.aboutPrices}</span>}
                  {i.check ? (
                    <div className="check">
                      <span className={`verdict ${VERDICT_CLS[i.check.verdict]}`}>{t.verdict[i.check.verdict]}</span>
                      <span lang={en}>{i.check.text}</span>
                      {Math.abs(i.check.change_bp) >= 0.5 && (
                        <span>
                          {t.forYour(
                            bond.security,
                            Math.abs(i.check.change_bp).toFixed(0),
                            <strong className={-i.check.change_bp >= 0 ? 'pos' : 'neg'}>{rupees(move(i.check.change_bp))}</strong>,
                            rupees(amount).slice(1),
                          )}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="muted"> · {i.claim.forecast ? t.forecastNote : t.noData}</span>
                  )}
                </div>
              )}

              {i.ai && i.ai.affected.length > 0 && (
                <ul className="chips" aria-label={t.mostAffected}>
                  {i.ai.affected.map((a) => <li key={a}>{t.affected[a] ?? a}</li>)}
                </ul>
              )}
              {i.ai && <p className="ai-note">{t.aiNote(aiModel ?? 'Gemini')}</p>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
