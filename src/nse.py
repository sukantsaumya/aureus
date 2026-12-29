"""
Every bond that trades on NSE, from NSE's public daily price files ("bhavcopies").

NSE publishes one zipped CSV per trading day at nsearchives.nseindia.com, open to anyone, with
the close of every security traded that day. Bonds sit beside shares under their own series:
GS central government bonds, SG state bonds (SDLs), TB T-bills, GB Sovereign Gold Bonds, and
N*/Y*/Z* and a few others for company and PSU bonds, tax-free bonds among them. Only bonds that
traded that day appear, so the pipeline keeps every day it has seen (history/nse_bonds.csv) and
builds the list of bonds from that.

The file names a bond briefly ("GOI LOAN 6.20% 2029", "SDL AP 7.59% 2033", "7.36% TAX FREE NCD"),
so this module reads coupon, maturity year and kind from the name and symbol, and the issuer from
the ISIN: a bond's ISIN carries its issuer's code (INE134E... is PFC), which NSE's list of listed
companies (EQUITY_L.csv) maps to a company name.
"""

from __future__ import annotations

import csv
import datetime as dt
import io
import math
import re
import statistics
import zipfile
from itertools import pairwise

import pandas as pd

from . import checks

BHAV_URL = (
    "https://nsearchives.nseindia.com/content/cm/BhavCopy_NSE_CM_0_0_0_{d:%Y%m%d}_F_0000.csv.zip"
)
EQUITY_LIST_URL = "https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv"

# series that are shares, funds, warrants and the like, never bonds
NOT_BONDS = {
    "EQ",
    "BE",
    "BZ",
    "SM",
    "ST",
    "IV",
    "RR",
    "E1",
    "MF",
    "BL",
    "SZ",
    "IT",
    "W1",
    "SF",
    "GC",
    "BT",
    "RL",
    "T0",
}

_ISIN = re.compile(r"IN[A-Z0-9]{9}[0-9]")  # becomes a page address, so nothing else will do

COLUMNS = [
    "date",
    "isin",
    "symbol",
    "series",
    "name",
    "close",
    "prev_close",
    "volume",
    "value",
    "trades",
]

STATES = {
    "AP": "Andhra Pradesh",
    "AR": "Arunachal Pradesh",
    "AS": "Assam",
    "BR": "Bihar",
    "CG": "Chhattisgarh",
    "DL": "Delhi",
    "GA": "Goa",
    "GJ": "Gujarat",
    "HP": "Himachal Pradesh",
    "HR": "Haryana",
    "JH": "Jharkhand",
    "JK": "Jammu and Kashmir",
    "KA": "Karnataka",
    "KL": "Kerala",
    "MH": "Maharashtra",
    "ML": "Meghalaya",
    "MN": "Manipur",
    "MP": "Madhya Pradesh",
    "MZ": "Mizoram",
    "NL": "Nagaland",
    "OR": "Odisha",
    "OD": "Odisha",
    "PB": "Punjab",
    "PN": "Punjab",
    "PY": "Puducherry",
    "RJ": "Rajasthan",
    "SK": "Sikkim",
    "TN": "Tamil Nadu",
    "TR": "Tripura",
    "TS": "Telangana",
    "TG": "Telangana",
    "UK": "Uttarakhand",
    "UT": "Uttarakhand",
    "UP": "Uttar Pradesh",
    "WB": "West Bengal",
}

# Issuers whose bonds most retail investors meet, by the issuer code in a bond's ISIN.
# Named here because several (NHAI, NABARD, IIFCL, HUDCO's older entity) have no listed shares.
KNOWN_ISSUERS = {
    "INE906B": "National Highways Authority of India (NHAI)",
    "INE020B": "REC Ltd",
    "INE134E": "Power Finance Corporation (PFC)",
    "INE053F": "Indian Railway Finance Corporation (IRFC)",
    "INE031A": "Housing and Urban Development Corporation (HUDCO)",
    "INE261F": "NABARD",
    "INE202E": "Indian Renewable Energy Development Agency (IREDA)",
    "INE787H": "India Infrastructure Finance Company (IIFCL)",
    "INE733E": "NTPC Ltd",
    "INE848E": "NHPC Ltd",
    "INE148I": "Sammaan Capital",
    "INE721A": "Shriram Finance",
    "INE530B": "IIFL Finance",
    "INE557F": "National Housing Bank",
    "INE027E": "L&T Finance",
    "INE477L": "IIFL Home Finance",
    "INE413U": "IIFL Samasta Finance",
    "INE306N": "Tata Capital",
    "INE033L": "Tata Capital Housing Finance",
    "INE804I": "ECL Finance (Edelweiss)",
    "INE140A": "Piramal Finance",
    "INE2T2Q": "Hyderabad Metropolitan Development Authority (HMDA)",
    "INE1C32": "Telangana State Industrial Infrastructure Corporation (TSIIC)",
    "INE0M23": "Andhra Pradesh State Beverages Corporation",
    "INE0H7R": "National Highways Infra Trust (InvIT)",
    "INE414G": "Muthoot Finance",
}


