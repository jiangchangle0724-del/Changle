"""海堤公园: the lawn by the seawall. Fairy-lit cedars and autumn trees at its sides, a hot-dog cart and a row
of bikes at the back, globe lamps along the railing; behind it the bay with its boats, the lit bridge, the
city and the North Shore mountains."""

from __future__ import annotations

import math

import numpy as np

import kit as K
import things as T
from kit import ball, box, both, cylinder, join, lathe, rounded, sheet, smooth_line, tube
from place import Place

RAIL_Z = -7.5
#: the lamps along the railing (the two who lean on it stand at x = -3.4 and 5.3)
LAMPS = (-12.8, -6.6, 0.4, 8.6, 14.6)


def railing() -> K.Shape:
    parts = []
    for x in np.arange(-16, 17, 2.0):
        parts.append(lathe(rounded([(0.12, 0), (0.12, 0.08), (0.07, 0.16), (0.07, 1.44), (0.0, 1.44)], [0, 0.02, 0.02, 0.03, 0], 1), 8).at(x, 0.05, RAIL_Z).paint("#fbf6ea"))
        parts.append(ball(0.115, None, None, 5, 8).at(x, 1.56, RAIL_Z).paint("#ffb347"))
    for y, r, tone in ((1.4, 0.05, "#2f8f86"), (1.02, 0.026, "#fbf6ea"), (0.68, 0.026, "#fbf6ea"), (0.34, 0.026, "#fbf6ea")):
        parts.append(tube([(-17, y, RAIL_Z), (17, y, RAIL_Z)], r, 6, False).paint(tone))
    return join(parts)


def hotdog(w=1.0) -> K.Shape:
    """A hot dog, along x."""
    bun = lambda z, tilt: K.blob(K.S.capsule((-0.42 * w, 0, 0), (0.42 * w, 0, 0), 0.17 * w), (-0.62 * w, -0.2 * w, -0.2 * w), (0.62 * w, 0.2 * w, 0.2 * w), 130, 0.05 * w).size(1, 0.8, 0.72).turn(tilt, "x").at(0, 0, z).paint("#e8a452", "#ffd08a")  # noqa: E731
    line = np.array([(x, 0.2 * w + 0.0 * x, 0.045 * w * math.sin(i * math.pi / 2)) for i, x in enumerate(np.linspace(-0.44 * w, 0.44 * w, 15))])
    return bun(0.12 * w, 24) + bun(-0.12 * w, -24) + tube([(-0.54 * w, 0.09 * w, 0), (0.54 * w, 0.09 * w, 0)], 0.115 * w, 9).paint("#d8492f", "#f07a50") + tube(smooth_line(line, 2), 0.022 * w, 5).paint("#ffd23f")


