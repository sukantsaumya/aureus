"""
Bond news, explained: collect the day's Indian bond headlines, check them against
our own data, and add a plain-language explanation.

    python -m pipeline.news [--out site/public/data] [--history history] [--quick]

--quick is for the runs every 3 hours: it asks Gemini only about stories it hasn't answered for yet, keeps
the models the last full run picked, and leaves news.json alone unless readers would see a difference.
The full run (once a day, with the market data) also picks the models again.

What is computed vs written:
- Code decides what a headline claims (yields up / down / flat) and checks it
  against CCIL closing yields. No AI involved, so this part can't hallucinate.
- Gemini (free tier, optional) writes the explanation. Every number it writes
  must appear in the headline, the feed's summary or our data, and it may not
  give advice; otherwise its text is thrown away and a template is used.
- Without GEMINI_API_KEY, or if Gemini fails, the page still builds from templates.

Only headlines, short feed summaries and links are used: articles are never copied.
"""

from __future__ import annotations

import argparse
import datetime as dt
import email.utils
import hashlib
import html
import json
import logging
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

import pandas as pd

from src import india

log = logging.getLogger("news")
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))

# Policy facts the explanations may rely on. Update when the RBI changes them.
POLICY = {
    "repo_rate": 6.00,
    "repo_rate_since": "2026-12-04",
    "source": "RBI Monetary Policy Statement, 4 December 2026",
}


def google_news(query: str) -> str:
    q = urllib.parse.quote(f"{query} when:4d")
    return f"https://news.google.com/rss/search?q={q}&hl=en-IN&gl=IN&ceid=IN:en"


FEEDS = [
    ("rbi", "RBI press releases", "https://rbi.org.in/pressreleases_rss.xml"),
    (
        "brecorder",
        "Business Recorder (Reuters)",
        "https://www.brecorder.com/feeds/markets/mutual-funds",
    ),
    ("gnews", "Google News", google_news('"India" bond yields')),
    ("gnews", "Google News", google_news("RBI repo rate")),
    ("gnews", "Google News", google_news('"sovereign gold bond"')),
    ("gnews", "Google News", google_news("G-sec OR T-bill auction India")),
]

# Where each feed's links lead. Google's go through news.google.com, whichever paper wrote the story.
LINK_HOSTS = {"rbi": "rbi.org.in", "brecorder": "brecorder.com", "gnews": "news.google.com"}
MAX_TITLE = 300  # characters; a longer headline is a broken or hostile feed

MAX_ITEMS = 30  # newest stories taken from the feeds
MAX_PAGE = MAX_ITEMS + 10  # stories kept in news.json, including ones the feeds no longer list
KEEP_DAYS = 7
MAX_REJECTED = 3  # times Gemini's text for one story may fail the checks before we stop asking
# RBI reuses the same title for each week's auction: this much later, it is a new story.
SAME_STORY = dt.timedelta(days=2)

BOND_WORDS = re.compile(
    r"\bbonds?\b|\byields?\b|g-?secs?\b|\bgilts?\b|t-?bills?\b|treasury bills?|\brepo\b|"
    r"monetary policy|\bsgbs?\b|gold bonds?|government securit|state development|\bsdls?\b|"
    r"\bauction|\binflation\b|\bcpi\b|rate (cut|hike)",
    re.I,
)
INDIA_WORDS = re.compile(r"india|\brbi\b|rupee|g-?sec|\bsgb|\bsdl|crore|mpc\b|sensex|nifty", re.I)
RBI_KEEP = re.compile(
    r"auction|government securit|treasury bill|state government|repo|monetary policy|"
    r"sovereign gold|conversion|switch|open market|\bomo\b|liquidity|cash reserve|\bcrr\b",
    re.I,
)
# Google News carries anything; only established publishers make it onto the page.
TRUSTED = re.compile(
    r"economic ?times|economictimes|business standard|livemint|\bmint\b|moneycontrol|businessline|"
    r"the hindu|financial express|reuters|business today|ndtv profit|cnbc|bloomberg|value research|"
    r"fortune india|the print|press information bureau|\bpib\b|indian express|hindustan times|times of india",
    re.I,
)
RBI_SKIP = re.compile(
    r"money market operations|section 35a|penalty|imposes|cancels|licen[cs]e", re.I
)


