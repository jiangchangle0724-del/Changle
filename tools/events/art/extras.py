"""
What goes over and round the city: the sun, the moon, three clouds, the die for the dock and 骰子团子 looking for
something that isn't there. python extras.py [names…] [--draft] [--out DIR]
"""
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from toys import *  # noqa: F403
from models import smax  # noqa: E402


def sun():
    m = mat("sun", "#ffc83a", rough=0.32, coat=0.8, emit=0.42)
    ball(0.56, (0, 0, 0.8), m=m)
    for i in range(12):
        a = 2 * math.pi * i / 12
        r0, r1 = 0.70, 0.86 if i % 2 else 0.94
        capsule((r0 * math.cos(a), 0.05, 0.8 + r0 * math.sin(a)), (r1 * math.cos(a), 0.05, 0.8 + r1 * math.sin(a)), 0.062, m)
    face(0, -0.545, 0.80, 0.86, mood="happy")


def moon():
    f = lambda X, Y, Z: smax(np.sqrt(X**2 + (Y * 1.25) ** 2 + Z**2) - 0.64, -(np.sqrt((X + 0.34) ** 2 + (Y * 0.7) ** 2 + (Z - 0.05) ** 2) - 0.54), 0.10)
    o = sdf_mesh(f, (-0.75, -0.6, -0.75), (0.75, 0.6, 0.75), 130, mat("moon", "#ffe39a", rough=0.32, coat=0.8, sss=0.15, emit=0.42))
    o.location, o.rotation_euler = (0.05, 0, 0.8), (0, math.radians(-18), 0)
    ink = mat("ink2", "ink", rough=0.25, coat=1.0, sss=0)
    tube([(0.27, -0.49, 0.92), (0.355, -0.50, 0.880), (0.44, -0.475, 0.92)], 0.021, ink, bez=True)
    ball(0.060, (0.27, -0.475, 0.78), (1.1, 0.3, 0.7), mat("chk", "#ff9f7a", rough=0.5, coat=0.2))
    for x, z, k in ((-0.42, 1.14, 0.13), (-0.16, 0.66, 0.08), (-0.60, 0.72, 0.055)):
        shape(star(k, k * 0.40, 4), 0.05, 0.015, (x, -0.1, z), (90, 0, 0), mat("st%f" % k, "#fff6d0", rough=0.3, coat=0.8, emit=0.9))


def cloud(seed):
    puffs = {
        1: [(-0.62, 0.0, 0.30), (-0.22, 0.10, 0.44), (0.26, 0.05, 0.38), (0.66, 0.0, 0.27), (0.02, -0.04, 0.34)],
        2: [(-0.48, 0.0, 0.28), (-0.06, 0.08, 0.40), (0.38, 0.02, 0.32), (0.10, -0.06, 0.30)],
        3: [(-0.80, 0.0, 0.24), (-0.44, 0.07, 0.34), (0.0, 0.10, 0.40), (0.42, 0.04, 0.34), (0.80, 0.0, 0.24), (-0.18, -0.05, 0.32), (0.22, -0.05, 0.32)],
    }[seed]
    m = mat("cloud", "#ffffff", rough=0.75, coat=0.0, sss=0.5, emit=0.10)
    for x, z, r in puffs:
        ball(r, (x, 0, 0.62 + z * 1.6), (1, 0.75, 0.92), m)
    box((1.5 if seed != 2 else 1.1, 0.42, 0.34), (0, 0, 0.52), r=0.16, m=m)


def look():
    dumpling((0, 0, 0), 1.0, rot=(0, 4, 12), arms="none", mood="smile", look=(1.2, 0.5))
    with Collect() as c:
        torus(0.27, 0.055, (0, 0, 0), (90, 0, 0), mat("rim", "amber", rough=0.2, coat=1.0))
        cyl(0.255, 0.03, (0, 0, 0), (90, 0, 0), 0.005, mat("lens", "#bfe6ff", rough=0.05, coat=1, sss=0, alpha=0.38))
        capsule((0.19, 0, -0.19), (0.46, 0, -0.46), 0.060, mat("grip", "#8a5bff", rough=0.25, coat=0.9))
    group(c.objs, (0.44, -0.72, 0.72), (0, 0, 0), 1.0)


NAMES = dict(sun=(sun, 2.1, 0), moon=(moon, 2.0, 0), cloud1=(lambda: cloud(1), 2.4, 8), cloud2=(lambda: cloud(2), 2.4, 8), cloud3=(lambda: cloud(3), 2.6, 8), look=(look, 2.35, 20))


def main():
    args = sys.argv[1:]
    draft = "--draft" in args
    out = args[args.index("--out") + 1] if "--out" in args else "/tmp/v3/extras"
    os.makedirs(out, exist_ok=True)
    for name in [a for a in args if a in NAMES] or list(NAMES):
        fn, ortho, pitch = NAMES[name]
        start = time.time()
        reset()
        if name.startswith("cloud"):
            light("AREA", (-2.6, -3.4, 5.4), (0, 0, 0.8), 620, "#fff6ea", 3.0)
            light("AREA", (3.8, -3.0, 1.6), (0, 0, 0.8), 150, "#cfe2ff", 3.4)
            light("AREA", (0, 3.2, 1.0), (0, 0, 0.8), 120, "#d9d0ff", 3.0)
        else:
            studio()
        fn()
        if name == "look":
            bounce()
        light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 90, "#ffffff", 4.0)
        camera(pitch, ortho, (0.06 if name == "look" else 0, 0, 0.62 if name == "look" else 0.84 if name.startswith("cloud") else 0.8))
        render(os.path.join(out, name + ".png"), 260 if draft else 512, 14 if draft else 40)
        print("EXTRA", name, f"{time.time() - start:.0f}s", flush=True)


main()