# Issuers whose bonds have a face value the price can't give away: 5,000 looks like a cheap 10,000.
# National Housing Bank: tax-free issues of 2014 (prospectus on sebi.gov.in).
ISSUER_FACE = {"INE557F": 5_000.0}


def bhav_url(day: dt.date) -> str:
    return BHAV_URL.format(d=day)


def parse_bhavcopy(raw: bytes) -> pd.DataFrame:
    """The bond rows of one day's zipped bhavcopy, in COLUMNS order."""
    with zipfile.ZipFile(io.BytesIO(raw)) as z, z.open(z.namelist()[0]) as f:
        text = checks.read(f).decode("utf-8", errors="replace")
    rows = []
    for r in csv.DictReader(io.StringIO(text)):
        if r.get("SctySrs", "").strip() in NOT_BONDS or not _ISIN.fullmatch(
            r.get("ISIN", "").strip()
        ):
            continue
        rows.append(
            {
                "date": r["TradDt"].strip(),
                "isin": r["ISIN"].strip(),
                "symbol": r["TckrSymb"].strip(),
                "series": r["SctySrs"].strip(),
                "name": " ".join(r["FinInstrmNm"].split()),
                "close": float(r["ClsPric"] or "nan"),
                "prev_close": float(r["PrvsClsgPric"] or "nan"),
                "volume": int(float(r["TtlTradgVol"] or 0)),
                "value": float(r["TtlTrfVal"] or 0),
                "trades": int(float(r["TtlNbOfTxsExctd"] or 0)),
            }
        )
    return pd.DataFrame(rows, columns=COLUMNS)


def parse_equity_list(text: str) -> dict[str, str]:
    """Issuer code (first 7 characters of an ISIN) -> company name, from NSE's EQUITY_L.csv."""
    out = {}
    for r in csv.DictReader(io.StringIO(text)):
        r = {k.strip(): (v or "").strip() for k, v in r.items()}
        isin, name = r.get("ISIN NUMBER", ""), r.get("NAME OF COMPANY", "")
        if isin.startswith("INE") and name:
            out[isin[:7]] = name
    return out


# ---------------------------------------------------------------- reading a bond's name

_COUPON = re.compile(r"(\d{1,2}(?:\.\d{1,4})?)\s*%")
_YEAR = re.compile(r"(?<!\d)(20\d{2}|19\d{2})(?!\d)")
_TBILL = re.compile(r"TBILL\s*(\d+)D-(\d{2})/(\d{2})/(\d{2})")
_SYMBOL_YEAR = re.compile(r"[A-Z](\d{2})[A-Z]?\d?$")
_NAME_DATE = re.compile(
    r"(?<!\d)\d{2}(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\d{2}(?!\d)"
)
_SYMBOL_DATE = re.compile(r"^[A-Z]+(\d{5,6})[A-Z]?$")


def kind(series: str, name: str) -> str:
    """gsec, sdl, tbill, sgb, taxfree or corporate."""
    up = name.upper()
    if series == "GS":
        return "gsec"
    if series == "SG":
        return "sdl"
    if series == "TB":
        return "tbill"
    if series == "GB" or "GOLDBOND" in up.replace(" ", ""):
        return "sgb"
    if "TAX FREE" in up or "TAXFREE" in up or re.search(r"\bTF\b", up):
        return "taxfree"
    return "corporate"


def coupon(name: str, symbol: str = "") -> float | None:
    """The coupon in % a year. "8.12/8.32%" (a higher rate for retail holders) gives the first."""
    if "TBILL" in name.upper():
        return 0.0
    m = _COUPON.search(re.sub(r"(\d)/(\d+(?:\.\d+)?%)", r"\1% \2", name, count=1))
    if m:
        return float(m.group(1))
    m = re.search(r"(?<![\d.])(\d{1,2}\.\d{1,4})\s*(?:NCD|PA\b|P\.A)", name.upper())
    if m:
        return float(m.group(1))
    if re.search(r"\b0%|ZC|ZERO", (name + " " + symbol).upper()):
        return 0.0
    return symbol_coupon(symbol)


