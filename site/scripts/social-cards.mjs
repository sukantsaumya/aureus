// Draws the link-preview images in public/social/ (1200 by 630) from the words in src/lib/seo.ts.
// Run from site/ after `npm ci`: node scripts/social-cards.mjs   (needs Node 22.18+ and Chromium; set CHROMIUM if it is elsewhere)
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp'; // comes with Astro

const src = readFileSync('src/lib/seo.ts', 'utf8');
const CARDS = [...src.matchAll(/file: '([^']+)', en: (['"])(.+?)\2, hi: '([^']+)'/g)].map(([, file, , en, hi]) => ({ file, en, hi }));
if (!CARDS.length) throw new Error('no cards found in src/lib/seo.ts');
const file = (p) => `file://${resolve(p)}`;
const font = (family, pkg, name) => `@font-face{font-family:'${family}';font-weight:100 900;src:url('${file(`node_modules/@fontsource-variable/${pkg}/files/${name}-wght-normal.woff2`)}')}`;
const logo = readFileSync('src/components/Logo.astro', 'utf8');
const word = logo.match(/viewBox="-12 -718 4747 732"[^>]*>\s*<path d="([^"]+)"/)[1];

const page = (text, lang) => `<!doctype html><meta charset="utf-8"><style>
${font('Playfair', 'playfair-display', 'playfair-display-latin')}
${font('Raleway', 'raleway', 'raleway-latin')}
${font('Deva', 'noto-sans-devanagari', 'noto-sans-devanagari-devanagari')}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;padding:36px;background:#f6f1e4;color:#143628;overflow:hidden}
.out{height:100%;border:4px solid #143628;padding:7px;background:#faf7ee}
.in{height:100%;border:2px solid #143628;position:relative;overflow:hidden}
.band{height:52px;background:#f1ebda;border-bottom:2px solid #143628;padding:14px 24px}
.band i{display:block;height:24px;background:#143628;-webkit-mask:url('${file('public/motifs/band.svg')}') 0 50%/160px 24px round no-repeat}
.rose{position:absolute;right:-150px;top:60px;width:600px;height:600px;background:#143628;opacity:.24;-webkit-mask:url('${file('public/motifs/rosette.svg')}') center/contain no-repeat}
.body{position:absolute;inset:52px 64px 0;display:flex;flex-direction:column;justify-content:space-between;padding:44px 0 40px}
.logo{display:flex;align-items:center;gap:20px}.logo img{height:62px}.logo svg{height:32px;fill:#8a640a}
h1{font:700 ${lang === 'hi' ? '78px/1.35' : '88px/1.08'} Playfair,Deva;letter-spacing:${lang === 'hi' ? 0 : '-.01em'};max-width:860px;text-wrap:balance}
p{font:600 28px/1.4 Raleway,Deva;color:#2c4d3e}
</style><div class="out"><div class="in"><div class="band"><i></i></div><div class="rose"></div><div class="body">
<div class="logo"><img src="${file('public/favicon.svg')}"><svg viewBox="-12 -718 4747 732"><path d="${word}"/></svg></div>
<h1 lang="${lang}">${text}</h1><p>aureus.amplify.app${lang === 'hi' ? '/hi' : ''}</p></div></div></div>`;

mkdirSync('public/social', { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'social-'));
for (const card of CARDS)
  for (const lang of ['en', 'hi']) {
    const html = join(tmp, 'card.html');
    writeFileSync(html, page(card[lang], lang));
    const shot = join(tmp, 'card.png');
    execFileSync(process.env.CHROMIUM ?? '/usr/bin/chromium', ['--headless', '--hide-scrollbars', '--allow-file-access-from-files', `--user-data-dir=${tmp}/profile`,
      '--virtual-time-budget=3000', '--window-size=1200,630', `--screenshot=${shot}`, `file://${html}`], { stdio: 'ignore' });
    await sharp(shot).png({ palette: true, colours: 48, effort: 10 }).toFile(`public/social/${card.file}-${lang}.png`); // a few flat inks: a small palette is enough
  }
rmSync(tmp, { recursive: true, force: true });
