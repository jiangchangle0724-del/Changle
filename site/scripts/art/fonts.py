"""The lettering on the toys: the site's own Unbounded at its heaviest, one outline per letter; Chinese in Noto (fonts-noto-cjk)."""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.join(HERE, "../../node_modules/@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2")
UNB = os.path.join(HERE, "out/unbounded-800.ttf")
CJK = "/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc"
SERIF = "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc"
# 趁热打铁's brush (Ma Shan Zheng, OFL): the few characters cast on its iron, from the game's own file
BRUSH = os.path.join(HERE, "out/strike-brush.ttf")

if not os.path.exists(UNB):
    from fontTools.ttLib import TTFont
    from fontTools.ttLib.removeOverlaps import removeOverlaps
    from fontTools.varLib.instancer import instantiateVariableFont

    f = instantiateVariableFont(TTFont(SOURCE), {"wght": 800})
    f.flavor = None
    # Blender fills crossing outlines even-odd: a 7 drawn as two overlapping strokes came out as a triangle
    removeOverlaps(f, ignoreErrors=True)
    os.makedirs(os.path.dirname(UNB), exist_ok=True)
    f.save(UNB)

if not os.path.exists(BRUSH):
    from fontTools.ttLib import TTFont
    from fontTools.ttLib.removeOverlaps import removeOverlaps

    f = TTFont(os.path.join(HERE, "../../src/party/strike/type/brush.woff2"))
    f.flavor = None
    removeOverlaps(f, ignoreErrors=True)
    os.makedirs(os.path.dirname(BRUSH), exist_ok=True)
    f.save(BRUSH)
