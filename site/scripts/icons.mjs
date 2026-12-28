// Builds public/logo.svg, favicon.svg, favicon.ico and apple-touch-icon.png from the outlines in src/lib/logo.json.
// Run from site/ after `npm ci`: node scripts/icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp'; // comes with Astro

const logo = JSON.parse(readFileSync('src/lib/logo.json', 'utf8'));
const GREEN = '#143628';
const gradient = (stops) => `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">${stops.map((c, i) => `<stop offset="${i / 2}" stop-color="${c}"/>`).join('')}</linearGradient></defs>`;

/** The mark on a green tile. `fill` is how much of the tile's width it takes; `r` rounds the corners. */
const tile = ({ w, h, d }, fill, r) => {
  const s = (1000 * fill) / w;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">${gradient(['#f4dea2', '#e6bd63', '#d2a045'])}<rect width="1000" height="1000" rx="${r}" fill="${GREEN}"/>`
    + `<path transform="translate(${((1000 - w * s) / 2).toFixed(1)} ${((1000 - h * s) / 2).toFixed(1)}) scale(${s.toFixed(4)})" fill="url(#g)" d="${d}"/></svg>\n`;
};
const png = (svg, size) => sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png().toBuffer();

// README and other pages, on white or black: a middle gold that shows on both.
writeFileSync('public/logo.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${logo.full.w} ${logo.full.h}">${gradient(['#c99a35', '#b8891e', '#a5780f'])}<path fill="url(#g)" d="${logo.full.d}"/></svg>\n`);
writeFileSync('public/favicon.svg', tile(logo.small, 0.86, 190));
writeFileSync('public/apple-touch-icon.png', await sharp(await png(tile(logo.full, 0.76, 0), 180)).flatten({ background: GREEN }).png().toBuffer()); // iOS rounds it

// .ico: PNG images behind a small directory
const sizes = [16, 32, 48];
const images = [await png(tile(logo.tiny, 0.88, 150), 16), await png(tile(logo.small, 0.86, 190), 32), await png(tile(logo.small, 0.86, 190), 48)];
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let at = head.length;
images.forEach((img, i) => {
  const e = 6 + 16 * i;
  head.writeUInt8(sizes[i], e);
  head.writeUInt8(sizes[i], e + 1);
  head.writeUInt16LE(1, e + 4);
  head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(img.length, e + 8);
  head.writeUInt32LE(at, e + 12);
  at += img.length;
});
writeFileSync('public/favicon.ico', Buffer.concat([head, ...images]));
