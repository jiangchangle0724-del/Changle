"""憋住别笑's own pictures (docs/ART.md): 团子 keeping a straight face, straining, gone, and as the stone face; the phone
stood up as the judge.

    python crack.py                 every one, into site/public/art/v1/crack
    python crack.py calm stone      some of them
    python crack.py --draft phone   small and quick, into scripts/art/out only
"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image
from kit import *

OUT, ART = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/v1/crack")


def head(mood, skin="#fbf8ff", loc=(0, 0, 0), rot=(0, 0, 0), k=1.0, arms="none", stone=False):
    """团子 with one of this game's own faces: straight (a flat line), strain (cheeks full, lips pressed, eyes shut tight), roar (laughing with everything it has)"""
    with Collect() as c:
        rock = mat("rock", "#a9a6c4", rough=0.82, coat=0.0, sss=0)
        s = rock if stone else mat("skin", skin, rough=0.34, coat=0.55, sss=0.22)
        ink = mat("carve", "#4a466e", rough=0.9, coat=0, sss=0) if stone else mat("ink", "ink", rough=0.25, coat=1.0, sss=0)
        blush = mat("blush", "#8f8bb0" if stone else "#ff7fae" if mood != "straight" else "#ff9cc5", rough=0.5, coat=0.0 if stone else 0.2)
        box((1.18, 1.04, 1.12), (0, 0, 0.58), r=0.36, m=s, seg=14)
        y = -0.50
        for sx in (-1, 1):
            ex = sx * 0.25
            if mood == "straight":
                ball(0.085, (ex, y, 0.60), (1, 0.45, 1.05), ink)
                if not stone: ball(0.028, (ex - 0.025, y - 0.036, 0.64), (1, 0.6, 1), mat("glint", "white", rough=0.1, emit=0.6))
                # (the lids half down, and level: it takes this very seriously)
                tube([(ex - 0.115, y - 0.012, 0.685), (ex + 0.115, y - 0.012, 0.685)], 0.022, ink)
                ball(0.10, (sx * 0.42, y + 0.02, 0.43), (1.15, 0.28, 0.66), blush)
            elif mood == "strain":
                tube([(ex + sx * 0.08, y - 0.012, 0.70), (ex - sx * 0.05, y - 0.014, 0.62), (ex + sx * 0.08, y - 0.012, 0.55)], 0.024, ink)
                ball(0.21, (sx * 0.36, y + 0.07, 0.38), (1.0, 0.72, 0.86), s)
                ball(0.13, (sx * 0.39, y - 0.065, 0.39), (1.15, 0.28, 0.8), blush)
            else:
                tube([(ex - 0.10, y - 0.01, 0.62), (ex, y - 0.014, 0.735), (ex + 0.10, y - 0.01, 0.62)], 0.027, ink, bez=True)
                ball(0.11, (sx * 0.43, y + 0.02, 0.44), (1.15, 0.28, 0.66), blush)
                t = mat("tear", "#6fd8ff", rough=0.04, coat=1, sss=0.1)
                ball(0.075, (sx * 0.50, y - 0.01, 0.60), (0.8, 0.6, 1.2), t); ball(0.05, (sx * 0.70, y + 0.02, 0.70), (0.9, 0.7, 1.1), t)
        if mood == "straight": tube([(-0.13, y - 0.008, 0.40), (0.13, y - 0.008, 0.40)], 0.023, ink)
        elif mood == "strain": tube([(-0.07, y - 0.012, 0.385), (-0.035, y - 0.014, 0.41), (0, y - 0.014, 0.385), (0.035, y - 0.014, 0.41), (0.07, y - 0.012, 0.385)], 0.021, ink)
        else:
            shape([(0.21 * math.cos(math.radians(t)), 0.25 * math.sin(math.radians(t))) for t in range(180, 361, 10)], 0.05, 0.014, (0, y - 0.010, 0.52), (90, 0, 0), ink)
            ball(0.115, (0, y - 0.03, 0.345), (1, 0.22, 0.55), mat("tongue", "#ff5c8d", rough=0.3, coat=0.8))
        ball(0.075, (0, -0.505, 0.93), (1, 0.35, 1), s if stone else mat("pip", "pink", rough=0.3, coat=1))
        A = {"cheer": [((0.55, 0, 0.66), (0.80, -0.02, 0.86), (0.84, -0.02, 1.16)), ((-0.55, 0, 0.66), (-0.80, -0.02, 0.86), (-0.84, -0.02, 1.16))],
             "hold": [((0.55, -0.05, 0.42), (0.62, -0.36, 0.30), (0.34, -0.56, 0.20)), ((-0.55, -0.05, 0.42), (-0.62, -0.36, 0.30), (-0.34, -0.56, 0.20))], "none": []}[arms]
        for a in A: tube(list(a), 0.085, s, bez=True)
        for sx in (-1, 1): ball(0.15, (sx * 0.26, -0.10, 0.06), (1, 1.25, 0.55), s)
    return group(c.objs, loc, rot, k)


