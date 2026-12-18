"""Generate the engraved Roman and Greek background drawings in public/motifs/.

One per page: a triumphal arch (Start), an aqueduct (Today's rates), a row of Roman coins (Bond types),
a balance scale (Check a price), a gold aureus (Gold bonds), the Colosseum (News), plus fluted Ionic
pilasters for the page margins and a temple front for the home page. Coin lettering uses Cinzel capitals
(OFL), stored as outlines in scripts/roman_glyphs.json.

Each SVG is used as a CSS mask, so the stroke colour is
irrelevant: the page tints it. Drawn as engraving: outlines, flutes, and fine hatching on the shaded side.
Run: python3 scripts/roman.py
"""
import json
import math
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public" / "motifs"
GLYPHS = json.loads((Path(__file__).resolve().parent / "roman_glyphs.json").read_text())


def poly(pts, close=False):
    return "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in pts) + ("Z" if close else "")


def line(x1, y1, x2, y2):
    return f"M{x1:.1f} {y1:.1f}L{x2:.1f} {y2:.1f}"


def spiral(cx, cy, r0, turns, direction=1, n=120):
    """An Ionic volute: a spiral winding inwards from radius r0."""
    pts = []
    for i in range(n + 1):
        t = i / n
        a = direction * (2 * math.pi * turns * t) - math.pi / 2
        r = r0 * (1 - 0.82 * t)
        pts.append((cx + direction * r * math.cos(a), cy + r * math.sin(a)))
    return poly(pts)


def svg(w, h, paths, stroke=1.6, fade=None, soft=False):
    """fade: (y0, y1) fraction of height over which the drawing fades out at the bottom, or None.
    soft: fade the edges out radially, like the page motifs, so the drawing melts into the hero."""
    body = "".join(f'<path d="{p}"/>' for p in paths)
    defs = mask = ""
    if soft:
        defs = (
            '<defs><radialGradient id="f"><stop offset="0.55" stop-color="#fff"/>'
            '<stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
            f'<mask id="m"><rect width="{w}" height="{h}" fill="url(#f)"/></mask></defs>'
        )
        mask = ' mask="url(#m)"'
    elif fade:
        defs = (
            f'<defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="{fade[0]}" stop-color="#fff"/>'
            f'<stop offset="{fade[1]}" stop-color="#fff" stop-opacity="0"/></linearGradient>'
            f'<mask id="m"><rect width="{w}" height="{h}" fill="url(#f)"/></mask></defs>'
        )
        mask = ' mask="url(#m)"'
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{defs}'
        f'<g{mask} fill="none" stroke="#000" stroke-width="{stroke}" stroke-linecap="round" stroke-linejoin="round">{body}</g></svg>'
    )


def shaft(cx, top, bottom, r_top, r_bot, flutes=11, hatch=True):
    """A fluted shaft with a slight entasis (swell), seen from the front, shaded on the right."""
    paths = []

    def r_at(y):
        t = (y - top) / (bottom - top)
        return r_top + (r_bot - r_top) * t + 0.04 * r_bot * math.sin(math.pi * t)

    ys = [top + (bottom - top) * i / 60 for i in range(61)]
    for side in (-1, 1):  # outline
        paths.append(poly([(cx + side * r_at(y), y) for y in ys]))
    # flutes: each a pair of fillet lines at angles across the visible half-cylinder
    for k in range(flutes):
        th = -math.pi / 2 + math.pi * (k + 0.5) / flutes
        for d in (-0.1, 0.1):
            a = th + d * math.pi / flutes * 2.2
            if abs(a) >= math.pi / 2:
                continue
            y0, y1 = top + 14, bottom - 14
            paths.append(poly([(cx + r_at(y) * math.sin(a), y) for y in ys if y0 <= y <= y1]))
        # rounded flute ends
        a1, a2 = th - 0.22 * math.pi / flutes * 2.2, th + 0.22 * math.pi / flutes * 2.2
        if abs(a1) < math.pi / 2 and abs(a2) < math.pi / 2:
            for y, s in ((top + 14, -1), (bottom - 14, 1)):
                x1, x2 = cx + r_at(y) * math.sin(a1), cx + r_at(y) * math.sin(a2)
                paths.append(f"M{x1:.1f} {y:.1f}Q{(x1 + x2) / 2:.1f} {y + s * 9:.1f} {x2:.1f} {y:.1f}")
    if hatch:  # engraved shadow: fine verticals, denser towards the right edge
        for i in range(12):
            u = 0.58 + 0.4 * (i / 11) ** 0.7
            a = math.asin(min(u, 0.995))
            paths.append(poly([(cx + r_at(y) * math.sin(a), y) for y in ys if top + 20 <= y <= bottom - 20]))
    return paths


