"""US Treasuries: yield curve fitting, relative value, rate risk and volatility."""

from __future__ import annotations

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import streamlit as st

from research.lab import analysis, forecasting
from research.lab.portfolio import EXAMPLE_PORTFOLIO
from src import data
from src.yield_curve_model import calibrate_ns, calibrate_nss

plt.style.use("dark_background")


@st.cache_data(ttl=6 * 3600, show_spinner="Loading Treasury yields from FRED…")
def load() -> pd.DataFrame:
    return data.load_treasury_data()


@st.cache_data(show_spinner="Fitting curves…")
def fit(yields: tuple[float, ...]):
    return calibrate_ns(data.MATURITIES, yields), calibrate_nss(data.MATURITIES, yields)


@st.cache_data(show_spinner="Fitting GARCH…")
def vol_models(series: pd.Series):
    return forecasting.garch(series), forecasting.ar_forecast(series)


try:
    df = load()
except RuntimeError as exc:
    st.error(f"{exc}. Try again in a minute.")
    st.stop()

# ---------------------------------------------------------------- sidebar
st.sidebar.header("Settings")
dates = df.index.date
asof = st.sidebar.date_input("Curve date", value=dates[-1], min_value=dates[0], max_value=dates[-1])
asof = dates[dates <= asof][-1]  # snap weekends and holidays to the previous trading day
curve = df.loc[pd.Timestamp(asof)]

model_name = st.sidebar.radio(
    "Pricing model",
    ["Best fit", "Nelson-Siegel", "Nelson-Siegel-Svensson"],
    help="NS has 4 parameters; NSS adds a second hump term (6 parameters).",
)
shock = st.sidebar.slider("Parallel shift (bps)", -300, 300, 100, step=25)
st.sidebar.caption(
    f"Data: FRED constant-maturity Treasury yields, {dates[0]} to {dates[-1]} "
    f"({len(df):,} trading days)."
)

ns, nss = fit(tuple(curve.values))
best = min((ns, nss), key=lambda f: f.rmse_bps)
model = {"Best fit": best, "Nelson-Siegel": ns, "Nelson-Siegel-Svensson": nss}[model_name]

# ---------------------------------------------------------------- header
st.title("US Treasuries")
st.caption(f"US Treasury curve on **{asof:%d %b %Y}**")

cols = st.columns(len(data.SERIES))
prev = df.loc[: pd.Timestamp(asof)].iloc[-2] if (dates < asof).any() else curve
for col, (sid, mat) in zip(cols, data.SERIES.items(), strict=True):
    label = f"{round(mat * 12)}M" if mat < 1 else f"{mat:g}Y"
    col.metric(
        label, f"{curve[sid]:.2f}%", f"{(curve[sid] - prev[sid]) * 100:+.0f} bp", delta_color="off"
    )

# ---------------------------------------------------------------- curve
st.header("Yield curve")
left, right = st.columns([2, 1])
with left:
    tau = np.linspace(0.05, 30, 400)
    fig, ax = plt.subplots(figsize=(10, 4.5))
    ax.plot(tau, ns(tau), "--", lw=1.5, alpha=0.8, label=f"Nelson-Siegel ({ns.rmse_bps:.1f} bps)")
    ax.plot(tau, nss(tau), lw=2, label=f"Svensson ({nss.rmse_bps:.1f} bps)")
    ax.scatter(data.MATURITIES, curve.values, s=60, zorder=5, color="#FF6B6B", label="Market")
    ax.set(xlabel="Maturity (years)", ylabel="Yield (%)")
    ax.grid(alpha=0.2)
    ax.legend()
    st.pyplot(fig)
with right:
    resid = pd.DataFrame(
        {
            "Market (%)": curve.values,
            "NS error (bp)": (curve.values - ns(data.MATURITIES)) * 100,
            "NSS error (bp)": (curve.values - nss(data.MATURITIES)) * 100,
        },
        index=list(data.SERIES),
    )
    st.dataframe(resid.style.format("{:.2f}"), width="stretch")
    st.metric("Best fit", best.name, f"RMSE {best.rmse_bps:.2f} bps", delta_color="off")
    slope = (curve["DGS10"] - curve["DGS2"]) * 100
    st.metric(
        "2s10s slope",
        f"{slope:+.0f} bp",
        "inverted" if slope < 0 else "upward sloping",
        delta_color="off",
    )

