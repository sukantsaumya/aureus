// The words that go with the photographs, in both languages. Facts and licences were checked on 29 December 2026.
// CC BY pictures must keep their credit; the full list, with links, is on the terms page.
import type { Lang } from './i18n';

type Words = Record<Lang, string>;
export interface PhotoWords { alt: Words; heading: Words; text: Words; caption?: Words; credit: Words }

export const bridge: PhotoWords = {
  alt: {
    en: 'Howrah Bridge, a long steel bridge over a wide river',
    hi: 'चौड़ी नदी पर बना स्टील का लंबा हावड़ा ब्रिज',
  },
  heading: {
    en: 'Where your money goes',
    hi: 'आपका पैसा कहाँ जाता है',
  },
  text: {
    en: "The government puts the money it borrows into one common fund, along with taxes. That fund pays for roads, railways and bridges, and also for salaries, pensions and interest on older loans. Your loan isn't tied to one project.",
    hi: 'सरकार उधार लिया पैसा और टैक्स एक ही साझा कोष में रखती है। इसी कोष से सड़कें, रेल और पुल बनते हैं, और वेतन, पेंशन और पुराने कर्ज़ का ब्याज भी दिया जाता है। आपका कर्ज़ किसी एक परियोजना से जुड़ा नहीं होता।',
  },
  caption: {
    en: 'Howrah Bridge, Kolkata. It opened in 1943, so bonds sold today did not pay for it.',
    hi: 'हावड़ा ब्रिज, कोलकाता। यह 1943 में खुला था, इसलिए आज बिकने वाले बॉन्ड के पैसे से नहीं बना।',
  },
  credit: {
    en: 'Photo: Vyacheslav Argenberg, CC BY 4.0, cropped.',
    hi: 'फ़ोटो: Vyacheslav Argenberg, CC BY 4.0, किनारे काटे गए।',
  },
};

export const trains = {
  alt: {
    en: 'Old engraving of two steam trains and a railway bridge',
    hi: 'भाप के इंजन वाली दो रेलगाड़ियों और एक रेल पुल का पुराना चित्र',
  },
  caption: {
    en: 'Detail from an American railway bond of 1890. See the whole bond in step 2.',
    hi: '1890 के एक अमेरिकी रेलवे बॉन्ड का हिस्सा। पूरा बॉन्ड चरण 2 में देखें।',
  },
};

/** `at` is where the number sits on the scan, in % from the left and the top, beside the words it names. */
export const bond = {
  alt: {
    en: 'A printed paper bond for 1,000 dollars from the Kanawha and Michigan Railway Company, dated 1890',
    hi: 'कनावा एंड मिशिगन रेलवे कंपनी का 1890 का छपा हुआ काग़ज़ी बॉन्ड, 1,000 डॉलर का',
  },
  heading: {
    en: 'The same five parts, on a real bond from 1890',
    hi: 'वही पाँच हिस्से, 1890 के एक असली बॉन्ड पर',
  },
  text: {
    en: 'This is a historic example from America, not an Indian government bond. An American railway company borrowed money with this paper.',
    hi: 'यह अमेरिका का एक ऐतिहासिक उदाहरण है, भारत सरकार का बॉन्ड नहीं। एक अमेरिकी रेलवे कंपनी ने इस काग़ज़ से पैसा उधार लिया था।',
  },
  credit: {
    en: 'The bond is in the public domain. Scan: William Creswell, CC BY 2.0, trimmed.',
    hi: 'बॉन्ड पब्लिक डोमेन में है। स्कैन: William Creswell, CC BY 2.0, किनारे काटे गए।',
  },
  labels: [
    { en: ['Issuer', 'Kanawha & Michigan Railway Company'], hi: ['जारीकर्ता', 'कनावा एंड मिशिगन रेलवे कंपनी'], at: [3.2, 20.5] },
    { en: ['Face value', '$1,000'], hi: ['फेस वैल्यू', '1,000 डॉलर'], at: [50, 0.8] },
    { en: ['Coupon rate', '4% a year'], hi: ['कूपन दर', '4% सालाना'], at: [3.2, 30.2] },
    { en: ['Maturity date', '1 April 1990'], hi: ['मैच्योरिटी', '1 अप्रैल 1990'], at: [96.8, 38.2] },
    { en: ['Coupons', '1 April and 1 October each year'], hi: ['कूपन', 'हर साल 1 अप्रैल और 1 अक्टूबर'], at: [96.8, 43.5] },
  ],
};

