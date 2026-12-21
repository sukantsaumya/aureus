import datetime as dt
import json
from pathlib import Path

import pandas as pd
import pytest

from src import india

FIXTURES = Path(__file__).parent / "fixtures"


# ---------------------------------------------------------------- parsers (real pages)


def test_parse_ccil_real_page():
    df = india.parse_ccil((FIXTURES / "ccil.html").read_text())
    assert set(df["issuer"]) == {"Centre", "State (SDL)"}
    centre = df[df["issuer"] == "Centre"]
    assert len(centre) == 8
    assert centre["years"].is_monotonic_increasing
    assert centre.iloc[0]["security"].startswith("91 DTB")
    assert 0 < df["ytm"].min() and df["ytm"].max() < 20


def test_parse_ccil_rejects_page_without_table():
    with pytest.raises(ValueError, match="no yield table"):
        india.parse_ccil("<html>maintenance</html>")


def test_maturity_years():
    asof = dt.date(2026, 12, 16)
    assert india.maturity_years("91 DTB (18/03/2027)", asof) == pytest.approx(92 / 365.25)
    assert india.maturity_years("7.06% GS 2028", asof) == pytest.approx(
        (dt.date(2028, 7, 1) - asof).days / 365.25
    )
    assert india.maturity_years("7.92% MADHYA PRADESH SGS 2037*", asof) > 10
    with pytest.raises(ValueError):
        india.maturity_years("mystery bond", asof)


def test_parse_ibja_real_page():
    df = india.parse_ibja((FIXTURES / "ibja.html").read_text())
    assert len(df) > 20
    assert df["date"].is_monotonic_increasing
    # Closing 999 rate on 16 Dec 2026 was 1,24,896 per 10 g.
    assert df.set_index("date").loc[dt.date(2026, 12, 16), "gold_999"] == pytest.approx(12489.6)


def test_parse_ibja_rejects_changed_layout():
    with pytest.raises(ValueError):
        india.parse_ibja("<html><table>no chart</table></html>")


def test_parse_yahoo_drops_split_glitch():
    ts = [int(pd.Timestamp(f"2019-12-{d:02d}").timestamp()) for d in range(2, 31)]
    close = [33.5] * len(ts)
    close[10] = 0.335  # the kind of 100x bad print seen around Gold BeES's split
    close[11] = None
    payload = json.dumps(
        {"chart": {"result": [{"timestamp": ts, "indicators": {"quote": [{"close": close}]}}]}}
    )
    s = india.parse_yahoo(payload)
    assert len(s) == len(ts) - 2
    assert s.min() == 33.5


def test_parse_oecd():
    csv = (
        "DATAFLOW,REF_AREA,FREQ,TIME_PERIOD,OBS_VALUE,OBS_STATUS\n"
        "X,IND,M,2026-11,7.28,A\n"
        "X,IND,M,2026-09,7.0612,A\n"
        "X,IND,M,2026-10,,A\n"
    )
    s = india.parse_oecd(csv)
    assert [d.strftime("%Y-%m-%d") for d in s.index] == ["2026-09-01", "2026-11-01"]
    assert list(s) == [7.0612, 7.28]


# ---------------------------------------------------------------- store and refresh


def test_refresh_saves_and_falls_back(tmp_path):
    store = india.Store(tmp_path / "t.db")
    ccil = (FIXTURES / "ccil.html").read_text()
    ibja = (FIXTURES / "ibja.html").read_text()
    oecd = "TIME_PERIOD,OBS_VALUE\n2026-11,7.28\n"
    yahoo = json.dumps(
        {
            "chart": {
                "result": [
                    {"timestamp": [1797379200], "indicators": {"quote": [{"close": [103.0]}]}}
                ]
            }
        }
    )

    def get(url):
        if "ccil" in url:
            return ccil
        if "ibja" in url:
            return ibja
        if "yahoo" in url:
            return yahoo
        return oecd

    t0 = dt.datetime(2026, 12, 17, 9)
    assert india.refresh_all(store, now=t0, get=get) == []
    assert len(store.get_curves()) == 11
    assert not store.get_series("gold_999").empty

    def down(url):
        raise ConnectionError("offline")

    # Within the refresh window nothing is fetched; after it, failures are reported
    # but the saved data stays.
    assert india.refresh_all(store, now=t0 + dt.timedelta(hours=1), get=down) == []
    errors = india.refresh_all(store, now=t0 + dt.timedelta(days=1), get=down)
    assert len(errors) == 5
    assert len(store.get_curves()) == 11


def test_gold_per_gram_splices_etf_before_ibja(tmp_path):
    store = india.Store(tmp_path / "t.db")
    etf_idx = pd.date_range("2020-01-01", "2026-12-16", freq="D")
    store.put_series("goldbees", pd.Series(100.0, index=etf_idx))
    ibja_idx = pd.date_range("2026-12-01", "2026-12-16", freq="D")
    store.put_series("gold_999", pd.Series(12500.0, index=ibja_idx))
    gold = india.gold_per_gram(store)
    assert gold.index.is_monotonic_increasing and gold.index.is_unique
    assert gold.loc["2021-06-01"] == pytest.approx(12500.0)  # ETF scaled to IBJA
    assert gold.loc["2026-12-10"] == 12500.0


def test_cagr():
    idx = pd.date_range("2016-12-16", "2026-12-16", freq="D")
    s = pd.Series(100 * 1.1 ** ((idx - idx[0]).days / 365.25), index=idx)
    assert india.cagr(s, 5) == pytest.approx(0.10, abs=1e-4)
    assert india.cagr(s, 20) is None
