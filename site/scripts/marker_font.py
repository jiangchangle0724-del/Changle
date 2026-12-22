"""The marker pen 额头便利贴's notes are written with (src/party/postit/paper/): 霞鹜漫黑 LXGW Marker Gothic
(OFL 1.1, public/LICENSES or docs/LICENSES says so), cut down to what the game writes.

    pip install fonttools brotli
    python scripts/marker_font.py [LXGWMarkerGothic-Regular.ttf]

marker.woff2       every character in the decks (src/data/postit.ts), on the question cards
                   (src/data/postitQuestions.ts) and in this game's own screens
marker-more.woff2  the rest of the 3,755 everyday characters (GB 2312's first level), fetched by a phone
                   only when somebody writes one (its unicode-range is in paper/marker-more.css)

Run it again after adding a deck or a sentence the marker writes: a character that isn't in the cut
falls to the phone's own font, and tests/postit.test.ts says so."""
import glob, hashlib, os, re, sys, urllib.request

from fontTools import subset

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
GAME = os.path.join(SITE, "src/party/postit")
URL = "https://raw.githubusercontent.com/lxgw/LxgwMarkerGothic/main/fonts/ttf/LXGWMarkerGothic-Regular.ttf"

src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(SITE, "scripts/art/out/LXGWMarkerGothic-Regular.ttf")
if not os.path.exists(src):
    os.makedirs(os.path.dirname(src), exist_ok=True)
    urllib.request.urlretrieve(URL, src)
print(os.path.basename(src), hashlib.sha256(open(src, "rb").read()).hexdigest()[:16])

text = "".join(open(f, encoding="utf8").read() for f in [os.path.join(SITE, "src/data/postit.ts"), os.path.join(SITE, "src/data/postitQuestions.ts"), *glob.glob(GAME + "/**/*.ts*", recursive=True)])
used = {c for c in text if "\u3000" < c < "\u9fff" or "\uff00" <= c <= "\uffef"} | set(map(chr, [*range(0x20, 0x7F), *range(0xC0, 0x100)])) | set("·…—“”‘’✓×")
common = {bytes((r, c)).decode("gb2312", "ignore") for r in range(0xB0, 0xD8) for c in range(0xA1, 0xFF)} - {""}


def cut(chars, name):
    o = subset.Options()
    o.flavor, o.hinting, o.layout_features = "woff2", False, ["kern", "liga"]
    f = subset.load_font(src, o)
    have = set(f.getBestCmap())
    s = subset.Subsetter(o)
    s.populate(unicodes=[ord(c) for c in chars if ord(c) in have])
    s.subset(f)
    out = os.path.join(GAME, "paper", name)
    subset.save_font(f, out, o)
    got = sorted(ord(c) for c in chars if ord(c) in have)
    print(name, len(got), "characters", os.path.getsize(out) // 1024, "KB", "missing:", "".join(sorted(c for c in chars if ord(c) not in have)))
    return got


def ranges(points):
    out, a = [], None
    for p in points:
        if a is not None and p == b + 1:
            b = p
            continue
        if a is not None:
            out.append((a, b))
        a = b = p
    out.append((a, b))
    return ", ".join(f"U+{a:x}" if a == b else f"U+{a:x}-{b:x}" for a, b in out)


first = cut(used, "marker.woff2")
rest = cut(common - used, "marker-more.woff2")
with open(os.path.join(GAME, "paper/marker.css"), "w") as f:
    f.write(f'''/* Written by scripts/marker_font.py. The marker pen the notes are written with. */
@font-face {{
  font-family: "Changle Marker";
  src: url("./marker.woff2") format("woff2");
  font-display: swap;
  unicode-range: {ranges(first)};
}}
''')
with open(os.path.join(GAME, "paper/marker-more.css"), "w") as f:
    f.write(f'''/* Written by scripts/marker_font.py. The everyday characters the decks don't use, for what people write themselves. */
@font-face {{
  font-family: "Changle Marker";
  src: url("./marker-more.woff2") format("woff2");
  font-display: swap;
  unicode-range: {ranges(rest)};
}}
''')
