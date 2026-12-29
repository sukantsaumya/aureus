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
<item><title>India bonds slip as oil surges - The Economic Times</title><link>https://news.google.com/1</link>
<pubDate>Wed, 16 Dec 2026 05:00:00 GMT</pubDate><source url="https://et.example">The Economic Times</source></item>
<item><title>Treasury Rates Today: December 16, 2026 - Forbes</title><link>https://news.google.com/2</link>
<pubDate>Wed, 16 Dec 2026 05:00:00 GMT</pubDate><source url="https://f.example">Forbes</source></item>
<item><title>Bond yields spike, says random blog - Howl.Link</title><link>https://news.google.com/4</link>
<pubDate>Wed, 16 Dec 2026 05:00:00 GMT</pubDate><source url="https://h.example">Howl.Link</source></item>
<item><title>Some cricket score</title><link>https://news.google.com/3</link><pubDate>Wed, 16 Dec 2026 05:00:00 GMT</pubDate></item>
</channel></rss>"""

RBI = """﻿<?xml version="1.0" encoding="utf-8"?><rss><channel>
<item><title><![CDATA[Underwriting Auction for sale of Government Securities for &#8377;33,000 crore]]></title>
<link>https://www.rbi.org.in/1</link><pubDate>Thu, 17 Dec 2026 11:45:00</pubDate><description><![CDATA[<p>Details.</p>]]></description></item>
<item><title><![CDATA[Money Market Operations as on December 16, 2026]]></title>
<link>https://www.rbi.org.in/2</link><pubDate>Thu, 17 Dec 2026 09:00:00</pubDate></item>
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


# ---------------------------------------------------------------- repeated runs (every 3 hours)

NOW = dt.datetime(2026, 12, 17, 18, 0, tzinfo=news.IST)
LATER = NOW + dt.timedelta(hours=3)
EMPTY = "<rss><channel/></rss>"


def gnews(*stories):
    """A Google News feed of (title, publisher, day in December 2026)."""
    return (
        "<rss><channel>"
        + "".join(
            f"<item><title>{t} - {p}</title><link>https://news.google.com/{p[:3]}/{n}</link>"
            f"<pubDate>{day} Dec 2026 05:00:00 GMT</pubDate><source>{p}</source></item>"
            for n, (t, p, day) in enumerate(stories)
        )
        + "</channel></rss>"
    )


def feeds(xml):
    return lambda url: xml if "news.google" in url else EMPTY


SLIP = ("India bonds slip as oil surges", "Reuters", 16)
RALLY = ("Indian bonds rally as oil falls", "Mint", 17)


class Gemini:
    """Stands in for the API; counts requests. `answer(id)` gives a story's row; `down` holds models that fail."""

    def __init__(self, answer=None, down=()):
        self.answer = answer or (lambda id: row(id=id, what_happened="Bond prices moved."))
        self.down, self.calls, self.asked = set(down), [], []

    def __call__(self, url, key, body, quick=False):
        if body is None:
            self.calls.append("list")
            names = ("gemini-9.0-flash", "gemini-8.0-flash", "gemini-9.0-flash-lite")
            return {
                "models": [
                    {"name": f"models/{n}", "supportedGenerationMethods": ["generateContent"]}
                    for n in names
                ]
            }
        model = url.split("/models/")[1].split(":")[0]
        self.calls.append(("probe " if quick else "explain ") + model)
        if model in self.down:
            raise RuntimeError("Gemini HTTP 429: quota")
        if quick:
            return {"candidates": [{"content": {"parts": [{"text": "OK"}]}}]}
        ids = [
            i["id"]
            for i in json.loads(body["contents"][0]["parts"][0]["text"].split("ITEMS:\n")[1])
        ]
        self.asked += ids
        text = json.dumps([self.answer(i) for i in ids])
        return {"candidates": [{"content": {"parts": [{"text": text}]}}]}


@pytest.fixture
def run(tmp_path):
    out, hist = tmp_path / "data", tmp_path / "history"
    hist.mkdir()

    def go(xml, gemini=None, now=NOW, quick=True, get=None):
        return news.build(
            out,
            hist,
            get=get or feeds(xml),
            post=gemini,
            key="k" if gemini else "",
            now=now,
            quick=quick,
        )

    go.file = out / "news.json"
    go.history = hist / "ccil.csv"
    go.read = lambda: json.loads(go.file.read_text())
    return go


def test_quick_run_with_nothing_new_calls_nobody_and_leaves_the_file(run):
    run(gnews(SLIP), Gemini(), quick=False)
    before = run.file.read_bytes()
    ai = Gemini()
    run(gnews(SLIP), ai, now=LATER)
    assert ai.calls == []
    assert run.file.read_bytes() == before


def test_quick_run_sends_only_the_new_story_without_picking_models(run):
    run(gnews(SLIP), Gemini(), quick=False)
    ai = Gemini()
    out = run(gnews(SLIP, RALLY), ai, now=LATER)
    assert ai.calls == ["explain gemini-9.0-flash"]
    assert ai.asked == [i["id"] for i in out["items"] if "rally" in i["title"]]
    assert all(i["ai"] for i in run.read()["items"])
    assert run.read()["generated_at"] == LATER.isoformat(timespec="minutes")


def test_full_run_picks_models_but_keeps_the_date_of_the_last_change(run):
    run(gnews(SLIP), Gemini(), quick=False)
    ai = Gemini()
    run(gnews(SLIP), ai, now=LATER, quick=False)
    assert ai.calls == ["list", "probe gemini-9.0-flash-lite"]
    assert run.read()["generated_at"] == NOW.isoformat(timespec="minutes")


def test_same_story_from_another_publisher_is_not_a_change(run):
    run(gnews(SLIP), Gemini(), quick=False)
    before = run.file.read_bytes()
    ai = Gemini()
    run(gnews((SLIP[0], "The Economic Times", 17)), ai, now=LATER)
    assert ai.calls == [] and run.file.read_bytes() == before


def test_same_title_a_week_later_is_a_new_story(run):
    title = "RBI announces G-sec auction"
    run(gnews((title, "Mint", 10)), Gemini(), now=NOW - dt.timedelta(days=6), quick=False)
    ai = Gemini()
    out = run(gnews((title, "Mint", 17)), ai)
    assert len(ai.asked) == 1
    assert [i["published"][:10] for i in out["items"]] == ["2026-12-17"]


def test_off_topic_story_is_dropped_and_not_asked_about_again(run):
    off = Gemini(lambda id: row(id=id, relevant=False))
    assert run(gnews(SLIP), off, quick=False)["items"] == []
    for quick in (True, False):
        ai = Gemini()
        assert run(gnews(SLIP), ai, now=LATER, quick=quick)["items"] == []
        assert ai.asked == []


def test_published_story_later_judged_off_topic_is_removed(run):
    run(gnews(SLIP))  # no key: published without an explanation
    run(gnews(SLIP), Gemini(lambda id: row(id=id, relevant=False)), now=LATER)
    assert run.read()["items"] == []


def test_rejected_text_is_retried_only_by_full_runs_and_not_for_ever(run):
    def bad():
        return Gemini(lambda id: row(id=id, what_happened="You should sell now."))

    assert run(gnews(SLIP), bad(), quick=False)["items"][0]["ai"] is None
    ai = bad()
    run(gnews(SLIP), ai, now=LATER)
    assert ai.calls == []
    asked = 0
    for _ in range(4):
        ai = bad()
        run(gnews(SLIP), ai, now=LATER, quick=False)
        asked += len(ai.asked)
    assert asked == news.MAX_REJECTED - 1


def test_gemini_limit_keeps_what_is_published_and_the_story_is_explained_later(run):
    run(gnews(SLIP), Gemini(), quick=False)
    old = run.read()["items"][0]
    names = {"gemini-9.0-flash", "gemini-8.0-flash", "gemini-9.0-flash-lite"}
    down = Gemini(down=names)
    run(gnews(SLIP, RALLY), down, now=LATER)
    got = {i["title"]: i for i in run.read()["items"]}
    assert got[SLIP[0]] == old and got[RALLY[0]]["ai"] is None  # new headline still appears
    assert run.read()["ask_model"] == "gemini-9.0-flash-lite"
    assert len(down.calls) == 5  # one try, the list, one probe each

    before = run.file.read_bytes()
    run(gnews(SLIP, RALLY), Gemini(down=names), now=LATER)
    assert run.file.read_bytes() == before  # still limited: no commit

    run(gnews(SLIP, RALLY), Gemini(), now=LATER)
    assert all(i["ai"] for i in run.read()["items"])


def test_full_run_under_a_gemini_limit_loses_nothing(run):
    run(gnews(SLIP), Gemini(), quick=False)
    old = run.read()
    run(
        gnews(SLIP),
        Gemini(down={"gemini-9.0-flash", "gemini-8.0-flash", "gemini-9.0-flash-lite"}),
        quick=False,
    )
    new = run.read()
    assert [new[k] for k in ("items", "model", "ask_model")] == [
        old[k] for k in ("items", "model", "ask_model")
    ]


def test_quick_run_falls_back_to_another_model(run):
    run(gnews(SLIP), Gemini(), quick=False)
    run(gnews(SLIP, RALLY), Gemini(down={"gemini-9.0-flash"}), now=LATER)
    assert run.read()["model"] == "gemini-8.0-flash"
    assert all(i["ai"] for i in run.read()["items"])


def test_malformed_answer_does_not_cost_the_other_stories_theirs(run):
    first = news.item_id({"title": SLIP[0]})
    ai = Gemini(
        lambda id: (
            row(id=id, what_happened="Bond prices moved.")
            | ({"affected": None} if id == first else {})
        )
    )
    items = {i["id"]: i for i in run(gnews(SLIP, RALLY), ai, quick=False)["items"]}
    assert items.pop(first)["ai"] is None
    assert all(i["ai"] for i in items.values())


def test_one_failed_source_keeps_its_stories(run):
    run(gnews(SLIP), Gemini(), quick=False)
    before = run.file.read_bytes()

    def google_down(url):
        if "news.google" in url:
            raise OSError("timed out")
        return EMPTY

    out = run(None, Gemini(), now=LATER, get=google_down)
    assert out["errors"] and out["items"][0]["ai"]
    assert run.file.read_bytes() == before
    assert run(None, Gemini(), now=LATER, quick=False, get=google_down)["items"][0]["ai"]


def test_all_sources_down_for_weeks_keeps_the_page(run):
    run(gnews(SLIP), Gemini(), quick=False)

    def down(url):
        raise OSError("no network")

    out = run(None, Gemini(), now=NOW + dt.timedelta(days=20), quick=False, get=down)
    assert len(out["items"]) == 1
    assert out["generated_at"] == NOW.isoformat(timespec="minutes")


def test_old_stories_leave_with_the_next_change_not_on_their_own(run):
    run(gnews(SLIP), Gemini(), quick=False)
    before = run.file.read_bytes()
    week = NOW + dt.timedelta(days=8)
    run(EMPTY, Gemini(), now=week)
    assert run.file.read_bytes() == before
    run(gnews(("Indian bonds steady before RBI policy", "Mint", 25)), Gemini(), now=week)
    assert [i["title"] for i in run.read()["items"]] == ["Indian bonds steady before RBI policy"]


def test_new_closing_yields_count_as_a_change(run):
    def ccil(*rows):
        pd.DataFrame(rows, columns=["date", "issuer", "years", "ytm"]).to_csv(
            run.history, index=False
        )

    a, b = ("2026-12-15", "Centre", 9.5, 7.15), ("2026-12-16", "Centre", 9.5, 7.22)
    ccil(a)
    assert run(gnews(SLIP), Gemini(), quick=False)["items"][0]["check"] is None
    ccil(a, b)
    ai = Gemini()
    run(gnews(SLIP), ai, now=LATER)
    assert ai.calls == [] and run.read()["items"][0]["check"]["verdict"] == "matches"


def test_only_stories_that_fit_on_the_page_are_explained(run):
    many = [(f"Bond yields in India rise {n}", "Mint", 16) for n in range(45)]
    ai = Gemini()
    out = run(gnews(*many), ai, quick=False)
    assert len(ai.asked) == len(set(ai.asked)) == len(out["items"]) == news.MAX_ITEMS
    again = Gemini()
    run(gnews(*many), again, now=LATER)
    assert again.calls == []
