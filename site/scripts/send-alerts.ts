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
import { letter } from '../src/lib/alertMail';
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

let sent = 0;
let failed = 0;
for (const a of dry ? [] : due) {
  try {
    const { data: found, error } = await admin.getUser({ id: a.owner_id });
    const user = (found as any)?.user ?? found;
    if (error || !user?.email || !user.emailVerified) continue;
    await post!.sendMail({ from, to: user.email, ...letter(a, data) });
    const { error: unmarked } = await db.from('alerts').update({ sent_at: new Date().toISOString() }).eq('id', a.id);
    if (unmarked) throw new Error(unmarked.code);
    sent++;
  } catch (e) {
    failed++;
    console.error(`alert ${a.id}:`, (e as { code?: string }).code ?? 'failed');
  }
}
console.log(`${due.length} reached, ${sent} sent, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
