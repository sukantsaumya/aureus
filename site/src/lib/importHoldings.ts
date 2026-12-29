/**
 * Reads a broker's holdings file (Zerodha, Groww or any other with a table of names, quantities and prices) inside the
 * browser. The file itself is never sent anywhere. An .xlsx is a zip of XML files: the browser can unzip and read both.
 */
export interface Imported {
  /** The ISIN, or the trading symbol when the file has none. */
  code: string;
  name: string;
  units: number;
  avg: number | null;
  last: number | null;
}
export type ImportError = 'not-table' | 'old-excel' | 'too-big' | 'empty' | 'broken';
export class ImportProblem extends Error {
  constructor(public why: ImportError) { super(why); }
}

const MAX_FILE = 5_000_000;
const MAX_PART = 40_000_000; // unpacked: stops a small file that unpacks into something enormous
const MAX_ROWS = 20_000;

/* ---------- .xlsx ---------- */

async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_PART) { await reader.cancel(); throw new ImportProblem('too-big'); }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** The files in a zip that `want` asks for, as text, found through the list at its end. */
async function unzip(buf: Uint8Array, want: (name: string) => boolean): Promise<Map<string, string>> {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let end = buf.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new ImportProblem('broken');
  const out = new Map<string, string>();
  let p = v.getUint32(end + 16, true);
  for (let i = v.getUint16(end + 10, true); i > 0; i--) {
    const method = v.getUint16(p + 10, true);
    const packed = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const at = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nameLen));
    if (want(name)) {
      const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
      const data = buf.subarray(from, from + packed);
      out.set(name, new TextDecoder().decode(method === 8 ? await inflate(data) : data));
    }
    p += 46 + nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}

const ENTITY: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = (s: string) =>
  s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, h, d, n) => (h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(Number(d)) : (ENTITY[n] ?? all)));
