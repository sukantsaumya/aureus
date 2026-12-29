import datetime as dt
from pathlib import Path

import pytest

from src import nse

FIXTURE = Path(__file__).parent / "fixtures" / "nse_bhav_20261217.zip"


def test_parse_bhavcopy_keeps_bonds_only():
    df = nse.parse_bhavcopy(FIXTURE.read_bytes())
    assert list(df.columns) == nse.COLUMNS
    assert len(df) == 160  # the fixture's 3 shares are dropped
    assert not set(df["series"]) & nse.NOT_BONDS
    row = df[df["symbol"] == "620GS2029"].iloc[0]
    assert row["name"] == "GOI LOAN 6.20% 2029"  # runs of spaces collapsed
    assert row["date"] == "2026-12-17" and row["close"] == pytest.approx(100.08)


def test_parse_equity_list_maps_issuer_codes():
    text = "SYMBOL,NAME OF COMPANY, SERIES, DATE OF LISTING, PAID UP VALUE, MARKET LOT, "
    text += "ISIN NUMBER, FACE VALUE\n"
    text += "PFC,Power Finance Corporation Limited,EQ,23-FEB-2007,10,1,INE134E01011,10\n"
    assert nse.parse_equity_list(text) == {"INE134E": "Power Finance Corporation Limited"}


@pytest.mark.parametrize(
    "series,name,expected",
    [
        ("GS", "GOI LOAN 6.20% 2029", "gsec"),
        ("SG", "SDL AP 7.59% 2033", "sdl"),
        ("TB", "GOI TBILL 182D-03/06/27", "tbill"),
        ("GB", "2.5%GOLDBONDS2028SR-III", "sgb"),
        ("N2", "7.36% TAX FREE NCD", "taxfree"),
        ("NC", "BOND8.63% PA TF TR II S2A", "taxfree"),
        ("N1", "SCL 10.15% 2029 SR VII", "corporate"),
    ],
)
def test_kind(series, name, expected):
    assert nse.kind(series, name) == expected


@pytest.mark.parametrize(
    "name,symbol,expected",
    [
        ("GOI LOAN 6.20% 2029", "620GS2029", 6.20),
        ("8.12/8.32% TAX FREE NCD", "812REC27", 8.12),
        ("IREDA 8.80NCDTR I SR IIIB", "880IREDA34", 8.80),
        ("7.34 NCD 19FEB28 TR1 SR2", "734IRFC28", 7.34),
        ("IRFC 0% 2035 SR 192", "0IRFC35", 0.0),
        ("GOI TBILL 182D-03/06/27", "182D030627", 0.0),
        ("TAXFREE SEC NCD TR1 S2", "738REC27TF", 7.38),  # from the symbol
        ("SEC RE NCD 10.15% SR.VII", "1015SCL28A", 10.15),
    ],
)
def test_coupon(name, symbol, expected):
    assert nse.coupon(name, symbol) == pytest.approx(expected)


@pytest.mark.parametrize(
    "series,name,symbol,expected",
    [
        ("TB", "GOI TBILL 182D-03/06/27", "182D030627", (dt.date(2027, 6, 3), True)),
        ("GS", "GOI LOAN 6.20% 2029", "620GS2029", (dt.date(2029, 6, 30), False)),
        ("GB", "2.5%GOLDBONDS2028SR-III", "SGBJUN28", (dt.date(2028, 6, 30), False)),
        ("N5", "8.20 NCD05MAR27 FV 1000", "82HUDCO27", (dt.date(2027, 3, 5), True)),
        ("N1", "SEC RE NCD SR VI", "SCL310524A", (dt.date(2024, 5, 31), True)),
        ("N1", "SCL SR III", "SCL19325A", (dt.date(2025, 3, 19), True)),
        ("N1", "PFCL 7.20% 2036 SR II", "720PFCL36", (dt.date(2036, 6, 30), False)),
    ],
)
def test_maturity(series, name, symbol, expected):
    assert nse.maturity(series, name, symbol) == expected


def test_state():
    assert nse.state("SDL TN 7.10% 2035") == "Tamil Nadu"
    assert nse.state("SDL PN 7.2% 2034") == "Punjab"
    assert nse.state("GOI LOAN 6.20% 2029") is None