def temple():
    """A temple front: steps, six columns, entablature and pediment."""
    w, h = 1400, 900
    p = []
    left, right = 160, 1240
    # steps
    for i, y in enumerate((800, 830, 860)):
        p.append(poly([(left - 30 - i * 30, y), (right + 30 + i * 30, y)]))
    p.append(poly([(left - 30, 800), (left - 30, 830)]))
    p.append(poly([(right + 30, 800), (right + 30, 830)]))
    # columns
    n = 6
    for k in range(n):
        cx = left + 60 + (right - left - 120) * k / (n - 1)
        p.append(poly([(cx - 52, 330), (cx + 52, 330), (cx + 52, 344), (cx - 52, 344)], True))  # abacus
        p.append(f"M{cx - 44} 344 C {cx - 30} 368, {cx + 30} 368, {cx + 44} 344")  # echinus
        p.append(spiral(cx - 40, 356, 13, 1.6, -1, 60))
        p.append(spiral(cx + 40, 356, 13, 1.6, 1, 60))
        p += shaft(cx, 372, 770, 34, 38, flutes=7, hatch=False)
        p.append(poly([(cx - 44, 770), (cx + 44, 770), (cx + 48, 786), (cx - 48, 786)], True))
        p.append(poly([(cx - 52, 786), (cx + 52, 786), (cx + 52, 800), (cx - 52, 800)], True))
        p += [line(cx + 22 + i * 4, 376, cx + 22 + i * 4, 766) for i in range(4)]  # shade
    # entablature: architrave, frieze with triglyphs, cornice
    p.append(poly([(left - 10, 330), (right + 10, 330)]))
    for y in (300, 312):
        p.append(poly([(left - 10, y), (right + 10, y)]))
    p.append(poly([(left - 10, 300), (left - 10, 330)]))
    p.append(poly([(right + 10, 300), (right + 10, 330)]))
    p.append(poly([(left - 10, 250), (right + 10, 250)]))
    for k in range(13):
        tx = left + 10 + (right - left - 20) * k / 12
        p += [line(tx - 9 + j * 9, 256, tx - 9 + j * 9, 296) for j in range(3)]
    p.append(poly([(left - 40, 240), (right + 40, 240), (right + 40, 250), (left - 40, 250)], True))
    # pediment
    apex = (w / 2, 90)
    p.append(poly([(left - 40, 240), apex, (right + 40, 240)]))
    p.append(poly([(left + 20, 230), (w / 2, 112), (right - 20, 230)], True))
    p += [poly([(left + 60 + i * 22, 230), (left + 60 + i * 22 + 10, 222)]) for i in range(0)]
    # a laurel wreath in the tympanum
    for side in (-1, 1):
        for i in range(8):
            t = i / 7
            a = math.pi * (0.55 + 0.75 * t)
            x, y = w / 2 + side * 46 * math.cos(a) * -1, 182 + 46 * math.sin(a) * -0.75
            ang = math.degrees(a) * side
            p.append(f"M{x:.1f} {y:.1f}m-7 0a7 3 {ang:.0f} 1 0 14 0a7 3 {ang:.0f} 1 0 -14 0")
    return svg(w, h, p, stroke=1.8)


# ---------- lettering ----------

