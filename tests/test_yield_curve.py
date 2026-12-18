import numpy as np
import pytest

from src.data import MATURITIES
from src.yield_curve_model import (
    calibrate_ns,
    calibrate_nss,
    nelson_siegel,
    nelson_siegel_svensson,
)


def flat(rate):
    return lambda tau: np.full_like(np.asarray(tau, dtype=float), rate)


# ---------------------------------------------------------------- curves


def test_ns_limits():
    # short end -> beta0 + beta1, long end -> beta0
    assert nelson_siegel(0.0, 4, -1, 2, 1.5)[0] == pytest.approx(3.0)
    assert nelson_siegel(1e4, 4, -1, 2, 1.5)[0] == pytest.approx(4.0, abs=1e-3)


def test_nss_reduces_to_ns_when_beta3_is_zero():
    tau = np.linspace(0, 30, 50)
    np.testing.assert_allclose(
        nelson_siegel_svensson(tau, 4, -1, 2, 0, 1.5, 7), nelson_siegel(tau, 4, -1, 2, 1.5)
    )


def test_calibration_recovers_known_curve():
    true = (4.5, -1.2, 2.0, 1.8)
    fit = calibrate_ns(MATURITIES, nelson_siegel(MATURITIES, *true))
    assert fit.rmse_bps < 0.5
    np.testing.assert_allclose(fit(MATURITIES), nelson_siegel(MATURITIES, *true), atol=1e-3)


def test_calibration_is_deterministic_and_nss_fits_at_least_as_well():
    yields = np.array([4.29, 4.39, 4.58, 4.67, 4.67, 4.66, 4.84, 5.24])
    assert calibrate_ns(MATURITIES, yields).rmse_bps == calibrate_ns(MATURITIES, yields).rmse_bps
    assert calibrate_nss(MATURITIES, yields).rmse_bps <= calibrate_ns(MATURITIES, yields).rmse_bps


def test_parallel_shift_moves_every_maturity():
    fit = calibrate_ns(MATURITIES, np.array([4.3, 4.4, 4.6, 4.7, 4.7, 4.7, 4.8, 5.2]))
    np.testing.assert_allclose(fit.shifted(50)(MATURITIES) - fit(MATURITIES), 0.5)
