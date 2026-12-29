"""
Indian market data: the government bond curve (CCIL), gold in rupees (IBJA and
Nippon India Gold BeES), India's 10-year yield (OECD) and USD/INR (Yahoo Finance).

Every download is stored in the same SQLite file as the US data, so the app keeps
working from the last good copy when a source is down, and CCIL and IBJA (which
only publish recent days) build up a history over time.
"""

from __future__ import annotations

import datetime as dt
import html as html_lib
import json
import logging
import re
import sqlite3
import urllib.request
from contextlib import closing
from pathlib import Path

import numpy as np
import pandas as pd

from . import checks
from .data import DEFAULT_DB

log = logging.getLogger(__name__)

CCIL_URL = "https://www.ccilindia.com/web/ccil/tenorwise-indicative-yields"
IBJA_URL = "https://ibjarates.com/"
YAHOO_URL = "https://query1.finance.yahoo.com/v8/finance/chart/{ticker}?period1=0&period2=9999999999&interval=1d"
# India's long-term government bond yield, monthly: the series FRED republished as
# INDIRLTLT01STM, taken from the OECD directly since FRED blocks scripted downloads.
OECD_INDIA_10Y_URL = (
    "https://sdmx.oecd.org/public/rest/data/OECD.SDD.STES,DSD_STES@DF_FINMARK,4.0/"
    "IND.M.IRLT.PA.....?startPeriod=2000-01&format=csvfile"
)
USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) FixedIncomeAnalysis"
REFRESH_EVERY = dt.timedelta(hours=6)


def _get(url: str, timeout: int = 60) -> str:
    # CCIL, IBJA and Yahoo want a browser-like user agent.
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return checks.read(resp).decode("utf-8", errors="replace")


def _cells(table_html: str) -> list[list[str]]:
    rows = []
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", table_html, flags=re.S | re.I):
        cells = re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", row, flags=re.S | re.I)
        cells = [html_lib.unescape(re.sub(r"<[^>]+>", "", c)).strip() for c in cells]
        if cells:
            rows.append(cells)
    return rows


# ---------------------------------------------------------------- CCIL bond curve

_TBILL = re.compile(r"(\d+)\s*DTB\s*\((\d{2})/(\d{2})/(\d{4})\)")
_BOND_YEAR = re.compile(r"(?:GS|SGS)\s*(\d{4})")


def maturity_years(security: str, asof: dt.date) -> float:
    """
    Years to maturity from a CCIL security name.

    T-bills carry their maturity date ('91 DTB (18/03/2027)'). Bonds carry only the
    year ('7.06% GS 2028'), so they are placed mid-year: at most ~6 months out,
    which matters little beyond the shortest bonds.
    """
    if m := _TBILL.search(security):
        _, day, month, year = m.groups()
        return (dt.date(int(year), int(month), int(day)) - asof).days / 365.25
    if m := _BOND_YEAR.search(security):
        return (dt.date(int(m.group(1)), 7, 1) - asof).days / 365.25
    raise ValueError(f"Can't read a maturity from {security!r}")


def parse_ccil(page: str) -> pd.DataFrame:
    """CCIL's tenor-wise table -> date, bucket, security, issuer, years, ytm."""
    table = re.search(r'<table[^>]*id="dtTable".*?</table>', page, flags=re.S)
    if not table:
        raise ValueError("CCIL page has no yield table (layout changed?)")
    rows = []
    for cells in _cells(table.group())[1:]:
        if len(cells) < 4:
            continue
        date = dt.date.fromisoformat(cells[0][:10])
        security = cells[2]
        rows.append(
            {
                "date": date,
                "bucket": cells[1],
                "security": security,
                "issuer": "State (SDL)" if "SGS" in security else "Centre",
                "years": maturity_years(security, date),
                "ytm": float(cells[3]),
            }
        )
    if not rows:
        raise ValueError("CCIL yield table is empty")
    return pd.DataFrame(rows).sort_values(["issuer", "years"], ignore_index=True)


# ---------------------------------------------------------------- IBJA gold