# ---------------------------------------------------------------- feeds


def _text(s: str | None) -> str:
    s = html.unescape(re.sub(r"<[^>]+>", " ", s or ""))
    return re.sub(r"\s+", " ", s).strip()


def parse_feed(xml_text: str, kind: str, source_name: str) -> list[dict]:
    root = ET.fromstring(xml_text.lstrip("﻿"))
    out = []
    for it in root.iter("item"):
        title = _text(it.findtext("title"))
        link = (it.findtext("link") or "").strip()
        when = it.findtext("pubDate")
        if not title or not link or not when:
            continue
        try:
            ts = email.utils.parsedate_to_datetime(when)
        except (TypeError, ValueError):
            continue
        if ts.tzinfo is None:  # RBI's feed gives IST without a zone
            ts = ts.replace(tzinfo=IST)
        publisher = source_name
        src = it.find("source")
        if kind == "gnews":
            if src is not None and src.text:
                publisher = src.text.strip()
            title = re.sub(r"\s+-\s+[^-]+$", "", title)  # drop " - Publisher"
        summary = "" if kind == "gnews" else _text(it.findtext("description"))[:700]
        out.append(
            {
                "kind": "official" if kind == "rbi" else "news",
                "feed": kind,
                "title": title,
                "url": link,
                "publisher": publisher,
                "published": ts.astimezone(IST).isoformat(timespec="minutes"),
                "summary": summary,
            }
        )
    return out


def usable(item: dict) -> bool:
    """A normal headline with an https link to where that feed's links go."""
    link, home = urllib.parse.urlsplit(item["url"]), LINK_HOSTS[item["feed"]]
    host = link.hostname or ""
    return (
        link.scheme == "https"
        and (host == home or host.endswith("." + home))
        and len(item["title"]) <= MAX_TITLE
    )


def relevant(item: dict) -> bool:
    t = item["title"]
    if item["feed"] == "gnews" and not TRUSTED.search(item["publisher"]):
        return False
    if item["feed"] == "rbi":
        return bool(RBI_KEEP.search(t)) and not RBI_SKIP.search(t)
    return bool(BOND_WORDS.search(t)) and bool(INDIA_WORDS.search(t + " " + item["summary"]))


def item_id(item: dict) -> str:
    key = re.sub(r"[^a-z0-9 ]", "", item["title"].lower())
    key = " ".join(key.split()[:10])
    return hashlib.sha1(key.encode()).hexdigest()[:12]


def collect(get, now: dt.datetime) -> tuple[list[dict], list[str]]:
    items, errors = [], []
    for kind, name, url in FEEDS:
        try:
            items += [i for i in parse_feed(get(url), kind, name) if usable(i) and relevant(i)]
        except Exception as exc:  # one feed failing shouldn't stop the others
            errors.append(f"{name}: {exc}")
            log.warning("feed failed: %s: %s", name, exc)
    cutoff = now - dt.timedelta(days=4)
    seen, out = set(), []
    for i in sorted(items, key=lambda x: x["published"], reverse=True):
        i["id"] = item_id(i)
        if i["id"] in seen or dt.datetime.fromisoformat(i["published"]) < cutoff:
            continue
        seen.add(i["id"])
        out.append(i)
    return out[:MAX_ITEMS], errors


# ---------------------------------------------------------------- what the headline claims

