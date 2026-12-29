import { priceText } from './bondRows';
import { date, rupees } from './format';
import { href } from './i18n';
import { reading, type Alert, type PortfolioData } from './portfolio';

const SITE = 'https://aureus.sukantsaumya.tech';

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The logo and name at the top of every email. Repeated in email-templates/, which can't import it: a test compares them. */
export const MAIL_HEAD = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px"><tr>
    <td style="padding:0 12px 0 0"><img src="${SITE}/email-logo.png" width="40" height="40" alt="Aureus logo" style="display:block;border:0;border-radius:20px;background-color:#143628;color:#ffffff;font-size:11px;line-height:13px;text-align:center" /></td>
    <td style="font-size:20px;font-weight:600;color:#143628">Aureus</td>
  </tr></table>`;

/** The same words as the plain text, one paragraph each, with web addresses made into links. Colours are set in pairs, so dark mode can't hide the text. */
function html(text: string, lang: Alert['lang']): string {
  const paragraphs = text.trim().split('\n\n').map((p) => `<p style="margin:0 0 16px">${escape(p).replace(/https:\/\/\S+/g, (u) => `<a href="${u}" style="color:#12734d;word-break:break-word">${u}</a>`)}</p>`);
  return `<!doctype html>
<html lang="${lang}">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width" /><title>Aureus</title></head>
<body style="margin:0;padding:0;background-color:#ffffff">
<div style="font-family:system-ui,sans-serif;font-size:16px;line-height:1.5;max-width:480px;margin:0 auto;padding:24px 16px;background-color:#ffffff;color:#143628">
  ${MAIL_HEAD}
  ${paragraphs.join('\n  ')}
</div>
</body>
</html>
`;
}

/** The email for one alert, as plain text and as HTML, in the language its owner chose it in. */
export function letter(a: Pick<Alert, 'what' | 'isin' | 'direction' | 'level' | 'lang'>, data: PortfolioData): { subject: string; text: string; html: string } {
  const hi = a.lang === 'hi';
  const show = (x: number) => (a.what === 'yield10y' ? `${x.toFixed(2)}%` : a.what === 'gold' ? rupees(x) : priceText(x));
  const bond = data.bonds.find((b) => b.isin === a.isin);
  const what = a.what === 'yield10y' ? (hi ? '10 साल की सरकारी यील्ड' : 'The 10-year government yield') : a.what === 'gold' ? (hi ? 'सोना (प्रति ग्राम)' : 'Gold, per gram,') : bond![a.lang];
  const now = show(reading(a, data)!);
  const page = SITE + href(a.lang, '/india/portfolio');
  const mail = hi
    ? {
        subject: `${what}: ${now}`,
        text: `${what} अब ${now} है। आपने ${show(a.level)} ${a.direction === 'above' ? 'या उससे ऊपर' : 'या उससे नीचे'} पहुँचने पर बताने को कहा था।\n\nये ${date(data.asof, 'hi')} तक की कीमतें हैं। यह सिर्फ़ जानकारी है, ख़रीदने या बेचने की सलाह नहीं।\n\nयह अलर्ट दोबारा नहीं भेजा जाएगा। अपने अलर्ट यहाँ बदलें: ${page}\n`,
      }
    : {
        subject: `${what.replace(/,$/, '')} is at ${now}`,
        text: `${what} is at ${now}. You asked to hear when it ${a.direction === 'above' ? 'rose' : 'fell'} to ${show(a.level)}.\n\nPrices are up to ${date(data.asof)}. This is information, not advice to buy or sell.\n\nThis alert won't be sent again. Change your alerts here: ${page}\n`,
      };
  return { ...mail, html: html(mail.text, a.lang) };
}

/** What sending needs from outside: the database and the mail server. */
export interface Post<A> {
  /** The owner's confirmed address, or null: never email one that isn't confirmed. */
  address(a: A): Promise<string | null>;
  /** Mark it sent; false when it already was, or its owner has removed it. */
  claim(a: A): Promise<boolean>;
  release(a: A): Promise<void>;
  send(to: string, a: A): Promise<void>;
}

/**
 * Sends at most `room` alerts, oldest first; the rest wait for the next run. Each is marked before it goes, so a run that
 * stops halfway can lose an email but never repeat one. A refused email is unmarked, to be tried again.
 */
export async function deliver<A extends { id: number }>(due: A[], room: number, post: Post<A>, report: (id: number, e: unknown) => void) {
  let sent = 0;
  let failed = 0;
  let tried = 0;
  for (const a of due) {
    if (sent + failed >= room) break;
    tried++;
    try {
      const to = await post.address(a);
      if (!to || !(await post.claim(a))) continue;
      try {
        await post.send(to, a);
      } catch (e) {
        await post.release(a);
        throw e;
      }
      sent++;
    } catch (e) {
      failed++;
      report(a.id, e);
    }
  }
  return { sent, failed, waiting: due.length - tried };
}