def parse_ibja(page: str) -> pd.DataFrame:
    """
    IBJA's gold chart (about four months of closing rates) -> date, gold_999 in
    rupees per gram.

    The chart data sits in a hidden input (id="HdnGold") as JSON: 'labels' are
    dd/mm/yyyy dates and 'purity999' the closing (PM) rates per 10 grams, the
    rate the RBI uses to price Sovereign Gold Bonds.
    """
    m = re.search(r'<input[^>]*id="HdnGold"[^>]*value="([^"]*)"', page)
    if not m:
        raise ValueError("No IBJA gold chart data found (layout changed?)")
    payload = json.loads(html_lib.unescape(m.group(1)))
    dates, rates = payload["labels"], payload["purity999"]
    if not dates or len(dates) != len(rates):
        raise ValueError("IBJA chart data is empty or misaligned")
    df = pd.DataFrame(
        {
            "date": [dt.datetime.strptime(d, "%d/%m/%Y").date() for d in dates],
            "gold_999": [r / 10 for r in rates],
        }
    )
    return df.drop_duplicates("date", keep="last").sort_values("date", ignore_index=True)


# ---------------------------------------------------------------- Yahoo / OECD series


def parse_yahoo(payload: str) -> pd.Series:
    """Daily closes, with bad prints (e.g. a 100x drop around a split) removed."""
    result = json.loads(payload)["chart"]["result"][0]
    idx = pd.to_datetime(result["timestamp"], unit="s").normalize()
    close = pd.Series(result["indicators"]["quote"][0]["close"], index=idx, dtype=float)
    close = close.dropna()
    close = close[~close.index.duplicated(keep="last")]
    median = close.rolling(21, center=True, min_periods=5).median()
    return close[(close / median - 1).abs() < 0.5]


def parse_oecd(csv_text: str) -> pd.Series:
    """Monthly values from an OECD SDMX CSV, indexed by the first of each month."""
    from io import StringIO

    df = pd.read_csv(StringIO(csv_text), usecols=["TIME_PERIOD", "OBS_VALUE"])
    s = pd.Series(
        pd.to_numeric(df["OBS_VALUE"], errors="coerce").values,
        index=pd.to_datetime(df["TIME_PERIOD"], format="%Y-%m"),
    )
    return s.dropna().sort_index().round(4)


# ---------------------------------------------------------------- cache


