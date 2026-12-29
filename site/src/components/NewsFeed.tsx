import { useMemo, useState, type ReactNode } from 'react';
import { couponFromName, impact, modifiedDuration } from '../lib/bond';
import type { CurvePoint, Point } from '../lib/data';
import { date, pct, tenor } from '../lib/format';
import type { Lang } from '../lib/i18n';
import { effect, fold, pickLeads, topic, weekMove, TOPICS, type NewsItem, type Story, type Topic } from '../lib/news';
import { BigNumber, Certificate, Field, MoneyInput } from './ui';

export type { NewsItem };

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const plain = (x: number) => `₹${inr.format(Math.round(x))}`;
const rupees = (x: number) => (Math.round(x) === 0 ? '₹0' : `${x < 0 ? '−' : '+'}${plain(Math.abs(x))}`);
const points = (bp: number) => pct(Math.abs(bp) / 100);
const when = {
  en: new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }),
  hi: new Intl.DateTimeFormat('hi-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }),
};
const MIN = 1000;

type S = string;
const T = {
  en: {
    affected: { t_bills: 'T-bills', short_bonds: 'Short bonds', long_bonds: 'Long bonds', state_bonds: 'State bonds', gold_bonds: 'Gold bonds', fd_savers: 'FDs' } as Record<string, string>,
    topics: { moves: 'Bond market moves', rates: 'Interest rates and inflation', sales: 'New T-bills and bonds on sale', gold: 'Gold bonds', rbi: 'RBI announcements' } as Record<Topic, string>,
    effect: { up: 'Pushes bond prices up', down: 'Pushes bond prices down', mixed: 'Mixed for bond prices', none: 'No clear effect on prices' },
    claim: {
      up: 'Yields went up, so prices of bonds people already hold went down.',
      down: 'Yields went down, so prices of bonds people already hold went up.',
      flat: 'Little changed: prices of existing bonds barely moved.',
    } as Record<string, string>,
    verdict: { matches: 'Closing data agrees', small: 'Small move by the close', differs: 'Close went the other way' } as Record<string, string>,
    certTitle: "This week's effect",
    certFoot: "This week's stories below",
    bigLabel: 'What the week did to a bond like this',
    on: (amt: S) => `on ${amt}`,
    weekNote: (y0: S, y1: S, d0: S, d1: S, dir: 'up' | 'down' | 'flat') =>
      `The 10-year yield went from ${y0} to ${y1} between ${d0} and ${d1}. ${dir === 'flat' ? 'That barely moves the price.' : `If your bond's yield moved as much, its price ${dir === 'up' ? 'fell' : 'rose'} by about this much.`}`,
    hold: 'Keep it to the end and nothing changes: you still get every interest payment and the full face value.',
    noWeek: 'Not enough closing data yet to measure the week.',
    bond: 'A bond like yours',
    central: 'Central government',
    states: 'State governments',
    worth: 'Worth today',
    low: 'Enter ₹1,000 or more.',
    repo: 'RBI repo rate',
    since: (d: S) => `since ${d}`,
    ifMoved: 'What if its yield moves by more?',
    yieldMove: 'Yield change',
    value: 'Your bond',
    duration: (d: S) => <>Its price moves about {d}% for each 1% change in yield (its <em>duration</em>). These moves matter only if you sell early.</>,
    leads: 'The stories that matter most',
    rule: 'How these are chosen',
    ruleText:
      "By a fixed rule, not by hand. First come stories that push bond prices one way, then those reported by the most publishers, then those we could check against closing yields, then the newest. We take the best one from each topic. Older stories, headlines with a date warning and routine RBI notices don't go here; they are in the lists below.",
    rest: 'More headlines',
    restNote: (n: number) => `${n} more, by topic. Open the ones you care about.`,
    count: (n: number) => (n === 1 ? '1 headline' : `${n} headlines`),
    empty: 'No bond headlines in the last few days. We look for new ones about every 3 hours.',
    checkDate: 'Check the date: ',
    why: 'Why it matters: ',
    misread: 'Easy to misread: ',
    explain: 'Explain this',
    ai: 'Explained by AI',
    official: 'An official RBI announcement. Follow the link for the full release.',
    headlineSays: 'The headline says',
    yieldsWent: (forecast: boolean | undefined, dir: ReactNode) => <> yields {forecast ? 'will likely go' : 'went'}{' '}<strong>{dir}</strong></>,
    dir: { up: 'up', down: 'down', flat: 'sideways' } as Record<string, string>,
    aboutPrices: ' (it talks about bond prices, which move the other way)',
    forYour: (sec: S, move: S, amt: ReactNode, on: S) => <>{' '}For {sec}, a {move} move is about{' '}{amt} on {on}.</>,
    forecastNote: 'a forecast, so nothing to check yet',
    noData: 'no closing data for that day yet',
    mostAffected: 'Most affected',
    similar: (n: number) => (n === 1 ? '1 more headline like this' : `${n} more headlines like this`),
    newTab: '(opens in a new tab)',
  },
  hi: {
    affected: { t_bills: 'टी-बिल', short_bonds: 'छोटी अवधि के बॉन्ड', long_bonds: 'लंबी अवधि के बॉन्ड', state_bonds: 'राज्य बॉन्ड', gold_bonds: 'गोल्ड बॉन्ड', fd_savers: 'एफडी' } as Record<string, string>,
    topics: { moves: 'बॉन्ड बाज़ार की चाल', rates: 'ब्याज दरें और महँगाई', sales: 'नए टी-बिल और बॉन्ड की बिक्री', gold: 'गोल्ड बॉन्ड', rbi: 'आरबीआई की घोषणाएँ' } as Record<Topic, string>,
    effect: { up: 'बॉन्ड की कीमतें बढ़ाने वाली ख़बर', down: 'बॉन्ड की कीमतें घटाने वाली ख़बर', mixed: 'कीमतों पर मिला-जुला असर', none: 'कीमतों पर साफ़ असर नहीं' },
    claim: {
      up: 'यील्ड बढ़ी, इसलिए लोगों के पास पहले से मौजूद बॉन्ड की कीमतें गिरीं।',
      down: 'यील्ड घटी, इसलिए लोगों के पास पहले से मौजूद बॉन्ड की कीमतें बढ़ीं।',
      flat: 'ज़्यादा बदलाव नहीं: मौजूदा बॉन्ड की कीमतें लगभग नहीं हिलीं।',
    } as Record<string, string>,
    verdict: { matches: 'क्लोज़िंग डेटा सहमत है', small: 'क्लोज़िंग तक छोटी चाल', differs: 'क्लोज़िंग उल्टी दिशा में गई' } as Record<string, string>,
    certTitle: 'इस हफ़्ते का असर',
    certFoot: 'इस हफ़्ते की ख़बरें नीचे',
    bigLabel: 'इस हफ़्ते ऐसे बॉन्ड की कीमत में बदलाव',
    on: (amt: S) => `${amt} पर`,
    weekNote: (y0: S, y1: S, d0: S, d1: S, dir: 'up' | 'down' | 'flat') =>
      `${d0} से ${d1} के बीच 10 साल की यील्ड ${y0} से ${y1} हो गई। ${dir === 'flat' ? 'इससे कीमत लगभग नहीं बदलती।' : `अगर आपके बॉन्ड की यील्ड भी इतनी ही बदली, तो उसकी कीमत लगभग इतनी ${dir === 'up' ? 'घटी' : 'बढ़ी'}।`}`,
    hold: 'आख़िर तक रखें तो कुछ नहीं बदलता: हर ब्याज और पूरी फेस वैल्यू मिलती है।',
    noWeek: 'हफ़्ते का असर नापने के लिए अभी पर्याप्त क्लोज़िंग डेटा नहीं है।',
    bond: 'आपके जैसा बॉन्ड',
    central: 'केंद्र सरकार',
    states: 'राज्य सरकारें',
    worth: 'आज की कीमत',
    low: '₹1,000 या उससे ज़्यादा लिखें।',
    repo: 'आरबीआई की रेपो दर',
    since: (d: S) => `${d} से`,
    ifMoved: 'अगर यील्ड इससे ज़्यादा बदले तो?',
    yieldMove: 'यील्ड में बदलाव',
    value: 'आपका बॉन्ड',
    duration: (d: S) => <>यील्ड में हर 1% बदलाव पर इसकी कीमत लगभग {d}% बदलती है (इसकी <em>ड्यूरेशन</em>)। ये उतार-चढ़ाव तभी मायने रखते हैं जब आप जल्दी बेचें।</>,
    leads: 'सबसे ज़रूरी ख़बरें',
    rule: 'ये ख़बरें कैसे चुनी जाती हैं',
    ruleText:
      'हाथ से नहीं, एक तय नियम से। सबसे पहले वे ख़बरें जो बॉन्ड की कीमतों को किसी एक दिशा में ले जाती हैं, फिर वे जिन्हें सबसे ज़्यादा प्रकाशकों ने छापा, फिर वे जिन्हें हम क्लोज़िंग यील्ड से जाँच पाए, और फिर सबसे नई। हर विषय से सबसे ऊपर वाली ख़बर ली जाती है। पुरानी ख़बरें, तारीख़ की चेतावनी वाली सुर्ख़ियाँ और आरबीआई की रोज़मर्रा की सूचनाएँ यहाँ नहीं आतीं; वे नीचे की सूचियों में हैं।',
    rest: 'बाकी सुर्ख़ियाँ',
    restNote: (n: number) => `${n} और सुर्ख़ियाँ, विषय के हिसाब से। जो काम की लगे, उसे खोलें।`,
    count: (n: number) => (n === 1 ? '1 सुर्ख़ी' : `${n} सुर्ख़ियाँ`),
    empty: 'पिछले कुछ दिनों में बॉन्ड की कोई ख़बर नहीं आई। हम लगभग हर 3 घंटे में नई ख़बरें देखते हैं।',
    checkDate: 'तारीख़ जाँचें: ',
    why: 'यह क्यों मायने रखता है: ',
    misread: 'ग़लत समझना आसान: ',
    explain: 'इसे समझाएँ',
    ai: 'AI की लिखी व्याख्या, अंग्रेज़ी में',
    official: 'आरबीआई की आधिकारिक घोषणा। पूरी जानकारी के लिए लिंक खोलें।',
    headlineSays: 'सुर्ख़ी कहती है',
    yieldsWent: (forecast: boolean | undefined, dir: ReactNode) => <> यील्ड{' '}<strong>{dir}</strong>{' '}{forecast ? 'जाने की संभावना है' : 'गई'}</>,
    dir: { up: 'ऊपर', down: 'नीचे', flat: 'सपाट' } as Record<string, string>,
    aboutPrices: ' (यह बॉन्ड की कीमतों की बात करती है, जो उल्टी दिशा में चलती हैं)',
    forYour: (sec: S, move: S, amt: ReactNode, on: S) => <>{' '}{sec} में {move} की चाल {on} पर लगभग{' '}{amt} के बराबर है।</>,
    forecastNote: 'यह अनुमान है, इसलिए अभी जाँचने को कुछ नहीं',
    noData: 'उस दिन का क्लोज़िंग डेटा अभी नहीं आया',
    mostAffected: 'सबसे ज़्यादा असर',
    similar: (n: number) => `ऐसी ${n} और सुर्ख़ियाँ`,
    newTab: '(नए टैब में खुलेगा)',
  },
};

