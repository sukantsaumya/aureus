"""Broken downloads: the last good figures must stay, and nothing wrong may reach history/."""

import datetime as dt
import io
import json
import re
import zipfile
from pathlib import Path

import pandas as pd
import pytest

from pipeline import bonds, build, news
from src import checks, india, nse

FIXTURES = Path(__file__).parent / "fixtures"
CCIL = (FIXTURES / "ccil.html").read_text()
IBJA = (FIXTURES / "ibja.html").read_text()
BHAV = (FIXTURES / "nse_bhav_20261217.zip").read_bytes()
TODAY = dt.date(2026, 12, 18)
FIRST_YTM = str(india.parse_ccil(CCIL)["ytm"].iloc[0])


@pytest.fixture(autouse=True)
def quick_curve(monkeypatch):
    """Fitting the curve takes seconds and isn't what is tested here."""
    monkeypatch.setattr(build, "curve_section", lambda hist: {"date": hist["date"].max()})


def ibja_page(prices: dict[str, float]) -> str:
    data = json.dumps({"labels": list(prices), "purity999": list(prices.values())})
    return '<input id="HdnGold" value="' + data.replace('"', "&quot;") + '">'


def run(tmp_path, ccil=CCIL, ibja=IBJA, today=TODAY) -> dict:
    def get(url):
        if url == india.CCIL_URL:
            return ccil
        if url == india.IBJA_URL:
            return ibja
        raise OSError("not in this test")

    def no_us(start):
        raise OSError("not in this test")

    return build.build(tmp_path / "data", tmp_path / "history", get, no_us, today)


def files(tmp_path) -> dict[str, str]:
    return {p.name: p.read_text() for p in (tmp_path / "history").iterdir()}


def test_real_pages_pass_the_checks(tmp_path):
    out = run(tmp_path)
    assert out["curve"]["date"] == "2026-12-16"
    assert not any(s.startswith(("ccil", "ibja")) for s in out["stale"])
    assert set(files(tmp_path)) == {"ccil.csv", "ibja.csv"}


@pytest.mark.parametrize(
    "page",
    [
        CCIL.replace("2026-12-16", "2099-01-01"),
        re.sub(rf"(<td[^>]*>\s*){re.escape(FIRST_YTM)}", r"\g<1>690.0", CCIL),
        re.sub(rf"(<td[^>]*>\s*){re.escape(FIRST_YTM)}", r"\g<1>-1", CCIL),
        re.sub(rf"(<td[^>]*>\s*){re.escape(FIRST_YTM)}", r"\g<1>nan", CCIL),
        # plausible alone, but not a day after the real closes
        re.sub(rf"(<td[^>]*>\s*){re.escape(FIRST_YTM)}", r"\g<1>12.0", CCIL).replace(
            "2026-12-16", "2026-12-17"
        ),
    ],
)
def test_bad_ccil_page_keeps_the_last_good_curve(tmp_path, page):
    assert page != CCIL
    good = run(tmp_path)
    before = files(tmp_path)
    out = run(tmp_path, ccil=page)
    assert out["curve"] == good["curve"]
    assert any(s.startswith("ccil:") for s in out["stale"])
    assert files(tmp_path) == before


@pytest.mark.parametrize(
    "prices",
    [
        {"01/01/2099": 124896},
        {"17/12/2026": 1},
        {"17/12/2026": 60000},
    ],
)
def test_bad_ibja_page_is_not_saved(tmp_path, prices):
    run(tmp_path)
    before = files(tmp_path)
    out = run(tmp_path, ibja=ibja_page(prices))
    assert any(s.startswith("ibja:") for s in out["stale"])
    assert files(tmp_path) == before


