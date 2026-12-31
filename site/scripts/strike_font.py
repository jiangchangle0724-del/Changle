"""
趁热打铁's brush font: Ma Shan Zheng (OFL), cut down to the letters the game casts in metal (BIG and TITLE in
src/party/strike/say.ts, and what is cast into the pucks: stage.ts, `glyph`). Run after changing any of them:

    npm i --no-save @fontsource/ma-shan-zheng@5 && python3 scripts/strike_font.py

Needs fonttools and brotli. Writes src/party/strike/type/brush.woff2 (10 KB) and says which letters are missing.
"""
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

from fontTools.merge import Merger
from fontTools.ttLib import TTFont

SITE = Path(__file__).resolve().parent.parent
FONT = SITE / "node_modules/@fontsource/ma-shan-zheng"
OUT = SITE / "src/party/strike/type/brush.woff2"

say = (SITE / "src/party/strike/say.ts").read_text(encoding="utf8")
stage = (SITE / "src/party/strike/stage.ts").read_text(encoding="utf8")
parts = [re.search(r"BIG:.*?\n};", say, re.S), re.search(r"TITLE:.*?;\n", say, re.S)]
wanted = {c for p in parts if p for c in p[0] if ord(c) > 0x2E7F}
wanted |= {c for q in re.findall(r'glyph\(x, "(.)"', stage) + re.findall(r'\[\.\.\."(.+?)"\]', stage) for c in q}

# the font comes in slices: those that hold our letters are cut down and joined
css = (FONT / "index.css").read_text(encoding="utf8")
with tempfile.TemporaryDirectory() as tmp:
    cut = []
    for block in re.findall(r"@font-face\s*{(.*?)}", css, re.S):
        file = re.search(r"files/([^)]+?\.woff2)", block)
        spans = re.search(r"unicode-range:\s*([^;]+);", block)
        if not file or not spans:
            continue
        ranges = [(int(a, 16), int(b or a, 16)) for a, b in re.findall(r"U\+([0-9a-fA-F]+)(?:-([0-9a-fA-F]+))?", spans[1])]
        if not any(a <= ord(c) <= b for c in wanted for a, b in ranges):
            continue
        out = Path(tmp) / f"{len(cut)}.ttf"
        subprocess.run([sys.executable, "-m", "fontTools.subset", str(FONT / "files" / file[1]), "--text=" + "".join(sorted(wanted)), f"--output-file={out}", "--notdef-outline", "--layout-features=", "--no-hinting"], check=True)
        if len(TTFont(out).getGlyphOrder()) > 1:
            cut.append(str(out))
    font = Merger().merge(cut)
    font.flavor = "woff2"
    font.save(OUT)
have = set(TTFont(OUT).getBestCmap())
print(f"{OUT.relative_to(SITE)}: {os.path.getsize(OUT)} bytes, {len(wanted)} letters, missing: {''.join(c for c in sorted(wanted) if ord(c) not in have) or 'none'}")
