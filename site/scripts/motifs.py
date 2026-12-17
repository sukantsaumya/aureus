"""Generate the engraved (guilloche) page motifs in public/motifs/.

Each SVG is used as a CSS mask, so stroke colour is irrelevant: the page tints it.
The soft fade at the edges is baked into each file. Run: python3 scripts/motifs.py
"""
import math
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public" / "motifs"


def poly(pts):
    return "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in pts)


def svg(w, h, paths, closed=True, stroke=0.9, extra=""):
    z = "Z" if closed else ""
    body = "".join(f'<path d="{p}{z}"/>' for p in paths) + extra
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">'
        '<defs><radialGradient id="f"><stop offset="0.45" stop-color="#fff"/>'
        '<stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
        f'<mask id="m"><rect width="{w}" height="{h}" fill="url(#f)"/></mask></defs>'
        f'<g mask="url(#m)" fill="none" stroke="#000" stroke-width="{stroke}" stroke-linejoin="round">{body}</g></svg>'
    )


def ring(c, R0, A, N, lines, pts, step, swell=0.0, M=0):
    out = []
    for j in range(lines):
        ph = j * step
        p = []
        for i in range(pts + 1):
            t = 2 * math.pi * i / pts
            r = R0 + A * math.sin(N * t + ph) + (swell * math.cos(M * t) if M else 0)
            p.append((c + r * math.cos(t), c + r * math.sin(t)))
        out.append(poly(p))
    return out


def rosette():  # Start here: an open, simple rosette
    return svg(1000, 1000, ring(500, 400, 50, 14, 12, 280, 0.045) + ring(500, 230, 40, 10, 12, 220, 0.06))


def gold():  # Gold bonds: a denser, petalled medallion
    return svg(1000, 1000,
               ring(500, 430, 30, 30, 14, 300, 0.02)
               + ring(500, 320, 52, 20, 14, 240, 0.034, 12, 5)
               + ring(500, 190, 44, 14, 14, 220, 0.05)
               + ring(500, 80, 30, 9, 10, 150, 0.07))


def seal():  # Check a price: a certificate seal with a scalloped edge and hatched band
    c, paths = 500, []
    for j in range(10):  # scalloped outer edge
        R = 380 + j * 7
        paths.append(poly([(c + (R + 26 * abs(math.sin(24 * t))) * math.cos(t), c + (R + 26 * abs(math.sin(24 * t))) * math.sin(t))
                           for t in (2 * math.pi * i / 480 for i in range(481))]))
    for R in (300, 308, 360, 368):  # double rules framing the hatched band
        paths.append(poly([(c + R * math.cos(t), c + R * math.sin(t)) for t in (2 * math.pi * i / 180 for i in range(181))]))
    hatch = "".join(
        f'<path d="M{c + 312 * math.cos(a):.1f} {c + 312 * math.sin(a):.1f}L{c + 356 * math.cos(a + 0.05):.1f} {c + 356 * math.sin(a + 0.05):.1f}"/>'
        for a in (2 * math.pi * k / 144 for k in range(144)))
    return svg(1000, 1000, paths + ring(c, 200, 46, 12, 14, 240, 0.05) + ring(c, 90, 30, 8, 10, 150, 0.08), extra=hatch)


def curve():  # Today's rates: a woven band that rises like a yield curve
    w, h, paths = 1600, 800, []
    for j in range(22):
        ph = j * 0.29
        pts = []
        for i in range(321):
            x = w * i / 320
            u = x / w
            base = h * 0.78 - h * 0.5 * math.log1p(6 * u) / math.log1p(6)  # steep then flattening, like a normal curve
            pts.append((x, base + 26 * math.sin(14 * math.pi * u + ph) + 10 * math.sin(5 * math.pi * u - ph)))
        paths.append(poly(pts))
    return svg(w, h, paths, closed=False)


def wave():  # News: a banknote border band
    w, h, paths = 1600, 700, []
    for j in range(24):
        ph = j * 2 * math.pi / 24
        pts = []
        for i in range(361):
            x = w * i / 360
            u = x / w
            env = 0.6 + 0.4 * math.sin(2 * math.pi * u)
            pts.append((x, h / 2 + 150 * env * math.sin(10 * math.pi * u + ph) + 40 * math.sin(3 * math.pi * u)))
        paths.append(poly(pts))
    return svg(w, h, paths, closed=False)


def lattice():  # Bond types: a row of interlocking engraved rings, one per kind of bond, side by side
    w, h, paths = 1600, 800, []
    for k, cx in enumerate(range(200, 1600, 300)):
        cy = 400 + (60 if k % 2 else -60)
        for j in range(7):
            ph = j * 0.08
            pts = []
            for i in range(169):
                t = 2 * math.pi * i / 168
                r = 190 + 22 * math.sin(12 * t + ph * 30) + j * 5
                pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
            paths.append(poly(pts))
    return svg(w, h, paths)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, fn in {"rosette": rosette, "gold": gold, "seal": seal, "curve": curve, "wave": wave, "lattice": lattice}.items():
        s = fn()
        (OUT / f"{name}.svg").write_text(s)
        print(f"{name}.svg {len(s) // 1024} KB")
