/** The visitor's account and saved lists. The tables and who may read them: site/migrations/. */
import { createClient } from '@aws-amplifygen3/backend-client-js';
import type { Alert, Holding } from './portfolio';

const URL_ = import.meta.env.AMPLIFY_BACKEND_URL as string;
const KEY = import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY as string;
/** False in a build with no backend: the portfolio then stays in the browser. */
export const hasAccounts = !!(URL_ && KEY);

let client: ReturnType<typeof createClient<any>> | undefined;
export const backend = () => (client ??= createClient<any>(URL_, KEY));

type Result = { error: { code?: string; status?: number } | null };
/** The rows, or a thrown error whose message is the backend's code. */
async function ok<T>(call: PromiseLike<{ data: unknown } & Result>): Promise<T> {
  const { data, error } = await call;
  if (error) throw new Error(error.code ?? 'unknown');
  return data as T;
}

export async function whoIsIn(): Promise<string | null> {
  if (!hasAccounts) return null;
  const { data } = await backend().auth.getSession();
  return data.session?.user?.email ?? null;
}

const toRow = (h: Holding) => ({ code: h.code, name: h.name, units: h.units, avg_price: h.avg, last_price: h.last, matures: h.matures });
export async function loadHoldings(): Promise<Holding[]> {
  const rows = await ok<any[]>(backend().from('holdings').select('code, name, units, avg_price, last_price, matures').order('id'));
  const n = (x: unknown) => (x == null ? null : Number(x));
  return rows.map((r) => ({ code: r.code, name: r.name, units: Number(r.units), avg: n(r.avg_price), last: n(r.last_price), matures: r.matures }));
}
/** Makes the saved list the same as `list`. New rows go in before old ones go, so a failure part-way loses nothing. */
export async function saveHoldings(list: Holding[], before: Holding[]): Promise<void> {
  if (list.length) await ok(backend().from('holdings').upsert(list.map(toRow), { onConflict: 'owner_id,code' }));
  const keep = new Set(list.map((h) => h.code));
  const gone = before.filter((h) => !keep.has(h.code)).map((h) => h.code);
  if (gone.length) await ok(backend().from('holdings').delete().in('code', gone));
}

export const loadSaved = async (): Promise<string[]> => (await ok<any[]>(backend().from('saved_bonds').select('isin').order('created_at'))).map((r) => r.isin);
export const saveBond = (isin: string) => ok(backend().from('saved_bonds').insert({ isin }));
export const unsaveBond = (isin: string) => ok(backend().from('saved_bonds').delete().eq('isin', isin));

export const loadAlerts = async (): Promise<Alert[]> =>
  (await ok<any[]>(backend().from('alerts').select('id, what, isin, direction, level, lang, sent_at').order('id'))).map((r) => ({ ...r, level: Number(r.level) }));
export const addAlert = (a: Pick<Alert, 'what' | 'isin' | 'direction' | 'level' | 'lang'>) => ok(backend().from('alerts').insert(a));
export const removeAlert = (id: number) => ok(backend().from('alerts').delete().eq('id', id));

/** Deletes the account and, with it, everything saved. */
export async function deleteAccount(): Promise<boolean> {
  const { data } = await backend().auth.getSession();
  const r = await fetch('/api/delete-account', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token ?? ''}` }, body: '{}' });
  if (!r.ok) return false;
  await backend().auth.signOut();
  return true;
}

/* ---------- the list on this device, for people without an account ---------- */

const HERE = 'portfolio';
export function readHere(): Holding[] {
  try {
    const x = JSON.parse(localStorage.getItem(HERE) ?? '[]');
    return Array.isArray(x) ? x.filter((h) => typeof h?.code === 'string' && h.units > 0) : [];
  } catch { return []; }
}
export function keepHere(list: Holding[]): void {
  try { if (list.length) localStorage.setItem(HERE, JSON.stringify(list)); else localStorage.removeItem(HERE); } catch {}
}