def cart(place: Place, x, z, turn) -> None:
    red, cream = "#ee5a47", "#fff3de"
    parts = [box(1.7, 0.72, 0.85, 0.1, 2).at(0, 0.72, 0).paint(red, "#ff7a62"), box(1.84, 0.09, 0.98, 0.04).at(0, 1.1, 0).paint(cream)]
    for i in range(6):
        parts.append(box(0.13, 0.5, 0.02, 0.008).at(-0.65 + 0.26 * i, 0.7, 0.43).paint(cream))
    for side in (-1, 1):
        parts.append(T.wheel(0.34, 0.1).turn(90).at(side * 0.56, 0.34, 0.5))
    parts.append(tube(smooth_line([(-0.85, 0.98, 0.28), (-1.12, 1.02, 0.28), (-1.12, 1.02, -0.28), (-0.85, 0.98, -0.28)], 4), 0.03, 6).paint(cream))
    # the counter: mustard, ketchup, a glass box of buns
    parts += [cylinder(0.055, 0.2, 0.04, 0.02, 8).at(-0.6, 1.14, 0.24).paint("#ffd23f"), cylinder(0.055, 0.2, 0.04, 0.02, 8).at(-0.44, 1.14, 0.24).paint("#e23b30")]
    parts += [box(0.72, 0.34, 0.42, 0.05).at(0.36, 1.31, 0.05).paint("#ffe2b8").glow("#ffc070", 1.6), box(0.78, 0.06, 0.48, 0.025).at(0.36, 1.5, 0.05).paint(cream)]
    parts += [cylinder(0.03, 1.25, 0.03, 0.01, 7).at(-0.1, 1.12, -0.1).paint(cream)]
    parts.append(T.umbrella(1.25, 0.42, (red, cream), 8).at(-0.1, 2.3, -0.1))
    rim = [(-0.1 + math.sin(a) * 1.2, 2.18, -0.1 + math.cos(a) * 1.2) for a in np.linspace(0, math.tau, 16, endpoint=False)]
    parts.append(T.bulbs(rim, (T.WARM,), 0.045, 3.0, True, 4))
    parts.append(hotdog(1.15).turn(-14, "z").at(-0.1, 2.98, -0.1))
    # its board
    parts.append(join([box(0.56, 0.78, 0.05, 0.03).at(0, 0.44, 0.13).turn(-12, "x"), box(0.56, 0.78, 0.05, 0.03).at(0, 0.44, -0.13).turn(12, "x")]).paint("#7a4b30").at(1.35, 0, 0.5) + box(0.46, 0.6, 0.02, 0.01).at(0, 0.47, 0.165).turn(-12, "x").at(1.35, 0, 0.5).paint("#2c3350") + ball(0.15, 0.05, 0.02, 4, 8).turn(-12, "x").at(1.35, 0.62, 0.62).paint("#ffb35c") + ball(0.17, 0.03, 0.03, 4, 8).turn(-12, "x").at(1.35, 0.625, 0.63).paint("#d8492f"))
    whole = join(parts).turn(turn).at(x, 0, z)
    place.add(whole)
    a = math.radians(turn)
    place.lamp(x + math.sin(a) * 0.5, 2.0, z + math.cos(a) * 0.5, "#ffb867", 9.0, 6.0, 0.45)


def goose(turn=0.0, head=0.0, small=False) -> K.Shape:
    """A Canada goose (or a gosling), walking towards +z."""
    S = K.S
    if small:
        body = K.blob(S.union(0.05, S.ellipsoid((0, 0.17, 0), (0.1, 0.09, 0.14)), S.sphere((0, 0.31, 0.1), 0.068)), (-0.15, 0.05, -0.2), (0.15, 0.42, 0.22), 150, 0.025).paint("#ffe07a", "#fff0ae")
        return (body + ball(0.02, 0.016, 0.035, 3, 6).at(0, 0.3, 0.18).paint("#e98a3a") + both(tube([(0.04, 0.1, 0), (0.045, 0.0, 0.03)], 0.012, 4)).paint("#e98a3a")).turn(turn)
    body = K.blob(S.union(0.09, S.ellipsoid((0, 0.42, -0.04), (0.2, 0.18, 0.33)), S.ellipsoid((0, 0.46, -0.36), (0.07, 0.05, 0.14))), (-0.26, 0.2, -0.56), (0.26, 0.66, 0.34), 200, 0.04).paint("#a88a6c", "#7c624b")
    chest = ball(0.15, 0.14, 0.12, 6, 9).at(0, 0.4, 0.2).paint("#efe4d2")
    neck = K.blob(S.union(0.05, S.chain([(0, 0.5, 0.2), (0, 0.68, 0.29), (0, 0.86, 0.27), (0, 0.96, 0.3)], [0.085, 0.062, 0.055, 0.06]), S.ellipsoid((0, 0.98, 0.34), (0.07, 0.068, 0.095))), (-0.14, 0.38, 0.05), (0.14, 1.1, 0.5), 190, 0.028).paint("#262634")
    cheeks = both(ball(0.02, 0.045, 0.05, 4, 7).at(0.055, 0.965, 0.34)).paint("#fff8ec")
    beak = ball(0.028, 0.022, 0.06, 4, 7).at(0, 0.965, 0.45).paint("#262634")
    wings = both(ball(0.045, 0.12, 0.25, 6, 9).turn(-10, "x").at(0.185, 0.45, -0.08)).paint("#6b5341", "#94785c")
    legs = both(tube([(0.075, 0.28, 0), (0.08, 0.03, 0.02)], 0.018, 5) + ball(0.05, 0.015, 0.07, 3, 6).at(0.08, 0.015, 0.05)).paint("#2f2c38")
    return (body + chest + neck.turn(head, "y", (0, 0, 0.24)) + cheeks.turn(head, "y", (0, 0, 0.24)) + beak.turn(head, "y", (0, 0, 0.24)) + wings + legs).turn(turn)