def symbol_coupon(symbol: str) -> float | None:
    """The coupon in a symbol's leading digits: 738REC -> 7.38, 1015SCL -> 10.15, 82HUDCO -> 8.2."""
    m = re.match(r"(\d{2,5})[A-Z]", symbol)
    if not m:
        return None
    d = m.group(1)
    whole = 2 if d[0] == "1" and len(d) >= 3 and d[1] in "012345" else 1
    return float(f"{d[:whole]}.{d[whole:]}") if d[whole:] else float(d[:whole])


def maturity(series: str, name: str, symbol: str) -> tuple[dt.date | None, bool]:
    """(maturity date, exact?). Most names give only the year, taken as 30 June."""
    m = _TBILL.search(name.upper())
    if m:
        return dt.date(2000 + int(m.group(4)), int(m.group(3)), int(m.group(2))), True
    m = _NAME_DATE.search(name.upper())  # "NCD05MAR27", "7.34 NCD 19FEB28"
    if m:
        try:
            return dt.datetime.strptime(m.group(0), "%d%b%y").date(), True
        except ValueError:
            pass
    m = _SYMBOL_DATE.search(symbol)  # SCL310524A: 31 May 2024; IIFL60326: 6 Mar 2026
    if m:
        d = m.group(1)
        splits = (
            [(d[:2], d[2:4], d[4:])]
            if len(d) == 6
            else [(d[:1], d[1:3], d[3:]), (d[:2], d[2:3], d[3:])]
        )
        for dd, mm, yy in splits:  # DDMMYY, or DMMYY / DDMYY for five digits
            try:
                return dt.date(2000 + int(yy), int(mm), int(dd)), True
            except ValueError:
                continue
    years = _YEAR.findall(name)
    year = int(years[-1]) if years else None
    if year is None:
        m = _SYMBOL_YEAR.search(symbol)
        if m:
            year = 2000 + int(m.group(1))
    if series == "GB" and year is None:
        m = re.search(r"(\d{2})", symbol)
        year = 2000 + int(m.group(1)) if m else None
    return (dt.date(year, 6, 30) if year else None), False


def state(name: str) -> str | None:
    m = re.match(r"SDL\s+([A-Z]{2})\b", name.upper())
    return STATES.get(m.group(1), m.group(1)) if m else None


def face_value(price: float, kind_: str, isin: str = "") -> float | None:
    """Face value: known for some issuers, else guessed from the price (100, 1,000, 10,000...)."""
    if kind_ in ("gsec", "sdl", "tbill"):
        return 100.0
    if kind_ == "sgb" or not price or math.isnan(price):
        return None
    known = ISSUER_FACE.get(isin[:7])
    if known and 0.6 <= price / known <= 1.8:
        return known
    for fv in (100.0, 1_000.0, 10_000.0, 100_000.0, 1_000_000.0):
        if 0.6 <= price / fv <= 1.8:
            return fv
    return None


def ytm(
    price: float, coupon_: float, years: float, face: float = 100.0, freq: int = 2
) -> float | None:
    """Yield to maturity in % a year for a price per `face`, by bisection; None if unsolvable."""
    if not price or price <= 0 or years <= 0 or coupon_ is None:
        return None
    n = max(1, round(years * freq))
    c = face * coupon_ / 100 / freq

    def pv(y: float) -> float:
        r = y / freq
        return sum(c / (1 + r) ** k for k in range(1, n + 1)) + face / (1 + r) ** n

    lo, hi = -0.05, 0.6
    if not (pv(hi) <= price <= pv(lo)):
        return None
    for _ in range(80):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if pv(mid) > price else (lo, mid)
    return round((lo + hi) / 2 * 100, 3)


def ytm_traded(
    price: float, coupon_: float, to_next: float, payments: int, freq: int = 2
) -> float | None:
    """
    Yield to maturity in % a year for a price per 100 as NSE prints it, with the interest built up
    since the last payment still in it. `to_next` is the years to the next payment and `payments`
    how many are left, the last one with the 100 back.
    """
    if not price or price <= 0 or payments < 1 or coupon_ is None:
        return None
    c = coupon_ / freq

    def pv(y: float) -> float:
        v = 1 / (1 + y / freq)
        first = max(to_next, 0.0) * freq
        coupons = sum(c * v ** (first + k) for k in range(payments))
        return coupons + 100 * v ** (first + payments - 1)

    lo, hi = -0.05, 0.6
    if not (pv(hi) <= price <= pv(lo)):
        return None
    for _ in range(80):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if pv(mid) > price else (lo, mid)
    return (lo + hi) / 2 * 100


