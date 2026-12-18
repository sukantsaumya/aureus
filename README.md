# Aureus: bonds & gold, explained

**[bondsexplained.14saumya2004.workers.dev](https://bondsexplained.14saumya2004.workers.dev/)**

A free website that explains Indian bonds, T-bills, fixed deposits and gold bonds in plain language,
in English and Hindi, on live market data that refreshes every evening.

Most Indian savers only know fixed deposits. Government bonds have been open to individuals since
RBI Retail Direct (2021) and bond apps now sell corporate bonds to anyone, but the information is
either jargon for professionals or marketing from the people selling them. Aureus shows today's
numbers, explains what they mean, and checks the prices you're quoted.

## Pages

- **Start here**: what a bond is, in five minutes.
- **Today's rates**: government bond yields from CCIL, gold in rupees from IBJA, India vs US rates,
  and "if I lend ₹X to the government for Y years, what do I get?"
- **Types of bonds, compared**: FDs, T-bills, G-secs, state bonds, Floating Rate Savings Bonds, gold
  bonds, 54EC bonds, tax-free, PSU and corporate bonds, AT1s and debt funds. Pick a goal ("beat my
  FD", "I pay 30% tax"), compare any of them side by side, and see what ₹1 lakh grows to after tax
  at your slab.
- **Where to park money**: savings account, FD, T-bills, a government bond held to maturity, liquid
  and arbitrage funds, ranked by what you keep after tax for your amount, period and slab. Tax is
  modelled by when it's paid (yearly on interest, at sale for funds, as equity for arbitrage funds),
  which is what changes the ranking.
- **Check a bond price**: is the price a bond app quotes fair? Yield to maturity by Indian market
  conventions (30/360, clean price plus accrued), compared with CCIL yields of the nearest
  government bonds, with any markup in rupees.
- **Gold bond calculator**: what a Sovereign Gold Bond is worth after tax under Budget 2026, for
  every RBI exit date.
- **Bond news, explained**: the week's RBI announcements and bond headlines. Code reads what each
  headline claims and checks it against CCIL closing yields; Gemini writes a plain-language
  explanation, which is dropped if it contains any number not in the source or our data, or
  anything resembling advice.
- **Question helper**: answers common questions from its own FAQ, and sends the rest to Gemini,
  grounded in the site's content and today's data.

Every page is also in Hindi, with light and dark modes.

## How it works

```
GitHub Actions, 20:00 IST daily
  pipeline/build.py   CCIL, IBJA, FRED, Yahoo  ->  fit curves  ->  site/public/data/india.json
  pipeline/news.py    RSS + RBI  ->  claim checks  ->  Gemini  ->  site/public/data/news.json
  commit history/ and site/public/data/
        |
        v
Cloudflare Workers Builds (on every push to main)
  site/   Astro + React, built to static pages
  site/worker/index.ts   POST /api/ask only: Gemini fallback for the question helper,
                         rate-limited to 10 questions a minute per visitor
```

CCIL and IBJA publish only recent days, so each run appends what they show to `history/` and the
history grows by itself. If a source is down, the previous day's section is kept and flagged as
stale, so the site never goes blank. The site has no database and no server beyond the one API
route.

## Methods

**Bond curve.** CCIL's daily indicative yields for central government T-bills and bonds (91 days
to 30 years) and benchmark state bonds (SDLs). The central curve is fitted with Nelson-Siegel and
Svensson, and each state bond is compared with the fitted curve at its maturity to show the extra
yield states pay. FBIL's official benchmark uses a cubic spline, so this is an independent fit.

**India vs US.** India's 10-year yield (OECD, monthly, via FRED) against the US 10-year, and
USD/INR.

**Gold in rupees.** IBJA's closing 999 rate, the reference the RBI uses for gold bonds, with Nippon
India Gold BeES scaled to IBJA for the years before that.

**Sovereign Gold Bonds.** Interest at 2.5% a year on the issue price, paid half-yearly; redemption
on RBI exit dates (from year 5) or at maturity; after-tax return as an XIRR. Tax follows Budget
2026, in force from 1 April 2026:

| Case | Gain on redemption |
| --- | --- |
| Subscribed at issue, held to maturity | Exempt |
| Subscribed at issue, early redemption with RBI | Taxable at 12.5% per NISM's reading; disputed, flagged on the site |
| Bought on the exchange | Taxable even at maturity: 12.5% after 12 months, slab rate before |
| Any redemption before 1 April 2026 | Exempt (old rule) |

Interest is taxed at the holder's slab rate every year; 4% cess applies throughout. Surcharge is
ignored. The model is written in Python (`src/sgb.py`) and ported to TypeScript for the site; a
parity test checks the port against cases the Python model generates (`pipeline/sgb_vectors.py`).

This is a learning tool, not investment or tax advice.

Sources: [CCIL](https://www.ccilindia.com/web/ccil/tenorwise-indicative-yields),
[IBJA](https://ibjarates.com/), [FRED](https://fred.stlouisfed.org/), Yahoo Finance (GOLDBEES.NS),
[RBI Retail Direct FAQ](https://www.rbi.org.in/scripts/FS_FAQs.aspx?Id=145),
[NISM on SGB tax after Budget 2026](https://www.nism.ac.in/blog/how-budget-2026-changes-sovereign-gold-bond-sgb-taxation).

## Running it

```bash
# data pipeline (Python 3.11+)
pip install -r requirements.txt
python -m pipeline.build            # writes site/public/data/india.json
GEMINI_API_KEY=... python -m pipeline.news   # optional: news.json

# website (Node 22+)
cd site
npm install
npm run dev                         # http://localhost:4321
```

No keys are needed for market data: every source is public. Without a Gemini key the news page
is built from templates and the question helper answers from its FAQ only.

## Tests

```bash
pip install -r requirements-dev.txt
pytest && ruff check . --exclude site
cd site && npm test
```

Python tests cover the CCIL and IBJA parsers (on saved pages), curve calibration, the SGB tax
cases, the news claim checks and the data cache. Site tests cover bond maths (prices, yield to maturity, duration),
quote checking, the SGB port's parity with Python, the FAQ matcher and the Worker.

## Layout

```
pipeline/            daily data and news jobs
src/                 shared Python: CCIL/IBJA/FRED parsers, curve models, SGB model
history/             CCIL and IBJA history, appended daily
site/                the website (Astro + React, Cloudflare Worker)
tests/               Python tests
research/            the earlier US Treasury analysis (Streamlit), see research/README.md
```

## Research

Aureus started as a fixed income analysis project: US Treasury curve fitting, relative value,
duration, convexity, key rate durations and GARCH volatility. That work is in
[`research/`](research/README.md), with its Streamlit dashboard.

## License

MIT