def sailboat(hull="#ff7a62", sail="#fff6e6", stripe="#2f8f86") -> K.Shape:
    S = K.S
    body = K.blob(S.smax and (lambda p: S.smax(S.ellipsoid((0, 0.34, 0), (1.15, 0.52, 0.4))(p), p[:, 1] - 0.36, 0.05)), (-1.3, -0.25, -0.5), (1.3, 0.5, 0.5), 260, 0.08).paint(hull, "#fff6e6", 0.05, 0.42)
    deck = box(1.5, 0.05, 0.5, 0.02).at(0, 0.38, 0).paint("#d9a05b")
    mast = tube([(0.08, 0.36, 0), (0.08, 3.1, 0)], 0.028, 6).paint("#e8d9bd")
    main = sheet(lambda u, v: (0.06 - 1.05 * u * (1 - v), 0.62 + 2.35 * v, 0.24 * np.sin(np.pi * np.clip(u, 0, 1)) * (1 - 0.7 * v)), 6, 7, 0.02).paint(sail)
    main.c[(main.p[:, 1] > 1.35) & (main.p[:, 1] < 1.75)] = K.light(stripe)
    jib = sheet(lambda u, v: (0.14 + 0.92 * u * (1 - v), 0.5 + 2.1 * v, 0.2 * np.sin(np.pi * np.clip(u, 0, 1)) * (1 - 0.7 * v)), 5, 6, 0.02).paint(hull)
    lantern = ball(0.06, None, None, 5, 7).at(0.08, 3.16, 0).paint("#fff1d6").glow(T.WARM, 3.4, 0.3)
    return body + deck + mast + main + jib + lantern


def ferry() -> K.Shape:
    """The little harbour ferry: two hulls, a long glass cabin, orange ends."""
    white, orange = "#fbf6ea", "#ff8a3c"
    parts = [both(box(5.2, 0.5, 0.7, 0.2, 2).at(0, 0.2, 0.75).turn(0)).paint(white)]
    parts = [box(5.4, 0.42, 0.62, 0.18, 2).at(0, 0.22, z).paint(white) for z in (-0.72, 0.72)]
    parts += [box(5.0, 0.95, 2.0, 0.24, 2).at(0, 0.86, 0).paint(white), box(5.08, 0.16, 2.08, 0.06).at(0, 0.5, 0).paint(orange)]
    parts += [box(1.3, 0.5, 1.4, 0.16, 2).at(0, 1.55, 0).paint(orange), T.windows(1.1, 0.26, 4, 1, 0.71, 5, 1, strength=2.4, fill=(0.8, 0.9)).at(0, 1.46, 0)]
    parts.append(T.windows(4.6, 0.44, 13, 1, 1.006, 3, 0.95, strength=2.6, fill=(0.82, 0.95)).at(0, 0.72, 0))
    parts += [ball(0.07, None, None, 4, 7).at(x, 1.98, 0).paint("#fff1d6").glow(c, 3.4, 0.0) for x, c in ((-0.5, "#ff5b4a"), (0.5, "#6cff9a"))]
    return join(parts)


