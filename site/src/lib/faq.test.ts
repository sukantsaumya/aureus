import { describe, expect, it } from 'vitest';
import { FAQS, STARTERS, byId, match, tokens } from './faq';

const facts = { asOf: '16 Dec 2026', bill3m: '6.13%', bill1y: '6.73%', bond10y: '7.20%', goldPerGram: '₹12,490', goldDate: '16 Dec 2026', repo: '6.00%', repoSince: '4 Dec 2026' };

describe('tokens', () => {
  it('folds spellings into one word', () => {
    expect(tokens('T-bills')).toEqual(['tbill']);
    expect(tokens('Treasury Bill')).toEqual(['tbill']);
    expect(tokens('sovereign gold bonds')).toEqual(['sgb']);
    expect(tokens('Fixed Deposit')).toEqual(['fd']);
    expect(tokens("what's a G-Sec?")).toEqual(['what', 'a', 'gsec']);
  });
});

describe('match', () => {
  const cases: [string, string][] = [
    ['What is a bond?', 'what-is-bond'],
    ['what types of bonds are there', 'bond-types'],
    ['compare different bonds', 'bond-types'],
    ['what are 54EC bonds', 'cg-bond'],
    ['rbi floating rate bonds', 'frsb'],
    ['I sold my house, how do I save capital gains tax', 'cg-bond'],
    ['are tax free bonds good for 30% slab', 'taxfree-bond'],
    ['is yes bank at1 bond safe', 'at1'],
    ['bharat bond etf', 'bond-fund'],
    ['what is an ETF', 'etf'],
    ['what is expense ratio', 'etf'],
    ['gold etf kya hai', 'gold-etf'],
    ['how are gold etfs taxed', 'gold-etf'],
    ['gold etf or sovereign gold bond', 'gold-etf'],
    ['do i need a demat account', 'demat'],
    ['is tds cut on t-bill interest', 'tds'],
    ['what if the government defaults', 'default'],
    ['do bonds beat inflation', 'inflation'],
    // typos
    ['are tresury bils safe', 'safe'],
    ['how to buy a treasry bill', 'how-to-buy'],
    ['what is yeild', 'yield'],
    // Hinglish
    ['t-bill kaise kharide', 'how-to-buy'],
    ['sone ka bond tax', 'sgb-tax'],
    ['fd aur bond me kya fark hai', 'fd'],
    ['kya sarkari bond surakshit hai', 'safe'],
    ['gold bond kaise bechein', 'sell-early'],
    ['byaj kitna milta hai t-bill pe', 'rates-today'],
    ['how do bonds work', 'what-is-bond'],
    ['what are t-bills', 'tbill'],
    ['what is a treasury bill', 'tbill'],
    ['tell me about government bonds', 'gsec'],
    ['what is an SDL', 'sdl'],
    ['are company bonds risky', 'ncd'],
    ['is an FD better than a t-bill?', 'fd'],
    ['difference between fixed deposit and bonds', 'fd'],
    ['is it safe to buy t bills', 'safe'],
    ['can I lose money', 'safe'],
    ['why do bond prices fall when rates rise', 'rates-prices'],
    ['how do i buy my first tbill', 'how-to-buy'],
    ['how to invest in government bonds', 'how-to-buy'],
    ['what documents do I need for RBI retail direct', 'retail-direct'],
    ['minimum amount to start?', 'minimum'],
    ['does the app charge hidden fees', 'fees'],
    ['can i sell before maturity', 'sell-early'],
    ['how is interest taxed', 'tax'],
    ['what is a sovereign gold bond', 'sgb'],
    ['how are gold bonds taxed', 'sgb-tax'],
    ['is SGB tax free at maturity', 'sgb-tax'],
    ['what is my gold bond worth', 'sgb-worth'],
    ['what does YTM mean', 'yield'],
    ['what is coupon rate', 'coupon'],
    ['face value?', 'face-value'],
    ['what is the repo rate', 'repo'],
    ['what are basis points', 'bp'],
    ['what does AAA rating mean', 'rating'],
    ["what are today's interest rates", 'rates-today'],
    ['gold price today', 'gold-price'],
    ['which bond should i buy', 'advice'],
    ['where does your data come from', 'sources'],
    ['is this site free? any ads?', 'about'],
  ];
  it.each(cases)('%s → %s', (q, id) => {
    expect(match(q).best?.id).toBe(id);
  });

  it('returns nothing for unrelated questions', () => {
    expect(match('what is the weather in Delhi').best).toBeNull();
    expect(match('').best).toBeNull();
  });
});

