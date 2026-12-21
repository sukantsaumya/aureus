import datetime as dt
import json

import pandas as pd
import pytest

from pipeline import news


@pytest.mark.parametrize(
    "title, want",
    [
        ("Indian benchmark bond yield drops to 3-week low on easing oil, Treasury yields", "down"),
        ("India bonds slip as Brent surges 5.5% in two sessions, fans inflation worries", "up"),
        ("Indian bonds rally alongside Treasuries as oil slips", "down"),
        ("Indian bonds tiptoe as oil, US yields turn higher", "flat"),
        ("India bonds tread water as market awaits CPI data", "flat"),
        ("10-year G-sec yield rises to 7.25%", "up"),
        ("India 10Y yield eases from 2-month high", "down"),
        ("Indian state bonds look attractive as yields top 8%, official says", None),
        ("RBI keeps repo rate unchanged", None),
        ("ETMarkets Smart Talk| Indian bonds offer higher yields than US, UK markets", None),
        ("INDIA BONDS-Indian bonds likely to extend gains as oil, US yields decline", "down"),
    ],
)
def test_headline_claim(title, want):
    claim = news.headline_claim(title)
    assert (claim["yields"] if claim else None) == want


def test_forecast_headlines_are_not_checked():
    claim = news.headline_claim(
        "INDIA BONDS-Indian bonds likely to extend gains as oil, US yields decline"
    )
    assert claim["forecast"]
    ten = pd.Series({"2026-12-15": 7.25, "2026-12-16": 7.20})
    assert news.check_claim(claim, "2026-12-16T10:30+05:30", ten) is None


def test_stale_repo_rate_flag():
    assert "5.25%" in news.stale_rate(
        "RBI keeps repo rate unchanged at 5.25% in first policy of FY27"
    )
    assert news.stale_rate("RBI Repo Rate Hiked to 6% After Three Years") is None
    assert news.stale_rate("Repo rate raised from 5.75% to 6%") is None
    assert news.stale_rate("Bond yields rise 2%") is None


def test_check_claim_against_closing_data():
    ten = pd.Series({"2026-12-15": 7.25, "2026-12-16": 7.20, "2026-12-17": 7.205})
    down = {"subject": "yields", "yields": "down"}
    up = {"subject": "yields", "yields": "up"}
    assert news.check_claim(down, "2026-12-16T10:30+05:30", ten)["verdict"] == "matches"
    assert news.check_claim(up, "2026-12-16T10:30+05:30", ten)["verdict"] == "differs"
    assert news.check_claim(up, "2026-12-17T10:30+05:30", ten)["verdict"] == "small"
    # No data for the day, or nothing to compare with: no check rather than a guess.
    assert news.check_claim(up, "2026-12-18T10:30+05:30", ten) is None
    assert news.check_claim(up, "2026-12-15T10:30+05:30", ten) is None
    assert news.check_claim(None, "2026-12-16T10:30+05:30", ten) is None


ITEM = {
    "title": "India bonds slip as Brent surges 5.5%",
    "summary": "The 10-year yield rose to 7.24%.",
}
CONTEXT = "RBI repo rate: 6.00%. 6.94% GS 2036: 7.20%"


def row(**kw):
    base = {
        "id": "x",
        "relevant": True,
        "category": "market_moves",
        "what_happened": "Bond prices fell and the 10-year yield rose to 7.24% as oil jumped 5.5%.",
        "why_it_matters": "If you hold a long bond, its price dipped a little.",
        "bond_effect": "prices_down",
        "affected": ["long_bonds", "nonsense"],
        "misreading": "",
    }
    return base | kw


def test_vet_keeps_sourced_text_and_drops_bad_enums():
    vetted, why = news.vet(row(), ITEM, CONTEXT)
    assert why is None
    assert vetted["affected"] == ["long_bonds"]


@pytest.mark.parametrize(
    "bad",
    [
        {"what_happened": "Yields rose 12 bp to 7.31%."},  # numbers not in any source
        {"why_it_matters": "You should sell long bonds now."},  # advice
        {"why_it_matters": "Yields will rise further next week."},  # prediction
        {"what_happened": ""},
    ],
)
def test_vet_rejects(bad):
    vetted, why = news.vet(row(**bad), ITEM, CONTEXT)
    assert vetted is None and why


RSS = """<?xml version="1.0"?><rss><channel>
<item><title>India bonds slip as oil surges - The Economic Times</title><link>https://n.example/1</link>
<pubDate>Wed, 16 Dec 2026 05:00:00 GMT</pubDate><source url="https://et.example">The Economic Times</source></item>
<item><title>Treasury Rates Today: December 16, 2026 - Forbes</title><link>https://n.example/2</link>
<pubDate>Wed, 16 Dec 2026 05:00:00 GMT</pubDate><source url="https://f.example">Forbes</source></item>
<item><title>Bond yields spike, says random blog - Howl.Link</title><link>https://n.example/4</link>
<pubDate>Wed, 16 Dec 2026 05:00:00 GMT</pubDate><source url="https://h.example">Howl.Link</source></item>
<item><title>Some cricket score</title><link>https://n.example/3</link><pubDate>Wed, 16 Dec 2026 05:00:00 GMT</pubDate></item>
</channel></rss>"""

