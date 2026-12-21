"""
Treasury yield data from treasury.gov, cached in a local SQLite file.

The Treasury publishes its daily par yield curve as a public CSV per year (no API
key needed). Columns keep FRED's series ids (DGS10 etc.), which carry the same
numbers. The first call
downloads daily constant-maturity Treasury yields from 2010; later calls only
fetch the days after the newest one already stored.
"""

from __future__ import annotations

import datetime as dt
import logging
import sqlite3
from pathlib import Path

import numpy as np
import pandas as pd

log = logging.getLogger(__name__)

# FRED series id -> maturity in years
SERIES = {
    "DGS1MO": 1 / 12,
    "DGS3MO": 3 / 12,
    "DGS6MO": 6 / 12,
    "DGS1": 1.0,
    "DGS2": 2.0,
    "DGS5": 5.0,
    "DGS10": 10.0,
    "DGS30": 30.0,
}
MATURITIES = np.array(list(SERIES.values()))

# Treasury's own daily par yield curve: the source FRED copies its DGS series from.
# FRED started refusing scripted downloads of its graph CSVs in Dec 2026.
TREASURY_CSV_URL = (
    "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/"
    "daily-treasury-rates.csv/{year}/all?type=daily_treasury_yield_curve"
    "&field_tdr_date_value={year}&page&_format=csv"
)
# Treasury column -> FRED series id (kept as the cache's column names)
TREASURY_COLUMNS = {
    "1 Mo": "DGS1MO",
    "3 Mo": "DGS3MO",
    "6 Mo": "DGS6MO",
    "1 Yr": "DGS1",
    "2 Yr": "DGS2",
    "5 Yr": "DGS5",
    "10 Yr": "DGS10",
    "30 Yr": "DGS30",
}
DEFAULT_DB = Path("data/treasury_data.db")
HISTORY_START = dt.date(2010, 1, 1)
REFRESH_EVERY = dt.timedelta(hours=6)


def fetch_treasury(
    start: dt.date, url: str = TREASURY_CSV_URL, today: dt.date | None = None
) -> pd.DataFrame:
    """Download daily yields from `start` onwards, one CSV per year. Days with any missing
    tenor are dropped."""
    today = today or dt.date.today()
    log.info("Fetching Treasury yields from treasury.gov since %s", start)
    frames = []
    for year in range(start.year, today.year + 1):
        df = pd.read_csv(
            url.format(year=year), index_col="Date", parse_dates=True, date_format="%m/%d/%Y"
        )
        frames.append(df.rename(columns=TREASURY_COLUMNS))
    df = pd.concat(frames).sort_index()
    df.index.name = "date"
    df = df[list(SERIES)].apply(pd.to_numeric, errors="coerce")
    return df.loc[df.index >= pd.Timestamp(start)].dropna()


def _connect(db_path: Path) -> sqlite3.Connection:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path)
    cols = ", ".join(f"{s} REAL NOT NULL" for s in SERIES)
    conn.execute(f"CREATE TABLE IF NOT EXISTS treasury_data (date TEXT PRIMARY KEY, {cols})")
    conn.execute("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)")
    return conn


def _last_checked(conn: sqlite3.Connection) -> dt.datetime | None:
    row = conn.execute("SELECT value FROM meta WHERE key = 'last_checked'").fetchone()
    return dt.datetime.fromisoformat(row[0]) if row else None


def _mark_checked(conn: sqlite3.Connection, when: dt.datetime) -> None:
    with conn:
        conn.execute(
            "INSERT OR REPLACE INTO meta (key, value) VALUES ('last_checked', ?)",
            (when.isoformat(),),
        )


def _upsert(conn: sqlite3.Connection, df: pd.DataFrame) -> None:
    cols = ["date", *SERIES]
    placeholders = ", ".join("?" for _ in cols)
    rows = [(idx.strftime("%Y-%m-%d"), *map(float, row)) for idx, row in df.iterrows()]
    with conn:
        conn.executemany(
            f"INSERT OR REPLACE INTO treasury_data ({', '.join(cols)}) VALUES ({placeholders})",
            rows,
        )


def read_cache(db_path: Path = DEFAULT_DB) -> pd.DataFrame:
    """Everything stored so far, oldest first (empty if nothing is cached)."""
    with _connect(db_path) as conn:
        df = pd.read_sql_query(
            "SELECT * FROM treasury_data ORDER BY date",
            conn,
            index_col="date",
            parse_dates=["date"],
        )
    return df


def load_treasury_data(
    db_path: Path = DEFAULT_DB, fetch=fetch_treasury, now: dt.datetime | None = None
) -> pd.DataFrame:
    """
    Cached yields, topped up from treasury.gov when the cache is behind and hasn't been
    checked in the last few hours.

    If treasury.gov can't be reached, returns whatever is cached; raises only when there is
    nothing cached at all.
    """
    now = now or dt.datetime.now()
    cached = read_cache(db_path)
    with _connect(db_path) as conn:
        checked = _last_checked(conn)
    recently_checked = checked is not None and now - checked < REFRESH_EVERY
    start = HISTORY_START if cached.empty else (cached.index.max() + pd.Timedelta(days=1)).date()

    if start <= now.date() and (cached.empty or not recently_checked):
        try:
            new = fetch(start)
        except Exception as exc:  # network errors, outages, malformed CSV
            if cached.empty:
                raise RuntimeError(
                    f"Could not download Treasury data from treasury.gov: {exc}"
                ) from exc
            log.warning("Treasury fetch failed (%s); using cached data up to %s", exc, start)
        else:
            with _connect(db_path) as conn:
                if not new.empty:
                    _upsert(conn, new)
                _mark_checked(conn, now)
            if not new.empty:
                cached = read_cache(db_path)

    return cached
