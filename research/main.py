"""
Command-line run of the whole analysis on the latest Treasury curve.

    python research/main.py [--shock BPS]
"""

from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from research.lab import analysis, forecasting
from research.lab.portfolio import EXAMPLE_PORTFOLIO
from src import data
from src.yield_curve_model import calibrate_ns, calibrate_nss


def rule(title: str) -> None:
    print(f"\n{'=' * 60}\n{title}\n{'=' * 60}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    parser.add_argument("--shock", type=float, default=100, help="parallel shift in bps")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    pd.set_option("display.width", 120)

    df = data.load_treasury_data()
    asof = df.index[-1].date()
    curve = df.iloc[-1]
    print(f"{len(df)} days of data, {df.index[0].date()} to {asof}")

    rule(f"Yield curve on {asof}")
    ns = calibrate_ns(data.MATURITIES, curve.values)
    nss = calibrate_nss(data.MATURITIES, curve.values)
    fits = pd.DataFrame(
        {"Market": curve.values, "NS": ns(data.MATURITIES), "NSS": nss(data.MATURITIES)},
        index=list(data.SERIES),
    )
    print(fits.round(3).to_string())
    print(f"\nRMSE  NS: {ns.rmse_bps:.2f} bps   NSS: {nss.rmse_bps:.2f} bps")
    best = min((ns, nss), key=lambda f: f.rmse_bps)
    print(f"Using {best.name} for pricing")

    rule("Relative value (example quotes)")
    rv = analysis.relative_value(EXAMPLE_PORTFOLIO, best, asof)
    print(rv.round(3).to_string(index=False))

    rule(f"{args.shock:+g} bp parallel shift")
    s = analysis.parallel_shift(rv, best, args.shock)
    print(f"Duration only:        {s.pct(s.duration_estimate):+.3f}%")
    print(f"Duration + convexity: {s.pct(s.duration_convexity_estimate):+.3f}%")
    print(f"Full repricing:       {s.pct(s.repriced):+.3f}%")

    rule("Key rate exposure ($ per +1bp, per 100 face)")
    print(analysis.key_rate_table(rv, best).round(4).to_string())

    rule("10-year yield: forecasting")
    ar = forecasting.ar_forecast(df["DGS10"])
    print(f"AR(1) on daily changes: phi = {ar.phi:+.4f}")
    print(
        f"Out-of-sample RMSE: {ar.rmse_model_bps:.3f} bps vs random walk "
        f"{ar.rmse_random_walk_bps:.3f} bps"
    )
    g = forecasting.garch(df["DGS10"])
    print(f"\nGARCH(1,1): omega={g.omega:.4f} alpha={g.alpha:.4f} beta={g.beta:.4f}")
    print(f"Persistence {g.persistence:.4f}, shock half-life {g.half_life_days:.0f} trading days")
    print(
        f"Daily vol now {g.conditional_vol.iloc[-1]:.2f} bps, long-run {g.long_run_vol:.2f} bps, "
        f"30-day forecast average {g.forecast_vol.mean():.2f} bps"
    )


if __name__ == "__main__":
    main()
