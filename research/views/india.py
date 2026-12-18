"""India: the government bond curve, India vs US rates, gold in rupees, and an SGB calculator."""

from __future__ import annotations

import datetime as dt

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import streamlit as st

from src import data, india, sgb
from src.yield_curve_model import calibrate_ns, calibrate_nss

plt.style.use("dark_background")
SAKURA, LILAC, SKY, MINT = "#FF8FB8", "#D7A6FF", "#8FB8FF", "#9BE7C4"


@st.cache_data(ttl=3600, show_spinner="Loading Indian market data…")
def load():
    store = india.Store()
    errors = india.refresh_all(store)
    return {
        "curves": store.get_curves(),
        "gold": india.gold_per_gram(store),
        "ibja": store.get_series("gold_999"),
        "india_10y": store.get_series("india_10y"),
        "usdinr": store.get_series("usdinr"),
        "errors": errors,
    }


@st.cache_data(ttl=6 * 3600)
def us_10y_monthly() -> pd.Series:
    try:
        us = data.load_treasury_data()["DGS10"]
    except RuntimeError:
        return pd.Series(dtype=float)
    return us.resample("MS").mean()


@st.cache_data
def fit(years: tuple[float, ...], ytm: tuple[float, ...]):
    return calibrate_ns(years, ytm), calibrate_nss(years, ytm)


d = load()
for err in d["errors"]:
    st.toast(f"Couldn't refresh {err}", icon="⚠️")

st.title("India: bonds & gold")
st.caption(
    "Government bond yields from CCIL, gold from IBJA (the RBI's reference for gold bonds), "
    "India's 10-year yield and USD/INR from FRED. For learning, not investment or tax advice."
)

# ======================================================================== curve
curves = d["curves"]
if curves.empty:
    st.error("No Indian bond data yet: CCIL couldn't be reached. Try again later.")
else:
    dates = sorted(curves["date"].unique())
    asof = dates[-1]
    today = curves[curves["date"] == asof]
    centre = today[today["issuer"] == "Centre"].sort_values("years")
    states = today[today["issuer"] != "Centre"].sort_values("years")
    prev = curves[curves["date"] == dates[-2]] if len(dates) > 1 else None

    st.header("Government bond yield curve")
    st.caption(f"CCIL indicative yields on **{asof:%d %b %Y}**")

    def change(bucket: str) -> str | None:
        if prev is None:
            return None
        before = prev.loc[prev["bucket"] == bucket, "ytm"]
        now = today.loc[today["bucket"] == bucket, "ytm"]
        if before.empty or now.empty:
            return None
        return f"{(now.iloc[0] - before.iloc[0]) * 100:+.0f} bp"

    cols = st.columns(len(centre))
    for col, row in zip(cols, centre.itertuples(), strict=True):
        label = row.bucket.replace("Y-", "–").replace("D", " days")
        col.metric(label, f"{row.ytm:.2f}%", change(row.bucket), delta_color="inverse")

    ns, nss = fit(tuple(centre["years"]), tuple(centre["ytm"]))
    left, right = st.columns([2, 1])
    with left:
        tau = np.linspace(0.1, max(centre["years"].max(), 30), 400)
        fig, ax = plt.subplots(figsize=(10, 4.5))
        ax.plot(
            tau, ns(tau), "--", color=LILAC, lw=1.5, label=f"Nelson-Siegel ({ns.rmse_bps:.1f} bp)"
        )
        ax.plot(tau, nss(tau), color=SKY, lw=2, label=f"Svensson ({nss.rmse_bps:.1f} bp)")
        ax.scatter(
            centre["years"],
            centre["ytm"],
            s=60,
            color=SAKURA,
            zorder=5,
            label="Central govt (G-sec / T-bill)",
        )
        if not states.empty:
            ax.scatter(
                states["years"],
                states["ytm"],
                s=60,
                marker="D",
                color=MINT,
                zorder=5,
                label="State govt (SDL)",
            )
        ax.set(xlabel="Years to maturity", ylabel="Yield (%)")
        ax.grid(alpha=0.2)
        ax.legend(loc="lower right")
        st.pyplot(fig)
    with right:
        short = centre.iloc[0]
        ten = centre.iloc[(centre["years"] - 10).abs().argmin()]
        st.metric("Slope: 10Y minus 91-day", f"{(ten.ytm - short.ytm) * 100:+.0f} bp")
        if not states.empty:
            spreads = [
                (r.years, (r.ytm - float(nss(r.years)[0])) * 100) for r in states.itertuples()
            ]
            avg = np.mean([s for _, s in spreads])
            st.metric(
                "State bonds pay over central",
                f"{avg:+.0f} bp",
                help="SDL yield minus the fitted central-government curve at the same maturity.",
            )
        st.dataframe(
            today[["bucket", "security", "ytm"]].rename(
                columns={"bucket": "Tenor", "security": "Security", "ytm": "Yield (%)"}
            ),
            hide_index=True,
            width="stretch",
        )
    st.caption(
        "Bond maturities are placed mid-year (CCIL names give only the year). Svensson has 6 "
        "parameters for 8 points, so its near-perfect fit is partly overfitting; Nelson-Siegel "
        "is the more honest shape. FBIL's official curve uses a cubic spline, so this is an "
        "independent fit, not the benchmark."
    )
    if len(dates) == 1:
        st.caption("CCIL publishes one day at a time; history builds up each day the app runs.")

