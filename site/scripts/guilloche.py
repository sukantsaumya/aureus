"""Draw the guilloche line patterns in public/motifs/ (the fine engraved lines of a bond certificate).

  band.svg         a braided ribbon that tiles sideways: header edge, footer edge, dividers. Used as a CSS mask.
  field.svg        wide, quiet waves that tile both ways: the underprint on coupons. Used as a CSS mask.
  rosette.svg      the round engraved medallion behind a certificate. Used as a CSS mask.
  frame-light.svg  the certificate border, for border-image. A border image can't be tinted by CSS, so it is
  frame-dark.svg   drawn once per theme: keep INK in step with --engrave in global.css.

Run: python3 scripts/guilloche.py
"""
import math
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public" / "motifs"
INK = {"light": "#1d5a45", "dark": "#7fb79b"}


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


def frame(ink):
    corner, tile = 40, 96
    size = corner * 2 + tile
    edge = f'<path d="{braid(tile, 0, 9, 48, 6, 3)}"/><path d="{braid(tile, 0, 4, 24, 2, 2)}"/>'
    rules = "".join(f'<rect x="{i}" y="{i}" width="{size - 2 * i}" height="{size - 2 * i}" stroke-width="{w}"/>'
                    for i, w in ((2, 2.6), (6.5, 0.9), (33.5, 0.9), (37.5, 1.6)))
    sides = f'<g id="e" transform="translate({corner} 20)">{edge}</g>' + "".join(
        f'<use href="#e" transform="{t}"/>' for t in
        (f"translate(0 {size - 40})", "translate(40 0) rotate(90)", f"translate({size} 0) rotate(90)"))
    medal = rosette(12.5, 8, 3, 0.22, 12) + rosette(6.5, 6, 2, 0.3, 10)
    corners = f'<g id="c"><g transform="translate(20 20)"><rect x="-13.5" y="-13.5" width="27" height="27"/>{medal}</g></g>' + "".join(
        f'<use href="#c" x="{x}" y="{y}"/>' for x, y in ((size - 40, 0), (0, size - 40), (size - 40, size - 40)))
    return svg(size, size, rules + sides + corners, ink, 0.9)


OUT.mkdir(parents=True, exist_ok=True)
(OUT / "band.svg").write_text(svg(96, 12, f'<path d="{braid(96, 6, 4.6, 48, 6, 2)}"/><path d="{braid(96, 6, 2, 24, 2, 2)}"/>', width=0.8))
(OUT / "field.svg").write_text(svg(160, 40, "".join(
    f'<path d="{braid(160, y, 7, 160, 1, 5)}"/>' for y in range(-10, 51, 5)), width=0.6))
(OUT / "rosette.svg").write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-200 -200 400 400"><g fill="none" stroke="#000" stroke-width="0.8">'
    + rosette(198, 24, 5, 0.09, 24) + rosette(160, 12, 9, 0.24, 36) + rosette(82, 8, 7, 0.34, 32) + rosette(26, 6, 4, 0.4, 20)
    + "</g></svg>\n")
for theme, ink in INK.items():
    (OUT / f"frame-{theme}.svg").write_text(frame(ink))