def word(text, x, y, size, spacing=0.12, anchor="middle"):
    """Cinzel capitals as one path; x is the centre (anchor=middle) or left edge."""
    k = size / 1000
    width = sum(GLYPHS[c]["w"] if c != " " else 300 for c in text) + spacing * 1000 * (len(text) - 1)
    pen = x - (width * k / 2 if anchor == "middle" else 0)
    out = []
    for c in text:
        if c != " ":
            out.append(f'<path transform="translate({pen:.1f} {y:.1f}) scale({k:.4f})" d="{GLYPHS[c]["d"]}"/>')
        pen += ((GLYPHS[c]["w"] if c != " " else 300) + spacing * 1000) * k
    return out


def arc_word(text, cx, cy, r, mid_angle, size, top=True):
    """Letters set around a circle, as on a coin's legend. Angles in degrees, 0 = top."""
    k = size / 1000
    adv = [((GLYPHS[c]["w"] if c in GLYPHS else 320) + 160) * k for c in text]
    span = sum(adv) / r  # radians
    a = math.radians(mid_angle) - (span / 2 if top else -span / 2)
    out = []
    for c, d in zip(text, adv):
        step = d / r
        ac = a + (step / 2 if top else -step / 2)
        if c in GLYPHS:
            gx, gy = cx + r * math.sin(ac), cy - r * math.cos(ac)
            rot = math.degrees(ac) + (0 if top else 180)
            gw = GLYPHS[c]["w"] * k
            base = 0 if top else -0.7 * size
            out.append(
                f'<path transform="translate({gx:.1f} {gy:.1f}) rotate({rot:.1f}) translate({-gw / 2:.1f} {-base:.1f}) scale({k:.4f})" d="{GLYPHS[c]["d"]}"/>'
            )
        elif c == "·":
            out.append(f'<circle cx="{cx + r * math.sin(ac):.1f}" cy="{cy - r * math.cos(ac):.1f}" r="{size * 0.06:.1f}"/>')
        a += step if top else -step
    return out


def svg_mixed(w, h, paths, extra, stroke=1.6, soft=True):
    """Like svg(), with filled lettering (extra) drawn alongside the stroked line work."""
    defs = mask = ""
    if soft:
        defs = (
            '<defs><radialGradient id="f"><stop offset="0.6" stop-color="#fff"/>'
            '<stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
            f'<mask id="m"><rect width="{w}" height="{h}" fill="url(#f)"/></mask></defs>'
        )
        mask = ' mask="url(#m)"'
    body = "".join(f'<path d="{p}"/>' for p in paths)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{defs}<g{mask}>'
        f'<g fill="none" stroke="#000" stroke-width="{stroke}" stroke-linecap="round" stroke-linejoin="round">{body}</g>'
        f'<g fill="#000">{"".join(extra)}</g></g></svg>'
    )


# ---------- pieces ----------

def leaf(x, y, length, angle):
    """A laurel leaf outline pointing along angle (radians)."""
    dx, dy = math.cos(angle), math.sin(angle)
    nx, ny = -dy, dx
    tip = (x + dx * length, y + dy * length)
    w = length * 0.28
    m = (x + dx * length * 0.5, y + dy * length * 0.5)
    return (f"M{x:.1f} {y:.1f}Q{m[0] + nx * w:.1f} {m[1] + ny * w:.1f} {tip[0]:.1f} {tip[1]:.1f}"
            f"Q{m[0] - nx * w:.1f} {m[1] - ny * w:.1f} {x:.1f} {y:.1f}Z"
            f"M{x:.1f} {y:.1f}L{m[0]:.1f} {m[1]:.1f}")


def wreath(cx, cy, r, leaves=11, size=26, gap=40):
    """Two laurel branches curving up either side and almost meeting at the top."""
    p = []
    for side in (-1, 1):
        pts = []
        for i in range(leaves + 1):
            t = i / leaves
            a = math.radians(180 - side * 0 + side * (gap / 2 + (180 - gap) * (1 - t)))  # from bottom to near top
            a = math.radians(side * (gap / 2 + (180 - gap / 2 - 8) * t))
            a = math.pi - a
            pts.append((cx + r * math.sin(a), cy - r * math.cos(a)))
        p.append(poly(pts))
        for i in range(1, leaves):
            x, y = pts[i]
            tx, ty = pts[i + 1][0] - x, pts[i + 1][1] - y
            ang = math.atan2(ty, tx)
            p.append(leaf(x, y, size, ang + 0.55))
            p.append(leaf(x, y, size * 0.9, ang - 0.55))
    return p