/** All the text in a piece of sheet XML. Some writers put a prefix on every tag (x:t). */
const words = (xml: string) => [...xml.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map((m) => plain(m[1])).join('');
const column = (ref: string) => [...ref.replace(/\d/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

async function sheets(buf: Uint8Array): Promise<string[][][]> {
  const files = await unzip(buf, (n) => n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/[^/]+\.xml$/.test(n));
  const shared = [...(files.get('xl/sharedStrings.xml') ?? '').matchAll(/<(?:\w+:)?si(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?si>/g)].map((m) => words(m[1]));
  return [...files.keys()].filter((n) => n.includes('worksheets')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map((n) =>
    [...files.get(n)!.matchAll(/<(?:\w+:)?row(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?row>/g)].slice(0, MAX_ROWS).map(([, row]) => {
      const cells: string[] = [];
      let next = 0;
      for (const [, attrs, body = ''] of row.matchAll(/<(?:\w+:)?c((?:\s[^>]*?)?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const ref = attrs.match(/\sr="([A-Z]+\d+)"/)?.[1];
        const col = ref ? column(ref) : next;
        next = col + 1;
        if (col > 200) continue;
        const type = attrs.match(/\st="(\w+)"/)?.[1];
        const value = body.match(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/)?.[1] ?? '';
        cells[col] = type === 's' ? (shared[Number(value)] ?? '') : type === 'inlineStr' ? words(body) : plain(value);
      }
      return Array.from(cells, (c) => c ?? '');
    }),
  );
}

/* ---------- .csv ---------- */

export function parseCsv(text: string): string[][] {
  const first = text.slice(0, 5000);
  const sep = [',', '\t', ';'].map((s) => [s, first.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length && rows.length < MAX_ROWS; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/* ---------- finding the table ---------- */

const ISIN = /^IN[A-Z0-9]{9}\d$/;
const head = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, ' ').trim();
/** Column headings, best first. Brokers rename these now and then, so the words are matched, not the position. */
const WORDS = {
  isin: [/^isin/],
  symbol: [/^(trading )?symbol$/, /^instrument$/, /^tradingsymbol$/, /^scrip( code| symbol)?$/],
  name: [/^(stock|company|security|scrip|scheme|instrument|fund|bond) name$/, /^name/, /^company$/, /^security$/, /^description$/],
  units: [/^quantity available$/, /^(total |net |holding )?(quantity|qty)$/, /^(balance )?units$/, /^(current|free|closing) (balance|quantity|qty)$/],
  avg: [/^(average|avg)( buy| cost)?( price| cost| nav)?$/, /^buy (average|avg|price)( price)?$/],
  last: [/^previous closing price$/, /^(closing|close|current|market|last traded|last) (market )?(price|nav|rate)$/, /^ltp$/, /^cmp$/],
};
type Field = keyof typeof WORDS;
const PLEDGED = /^quantity pledged/;

export const number = (s: string | undefined): number | null => {
  const x = (s ?? '').replace(/[₹,\s]|^Rs\.?/gi, '');
  if (!/^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(x)) return null;
  return Number(x);
};

function columns(row: string[]): { at: Partial<Record<Field, number>>; pledged: number[] } | null {
  const heads = Array.from(row, head);
  const at: Partial<Record<Field, number>> = {};
  for (const field of Object.keys(WORDS) as Field[])
    for (const word of WORDS[field]) {
      const i = heads.findIndex((h) => word.test(h));
      if (i >= 0) { at[field] = i; break; }
    }
  if (at.units === undefined || (at.isin === undefined && at.symbol === undefined)) return null;
  // Zerodha counts pledged units apart from the ones you can sell; they are still yours.
  return { at, pledged: heads.flatMap((h, i) => (PLEDGED.test(h) ? [i] : [])) };
}

/** The holdings in some tables. Several rows for one holding in a table are added up; a repeat in a later table is the same holding again. */
export function readTables(tables: string[][][]): Imported[] {
  const all = new Map<string, Imported>();
  let found = false;
  for (const rows of tables) {
    const start = rows.findIndex((r) => columns(r));
    if (start < 0) continue;
    found = true;
    const { at, pledged } = columns(rows[start])!;
    const here = new Map<string, Imported>();
    for (const r of rows.slice(start + 1)) {
      const get = (f: Field) => (at[f] === undefined ? '' : (r[at[f]!] ?? '').trim());
      const isin = get('isin').toUpperCase();
      const symbol = get('symbol').toUpperCase().replace(/\s+/g, '');
      const code = ISIN.test(isin) ? isin : symbol;
      const units = (number(get('units')) ?? 0) + pledged.reduce((n, i) => n + (number(r[i]) ?? 0), 0);
      if (!/^[A-Z0-9&_.-]{1,40}$/.test(code) || /^(TOTAL|GRANDTOTAL)$/.test(code) || !(units > 0)) continue;
      const item: Imported = { code, name: (get('name') || get('symbol') || code).slice(0, 160), units, avg: number(get('avg')) || null, last: number(get('last')) || null };
      const same = here.get(code);
      if (same) {
        const sum = same.units + units;
        item.avg = same.avg != null && item.avg != null ? (same.avg * same.units + item.avg * units) / sum : null;
        item.units = sum;
      }
      here.set(code, item);
    }
    for (const [code, item] of here) if (!all.has(code)) all.set(code, item);
  }
  if (!found) throw new ImportProblem('not-table');
  if (!all.size) throw new ImportProblem('empty');
  return [...all.values()];
}

export async function readHoldings(file: Blob): Promise<Imported[]> {
  if (file.size > MAX_FILE) throw new ImportProblem('too-big');
  const buf = new Uint8Array(await file.arrayBuffer());
  const starts = (...b: number[]) => b.every((x, i) => buf[i] === x);
  if (starts(0x25, 0x50, 0x44, 0x46)) throw new ImportProblem('not-table'); // a PDF
  if (starts(0xd0, 0xcf, 0x11, 0xe0)) throw new ImportProblem('old-excel'); // .xls, or an .xlsx with a password
  try {
    return readTables(starts(0x50, 0x4b) ? await sheets(buf) : [parseCsv(new TextDecoder().decode(buf))]);
  } catch (e) {
    throw e instanceof ImportProblem ? e : new ImportProblem('broken');
  }
}