_UP = r"rise|rises|rising|rose|up|jumps?|jumped|surges?|surged|climbs?|climbed|higher|hardens?|spikes?|soars?|high"
_DOWN = r"falls?|fell|drops?|dropped|eases?|eased|easing|slips?|slipped|declines?|declined|lower|low|dips?|dipped|softens?|cools?|slides?|slid"
_FLAT = r"steady|flat|unchanged|rangebound|range-bound|tread water|treads water|tiptoes?|muted|little changed"


def headline_claim(title: str) -> dict | None:
    """
    What the headline says happened to yields: up, down or flat, or None if it
    doesn't say. Reads only the main clause ("India bonds slip as oil surges" ->
    "India bonds slip"), only the words after its subject ("bonds offer higher
    yields than US" says nothing about a move), and knows that bond PRICES and
    YIELDS move opposite ways: "bonds rally" means yields fell.
    """
    title = re.sub(r"^[^|]*\|\s*", "", title)  # "ETMarkets Smart Talk| ..."
    title = re.sub(r"^INDIA BONDS\s*-\s*", "", title, flags=re.I)
    main = re.split(
        r"\s(?:as|on|after|before|amid|while|despite|ahead of|with|than)\s|[,;:]", title, maxsplit=1
    )[0]
    m = main.lower()
    if found := re.search(r"\byields?\b", m):
        subject = "yields"
    elif found := re.search(r"\bbonds?\b|g-?secs?\b|\bgilts?\b", m):
        subject = "prices"
    else:
        return None
    rest = m[found.end() :]
    forecast = bool(
        re.search(r"\b(likely|seen|set to|may|could|expected|poised|to extend)\b", rest)
    )
    if re.search(rf"\b({_FLAT})\b", rest):
        direction = "flat"
    elif re.search(r"\brall(y|ies|ied)\b|\bgains?\b|\bgained\b", rest):
        direction = "down" if subject == "prices" else "up"
    elif re.search(rf"\b({_DOWN})\b", rest):
        direction = "down" if subject == "yields" else "up"
    elif re.search(rf"\b({_UP})\b", rest) or re.search(
        r"\bweak(en|er)?\b|\bsell-?off\b|\bloses?\b", rest
    ):
        direction = "up" if subject == "yields" else "down"
    else:
        return None
    return {"subject": subject, "yields": direction, "forecast": forecast}


def stale_rate(title: str) -> str | None:
    """Flag a headline quoting a repo rate that isn't the current one (often an old story resurfacing)."""
    if not re.search(r"repo", title, re.I):
        return None
    quoted = {float(x) for x in re.findall(r"(\d+(?:\.\d+)?)\s*%", title)}
    current = POLICY["repo_rate"]
    if not quoted or current in quoted:
        return None
    return (
        f"This headline quotes a repo rate of {', '.join(f'{q:g}%' for q in sorted(quoted))}, but the current rate is "
        f"{current:.2f}% (since {POLICY['repo_rate_since']}). The story may be old or refer to an earlier decision."
    )


CLAIM_TEXT = {
    "up": "The headline says yields went up. When yields rise, the price of bonds people already hold falls.",
    "down": "The headline says yields went down. When yields fall, the price of bonds people already hold rises.",
    "flat": "The headline says little changed. Prices of existing bonds barely moved.",
}


# ---------------------------------------------------------------- check against CCIL


def ten_year_series(ccil_csv: Path) -> pd.Series:
    """Daily CCIL closing yield of the central-government bond nearest 10 years."""
    if not ccil_csv.exists():
        return pd.Series(dtype=float)
    h = pd.read_csv(ccil_csv)
    h = h[h["issuer"] == "Centre"].copy()
    h["gap"] = (h["years"].astype(float) - 10).abs()
    best = h.sort_values("gap").groupby("date").head(1)
    return best.set_index("date")["ytm"].astype(float).sort_index()


