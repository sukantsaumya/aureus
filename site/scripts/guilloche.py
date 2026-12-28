"""Draw the guilloche line patterns in public/motifs/ (the fine engraved lines of a bond certificate).

  band.svg     a chain of crossing waves that tiles sideways: certificate bands and the footer edge
  rosette.svg  the round engraved medallion behind a page heading on wide screens

Both are used as CSS masks, so the page gives them their colour.
Run: python3 scripts/guilloche.py
"""
import math
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public" / "motifs"


def path(points, close=False):
    return "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in points) + ("Z" if close else "")


def braid(length, centre, amp, period, lines, step=2.0):
    """Sine waves of one period, each shifted a little: together they read as an engraved braid."""
    n = int(length / step)
    out = []
    for i in range(lines):
        shift = 2 * math.pi * i / lines
        out.append(path([(k * step, centre + amp * math.sin(2 * math.pi * k * step / period + shift)) for k in range(n + 1)]))
    return "".join(out)


def rosette(radius, lobes, turns, depth, samples=30):
    """One wavy ring, repeated at small turns. Returns SVG elements centred on 0,0."""
    pts = []
    total = lobes * samples
    for k in range(total):
        a = 2 * math.pi * k / total
        r = radius * (1 - depth + depth * math.cos(lobes * a))
        pts.append((r * math.cos(a), r * math.sin(a)))
    d = path(pts, close=True)
    name = f"r{round(radius * 10)}"
    copies = "".join(f'<use href="#{name}" transform="rotate({360 / lobes / turns * t:.3f})"/>' for t in range(1, turns))
    return f'<path id="{name}" d="{d}"/>{copies}'


def svg(w, h, body, stroke="#000", width=0.7):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
            f'<g fill="none" stroke="{stroke}" stroke-width="{width}">{body}</g></svg>\n')


OUT.mkdir(parents=True, exist_ok=True)
(OUT / "band.svg").write_text(svg(80, 12, f'<path d="{braid(80, 6, 4.8, 40, 2, 2)}"/><path d="{braid(80, 6, 2.2, 40, 2, 2)}"/>', width=0.9))
(OUT / "rosette.svg").write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-200 -200 400 400"><g fill="none" stroke="#000" stroke-width="0.8">'
    + rosette(198, 24, 5, 0.09, 24) + rosette(160, 12, 9, 0.24, 36) + rosette(82, 8, 7, 0.34, 32) + rosette(26, 6, 4, 0.4, 20)
    + "</g></svg>\n")