# ---------------------------------------------------------------- portfolio
st.header("Relative value")
st.caption(
    f"Bonds priced off the {model.name} curve, treating fitted yields as zero rates. "
    "Prices are clean, per 100 face. The quotes are examples: edit them, or add bonds "
    "as `T <coupon> <MM/DD/YY>`."
)
portfolio = st.data_editor(EXAMPLE_PORTFOLIO, num_rows="dynamic", width="stretch")
try:
    portfolio = portfolio.dropna()
    portfolio = portfolio[portfolio["Bond"].map(lambda b: analysis.parse_ticker(b).maturity > asof)]
    rv = analysis.relative_value(portfolio, model, asof)
except ValueError as exc:
    st.error(str(exc))
    st.stop()

if rv.empty:
    st.info("Add at least one bond that hasn't matured on the curve date.")
    st.stop()

st.dataframe(
    rv.style.format(
        {
            "Coupon (%)": "{:.3f}",
            "Years": "{:.2f}",
            "Market Price": "{:.3f}",
            "Model Price": "{:.3f}",
            "Cheap (+) / Rich (-)": "{:+.3f}",
            "Duration": "{:.2f}",
            "Convexity": "{:.1f}",
        }
    ).background_gradient(subset=["Cheap (+) / Rich (-)"], cmap="RdYlGn", vmin=-2, vmax=2),
    width="stretch",
    hide_index=True,
)

# ---------------------------------------------------------------- rate risk
st.header("Interest rate risk")
left, right = st.columns([1, 1])
with left:
    st.subheader(f"{shock:+d} bp parallel shift")
    s = analysis.parallel_shift(rv, model, shock)
    st.metric("Portfolio value (model)", f"{s.base_value:,.2f}")
    a, b, c = st.columns(3)
    a.metric("Duration only", f"{s.duration_estimate:,.2f}", f"{s.pct(s.duration_estimate):+.2f}%")
    b.metric(
        "+ Convexity",
        f"{s.duration_convexity_estimate:,.2f}",
        f"{s.pct(s.duration_convexity_estimate):+.2f}%",
    )
    c.metric("Full repricing", f"{s.repriced:,.2f}", f"{s.pct(s.repriced):+.2f}%")
    st.caption(
        "Duration alone is a straight-line estimate; adding convexity captures the curvature "
        "of the price-yield relationship, which matters more the bigger the shift."
    )
with right:
    st.subheader("Key rate exposure")
    st.caption("Change in value ($ per 100 face) for a +1 bp move at each tenor.")
    st.dataframe(analysis.key_rate_table(rv, model).style.format("{:+.4f}"), width="stretch")

# ---------------------------------------------------------------- volatility
st.header("10-year yield volatility")
history = df["DGS10"].loc[: pd.Timestamp(asof)]
g, ar = vol_models(history)

fig, (ax1, ax2) = plt.subplots(2, 1, figsize=(12, 7), sharex=True)
window = history.index[-504:][0]
ax1.plot(history.loc[window:], lw=1.2)
ax1.set(ylabel="10Y yield (%)", title="Last two years")
ax1.grid(alpha=0.2)
ax2.plot(g.conditional_vol.loc[window:], lw=1.2, color="#FF6B6B", label="GARCH(1,1) daily vol")
ax2.plot(g.forecast_vol, "--", lw=1.5, label="30-day forecast")
ax2.axhline(g.long_run_vol, color="grey", lw=1, ls=":", label="Long-run level")
ax2.set(ylabel="bp per day")
ax2.grid(alpha=0.2)
ax2.legend(loc="upper left")
fig.tight_layout()
st.pyplot(fig)

a, b, c, d = st.columns(4)
a.metric(
    "Daily vol now",
    f"{g.conditional_vol.iloc[-1]:.2f} bp",
    f"{g.conditional_vol.iloc[-1] * np.sqrt(forecasting.TRADING_DAYS):.0f} bp annualised",
    delta_color="off",
)
b.metric("Long-run daily vol", f"{g.long_run_vol:.2f} bp")
c.metric("Persistence (α+β)", f"{g.persistence:.3f}")
d.metric("Shock half-life", f"{g.half_life_days:.0f} days")

with st.expander("Can yesterday's move predict today's?"):
    better = (1 - ar.rmse_model_bps / ar.rmse_random_walk_bps) * 100
    st.write(
        f"An AR(1) model on daily changes has φ = {ar.phi:+.3f}. Out of sample, its one-day "
        f"forecast error is {ar.rmse_model_bps:.3f} bp against {ar.rmse_random_walk_bps:.3f} bp "
        f"for a random walk ({better:+.2f}%). Daily Treasury moves are close to unpredictable "
        "in direction, even though their size (volatility, above) is quite predictable."
    )