export const coin: PhotoWords = {
  alt: {
    en: "Close view of the king's face on the gold coin",
    hi: 'सोने के सिक्के पर राजा के चेहरे का नज़दीकी चित्र',
  },
  heading: {
    en: 'India had gold coins 1,900 years ago',
    hi: 'भारत में 1,900 साल पहले भी सोने के सिक्के थे',
  },
  text: {
    en: 'This one is only 2.2 cm wide. A gold bond follows the price of gold too, but you hold no metal and need no locker.',
    hi: 'यह सिक्का सिर्फ़ 2.2 सेमी चौड़ा है। गोल्ड बॉन्ड भी सोने की कीमत के साथ चलता है, पर आपको न सोना रखना पड़ता है, न लॉकर लेना पड़ता है।',
  },
  caption: {
    en: 'Gold coin of King Havishka, Kushan period, about 106 to 149 CE.',
    hi: 'राजा हुविष्क का सोने का सिक्का, कुषाण काल, लगभग 106 से 149 ईस्वी।',
  },
  credit: {
    en: 'Cleveland Museum of Art, 1999.227, CC0.',
    hi: 'क्लीवलैंड म्यूज़ियम ऑफ़ आर्ट, 1999.227, CC0।',
  },
};
export const coinSides = {
  front: {
    en: "Front of an old gold coin: a king's head and shoulders, facing left",
    hi: 'सोने के पुराने सिक्के का सामने का हिस्सा: बाईं ओर देखते एक राजा',
  },
  back: {
    en: 'Back of the same coin: a standing figure',
    hi: 'उसी सिक्के का पिछला हिस्सा: एक खड़ी आकृति',
  },
};

export const beads: PhotoWords = {
  alt: {
    en: 'Fourteen small gold beads shaped like fish, laid out like a necklace',
    hi: 'मछली के आकार के सोने के चौदह छोटे मनके, हार की तरह रखे हुए',
  },
  heading: {
    en: 'Many pieces, held as one',
    hi: 'कई टुकड़े, एक साथ',
  },
  text: {
    en: 'These gold beads were made for a necklace. A bond ETF works a little like that: the fund holds many bonds, and each unit you buy is a small slice of them all.',
    hi: 'सोने के ये मनके हार के लिए बनाए गए थे। बॉन्ड ईटीएफ़ भी कुछ ऐसा ही है: फ़ंड के पास कई बॉन्ड होते हैं, और आपकी हर यूनिट उन सबका एक छोटा हिस्सा होती है।',
  },
  caption: {
    en: 'Necklace beads in the form of fish, India, 185 to 72 BCE.',
    hi: 'मछली के आकार के हार के मनके, भारत, 185 से 72 ईसा पूर्व।',
  },
  credit: {
    en: 'Cleveland Museum of Art, 1973.39, CC0. Background removed.',
    hi: 'क्लीवलैंड म्यूज़ियम ऑफ़ आर्ट, 1973.39, CC0। पृष्ठभूमि हटाई गई।',
  },
};

export const weights: PhotoWords = {
  alt: {
    en: 'A set of old brass weights standing beside their decorated container',
    hi: 'सजे हुए डिब्बे के पास रखे पीतल के पुराने बाट',
  },
  heading: {
    en: 'A price needs something to measure against',
    hi: 'कीमत जाँचने के लिए एक पैमाना चाहिए',
  },
  text: {
    en: "Weights like these showed whether goods were as heavy as the seller said. Here, the government's own rate does that job for a bond's price.",
    hi: 'ऐसे बाट से पता चलता था कि सामान उतना ही भारी है जितना बेचने वाला कहता है। यहाँ बॉन्ड की कीमत के लिए यही काम सरकारी बॉन्ड की दर करती है।',
  },
  credit: {
    en: 'Brass weights, 17th century. Photo: Wellcome Collection, CC BY 4.0, cropped.',
    hi: 'पीतल के बाट, 17वीं सदी। फ़ोटो: Wellcome Collection, CC BY 4.0, किनारे काटे गए।',
  },
};
