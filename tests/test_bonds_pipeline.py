import datetime as dt
import json
import urllib.error
from pathlib import Path

import pandas as pd

from pipeline import bonds
from src import nse

FIXTURE = Path(__file__).parent / "fixtures" / "nse_bhav_20261217.zip"


def test_days_to_fetch_backfills_weekdays_then_catches_up():
    first = bonds.days_to_fetch(set(), dt.date(2026, 12, 18), backfill=5)
    assert [d.isoformat() for d in first] == [
        "2026-12-11",
        "2026-12-14",
        "2026-12-15",
        "2026-12-16",
        "2026-12-17",
        "2026-12-18",
    ]
    later = bonds.days_to_fetch({"2026-12-16"}, dt.date(2026, 12, 21), backfill=65)
    assert [d.isoformat() for d in later] == ["2026-12-17", "2026-12-18", "2026-12-21"]


def _rows(isin, symbol, series, name, closes):
    return pd.DataFrame(
        [
            {
                "date": d,
                "isin": isin,
                "symbol": symbol,
                "series": series,
                "name": name,
                "close": c,
                "prev_close": c,
                "volume": 10,
                "value": c * 10,
                "trades": 1,
            }
            for d, c in closes
        ]
    )


def test_bond_entry_for_a_government_bond():
    rows = _rows(
        "IN0020190362",
        "620GS2029",
        "GS",
        "GOI LOAN 6.20% 2029",
        [("2026-11-10", 99.5), ("2026-12-17", 100.08)],
    )
    e = bonds.bond_entry(rows, dt.date(2026, 12, 17), {}, {}, None)
    assert e["kind"] == "gsec" and e["title"] == "6.2% Government of India 2029"
    assert e["issuer"] == "Government of India" and not e["maturity_exact"]
    # near par, but the price holds up to half a year of interest and nothing says how much
    assert abs(e["ytm"] - 6.2) <= e["ytm_pm"] + 0.05 < 1 and 2 < e["duration"] < 3
    assert e["change_1m_pct"] == round((100.08 / 99.5 - 1) * 100, 2)
    assert e["history"] == [["2026-11-10", 99.5], ["2026-12-17", 100.08]]


def test_bond_entry_uses_reference_maturity_and_drops_matured_bonds():
    rows = _rows("IN0020190362", "620GS2029", "GS", "GOI LOAN 6.20% 2029", [("2026-12-17", 100.0)])
    ref = {"IN0020190362": dt.date(2029, 3, 15)}
    e = bonds.bond_entry(rows, dt.date(2026, 12, 17), {}, ref, None)
    assert e["maturity"] == "2029-03-15" and e["maturity_exact"]
    assert e["ytm_pm"] == 0 and 6.8 < e["ytm"] < 7.1  # 1.57 of the 100 is interest built up
    old = _rows("INE148I07RR7", "SCL310524A", "N1", "SEC RE NCD SR VI", [("2026-12-17", 900.0)])
    assert bonds.bond_entry(old, dt.date(2026, 12, 17), {}, {}, None) is None


def test_bond_entry_sgb_premium_and_company_issuer():
    sgb = _rows(
        "IN0020200112", "SGBJUN28", "GB", "2.5%GOLDBONDS2028SR-III", [("2026-12-17", 12600.0)]
    )
    e = bonds.bond_entry(sgb, dt.date(2026, 12, 17), {}, {}, 12000.0)
    assert e["ytm"] is None and e["premium_pct"] == 5.0
    ncd = _rows("INE134E07588", "760PFCL35", "N2", "7.60% TAX FREE NCD", [("2026-12-17", 1000.0)])
    e = bonds.bond_entry(ncd, dt.date(2026, 12, 17), {}, {}, None)
    assert e["kind"] == "taxfree" and e["issuer"].startswith("Power Finance")
    assert e["face"] == 1000.0 and abs(e["ytm"] - 7.6) <= e["ytm_pm"] + 0.05
    unknown = _rows(
        "INE04HY07011", "116VCCL28A", "N0", "VCCL 11.6% 2028 SR A", [("2026-12-17", 1000.0)]
    )
    e = bonds.bond_entry(unknown, dt.date(2026, 12, 17), {}, {}, None)
    assert e["issuer"] is None and e["issuer_code"] == "VCCL" and "VCCL" in e["title"]


def test_build_writes_bonds_json(tmp_path):
    def get(url):
        if "20261217" in url:
            return FIXTURE.read_bytes()
        if url == nse.EQUITY_LIST_URL:
            return (
                b"SYMBOL,NAME OF COMPANY,ISIN NUMBER\nUGROCAP,Ugro Capital Limited,INE583D01011\n"
            )
        raise urllib.error.HTTPError(url, 404, "not found", None, None)

    out = bonds.build(
        tmp_path / "data",
        tmp_path / "history",
        backfill=2,
        today=dt.date(2026, 12, 18),
        get=get,
        pause=0,
    )
    written = json.loads((tmp_path / "data" / "bonds.json").read_text())
    assert written["asof"] == "2026-12-17" and written["days_of_history"] == 1
    assert sum(written["counts"].values()) == len(written["bonds"]) == len(out["bonds"]) > 100
    assert {b["kind"] for b in written["bonds"]} == {
        "tbill",
        "gsec",
        "sdl",
        "sgb",
        "taxfree",
        "corporate",
    }
    assert (tmp_path / "history" / "nse_bonds.csv").exists()
    assert (tmp_path / "history" / "nse_issuers.csv").exists()


def test_bond_entry_drops_bonds_that_stopped_trading():
    quiet = _rows("IN0020190362", "620GS2029", "GS", "GOI LOAN 6.20% 2029", [("2026-08-01", 99.0)])
    assert bonds.bond_entry(quiet, dt.date(2026, 12, 17), {}, {}, None) is None


def test_tbill_yield_counts_from_the_day_of_its_price():
    asof = dt.date(2026, 12, 24)
    args = ("IN002026Y188", "182D040227", "TB", "GOI TBILL 182D-04/02/27")
    old = bonds.bond_entry(_rows(*args, [("2026-10-12", 98.01)]), asof, {}, {}, None)
    assert old["ytm"] == round((100 - 98.01) / 98.01 * 365 / 115 * 100, 2)  # not 17.64
    near = bonds.bond_entry(
        _rows(*args, [("2027-01-15", 99.7)]), dt.date(2027, 1, 15), {}, {}, None
    )
    assert near["ytm"] is None  # 20 days left: not the coupon-bond formula either


def test_no_yield_for_a_coupon_bond_about_to_mature():
    rows = _rows(
        "INE031A07840", "820HUDCO27", "N2", "8.20 NCD05MAR27 FV 1000", [("2026-12-24", 1069.0)]
    )
    e = bonds.bond_entry(rows, dt.date(2026, 12, 24), {}, {}, None)
    assert e["maturity"] == "2027-03-05" and e["ytm"] is None


def test_national_housing_bank_bonds_have_a_face_value_of_5000():
    rows = _rows(
        "INE557F07132", "901NHB34", "N6", "BOND 9.01%PA TF TR-I S 3B", [("2026-12-23", 6649.0)]
    )
    e = bonds.bond_entry(
        rows, dt.date(2026, 12, 24), {}, {"INE557F07132": dt.date(2034, 1, 13)}, None
    )
    assert e["face"] == 5000.0 and 3 < e["ytm"] < 6
