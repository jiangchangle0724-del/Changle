#!/usr/bin/env python3
"""The game's name as outlines, drawn from its own fonts (src/client/fonts): src/client/art/logo.json, for
the page's first picture (boot.html, before any font is here), the lobby and the big screen.
    pip install fonttools brotli && python3 scripts/logo.py        (only when the name or a font changes)"""
import json
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path
from fontTools.ttLib import TTFont

FONTS = "src/client/fonts/"


def draw(font, lines, size, track, leading=0.0):
    """The lines, centred on each other, with their top left at 0, 0."""
    f = TTFont(FONTS + font)
    glyphs, cmap, k = f.getGlyphSet(), f.getBestCmap(), size / f["head"].unitsPerEm
    num = lambda v: ("%.1f" % v).rstrip("0").rstrip(".") if abs(v) > 0.04 else "0"

    def run(text, x, y, pen_num):
        out = []
        for ch in text:
            name = cmap[ord(ch)]
            pen = SVGPathPen(glyphs, ntos=pen_num)
            glyphs[name].draw(TransformPen(pen, (k, 0, 0, -k, x, y)))
            out.append(pen.getCommands())
            x += f["hmtx"][name][0] * k + track
        return "".join(out)

    def box(d):
        pen = BoundsPen(None)
        parse_path(d, pen)
        return pen.bounds

    boxes = [box(run(t, 0, i * leading, repr)) for i, t in enumerate(lines)]
    wide = max(b[2] - b[0] for b in boxes)
    top, foot = min(b[1] for b in boxes), max(b[3] for b in boxes)
    d = "".join(run(t, -b[0] + (wide - (b[2] - b[0])) / 2, i * leading - top, num) for i, (t, b) in enumerate(zip(lines, boxes)))
    return {"d": d, "w": round(wide, 1), "h": round(foot - top, 1)}


logo = {
    # (each name big, for its own readers; and the English one small on one line, for under the Chinese)
    "zh": draw("zcool.woff2", ["到此一游"], 100, 4),
    "en": draw("bigshoulders.woff2", ["Been There,", "Bought That"], 100, 1, 96),
    "enSmall": draw("bigshoulders.woff2", ["Been There, Bought That"], 34, 0.8),
}
with open("src/client/art/logo.json", "w") as out:
    json.dump(logo, out)
    out.write("\n")
print({k: (v["w"], v["h"], len(v["d"])) for k, v in logo.items()})