def calm(): head("straight")
def strain(): head("strain", "#ffd9e4")
def burst(): head("roar", rot=(0, 13, 0), loc=(-0.08, 0, 0.05), arms="cheer")


def stone():
    """three in a row: the stone face, on its plinth"""
    p = mat("plinth", "#8683a6", rough=0.85, coat=0, sss=0)
    box((1.55, 1.30, 0.20), (0, 0, 0.10), r=0.05, m=p); box((1.36, 1.12, 0.16), (0, 0, 0.28), r=0.04, m=p)
    head("straight", loc=(0, 0, 0.35), k=0.94, stone=True)
    laurel = mat("laurel", "gold", rough=0.18, metal=0.9, coat=0.5, sss=0)
    for sx in (-1, 1):
        for i in range(7):
            a = math.radians(12 + i * 13); ball(0.085, (sx * 0.60 * math.cos(a), -0.10 - 0.18 * math.cos(a), 1.12 + 0.34 * math.sin(a)), (0.55, 0.3, 1.0), laurel, 24)


def phone():
    """the judge: a phone stood up, an eye for a camera, and two of them in its picture"""
    with Collect() as c:
        box((2.3, 0.20, 2.34), (0, 0, 1.19), r=0.09, m=mat("case", "#2c2955", rough=0.25, coat=0.9, sss=0))
        box((2.14, 0.03, 2.16), (0, -0.105, 1.19), r=0.012, m=mat("glass", "#3a2f7a", rough=0.12, coat=1, emit=0.25, sss=0))
        ball(0.07, (0, -0.125, 2.16), (1, 0.4, 1), mat("eye", "#8dff6a", rough=0.1, coat=1, emit=0.8))
    group(c.objs, (0, 0.45, 0), (-7, 0, 0), 1.0)
    head("straight", loc=(-0.54, 0.16, 0.80), k=0.80); head("strain", "#ffd9e4", loc=(0.54, 0.16, 0.80), k=0.80)
    for x, col, h in ((-0.54, "#4be38f", 0.22), (0.54, "#ff5fa2", 0.62)):
        box((0.84, 0.05, 0.13), (x, 0.11, 0.52), r=0.024, m=mat("track", "#1a1733", rough=0.4)); w = 0.84 * h
        box((w, 0.07, 0.13), (x - 0.37 + w / 2, 0.10, 0.52), r=0.024, m=mat("bar" + col, col, rough=0.25, coat=1, emit=0.35))


def toy():
    """the toy: one who won't, and one who already has"""
    head("strain", "#ffd9e4", loc=(-0.56, 0.02, 0), rot=(0, 0, 14), k=0.92, arms="hold")
    head("roar", loc=(0.70, 0.12, 0.02), rot=(0, 15, -10), k=0.86, arms="cheer")


SHOTS = dict(calm=(calm, 10, 1.75, 0.58, 420, 288), strain=(strain, 10, 1.75, 0.58, 420, 288), burst=(burst, 10, 2.45, 0.66, 480, 330), stone=(stone, 14, 2.35, 0.86, 700, 480), phone=(phone, 10, 2.75, 1.20, 800, 560))

if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args
    os.makedirs(OUT, exist_ok=True); os.makedirs(ART, exist_ok=True)
    for name in [a for a in args if not a.startswith("--")] or list(SHOTS):
        make, pitch, wide, z, big, small = SHOTS[name]; start = time.time()
        reset(); studio(); bounce(color="#8f86c8"); make(); camera(pitch, wide, (0, 0, z))
        png = f"{OUT}/crack-{name}.png"; render(png, big // 2 if draft else big, 16 if draft else 48)
        if not draft: Image.open(png).convert("RGBA").resize((small, small), Image.LANCZOS).save(f"{ART}/{name}.webp", "WEBP", quality=80, alpha_quality=84, method=6)
        print("drew", name, round(time.time() - start), "s", flush=True)