RBI = """﻿<?xml version="1.0" encoding="utf-8"?><rss><channel>
<item><title><![CDATA[Underwriting Auction for sale of Government Securities for &#8377;33,000 crore]]></title>
<link>https://rbi.example/1</link><pubDate>Thu, 17 Dec 2026 11:45:00</pubDate><description><![CDATA[<p>Details.</p>]]></description></item>
<item><title><![CDATA[Money Market Operations as on December 16, 2026]]></title>
<link>https://rbi.example/2</link><pubDate>Thu, 17 Dec 2026 09:00:00</pubDate></item>
</channel></rss>"""


def fake_get(url):
    return RBI if "rbi.org.in" in url else RSS if "news.google" in url else "<rss><channel/></rss>"


def test_collect_filters_and_dedupes():
    now = dt.datetime(2026, 12, 17, 18, 0, tzinfo=news.IST)
    items, errors = news.collect(fake_get, now)
    titles = [i["title"] for i in items]
    assert errors == []
    assert titles.count("India bonds slip as oil surges") == 1  # 4 Google queries, one item
    assert any("Underwriting Auction" in t for t in titles)
    assert not any(
        x in t for t in titles for x in ("Forbes", "cricket", "Money Market", "random blog")
    )
    rbi = next(i for i in items if i["kind"] == "official")
    assert rbi["published"].startswith("2026-12-17T11:45")  # zone-less RBI time read as IST
    assert next(i for i in items if i["kind"] == "news")["publisher"] == "The Economic Times"


def test_build_without_key_and_with_fake_gemini(tmp_path):
    out_dir, hist = tmp_path / "data", tmp_path / "history"
    hist.mkdir()
    pd.DataFrame(
        {
            "date": ["2026-12-15", "2026-12-16"],
            "issuer": ["Centre"] * 2,
            "years": [9.5, 9.5],
            "ytm": [7.15, 7.22],
        }
    ).to_csv(hist / "ccil.csv", index=False)
    now = dt.datetime(2026, 12, 17, 18, 0, tzinfo=news.IST)

    plain = news.build(out_dir, hist, get=fake_get, key="", now=now)
    assert plain["items"] and all(i["ai"] is None for i in plain["items"])
    slip = next(i for i in plain["items"] if i["title"].startswith("India bonds slip"))
    assert slip["claim"]["yields"] == "up"
    assert slip["check"]["verdict"] == "matches" and slip["check"]["change_bp"] == 7.0

    calls = []

    def fake_post(url, key, body, quick=False):
        calls.append(url)
        if body is None:
            return {
                "models": [
                    {"name": f"models/{n}", "supportedGenerationMethods": ["generateContent"]}
                    for n in (
                        "gemini-9.0-flash",
                        "gemini-9.5-flash-preview",
                        "gemini-8.0-flash",
                        "gemini-9.5-flash-lite",
                        "gemini-flash-latest",
                    )
                ]
            }
        if quick:  # availability probe: the newest full Flash is "overloaded"
            if "gemini-9.0-flash" in url:
                raise RuntimeError("HTTP 503")
            return {"candidates": [{"content": {"parts": [{"text": "OK"}]}}]}
        items = json.loads(body["contents"][0]["parts"][0]["text"].split("ITEMS:\n")[1])
        rows = [row(id=i["id"], what_happened="Bond prices fell.") for i in items]
        rows[-1]["what_happened"] = "Yields jumped 99 bp."  # gets rejected
        return {"candidates": [{"content": {"parts": [{"text": json.dumps(rows)}]}}]}

    (out_dir / "news.json").unlink()
    ai = news.build(out_dir, hist, get=fake_get, post=fake_post, key="k", now=now)
    # Ranked full Flash (newest first) before Lite; skips preview/latest; falls past the overloaded one.
    assert news.candidate_models("k", lambda u, k: fake_post(u, k, None))[:3] == [
        "gemini-9.0-flash",
        "gemini-8.0-flash",
        "gemini-9.5-flash-lite",
    ]
    assert ai["model"] == "gemini-8.0-flash"
    assert ai["ask_model"] == "gemini-9.5-flash-lite"  # the question helper gets the fast one
    explained = [i for i in ai["items"] if i["ai"]]
    assert explained and len(explained) == len(ai["items"]) - 1

    # Next run reuses cached explanations instead of asking again.
    calls.clear()
    news.build(out_dir, hist, get=fake_get, post=fake_post, key="k", now=now)
    # Only the one rejected item is sent again (plus model probes).
    assert sum("generateContent" in c and "gemini-8.0" in c for c in calls) == 2