# ======================================================================== India vs US
st.header("India vs US")
in10, usd = d["india_10y"], d["usdinr"]
us10 = us_10y_monthly()
if in10.empty or usd.empty:
    st.info("FRED data unavailable right now.")
else:
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(13, 4))
    both = pd.concat([in10.rename("India"), us10.rename("US")], axis=1, sort=True).dropna()
    ax1.plot(both.index, both["India"], color=SAKURA, label="India 10Y")
    ax1.plot(both.index, both["US"], color=SKY, label="US 10Y")
    ax1.fill_between(both.index, both["US"], both["India"], color=LILAC, alpha=0.15, label="Spread")
    ax1.set(ylabel="Yield (%)", title="10-year government bond yields (monthly)")
    ax1.grid(alpha=0.2)
    ax1.legend()
    ax2.plot(usd.loc["2008":], color=MINT)
    ax2.set(ylabel="₹ per $", title="USD/INR")
    ax2.grid(alpha=0.2)
    fig.tight_layout()
    st.pyplot(fig)

    a, b, c = st.columns(3)
    if not both.empty:
        spread = both["India"] - both["US"]
        a.metric(
            f"10Y spread ({both.index[-1]:%b %Y})",
            f"{spread.iloc[-1] * 100:.0f} bp",
            f"{(spread.iloc[-1] - spread.mean()) * 100:+.0f} bp vs {both.index[0]:%Y}+ average",
            delta_color="off",
        )
    rupee_5y = india.cagr(usd, 5)
    b.metric("USD/INR", f"₹{usd.iloc[-1]:.2f}", f"{usd.index[-1]:%d %b %Y}", delta_color="off")
    if rupee_5y is not None:
        c.metric(
            "Rupee vs dollar, 5-year",
            f"{-rupee_5y * 100:+.1f}% a year",
            help="Negative means the rupee weakened. A dollar investor's rupee returns "
            "shrink by about this much.",
        )
    st.caption(
        "India's yield is the OECD monthly series via FRED; the US one is the monthly average "
        "of daily 10-year yields. A wide spread partly reflects higher Indian inflation and "
        "expected rupee depreciation, not free extra return."
    )

# ======================================================================== gold
st.header("Gold in rupees")
gold, ibja = d["gold"], d["ibja"]
if gold.empty:
    st.info("Gold prices unavailable right now.")
else:
    left, right = st.columns([2, 1])
    with left:
        fig, ax = plt.subplots(figsize=(10, 4))
        ax.plot(gold.index, gold.values, color="#FFD58A", lw=1.2)
        ax.set(ylabel="₹ per gram (999)", title="Gold price in India")
        ax.grid(alpha=0.2)
        st.pyplot(fig)
    with right:
        st.metric(
            "IBJA 999 gold",
            f"₹{ibja.iloc[-1]:,.0f} / g",
            f"{ibja.index[-1]:%d %b %Y}",
            delta_color="off",
        )
        rows = []
        for y in (1, 3, 5, 10, 15):
            r = india.cagr(gold, y)
            if r is not None:
                rows.append(
                    {"Period": f"{y} year{'s' * (y > 1)}", "Gold, ₹ a year": f"{r * 100:.1f}%"}
                )
        st.dataframe(pd.DataFrame(rows), hide_index=True, width="stretch")
    st.caption(
        "Before IBJA's recent history, the price is Nippon India Gold BeES scaled to IBJA. Each "
        "ETF unit holds slightly less gold every year (its ~0.8% fee), so older prices read "
        "slightly high and long-period returns here are a touch understated, by roughly the fee. "
        "Past returns don't predict future ones."
    )

# ======================================================================== SGB calculator
st.header("Sovereign Gold Bond calculator")
st.caption(
    "No new SGBs have been issued since February 2024, so this is for bonds you hold or might "
    "buy on the exchange. The values below are an example: enter your bond's issue date and "
    "price from your statement or RBI's issue notice."
)

today_d = dt.date.today()
gold_now = float(ibja.iloc[-1]) if not ibja.empty else None