def coin(cx, cy, R, legend_top, legend_bottom, centre, centre_size):
    """An engraved Roman coin: milled edge, beaded border, legend round the rim, laurel wreath, centre word."""
    p, t = [], []
    p.append(f"M{cx - R} {cy}a{R} {R} 0 1 0 {2 * R} 0a{R} {R} 0 1 0 {-2 * R} 0")
    for i in range(120):  # milled edge
        a = 2 * math.pi * i / 120
        p.append(line(cx + R * math.cos(a), cy + R * math.sin(a), cx + (R - 9) * math.cos(a), cy + (R - 9) * math.sin(a)))
    rb = R - 20
    for i in range(72):  # beaded border
        a = 2 * math.pi * i / 72
        x, y = cx + rb * math.cos(a), cy + rb * math.sin(a)
        p.append(f"M{x - 3.2:.1f} {y:.1f}a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0")
    ri = R * 0.62
    p.append(f"M{cx - ri} {cy}a{ri} {ri} 0 1 0 {2 * ri} 0a{ri} {ri} 0 1 0 {-2 * ri} 0")
    ls = R * 0.15
    t += arc_word(legend_top, cx, cy, R * 0.8 - ls * 0.35, 0, ls, top=True)
    if legend_bottom:
        t += arc_word(legend_bottom, cx, cy, R * 0.8 - ls * 0.35, 180, ls, top=False)
    p += wreath(cx, cy, ri * 0.8, leaves=9, size=ri * 0.2)
    t += word(centre, cx, cy + centre_size * 0.35, centre_size)
    return [x for x in p if x], t


def aureus():
    p, t = coin(500, 500, 430, "AVREVS", "S·P·Q·R", "AV", 150)
    return svg_mixed(1000, 1000, p, t, stroke=2.2)


def coins():
    p, t = [], []
    for cx, cy, R, top, bot, c in ((260, 440, 220, "DENARIVS", "", "X"), (800, 380, 290, "AVREVS", "S·P·Q·R", "AV"),
                                   (1345, 450, 235, "SESTERTIVS", "", "SC")):
        a, b = coin(cx, cy, R, top, bot, c, R * 0.36)
        p += a; t += b
    return svg_mixed(1600, 800, p, t, stroke=2, soft=False)


def scales():
    """A Roman balance (libra): fluted post, beam, chains and pans, on a stepped base. Level: a fair price."""
    p = []
    cx = 500
    p.append(poly([(330, 930), (670, 930), (670, 960), (330, 960)], True))
    p.append(poly([(380, 900), (620, 900), (620, 930), (380, 930)], True))
    p += [line(560 + i * 8, 902, 560 + i * 8, 928) for i in range(7)]
    p += shaft(cx, 260, 900, 30, 36, flutes=5, hatch=False)
    p.append(poly([(cx - 40, 248), (cx + 40, 248), (cx + 40, 262), (cx - 40, 262)], True))
    p.append(f"M{cx - 22} 248 Q{cx} 200 {cx + 22} 248")  # finial
    p.append(f"M{cx - 9} 206a9 9 0 1 0 18 0a9 9 0 1 0 -18 0")
    # beam
    p.append(poly([(150, 226), (850, 226), (850, 240), (150, 240)], True))
    for x in (150, 850):
        p.append(f"M{x - 12} 233a12 12 0 1 0 24 0a12 12 0 1 0 -24 0")
        # chains to the pan
        for dx in (-110, 0, 110):
            p.append(line(x, 245, x + dx, 560))
            for k in range(1, 12):  # chain links
                yy = 245 + (560 - 245) * k / 12
                xx = x + dx * k / 12
                p.append(f"M{xx - 3:.1f} {yy:.1f}a3 6 0 1 0 6 0a3 6 0 1 0 -6 0")
        p.append(f"M{x - 140} 560 Q{x} 660 {x + 140} 560 Z")
        p.append(f"M{x - 140} 560 Q{x} 580 {x + 140} 560")
        p += [line(x + 40 + i * 10, 575 - i * 1.5, x + 40 + i * 9, 605 - i * 4) for i in range(8)]
    return svg(1000, 1000, p, stroke=2.2, soft=True)


