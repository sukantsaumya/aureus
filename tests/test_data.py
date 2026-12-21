import datetime as dt

import pandas as pd
import pytest

from src import data


def frame(dates, value=4.0):
    idx = pd.DatetimeIndex(pd.to_datetime(dates), name="date")
    return pd.DataFrame({s: value for s in data.SERIES}, index=idx)


class FakeSource:
    def __init__(self, *frames):
        self.frames = list(frames)
        self.calls = []

    def __call__(self, start):
        self.calls.append(start)
        result = self.frames.pop(0)
        if isinstance(result, Exception):
            raise result
        return result


T0 = dt.datetime(2026, 12, 15, 9, 0)


def test_first_load_fetches_history_and_caches_it(tmp_path):
    db = tmp_path / "t.db"
    source = FakeSource(frame(["2026-12-11", "2026-12-14"]))
    df = data.load_treasury_data(db, fetch=source, now=T0)
    assert source.calls == [data.HISTORY_START]
    assert len(df) == 2
    assert list(df.columns) == list(data.SERIES)


def test_does_not_refetch_within_refresh_interval(tmp_path):
    db = tmp_path / "t.db"
    source = FakeSource(frame(["2026-12-14"]))
    data.load_treasury_data(db, fetch=source, now=T0)
    data.load_treasury_data(db, fetch=source, now=T0 + dt.timedelta(hours=1))
    assert len(source.calls) == 1


def test_incremental_update_and_overlap_is_upserted(tmp_path):
    db = tmp_path / "t.db"
    source = FakeSource(
        frame(["2026-12-11", "2026-12-14"]),
        frame(["2026-12-14", "2026-12-15"], value=5.0),  # overlapping day must not crash
    )
    data.load_treasury_data(db, fetch=source, now=T0)
    df = data.load_treasury_data(db, fetch=source, now=T0 + dt.timedelta(days=1))
    assert source.calls[1] == dt.date(2026, 12, 15)
    assert len(df) == 3
    assert df.loc["2026-12-14", "DGS10"] == 5.0


def test_outage_falls_back_to_cache(tmp_path):
    db = tmp_path / "t.db"
    source = FakeSource(frame(["2026-12-14"]), ConnectionError("down"))
    data.load_treasury_data(db, fetch=source, now=T0)
    df = data.load_treasury_data(db, fetch=source, now=T0 + dt.timedelta(days=1))
    assert len(df) == 1


def test_outage_with_empty_cache_raises(tmp_path):
    with pytest.raises(RuntimeError, match="treasury.gov"):
        data.load_treasury_data(
            tmp_path / "t.db", fetch=FakeSource(ConnectionError("down")), now=T0
        )


def test_fetch_treasury_maps_columns_and_spans_years(tmp_path):
    header = "Date,1 Mo,1.5 Month,2 Mo,3 Mo,6 Mo,1 Yr,2 Yr,3 Yr,5 Yr,7 Yr,10 Yr,20 Yr,30 Yr"
    files = {
        2025: [
            header,
            "12/31/2025,3.74,3.75,3.67,3.67,3.59,3.48,3.47,3.55,3.73,3.94,4.18,4.79,4.84",
            "12/30/2025,3.65,3.71,3.65,3.65,3.59,3.47,3.45,3.50,3.68,3.89,4.14,4.76,4.81",
        ],
        2026: [header, "01/02/2026,3.70,3.71,3.66,3.66,3.58,3.46,3.44,3.52,3.70,3.91,4.15,,4.82"],
    }
    for year, lines in files.items():
        (tmp_path / f"{year}.csv").write_text("\n".join(lines) + "\n")
    df = data.fetch_treasury(
        dt.date(2025, 12, 31), url=str(tmp_path / "{year}.csv"), today=dt.date(2026, 1, 5)
    )
    assert list(df.columns) == list(data.SERIES)
    assert [d.strftime("%Y-%m-%d") for d in df.index] == ["2025-12-31", "2026-01-02"]
    assert df.loc["2025-12-31", "DGS10"] == 4.18
    assert df.loc["2026-01-02", "DGS30"] == 4.82
