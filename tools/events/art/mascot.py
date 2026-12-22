"""
骰子团子 out for a walk: the site's mascot (site/scripts/art/kit.py's dumpling) dressed for the weather, walking the
seawall while the city turns under it, and rolling like the die it is for 帮我挑.
python mascot.py [scarf rain sun party roll] [--draft] [--out DIR] → one picture a pose; sprites.py lays them side by side.
"""
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from toys import *  # noqa: F403

TURN = 52  # which way it faces when it walks: right, and a little towards us


def skin(tint=None):
    return mat("skin", tint or "#fbf8ff", rough=0.34, coat=0.55, sss=0.22)


def body(mood="smile", look=(0, 0), step=None, arms="walk", outfit=None):
    """One pose, facing us. step: where in the walk (0 to 1), or None standing."""
    s = skin()
    a = 2 * math.pi * step if step is not None else None
    swing = math.sin(a) if a is not None else 0
    with Collect() as top:
        box((1.18, 1.04, 1.12), (0, 0, 0.58), r=0.36, m=s, seg=14)
        face(0, -0.50, 0.60, 1.0, mood=mood, look=look)
        ball(0.075, (0, -0.505, 0.93), (1, 0.35, 1), mat("pip", "pink", rough=0.3, coat=1))
        for x in (-1, 1):
            k = x * swing
            if arms == "cheer":
                tube([(x * 0.55, 0, 0.66), (x * 0.80, -0.02, 0.86), (x * 0.84, -0.02, 1.16)], 0.085, s, bez=True)
            elif outfit == "rain" and x > 0:
                tube([(0.52, -0.10, 0.52), (0.70, -0.26, 0.50), (0.60, -0.48, 0.60)], 0.085, s, bez=True)
            elif outfit == "party" and x < 0 and arms != "cheer":
                tube([(-0.55, -0.02, 0.60), (-0.76, -0.12, 0.66), (-0.80, -0.20, 0.86)], 0.085, s, bez=True)
            else:
                tube([(x * 0.55, -0.02, 0.56), (x * 0.70, -0.06 - 0.16 * k, 0.42), (x * 0.68, -0.10 - 0.30 * k, 0.32 + 0.05 * abs(k))], 0.085, s, bez=True)
        dress(outfit)
    with Collect() as feet:
        for x in (-1, 1):
            k = x * swing
            up = max(0, x * math.cos(a)) if a is not None else 0
            ball(0.15, (x * 0.26, -0.10 + 0.24 * k, 0.06 + 0.11 * up), (1, 1.25, 0.60), s)
    bob = 0.055 * abs(math.cos(a)) if a is not None else 0
    lean = 3.5 * swing if a is not None else 0
    group(top.objs, (0, 0, bob), (4 if a is not None else 0, lean, 0))
    return top.objs + feet.objs


