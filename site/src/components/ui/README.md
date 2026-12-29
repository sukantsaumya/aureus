# The look

White paper, deep green ink, and one main panel per page: rounded, with a thin gold edge in Light and a step of colour in the
dark themes. The rest is plain text, hairlines and quiet fills. Everything here works in all three themes, English and Hindi,
on a 320px phone and up.

See every piece with real data: run `npm run dev` in `site/`, then open `/preview` (English) or `/hi/preview` (Hindi).
The page does not exist in a production build.

## Themes

Light, Dark (green) and Graphite. `light-dark()` holds the first two. Graphite is one block of colours in `global.css`
under `:root[data-theme='graphite']`, plus the home calculator's bar in `Home.astro`. Shapes, sizes and spacing are the same in
all three. In a component, use a named colour
such as `--box`, `--open` or `--hover-bg`; a bare `light-dark()` there would show the green in Graphite. With nothing saved,
the page follows the system: Light or Dark. All three print like Light.

## Rules

- A page opens with one `Certificate` holding its answer or its calculator. One certificate per page.
- Rates and results go on coupons. "Where next" links go in `Routes`. Longer text goes on the page itself or in a `.card`.
- Don't put a card inside a card, or a coupon inside a coupon.
- Gold (`--gold`) is for the logo and gold prices only. Everything else is ink. Warnings are red (`warn`), never gold.
- `#f0b90f` is for thin solid lines in Light (`--gold-line`, `--gold-top`, `--frame-line`). If one looks heavy, make it thinner, not
  paler. It is too light for text, and never the only sign of a state. No cream, beige or mustard fills.
- Corners: `--r-panel` on panels and cards, `--r-ctl` on controls, `--r-in` on a choice inside its strip. One soft shadow,
  `--lift`. No glows, gradients, dashed lines or dark outlines round boxes. Only things you type in have an outline.
- A chosen option looks the same everywhere: one rule in `global.css`, using `--pick`, `--pick-ink` and `--pick-line`. Add a new
  kind of control to that rule instead of styling it on the page.
- Two faces: Playfair Display for headings and big figures, Raleway for text and labels. No capitals or letter-spacing on labels.
- Digits: put `.num` on figures that must line up in a column. Tables and inputs already do it.
- Don't use the `font:` shorthand with a family: it resets the full-height digits and Playfair falls back to old-style ones.
- Use tokens for every colour, and the size scale and 4px spacing steps for everything else. Page-only styles go in that page's scoped `<style>`, not in `global.css`.
- One breakpoint: `900px`. Below it the tab bar shows, and coupon rows stack.
- Hidden text for screen readers: `class="visually-hidden"`.

## Pieces

The `.tsx` pieces work in both places. In an `.astro` file they render to plain HTML with no JavaScript, so leave out
`client:*`. Inside a React component, import them as usual. `Field`, `MoneyInput` and `Segmented` need React.

```ts
import { BigNumber, Button, Certificate, CouponStrip, Explain, Field, MoneyInput, Notice, Routes, Segmented, Table } from '../components/ui';
import Section from '../components/ui/Section.astro'; // .astro files only
```

### Certificate and BigNumber

```astro
<div class="wrap" style="margin-top: var(--s8)">
  <Certificate title="Today's rates" foot="CCIL, 24 Dec 2026">
    <BigNumber center label="Today's rate" value={pct(bill.ytm)} unit="a year" note="Before tax." />
  </Certificate>
</div>
```

`title` and `foot` are plain lines at the top and bottom; leave either out. A `foot` is for a date or an ID, not for saying what
comes next. Leave `title` out when it would only repeat the page heading, and pass `label` instead so screen readers still hear the panel's name. A calculator puts its inputs first and its answer second,
in the HTML and on screen. Keep both to a few words so they fit a phone. `BigNumber`:
`center`, `size="section"` for a smaller answer further down the page, `gold` for a gold price. A ruled line inside a
certificate: `<p class="ledger-line"><span>Today's rate</span><span>7.13% a year</span></p>`.
`demo/Estimator.tsx` shows a whole calculator on a certificate.

### CouponStrip

```astro
<CouponStrip label="Today's rates" items={[
  { name: '3-month T-bill', note: 'Buy for less, get the full amount', value: pct(bill.ytm), unit: 'a year' },
  { name: 'Gold', note: 'IBJA 999', value: rupees(gold.latest.per_gram), unit: 'per gram', gold: true },
]} />
```

`row` (the default) holds two to four coupons side by side and stacks on phones; `layout="stack"` always stacks.

### Routes

```astro
<Routes items={[
  { title: 'I have money to park', note: "See what's left after tax", href: href(lang, '/india/park-money') },
]} />
```