def payment_day(days: list[dt.date], prices: list[float], payment: float) -> dt.date | None:
    """
    The day a bond's price dropped by one interest payment, which is when it stops including that
    payment (a day or a few before the money arrives). `prices` are per 100, oldest first. None
    unless the drop is about the size of `payment` and stands clear of the usual daily moves.
    """
    best: tuple[float, dt.date] | None = None
    for i in range(2, len(prices) - 1):
        if (days[i] - days[i - 1]).days > 5:
            continue  # too long a gap to say which day it happened
        before, after = prices[max(0, i - 3) : i], prices[i : i + 3]
        drop = (statistics.median(before) - statistics.median(after)) / payment
        in_a_day = (prices[i - 1] - prices[i]) / payment
        moves = [b - a for a, b in pairwise(prices[max(0, i - 8) : i])]
        moves += [b - a for a, b in pairwise(prices[i : i + 8])]
        if len(moves) < 5:
            continue
        noise = statistics.pstdev(moves) / payment
        if abs(drop - 1) < 0.25 and in_a_day > 0.55 and noise < 0.2:
            score = abs(drop - 1) + noise
            if best is None or score < best[0]:
                best = (score, days[i])
    return best[1] if best else None


def yield_range(
    price: float,
    coupon_: float,
    settle: dt.date,
    maturity_: dt.date,
    exact: bool,
    paid: dt.date | None,
    freq: int = 2,
) -> tuple[float, float] | None:
    """
    (yield, how far off it could be) for a coupon bond's traded price per 100, both in % points.
    With an exact maturity date the payment dates follow from it. Otherwise `paid`, a day the price
    dropped by one payment, gives them, and the bond ends on one of those dates in its last year.
    With neither, the interest inside the price could be anything from nothing to a full payment.
    """
    step = 365.25 / freq

    def at(end: dt.date) -> float | None:
        left = (end - settle).days
        n = max(1, math.ceil(left / step - 0.01))
        return ytm_traded(price, coupon_, (left - (n - 1) * step) / 365.25, n, freq)

    if exact or paid:
        ends = [maturity_]
        if not exact:
            around = [paid + dt.timedelta(days=round(step * k)) for k in range(-1, freq * 60)]
            ends = [d for d in around if d.year == maturity_.year]
        found = [at(e) for e in ends]
    else:
        n = max(1, round((maturity_ - settle).days / step))
        found = [ytm_traded(price, coupon_, t / freq, n, freq) for t in (0.0, 1.0)]
    if not found or None in found:
        return None
    return (min(found) + max(found)) / 2, (max(found) - min(found)) / 2


def tbill_yield(price: float, maturity_: dt.date, asof: dt.date) -> float | None:
    """A T-bill's yield, as RBI quotes it: (100 - price) / price x 365 / days."""
    days = (maturity_ - asof).days
    if days <= 0 or not price:
        return None
    return round((100 - price) / price * 365 / days * 100, 3)


def mod_duration(coupon_: float, years: float, ytm_: float, freq: int = 2) -> float | None:
    """Modified duration in years: the % a price falls if yields rise 1%."""
    if years <= 0 or ytm_ is None:
        return None
    n = max(1, round(years * freq))
    r, c = ytm_ / 100 / freq, coupon_ / freq
    pv = [(c / (1 + r) ** k) for k in range(1, n + 1)]
    pv[-1] += 100 / (1 + r) ** n
    price = sum(pv)
    mac = sum((k / freq) * v for k, v in enumerate(pv, 1)) / price
    return round(mac / (1 + r), 2)


_NOT_NAMES = {
    "SEC",
    "BOND",
    "SERENCD",
    "UNSERENCD",
    "UNSEC",
    "UN",
    "TAXFREE",
    "SEC RE",
    "GOI",
    "SDL",
    "NCD",
}


def issuer_code(name: str, symbol: str) -> str | None:
    """The short name NSE uses for an issuer it doesn't name in full: "VCCL 11.6% 2026" -> VCCL."""
    first = name.split()[0] if name.split() else ""
    if first.isalpha() and first.upper() not in _NOT_NAMES and 2 <= len(first) <= 8:
        return first.upper()
    letters = re.sub(r"^\d+|\d+[A-Z]?$", "", symbol)
    return letters if letters.isalpha() and 2 <= len(letters) <= 8 else None