def dress(outfit):
    if outfit == "scarf":
        knit, white = mat("knit", "#ff5a5f", rough=0.7, coat=0.1, sss=0.05), mat("wool", "#fffaf2", rough=0.8, coat=0, sss=0.1)
        ball(0.60, (0, 0.02, 1.02), (0.98, 0.90, 0.72), knit)
        t = torus(0.545, 0.092, (0, 0.01, 1.04), m=white)
        t.scale = (1.06, 0.98, 1.05)
        ball(0.145, (0, 0.03, 1.50), m=white)
        green = mat("scarf", "#17b890", rough=0.65, coat=0.1, sss=0.05)
        for z, k, tilt in ((0.215, 1.0, 0.0), (0.325, 0.985, 0.035)):
            tube([(x * k, y * k, z + tilt * x) for x, y in rrect(1.19, 1.05, 0.37, 10)], 0.080, green, cyclic=True)
        box((0.21, 0.09, 0.36), (0.30, -0.615, 0.12), (4, 9, 0), r=0.04, m=green)
        for i in range(3):
            box((0.216, 0.094, 0.030), (0.30 - 0.017 * i, -0.615, 0.17 - 0.075 * i), (4, 9, 0), r=0.01, m=white)
    elif outfit == "rain":
        coat = mat("coat", "#ffc21f", rough=0.22, coat=0.9)
        ball(0.60, (0, 0.03, 1.00), (0.99, 0.92, 0.62), coat)
        t = torus(0.56, 0.055, (0, 0.0, 0.98), m=coat)
        t.scale = (1.12, 1.06, 0.8)
        ribs = 8
        for i in range(ribs):
            a0, a1 = 2 * math.pi * i / ribs, 2 * math.pi * (i + 1) / ribs
            m = mat("umb%d" % (i % 2), "#31a8ff" if i % 2 else "#ffffff", rough=0.25, coat=0.8, sss=0.1)
            me = bpy.data.meshes.new("panel")
            vs, fs, nu, nv = [], [], 8, 10
            for u in range(nu + 1):
                for v in range(nv + 1):
                    q = math.radians(82) * v / nv
                    dip = 1 - 0.07 * math.sin(math.pi * u / nu) * (v / nv) ** 2
                    r = 0.98 * math.sin(q) * dip
                    an = a0 + (a1 - a0) * u / nu
                    vs.append((r * math.cos(an), r * math.sin(an), 0.70 * math.cos(q) + 0.03 * math.sin(math.pi * u / nu) * (v / nv)))
            for u in range(nu):
                for v in range(nv):
                    fs.append((u * (nv + 1) + v, u * (nv + 1) + v + 1, (u + 1) * (nv + 1) + v + 1, (u + 1) * (nv + 1) + v))
            me.from_pydata(vs, [], fs)
            o = bpy.data.objects.new("panel", me)
            bpy.context.collection.objects.link(o)
            o.location = (0.40, -0.30, 1.36)
            smooth(o), give(o, m)
            sol = o.modifiers.new("s", "SOLIDIFY")
            sol.thickness = 0.03
        pole = mat("pole", "#5b4bd0", rough=0.25, coat=0.9)
        capsule((0.58, -0.50, 0.42), (0.40, -0.30, 2.06), 0.028, pole)
        ball(0.048, (0.395, -0.295, 2.12), m=pole)
    elif outfit == "sun":
        cap = mat("cap", "#ff8c42", rough=0.35, coat=0.5)
        ball(0.60, (0, 0.03, 1.00), (0.97, 0.90, 0.60), cap)
        shape([(0.46 * math.cos(math.radians(t)), 0.40 * math.sin(math.radians(t))) for t in range(180, 361, 12)], 0.07, 0.03, (0, -0.46, 1.055), (-8, 0, 0), cap)
        ball(0.05, (0, 0.03, 1.37), m=mat("btn", "white", rough=0.3))
        dark, frame = mat("lens", "#1b1838", rough=0.05, coat=1.0, sss=0), mat("frame", "#ff4f8b", rough=0.2, coat=1.0)
        for x in (-1, 1):
            shape(rrect(0.40, 0.29, 0.12), 0.06, 0.02, (x * 0.245, -0.555, 0.64), (90, 0, 0), frame)
            shape(rrect(0.31, 0.205, 0.085), 0.05, 0.012, (x * 0.245, -0.575, 0.64), (90, 0, 0), dark)
        capsule((-0.06, -0.57, 0.67), (0.06, -0.57, 0.67), 0.026, frame)
    elif outfit == "party":
        cyl(0.33, 0.66, (0.04, 0.02, 1.40), (0, 6, 0), 0.0, mat("cone", "#8a5bff", rough=0.25, coat=0.9), r2=0.02)
        for i, (z, r) in enumerate(((1.17, 0.305), (1.35, 0.215), (1.53, 0.125))):
            t = torus(r, 0.026, (0.04 + (z - 1.40) * 0.105, 0.02, z), (0, 6, 0), mat("stripe%d" % i, ("lemon", "pink", "aqua")[i], rough=0.25, coat=0.9))
        ball(0.105, (0.085, 0.02, 1.77), m=mat("pom", "lemon", rough=0.5, coat=0.3, emit=0.25))
        capsule((-0.80, -0.22, 0.80), (-0.84, -0.30, 1.34), 0.018, mat("wand", "#d9d7f2", rough=0.3, metal=0.5))
        for i in range(12):
            a, b = i * 2.4, (i % 4) * 0.7 - 0.9
            d = Vector((math.cos(a) * math.cos(b), math.sin(a) * math.cos(b) * 0.5, math.sin(b)))
            p = Vector((-0.84, -0.31, 1.38))
            capsule(tuple(p + d * 0.05), tuple(p + d * (0.17 + 0.05 * (i % 3))), 0.011, mat("spark%d" % (i % 3), ("#fff3b0", "amber", "#ffffff")[i % 3], rough=0.3, emit=2.2))
        ball(0.055, (-0.84, -0.31, 1.38), m=mat("spk", "#fff6cf", rough=0.3, emit=3))


