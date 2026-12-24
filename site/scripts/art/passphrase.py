"""接头暗号's own pictures (docs/ART.md): who is behind a word. Three agents a team, two civilians, the assassin.

    python passphrase.py                 every one, into site/public/art/v1/passphrase
    python passphrase.py red1 killer     some of them
    python passphrase.py --draft red1    small and quick, into scripts/art/out only
"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image
from kit import *
from models import sdf_mesh, sd_box, sd_cap, sd_ell, smin, smax, fedora, headphones, W, INK
import numpy as np

OUT, ART = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/v1/passphrase")
COAT = dict(red=("#ff4a3d", "#c91f1b"), blue=("#2fa8ff", "#1261d6"))
GOLD = lambda: mat("gold", "gold", rough=0.18, metal=0.85, coat=0.5, sss=0)


def trench(color, dark, buttons=True):
    """a coat with its collar up, over the mascot's own body"""
    m = mat("coat", color, rough=0.48, coat=0.25, sss=0.05); d = mat("coatd", dark, rough=0.5, coat=0.2, sss=0.03)
    def shell(X, Y, Z):
        out = sd_box(X, Y, Z, (0, 0, 0.58), (0.65, 0.58, 0.60), 0.38)
        # open at the neck in front, up to the ears behind
        front = np.clip(-Y / 0.5, 0, 1); top = 0.56 - 0.26 * front * np.clip(1 - np.abs(X) / 0.30, 0, 1) + 0.12 * (1 - front)
        return smax(smax(out, Z - top, 0.05), 0.03 - Z, 0.04)
    sdf_mesh(shell, (-0.72, -0.66, -0.02), (0.72, 0.66, 0.80), 150, m)
    for s in (-1, 1):  # lapels, the collar's two points
        shape([(0.0, -0.13), (s * 0.30, 0.17), (s * 0.40, 0.03), (s * 0.24, -0.06), (s * 0.06, -0.25)][:: s], 0.045, 0.018, (0, -0.565, 0.42), (84, 0, 0), d)
    torus(0.60, 0.050, (0, 0, 0.235), m=d).scale = (1.05, 0.94, 1)
    box((0.17, 0.05, 0.13), (0.05, -0.595, 0.235), r=0.02, m=GOLD())
    if buttons:
        for s in (-1, 1): ball(0.030, (s * 0.12, -0.585, 0.12), (1, 0.5, 1), GOLD(), 24)


def arm(pts, color): tube(pts, 0.10, mat("coat", color, rough=0.48, coat=0.25, sss=0.05), bez=True); ball(0.095, pts[-1], m=mat("hand", "#fbf8ff", rough=0.34, coat=0.55, sss=0.2))


def specs(col="#120d28"):
    m = mat("lens", col, rough=0.05, coat=1, sss=0, spec=0.9)
    for s in (-1, 1): shape(rrect(0.37, 0.25, 0.10), 0.06, 0.02, (s * 0.235, -0.555, 0.645), (90, 0, s * 6), m)
    capsule((-0.08, -0.575, 0.70), (0.08, -0.575, 0.70), 0.026, m)
    for s in (-1, 1): shape([(-0.10, 0.045), (-0.045, 0.045), (-0.115, -0.05), (-0.17, -0.05)], 0.006, 0.001, (s * 0.235 + 0.02, -0.592, 0.67), (90, 0, s * 6), mat("shine", "#d8ceff", rough=0.3, emit=0.8))