class Store:
    """Tiny SQLite store: long-format series plus the CCIL curve snapshots."""

    def __init__(self, path: Path = DEFAULT_DB):
        self.path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(path)) as conn, conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS series (
                    name TEXT, date TEXT, value REAL, PRIMARY KEY (name, date));
                CREATE TABLE IF NOT EXISTS ccil_curve (
                    date TEXT, security TEXT, bucket TEXT, issuer TEXT,
                    years REAL, ytm REAL, PRIMARY KEY (date, security));
                CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
                """
            )

    def _conn(self):
        return closing(sqlite3.connect(self.path))

    def checked_recently(self, key: str, now: dt.datetime) -> bool:
        with self._conn() as conn:
            row = conn.execute("SELECT value FROM meta WHERE key = ?", (key,)).fetchone()
        return row is not None and now - dt.datetime.fromisoformat(row[0]) < REFRESH_EVERY

    def mark_checked(self, key: str, now: dt.datetime) -> None:
        with self._conn() as conn, conn:
            conn.execute("INSERT OR REPLACE INTO meta VALUES (?, ?)", (key, now.isoformat()))

    def put_series(self, name: str, s: pd.Series) -> None:
        rows = [(name, pd.Timestamp(d).strftime("%Y-%m-%d"), float(v)) for d, v in s.items()]
        with self._conn() as conn, conn:
            conn.executemany("INSERT OR REPLACE INTO series VALUES (?, ?, ?)", rows)

    def get_series(self, name: str) -> pd.Series:
        with self._conn() as conn:
            df = pd.read_sql_query(
                "SELECT date, value FROM series WHERE name = ? ORDER BY date",
                conn,
                params=(name,),
                parse_dates=["date"],
            )
        return df.set_index("date")["value"].rename(name)

    def put_curve(self, df: pd.DataFrame) -> None:
        rows = [
            (r.date.isoformat(), r.security, r.bucket, r.issuer, r.years, r.ytm)
            for r in df.itertuples()
        ]
        with self._conn() as conn, conn:
            conn.executemany("INSERT OR REPLACE INTO ccil_curve VALUES (?, ?, ?, ?, ?, ?)", rows)

    def get_curves(self) -> pd.DataFrame:
        with self._conn() as conn:
            df = pd.read_sql_query("SELECT * FROM ccil_curve ORDER BY date, issuer, years", conn)
        df["date"] = pd.to_datetime(df["date"]).dt.date
        return df


def _refresh(store: Store, key: str, fetch, save, now: dt.datetime | None) -> str | None:
    """Fetch-and-save unless checked recently. Returns an error message on failure."""
    now = now or dt.datetime.now()
    if store.checked_recently(key, now):
        return None
    try:
        save(fetch())
    except Exception as exc:  # network, HTTP, or layout changes
        log.warning("%s refresh failed: %s", key, exc)
        return f"{key}: {exc}"
    store.mark_checked(key, now)
    return None


SOURCES = {
    "goldbees": ("yahoo", "GOLDBEES.NS"),
    "usdinr": ("yahoo", "INR=X"),
    "india_10y": ("oecd", OECD_INDIA_10Y_URL),
}


def refresh_all(store: Store, now: dt.datetime | None = None, get=_get) -> list[str]:
    """Top up every Indian source. Returns messages for the ones that failed."""
    errors = [
        _refresh(store, "ccil", lambda: parse_ccil(get(CCIL_URL)), store.put_curve, now),
        _refresh(
            store,
            "ibja",
            lambda: parse_ibja(get(IBJA_URL)),
            lambda df: store.put_series("gold_999", df.set_index("date")["gold_999"]),
            now,
        ),
    ]
    for name, (kind, ident) in SOURCES.items():
        if kind == "yahoo":
            fetch = lambda ident=ident: parse_yahoo(get(YAHOO_URL.format(ticker=ident)))  # noqa: E731
        else:
            fetch = lambda ident=ident: parse_oecd(get(ident))  # noqa: E731
        errors.append(
            _refresh(store, name, fetch, lambda s, name=name: store.put_series(name, s), now)
        )
    return [e for e in errors if e]


# ---------------------------------------------------------------- derived views


def splice_gold(ibja: pd.Series, etf: pd.Series) -> pd.Series:
    """
    Daily gold price in rupees per gram of 999 gold.

    IBJA rates where we have them; before that, Gold BeES scaled to IBJA on the
    days both exist. Each ETF unit holds a little less gold every year (the ~0.8%
    expense ratio), so scaling by today's ratio makes older values read slightly
    high and long-run returns slightly low, by about the fee per year.
    """
    if etf.empty:
        return ibja.rename("gold_per_gram")
    if ibja.empty:
        return pd.Series(dtype=float, name="gold_per_gram")
    common = ibja.index.intersection(etf.index)
    if len(common) == 0:
        # Weekends/holidays: use the ETF's last close on or before each IBJA date.
        ratio = float(np.median(ibja.values / etf.reindex(ibja.index, method="ffill").values))
    else:
        ratio = float(np.median(ibja[common] / etf[common]))
    scaled = etf * ratio
    return pd.concat([scaled[scaled.index < ibja.index.min()], ibja]).rename("gold_per_gram")


def gold_per_gram(store: Store) -> pd.Series:
    return splice_gold(store.get_series("gold_999"), store.get_series("goldbees"))


def cagr(series: pd.Series, years: float) -> float | None:
    """Annualised change over the last `years`, or None if the history is too short."""
    end = series.index.max()
    start = end - pd.DateOffset(days=round(years * 365.25))
    past = series[series.index <= start]
    if past.empty:
        return None
    elapsed = (end - past.index[-1]).days / 365.25
    return float((series.iloc[-1] / past.iloc[-1]) ** (1 / elapsed) - 1)
