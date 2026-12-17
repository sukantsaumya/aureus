# Fixed Income Analysis

Two pages on live data:

- **US Treasuries**: fits the yield curve with Nelson-Siegel and Nelson-Siegel-Svensson models, prices bonds off it to find rich and cheap issues, measures interest rate risk (duration, convexity, key rate durations), and models 10-year yield volatility with GARCH(1,1).
- **India: bonds & gold**: the government bond curve from CCIL with state-bond spreads, India vs US rates and the rupee, gold in rupees, and a Sovereign Gold Bond calculator with the Budget 2026 tax rules.

The analysis also runs as a Streamlit app, and the US part from the command line.

**[Website: Aureus, bonds & gold explained](https://bondsexplained.14saumya2004.workers.dev/)** · [Streamlit dashboard](https://fixedincomeanalysis.streamlit.app/)

The website (`site/`, Astro + React on Cloudflare Workers) is the consumer-facing version, rebuilt daily by a GitHub Actions job (`pipeline/`):

- **Markets**: today's government bond yields from CCIL, gold in rupees from IBJA, India vs US rates.
- **News, explained**: the week's RBI announcements and bond headlines. Code reads what each headline claims and checks it against CCIL closing yields; Gemini writes a plain-language explanation, which is dropped if it contains any number not in the source or our data, or anything resembling advice.
- **Check a quote**: is the price a bond app quotes fair? Yield to maturity by Indian market conventions (30/360, clean price plus accrued), compared with CCIL yields of the nearest government bonds, with any markup in rupees.
- **Gold bonds**: what a Sovereign Gold Bond is worth after tax under Budget 2026, for every RBI exit date.

## What it does

**Yield curve.** Daily constant-maturity yields at eight maturities (1M to 30Y) are fitted with Nelson-Siegel (4 parameters) and Svensson (6 parameters). Calibration is a seeded differential-evolution global search followed by L-BFGS-B, so results are reproducible. Pick any date since 2010 to fit that day's curve.

**Relative value.** Each bond's cash flows are scheduled back from its maturity date in half-year steps, discounted on the fitted curve, and quoted clean (accrued interest removed). The gap between model and market price shows which bonds look rich or cheap. The portfolio is editable in the dashboard: add any Treasury as `T <coupon> <MM/DD/YY>`.

**Rate risk.** Effective duration and convexity come from repricing on a curve bumped ±1bp. A parallel-shift scenario compares three answers: duration alone, duration plus convexity, and full repricing. Key rate durations at 2, 5, 10 and 30 years use triangular bumps that sum to a parallel shift, so they add up to the effective duration (a test checks this).

**Volatility.** GARCH(1,1) with Student-t errors on daily changes in the 10-year yield, in basis points: current and long-run daily volatility, persistence, the half-life of a volatility shock, and a 30-business-day forecast. An AR(1) model on daily changes is scored out of sample against a random walk, which it doesn't meaningfully beat: the direction of daily moves is close to unpredictable, but their size isn't.

## India: bonds & gold

**Bond curve.** CCIL's daily indicative yields for central government T-bills and bonds (91 days to 30 years) and benchmark state bonds (SDLs). The central curve is fitted with Nelson-Siegel and Svensson, and each state bond is compared with the fitted curve at its maturity to show the extra yield states pay. CCIL publishes one day at a time, so the app stores each day and builds its own history. FBIL's official benchmark uses a cubic spline, so this is an independent fit.

**India vs US.** India's 10-year yield (OECD, monthly, via FRED) against the US 10-year, and USD/INR.

**Gold in rupees.** IBJA's closing 999 rate, the reference the RBI uses for gold bonds, with Nippon India Gold BeES scaled to IBJA for the years before that. Returns over 1 to 15 years.

**Sovereign Gold Bond calculator.** Interest at 2.5% a year on the issue price, paid half-yearly; redemption on RBI exit dates (from year 5) or at maturity; after-tax return as an XIRR. Tax follows Budget 2026, in force from 1 April 2026:

| Case | Gain on redemption |
| --- | --- |
| Subscribed at issue, held to maturity | Exempt |
| Subscribed at issue, early redemption with RBI | Taxable at 12.5% per NISM's reading; disputed, flagged in the app |
| Bought on the exchange | Taxable even at maturity: 12.5% after 12 months, slab rate before |
| Any redemption before 1 April 2026 | Exempt (old rule) |

Interest is taxed at the holder's slab rate every year; 4% cess applies throughout. Surcharge is ignored. No new SGBs have been issued since February 2024. This is a learning tool, not tax advice.

Sources: [CCIL](https://www.ccilindia.com/web/ccil/tenorwise-indicative-yields), [IBJA](https://ibjarates.com/), [FRED](https://fred.stlouisfed.org/), Yahoo Finance (GOLDBEES.NS), [RBI Retail Direct FAQ](https://www.rbi.org.in/scripts/FS_FAQs.aspx?Id=145), [NISM on SGB tax after Budget 2026](https://www.nism.ac.in/blog/how-budget-2026-changes-sovereign-gold-bond-sgb-taxation).

## Running it

```bash
pip install -r requirements.txt
streamlit run app.py      # dashboard at http://localhost:8501
python main.py            # the same analysis in the terminal
python main.py --shock -50
```

No API keys are needed: every source is public. The first run downloads history from 2010 (about 10 seconds) into `data/treasury_data.db`; after that only new days are fetched, at most every six hours. If FRED is unreachable, the cached data is used.

## Tests

```bash
pip install -r requirements-dev.txt
pytest
ruff check .
```

The tests check the models against known results: a bond prices at par when its coupon equals a flat curve, duration matches the closed-form Macaulay formula, key rate durations sum to effective duration, convexity improves on the duration estimate, calibration recovers a known curve, and the data cache upserts overlapping days and falls back to the cache when FRED is down.

## Layout

```
app.py                  Streamlit entry point (page navigation)
views/us_treasury.py    US page
views/india.py          India page
main.py                 command-line report
src/data.py             FRED download and SQLite cache
src/yield_curve_model.py NS / NSS curves and calibration
src/analysis.py         bond pricing, duration, convexity, key rates, scenarios
src/forecasting.py      AR(1) and GARCH(1,1)
src/portfolio.py        example portfolio
src/india.py            CCIL, IBJA, FRED and Yahoo parsers, cache, gold series
src/sgb.py              Sovereign Gold Bond cash flows, tax and XIRR
tests/
```

## Simplifications

- Fitted constant-maturity (par) yields are used directly as zero rates. Bootstrapping a proper zero curve would change prices slightly, mostly at the long end.
- Year fractions are actual/365.25 and accrued interest assumes equal half-year periods, not actual/actual.
- The example portfolio's market prices are illustrative, not live quotes.

## License

MIT