def bridge(x0=-46.0, x1=-9.0, z=-40.0) -> K.Shape:
    """The suspension bridge over the narrows, its cables hung with lights."""
    green, parts = "#6fb39a", []
    a, b = x0 + 10.5, x1 - 8.0
    deck, tall = 3.1, 9.4
    for x in (a, b):
        for dz in (-0.55, 0.55):
            parts.append(tube([(x, 0, z + dz * 1.25), (x, tall, z + dz)], np.array([0.3, 0.17]), 6).paint(green))
        for y in (deck - 0.25, 5.4, 7.3, tall - 0.2):
            parts.append(box(0.28, 0.24, 1.3, 0.05).at(x, y, z).paint(green))
        parts.append(T.bulbs([(x, tall + 0.3, z)], ("#ff6b5a",), 0.14, 3.6, True, 3))
    parts.append(box(x1 - x0, 0.24, 1.3, 0.06).at((x0 + x1) / 2, deck, z).paint("#8fc4b0"))
    spots = []
    for dz in (0.6,):
        whole = []
        for p, q, low in (((x0, deck, 0), (a, tall, 0), None), ((a, tall, 0), (b, tall, 0), deck + 0.5), ((b, tall, 0), (x1, deck, 0), None)):
            t = np.linspace(0, 1, 13)
            x = p[0] + (q[0] - p[0]) * t
            y = p[1] + (q[1] - p[1]) * t
            sag = (p[1] - low) if low is not None else 1.1
            y = y - 4 * t * (1 - t) * sag
            line = np.stack([x, y, np.full_like(x, z + dz)], 1)
            whole.append(line[:-1])
            for i in range(1, 12):
                if y[i] > deck + 0.3:
                    parts.append(tube([(x[i], y[i], z + dz), (x[i], deck, z + dz)], 0.022, 3, False).paint(green))
            spots += [tuple(v) for v in line[::1]]
        parts.append(tube(np.concatenate([*whole, line[-1:]]), 0.08, 5, False).paint(green))
    parts.append(T.bulbs(spots, ("#fff0c8",), 0.11, 3.4, True, 8))
    return join(parts)


def sails(x, z) -> K.Shape:
    """The white tents on the harbour's pier."""
    parts = [box(6.4, 0.9, 2.2, 0.12, 1, (6, 0, 0)).at(x, 0.45, z).paint("#fbf6ea"), T.windows(6.0, 0.4, 16, 1, 1.11, 12, 0.9, strength=2.2).at(x, 0.3, z)]
    for i in range(5):
        cx = x - 2.4 + 1.2 * i
        parts.append(sheet(lambda u, v, cx=cx: (cx + (u - 0.5) * 1.3 * (1 - 0.86 * np.sin(np.pi * np.clip(v, 0, 1))), 0.9 + 1.75 * np.sin(np.pi * np.clip(v, 0, 1)) ** 1.6, z + 0.9 - 1.8 * v), 6, 9, 0.03).paint("#ffffff").glow("#cfe0ff", 0.75))
    return join(parts)