def test_stored_history_passes_its_own_checks():
    """The limits must never refuse the real figures collected so far."""
    root = Path(__file__).parent.parent / "history"
    curve = pd.read_csv(root / "ccil.csv", dtype=str)
    for day in sorted(curve["date"].unique()):
        new = curve[curve["date"] == day].astype({"ytm": float, "years": float})
        checks.ccil(new, curve[curve["date"] < day], dt.date.fromisoformat(day))
    gold = pd.read_csv(root / "ibja.csv", dtype=str)
    checks.ibja(gold, gold.iloc[:0], dt.date.fromisoformat(gold["date"].max()))
    listed = pd.read_csv(root / "nse_bonds.csv", usecols=["isin"])["isin"].unique()
    assert all(nse._ISIN.fullmatch(i) for i in listed)


# ---------------------------------------------------------------- NSE files


def rezip(change) -> bytes:
    with zipfile.ZipFile(io.BytesIO(BHAV)) as z:
        name = z.namelist()[0]
        text = change(z.read(name).decode())
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(name, text)
    return out.getvalue()


def test_file_with_another_days_prices_is_not_saved(tmp_path):
    wrong = rezip(lambda t: t.replace("2026-12-17", "2099-01-01"))
    hist = bonds.update_history(
        tmp_path / "h.csv", dt.date(2026, 12, 17), 1, lambda url: wrong, pause=0
    )
    assert hist.empty and not (tmp_path / "h.csv").exists()


def test_odd_isin_is_skipped():
    good = nse.parse_bhavcopy(BHAV)
    isin = good["isin"].iloc[0]
    rows = nse.parse_bhavcopy(rezip(lambda t: t.replace(isin, "IN/../../../x")))
    assert set(good["isin"]) - set(rows["isin"]) == {isin}
    assert all(nse._ISIN.fullmatch(i) for i in rows["isin"])


def test_huge_files_are_refused():
    with pytest.raises(ValueError, match="over"):
        nse.parse_bhavcopy(rezip(lambda t: "A" * (checks.MAX_BYTES + 10)))
    with pytest.raises(ValueError, match="over"):
        checks.read(io.BytesIO(b"x" * 11), limit=10)
    assert checks.read(io.BytesIO(b"x" * 10), limit=10) == b"x" * 10


# ---------------------------------------------------------------- news


@pytest.mark.parametrize(
    ("feed", "url", "ok"),
    [
        ("gnews", "https://news.google.com/rss/articles/x", True),
        ("rbi", "https://www.rbi.org.in/scripts/x.aspx", True),
        ("rbi", "https://rbi.org.in/x", True),
        ("brecorder", "https://www.brecorder.com/news/1", True),
        ("gnews", "http://news.google.com/x", False),
        ("gnews", "javascript:alert(1)", False),
        ("gnews", "data:text/html,x", False),
        ("gnews", "https://other.example/x", False),
        ("gnews", "https://news.google.com.other.example/x", False),
        ("gnews", "https://news.google.com@other.example/x", False),
        ("rbi", "https://notrbi.org.in/x", False),
    ],
)
def test_links_go_where_the_feed_should(feed, url, ok):
    assert news.usable({"feed": feed, "url": url, "title": "India bond yields rise"}) is ok


def test_very_long_headline_is_dropped():
    item = {"feed": "gnews", "url": "https://news.google.com/x", "title": "a" * 301}
    assert not news.usable(item)


@pytest.mark.parametrize(
    "text",
    [
        "Read more at https://other.example/x",
        "Go to www.other.example today.",
        "Visit bonds-offer.com for details.",
        "Write to help@other.example.",
        "x" * 1001,
    ],
)
def test_explanations_with_contact_details_or_no_end_are_rejected(text):
    row = {"what_happened": text, "why_it_matters": "", "misreading": "", "affected": []}
    assert news.vet(row, {"title": "t", "summary": ""}, "")[0] is None


def test_what_gemini_says_about_an_error_is_not_published(monkeypatch):
    def refuse(req, timeout):
        body = io.BytesIO(b"details about the account")
        raise news.urllib.error.HTTPError(req.full_url, 403, "no", None, body)

    monkeypatch.setattr(news.urllib.request, "urlopen", refuse)
    with pytest.raises(RuntimeError) as e:
        news._http_json("https://x.example", "k", {}, quick=True)
    assert str(e.value) == "Gemini HTTP 403"