const size = (stories: Story[]) => stories.reduce((n, s) => n + 1 + s.similar.length, 0);

export interface NewsFeedProps {
  items: NewsItem[];
  bonds: CurvePoint[];
  history: Point[];
  policy: { repo_rate: number; repo_rate_since: string };
  lang?: Lang;
}

/** The news page: the week's effect on one bond, the lead stories, then every other headline by topic. */
export default function NewsFeed({ items, bonds, history, policy, lang = 'en' }: NewsFeedProps) {
  const t = T[lang];
  // Headlines and AI explanations come from the daily pipeline in English; mark them so screen readers pronounce them right.
  const en = lang === 'hi' ? 'en' : undefined;
  const centre = bonds.filter((b) => b.issuer === 'Centre');
  const states = bonds.filter((b) => b.issuer !== 'Centre');
  const [pick, setPick] = useState(centre.find((b) => b.bucket.startsWith('9Y'))?.security ?? centre[0]?.security);
  const [amount, setAmount] = useState(100000);

  const { leads, rest } = useMemo(() => {
    const stories = fold(items);
    const leads = pickLeads(stories);
    return { leads, rest: stories.filter((s) => !leads.includes(s)) };
  }, [items]);

  const bond = bonds.find((b) => b.security === pick)!;
  const sb = useMemo(() => ({ coupon: couponFromName(bond.security), years: bond.years }), [bond]);
  const ok = amount >= MIN;
  const move = (bp: number) => (ok ? impact(sb, bond.ytm, bp, amount) : 0);
  const week = weekMove(history);

  const head = (i: NewsItem) => (
    <a href={i.url} rel="noopener nofollow" target="_blank" lang={en}>{i.title}<span className="visually-hidden" lang={lang}> {t.newTab}</span></a>
  );
  const meta = (i: NewsItem) => (
    <p className="nw-meta"><span lang={en}>{i.publisher}</span> · <time dateTime={i.published}>{when[lang].format(new Date(i.published))}</time></p>
  );
  const stamp = (i: NewsItem) => {
    const e = effect(i);
    return (
      <p className={`nw-effect ${e ?? 'none'}`}>
        <span aria-hidden="true">{e === 'up' ? '↑' : e === 'down' ? '↓' : e === 'mixed' ? '↕' : '–'}</span>{t.effect[e ?? 'none']}
      </p>
    );
  };
  const similar = (s: Story) => s.similar.length > 0 && (
    <details className="nw-more">
      <summary>{t.similar(s.similar.length)}</summary>
      <ul className="nw-similar">{s.similar.map((i) => <li key={i.id}>{head(i)}{meta(i)}{warning(i)}{hasDetail(i) && <details className="nw-more"><summary>{t.explain}</summary>{detail(i)}</details>}</li>)}</ul>
    </details>
  );
  const warning = (i: NewsItem) => i.flag && <div className="callout warn small" role="note"><strong>{t.checkDate}</strong><span lang={en}>{i.flag}</span></div>;
  const hasDetail = (i: NewsItem) => !!(i.ai || i.claim);

  const detail = (i: NewsItem) => (
    <div className="nw-detail">
      {i.ai ? (
        <>
          <p lang={en}>{i.ai.what_happened}</p>
          {i.ai.why_it_matters && <p><strong>{t.why}</strong><span lang={en}>{i.ai.why_it_matters}</span></p>}
          {i.ai.misreading && <p><strong>{t.misread}</strong><span lang={en}>{i.ai.misreading}</span></p>}
        </>
      ) : i.claim ? <p>{t.claim[i.claim.yields]}</p> : null}
      {i.claim && (
        <div className="nw-check">
          {t.headlineSays}{t.yieldsWent(i.claim.forecast, t.dir[i.claim.yields])}
          {i.claim.subject === 'prices' && t.aboutPrices}
          {i.check ? (
            <>
              {'. '}<strong>{t.verdict[i.check.verdict]}.</strong> <span lang={en}>{i.check.text}</span>
              {ok && Math.abs(i.check.change_bp) >= 0.5 && t.forYour(bond.security, points(i.check.change_bp), <strong>{rupees(move(i.check.change_bp))}</strong>, plain(amount))}
            </>
          ) : ` · ${i.claim.forecast ? t.forecastNote : t.noData}`}
        </div>
      )}
      {i.ai && (
        <p className="nw-foot">
          {i.ai.affected.length > 0 && <span>{t.mostAffected}: {i.ai.affected.map((a) => t.affected[a] ?? a).join(', ')}</span>}
          <span>{t.ai}</span>
        </p>
      )}
    </div>
  );

  const dir = !week || Math.abs(week.bp) < 0.5 ? 'flat' : week.bp > 0 ? 'up' : 'down';

  return (
    <>
      <div className="wrap">
        <Certificate title={t.certTitle} foot={leads.length ? t.certFoot : undefined}>
          <div className="nw-face">
            <div className="nw-form">
              <Field label={t.bond}>
                <select value={pick} onChange={(e) => setPick(e.target.value)}>
                  <optgroup label={t.central}>
                    {centre.map((b) => <option key={b.security} value={b.security}>{b.security} · {tenor(b.years, lang)} · {pct(b.ytm)}</option>)}
                  </optgroup>
                  <optgroup label={t.states}>
                    {states.map((b) => <option key={b.security} value={b.security}>{b.security} · {tenor(b.years, lang)} · {pct(b.ytm)}</option>)}
                  </optgroup>
                </select>
              </Field>
              <Field label={t.worth} prefix="₹" error={ok ? undefined : t.low}>
                <MoneyInput value={amount} onChange={setAmount} />
              </Field>
            </div>
            <div aria-live="polite">
              {week
                ? <BigNumber label={t.bigLabel} value={ok ? rupees(move(week.bp)) : '–'} unit={ok ? t.on(plain(amount)) : undefined}
                    note={t.weekNote(pct(week.from[1]), pct(week.to[1]), date(week.from[0], lang), date(week.to[0], lang), dir)} />
                : <p>{t.noWeek}</p>}
              <p className="nw-hold">{t.hold}</p>
            </div>
            <div className="nw-extra">
              <p className="ledger-line nw-repo"><span>{t.repo}</span><span>{pct(policy.repo_rate)}, {t.since(date(policy.repo_rate_since, lang))}</span></p>
              <details className="more nw-whatif">
                <summary>{t.ifMoved}</summary>
                <table>
                  <thead><tr><th scope="col">{t.yieldMove}</th><th scope="col">{t.value}</th></tr></thead>
                  <tbody>
                    {[-50, -25, 25, 50].map((bp) => (
                      <tr key={bp}>
                        <th scope="row">{bp > 0 ? '+' : '−'}{points(bp)}</th>
                        <td className={move(bp) >= 0 ? 'pos' : 'neg'}>{ok ? rupees(move(bp)) : '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="small">{t.duration(modifiedDuration(sb, bond.ytm).toFixed(1))}</p>
              </details>
            </div>
          </div>
        </Certificate>
      </div>

      {items.length === 0 && <p className="wrap section">{t.empty}</p>}

      {leads.length > 0 && (
        <section className="wrap section nw-sec" aria-labelledby="nw-leads">
          <div className="section-head"><h2 id="nw-leads">{t.leads}</h2></div>
          <ol className="nw-leads" role="list">
            {leads.map((s) => (
              <li key={s.item.id}>
                <div>
                  {stamp(s.item)}
                  <h3>{head(s.item)}</h3>
                  {meta(s.item)}
                </div>
                <div>
                  {detail(s.item)}
                  {similar(s)}
                </div>
              </li>
            ))}
          </ol>
          <details className="more nw-rule"><summary>{t.rule}</summary><p>{t.ruleText}</p></details>
        </section>
      )}

      {rest.length > 0 && (
        <section className="wrap section nw-sec" aria-labelledby="nw-rest">
          <div className="section-head"><h2 id="nw-rest">{t.rest}</h2><p className="muted small">{t.restNote(size(rest))}</p></div>
          <div className="nw-groups">
            {TOPICS.map((k) => ({ k, list: rest.filter((s) => topic(s.item) === k) })).filter((g) => g.list.length).map(({ k, list }) => (
              <details key={k}>
                <summary>
                  <h3>{t.topics[k]}</h3>
                  <span className="nw-count">{t.count(size(list))}</span>
                  <span className="nw-latest" lang={en}>{list[0].item.title}</span>
                </summary>
                <ol className="nw-list" role="list">
                  {list.map((s) => (
                    <li key={s.item.id}>
                      <h4>{head(s.item)}</h4>
                      {meta(s.item)}
                      {effect(s.item) && stamp(s.item)}
                      {warning(s.item)}
                      {hasDetail(s.item)
                        ? <details className="nw-more"><summary>{t.explain}</summary>{detail(s.item)}</details>
                        : s.item.kind === 'official' && <p className="nw-official">{t.official}</p>}
                      {similar(s)}
                    </li>
                  ))}
                </ol>
              </details>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
