"""Things that stand in the places: trees, lamps, benches, flowers, strings of bulbs, towers, mountains."""

from __future__ import annotations

import math

import numpy as np

import kit as K
from kit import S, TAU, ball, box, both, cylinder, join, lathe, rounded, sheet, smooth_line, tube

WARM = "#ffc676"
GLOBE = "#ffe2b0"


def mixed(a: str, b: str, k: np.ndarray) -> np.ndarray:
    return K.light(a) * (1 - k[:, None]) + K.light(b) * k[:, None]


def step01(a, b, v):
    k = np.clip((v - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def bulbs(points, colors=(WARM,), r=0.055, strength=3.2, twinkle=True, seed=1, halo=6.5) -> K.Shape:
    """Little lights at points (`halo`: how many times their own size their glow is)."""
    dice = K.dice_of(seed)
    out = []
    for i, p in enumerate(points):
        color = colors[i % len(colors)]
        phase = 0.2 + 0.8 * dice.random() if twinkle else 0.0
        out.append(ball(r, r * 1.15, r, 3, 5).at(*p).paint("#fff1d6").glow(color, strength, phase).halo(r * halo, color, 0.5, phase))
    return join(out)


def hung(a, b, sag=0.5, steps=8) -> np.ndarray:
    """A line hanging from a to b."""
    a, b = np.array(a, float), np.array(b, float)
    t = np.linspace(0, 1, steps + 1)[:, None]
    line = a + (b - a) * t
    line[:, 1] -= (4 * t * (1 - t))[:, 0] * sag
    return line


def string(a, b, count=9, sag=0.5, colors=(WARM,), r=0.06, strength=3.2, wire="#2a2f45", seed=1, twinkle=True) -> K.Shape:
    """A string of bulbs hanging from a to b."""
    line = hung(a, b, sag, max(6, count))
    t = (np.arange(count) + 0.5) / count
    at = np.stack([np.interp(t, np.linspace(0, 1, len(line)), line[:, i]) for i in range(3)], 1)
    at[:, 1] -= r * 1.3
    return tube(line, 0.013, 3, False).paint(wire) + bulbs(at, colors, r, strength, twinkle, seed)


# ---------- green things ----------
def evergreen(h=4.2, r=1.35, seed=1, dark="#1d5f49", pale="#58b27c", lights=(WARM, "#ff8f6b", "#ffe08a", "#8fe3c0")) -> K.Shape:
    """A soft toy cedar in skirts, with fairy lights wound round it."""
    dice = K.dice_of(seed)
    tiers, parts = 4, []
    trunk = 0.42
    lift = (h - trunk) / (tiers + 0.35)
    for i in range(tiers):
        wide = r * (1 - 0.215 * i)
        y0 = trunk + lift * i
        tall = lift * (1.62 if i < tiers - 1 else 1.35)
        line = rounded([(0, y0 + 0.2), (wide * 0.62, y0 + 0.1), (wide, y0 - 0.02), (wide * 0.8, y0 + tall * 0.3), (wide * 0.34, y0 + tall * 0.74), (0, y0 + tall)], [0, 0.06, 0.1, 0.4, 0.4, 0], 2)
        skirt = lathe(line, 16)
        points = 7 - (i > 1)
        phase = dice.random() * TAU

        def soft(p, wide=wide, y0=y0, points=points, phase=phase):
            a = np.arctan2(p[:, 0], p[:, 2])
            out = np.sqrt(p[:, 0] ** 2 + p[:, 2] ** 2) / wide
            wave = np.cos(points * a + phase)
            k = 1 + 0.085 * wave * out**2
            q = p.copy()
            q[:, 0] *= k
            q[:, 2] *= k
            q[:, 1] -= 0.07 * wave * out**3
            return q

        skirt = skirt.bend(soft)
        out = np.sqrt(skirt.p[:, 0] ** 2 + skirt.p[:, 2] ** 2) / wide
        under = step01(0.1, -0.5, skirt.n[:, 1])
        k = step01(0.25, 1.0, out) * (1 - under) * (0.75 + 0.25 * i / tiers)
        skirt.c = mixed(dark, pale, k)
        parts.append(skirt)
    parts.append(cylinder(0.2, trunk + 0.3, 0.16, 0.02, 9).paint("#6b4630", "#8a5c3c"))
    if lights:
        spots = []
        turns, count = 4.6, int(13 * h / 2)
        for j in range(count):
            t = (j + 0.5) / count
            y = trunk + 0.12 + (h - trunk - 0.35) * t
            a = TAU * turns * t + seed
            tier = min(tiers - 1, max(0, int((y - trunk) / lift)))
            wide = r * (1 - 0.215 * tier)
            u = (y - (trunk + lift * tier)) / (lift * (1.62 if tier < tiers - 1 else 1.35))
            here = wide * np.interp(u, [0, 0.3, 0.74, 1], [1.0, 0.8, 0.36, 0.05]) + 0.03
            spots.append((math.sin(a) * here, y + 0.02, math.cos(a) * here))
        parts.append(bulbs(spots, lights, 0.05, 3.0, True, seed))
    return join(parts)


def leafy(h=3.4, r=1.45, seed=1, low="#b8352f", high="#ffb04a", tris=1100, bark="#6b4630", puffs=11) -> K.Shape:
    """A round-headed tree in its autumn colours."""
    dice = K.dice_of(seed)
    middle = np.array([0, h - r * 0.92, 0])
    spheres = [(middle, r * 0.72)]
    for i in range(puffs):
        a, up = TAU * (i * 0.618 + dice.random() * 0.08), -0.42 + 1.2 * (i + 0.5) / puffs
        out = math.sqrt(max(0.05, 1 - min(1, abs(up)) ** 2))
        spheres.append((middle + r * np.array([math.sin(a) * out * 0.62, up * 0.55, math.cos(a) * out * 0.62]), r * (0.36 + 0.12 * dice.random())))

    def crown(p):
        d = S.sphere(*spheres[0])(p)
        for c, size in spheres[1:]:
            d = S.smin(d, S.sphere(c, size)(p), r * 0.2)
        return d - 0.03 * r * np.sin(p[:, 0] * 8.3 / r) * np.sin(p[:, 1] * 7.7 / r) * np.sin(p[:, 2] * 8.9 / r)

    reach = r * 1.25
    head = K.blob(crown, middle - reach, middle + reach, tris, r * 0.075, True)
    k = step01(middle[1] - r * 0.75, middle[1] + r * 0.95, head.p[:, 1])
    grain = np.sin(head.p @ np.array([5.1, 3.3, 4.7]) + seed) * np.sin(head.p @ np.array([-3.7, 6.1, 5.3]) + 2 * seed)
    head.c = mixed(low, high, np.clip(k + 0.16 * grain, 0, 1))
    fork = h - r * 1.45
    trunk = [tube(smooth_line([(0, 0, 0), (0.03, fork * 0.6, 0.02), (0, fork + 0.5, 0)]), np.linspace(0.19, 0.11, 13), 8)]
    for a in (0.4, 2.5, 4.4):
        trunk.append(tube(smooth_line([(0, fork * 0.7, 0), (math.sin(a) * 0.3, fork + 0.2, math.cos(a) * 0.3), (math.sin(a) * 0.62, fork + 0.75, math.cos(a) * 0.62)], 4), np.linspace(0.09, 0.05, 9), 6))
    flare = lathe(rounded([(0.34, 0), (0.2, 0.12), (0.17, 0.4)], 0.1, 3), 9)
    return head + join([*trunk, flare]).paint(bark, "#8a5c3c")


def bush(r=0.5, seed=1, low="#2c7a4b", high="#6cc07a", tris=260) -> K.Shape:
    dice = K.dice_of(seed)
    lumps = [(np.array([0, r * 0.55, 0]), r * 0.75)] + [(np.array([math.sin(a) * r * 0.62, r * (0.35 + 0.25 * dice.random()), math.cos(a) * r * 0.62]), r * (0.42 + 0.1 * dice.random())) for a in np.linspace(0, TAU, 6, endpoint=False) + dice.random()]

    def f(p):
        d = S.sphere(*lumps[0])(p)
        for c, size in lumps[1:]:
            d = S.smin(d, S.sphere(c, size)(p), r * 0.22)
        return S.smax(d, -p[:, 1], 0.02)

    return K.blob(f, (-1.25 * r, -0.05, -1.25 * r), (1.25 * r, 1.6 * r, 1.25 * r), tris, r * 0.1, True).paint(low, high)


def flower(r=0.08, color="#ff7a8a", heart="#ffd76a") -> K.Shape:
    """Five round petals and a heart, facing up."""
    disc = lathe([(r * 0.3, -0.25 * r), (r, 0.18 * r), (0, 0.06 * r)], 10)

    def petals(p):
        out = np.sqrt(p[:, 0] ** 2 + p[:, 2] ** 2) / r
        k = 1 - 0.34 * step01(0.3, 1, out) * (np.cos(5 * np.arctan2(p[:, 0], p[:, 2])) < 0)
        return p * np.stack([k, np.ones_like(k), k], 1)

    return disc.bend(petals).paint(color) + K.dome(r * 0.36, r * 0.3, 5, 1).at(0, r * 0.06, 0).paint(heart)


def flowerbed(w, d, count, colors=("#ff7a8a", "#ffd35c", "#fff4e4", "#c58bff"), seed=1, r=0.1, high=0.12) -> K.Shape:
    """A low mound of leaves with flowers all over it."""
    dice = K.dice_of(seed)
    parts = []
    tufts = max(2, int(round(w * d * 5)))
    for i in range(tufts):
        x, z = (dice.random() - 0.5) * (w - 0.24), (dice.random() - 0.5) * (d - 0.2)
        size = 0.16 + 0.1 * dice.random()
        parts.append(K.dome(size, size * 0.8, 7, 2).at(x, 0, z).paint("#2f7d4c", "#5fb46c"))
    for i in range(count):
        u, v = (i * 0.7549 + 0.13 * seed) % 1, (i * 0.5698 + 0.31 * seed) % 1
        x, z = (u - 0.5) * (w - 0.14), (v - 0.5) * (d - 0.12)
        size = r * (0.8 + 0.4 * dice.random())
        parts.append(flower(size, colors[i % len(colors)], "#fff0b0" if i % len(colors) == 1 else "#ffd76a").turn(dice.random() * 72).turn((dice.random() - 0.5) * 40, "x").turn((dice.random() - 0.5) * 40, "z").at(x, high + 0.1 * dice.random(), z))
    return join(parts)


def planter(w=1.3, d=0.6, h=0.42, seed=1, stone="#e9dcc3", colors=("#ff7a8a", "#ffd35c", "#fff4e4", "#c58bff"), count=16) -> K.Shape:
    tub = box(w, h, d, 0.09, 2).at(0, h / 2, 0).paint(stone, "#fbf3e2") + box(w + 0.08, 0.1, d + 0.08, 0.05, 1).at(0, h, 0).paint("#fbf3e2")
    return tub + flowerbed(w - 0.1, d - 0.1, count, colors, seed).at(0, h + 0.02, 0)


# ---------- street things ----------
def bench(w=1.7, wood="#c98a4b", iron="#28594f") -> K.Shape:
    """A park bench facing +z."""
    slat = lambda y, z, tilt, tone: box(w, 0.055, 0.125, 0.026, 1).turn(tilt, "x").at(0, y, z).paint(tone)  # noqa: E731
    parts = [slat(0.5, -0.14 + 0.15 * i, 0, wood if i % 2 else "#d89a58") for i in range(3)]
    parts += [slat(0.74 + 0.15 * i, -0.33 - 0.045 * i, -76, wood if i % 2 else "#d89a58") for i in range(3)]
    for side in (-1, 1):
        x = side * (w / 2 - 0.2)
        parts.append(tube(smooth_line([(x, 0.03, 0.24), (x, 0.3, 0.2), (x, 0.455, 0.05), (x, 0.46, -0.2), (x, 0.75, -0.36), (x, 1.12, -0.47)], 2), 0.034, 5).paint(iron))
        parts.append(tube(smooth_line([(x, 0.03, -0.34), (x, 0.26, -0.24), (x, 0.45, -0.16)], 2), 0.034, 5).paint(iron))
        parts.append(tube(smooth_line([(x, 0.47, 0.18), (x, 0.7, 0.2), (x, 0.74, 0.02), (x, 0.72, -0.34)], 3), 0.032, 5).paint(iron))
    return join(parts)


def globe_lamp(h=3.4, globes=2, iron="#1f4f49", r=0.27, basket=False, seed=1, strength=3.4) -> tuple[K.Shape, list[tuple[float, float, float]]]:
    """A street lamp with glass globes (and a basket of flowers); its shape, and where its lights are."""
    post = lathe(rounded([(0.26, 0), (0.26, 0.1), (0.17, 0.22), (0.17, 0.42), (0.095, 0.56), (0.062, h - 0.5), (0.1, h - 0.42), (0.1, h - 0.34), (0.05, h - 0.28), (0.05, h - 0.1)], 0.04, 1), 10).paint(iron, "#2f7468", 0, h)
    parts, lights = [post], []
    glass = lambda x, y, z: ball(r, r, r, 8, 12).at(x, y, z).paint("#fff3dc").glow(GLOBE, strength).halo(r * 6.4, "#ffb65c", 0.42)  # noqa: E731
    cap = lambda x, y, z: lathe(rounded([(0.0, 0.1), (0.09, 0.05), (0.13, 0), (0.0, 0)], 0.02, 1), 8).at(x, y, z)  # noqa: E731
    if globes == 1:
        lights.append((0, h + r - 0.06, 0))
        parts += [lathe(rounded([(0.05, h - 0.12), (0.15, h - 0.02), (0.14, h + 0.03)], 0.03, 2), 10).paint(iron), glass(*lights[0]), cap(0, h + 2 * r - 0.09, 0).paint(iron)]
    else:
        for side in (-1, 1) if globes == 2 else (-1, 0, 1):
            x = side * 0.52
            y = h - 0.02 + (0.32 if side == 0 else 0)
            if side:
                parts.append(tube(smooth_line([(0, h - 0.36, 0), (x * 0.55, h - 0.42, 0), (x, h - 0.26, 0)], 5), 0.034, 6).paint(iron))
            parts.append(lathe(rounded([(0.05, -0.02), (0.13, 0.07), (0.12, 0.1)], 0.03, 1), 9).at(x, y - 0.25 if side else h - 0.12, 0).paint(iron))
            lights.append((x, y + r - 0.2, 0))
            parts += [glass(*lights[-1]), cap(x, y + 2 * r - 0.23, 0).paint(iron)]
        if globes == 3:
            parts.append(cylinder(0.045, 0.3, None, 0.01, 7).at(0, h - 0.2, 0).paint(iron))
    if basket:
        for side in (-1, 1):
            x = side * 0.44
            parts.append(tube(smooth_line([(0, h * 0.68, 0), (x * 0.6, h * 0.74, 0), (x, h * 0.72, 0)], 4), 0.022, 5).paint(iron))
            parts.append(ball(0.25, 0.2, 0.25, 5, 9).at(x, h * 0.72 - 0.3, 0).paint("#2f7d4c", "#6cc07a"))
            dice = K.dice_of(seed + side)
            for i in range(7):
                a, up = TAU * i * 0.618, 0.25 + 0.7 * dice.random()
                out = math.sqrt(1 - up * up * 0.7)
                parts.append(flower(0.105, ("#ff6f91", "#ffd35c", "#ff9ec4", "#fff4e4")[i % 4]).turn(70 * out, "x").turn(math.degrees(a)).at(x + 0.25 * out * math.sin(a), h * 0.72 - 0.3 + 0.2 * up, 0.25 * out * math.cos(a)))
    return join(parts), lights


def umbrella(r=1.0, h=0.36, colors=("#f2604d", "#fff4e2"), gores=8, y=0.0) -> K.Shape:
    """A striped parasol, its rim at y, with a scalloped valance."""
    parts = []
    for i in range(gores):
        a0, a1 = TAU * i / gores, TAU * (i + 1) / gores
        chord = math.cos(math.pi / gores)

        def panel(u, v, a0=a0, a1=a1):
            a = a0 + (a1 - a0) * u
            belly = 1 - (1 - chord) * 0.75 * np.sin(np.pi * u)
            rad = r * v * belly
            return np.sin(a) * rad, y + h * (1 - np.abs(v) ** 1.7), np.cos(a) * rad

        def skirt(u, v, a0=a0, a1=a1):
            a = a0 + (a1 - a0) * u
            belly = 1 - (1 - chord) * 0.75 * np.sin(np.pi * u)
            drop = 0.05 + 0.09 * np.sin(np.pi * u)
            return np.sin(a) * r * belly, y - drop * v, np.cos(a) * r * belly

        color = colors[i % len(colors)]
        parts += [sheet(panel, 3, 4, 0.03).paint(color), sheet(skirt, 3, 1, 0.025).paint(color)]
    parts.append(ball(0.05, 0.07, 0.05, 4, 7).at(0, y + h + 0.03, 0).paint(colors[0]))
    return join(parts)


def wheel(r=0.3, wide=0.09, tyre="#2b2f3f", hub="#f4e7cc", spokes=6) -> K.Shape:
    """A cart's wheel, facing +x."""
    rim = K.ring(r - wide / 2, wide / 2, 16, 6).paint(tyre)
    inner = K.ring(r - wide * 1.15, wide * 0.22, 16, 5).paint(hub)
    bars = join([tube([(0, 0, 0), (math.sin(TAU * i / spokes) * (r - wide), 0, math.cos(TAU * i / spokes) * (r - wide))], 0.016, 5, False) for i in range(spokes)]).paint(hub)
    return (rim + inner + bars + ball(0.055, 0.05, 0.055, 4, 7).paint(hub)).turn(90, "z")


def bike(color="#ff7a59", seat="#5b3a29") -> K.Shape:
    """A toy bicycle along x, its wheels on the ground."""
    r = 0.33
    parts = []
    for x in (-0.52, 0.52):
        parts.append((K.ring(r - 0.03, 0.032, 16, 5).paint("#2b2f3f") + K.ring(r - 0.075, 0.012, 14, 3).paint("#e8e2d4") + join([tube([(0, 0, 0), (math.sin(TAU * i / 5) * (r - 0.05), 0, math.cos(TAU * i / 5) * (r - 0.05))], 0.007, 3, False) for i in range(5)]).paint("#cfd6dc")).turn(90, "x").at(x, r, 0))
    frame = [((-0.52, r, 0), (-0.08, 0.3, 0)), ((-0.08, 0.3, 0), (-0.24, 0.82, 0)), ((-0.22, 0.74, 0), (0.36, 0.76, 0)), ((-0.08, 0.3, 0), (0.38, 0.68, 0)), ((-0.52, r, 0), (-0.22, 0.72, 0)), ((0.33, 0.9, 0), (0.52, r, 0))]
    parts.append(join([tube([a, b], 0.028, 5) for a, b in frame]).paint(color))
    parts.append(tube(smooth_line([(0.33, 0.9, -0.24), (0.38, 0.95, -0.12), (0.34, 0.92, 0), (0.38, 0.95, 0.12), (0.33, 0.9, 0.24)], 3), 0.02, 5).paint("#e8e2d4"))
    parts.append(ball(0.15, 0.05, 0.08, 5, 8).at(-0.26, 0.87, 0).paint(seat))
    parts.append(box(0.22, 0.17, 0.26, 0.04).at(0.56, 0.84, 0).paint("#d9a05b", "#eebf7a"))
    return join(parts)


# ---------- the view behind ----------
def windows(w, h, cols, rows, z, seed=1, lit=0.62, glass="#a9cfe0", warm=("#ffcf8a", "#ffe3b8", "#ffb867", "#d8ecff"), strength=1.7, fill=(0.62, 0.58)) -> K.Shape:
    """A wall of windows facing +z: glass by day; by night some have their lights on."""
    dice = K.dice_of(seed)
    dx, dy = w / cols, h / rows
    p, g, t, f = [], [], [], []
    for row in range(rows):
        for col in range(cols):
            x, y = -w / 2 + dx * (col + 0.5), dy * (row + 0.5)
            a, b = dx * fill[0] / 2, dy * fill[1] / 2
            base = len(p)
            p += [(x - a, y - b, z), (x + a, y - b, z), (x + a, y + b, z), (x - a, y + b, z)]
            on = dice.random() < lit
            glow = K.light(warm[int(dice.integers(len(warm)))]) * strength * (0.45 + 0.55 * dice.random()) if on else K.light("#1c2a4a") * 0.12
            g += [glow] * 4
            t += [0.0] * 4
            f += [(base, base + 1, base + 2), (base, base + 2, base + 3)]
    p = np.array(p)
    return K.Shape(p, np.tile([0, 0, 1.0], (len(p), 1)), f, np.tile(K.light(glass), (len(p), 1)), np.array(g), np.array(t))


def tower(w, h, d, color="#f3e3cf", seed=1, floor=0.42, pane=0.42, top="flat", side=True, lit=0.62, strength=1.7) -> K.Shape:
    """A toy tower standing on y = 0, its front to +z."""
    high = "#ffffff"
    rows, cols = max(2, int((h - 0.3) / floor)), max(2, int(w / pane))
    parts = [box(w, h, d, min(w, d) * 0.1, 1).at(0, h / 2, 0).paint(color, None)]
    parts.append(windows(w * 0.9, h - 0.34, cols, rows, d / 2 + 0.006, seed, lit, strength=strength).at(0, 0.14, 0))
    if side:
        deep = max(2, int(d / pane))
        for turn in (90, -90):
            parts.append(windows(d * 0.84, h - 0.34, deep, rows, w / 2 + 0.006, seed + 200 + turn, lit, strength=strength).turn(turn).at(0, 0.14, 0))
    if top == "flat":
        parts.append(box(w * 0.6, 0.22, d * 0.6, 0.05).at(0, h + 0.08, 0).paint(high))
    elif top == "step":
        parts.append(box(w * 0.7, 0.5, d * 0.7, 0.08).at(0, h + 0.2, 0).paint(color))
        parts.append(cylinder(0.03, 0.9, 0.012, 0.004, 5).at(0, h + 0.4, 0).paint(high))
        parts.append(ball(0.05, None, None, 4, 6).at(0, h + 1.32, 0).paint("#ff7a6b").glow("#ff5b4a", 3.0, 0.9))
    elif top == "dome":
        parts.append(K.dome(min(w, d) * 0.42, min(w, d) * 0.42, 10, 3).at(0, h - 0.02, 0).paint("#7fb8a8"))
    elif top == "slope":
        parts.append(K.extrude(rounded([(-w / 2, 0), (w / 2, 0), (w / 2, 0.75), (-w / 2, 0.12)], 0.06, 2, True), d, 0.03).at(0, h - 0.08, 0).paint(color))
    return join(parts)


def ridge(x0, x1, z, peaks, deep=7.0, low="#2f6a63", high="#5f93a0", snow="#f7fbff", snowline=5.2, nu=72, nv=6, seed=1, base=0.0) -> K.Shape:
    """A soft mountain range: `peaks` are (x, height, width)."""
    dice = K.dice_of(seed)
    wave = dice.random(4) * TAU

    def height(x):
        h = np.zeros_like(x)
        for px, ph, pw in peaks:
            k = np.clip(1 - np.abs(x - px) / pw, 0, 1)
            h = np.maximum(h, ph * (k * k * (3 - 2 * k) * 0.45 + k * 0.55))
        return h + 0.12 * np.sin(x * 1.7 + wave[0]) + 0.07 * np.sin(x * 3.9 + wave[1])

    def place(u, v):
        x = x0 + (x1 - x0) * u
        h = np.maximum(height(x), 0.05)
        fold = 0.35 * np.sin(x * 1.15 + wave[2]) + 0.2 * np.sin(x * 2.6 + wave[3])
        return x, base + h * np.sin(np.clip(v, 0, 1) * np.pi / 2) ** 0.92, z + deep * (1 - v) + fold * np.sin(np.pi * np.clip(v, 0, 1))

    shape = sheet(place, nu, nv, 0.05, back=False)
    y = shape.p[:, 1] - base
    line = snowline + 0.45 * np.sin(shape.p[:, 0] * 2.3 + wave[2]) + 0.25 * np.sin(shape.p[:, 0] * 5.1 + wave[3])
    k = step01(line - 0.45, line + 0.35, y)[:, None]
    shape.c = mixed(low, high, step01(0, snowline, y)) * (1 - k) + K.light(snow) * k
    return shape


def cloud(w=3.0, seed=1, tris=130, color="#ffffff") -> K.Shape:
    dice = K.dice_of(seed)
    puffs = [((0, 0.25 * w * 0.5, 0), 0.24 * w)] + [((w * (-0.36 + 0.18 * i + 0.03 * dice.random()), w * (0.07 + 0.05 * dice.random()), w * 0.05 * (dice.random() - 0.5)), w * (0.13 + 0.06 * dice.random())) for i in range(5)]

    def f(p):
        d = S.sphere(*puffs[0])(p)
        for c, r in puffs[1:]:
            d = S.smin(d, S.sphere(c, r)(p), w * 0.05)
        return S.smax(d, -p[:, 1], w * 0.03)

    return K.blob(f, (-0.62 * w, -0.05 * w, -0.35 * w), (0.62 * w, 0.42 * w, 0.35 * w), tris * 2, w * 0.04, True).paint("#e9eefb", color)