def aqueduct():
    """Two tiers of arches carrying the water channel, stone courses and voussoirs engraved in."""
    p = []
    w, h = 1600, 800
    ground, mid, top = 760, 430, 240
    p.append(line(0, ground, w, ground))
    def tier(y0, y1, n, pier):
        span = w / n
        out = [line(0, y0, w, y0), line(0, y0 - 14, w, y0 - 14)]
        for i in range(n):
            x0 = i * span + pier / 2
            x1 = (i + 1) * span - pier / 2
            r = (x1 - x0) / 2
            spring = y0 + r + 10
            out.append(f"M{x0:.1f} {y1}L{x0:.1f} {spring:.1f}A{r:.1f} {r:.1f} 0 0 1 {x1:.1f} {spring:.1f}L{x1:.1f} {y1}")
            out.append(f"M{x0 - 14:.1f} {spring:.1f}A{r + 14:.1f} {r + 14:.1f} 0 0 1 {x1 + 14:.1f} {spring:.1f}")
            for k in range(1, 9):  # voussoirs
                a = math.pi * k / 9
                cxa, cya = (x0 + x1) / 2, spring
                out.append(line(cxa - r * math.cos(a), cya - r * math.sin(a), cxa - (r + 14) * math.cos(a), cya - (r + 14) * math.sin(a)))
            # stone courses on the pier to the right of this arch
            for yy in range(int(spring) + 30, int(y1), 34):
                out.append(line(x1, yy, x1 + pier, yy))
            out += [line(x1 + pier - 6 - j * 6, spring + 10, x1 + pier - 6 - j * 6, y1 - 4) for j in range(3)]
        return out
    p += tier(mid, ground, 5, 70)
    p += tier(top, mid - 14, 10, 34)
    p.append(line(0, top - 60, w, top - 60))
    p.append(line(0, top - 40, w, top - 40))
    p += [line(x, top - 60, x, top - 14) for x in range(40, w, 80)]
    return svg(w, h, p, stroke=1.8, soft=True)


def triumphal_arch():
    """A triumphal arch: one great archway, two small ones, engaged columns and an inscribed attic."""
    p, t = [], []
    w, h = 1000, 1000
    L, R, base, cornice = 120, 880, 900, 330
    p.append(poly([(L - 30, base), (R + 30, base), (R + 30, base + 40), (L - 30, base + 40)], True))
    p.append(poly([(L, base), (L, cornice), (R, cornice), (R, base)]))
    # main arch
    cx, r = 500, 120
    p.append(f"M{cx - r} {base}L{cx - r} 560A{r} {r} 0 0 1 {cx + r} 560L{cx + r} {base}")
    p.append(f"M{cx - r - 20} 560A{r + 20} {r + 20} 0 0 1 {cx + r + 20} 560")
    for k in range(1, 12):
        a = math.pi * k / 12
        p.append(line(cx - r * math.cos(a), 560 - r * math.sin(a), cx - (r + 20) * math.cos(a), 560 - (r + 20) * math.sin(a)))
    # side arches with panels above
    for sx in (235, 765):
        sr = 55
        p.append(f"M{sx - sr} {base}L{sx - sr} 700A{sr} {sr} 0 0 1 {sx + sr} 700L{sx + sr} {base}")
        p.append(poly([(sx - 70, 420), (sx + 70, 420), (sx + 70, 560), (sx - 70, 560)], True))
        p.append(poly([(sx - 58, 432), (sx + 58, 432), (sx + 58, 548), (sx - 58, 548)], True))
    # engaged columns
    for x in (160, 310, 690, 840):
        p += shaft(x, 400, base - 30, 18, 20, flutes=5, hatch=False)
        p.append(poly([(x - 26, 386), (x + 26, 386), (x + 26, 400), (x - 26, 400)], True))
        p.append(poly([(x - 26, base - 30), (x + 26, base - 30), (x + 26, base), (x - 26, base)], True))
    p.append(line(L, 386, R, 386))
    # entablature and attic with inscription
    for y in (330, 345, 372):
        p.append(line(L - 20, y, R + 20, y))
    p.append(poly([(L + 40, 330), (L + 40, 160), (R - 40, 160), (R - 40, 330)]))
    p.append(poly([(L + 80, 190), (R - 80, 190), (R - 80, 300), (L + 80, 300)], True))
    p.append(line(L + 20, 160, R - 20, 160))
    p.append(line(L + 20, 146, R - 20, 146))
    t += word("SENATVS", 500, 238, 44, 0.2)
    t += word("POPVLVSQVE", 500, 285, 36, 0.18)
    p += [line(R - 30 - i * 7, 400, R - 30 - i * 7, base - 34) for i in range(0)]
    return svg_mixed(w, h, p, t, stroke=2, soft=True)