def city(place: Place) -> None:
    """Downtown across the water, on its tree-lined shore."""
    dice = K.dice_of(11)
    tones = ("#fbeed9", "#ffd9c4", "#cfe6ea", "#d7ecd9", "#e6dbf4", "#ffeec2", "#f7f2ea", "#bfdcec")
    tops = ("flat", "step", "dome", "slope", "flat", "flat")
    parts = []
    for row, (z, low, high, count) in enumerate(((-37.5, 6.0, 11.0, 13), (-34.2, 3.2, 7.2, 14), (-31.6, 1.6, 3.6, 13))):
        for i in range(count):
            x = -3.5 + 29.0 * (i + 0.5 * (row % 2)) / count + 0.7 * (dice.random() - 0.5)
            swell = math.exp(-(((x - 9.5) / 7.5) ** 2))
            h = low + (high - low) * (0.25 * dice.random() + 0.75 * swell)
            w = 1.25 + 0.75 * dice.random()
            parts.append(T.tower(w, h, 1.3 + 0.5 * dice.random(), tones[int(dice.integers(len(tones)))], int(dice.integers(1 << 30)), 0.5, 0.5, tops[int(dice.integers(len(tops)))], row == 2, 0.6).turn(8 * (dice.random() - 0.5)).at(x, 0.1, z))
    # the tower with the saucer on top
    look = join([cylinder(0.62, 8.6, 0.55, 0.05, 10).paint("#f7f2ea"), lathe(rounded([(0.5, 8.4), (1.5, 9.0), (1.5, 9.35), (0.7, 9.8), (0, 9.8)], 0.12, 2), 18).paint("#e3d6c0"), lathe([(1.515, 9.05), (1.515, 9.3)], 18).paint("#a9cfe0").glow("#ffd48a", 2.8), cylinder(0.05, 1.7, 0.02, 0.01, 5).at(0, 9.75, 0).paint("#ffffff"), ball(0.09, None, None, 4, 6).at(0, 11.5, 0).paint("#ff7a6b").glow("#ff5b4a", 3.4, 0.9)])
    parts.append(look.at(5.2, 0, -33.4))
    parts.append(sails(-2.6, -31.2))
    # the shore: a low sea wall and round trees
    parts.append(box(64, 0.5, 5.0, 0.15, 1, (10, 0, 0)).at(4, 0.02, -33.5).paint("#dccfb4", "#efe5cf"))
    for i in range(34):
        x = -26 + 54 * (i + 0.6 * dice.random()) / 34
        size = 0.55 + 0.45 * dice.random()
        tone = [("#2f7d4c", "#6cc07a"), ("#c4512f", "#ffa24a"), ("#1f6b4a", "#4aa56b"), ("#d98a2b", "#ffd05c")][int(dice.integers(4))]
        parts.append(ball(size, size * 0.95, size, 5, 8).at(x, 0.3 + size * 0.6, -30.6 - 0.8 * dice.random()).paint(*tone))
    place.add(*parts, to="far")