One boxed link per destination. `layout="row"` puts them side by side on wide screens; `current` marks the page being viewed.

### Section

```astro
<Section id="gold" title="Gold in rupees" aside="IBJA, 24 Dec 2026">…</Section>
```

Gives the heading, the page width and the space above. `aside` is for the source and date. `compact` swaps the large heading for a small label.

### Button

```tsx
<Button href="/start">Learn from scratch</Button>
<Button variant="ghost" onClick={reset}>Start again</Button>
```

A link with `href`, otherwise a button. One primary button per screen; the rest are `ghost`. In a row: `<div class="btn-row">`.

### Field

```tsx
<Field label="Amount" prefix="₹" hint="Minimum ₹1,000" error={low ? 'Enter ₹1,000 or more.' : undefined}>
  <MoneyInput value={amount} onChange={setAmount} />
</Field>
```

Takes one `<input>`, `<select>` or `MoneyInput` and connects the label, hint and error to it. `error` replaces `hint`; `aside` is a
small unit at the other end of the label line. `MoneyInput` shows Indian commas (1,00,000) and hands you a number.
For big radio choices use the plain classes: `<fieldset class="field"><legend>…</legend><div class="choice"><label>…`.

### Segmented

```tsx
<Segmented label="How long" options={[{ value: 1, label: '1 year' }, { value: 5, label: '5 years' }]} value={years} onChange={setYears} />
```

Radio buttons underneath, so arrow keys work. For two to four short options. For filters that wrap onto several lines use `<div class="chips-row">` with `aria-pressed` buttons.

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

Tap, click or press Enter on the word; Esc closes it. Keep `meaning` to one or two sentences. Don't use it inside a link or a button.

### Plain classes

`.wrap` (page width), `.card` (paper sheet), `.grid` with `.grid-2`, `.muted`, `.small`, `.num`, `.label`, `.ledger-line`, `details.more` (a disclosure), `.steps`, `.glossary`, `.breakdown`, `.link-button`.

## Tokens

| Group | Names |
|---|---|
| Paper | `--page` (canvas), `--surface` (sheets), `--surface-2` (empty part of a bar), `--band-bg` (quiet fills), `--open` (main panel), `--field` (inputs), `--track`, `--tile`, `--chip` (choices) |
| Ink | `--text`, `--text-2` (secondary), `--accent` (ink fill: buttons, selected, links), `--accent-ink` (text on it), `--accent-soft` |
| Lines | `--line` (hairlines), `--rule` (totals, table heads), `--axis` (inputs, chart axes), `--gold-line`, `--gold-top`, `--frame-line` |
| Meaning | `--good`, `--bad`, `--info-bg`, `--warn-bg`, `--focus`, `--live` (bars, arrows, current item), `--pick*` (chosen) |
| Gold | `--gold`, `--logo*` |
| Charts | `--series-1`, `--series-2` |
| Type | `--font`, `--font-display`, `--font-figures`; `--size-face`, `--size-h1`, `--size-h2`, `--size-num`, `--size-figure`, `--size-h3`, `--size-lead`, `--size-small` |
| Space | `--s1` 4px, `--s2` 8, `--s3` 12, `--s4` 16, `--s6` 24, `--s8` 32, `--s12` 48, `--s16` 64, `--s24` 96; `--section` between sections; `--pad` inside a panel; `--top` above a page heading; `--gutter`; `--max` |
| Shape | `--r-panel`, `--r-ctl`, `--r-in`, `--lift` |
| Fixed bars | `--header-h` (sticky header, wide screens), `--tabbar-h` (phone tab bar, 0 on wide screens) |

Weights are 500 (text) and 600 (labels, names, headings, figures). Body text is 17px; nothing goes below 12px.

## Header, tab bar and question helper

- The menu lives in `NAV` in `src/lib/i18n.ts`; the header, tab bar, second-row menu and footer all read it.
- Tools has no page of its own. Its menu item opens a panel with the three tools.
- The helper's button is at the right end of the header on every screen, so it never covers the page. Keep the class
  names `ask-launcher` and `ask-panel`, or move the positioning rules with them.
- The tab bar has five items. The footer leaves room for it and for the phone's safe area.
- Anything sticky needs `top: calc(var(--header-h) + 16px)`. Anything fixed to the bottom needs `bottom: calc(var(--tabbar-h) + 12px)`.
- The footer's contact link is `CONTACT_URL` in `src/lib/i18n.ts`; the source code link is `SOURCE_URL`, just below it.

## Generated files

The small font files in `fonts/` come from `python3 scripts/fonts.py`;
the font list at the top of `global.css` covers English, Hindi and ₹. Other alphabets and rare symbols fall back to a system font.