def agent(team, kind):
    color, dark = COAT[team]
    dumpling((0, 0, 0), 1.0, arms="none", pip=kind != 0, look=(0.5, 0) if kind == 0 else (0, 0), mood="smile" if kind != 2 else "blink")
    trench(color, dark)
    if kind == 0:  # the hat, and a case
        h = fedora(dark, "#fff0c8"); h.location = (0, 0.02, 1.04); h.rotation_euler = (math.radians(-8), math.radians(7), 0)
        arm([(-0.58, -0.05, 0.44), (-0.80, -0.12, 0.40), (-0.78, -0.24, 0.30)], color); arm([(0.58, -0.05, 0.44), (0.80, -0.12, 0.36), (0.80, -0.30, 0.34)], color)
        lea = mat("case", "#8a4b2a", rough=0.35, coat=0.6); box((0.46, 0.17, 0.32), (0.80, -0.34, 0.12), r=0.05, m=lea); tube([(0.70, -0.34, 0.28), (0.72, -0.34, 0.37), (0.88, -0.34, 0.37), (0.90, -0.34, 0.28)], 0.022, lea, bez=True)
        for x in (0.68, 0.92): box((0.05, 0.04, 0.07), (x, -0.43, 0.18), r=0.01, m=GOLD())
    elif kind == 1:  # dark glasses and a radio
        specs(); arm([(-0.58, -0.05, 0.44), (-0.78, -0.10, 0.34), (-0.70, -0.28, 0.26)], color); arm([(0.58, -0.05, 0.46), (0.88, -0.12, 0.52), (0.74, -0.34, 0.70)], color)
        k = mat("radio", "#221b44", rough=0.3, coat=0.8); box((0.19, 0.13, 0.36), (0.72, -0.42, 0.84), (0, -10, 0), 0.04, k); capsule((0.70, -0.40, 1.02), (0.62, -0.40, 1.32), 0.022, k); ball(0.036, (0.62, -0.40, 1.33), m=mat("tip", "lemon", rough=0.2, emit=1.0))
        box((0.12, 0.02, 0.09), (0.735, -0.495, 0.92), (0, -10, 0), 0.01, mat("scr", "mint", rough=0.2, emit=1.0))
    else:  # a beret, and the paper with two holes in it
        def f(X, Y, Z): return smin(sd_ell(X, Y, Z, (0.10, 0, 0.10), (0.60, 0.54, 0.17)), sd_cap(X, Y, Z, (0.08, 0, 0.22), (0.12, 0, 0.36), 0.035), 0.05)
        sdf_mesh(f, (-0.6, -0.65, -0.12), (0.8, 0.65, 0.48), 120, mat("beret", dark, rough=0.6, coat=0.15), (0, 0.02, 1.08), (-6, 12, 0))
        arm([(-0.58, -0.05, 0.44), (-0.80, -0.20, 0.40), (-0.56, -0.62, 0.34)], color); arm([(0.58, -0.05, 0.44), (0.80, -0.20, 0.40), (0.56, -0.62, 0.34)], color)
        p = mat("news", "#fff6df", rough=0.7, coat=0.05); t = mat("ink2", "#6b6480", rough=0.8, coat=0)
        for s in (-1, 1): box((0.50, 0.025, 0.42), (s * 0.24, -0.70, 0.25), (-8, 0, s * 10), 0.008, p)
        for s in (-1, 1):
            box((0.38, 0.01, 0.055), (s * 0.24, -0.735, 0.38), (-8, 0, s * 10), 0.004, t)
            for i in range(3): box((0.38, 0.01, 0.022), (s * 0.24, -0.728 + 0.008 * i, 0.29 - 0.065 * i), (-8, 0, s * 10), 0.004, t)


def civil(kind):
    skin = "#f2e6d3" if kind == 0 else "#eadff2"
    dumpling((0, 0, 0), 1.0, color=skin, arms="wave" if kind == 0 else "none", mood="happy" if kind == 0 else "wow")
    if kind == 0:  # out for a walk, scarf on
        w = mat("wool", "#c9a66b", rough=0.85, coat=0, sss=0.1); torus(0.52, 0.10, (0, 0, 0.30), m=w).scale = (1.12, 1.0, 1); box((0.20, 0.08, 0.34), (0.30, -0.60, 0.14), (4, -8, 0), 0.035, w)
        def hat(X, Y, Z): return smax(sd_ell(X, Y, Z, (0, 0, 0), (0.50, 0.46, 0.40)), -Z, 0.05)
        sdf_mesh(hat, (-0.6, -0.6, -0.06), (0.6, 0.6, 0.5), 100, mat("bean", "#a98bd0", rough=0.85, coat=0), (0, 0.02, 1.04)); torus(0.45, 0.075, (0, 0.02, 1.07), m=mat("beanr", "#8a6cb8", rough=0.85, coat=0)); ball(0.12, (0, 0.02, 1.48), m=mat("pom", "#fff6e6", rough=0.9, coat=0))
    else:  # a coffee, and nothing to do with any of this
        s = mat("skin2", skin, rough=0.34, coat=0.55, sss=0.2); tube([(0.55, -0.05, 0.50), (0.76, -0.25, 0.44), (0.52, -0.60, 0.44)], 0.085, s, bez=True); tube([(-0.55, -0.02, 0.56), (-0.74, -0.08, 0.42), (-0.74, -0.14, 0.28)], 0.085, s, bez=True)
        cyl(0.13, 0.30, (0.44, -0.70, 0.46), (6, 0, 0), 0.02, mat("cup", "#fffaf0", rough=0.4, coat=0.4), r2=0.155); cyl(0.165, 0.05, (0.44, -0.72, 0.63), (6, 0, 0), 0.015, mat("lidc", "#6d678f", rough=0.3)); cyl(0.15, 0.13, (0.44, -0.70, 0.45), (6, 0, 0), 0.01, mat("slv", "#b98a55", rough=0.8, coat=0))
        def cap(X, Y, Z): return smin(smax(sd_ell(X, Y, Z, (0, 0, 0), (0.52, 0.48, 0.34)), -Z, 0.05), sd_ell(X, Y, Z, (0, -0.52, 0.03), (0.40, 0.34, 0.045)), 0.05)
        sdf_mesh(cap, (-0.6, -0.95, -0.08), (0.6, 0.6, 0.45), 110, mat("cap", "#d9b26a", rough=0.6, coat=0.15), (0, 0.02, 1.02), (-4, -8, 14))