def colosseum():
    """The Colosseum's curved facade: three tiers of arcades and an attic, foreshortened at the sides."""
    p = []
    w, h = 1600, 800
    cx, Rx = 800, 900
    tiers = [(700, 520, 0), (520, 360, 1), (360, 220, 2)]
    th = [math.radians(-62 + 124 * i / 22) for i in range(23)]
    xs = [cx + Rx * math.sin(a) for a in th]
    sag = lambda a: 40 * (1 - math.cos(a))
    def band(y):
        return poly([(cx + Rx * math.sin(a), y - sag(a)) for a in [math.radians(-64 + 128 * i / 80) for i in range(81)]])
    for yb, yt, k in tiers:
        p.append(band(yb)); p.append(band(yt)); p.append(band(yt + 14))
        for i in range(len(th) - 1):
            a0, a1 = th[i], th[i + 1]
            x0, x1 = xs[i], xs[i + 1]
            pier = (x1 - x0) * 0.24
            ax0, ax1 = x0 + pier / 2, x1 - pier / 2
            r = (ax1 - ax0) / 2
            am = (a0 + a1) / 2
            ytop = yt + 30 - sag(am)
            ybot = yb - sag(am)
            spring = ytop + r * 1.1 + 6
            p.append(f"M{ax0:.1f} {ybot:.1f}L{ax0:.1f} {spring:.1f}A{r:.1f} {r * 1.1:.1f} 0 0 1 {ax1:.1f} {spring:.1f}L{ax1:.1f} {ybot:.1f}")
            # half-column between arches
            xc = x0
            p.append(line(xc - pier * 0.18, yt + 14 - sag(a0), xc - pier * 0.18, yb - sag(a0)))
            p.append(line(xc + pier * 0.18, yt + 14 - sag(a0), xc + pier * 0.18, yb - sag(a0)))
            if a1 > 0.35:  # shade the receding right side
                p += [line(ax0 + j * r / 3, spring, ax0 + j * r / 3, ybot) for j in range(1, 3)]
    # attic with small windows
    p.append(band(130)); p.append(band(150))
    for i in range(0, len(th) - 1, 2):
        am = (th[i] + th[i + 1]) / 2
        xm = cx + Rx * math.sin(am)
        ww = 14 * math.cos(am)
        p.append(poly([(xm - ww, 170 - sag(am)), (xm + ww, 170 - sag(am)), (xm + ww, 196 - sag(am)), (xm - ww, 196 - sag(am))], True))
    return svg(w, h, p, stroke=1.6, soft=True)


# Pilaster: a flat, wall-mounted Ionic column for the empty page margins on wide screens. Drawn in three
# pieces of the same width so CSS can stack them to any height without stretching: a capital, a fluted
# shaft segment that tiles seamlessly in y, and an Attic base. The shaft runs x 22..138 in all three.
PW = 160
SHAFT_L, SHAFT_R = 22, 138
FLUTES = [SHAFT_L + 12 + i * 23 for i in range(5)]  # flute centre lines


def _flute_pair(x, y0, y1):
    return [line(x - 6, y0, x - 6, y1), line(x + 6, y0, x + 6, y1)]