def check_claim(claim: dict | None, published: str, ten: pd.Series) -> dict | None:
    """
    Compare a headline's claim with the 10-year's close-to-close change on the day
    it was published (or the next trading day). News is often written mid-morning,
    so the day can end differently: we say what the close shows, not "false".
    """
    if claim is None or claim.get("forecast") or len(ten) < 2:
        return None
    day = published[:10]
    later = [d for d in ten.index if d >= day]
    if not later:
        return None
    d = later[0]
    i = list(ten.index).index(d)
    if i == 0:
        return None
    prev = ten.index[i - 1]
    change = (ten.iloc[i] - ten.iloc[i - 1]) * 100
    actual = "flat" if abs(change) < 1.5 else ("up" if change > 0 else "down")
    if actual == claim["yields"]:
        verdict = "matches"
    elif actual == "flat" or claim["yields"] == "flat":
        verdict = "small"
    else:
        verdict = "differs"
    word = {"up": "higher", "down": "lower", "flat": "almost unchanged"}[actual]
    text = f"At the close on {d}, the 10-year yield was {abs(change):.0f} bp {word} than on {prev} (CCIL)."
    if actual == "flat":
        text = (
            f"At the close on {d}, the 10-year yield was almost unchanged ({change:+.0f} bp, CCIL)."
        )
    return {
        "date": d,
        "prev_date": prev,
        "change_bp": round(change, 1),
        "verdict": verdict,
        "text": text,
    }


# ---------------------------------------------------------------- Gemini

GEMINI = "https://generativelanguage.googleapis.com/v1beta"
CATEGORIES = [
    "rates_policy",
    "auction",
    "market_moves",
    "gold_bonds",
    "inflation",
    "global",
    "other",
]
EFFECTS = ["prices_up", "prices_down", "mixed", "unclear", "none"]
AFFECTED = ["t_bills", "short_bonds", "long_bonds", "state_bonds", "gold_bonds", "fd_savers"]

SCHEMA = {
    "type": "ARRAY",
    "items": {
        "type": "OBJECT",
        "properties": {
            "id": {"type": "STRING"},
            "relevant": {"type": "BOOLEAN"},
            "category": {"type": "STRING", "enum": CATEGORIES},
            "what_happened": {"type": "STRING"},
            "why_it_matters": {"type": "STRING"},
            "bond_effect": {"type": "STRING", "enum": EFFECTS},
            "affected": {"type": "ARRAY", "items": {"type": "STRING", "enum": AFFECTED}},
            "misreading": {"type": "STRING"},
        },
        "required": [
            "id",
            "relevant",
            "category",
            "what_happened",
            "why_it_matters",
            "bond_effect",
            "affected",
            "misreading",
        ],
    },
}

INSTRUCTIONS = """You explain Indian bond-market news to ordinary savers who have never traded a bond.
For each news item, using ONLY the item's headline and summary and the DATA block:
- relevant: false if it is not really about Indian interest rates, government bonds, T-bills, SDLs, gold bonds or inflation.
- what_happened: one or two short sentences, plain English, no jargon (explain any term you must use).
- why_it_matters: one or two sentences on what it means for someone who holds government bonds, T-bills, gold bonds or FDs.
- bond_effect: what the news did to prices of bonds people already hold. Remember prices move opposite to yields. Use "unclear" if the item doesn't say.
- affected: which holdings it touches most (can be empty).
- misreading: if the headline is easy to misread (e.g. "yields fall" sounds bad but is good for existing holders), explain in one sentence; else "".
Hard rules: never write a number that is not in the headline, summary or DATA. Never tell anyone to buy, sell or hold anything,
and never predict where rates or prices will go. If unsure, say so plainly. Return one object per item, same ids."""


