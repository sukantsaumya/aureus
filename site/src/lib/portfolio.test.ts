import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { letter } from './alertMail';
import { parseCsv, readHoldings, readTables } from './importHoldings';
import { finder, reached, summarise, type Holding, type Known, type PortfolioData } from './portfolio';

const bond = (o: Partial<Known>): Known => ({ isin: 'IN0020240019', symbol: '710GS2034', kind: 'gsec', en: '7.1% Government of India 2034', hi: '', issuer: 'Government of India', coupon: 7.1, maturity: '2034-06-30', exact: false, face: 100, price: 101, traded: '2026-12-29', ...o });
const data: PortfolioData = {
  asof: '2026-12-29', yield10y: 6.6, gold: 12000,
  bonds: [bond({}), bond({ isin: 'INE053F07538', symbol: '810IRFC27', kind: 'taxfree', coupon: 8.1, face: 1000, price: 1020, issuer: 'IRFC', maturity: '2027-06-30' }),
    bond({ isin: 'IN0020180389', symbol: 'SGBDEC26', kind: 'sgb', coupon: 2.5, face: null, price: 12400, maturity: '2026-06-30' }),
    bond({ isin: 'IN002026X263', symbol: '91D110327', kind: 'tbill', coupon: 0, price: 98.5, maturity: '2027-03-11', exact: true })],
};
const hold = (o: Partial<Holding>): Holding => ({ code: 'IN0020240019', name: 'x', units: 100, avg: 99, last: null, matures: null, ...o });

/** A small .xlsx, packed the way Excel packs one. */
function xlsx(files: Record<string, string>): Blob {
  const parts: Buffer[] = [];
  const list: Buffer[] = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text);
    const data = deflateRawSync(raw);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(raw.length, 22); local.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(8, 10); entry.writeUInt32LE(data.length, 20); entry.writeUInt32LE(raw.length, 24); entry.writeUInt16LE(name.length, 28); entry.writeUInt32LE(at, 42);
    parts.push(local, Buffer.from(name), data);
    list.push(entry, Buffer.from(name));
    at += 30 + name.length + data.length;
  }
  const dir = Buffer.concat(list);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return new Blob([Buffer.concat([...parts, dir, end])]);
}

describe('reading a holdings file', () => {
  it('finds the table under a broker’s heading lines, and counts pledged units', () => {
    const got = readTables([[
      ['', 'Client ID', 'AB1234'], [], ['', 'Equity Holdings Statement as on 2026-12-29'],
      ['', 'Symbol', 'ISIN', 'Sector', 'Quantity Available', 'Quantity Discrepant', 'Quantity Long Term', 'Quantity Pledged (Margin)', 'Quantity Pledged (Loan)', 'Average Price', 'Previous Closing Price', 'Unrealized P&L'],
      ['', '710GS2034', 'IN0020240019', '', '60', '0', '60', '40', '0', '99.5', '101', '150'],
      ['', 'TOTAL', '', '', '60', '', '', '', '', '', '', ''],
    ]]);
    expect(got).toEqual([{ code: 'IN0020240019', name: '710GS2034', units: 100, avg: 99.5, last: 101 }]);
  });

  it('reads the names a second broker uses, and Indian commas', () => {
    const got = readTables([parseCsv('Name,Someone\n\nStock Name,ISIN,Quantity,Average buy price,Buy value,Closing price,Closing value,Unrealised P&L\n"A, B LTD",INE001A01036,"1,200",₹1500.50,1,"1,650.00",1,1\n')]);
    expect(got).toEqual([{ code: 'INE001A01036', name: 'A, B LTD', units: 1200, avg: 1500.5, last: 1650 }]);
  });

  it('reads Groww’s stocks holding statement, summary lines and all', () => {
    const got = readTables([[
      ['Name', 'Someone'], ['Unique Client Code', '123'], [], ['Holdings statement for stocks as on 29-12-2026'], [], ['Summary'], ['Invested Value', '1000'], ['Closing Value', '1100'], ['Unrealised P&L', '100'], [],
      ['Stock Name', 'ISIN', 'Quantity', 'Average buy price', 'Buy value', 'Closing price', 'Closing value', 'Unrealised P&L'],
      ['A LTD', 'INE001A01036', '2', '500', '1000', '550', '1100', '100'],
    ]]);
    expect(got).toEqual([{ code: 'INE001A01036', name: 'A LTD', units: 2, avg: 500, last: 550 }]);
  });

  it('uses the symbol when there is no ISIN', () => {
    const got = readTables([parseCsv('"Instrument","Qty.","Avg. cost","LTP","Invested"\n"710GS2034-GS",10,99,101,990\n')]);
    expect(got[0]).toMatchObject({ code: '710GS2034-GS', units: 10, avg: 99, last: 101 });
    expect(finder(data.bonds)(got[0].code)?.isin).toBe('IN0020240019');
  });

  it('adds up rows in one table, but not a second sheet that repeats the first', () => {
    const t = [['ISIN', 'Quantity', 'Average price'], ['IN0020240019', '10', '100'], ['IN0020240019', '30', '104']];
    expect(readTables([t, t])).toEqual([{ code: 'IN0020240019', name: 'IN0020240019', units: 40, avg: 103, last: null }]);
  });

  it('reads an .xlsx', async () => {
    const got = await readHoldings(xlsx({
      'xl/sharedStrings.xml': '<sst><si><t>ISIN</t></si><si><t>Stock Name</t></si><si><r><t>Quan</t></r><r><t>tity</t></r></si><si><t>A &amp; B</t></si></sst>',
      'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row r="3"><c r="B3" t="s"><v>0</v></c><c r="C3" t="s"><v>1</v></c><c r="E3" t="s"><v>2</v></c></row><row r="4"><c r="A4"/><c r="B4" t="inlineStr"><is><t>INE001A01036</t></is></c><c r="C4" t="s"><v>3</v></c><c r="E4"><v>7</v></c></row></sheetData></worksheet>',
    }));
    expect(got).toEqual([{ code: 'INE001A01036', name: 'A & B', units: 7, avg: null, last: null }]);
  });

  it('says why a file can’t be read', async () => {
    const why = (b: BlobPart) => readHoldings(new Blob([b])).catch((e) => e.why);
    expect(await why('%PDF-1.7')).toBe('not-table');
    expect(await why(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]))).toBe('old-excel');
    expect(await why('hello')).toBe('not-table');
    expect(await why('ISIN,Quantity\n')).toBe('empty');
    expect(await why(new Uint8Array([0x50, 0x4b, 3, 4]))).toBe('broken');
    expect(await why(new Uint8Array(5_000_001))).toBe('too-big');
  });
});

