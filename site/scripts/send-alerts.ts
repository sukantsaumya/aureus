/**
 * Emails people whose rate or price has reached the level they chose, once per alert. Meant to run once a day, after the
 * site has rebuilt with the closing prices: `npm run alerts` (add `-- --dry-run` to only count them).
 *
 * Environment: AMPLIFY_BACKEND_URL; AWS credentials for the account that owns the app, and AWS_REGION (neither is needed
 * for the local stack); MAIL_FROM; SMTP_LOGIN and SMTP_KEY from Brevo, or SMTP_URL for another mail server; DATA_URL for another
 * copy of the prices.
 * It reads every account's alerts, so run it only from a trusted place. It prints counts, never addresses.
 */
import { createServerAdmin } from '@aws-amplifygen3/auth-js/server';
import { createClient } from '@aws-amplifygen3/backend-client-js';
import { fromNodeProviderChain } from '@aws-sdk/credential-providers';
import nodemailer from 'nodemailer';
import { deliver, letter } from '../src/lib/alertMail';
import { reached, type Alert, type PortfolioData } from '../src/lib/portfolio';

const need = (name: string) => process.env[name] || (() => { throw new Error(`${name} is not set`); })();
const url = need('AMPLIFY_BACKEND_URL');
const dry = process.argv.includes('--dry-run');
const PAGE = 1000;

const data = (await (await fetch(process.env.DATA_URL ?? 'https://aureus.amplify.app/data/portfolio.json')).json()) as PortfolioData;
const db = createClient<any>(url, { awsCredentialsProvider: fromNodeProviderChain() });
const admin = createServerAdmin({ baseUrl: `${url}/auth` });
const post = dry ? null : nodemailer.createTransport(process.env.SMTP_URL ?? { host: 'smtp-relay.brevo.com', port: 587, requireTLS: true, auth: { user: need('SMTP_LOGIN'), pass: need('SMTP_KEY') } });
const from = dry ? '' : need('MAIL_FROM');

const due: (Alert & { owner_id: string })[] = [];
for (let last = 0; ; ) {
  const { data: rows, error } = await db.from('alerts').select('id, owner_id, what, isin, direction, level, lang, sent_at').is('sent_at', null).gt('id', last).order('id').limit(PAGE);
  if (error) throw new Error(`alerts: ${error.code}`);
  due.push(...rows.map((r: any) => ({ ...r, level: Number(r.level) })).filter((a: Alert) => reached(a, data)));
  if (rows.length < PAGE) break;
  last = rows[rows.length - 1].id;
}

// Brevo's free plan sends 300 emails a day, sign-up and password emails included: leave room for those.
const PER_DAY = 200;
const today = `${new Date().toISOString().slice(0, 10)}T00:00:00Z`;
const { count: already, error: uncounted } = await db.from('alerts').select('id', { count: 'exact', head: true }).gte('sent_at', today);
if (uncounted || already == null) throw new Error(`count: ${uncounted?.code}`);

const mark = async (id: number, from: 'sent' | 'unsent') => {
  const q = db.from('alerts').update({ sent_at: from === 'unsent' ? new Date().toISOString() : null }).eq('id', id);
  const { data: rows, error } = await (from === 'unsent' ? q.is('sent_at', null) : q).select('id');
  if (error) throw new Error(error.code);
  return rows.length > 0;
};
const { sent, failed, waiting } = await deliver(dry ? [] : due, Math.max(0, PER_DAY - already), {
  async address(a) {
    const { data: found, error } = await admin.getUser({ id: a.owner_id });
    const user = (found as any)?.user ?? found;
    return !error && user?.email && user.emailVerified ? user.email : null;
  },
  claim: (a) => mark(a.id, 'unsent'),
  release: async (a) => void (await mark(a.id, 'sent')),
  send: async (to, a) => void (await post!.sendMail({ from, to, ...letter(a, data) })),
}, (id, e) => console.error(`alert ${id}:`, (e as { code?: string }).code ?? 'failed'));
console.log(`${due.length} reached, ${sent} sent, ${failed} failed, ${waiting} waiting for tomorrow`);
process.exitCode = failed ? 1 : 0;