def candidate_models(key: str, get_json) -> list[str]:
    """
    Stable Gemini Flash models this key can use, best first: full Flash models
    newest first, then Flash-Lite newest first. GEMINI_MODEL, if set, goes first.
    """
    models = get_json(f"{GEMINI}/models?pageSize=200", key).get("models", [])
    bad = (
        "preview",
        "exp",
        "image",
        "tts",
        "live",
        "audio",
        "embed",
        "thinking",
        "latest",
        "omni",
        "8b",
    )
    ranked = []
    for m in models:
        name = m["name"].removeprefix("models/")
        if "generateContent" not in m.get("supportedGenerationMethods", []):
            continue
        if not name.startswith("gemini-") or "flash" not in name or any(b in name for b in bad):
            continue
        version = tuple(int(x) for x in re.findall(r"\d+", name.split("flash")[0]))
        ranked.append(("lite" not in name, version, name))
    names = [n for *_, n in sorted(ranked, reverse=True)]
    if os.environ.get("GEMINI_MODEL"):
        names = [os.environ["GEMINI_MODEL"]] + [n for n in names if n != os.environ["GEMINI_MODEL"]]
    return names


def pick_model(key: str, candidates: list[str], post) -> str:
    """
    First candidate that answers a tiny request quickly (new models are often overloaded on the
    free tier, and some hang instead of failing, so a slow answer counts as unavailable).
    """
    for name in candidates[:6]:
        try:
            post(
                f"{GEMINI}/models/{name}:generateContent",
                key,
                {"contents": [{"parts": [{"text": "Reply OK"}]}]},
                quick=True,
            )
            return name
        except Exception as exc:
            log.info("model %s unavailable: %s", name, str(exc)[:120])
    raise RuntimeError(f"no Gemini model answered (tried {', '.join(candidates[:6])})")


def _http_json(url: str, key: str, body: dict | None = None, quick: bool = False) -> dict:
    timeout, tries = (15, 1) if quick else (120, 2)
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(
        url, data=data, headers={"x-goog-api-key": key, "Content-Type": "application/json"}
    )
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read())
        except urllib.error.HTTPError as exc:
            if exc.code in (429, 500, 503) and attempt < tries - 1:
                time.sleep(20)
                continue
            # The message ends up in the public news.json; what Google wrote goes to the log only.
            log.warning("Gemini HTTP %s: %r", exc.code, exc.read()[:300])
            raise RuntimeError(f"Gemini HTTP {exc.code}") from None
    raise RuntimeError("unreachable")


def data_block(curve: dict, ten: pd.Series) -> str:
    lines = [f"RBI repo rate: {POLICY['repo_rate']:.2f}% (since {POLICY['repo_rate_since']})."]
    lines.append(f"CCIL closing yields on {curve.get('date')}:")
    for p in curve.get("points", []):
        if p["issuer"] == "Centre":
            lines.append(f"- {p['security']}: {p['ytm']:.2f}%")
    if curve.get("sdl_spread_bp") is not None:
        lines.append(
            f"State bonds (SDLs) yield about {curve['sdl_spread_bp']:.0f} bp more than central bonds of similar length."
        )
    if len(ten) >= 2:
        lines.append(
            f"10-year yield change, {ten.index[-2]} to {ten.index[-1]}: {(ten.iloc[-1] - ten.iloc[-2]) * 100:+.0f} bp."
        )
    lines.append("1 bp (basis point) = 0.01 percentage point.")
    return "\n".join(lines)


