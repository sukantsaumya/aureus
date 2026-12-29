<div align="center">

<img src="site/public/logo.svg" alt="Aureus logo" width="96">

# Aureus

**Indian bonds, T-bills, fixed deposits and gold bonds, explained in plain language on live market data.**

English and हिन्दी · light and dark · rates refreshed every evening, news every 3 hours

[**Open the live site →**](https://aureus.sukantsaumya.tech/)

[![Live site](https://img.shields.io/badge/live-aureus.sukantsaumya.tech-0f5c4a?style=flat-square)](https://aureus.sukantsaumya.tech/)
[![Daily data](https://img.shields.io/github/actions/workflow/status/sukantsaumya/aureus/daily-data.yml?label=daily%20data&style=flat-square)](https://github.com/sukantsaumya/aureus/actions/workflows/daily-data.yml)
[![Astro](https://img.shields.io/badge/Astro-7-bc52ee?style=flat-square&logo=astro&logoColor=white)](https://astro.build/)
[![AWS Amplify](https://img.shields.io/badge/AWS-Amplify-ff9900?style=flat-square&logo=awsamplify&logoColor=white)](https://aws.amazon.com/amplify/)
[![Python](https://img.shields.io/badge/Python-3.11+-3776ab?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-c99a48?style=flat-square)](LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/home-dark.webp">
  <img src="docs/screenshots/home-light.webp" alt="Aureus home page: 'Government bonds, made simple', with a calculator showing ₹1,00,000 lent for 5 years returns ₹1,35,655 at today's rate" width="100%">
</picture>

</div>

## Why it exists

Most Indian savers only know fixed deposits. Individuals have been able to buy government bonds
directly since RBI Retail Direct launched in 2021, and bond apps now sell corporate bonds to anyone.
But what's written about them is either jargon for professionals or marketing from the people
selling them.

Aureus shows today's numbers, explains what they mean, and checks the prices you're quoted. It runs
on public data, with no cookies or ads, and an account only for people who want to save a portfolio. Cloudflare Web Analytics counts page visits; the
[privacy page](https://aureus.sukantsaumya.tech/privacy/) says what that records.

## Contents

- [Screenshots](#screenshots)
- [Features](#features)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Methods](#methods)
- [Running it locally](#running-it-locally)
- [Tests](#tests)
- [Project layout](#project-layout)
- [Background](#background)

## Screenshots

<table>
  <tr>
    <td width="50%"><a href="https://aureus.sukantsaumya.tech/india/park-money/"><img src="docs/screenshots/park-money.webp" alt="Where to park money: five options ranked by what you keep after tax"></a></td>
    <td width="50%"><a href="https://aureus.sukantsaumya.tech/india/"><img src="docs/screenshots/todays-rates.webp" alt="Today's rates in dark mode: the 10-year rate, a table of T-bill and bond yields, and the fitted yield curve"></a></td>
  </tr>
  <tr>
    <td><b>Park money.</b> Savings account, FD, T-bills, liquid and arbitrage funds ranked by what you keep after tax.</td>
    <td><b>Today's rates.</b> CCIL yields, a fitted Nelson-Siegel curve and what the numbers mean (dark mode).</td>
  </tr>
  <tr>
    <td><a href="https://aureus.sukantsaumya.tech/india/check-quote/"><img src="docs/screenshots/check-quote.webp" alt="Check a bond price: enter a bond app's quote and get a verdict on whether it's fair"></a></td>
    <td><a href="https://aureus.sukantsaumya.tech/india/gold-bond/"><img src="docs/screenshots/gold-bond.webp" alt="Gold bond calculator: Sovereign Gold Bond value after tax"></a></td>
  </tr>
  <tr>
    <td><b>Check a price.</b> Is a bond app's quote fair? Yield to maturity compared with the market, with any markup in rupees.</td>
    <td><b>Gold bond.</b> What a Sovereign Gold Bond pays back after tax under Budget 2026, for every exit date.</td>
  </tr>
  <tr>
    <td><a href="https://aureus.sukantsaumya.tech/india/bond-types/"><img src="docs/screenshots/bond-types.webp" alt="Which kind of bond fits: pick a goal and compare types side by side"></a></td>
    <td><a href="https://aureus.sukantsaumya.tech/india/news/"><img src="docs/screenshots/news.webp" alt="Bond news, explained: headlines checked against closing yields"></a></td>
  </tr>
  <tr>
    <td><b>Compare types.</b> Twelve kinds of bonds, deposits and funds described the same way, filtered by goal and compared side by side.</td>
    <td><b>News.</b> The week's headlines in plain language, checked against the day's closing yields.</td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/mobile.webp" alt="Aureus on a phone: Hindi home page, today's rates in dark mode, and the after-tax ranking" width="85%">
  <br>
  <sub>On a phone: the Hindi home page, today's rates in dark mode, and the after-tax ranking.</sub>
</p>

## Features

| Page | What it does |
| --- | --- |
| **Learn** | What a bond is, in five short steps. |
| **Home** | "If I lend ₹X to the government for Y years, what do I get?" at today's yields. |
| **Today's rates** | Government bond yields from CCIL, gold in rupees from IBJA, and India vs US rates. |
| **Compare types** | FDs, T-bills, G-secs, state bonds, Floating Rate Savings Bonds, gold bonds, 54EC, tax-free, PSU and corporate bonds, AT1s and debt funds. Pick a goal ("beat my FD", "I pay 30% tax"), compare any of them side by side, and see what ₹1 lakh grows to after tax at your slab. |
| **Find a bond** | All ~1,100 bonds that trade on NSE (central and state government bonds, T-bills, every Sovereign Gold Bond tranche, tax-free and company bonds), searchable by name, issuer, state, ISIN or symbol. Each has its own page with its price history, yield to maturity, how much its price moves if rates change, how often it trades, and how it's taxed and bought. |
| **ETFs** | What a gold or bond ETF leaves you after its fee, trading costs and tax; how the types compare, with sources; and a list of funds that links to their official pages. |
| **Park money** | Savings account, FD, T-bills, a government bond held to maturity, liquid and arbitrage funds, ranked by what you keep after tax for your amount, period and slab. Tax is modelled by when it's paid (yearly on interest, at sale for funds, as equity for arbitrage funds), because the timing is what changes the ranking. |
| **Check a price** | Yield to maturity by Indian market conventions (30/360, clean price plus accrued interest), compared with CCIL yields of the nearest government bonds, with any markup in rupees. |
| **Gold bond** | What a Sovereign Gold Bond is worth after tax under Budget 2026, for every RBI exit date. |
| **News** | The week's RBI announcements and bond headlines. Code checks each headline's claim against CCIL closing yields, then Gemini writes a plain-language explanation. That explanation is dropped if it contains any number not found in the source or the site's data, or anything that reads like advice. |
| **Question helper** | Answers common questions from its own FAQ, and sends the rest to Gemini, grounded in the site's content and today's data. |

Every page is also available in Hindi, in light and dark modes, and works on phones.

## How it works

```mermaid
flowchart LR
    subgraph Daily["GitHub Actions · 20:00 IST daily, news also every 3 hours"]
        A["pipeline/build.py<br/>CCIL · IBJA · OECD · Treasury · Yahoo"] --> B["Fit yield curves"]
        B --> C["site/public/data/india.json"]
        D["pipeline/news.py<br/>RSS · RBI"] --> E["Claim checks"] --> F["Gemini"] --> G["site/public/data/news.json"]
        N["pipeline/bonds.py<br/>NSE daily bhavcopy"] --> O["Parse every bond"] --> P["site/public/data/bonds.json"]
    end
    C & G & P --> H["Commit history/ and data/"]
    H -->|push to main| I["AWS Amplify (Gen 3)"]
    I --> J["Static Astro + React pages"]
    I --> K["Node.js server: POST /api/ask<br/>Gemini fallback, 10 req/min"]
```

CCIL and IBJA only publish their last few days of data, so each run appends what they show to `history/`
and the history grows over time. If a source is down, the previous day's section is kept and
flagged as stale, so the site never goes blank. None of this uses a database, so the public
pages keep working if the accounts service is down.

News is checked every 3 hours by its own job (`.github/workflows/news.yml`), which commits only when a
story, explanation or check has changed, so quiet hours don't trigger a rebuild. The date on the news
page is the last change, not the last look. GitHub can start scheduled jobs late, sometimes by hours.

**My portfolio.** The page reads a broker's holdings file (.xlsx or .csv) inside the browser (`site/src/lib/importHoldings.ts`),
matches it to the bonds above and adds it up (`site/src/lib/portfolio.ts`). The list stays in the browser unless the reader makes an
account. To run it with accounts: `aws amplifygen3 local run` in `site/` (needs Docker). `npm run alerts` in `site/` emails
people whose alert level has been reached; `.github/workflows/alerts.yml` runs it every evening for the live site.

## Tech stack

| Layer | Tools |
| --- | --- |
| Data pipeline | Python 3.11+, NumPy, pandas, SciPy |
| Website | Astro 7, React 19, TypeScript, static output |
| API | Two Node.js routes on Amplify compute: questions (rate limited per visitor) and account deletion |
| Accounts | Amplify Gen 3 backend: Postgres with row level security, email sign-in. Tables in `site/migrations/` |
| AI | Google Gemini (news explanations and question fallback), with checks on every number it outputs |
| Hosting and CI | AWS Amplify Gen 3 (deploys on push), GitHub Actions (daily data, news every 3 hours) |
| Tests | pytest, ruff, Vitest |

## Methods

**Bond curve.** CCIL's daily indicative yields for central government T-bills and bonds (91 days
to 30 years) and benchmark state bonds (SDLs). The central curve is fitted with Nelson-Siegel and
Svensson models, and each state bond is compared with the fitted curve at its maturity to show the
extra yield states pay. FBIL's official benchmark uses a cubic spline, so this is an independent fit.

**India vs US.** India's 10-year yield (OECD, monthly) against the US 10-year (US Treasury), and
USD/INR (Yahoo Finance; months before 2004 from FRED, kept in `history/`).

**Gold in rupees.** IBJA's closing 999 rate, which the RBI uses as the reference for gold bonds.
For the years before IBJA's data starts, Nippon India Gold BeES prices are scaled to IBJA.

**Sovereign Gold Bonds.** Interest at 2.5% a year on the issue price, paid half-yearly; redemption
on RBI exit dates (from year 5) or at maturity; after-tax return as an XIRR. Tax follows Budget
2026, in force from 1 April 2026:

| Case | Gain on redemption |
| --- | --- |
| Subscribed at issue, held to maturity | Exempt |
| Subscribed at issue, early redemption with RBI | Taxable at 12.5% per NISM's reading; disputed, flagged on the site |
| Bought on the exchange | Taxable even at maturity: 12.5% after 12 months, slab rate before |
| Any redemption before 1 April 2026 | Exempt (old rule) |

Interest is taxed at the holder's slab rate every year, and the 4% cess applies throughout.
Surcharge is ignored. The model is written in Python (`src/sgb.py`) and ported to TypeScript for
the site. A parity test checks the TypeScript port against test cases generated by the Python
model (`pipeline/sgb_vectors.py`).

**Every bond.** NSE publishes each trading day's closing prices as a public file (the bhavcopy). Bonds sit beside shares in their own series: GS, SG, TB and GB for central government, state, T-bill and gold bonds, and N, Y and Z series for company and PSU bonds. The pipeline keeps every day it sees in `history/nse_bonds.csv`. From a bond's short NSE name it reads the coupon, the maturity (exact for T-bills and some company bonds, otherwise the year) and the kind of bond. The issuer comes from the ISIN, which carries the issuer's code, looked up in NSE's list of listed companies. Yield to maturity is solved from the last price, with half-yearly coupons for government bonds and yearly ones for the rest. NSE's prices include the interest built up since the last payment, so that is taken out first; the payment day comes from the maturity date, or from the day the price drops by one payment. Where neither is known, the page shows the yield as an estimate or a range, or leaves it out if it could be too far off. A bond close to maturity gets no yield either: under two years when only the year is known, under six months when the date is. Bonds that haven't traded in the last three months drop out of the list.

**Where to park money.** Liquid funds are estimated as the 3-month T-bill yield minus a 0.2% fee,
and arbitrage funds as 0.5% below that. The page labels these as estimates, and visitors can edit
the FD and savings rates.

> [!NOTE]
> Aureus is a learning tool, not investment or tax advice. Rates change daily; check with your
> bank or broker before investing.

**Sources:** [CCIL](https://www.ccilindia.com/web/ccil/tenorwise-indicative-yields) ·
[IBJA](https://ibjarates.com/) · [NSE bhavcopy](https://www.nseindia.com/all-reports) · [OECD](https://www.oecd.org/en/data/indicators/long-term-interest-rates.html) · [US Treasury](https://home.treasury.gov/resource-center/data-chart-center/interest-rates) · Yahoo Finance (GOLDBEES.NS, INR=X) ·
[RBI Retail Direct FAQ](https://www.rbi.org.in/scripts/FS_FAQs.aspx?Id=145) ·
[NISM on SGB tax after Budget 2026](https://www.nism.ac.in/blog/how-budget-2026-changes-sovereign-gold-bond-sgb-taxation)

## Running it locally

```bash
# data pipeline (Python 3.11+)
pip install -r requirements.txt
python -m pipeline.build                      # writes site/public/data/india.json
GEMINI_API_KEY=... python -m pipeline.news    # optional: news.json

# website (Node 22+)
cd site
npm install
npm run dev                                   # http://localhost:4321
```

Market data needs no keys, because every source is public. Without a Gemini key, the news page is
built from templates and the question helper answers from its FAQ only.

## Tests

```bash
pip install -r requirements-dev.txt
pytest && ruff check . --exclude site
cd site && npm test
```

The daily GitHub jobs install the exact versions in `requirements.lock`, checked by hash. After changing
`requirements.txt`, or to take newer versions, run the command at the top of that file with `--upgrade`.

The Python tests cover the CCIL and IBJA parsers (on saved pages), curve calibration, the SGB tax
cases, the news claim checks and the data cache. The site tests cover bond maths (prices, yield to
maturity, duration), quote checking, the after-tax comparison, the SGB port's parity with Python,
the FAQ matcher and the question API.

## Project layout

```
pipeline/            daily data job and 3-hourly news job
src/                 shared Python: CCIL/IBJA/OECD/Treasury parsers, curve models, SGB model
history/             CCIL, IBJA and NSE bond price history, appended daily
site/                the website (Astro + React; API in site/aws/server.ts)
tests/               Python tests
docs/screenshots/    images used in this README
```

## Background

Aureus started as a fixed income analysis project covering US Treasury curve fitting, relative
value, duration, convexity, key rate durations and GARCH volatility. That work now
lives in its own repository, [FixedIncomeAnalysis](https://github.com/sukantsaumya/FixedIncomeAnalysis),
along with its Streamlit dashboard.

## License

[MIT](LICENSE) © Sukant Saumya