describe('what a portfolio adds up to', () => {
  it('values, sorts and shares out the holdings', () => {
    const s = summarise([hold({}), hold({ code: 'INE001A01036', units: 10, avg: null, last: 1010 }), hold({ code: 'INF204KB17I5', units: 1, avg: 1, last: null })], data, '2026-12-30');
    expect(s.value).toBe(20200);
    expect([s.cost, s.gain, s.missing, s.yearly]).toEqual([9900, 200, 1, 710]);
    expect(s.groups).toEqual([{ group: 'gov', value: 10100, share: 0.5 }, { group: 'shares', value: 10100, share: 0.5 }]);
    expect(s.lines[2].group).toBe('funds');
  });

  it('gives payment dates only when the last day is known', () => {
    expect(summarise([hold({})], data, '2026-12-30').payments).toEqual([]);
    const s = summarise([hold({ matures: '2034-04-08' })], data, '2026-12-30');
    expect(s.payments.map((p) => [p.date, p.amount])).toEqual([['2027-04-08', 355], ['2027-10-08', 355]]);
    expect(summarise([hold({ code: 'IN002026X263' })], data, '2026-12-30').payments).toEqual([{ date: '2027-03-11', amount: 10000, code: 'IN002026X263', final: true }]);
  });

  it('gives no interest figure for gold bonds, and names the largest company', () => {
    const s = summarise([hold({ code: 'SGBDEC26-GB', units: 1 }), hold({ code: 'INE053F07538', units: 10 })], data, '2026-12-30');
    expect(s.yearly).toBe(810);
    expect(s.biggest).toEqual({ issuer: 'IRFC', share: 10200 / 22600 });
    expect(s.ladder).toEqual([{ year: '2027', amount: 10000 }]);
  });
});

describe('alerts', () => {
  it('are reached at the level itself, on the right side', () => {
    const at = (o: object) => reached({ what: 'yield10y', isin: null, direction: 'above', level: 7, ...o }, data);
    expect([at({}), at({ level: 6.6 }), at({ direction: 'below' }), at({ what: 'bond', isin: 'nope' }), at({ what: 'bond', isin: 'IN0020240019', level: 100 })]).toEqual([false, true, true, false, true]);
  });

  it('say what happened, in the language they were set in', () => {
    const en = letter({ what: 'yield10y', isin: null, direction: 'below', level: 6.75, lang: 'en' }, data);
    expect(en.subject).toBe('The 10-year government yield is at 6.60%');
    expect(en.text).toContain('when it fell to 6.75%');
    const hi = letter({ what: 'gold', isin: null, direction: 'above', level: 11900, lang: 'hi' }, data);
    expect(hi.text).toContain('₹12,000');
    expect(hi.text).toContain('/hi/india/portfolio');
  });
});
