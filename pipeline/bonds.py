"""
Build the bond directory: every bond that has traded on NSE, with its price history.

    python -m pipeline.bonds [--out site/public/data] [--history history] [--backfill 65]

Fetches each trading day's public NSE bhavcopy that history/nse_bonds.csv doesn't have yet (on a
first run, the last `--backfill` weekdays), keeps the bond rows, and writes bonds.json: one entry
per bond still to mature, with what its name tells us, its latest price, yield where it can be
worked out, and its closing prices. Runs after pipeline.build, whose india.json gives the gold
price that Sovereign Gold Bonds are compared with.

Exact maturity dates: names give only a year for most bonds. If data/reference/maturities.csv
exists (columns isin, maturity as YYYY-MM-DD, e.g. from RBI's list of outstanding government
securities), its dates are used instead, and yields become exact.

NSE's closing prices include the interest built up since the last payment, so a yield needs the
payment dates. They come from the exact maturity date, or from the day the price dropped by one
payment. Without either the yield is a middle estimate, `ytm_pm` says how far off it could be, and
it is left out when that is more than MAX_PM. More bonds get their dates as the history grows.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import logging
import math
import time
import urllib.error
import urllib.request
from pathlib import Path

import pandas as pd

from pipeline.build import merge_history
from src import checks, nse

log = logging.getLogger("pipeline.bonds")

UA = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/140 Safari/537.36"
)
REFERENCE = Path("data/reference/maturities.csv")
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
HISTORY_POINTS = 260  # about a year of trading days per bond
MAX_PM = 1.5  # % points: a yield that could be further off than this says too little to show
CATCH_UP_DAYS = 20  # most days fetched in one run once history exists


def fetch(url: str, timeout: int = 40) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return checks.read(resp)


def days_to_fetch(have: set[str], today: dt.date, backfill: int) -> list[dt.date]:
    """Weekdays not yet in history: since the last stored day, or the last `backfill` weekdays."""
    if have:
        start = dt.date.fromisoformat(max(have)) + dt.timedelta(days=1)
        start = max(start, today - dt.timedelta(days=CATCH_UP_DAYS * 7 // 5))
    else:
        start, n = today, 0
        while n < backfill:
            start -= dt.timedelta(days=1)
            n += start.weekday() < 5
    out, d = [], start
    while d <= today:
        if d.weekday() < 5 and d.isoformat() not in have:
            out.append(d)
        d += dt.timedelta(days=1)
    return out


def update_history(
    path: Path, today: dt.date, backfill: int, get=fetch, pause: float = 1.0
) -> pd.DataFrame:
    old = (
        pd.read_csv(path, dtype={"date": str})
        if path.exists()
        else pd.DataFrame(columns=nse.COLUMNS)
    )
    new = []
    for day in days_to_fetch(set(old["date"].astype(str)), today, backfill):
        try:
            rows = nse.parse_bhavcopy(get(nse.bhav_url(day)))
            if (rows["date"] != day.isoformat()).any():  # a wrong date would stay in the history
                raise ValueError(f"the file has prices for {rows['date'].iloc[0]}")
            new.append(rows)
            log.info("bhavcopy %s: %d bonds", day, len(new[-1]))
        except urllib.error.HTTPError as e:  # holidays and days not yet published
            log.info("bhavcopy %s: %s", day, e.code)
        except Exception as e:  # noqa: BLE001 - one bad day mustn't stop the rest
            log.warning("bhavcopy %s failed: %s", day, e)
        time.sleep(pause)
    merged = (
        merge_history(path, pd.concat(new, ignore_index=True), ["date", "isin"]) if new else old
    )
    for col in ("close", "prev_close", "value"):
        merged[col] = pd.to_numeric(merged[col], errors="coerce")
    for col in ("volume", "trades"):
        merged[col] = pd.to_numeric(merged[col], errors="coerce").fillna(0).astype(int)
    return merged


def issuers(path: Path, get=fetch) -> dict[str, str]:
    """Issuer code -> name, from NSE's list of listed companies (cached for days it's down)."""
    try:
        names = nse.parse_equity_list(get(nse.EQUITY_LIST_URL).decode("utf-8", errors="replace"))
        pd.DataFrame(sorted(names.items()), columns=["code", "name"]).to_csv(path, index=False)
    except Exception as e:  # noqa: BLE001
        log.warning("equity list failed (%s); using the cached one", e)
        names = dict(pd.read_csv(path).values) if path.exists() else {}
    return {**names, **nse.KNOWN_ISSUERS}


def reference_maturities(path: Path = REFERENCE) -> dict[str, dt.date]:
    if not path.exists():
        return {}
    ref = pd.read_csv(path, dtype=str)
    return {r.isin.strip(): dt.date.fromisoformat(r.maturity.strip()) for r in ref.itertuples()}


def _num(x: float | None, nd: int = 2) -> float | None:
    return (
        None
        if x is None or (isinstance(x, float) and (math.isnan(x) or math.isinf(x)))
        else round(x, nd)
    )


def title(
    kind: str,
    coupon: float | None,
    issuer: str | None,
    state: str | None,
    maturity: dt.date | None,
    name: str,
) -> str:
    """A readable name: "7.59% Andhra Pradesh 2033", "182-day T-bill, 3 Jun 2027"."""
    year = maturity.year if maturity else ""
    c = f"{coupon:g}% " if coupon else ""
    if kind == "gsec":
        return f"{c}Government of India {year}".strip()
    if kind == "sdl":
        return f"{c}{state or 'State'} {year}".strip()
    if kind == "tbill":
        days = name.split("TBILL")[-1].split("D-")[0].strip()
        return f"{days}-day T-bill, {maturity:%-d %b %Y}" if maturity else name
    if kind == "sgb":
        series = name.upper().split("SR-")[-1] if "SR-" in name.upper() else ""
        return f"Gold bond {year}" + (f" series {series}" if series else "")
    who = (issuer or "").split(" (")[0].replace(" Limited", "").replace(" Ltd", "")
    what = "tax-free bond" if kind == "taxfree" else "bond"
    zero = "Zero-coupon " if coupon == 0 else ""
    return f"{zero}{c if coupon else ''}{who} {what} {year}".strip()


def bond_entry(
    rows: pd.DataFrame,
    asof: dt.date,
    names: dict[str, str],
    ref: dict[str, dt.date],
    gold_per_gram: float | None,
) -> dict | None:
    rows = rows.sort_values("date")
    last = rows.iloc[-1]
    k = nse.kind(last["series"], last["name"])
    maturity, exact = nse.maturity(last["series"], last["name"], last["symbol"])
    if last["isin"] in ref:
        maturity, exact = ref[last["isin"]], True
    if maturity is None or (maturity < asof if exact else maturity.year < asof.year):
        return None  # matured, or nothing to go on
    stale_days = (asof - dt.date.fromisoformat(str(last["date"]))).days
    if not exact and maturity.year == asof.year and stale_days > 21:
        return None  # due this year and no longer trading: most likely repaid already
    if stale_days > 92:
        return None  # not traded for three months: no usable price
    coupon = nse.coupon(last["name"], last["symbol"])
    price = float(last["close"])
    years = max((maturity - asof).days / 365.25, 0.0)
    face = nse.face_value(price, k, last["isin"])
    issuer = {
        "gsec": "Government of India",
        "tbill": "Government of India",
        "sgb": "Reserve Bank of India, for the Government of India",
    }.get(k)
    state = nse.state(last["name"]) if k == "sdl" else None
    if k == "sdl":
        issuer = f"Government of {state}" if state else "A state government"
    code = None
    if issuer is None:
        issuer = nse.KNOWN_ISSUERS.get(last["isin"][:7]) or names.get(last["isin"][:7])
        code = None if issuer else nse.issuer_code(last["name"], last["symbol"])

    y = dur = pm = None
    if k == "tbill":
        # Counted from the day of that price: with today's date, an old price overstates the yield.
        traded = dt.date.fromisoformat(str(last["date"]))
        if exact and (maturity - asof).days >= 30:  # nearer, a tick swings it wildly
            y, pm = nse.tbill_yield(price, maturity, traded), 0.0
    elif k != "sgb" and coupon is not None and face and years >= (0.5 if exact else 2):
        freq = 2 if k in ("gsec", "sdl") else 1  # government bonds pay half-yearly, most yearly
        paid = None
        if coupon > 0:
            days = [dt.date.fromisoformat(str(d)) for d in rows["date"]]
            per_100 = [float(c) / face * 100 for c in rows["close"]]
            paid = nse.payment_day(days, per_100, coupon / freq)
        settle = dt.date.fromisoformat(str(last["date"]))
        # company bonds may pay monthly, yearly or at the end, so their maturity date isn't enough
        dated = exact and k != "corporate"
        found = nse.yield_range(price / face * 100, coupon, settle, maturity, dated, paid, freq)
        y, pm = found or (None, None)
    if y is not None and not 1 <= y <= 25:
        y = None  # a stale or odd-lot price, not a real yield
    if y is not None and k != "tbill" and coupon is not None:
        dur = nse.mod_duration(coupon, years, y, freq=2 if k in ("gsec", "sdl") else 1)
    elif k == "tbill":
        dur = round(years, 2)
    if y is None:
        pm = None
    elif pm > MAX_PM:
        y = None

    hist = rows.tail(HISTORY_POINTS)
    window = rows[pd.to_datetime(rows["date"]).dt.date >= asof - dt.timedelta(days=92)]
    month_ago = rows[pd.to_datetime(rows["date"]).dt.date <= asof - dt.timedelta(days=30)]
    entry = {
        "isin": last["isin"],
        "symbol": last["symbol"],
        "kind": k,
        "title": title(k, coupon, issuer or code, state, maturity, last["name"]),
        "nse_name": last["name"],
        "issuer": issuer,
        "issuer_code": code,
        "state": state,
        "coupon": coupon,
        "maturity": maturity.isoformat(),
        "maturity_exact": exact,
        "years": _num(years, 2),
        "face": face,
        "price": _num(price),
        "last_traded": last["date"],
        "ytm": _num(y, 2),
        "ytm_pm": _num(pm, 2),
        "duration": _num(dur, 2),
        "change_1m_pct": _num((price / float(month_ago.iloc[-1]["close"]) - 1) * 100)
        if len(month_ago)
        else None,
        "days_traded_3m": int(len(window)),
        "value_3m": _num(float(window["value"].sum()), 0),
        "history": [[d, _num(float(c))] for d, c in zip(hist["date"], hist["close"], strict=True)],
    }
    if k == "sgb" and gold_per_gram:
        entry["gold_per_gram"] = gold_per_gram
        entry["premium_pct"] = _num((price / gold_per_gram - 1) * 100)
    return entry


def build(
    out_dir: Path,
    history_dir: Path,
    backfill: int = 65,
    today: dt.date | None = None,
    get=fetch,
    pause: float = 1.0,
) -> dict:
    today = today or dt.datetime.now(IST).date()
    hist = update_history(history_dir / "nse_bonds.csv", today, backfill, get, pause)
    if hist.empty:
        raise SystemExit("no NSE bond data")
    hist["date"] = hist["date"].astype(str)
    asof = dt.date.fromisoformat(hist["date"].max())
    names = issuers(history_dir / "nse_issuers.csv", get)
    ref = reference_maturities()
    gold = None
    india = out_dir / "india.json"
    if india.exists():
        gold = json.loads(india.read_text())["gold"]["latest"].get("per_gram")

    bonds = [
        e for _, rows in hist.groupby("isin") if (e := bond_entry(rows, asof, names, ref, gold))
    ]
    order = ["tbill", "gsec", "sdl", "sgb", "taxfree", "corporate"]
    bonds.sort(key=lambda b: (order.index(b["kind"]), b["maturity"], b["title"]))
    counts = {k: sum(b["kind"] == k for b in bonds) for k in order}
    out = {
        "generated_at": dt.datetime.now(dt.UTC).isoformat(timespec="seconds"),
        "asof": asof.isoformat(),
        "days_of_history": int(hist["date"].nunique()),
        "source": {"name": "NSE daily bhavcopy", "url": "https://www.nseindia.com/all-reports"},
        "counts": counts,
        "bonds": bonds,
    }
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "bonds.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    log.info("wrote bonds.json: %d bonds %s", len(bonds), counts)
    return out


def main() -> None:
    p = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    p.add_argument("--out", type=Path, default=Path("site/public/data"))
    p.add_argument("--history", type=Path, default=Path("history"))
    p.add_argument("--backfill", type=int, default=65)
    a = p.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    build(a.out, a.history, a.backfill)


if __name__ == "__main__":
    main()
