# The certificate look

Aureus is drawn like a modern bond certificate: warm paper, deep green ink, fine engraved lines, very large figures and
tear-off coupons. Everything here works in light and dark, English and Hindi, on a 375px phone and up.

See every piece with real data: run `npm run dev` in `site/`, then open `/preview` (English) or `/hi/preview` (Hindi).
The page does not exist in a production build.

## Rules

- A page opens with one `Certificate` holding the page's answer as one `BigNumber`. One certificate per page.
- Rates, results and next steps go on coupons. Longer text and forms go on the page itself or in a `.card`.
- Don't put a card inside a card, or a coupon inside a coupon.
- Gold (`--gold`) is for the logo and gold prices only. Everything else is ink. Warnings are rust (`warn`), never gold.
- Corners are square. No shadows, gradients, blur or glow.
- No labels in capitals, and no letter-spacing on labels. Never put letter-spacing on Hindi.
- Use tokens for every colour. Page-only styles go in that page's scoped `<style>`, not in `global.css`.
- One breakpoint: `900px`. Below it the tab bar shows, and coupon rows stack.
- Hidden text for screen readers: `class="visually-hidden"`.

## Pieces

The `.tsx` pieces work in both places. In an `.astro` file they render to plain HTML with no JavaScript, so leave out
`client:*`. Inside a React component, import them as usual. `Field` and `Segmented` need React.

```ts
import { BigNumber, Button, Certificate, CouponStrip, Explain, Field, Notice, Segmented, Table } from '../components/ui';
import Section from '../components/ui/Section.astro'; // .astro files only
```

### Certificate and BigNumber

```astro
<div class="wrap" style="margin-top: var(--s8)">
  <Certificate>
    <h1>Lend to the government for a year</h1>
    <BigNumber label="Today's rate" value={pct(bill.ytm)} unit="a year" note="Before tax." />
  </Certificate>
</div>
```

`Certificate`: `rosette={false}` drops the round engraving. `BigNumber`: `size="section"` for a smaller answer further
down the page, `gold` for a gold price. When the number is the headline, set the `h1` to `font-size: var(--size-h2)`.

### CouponStrip

```astro
<CouponStrip label="Today's rates" items={[
  { label: '3 months', value: '6.11%', note: 'a year' },
  { label: 'Gold, per gram', value: rupees(gold.latest.per_gram), gold: true },
]} />
<CouponStrip layout="stack" items={[
  { value: 'Park money', note: "See what's left after tax", href: href(lang, '/india/park-money'), words: true },
]} />
```

`row` (the default) holds two to four coupons side by side and stacks on phones; `stack` always stacks. `words` is for a
value made of words. `href` makes the whole coupon a link; `action` adds a line of link text. In React, `Coupon` draws a single one.

### Section

```astro
<Section id="gold" title="Gold in rupees" aside="IBJA, 24 Dec 2026">…</Section>
```

Gives the ruled heading, the page width and the space above. `aside` is for the source and date.

### Button

```tsx
<Button href="/start">Learn from scratch</Button>
<Button variant="ghost" onClick={reset}>Start again</Button>
```

A link with `href`, otherwise a button. One primary button per screen; the rest are `ghost`. In a row: `<div class="btn-row">`.

### Field

```tsx
<Field label="Amount" prefix="₹" hint="Minimum ₹1,000" error={low ? 'Enter ₹1,000 or more.' : undefined}>
  <input type="number" inputMode="numeric" value={amount} onChange={…} />
</Field>
```

Takes one `<input>` or `<select>` and connects the label, hint and error to it. `error` replaces `hint`.
For big radio choices use the plain classes: `<fieldset class="field"><legend>…</legend><div class="choice"><label>…`.

### Segmented

```tsx
<Segmented label="How long" options={[{ value: 1, label: '1 year' }, { value: 5, label: '5 years' }]} value={years} onChange={setYears} />
```

For two to four short options. For filters that wrap onto several lines use `<div class="chips-row">` with `aria-pressed` buttons.

### Table

```tsx
<Table caption="Central government bonds" columns={['Bond', 'Yield']} rows={bonds.map((b) => [b.name, pct(b.ytm)])} />
```

The first cell of each row is its heading. A wide table scrolls inside its own box. `hideCaption` keeps the caption for screen readers only.

### Notice

```tsx
<Notice title="In short:">One year pays 6.73%.</Notice>
<Notice tone="warn" title="Heads up:">Selling early can be slow.</Notice>
```

### Explain

```tsx
<p>The bond's <Explain meaning="The yearly return if you hold to maturity.">yield</Explain> is 7.25%.</p>
```

Tap, click or press Enter on the word; Esc closes it. Keep `meaning` to one or two sentences. This replaces the older
hover-only `.term`. Don't use it inside a link or a button.

### Plain classes

`.wrap` (page width), `.card` (paper sheet), `.grid` with `.grid-2`, `.grid-3` or `.grid-4`, `.muted`, `.small`, `.num`, `.band` (a line of
engraved braid), `details.more` (a disclosure), `.steps`, `.glossary`, `.calc-grid` with `.calc-result` (form beside a sticky
result), `.result-hero`, `.breakdown`, `.legend`, `.link-button`.

## Tokens

| Group | Names |
|---|---|
| Paper | `--page` (canvas), `--surface` (sheets), `--surface-2` (quiet fills), `--coupon` |
| Ink | `--text`, `--text-2` (secondary), `--accent` (green ink: links, headings, figures), `--accent-ink` (text on it), `--accent-soft` |
| Lines | `--line` (hairlines), `--axis` (input borders, chart axes), `--engrave` (patterns) |
| Meaning | `--good`, `--bad`, `--info-bg`, `--info-line`, `--warn-bg`, `--warn-line`, `--focus` |
| Gold | `--gold`, `--gold-soft`, `--logo*` |
| Charts | `--series-1`, `--series-2`, `--series-3` |
| Type | `--font`, `--font-display` with `font-stretch: var(--display-wdth)`; `--size-face`, `--size-h1`, `--size-h2`, `--size-h3`, `--size-figure`, `--size-small` |
| Space | `--s1` 4px, `--s2` 8, `--s3` 12, `--s4` 16, `--s6` 24, `--s8` 32, `--s12` 48, `--s16` 64, `--s24` 96; `--section` between sections; `--gutter`; `--max` |
| Fixed bars | `--header-h` (sticky header, wide screens), `--tabbar-h` (phone tab bar, 0 on wide screens) |
| Patterns | `--band`, `--field`, `--rosette` for CSS masks; `--frame` for `border-image` |

Weights are 400, 600 and 650 (headings and figures). Body text is 17px; nothing goes below 12px.

## Header, tab bar and question helper

- The menu lives in `NAV` in `src/lib/i18n.ts`; the header, tab bar, second-row menu and footer all read it.
- Tools has no page of its own. Its menu item opens a panel with the three tools.
- The helper's button has its own place: the last cell of the tab bar on phones, the right end of the header on wide
  screens. Keep the class names `ask-launcher` and `ask-panel`, or move the positioning rules with them.
- Anything sticky needs `top: calc(var(--header-h) + 16px)`. Anything fixed to the bottom needs `bottom: calc(var(--tabbar-h) + 12px)`.
- Set `CONTACT_EMAIL` in `src/lib/i18n.ts` to show the contact link in the footer.

## Rebuilding an older page

The end of `global.css` has a "bridge" block that dresses pages not rebuilt yet, using `#main` selectors that beat scoped
styles. Use new class names in a rebuilt page so those rules don't touch it, and report which bridge rules can go.

The patterns come from `python3 scripts/guilloche.py`.
