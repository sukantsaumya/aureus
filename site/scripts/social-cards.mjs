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
const logo = JSON.parse(readFileSync('src/lib/logo.json', 'utf8'));
const outline = ({ w, h, d }) => `<svg viewBox="0 0 ${w} ${h}"><path d="${d}"/></svg>`;

const page = (text, lang) => `<!doctype html><meta charset="utf-8"><style>
${font('Playfair', 'playfair-display', 'playfair-display-latin')}
${font('Raleway', 'raleway', 'raleway-latin')}
${font('Deva', 'noto-sans-devanagari', 'noto-sans-devanagari-devanagari')}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;padding:34px;background:#fff;color:#143628;overflow:hidden}
.body{height:100%;display:flex;flex-direction:column;justify-content:space-between;padding:54px 66px 46px;border:5px solid transparent;border-radius:30px;box-shadow:0 10px 40px rgb(240 190 50 / .3);
background:linear-gradient(#fff,#fff) padding-box,linear-gradient(135deg,#d39a00,#ffdc73 30%,#d39a00 60%,#ffdc73 80%,#d39a00) border-box}
.logo{display:flex;align-items:center;gap:20px}.logo svg{height:34px;fill:#b87f00}.logo svg:first-child{height:64px}
h1{font:700 ${lang === 'hi' ? '78px/1.35' : '88px/1.08'} Playfair,Deva;letter-spacing:${lang === 'hi' ? 0 : '-.01em'};max-width:1000px;text-wrap:balance}
p{font:600 28px/1.4 Raleway,Deva;color:#2c4d3e}
</style><div class="body">
<div class="logo">${outline(logo.full)}${outline(logo.word)}</div>
<h1 lang="${lang}">${text}</h1><p>aureus.sukantsaumya.tech${lang === 'hi' ? '/hi' : ''}</p></div>`;

mkdirSync('public/social', { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'social-'));
for (const card of CARDS)
  for (const lang of ['en', 'hi']) {
    const html = join(tmp, 'card.html');
    writeFileSync(html, page(card[lang], lang));
    const shot = join(tmp, 'card.png');
    execFileSync(process.env.CHROMIUM ?? '/usr/bin/chromium', ['--headless', '--hide-scrollbars', '--allow-file-access-from-files', `--user-data-dir=${tmp}/profile`,
      '--virtual-time-budget=3000', '--window-size=1200,630', `--screenshot=${shot}`, `file://${html}`], { stdio: 'ignore' });
    await sharp(shot).png({ palette: true, colours: 128, effort: 10 }).toFile(`public/social/${card.file}-${lang}.png`); // few inks: a small palette holds them and the soft gold
  }
rmSync(tmp, { recursive: true, force: true });