c1, c2, c3 = st.columns(3)
with c1:
    issue_date = st.date_input(
        "Issue date",
        dt.date(2020, 12, 8),
        min_value=dt.date(2015, 11, 1),
        max_value=dt.date(2024, 2, 29),
    )
    issue_price = st.number_input("Issue price (₹/g)", min_value=1000.0, value=5000.0, step=1.0)
    grams = st.number_input("Grams", min_value=1.0, value=10.0, step=1.0)
with c2:
    how = st.radio("How did you get it?", ["Subscribed at issue", "Bought on the exchange"])
    bought_at_issue = how == "Subscribed at issue"
    purchase_date = purchase_price = None
    if not bought_at_issue:
        purchase_date = st.date_input(
            "Purchase date",
            issue_date + dt.timedelta(days=365),
            min_value=issue_date,
            max_value=today_d,
        )
        purchase_price = st.number_input(
            "Purchase price (₹/g)", min_value=1000.0, value=issue_price, step=1.0
        )
    slab = (
        st.selectbox(
            "Your income tax slab",
            [0, 5, 10, 15, 20, 25, 30],
            index=6,
            format_func=lambda s: f"{s}%",
            help="The marginal rate your interest is taxed at (4% cess is added).",
        )
        / 100
    )

holding = sgb.Holding(
    issue_date, issue_price, grams, bought_at_issue, purchase_date, purchase_price
)
try:
    holding.validate()
    exits = [x for x in holding.exit_dates() if x > holding.cost_date]
except ValueError as exc:
    st.error(str(exc))
    st.stop()

with c3:
    when = st.selectbox(
        "Redeem on",
        exits,
        index=len(exits) - 1,
        format_func=lambda x: (
            f"{x:%d %b %Y}"
            + (" (maturity)" if x == holding.maturity else " (early exit)")
            + (" ✓ past" if x <= today_d else "")
        ),
    )
    if when <= today_d:
        known = ibja[ibja.index <= pd.Timestamp(when)]
        default = (
            float(known.iloc[-1])
            if not known.empty and (pd.Timestamp(when) - known.index[-1]).days < 7
            else (
                float(gold[gold.index <= pd.Timestamp(when)].iloc[-1])
                if not gold.empty
                else issue_price
            )
        )
        price = st.number_input(
            "Redemption price (₹/g)",
            min_value=1.0,
            value=float(round(default)),
            help="RBI publishes the actual price; the default is gold on that date.",
        )
    else:
        hist = india.cagr(gold, 10) if not gold.empty else None
        default_growth = round(hist * 200) / 2 if hist is not None else 8.0
        last_year = india.cagr(gold, 1) if not gold.empty else None
        growth_help = (
            f"Defaults to gold's 10-year average in rupees ({hist * 100:.1f}% a year)."
            if hist is not None
            else None
        )
        if growth_help and last_year is not None:
            growth_help += (
                f" Gold can fall too: over the last year it moved {last_year * 100:+.1f}%."
            )
        growth = (
            st.slider(
                "Assumed gold growth (% a year)",
                -10.0,
                20.0,
                float(default_growth),
                0.5,
                help=growth_help,
            )
            / 100
        )
        base = gold_now or issue_price
        price = sgb.project_price(base, today_d, when, growth)
        st.metric(
            "Projected redemption price",
            f"₹{price:,.0f} / g",
            f"from ₹{base:,.0f} today",
            delta_color="off",
        )

r = sgb.evaluate(holding, when, price, slab)

m1, m2, m3, m4 = st.columns(4)
m1.metric("Invested", f"₹{r.invested:,.0f}")
m2.metric("You receive (after tax)", f"₹{r.net_received:,.0f}", f"₹{r.net_profit:+,.0f}")
m3.metric(
    "Return a year, after tax",
    f"{r.xirr * 100:.2f}%",
    help="XIRR: accounts for when each interest payment arrives.",
)
m4.metric("Total tax", f"₹{r.total_tax:,.0f}")

breakdown = pd.DataFrame(
    [
        ("Interest at 2.5% (on issue price)", r.interest_gross),
        ("  tax on interest (slab + cess)", -r.interest_tax),
        ("Redemption value", r.redemption_value),
        ("  capital gain", r.capital_gain),
        ("  tax on gain", -r.gain_tax),
    ],
    columns=["", "₹"],
)
left, right = st.columns([1, 1])
with left:
    st.dataframe(breakdown.style.format({"₹": "{:,.0f}"}), hide_index=True, width="stretch")
with right:
    (st.warning if r.contested else st.info)(r.gain_tax_rule)
    if r.contested:
        st.caption(
            "Budget 2026 limited the exemption to original subscribers holding to maturity. "
            "Whether early redemption with RBI is now taxed is disputed between commentators; "
            "check with a tax adviser."
        )
st.caption(
    "Rules as of Budget 2026 (in force from 1 Apr 2026). Surcharge and the ₹12 lakh "
    "new-regime rebate are ignored; the rebate doesn't cover capital gains taxed at special rates."
)
