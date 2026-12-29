"""
Build the website's data: fetch every source, fit the models, write JSON.

    python -m pipeline.build [--out site/public/data] [--history history]

Runs daily in GitHub Actions. CCIL and IBJA only publish recent days, so each run
appends what they show to CSV files in `history/`, which the workflow commits:
the history grows by itself. If a source is down, the previous JSON's section is
kept and listed under "stale", so the site never goes blank.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import logging
import math
from pathlib import Path

import numpy as np
import pandas as pd

from src import checks, data, india
from src.yield_curve_model import calibrate_ns, calibrate_nss

log = logging.getLogger("pipeline")

SOURCES = {
    "ccil": {"name": "CCIL tenor-wise indicative yields", "url": india.CCIL_URL},
    "ibja": {"name": "IBJA gold rates (999, closing)", "url": india.IBJA_URL},
    "goldbees": {
        "name": "Nippon India Gold BeES (NSE), via Yahoo Finance",
        "url": "https://finance.yahoo.com/quote/GOLDBEES.NS/",
    },
    "oecd": {
        "name": "OECD long-term interest rates (India 10-year)",
        "url": "https://www.oecd.org/en/data/indicators/long-term-interest-rates.html",
    },
    "treasury": {
        "name": "US Treasury daily par yield curve",
        "url": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates",
    },
    "usdinr": {
        "name": "USD/INR, via Yahoo Finance",
        "url": "https://finance.yahoo.com/quote/INR=X/",
    },
}


# ---------------------------------------------------------------- history files


def merge_history(path: Path, new: pd.DataFrame, keys: list[str]) -> pd.DataFrame:
    """Append `new` to the CSV at `path`, newest value winning on duplicate keys."""
    old = pd.read_csv(path, dtype=str) if path.exists() else pd.DataFrame(columns=new.columns)
    merged = pd.concat([old, new.astype(str)], ignore_index=True)
    merged = merged.drop_duplicates(keys, keep="last").sort_values(keys, ignore_index=True)
    path.parent.mkdir(parents=True, exist_ok=True)
    merged.to_csv(path, index=False)
    return merged


# ---------------------------------------------------------------- helpers


def r(x: float, nd: int = 4) -> float | None:
    """Round for JSON; NaN/inf become null."""
    if x is None or (isinstance(x, float) and not math.isfinite(x)):
        return None
    return round(float(x), nd)


def points(s: pd.Series, nd: int = 2) -> list[list]:
    return [[d.strftime("%Y-%m-%d"), r(v, nd)] for d, v in s.dropna().items()]


def cagr_table(s: pd.Series, years=(1, 3, 5, 10, 15)) -> dict[str, float | None]:
    return {str(y): r(india.cagr(s, y), 4) for y in years}


# ---------------------------------------------------------------- sections


def curve_section(hist: pd.DataFrame) -> dict:
    hist = hist.assign(years=hist["years"].astype(float), ytm=hist["ytm"].astype(float))
    dates = sorted(hist["date"].unique())
    asof = dates[-1]
    today = hist[hist["date"] == asof]
    centre = today[today["issuer"] == "Centre"].sort_values("years")
    states = today[today["issuer"] != "Centre"].sort_values("years")

    ns = calibrate_ns(centre["years"].to_numpy(), centre["ytm"].to_numpy())
    nss = calibrate_nss(centre["years"].to_numpy(), centre["ytm"].to_numpy())
    tau = np.round(np.linspace(0.1, max(30.0, centre["years"].max()), 120), 3)

    prev = hist[hist["date"] == dates[-2]] if len(dates) > 1 else None
    rows = []
    for row in today.sort_values(["issuer", "years"]).itertuples():
        change = None
        if prev is not None:
            before = prev.loc[prev["security"] == row.security, "ytm"]
            if before.empty:
                before = prev.loc[prev["bucket"] == row.bucket, "ytm"]
            if not before.empty:
                change = r((row.ytm - float(before.iloc[0])) * 100, 1)
        spread = None
        if row.issuer != "Centre":
            spread = r((row.ytm - float(nss(row.years)[0])) * 100, 1)
        rows.append(
            {
                "bucket": row.bucket,
                "security": row.security,
                "issuer": row.issuer,
                "years": r(row.years, 3),
                "ytm": r(row.ytm, 4),
                "change_bp": change,
                "spread_bp": spread,
            }
        )

    # The 10-year point's daily history, for a small trend chart.
    ten = hist[(hist["issuer"] == "Centre") & hist["bucket"].str.startswith("9Y")]
    return {
        "date": asof,
        "previous_date": dates[-2] if len(dates) > 1 else None,
        "days_of_history": len(dates),
        "points": rows,
        "fit": {
            "ns": {"params": [r(p, 5) for p in ns.params], "rmse_bp": r(ns.rmse_bps, 2)},
            "nss": {"params": [r(p, 5) for p in nss.params], "rmse_bp": r(nss.rmse_bps, 2)},
            "curve": [[float(t), r(ns(t)[0], 4), r(nss(t)[0], 4)] for t in tau],
        },
        "sdl_spread_bp": r(np.mean([p["spread_bp"] for p in rows if p["spread_bp"] is not None]), 1)
        if not states.empty
        else None,
        "ten_year_history": [[d, r(v, 4)] for d, v in zip(ten["date"], ten["ytm"], strict=True)],
    }


def gold_section(ibja: pd.Series, etf: pd.Series) -> dict:
    gold = india.splice_gold(ibja, etf)
    weekly = gold.resample("W-FRI").last().dropna()
    last_year = gold[gold.index > gold.index.max() - pd.DateOffset(years=1)]
    return {
        "latest": {"date": ibja.index[-1].strftime("%Y-%m-%d"), "per_gram": r(ibja.iloc[-1], 1)},
        "ibja_daily": points(ibja, 1),
        "daily_last_year": points(last_year, 1),
        "weekly": points(weekly, 1),
        "first_ibja_date": ibja.index[0].strftime("%Y-%m-%d"),
        "cagr": cagr_table(gold),
        "high_52w": r(last_year.max(), 1),
        "low_52w": r(last_year.min(), 1),
    }


def rates_section(
    india_10y: pd.Series,
    us_daily: pd.Series,
    usdinr: pd.Series,
    usdinr_archive: pd.Series | None = None,
) -> dict:
    """`usdinr_archive`: monthly averages for months before `usdinr` starts (Yahoo's
    USD/INR begins in Dec 2003; earlier months come from FRED, saved before it was
    blocked)."""
    us_monthly = us_daily.resample("MS").mean()
    both = pd.concat([india_10y.rename("in"), us_monthly.rename("us")], axis=1, sort=True).dropna()
    spread = (both["in"] - both["us"]) * 100
    usd_monthly = usdinr.resample("MS").mean().dropna()
    if usdinr_archive is not None and not usdinr_archive.empty:
        older = usdinr_archive.loc[: usd_monthly.index.min() - pd.Timedelta(days=1)]
        usd_monthly = pd.concat([older, usd_monthly])
    return {
        "india_10y_monthly": points(india_10y, 3),
        "us_10y_monthly": points(us_monthly.loc[india_10y.index.min() :], 3),
        "spread_bp_latest": r(spread.iloc[-1], 0),
        "spread_bp_month": both.index[-1].strftime("%Y-%m"),
        "spread_bp_average": r(spread.mean(), 0),
        "spread_since": both.index[0].strftime("%Y"),
        "usdinr_monthly": points(usd_monthly.loc["2000":], 3),
        "usdinr_latest": {
            "date": usdinr.index[-1].strftime("%Y-%m-%d"),
            "value": r(usdinr.iloc[-1], 3),
        },
        "rupee_change_5y": r(-(india.cagr(usdinr, 5) or 0), 4),
        "us_10y_latest": {
            "date": us_daily.index[-1].strftime("%Y-%m-%d"),
            "value": r(us_daily.iloc[-1], 3),
        },
    }


# ---------------------------------------------------------------- main


def build(
    out_dir: Path,
    history_dir: Path,
    get=india._get,
    fetch_us=data.fetch_treasury,
    today: dt.date | None = None,
) -> dict:
    out_path = out_dir / "india.json"
    previous = json.loads(out_path.read_text()) if out_path.exists() else {}
    stale: list[str] = []
    result: dict = {}

    def attempt(name: str, fn):
        try:
            result[name] = fn()
        except Exception as exc:  # any source or model failure keeps the old section
            log.warning("%s failed: %s", name, exc)
            stale.append(f"{name}: {exc}")
            if name in previous:
                result[name] = previous[name]

    today = today or checks.today_ist()

    def stored(path: Path) -> pd.DataFrame:
        return pd.read_csv(path, dtype=str) if path.exists() else pd.DataFrame()

    # CCIL: append today's curve to the history, then build from the history.
    ccil_path = history_dir / "ccil.csv"
    try:
        ccil_new = india.parse_ccil(get(india.CCIL_URL)).assign(
            date=lambda df: df["date"].map(dt.date.isoformat)
        )
        ccil_new = checks.ccil(ccil_new, stored(ccil_path), today)
    except Exception as exc:
        log.warning("ccil fetch failed: %s", exc)
        stale.append(f"ccil: {exc}")
        ccil_new = pd.DataFrame()
    if not ccil_new.empty:
        ccil_hist = merge_history(ccil_path, ccil_new, ["date", "security"])
    else:
        ccil_hist = stored(ccil_path)
    if not ccil_hist.empty:
        attempt("curve", lambda: curve_section(ccil_hist))
    elif "curve" in previous:
        result["curve"] = previous["curve"]

    # IBJA: same pattern.
    ibja_path = history_dir / "ibja.csv"
    try:
        ibja_new = india.parse_ibja(get(india.IBJA_URL)).assign(
            date=lambda df: df["date"].map(dt.date.isoformat)
        )
        ibja_new = checks.ibja(ibja_new, stored(ibja_path), today)
        ibja_hist = merge_history(ibja_path, ibja_new, ["date"])
    except Exception as exc:
        log.warning("ibja fetch failed: %s", exc)
        stale.append(f"ibja: {exc}")
        ibja_hist = stored(ibja_path)
    ibja = (
        pd.Series(
            ibja_hist["gold_999"].astype(float).values, index=pd.to_datetime(ibja_hist["date"])
        )
        if not ibja_hist.empty
        else pd.Series(dtype=float)
    )

    def gold():
        etf = india.parse_yahoo(get(india.YAHOO_URL.format(ticker="GOLDBEES.NS")))
        return gold_section(ibja, etf)

    attempt("gold", gold)

    def rates():
        in10 = india.parse_oecd(get(india.OECD_INDIA_10Y_URL))
        usd = india.parse_yahoo(get(india.YAHOO_URL.format(ticker="INR=X")))
        us = fetch_us(dt.date(2010, 1, 1))["DGS10"]
        archive_path = history_dir / "usdinr_monthly_fred.csv"
        archive = (
            pd.read_csv(archive_path, index_col="month", parse_dates=True)["usdinr"]
            if archive_path.exists()
            else None
        )
        return rates_section(in10, us, usd, archive)

    attempt("rates", rates)

    out = {
        "generated_at": dt.datetime.now(dt.UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "stale": stale,
        "sources": SOURCES,
        **result,
    }
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False))
    return out


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    parser.add_argument("--out", type=Path, default=Path("site/public/data"))
    parser.add_argument("--history", type=Path, default=Path("history"))
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    out = build(args.out, args.history)
    log.info("wrote %s (stale: %s)", args.out / "india.json", out["stale"] or "none")


if __name__ == "__main__":
    main()