WALK = 6
POSES = {**{f"walk{i}": dict(step=i / WALK, look=(0.4, 0)) for i in range(WALK)}, "idle": dict(), "blink": dict(mood="blink"), "happy": dict(mood="happy", arms="cheer"), "wow": dict(mood="wow", arms="cheer")}


def roll(i, n=12):
    """The die turning over itself, a twelfth of a turn at a time; pips on the sides the face isn't on."""
    s = skin()
    with Collect() as c:
        box((1.18, 1.18, 1.18), (0, 0, 0), r=0.36, m=s, seg=14)
        face(0, -0.57, 0.02, 1.0, mood="squeeze")
        ball(0.075, (0, -0.575, 0.35), (1, 0.35, 1), mat("pip", "pink", rough=0.3, coat=1))
        q = 0.24
        for pts, at in (([(-q, -q), (q, q)], "top"), ([(-q, -q), (0, 0), (q, q)], "back"), ([(-q, -q), (q, q), (-q, q), (q, -q)], "low"), ([(0, 0)], "right"), ([(-q, q), (q, -q)], "left")):
            for u, v in pts:
                loc, sc = {"top": ((u, v, 0.585), (1, 1, 0.3)), "low": ((u, v, -0.585), (1, 1, 0.3)), "back": ((u, 0.585, v), (1, 0.3, 1)), "right": ((0.585, u, v), (0.3, 1, 1)), "left": ((-0.585, u, v), (0.3, 1, 1))}[at]
                ball(0.095, loc, sc, mat("pip" + at, {"top": "cyan", "back": "amber", "low": "violet", "right": "coral", "left": "jade"}[at], rough=0.25, coat=1), 24)
    g = group(c.objs, (0, 0, 0.62))
    g.rotation_euler = (Matrix.Rotation(math.radians(18), 4, "Y") @ Matrix.Rotation(math.radians(360 * i / n), 4, "X")).to_euler()


def main():
    args = sys.argv[1:]
    draft = "--draft" in args
    out = args[args.index("--out") + 1] if "--out" in args else "/tmp/v3/mascot"
    os.makedirs(out, exist_ok=True)
    outfits = [a for a in args if a in ("scarf", "rain", "sun", "party", "roll")] or ["scarf", "rain", "sun", "party", "roll"]
    only = [a for a in args if a in POSES]
    for outfit in outfits:
        poses = {f"{i:02d}": i for i in range(13)} if outfit == "roll" else {k: v for k, v in POSES.items() if not only or k in only}
        for name, pose in poses.items():
            path = os.path.join(out, f"{outfit}-{name}.png")
            if os.path.exists(path) and "--again" not in args:
                continue
            start = time.time()
            reset()
            studio(key=560, rim=360)
            if outfit == "roll":
                # (the thirteenth: on its feet again, arms up)
                roll(pose) if pose < 12 else dumpling((0, 0, 0), 0.98, arms="cheer", mood="happy")
                camera(18, 2.0, (0, 0, 0.62))
            else:
                objs = body(outfit=outfit, **pose)
                tops = {o for o in objs if o.parent is None} | {o.parent for o in objs if o.parent}
                group([t for t in tops if t.parent is None], (0, 0, 0), (0, 0, TURN if name.startswith("walk") else 14))
                bounce(color="#e8d9c8")
                camera(20, 3.00, (0.16, 0, 1.08))
            light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 120, "#ffffff", 4.0)
            render(path, 200 if draft else 440, 12 if draft else 36)
            print("POSE", outfit, name, f"{time.time() - start:.0f}s", flush=True)


main()