def explain(
    items: list[dict], context: str, key: str, model: str, post=_http_json
) -> dict[str, dict]:
    """Ask Gemini to explain `items` in batches; returns id -> raw explanation."""
    out: dict[str, dict] = {}
    for start in range(0, len(items), 8):
        batch = items[start : start + 8]
        payload = [
            {
                "id": i["id"],
                "source": i["publisher"],
                "headline": i["title"],
                "summary": i["summary"],
            }
            for i in batch
        ]
        body = {
            "systemInstruction": {"parts": [{"text": INSTRUCTIONS}]},
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {
                            "text": f"DATA:\n{context}\n\nITEMS:\n{json.dumps(payload, ensure_ascii=False)}"
                        }
                    ],
                }
            ],
            "generationConfig": {
                "temperature": 0.2,
                "responseMimeType": "application/json",
                "responseSchema": SCHEMA,
            },
        }
        try:
            resp = post(f"{GEMINI}/models/{model}:generateContent", key, body)
            text = "".join(p.get("text", "") for p in resp["candidates"][0]["content"]["parts"])
            for row in json.loads(text):
                if isinstance(row, dict) and row.get("id"):
                    out[row["id"]] = row
        except (RuntimeError, OSError) as exc:  # HTTP error, rate limit or timeout
            log.warning("Gemini batch failed: %s", exc)
            break  # the next batch would fail too; what's left is asked again on a later run
        except Exception as exc:  # an unusable answer says nothing about the other batches
            log.warning("Gemini answer unusable: %s", exc)
    return out


# ---------------------------------------------------------------- guardrails

ADVICE = re.compile(
    r"\byou should\b|\bshould (buy|sell|hold|invest|consider)\b|\bwe recommend\b|\brecommended\b|"
    r"\bgood time to\b|\bconsider (buying|selling|investing)\b|\b(buy|sell|hold) (now|this|these|your)\b|"
    r"\bwill (rise|fall|go up|go down|increase|decrease)\b|\bexpected to (rise|fall)\b",
    re.I,
)
# The explanations never need a link, an email address or a phone number.
CONTACT = re.compile(
    r"https?:|www\.|\w@\w|\b[\w-]+\.(?:com|in|org|net|io|co|info|xyz)\b|\d{10}", re.I
)
MAX_FIELD = 1000  # characters
NUMBER = re.compile(r"\d[\d,]*(?:\.\d+)?")
FREE_NUMBERS = {
    "0",
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "10",
    "12",
    "15",
    "30",
    "40",
    "91",
    "182",
    "364",
    "100",
}


def _numbers(text: str) -> set[str]:
    out = set()
    for n in NUMBER.findall(text):
        n = n.replace(",", "").rstrip(".")
        out.add(n)
        if "." in n:  # 7.20 == 7.2
            out.add(n.rstrip("0").rstrip("."))
    return out


def vet(row: dict, item: dict, context: str) -> tuple[dict | None, str | None]:
    """Keep Gemini's text only if every number is sourced and nothing is advice."""
    fields = ["what_happened", "why_it_matters", "misreading"]
    text = " ".join(str(row.get(f, "")) for f in fields)
    if not row.get("what_happened"):
        return None, "empty"
    if ADVICE.search(text):
        return None, "advice or prediction"
    if CONTACT.search(text):
        return None, "link or contact details"
    if any(len(str(row.get(f, ""))) > MAX_FIELD for f in fields):
        return None, "too long"
    allowed = _numbers(item["title"] + " " + item["summary"] + " " + context) | FREE_NUMBERS
    stray = sorted(n for n in _numbers(text) if n not in allowed)
    if stray:
        return None, f"unsourced numbers {stray}"
    return {
        "category": row.get("category") if row.get("category") in CATEGORIES else "other",
        "what_happened": row["what_happened"].strip(),
        "why_it_matters": str(row.get("why_it_matters", "")).strip(),
        "bond_effect": row.get("bond_effect") if row.get("bond_effect") in EFFECTS else "unclear",
        "affected": [a for a in row.get("affected", []) if a in AFFECTED],
        "misreading": str(row.get("misreading", "")).strip(),
    }, None


# ---------------------------------------------------------------- build


def newer_story(published: str, before: str) -> bool:
    """Same title, but published so much later that it is another story."""
    gap = dt.datetime.fromisoformat(published) - dt.datetime.fromisoformat(before)
    return gap > SAME_STORY


