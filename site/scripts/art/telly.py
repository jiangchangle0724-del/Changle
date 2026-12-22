"""The TV a table goes up on (online/TvSet.tsx): its screen is left dark, the page puts what the TV shows in it.

    python telly.py            art/v1/tv/set.webp          python telly.py --draft [colour]   small and quick, into out/

The camera is level enough, and has no perspective, so the screen is an exact rectangle in the picture (SCREEN, printed as shares of it)."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from kit import *
from PIL import Image

W, H, Z = 2.10, 2.10 * 9 / 16, 1.12          # the glass, and how high its middle is
PITCH, ORTHO, TARGET = 9, 2.86, (0, 0, 1.13)


def telly(body="#fbf8ff", feet="pink", tips=("pink", "aqua")):
    b = mat("tvb", body, rough=0.2, coat=1.0, sss=0.12); dark = mat("tvd", "#120e2a", rough=0.32, coat=0.6, sss=0)
    glass = mat("tvg", "#0b0820", rough=0.12, coat=1.0, sss=0); leg = mat("tvl", feet, rough=0.22, coat=1.0); met = mat("tvm", "gold", rough=0.18, metal=0.85, coat=0.5, sss=0)
    box((W + 0.44, 0.62, H + 0.44), (0, 0.30, Z), r=0.24, m=b, seg=14)
    box((W + 0.15, 0.10, H + 0.15), (0, 0.00, Z), r=0.045, m=dark)
    box((W + 0.02, 0.10, H + 0.02), (0, -0.012, Z), r=0.03, m=glass)
    for x in (-1, 1):
        capsule((x * 0.66, 0.20, Z - H / 2 - 0.18), (x * 0.88, 0.02, 0.10), 0.085, leg); ball(0.105, (x * 0.89, 0.01, 0.10), (1, 1, 0.92), leg)
        capsule((x * 0.07, 0.34, Z + H / 2 + 0.20), (x * 0.40, 0.34, Z + H / 2 + 0.56), 0.022, met); ball(0.072, (x * 0.42, 0.34, Z + H / 2 + 0.58), m=mat(f"tip{x}", tips[x > 0], rough=0.18, coat=1.0))
    ball(0.17, (0, 0.34, Z + H / 2 + 0.17), (1.5, 1, 0.55), leg)
    ball(0.026, (W / 2 - 0.02, -0.03, Z - H / 2 - 0.115), m=mat("on", "mint", rough=0.2, coat=1, emit=2.2))


if __name__ == "__main__":
    draft = "--draft" in sys.argv; names = [a for a in sys.argv[1:] if not a.startswith("--")]
    os.makedirs(f"{HERE}/out", exist_ok=True)
    reset(); studio(); telly(*names[:2]); bounce(); light("AREA", (0.4, -6.0, 2.0), (0, 0, 1.0), 90, "#ffffff", 4.0); camera(PITCH, ORTHO, TARGET)
    png = f"{HERE}/out/telly.png"; res = 360 if draft else 960; render(png, res, 20 if draft else 72)
    im = Image.open(png).convert("RGBA"); box_ = im.getbbox(); pad = round(res * 0.01)
    x0, y0, x1, y1 = max(0, box_[0] - pad), max(0, box_[1] - pad), min(res, box_[2] + pad), min(res, box_[3] + pad)
    im = im.crop((x0, y0, x1, y1)); im.save(png)
    # where the glass is, as shares of the picture (TvSet.tsx, tv-set.css)
    k = res / ORTHO; c = math.cos(math.radians(PITCH)); s = math.sin(math.radians(PITCH))
    cy = res / 2 - ((Z - TARGET[2]) * c + (-0.062) * s) * k
    l, r, t, b = res / 2 - W / 2 * k - x0, res / 2 + W / 2 * k - x0, cy - H * c / 2 * k - y0, cy + H * c / 2 * k - y0
    print("size", im.size, "left %.4f top %.4f width %.4f height %.4f" % (l / im.width, t / im.height, (r - l) / im.width, (b - t) / im.height))
    if not draft:
        out = os.path.join(HERE, "../../public/art/v1/tv/set.webp"); w = 720; im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(out, "WEBP", quality=82, alpha_quality=84, method=6); print(out, os.path.getsize(out))
