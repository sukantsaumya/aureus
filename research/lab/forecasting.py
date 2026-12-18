"""
Forecasting the 10-year yield: an AR(1) model on daily changes, scored against a
random walk, and a GARCH(1,1) model of the volatility of daily changes.

Rates are modelled in daily changes in basis points, not percentage returns on the
yield level: a move from 0.10% to 0.20% is +10bp, not +100%.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd
from arch import arch_model

TRADING_DAYS = 252


def daily_changes_bps(yields: pd.Series) -> pd.Series:
    return (yields.diff() * 100).dropna()


@dataclass(frozen=True)
class ARResult:
    phi: float  # AR(1) coefficient on daily changes
    rmse_model_bps: float  # out-of-sample one-day-ahead level error
    rmse_random_walk_bps: float  # "tomorrow = today" baseline


def ar_forecast(yields: pd.Series, test_fraction: float = 0.2) -> ARResult:
    """
    Fit Δy_t = c + φ Δy_{t-1} on the first part of the sample and score one-day-ahead
    forecasts on the rest. An R² on yield *levels* is ~0.99 for any model, because
    tomorrow's yield is close to today's; beating the random walk is the real test.
    """
    dy = daily_changes_bps(yields)
    x, y = dy.shift(1).dropna(), dy.iloc[1:]
    split = int(len(y) * (1 - test_fraction))
    X_train = np.column_stack([np.ones(split), x.iloc[:split]])
    c, phi = np.linalg.lstsq(X_train, y.iloc[:split], rcond=None)[0]

    pred = c + phi * x.iloc[split:]
    actual = y.iloc[split:]
    return ARResult(
        phi=float(phi),
        rmse_model_bps=float(np.sqrt(np.mean((actual - pred) ** 2))),
        rmse_random_walk_bps=float(np.sqrt(np.mean(actual**2))),
    )


@dataclass(frozen=True)
class GarchResult:
    conditional_vol: pd.Series  # daily, bps
    forecast_vol: pd.Series  # daily, bps, indexed by future business days
    omega: float
    alpha: float
    beta: float

    @property
    def persistence(self) -> float:
        return self.alpha + self.beta

    @property
    def half_life_days(self) -> float:
        """Days for a volatility shock to decay by half."""
        return float(np.log(0.5) / np.log(self.persistence)) if self.persistence < 1 else np.inf

    @property
    def long_run_vol(self) -> float:
        p = self.persistence
        return float(np.sqrt(self.omega / (1 - p))) if p < 1 else np.nan


def garch(yields: pd.Series, horizon: int = 30) -> GarchResult:
    dy = daily_changes_bps(yields)
    if len(dy) < 250:
        raise ValueError(f"Need at least 250 daily observations for GARCH, got {len(dy)}")

    res = arch_model(dy, mean="Constant", vol="GARCH", p=1, q=1, dist="t").fit(disp="off")
    var = res.forecast(horizon=horizon, reindex=False).variance.iloc[-1].to_numpy()
    future = pd.bdate_range(dy.index[-1] + pd.offsets.BDay(1), periods=horizon)
    return GarchResult(
        conditional_vol=res.conditional_volatility,
        forecast_vol=pd.Series(np.sqrt(var), index=future),
        omega=float(res.params["omega"]),
        alpha=float(res.params["alpha[1]"]),
        beta=float(res.params["beta[1]"]),
    )