describe('bank', () => {
  it('has unique ids, valid starters, and answers that render', () => {
    expect(new Set(FAQS.map((f) => f.id)).size).toBe(FAQS.length);
    for (const id of STARTERS) expect(byId(id)).toBeDefined();
    for (const f of FAQS) {
      const a = f.answer(facts);
      expect(a.length).toBeGreaterThan(20);
      expect(a).not.toMatch(/undefined|NaN/);
    }
  });
});

describe('Hindi questions', () => {
  const cases: [string, string][] = [
    ['बॉन्ड क्या होता है?', 'what-is-bond'],
    ['बॉन्ड कितने प्रकार के होते हैं', 'bond-types'],
    ['डीमैट खाता चाहिए क्या', 'demat'],
    ['ईटीएफ़ क्या है', 'etf'],
    ['गोल्ड ईटीएफ़ पर टैक्स', 'gold-etf'],
    ['सोने का ईटीएफ कैसे काम करता है', 'gold-etf'],
    ['क्या बॉन्ड महँगाई से आगे हैं', 'inflation'],
    ['मकान बेचा, टैक्स कैसे बचाएँ', 'cg-bond'],
    ['अलग अलग बॉन्ड की तुलना', 'bond-types'],
    ['टी-बिल क्या है', 'tbill'],
    ['ट्रेज़री बिल क्या होते हैं?', 'tbill'],
    ['क्या सरकारी बॉन्ड सुरक्षित हैं?', 'safe'],
    ['एफडी और बॉन्ड में क्या फ़र्क़ है', 'fd'],
    ['पहला टी-बिल कैसे खरीदें', 'how-to-buy'],
    ['निवेश करना है, कैसे शुरू करें?', 'how-to-buy'],
    ['शुरू करने के लिए कितना पैसा चाहिए', 'minimum'],
    ['क्या ऐप छिपी फ़ीस लेते हैं', 'fees'],
    ['गोल्ड बॉन्ड पर टैक्स कैसे लगता है', 'sgb-tax'],
    ['सॉवरेन गोल्ड बॉन्ड क्या है', 'sgb'],
    ['रेपो रेट क्या है', 'repo'],
    ['आज सोने का भाव क्या है', 'gold-price'],
    ['मुझे कौन सा बॉन्ड खरीदना चाहिए', 'advice'],
    ['ब्याज दरें बढ़ने पर बॉन्ड की कीमत क्यों गिरती है', 'rates-prices'],
    ['क्या मैच्योरिटी से पहले बेच सकते हैं', 'sell-early'],
    ['यील्ड का मतलब क्या है', 'yield'],
  ];
  it.each(cases)('%s → %s', (q, id) => {
    expect(match(q).best?.id).toBe(id);
  });
  it('every FAQ has Hindi text', async () => {
    const { HI } = await import('./faq-hi');
    for (const f of FAQS) {
      expect(HI[f.id], f.id).toBeDefined();
      expect(HI[f.id].answer(facts)).not.toMatch(/undefined|NaN/);
    }
  });
});

describe('words the FAQ does not cover', () => {
  it('flags the word that matters', async () => {
    const { unknownWords } = await import('./faq');
    expect(unknownWords('what is a bond ladder')).toEqual(['ladder']);
    expect(unknownWords('बॉन्ड लैडर क्या है')).toEqual(['लैडर']);
  });
  it('ignores small words and known topics', async () => {
    const { unknownWords } = await import('./faq');
    expect(unknownWords('please tell me what is a T-bill')).toEqual([]);
    expect(unknownWords('टी-बिल क्या होता है')).toEqual([]);
    expect(unknownWords('t-bill kaise kharide')).toEqual([]);
  });
});