def build() -> Place:
    place = Place("seawall")
    add = place.add
    add(railing())
    # ---------- lamps along the water ----------
    for i, x in enumerate(LAMPS):
        shape, lights = T.globe_lamp(3.5, 2, basket=abs(x) < 10, seed=i)
        add(shape.at(x, 0.04, RAIL_Z + 0.42))
        place.lamp(x, lights[0][1], RAIL_Z + 0.42, "#ffc477", 15.0, 8.5, 0.75, 0.25)
    # ---------- the lawn's sides ----------
    tall = T.evergreen(4.4, 1.45, 1)
    add(tall.at(-11.2, 0, -2.5), T.evergreen(4.0, 1.35, 5).turn(40).at(11.7, 0, 3.0))
    add(T.leafy(3.5, 1.5, 3, "#a92c34", "#ff9a4a", 1500, puffs=17).at(-11.7, 0, 2.7), T.leafy(3.7, 1.5, 6, "#d9772a", "#ffd65a", 1500, puffs=17).at(11.3, 0, -2.4))
    add(T.leafy(2.7, 1.1, 9, "#c23b45", "#ff9d72", 700).at(-14.0, 0, 0.2), T.evergreen(3.1, 1.05, 8, lights=()).at(14.1, 0, 0.3))
    for side in (-1, 1):
        shape, lights = T.globe_lamp(2.45, 1, r=0.25)
        for z in (0.95, 5.1):
            add(shape.at(side * 9.45, 0, z))
            place.lamp(side * 9.45, lights[0][1], z, "#ffc06e", 10.0, 6.4, 0.4, 0.16)
        # strings of bulbs from the railing's lamps down the lawn's sides
        first = -6.6 if side < 0 else 8.6
        place.add(T.string((first, 3.3, RAIL_Z + 0.42), (side * 9.45, 2.72, 0.95), 17, 0.75, (T.WARM, "#ff9a6b", "#ffe3a0"), 0.062, 3.2, seed=side + 3), to="air")
        place.add(T.string((side * 9.45, 2.72, 0.95), (side * 9.45, 2.72, 5.1), 9, 0.45, (T.WARM, "#ff9a6b", "#ffe3a0"), 0.062, 3.2, seed=side + 7), to="air")
    add(T.bench().turn(90).at(-10.0, 0, -0.55), T.bench().turn(-90).at(10.0, 0, -0.55))
    add(T.planter(1.25, 0.62, 0.42, 2).turn(90).at(-9.7, 0, 2.25), T.planter(1.25, 0.62, 0.42, 3).turn(90).at(9.7, 0, 2.25))
    for x, z, r, seed in ((-13.0, -4.6, 0.75, 1), (-12.6, 5.0, 0.8, 2), (13.4, -4.4, 0.8, 3), (12.9, 5.4, 0.75, 4), (-9.9, -3.7, 0.5, 5), (9.8, -3.9, 0.45, 6)):
        add(T.bush(r, seed).at(x, 0, z))
    for x, z, seed in ((-9.2, -4.2, 4), (9.15, -4.45, 5), (-10.6, 4.55, 6), (10.4, 4.7, 7)):
        add(T.flowerbed(0.9, 0.7, 8, seed=seed).at(x, 0, z))
    # ---------- the path at the back ----------
    cart(place, -9.6, -6.0, 18)
    rack = join([tube(smooth_line([(x, 0, 0.0), (x, 0.55, 0.0), (x + 0.16, 0.68, 0), (x + 0.32, 0.55, 0.0), (x + 0.32, 0, 0.0)], 3), 0.03, 6) for x in (0, 0.75, 1.5, 2.25)]).paint("#2f8f86")
    add(rack.at(9.55, 0, -6.1))
    for i, (color, x) in enumerate((("#ff7a59", 9.55), ("#2f9fb5", 10.35), ("#ffc23f", 11.15))):
        add(T.bike(color).turn(52 + 4 * (i % 2)).at(x + 0.1, 0, -5.95))
    line = [(1.2, -6.35, 4), (1.95, -6.3, 0)]
    add(goose(84, -8).at(3.05, 0.02, -6.15), *[goose(84 + 6 * math.sin(i * 2.4), small=True).size(1.15).at(2.35 - 0.36 * i, 0.02, -6.12 + 0.07 * math.sin(i * 1.9)) for i in range(4)], goose(80, 30).at(0.72, 0.02, -6.2))
    del line
    add(T.bench(1.8, "#d89a58").turn(180).at(-5.0, 0.02, -6.35))
    # soft light over the middle of the lawn, from the strings and the lamps together
    for x, z in ((-4.2, 0.4), (4.2, 0.4), (0, 3.2), (0, -2.6)):
        place.lamp(x, 5.6, z, "#ffd9a0", 2.0, 9.5, 0.1, 0.8)
    # ---------- the bay ----------
    place.mover("boat-a", (-6.8, 0, -13.2), sailboat())
    place.mover("boat-b", (7.6, 0, -16.4), sailboat("#2f8f86", "#fff6e6", "#ffb347").turn(180).size(1.1))
    place.mover("ferry", (15.0, 0, -21.5), ferry())
    far = [T.ridge(-60, 70, -62, [(-44, 14, 15), (-28, 11.5, 12), (-13, 15.5, 14), (0, 12, 11), (11, 16.5, 13), (24, 12.5, 12), (38, 15, 14), (54, 12, 13)], 9, "#3f7f86", "#86b3c6", "#ffffff", 8.6, 90, 6, 2),
           T.ridge(-60, 70, -50, [(-46, 8, 13), (-30, 6.6, 12), (-16, 7.6, 12), (-2, 5.4, 10), (30, 6.4, 12), (46, 8.4, 14), (60, 6.5, 12)], 8, "#23685c", "#3f8f74", "#ffffff", 99, 84, 5, 5)]
    add(*far, to="far")
    add(bridge(), to="far")
    city(place)
    for i, (x, y, z, w) in enumerate(((-34, 17.5, -58, 11), (-12, 21, -60, 9), (13, 19.5, -58, 12), (36, 18, -58, 10), (24, 23.5, -61, 7), (-52, 21, -60, 9))):
        add(T.cloud(w, i + 1).at(x, y, z), to="far")
    return place
