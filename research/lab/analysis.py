"""
Bond pricing off a fitted curve: relative value, effective duration and convexity,
parallel-shift scenarios and key rate durations.

Conventions: semi-annual coupons, face value 100, prices quoted clean, curve yields
treated as semi-annually compounded zero rates, year fractions as actual/365.25.
"""

from __future__ import annotations

import datetime as dt
import re
from collections.abc import Callable
from dataclasses import dataclass

import numpy as np
import pandas as pd

Curve = Callable[[np.ndarray], np.ndarray]  # maturity (years) -> yield (%)

FACE = 100.0


@dataclass(frozen=True)
class Bond:
    name: str
    coupon: float  # annual coupon, % of face
    maturity: dt.date

    def years_to_maturity(self, asof: dt.date) -> float:
        return (self.maturity - asof).days / 365.25


_TICKER = re.compile(r"^T\s+(\d+(?:\.\d+)?)\s+(\d{2})/(\d{2})/(\d{2})$")


def parse_ticker(name: str) -> Bond:
    """'T 4.50 05/15/38' -> Bond(coupon=4.5, maturity=2038-05-15)."""
    m = _TICKER.match(name.strip())
    if not m:
        raise ValueError(f"Expected a ticker like 'T 4.50 05/15/38', got {name!r}")
    coupon, month, day, year = m.groups()
    return Bond(name.strip(), float(coupon), dt.date(2000 + int(year), int(month), int(day)))


def cash_flows(coupon: float, years: float) -> tuple[np.ndarray, np.ndarray, float]:
    """
    Remaining payment times (years), amounts, and accrued interest.

    Coupon dates are counted back from maturity in half-year steps, so the first
    payment can be less than six months away.
    """
    if years <= 0:
        raise ValueError("Bond has matured")
    n = int(np.ceil(years * 2 - 1e-9))
    times = years - 0.5 * np.arange(n)[::-1]
    amounts = np.full(n, coupon / 2.0)
    amounts[-1] += FACE
    elapsed = 0.5 - times[0]
    accrued = coupon / 2.0 * elapsed / 0.5
    return times, amounts, accrued


def price(coupon: float, years: float, curve: Curve) -> float:
    """Clean price: discounted cash flows minus accrued interest."""
    times, amounts, accrued = cash_flows(coupon, years)
    zero = curve(times) / 100.0
    discount = (1 + zero / 2) ** (-2 * times)
    return float(amounts @ discount - accrued)


def bumped(curve: Curve, bps: float, weight: Callable[[np.ndarray], np.ndarray] | None = None):
    """`curve` plus `bps`, optionally scaled by a weight function of maturity."""
    if weight is None:
        return lambda tau: curve(tau) + bps / 100.0
    return lambda tau: curve(tau) + weight(np.asarray(tau)) * bps / 100.0


def duration_convexity(coupon: float, years: float, curve: Curve, bp: float = 1.0):
    """Effective duration and convexity for a parallel curve shift."""
    p0 = price(coupon, years, curve)
    up = price(coupon, years, bumped(curve, bp))
    down = price(coupon, years, bumped(curve, -bp))
    dy = bp / 10_000
    return (down - up) / (2 * p0 * dy), (up + down - 2 * p0) / (p0 * dy**2)


KEY_TENORS = (2.0, 5.0, 10.0, 30.0)


def _hat(tenors: tuple[float, ...], i: int) -> Callable[[np.ndarray], np.ndarray]:
    """Piecewise-linear weight: 1 at tenors[i], 0 at its neighbours, flat past the ends.
    The weights for all tenors sum to 1 at every maturity."""
    grid = np.array(tenors)
    values = np.zeros(len(grid))
    values[i] = 1.0
    return lambda tau: np.interp(tau, grid, values)


def key_rate_durations(coupon, years, curve, tenors=KEY_TENORS, bp: float = 1.0) -> np.ndarray:
    p0 = price(coupon, years, curve)
    dy = bp / 10_000
    out = []
    for i in range(len(tenors)):
        w = _hat(tenors, i)
        up = price(coupon, years, bumped(curve, bp, w))
        down = price(coupon, years, bumped(curve, -bp, w))
        out.append((down - up) / (2 * p0 * dy))
    return np.array(out)


# ---------------------------------------------------------------------------
# Portfolio views
# ---------------------------------------------------------------------------


def relative_value(portfolio: pd.DataFrame, curve: Curve, asof: dt.date) -> pd.DataFrame:
    """
    `portfolio` needs columns 'Bond' (ticker) and 'Market Price' (clean).
    Positive 'Cheap (+) / Rich (-)' means the model says the bond is worth more than it trades at.
    """
    rows = []
    for _, r in portfolio.iterrows():
        bond = parse_ticker(r["Bond"])
        years = bond.years_to_maturity(asof)
        model = price(bond.coupon, years, curve)
        dur, conv = duration_convexity(bond.coupon, years, curve)
        rows.append(
            {
                "Bond": bond.name,
                "Coupon (%)": bond.coupon,
                "Years": years,
                "Market Price": float(r["Market Price"]),
                "Model Price": model,
                "Cheap (+) / Rich (-)": model - float(r["Market Price"]),
                "Duration": dur,
                "Convexity": conv,
            }
        )
    return pd.DataFrame(rows)


@dataclass(frozen=True)
class Scenario:
    shock_bps: float
    base_value: float
    duration_estimate: float
    duration_convexity_estimate: float
    repriced: float

    def pct(self, value: float) -> float:
        return (value / self.base_value - 1) * 100


def parallel_shift(rv: pd.DataFrame, curve: Curve, shock_bps: float) -> Scenario:
    """Portfolio value after a parallel shift: by duration, duration + convexity, and repricing.
    Holds one bond of each line; values use model prices so the three numbers are comparable."""
    base = rv["Model Price"].sum()
    weights = rv["Model Price"] / base
    dur = float((weights * rv["Duration"]).sum())
    conv = float((weights * rv["Convexity"]).sum())
    dy = shock_bps / 10_000
    shocked = bumped(curve, shock_bps)
    repriced = sum(price(c, y, shocked) for c, y in zip(rv["Coupon (%)"], rv["Years"], strict=True))
    return Scenario(
        shock_bps=shock_bps,
        base_value=base,
        duration_estimate=base * (1 - dur * dy),
        duration_convexity_estimate=base * (1 - dur * dy + 0.5 * conv * dy**2),
        repriced=repriced,
    )


def key_rate_table(rv: pd.DataFrame, curve: Curve, tenors=KEY_TENORS) -> pd.DataFrame:
    """Dollar change in each bond (and the total) for a +1bp move at each key tenor."""
    data = {}
    for _, r in rv.iterrows():
        krd = key_rate_durations(r["Coupon (%)"], r["Years"], curve, tenors)
        data[r["Bond"]] = -krd * r["Model Price"] / 10_000
    table = pd.DataFrame(data, index=[f"{t:g}Y" for t in tenors]).T
    table.loc["Portfolio"] = table.sum()
    return table
