"""
Sanity checks on downloaded figures, run before anything is saved to history/ or shown.

A source's mistake must not reach the site: a figure outside any plausible range, or a date in the
future (which would stay the "latest" until someone edited the CSV by hand), raises ValueError. The
pipeline then keeps the last good figures and reports the source as stale. The limits are wide on
purpose; they catch broken data, not unusual markets.
"""

from __future__ import annotations

import datetime as dt

import pandas as pd

IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
MAX_BYTES = 30_000_000  # the largest real download is well under a tenth of this

YTM = (0.1, 25.0)  # % a year
YEARS = (0.0, 60.0)
MAX_YTM_MOVE = 3.0  # % points between two closes of the same part of the curve
GOLD_PER_GRAM = (1_000.0, 1_000_000.0)  # rupees
MAX_GOLD_MOVE = 0.20  # between two published closes


def today_ist() -> dt.date:
    return dt.datetime.now(IST).date()


def read(resp, limit: int = MAX_BYTES) -> bytes:
    """The body of a response, refusing one far bigger than any real file."""
    raw = resp.read(limit + 1)
    if len(raw) > limit:
        raise ValueError(f"download is over {limit} bytes")
    return raw


def _within(values: pd.Series, limits: tuple[float, float], what: str) -> None:
    v = values.astype(float)
    bad = v[~v.between(*limits)]  # NaN is not between anything
    if not bad.empty:
        raise ValueError(f"{what} out of range: {bad.iloc[0]}")


def _not_future(dates: pd.Series, today: dt.date) -> None:
    latest = dates.astype(str).max()
    if latest > today.isoformat():
        raise ValueError(f"date in the future: {latest}")


def ccil(new: pd.DataFrame, history: pd.DataFrame, today: dt.date) -> pd.DataFrame:
    """`new` (dates as YYYY-MM-DD) if it is believable, given the closes already stored."""
    _not_future(new["date"], today)
    _within(new["ytm"], YTM, "yield")
    _within(new["years"], YEARS, "years to maturity")
    if not history.empty:
        before = history[history["date"] < new["date"].min()]
        before = before.sort_values("date").groupby(["issuer", "bucket"])["ytm"].last()
        for row in new.itertuples():
            old = before.get((row.issuer, row.bucket))
            if old is not None and abs(row.ytm - float(old)) > MAX_YTM_MOVE:
                raise ValueError(f"yield of {row.security} jumped from {old} to {row.ytm}")
    return new


def ibja(new: pd.DataFrame, history: pd.DataFrame, today: dt.date) -> pd.DataFrame:
    """`new` (dates as YYYY-MM-DD) if it is believable, given the closes already stored."""
    _not_future(new["date"], today)
    _within(new["gold_999"], GOLD_PER_GRAM, "gold price")
    both = pd.concat([history, new], ignore_index=True).drop_duplicates("date", keep="last")
    prices = both.sort_values("date")["gold_999"].astype(float)
    if (prices.pct_change().abs() > MAX_GOLD_MOVE).any():
        raise ValueError("gold price jumped by more than a fifth between two closes")
    return new
