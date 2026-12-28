"""Draws the Aureus logo as plain outlines and writes them to src/lib/logo.json.

The letters come from Cinzel (SIL Open Font License, https://github.com/google/fonts/tree/main/ofl/cinzel).
Run from site/:  pip install fonttools skia-pathops
                 python scripts/logo.py path/to/Cinzel[wght].ttf && node scripts/icons.mjs && node scripts/social-cards.mjs

Three cuts of the mark, because one drawing cannot serve every size:
  full   28px and up: the A, the arc and the star
  small  20 to 32px:  heavier letter, wider gaps, no star
  tiny   16px:        letter and arc in one piece, no gaps
"""
import json
import sys
from pathlib import Path as File

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from pathops import LineCap, LineJoin, Path, PathOp, op


def font(weight):
    return instantiateVariableFont(TTFont(sys.argv[1]), {"wght": weight})


def glyph(f, name, x=0, bar=True):
    """One letter. bar=False leaves out the A's crossbar: the arc takes its place."""
    glyphs = f.getGlyphSet()
    rec = DecomposingRecordingPen(glyphs)
    glyphs[name].draw(rec)
    contours, now = [], []
    for step in rec.value:
        now.append(step)
        if step[0] == "closePath":
            contours.append(now)
            now = []
    if not bar:  # the crossbar is the only plain rectangle in the lower half of the letter
        contours = [c for c in contours if not (len(c) == 5 and max(p[1] for _, pts in c for p in pts) < 320)]
    path = Path()
    pen = TransformPen(path.getPen(), (1, 0, 0, 1, x, 0))
    for c in contours:
        for verb, pts in c:
            getattr(pen, verb)(*pts)
    path.simplify(fix_winding=True)
    return path


def curve(start, *segments):
    path = Path()
    pen = path.getPen()
    pen.moveTo(start)
    for s in segments:
        pen.curveTo(*s)
    pen.closePath()
    return path


def star(x, y, ry, rx, waist=0.14):
    a, b = rx * waist, ry * waist
    return curve(
        (x, y + ry),
        ((x + a, y + b), (x + a, y + b), (x + rx, y)),
        ((x + a, y - b), (x + a, y - b), (x, y - ry)),
        ((x - a, y - b), (x - a, y - b), (x - rx, y)),
        ((x - a, y + b), (x - a, y + b), (x, y + ry)),
    )


def grow(path, by):
    edge = Path(path)
    edge.stroke(2 * by, LineCap.ROUND_CAP, LineJoin.ROUND_JOIN, 4)
    edge.convertConicsToQuads()
    return op(path, edge, PathOp.UNION)


def join(*paths):
    whole = paths[0]
    for p in paths[1:]:
        whole = op(whole, p, PathOp.UNION)
    return whole


def cut(path, away):
    return op(path, away, PathOp.DIFFERENCE)


def svg(path):
    """Outline and box, with the corner moved to 0,0 and y pointing down as SVG wants."""
    x0, y0, x1, y1 = path.bounds
    pen = SVGPathPen(None, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip("."))
    path.draw(TransformPen(pen, (1, 0, 0, -1, -x0, y1)))
    return {"w": round(x1 - x0, 1), "h": round(y1 - y0, 1), "d": pen.getCommands()}


arc = curve((-80, 40), ((110, 300), (420, 440), (850, 430)), ((440, 370), (150, 220), (-80, 40)))
short_arc = curve((-50, 90), ((130, 310), (420, 445), (790, 440)), ((430, 360), (170, 230), (-50, 90)))
bold, heavy, semibold = font(700), font(800), font(600)

word, x = [], 0
for letter in "AUREUS":
    word.append(glyph(semibold, letter, x))
    x += semibold.getGlyphSet()[letter].width + 70

logo = {
    "full": svg(join(cut(glyph(bold, "A", bar=False), grow(arc, 20)), arc, star(700, 628, 105, 82))),
    "small": svg(join(cut(glyph(heavy, "A", bar=False), grow(short_arc, 30)), short_arc)),
    "tiny": svg(join(glyph(heavy, "A", bar=False), grow(short_arc, 6))),
    "word": svg(join(*word)),
}
File("src/lib/logo.json").write_text(json.dumps(logo, indent=2) + "\n")