def visible_change(new: dict, old: dict) -> bool:
    """
    Would a reader (or the question helper) notice? A new timestamp, a source being down
    and a story reaching the end of its week don't count.
    """
    if any(new[k] != old.get(k) for k in ("model", "ask_model", "policy", "ten_year")):
        return True
    before = {i["id"]: i for i in old.get("items", [])}
    if any(before.get(i["id"]) != i for i in new["items"]):
        return True
    kept = {i["id"] for i in new["items"]}
    irrelevant = {i for i, a in new["asked"].items() if a["result"] == "irrelevant"}
    return any(i in irrelevant and i not in kept for i in before)


def explain_new(
    todo: list[dict], context: str, key: str, model: str | None, candidates: list[str], post
) -> tuple[dict[str, dict], str]:
    """
    Explain `todo` with `model` if one is given; pick a model (which costs extra requests)
    only when there is none or it doesn't answer.
    """
    if model:
        raw = explain(todo, context, key, model, post)
        if raw:
            return raw, model
    candidates = candidates or candidate_models(key, lambda url, k: post(url, k, None))
    # `model` has just failed, so try the others first.
    model = pick_model(key, sorted(candidates, key=lambda c: c == model), post)
    return explain(todo, context, key, model, post), model


def build(
    out_dir: Path,
    history_dir: Path,
    get=india._get,
    post=_http_json,
    key: str | None = None,
    now: dt.datetime | None = None,
    quick: bool = False,
) -> dict:
    """
    Update out_dir/news.json. `generated_at` is when the news last changed, not when we last
    looked, so the page never claims to be fresher than its stories.
    """
    now = now or dt.datetime.now(IST)
    key = key if key is not None else os.environ.get("GEMINI_API_KEY", "")
    out_path = out_dir / "news.json"
    previous = json.loads(out_path.read_text()) if out_path.exists() else {}
    cached = {i["id"]: i for i in previous.get("items", [])}

    india_json = out_dir / "india.json"
    curve = json.loads(india_json.read_text())["curve"] if india_json.exists() else {}
    ten = ten_year_series(history_dir / "ccil.csv")
    context = data_block(curve, ten)

    fresh, errors = collect(get, now)
    feeds_down = len(errors) == len(FEEDS)

    # Stories Gemini has answered for that have no explanation: off-topic, or its text failed the checks.
    listed = {i["id"]: i["published"] for i in fresh}
    old_enough = (now - dt.timedelta(days=KEEP_DAYS)).isoformat()
    asked = {
        k: a
        for k, a in previous.get("asked", {}).items()
        if a["published"] >= old_enough
        and not (k in listed and newer_story(listed[k], a["published"]))
    }
    irrelevant = {k for k, a in asked.items() if a["result"] == "irrelevant"}

    stories = []
    for i in fresh:
        old = cached.get(i["id"])
        if old and not newer_story(i["published"], old["published"]):
            # Google lists the same story with a different publisher or link from run to run:
            # keep the first one, which is also the one that was explained.
            i = dict(old)
        else:
            i["ai"] = None
        i["claim"] = headline_claim(i["title"])
        i["check"] = check_claim(i["claim"], i["published"], ten)
        i["flag"] = stale_rate(i["title"])
        stories.append(i)
    # Keep older items for a week so the page isn't empty on quiet days, or when a source is down.
    ids = {i["id"] for i in stories}
    stories += [
        i
        for k, i in cached.items()
        if k not in ids and (feeds_down or i["published"] >= old_enough)
    ]
    stories = [i for i in stories if i["id"] not in irrelevant]
    # Cut to size before asking Gemini, so nothing is explained and then thrown away.
    items = sorted(stories, key=lambda x: x["published"], reverse=True)[:MAX_PAGE]

    def wants_answer(i: dict) -> bool:
        rejected = asked.get(i["id"], {}).get("tries", 0)
        return i["ai"] is None and rejected < (1 if quick else MAX_REJECTED)

    todo = [i for i in items if i["id"] in ids and wants_answer(i)]
    model, ask_model = previous.get("model"), previous.get("ask_model")
    candidates: list[str] = []
    if key and not (quick and ask_model):
        # The site's question helper answers people while they wait, so it gets the fastest
        # model that answers right now: Flash-Lite first, full Flash only if no Lite model does.
        try:
            candidates = candidate_models(key, lambda url, k: post(url, k, None))
            lite = [c for c in candidates if "lite" in c]
            ask_model = pick_model(key, lite + [c for c in candidates if c not in lite], post)
        except Exception as exc:
            errors.append(f"gemini (question helper): {exc}")
            log.warning("No Gemini model for the question helper: %s", exc)
    if key and todo and (candidates or quick):
        try:
            known = (os.environ.get("GEMINI_MODEL") or model) if quick else None
            raw, used = explain_new(todo, context, key, known, candidates, post)
            for i in todo:
                row = raw.get(i["id"])
                if row is None:
                    continue
                if row.get("relevant") is False:
                    asked[i["id"]] = {"published": i["published"], "result": "irrelevant"}
                    items.remove(i)
                    continue
                try:
                    vetted, why = vet(row, i, context)
                except (TypeError, AttributeError) as exc:  # a field of the wrong type
                    vetted, why = None, f"malformed: {exc}"
                if vetted:
                    i["ai"] = vetted
                    asked.pop(i["id"], None)
                    model = used
                else:
                    log.info("rejected AI text for %r: %s", i["title"][:60], why)
                    tries = asked.get(i["id"], {}).get("tries", 0) + 1
                    asked[i["id"]] = {
                        "published": i["published"],
                        "result": "rejected",
                        "tries": tries,
                    }
        except Exception as exc:
            errors.append(f"gemini: {exc}")
            log.warning("Gemini unavailable: %s", exc)

    out = {
        "generated_at": now.isoformat(timespec="minutes"),
        "model": model,
        "ask_model": ask_model,
        "ai_enabled": bool(key),
        "policy": POLICY,
        "ten_year": {"date": ten.index[-1], "ytm": round(float(ten.iloc[-1]), 4)}
        if len(ten)
        else None,
        "errors": errors,
        "asked": asked,
        "items": items,
    }
    changed = not previous or visible_change(out, previous)
    if not changed:
        out["generated_at"] = previous["generated_at"]
        if quick:
            log.info("no change since %s: news.json left as it is", out["generated_at"])
            return out
    out_dir.mkdir(parents=True, exist_ok=True)
    tmp = out_path.with_suffix(".tmp")
    tmp.write_text(json.dumps(out, ensure_ascii=False, indent=1))
    tmp.replace(out_path)  # never leave half a file behind
    return out


def load_dotenv(path: Path = Path(".env")) -> None:
    """Read KEY=value lines from a local, git-ignored .env (for running on your own machine)."""
    if path.exists():
        for line in path.read_text().splitlines():
            k, sep, v = line.partition("=")
            if sep and k.strip() and not k.lstrip().startswith("#"):
                os.environ.setdefault(k.strip(), v.strip().strip("'\""))


def main() -> None:
    load_dotenv()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--out", type=Path, default=Path("site/public/data"))
    ap.add_argument("--history", type=Path, default=Path("history"))
    ap.add_argument(
        "--quick", action="store_true", help="only look for new stories (the 3-hourly run)"
    )
    args = ap.parse_args()
    out = build(args.out, args.history, quick=args.quick)
    n_ai = sum(1 for i in out["items"] if i.get("ai"))
    log.info(
        "%d items (%d explained, latest by %s); errors: %s",
        len(out["items"]),
        n_ai,
        out["model"],
        out["errors"] or "none",
    )
    if sum(not e.startswith("gemini") for e in out["errors"]) == len(FEEDS):
        raise SystemExit("every news source failed; the stories already published were kept")


if __name__ == "__main__":
    main()