@pytest.mark.parametrize(
    "price,kind,expected",
    [
        (1090.0, "taxfree", 1_000.0),
        (101502.0, "corporate", 100_000.0),
        (9500.0, "corporate", 10_000.0),
        (129.0, "corporate", 100.0),
        (99.0, "gsec", 100.0),
        (12445.0, "sgb", None),
    ],
)
def test_face_value(price, kind, expected):
    assert nse.face_value(price, kind) == expected


def test_ytm_at_par_equals_coupon():
    assert nse.ytm(100.0, 7.0, 10.0) == pytest.approx(7.0, abs=0.01)
    assert nse.ytm(95.0, 7.0, 10.0) > 7.0 > nse.ytm(105.0, 7.0, 10.0)
    assert nse.ytm(1000.0, 8.0, 5.0, face=1000.0) == pytest.approx(8.0, abs=0.01)


def test_tbill_yield():
    # 97.38 for a bill 28 days from maturity
    y = nse.tbill_yield(97.38, dt.date(2027, 1, 14), dt.date(2026, 12, 17))
    assert y == pytest.approx((100 - 97.38) / 97.38 * 365 / 28 * 100, abs=0.001)


def test_mod_duration_grows_with_maturity():
    short, long_ = nse.mod_duration(7.0, 2.0, 7.0), nse.mod_duration(7.0, 10.0, 7.0)
    assert 1.5 < short < 2.0 < 6.5 < long_ < 7.5


def test_issuer_code():
    assert nse.issuer_code("VCCL 11.6% 2026 SR A", "116VCCL26A") == "VCCL"
    assert nse.issuer_code("SEC RE NCD 10% SR 4", "10ISFL26") == "ISFL"
    assert nse.issuer_code("SEC RE NCD SR VI", "SCL310524A") == "SCL"


def test_ytm_traded_takes_out_the_interest_inside_the_price():
    # 7.54% bond at a 7.25% yield: just before a payment its price carries nearly 3.77 more
    after = nse.ytm_traded(100.0, 7.0, 0.5, 20)
    assert after == pytest.approx(7.0, abs=0.001)
    assert nse.ytm_traded(103.5, 7.0, 0.0, 21) == pytest.approx(7.0, abs=0.001)
    assert nse.ytm_traded(0, 7.0, 0.5, 20) is None


def _weekdays(start, n):
    out = []
    while len(out) < n:
        if start.weekday() < 5:
            out.append(start)
        start += dt.timedelta(days=1)
    return out


def test_payment_day_finds_a_drop_of_one_payment():
    days = _weekdays(dt.date(2026, 11, 2), 24)
    paid = days[14]
    steady = [104 + 0.02 * i + (0.1 if i % 2 else 0) for i in range(24)]
    dropped = [p - (3.77 if d >= paid else 0) for p, d in zip(steady, days, strict=True)]
    assert nse.payment_day(days, dropped, 3.77) == paid
    assert nse.payment_day(days, steady, 3.77) is None
    half = [p - (1.6 if d >= paid else 0) for p, d in zip(steady, days, strict=True)]
    assert nse.payment_day(days, half, 3.77) is None  # a price fall, not a payment
    jumpy = [p + (2.5 if i % 2 else 0) for i, p in enumerate(dropped)]
    assert nse.payment_day(days, jumpy, 3.77) is None


def test_yield_range_is_tight_with_dates_and_wide_without():
    settle, end = dt.date(2026, 12, 24), dt.date(2036, 5, 23)
    y, pm = nse.yield_range(102.72, 7.54, settle, end, True, None)
    assert y == pytest.approx(7.24, abs=0.02) and pm == 0  # CCIL's 10-year rate that day: 7.25
    year_only = dt.date(2036, 6, 30)
    y, pm = nse.yield_range(102.72, 7.54, settle, year_only, False, dt.date(2026, 11, 20))
    assert y == pytest.approx(7.24, abs=0.02) and pm < 0.05
    y, pm = nse.yield_range(102.72, 7.54, settle, year_only, False, None)
    assert abs(y - 7.24) < pm < 0.35