def pilaster_capital():
    w, h = PW, 120
    p = [poly([(2, 4), (158, 4), (158, 22), (2, 22)], True)]  # abacus
    p += [line(108 + i * 6, 6, 108 + i * 6, 20) for i in range(8)]  # hatching on the shaded side
    p.append("M6 22 C 50 30, 110 30, 154 22")  # channel between the volutes
    p.append("M34 40 C 64 56, 96 56, 126 40")
    for side, vx in ((-1, 26), (1, 134)):
        p.append(spiral(vx, 44, 22, 2.2, direction=side, n=90))
        p.append(spiral(vx, 44, 17, 2.0, direction=side, n=90))
    for i in range(4):  # eggs
        ex = 50 + i * 20
        p.append(f"M{ex - 7} 46 Q{ex} 64 {ex + 7} 46 Q{ex} 42 {ex - 7} 46Z")
    p.append(line(SHAFT_L - 4, 74, SHAFT_R + 4, 74))  # astragal with beads
    p += [f"M{x} 79a4 4 0 1 0 0.1 0" for x in range(SHAFT_L + 2, SHAFT_R, 9)]
    p.append(line(SHAFT_L - 4, 86, SHAFT_R + 4, 86))
    p += [line(SHAFT_L, 86, SHAFT_L, h), line(SHAFT_R, 86, SHAFT_R, h)]  # necking runs into the shaft
    for x in FLUTES:  # rounded flute tops
        p.append(f"M{x - 6} {h}L{x - 6} 104Q{x} 94 {x + 6} 104L{x + 6} {h}")
    return svg(w, h, p, stroke=1.7)


def pilaster_shaft():
    """One segment of fluted shaft. Only full-height verticals, so copies stacked in y join seamlessly."""
    w, h = PW, 200
    p = [line(SHAFT_L, 0, SHAFT_L, h), line(SHAFT_R, 0, SHAFT_R, h)]
    for x in FLUTES:
        p += _flute_pair(x, 0, h)
    p += [line(SHAFT_R - 3 - i * 3, 0, SHAFT_R - 3 - i * 3, h) for i in range(3)]  # shade on the right
    return svg(w, h, p, stroke=1.7)


def pilaster_base():
    w, h = PW, 110
    p = [line(SHAFT_L, 0, SHAFT_L, 30), line(SHAFT_R, 0, SHAFT_R, 30)]
    for x in FLUTES:  # rounded flute bottoms
        p.append(f"M{x - 6} 0L{x - 6} 16Q{x} 26 {x + 6} 16L{x + 6} 0")
    p.append(f"M{SHAFT_L - 4} 30 C {SHAFT_L - 10} 32, {SHAFT_L - 10} 46, {SHAFT_L - 4} 48 "
             f"L {SHAFT_R + 4} 48 C {SHAFT_R + 10} 46, {SHAFT_R + 10} 32, {SHAFT_R + 4} 30 Z")  # upper torus
    p.append(f"M{SHAFT_L} 54 C 50 60, 110 60, {SHAFT_R} 54")  # scotia
    p.append("M12 60 C 2 63, 2 82, 12 84 L 148 84 C 158 82, 158 63, 148 60 Z")  # lower torus
    p.append(poly([(2, 88), (158, 88), (158, 108), (2, 108)], True))  # plinth
    p += [line(108 + i * 6, 90, 108 + i * 6, 106) for i in range(8)]
    return svg(w, h, p, stroke=1.7)


def home_coin():
    """A single large aureus for the home banner's left edge."""
    return aureus()


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    pieces = {"temple": temple, "aureus": aureus, "coins": coins, "scales": scales,
              "aqueduct": aqueduct, "arch": triumphal_arch, "colosseum": colosseum,
              "pilaster-capital": pilaster_capital, "pilaster-shaft": pilaster_shaft, "pilaster-base": pilaster_base}
    for name, fn in pieces.items():
        s = fn()
        (OUT / f"{name}.svg").write_text(s)
        print(f"{name}.svg {len(s) // 1024} KB")