def killer():
    """all black, a hood, two red eyes"""
    dark = mat("dk", "#1a1430", rough=0.35, coat=0.6, sss=0.02); hood = mat("hood", "#2b2150", rough=0.6, coat=0.15, sss=0)
    box((1.18, 1.04, 1.12), (0, 0, 0.58), r=0.36, m=dark, seg=14)
    for s in (-1, 1): ball(0.15, (s * 0.26, -0.10, 0.06), (1, 1.25, 0.55), dark)
    def f(X, Y, Z):
        out = sd_box(X, Y, Z, (0, 0.03, 0.62), (0.70, 0.62, 0.70), 0.42); tip = sd_cap(X, Y, Z, (0, 0.10, 1.20), (0.10, 0.34, 1.62), 0.26, 0.05); d = smin(out, tip, 0.22)
        hole = sd_ell(X, Y, Z, (0, -0.62, 0.66), (0.50, 0.46, 0.38)); d = smax(d, -hole, 0.06)
        slit = smax(np.abs(X) - 0.05 - 0.16 * np.clip(0.4 - Z, 0, 1), np.maximum(Y + 0.35, Z - 0.42), 0.03); return smax(smax(d, -slit, 0.03), 0.02 - Z, 0.03)
    sdf_mesh(f, (-0.85, -0.75, -0.02), (0.85, 0.80, 1.75), 170, hood)
    e = mat("eye", "#ff2338", rough=0.2, emit=2.2)
    for s in (-1, 1): shape([(s * x, z) for x, z in ((-0.11, -0.045), (0.11, 0.075), (0.10, -0.03), (0.0, -0.075))][:: s], 0.03, 0.012, (s * 0.21, -0.535, 0.66), (90, 0, 0), e)


# name: what; all of them looked at from the same place
SHOTS = {f"{t}{k + 1}": (lambda t=t, k=k: agent(t, k)) for t in COAT for k in range(3)}
SHOTS |= dict(civil1=lambda: civil(0), civil2=lambda: civil(1), killer=killer)

if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args
    os.makedirs(OUT, exist_ok=True); os.makedirs(ART, exist_ok=True)
    for name in [a for a in args if not a.startswith("--")] or list(SHOTS):
        start = time.time(); big, small = (900, 640) if name == "killer" else (480, 288)
        reset(); studio(rimA="#ff2338" if name == "killer" else "pink"); bounce(color="#8f86c8"); SHOTS[name](); camera(20, 2.28, (0, 0, 0.72 if name != "killer" else 0.80))
        png = f"{OUT}/passphrase-{name}.png"; render(png, big // 2 if draft else big, 16 if draft else 48)
        if not draft: Image.open(png).convert("RGBA").resize((small, small), Image.LANCZOS).save(f"{ART}/{name}.webp", "WEBP", quality=80, alpha_quality=84, method=6)
        print("drew", name, round(time.time() - start), "s", flush=True)
