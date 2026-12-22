"""中式庭院戏台: an old opera stage in a garden. A jade roof with its corners up, a drum, a gong and the usual
table and two chairs under it, a couplet on its pillars; stone lions, garden walls with a moon gate,
bamboo, a plum in flower, a fish pond, and strings of red lanterns down both sides."""

from __future__ import annotations

import math

import numpy as np

import kit as K
import things as T
from kit import S, ball, box, both, cylinder, join, lathe, mirrored, rounded, sheet, smooth_line, tube
from place import Place

RED, DEEP, GOLD, JADE = "#d2402f", "#8e2230", "#f2b544", "#2f9a80"
STONE, DARK, WOOD = "#e6dcc6", "#5d6570", "#a8683c"
SILK = "#ff5a3c"
FRONT = -5.4  # the stage's front edge


def lantern(r=0.27, color=SILK, strength=1.9, tassel=True) -> K.Shape:
    """A round paper lantern hanging from its ring (its middle at the origin)."""
    body = lathe([(r * 0.42, -0.72 * r)] + [(r * (0.42 + 0.62 * math.sin(math.pi * t)), r * (-0.72 + 1.44 * t)) for t in np.linspace(0.14, 0.86, 5)] + [(r * 0.42, 0.72 * r)], 10)
    body = body.paint(color, "#ff7d55").glow("#ff7a3d", strength)
    caps = join([lathe([(0, 0), (r * 0.48, 0), (r * 0.46, 0.05), (0, 0.05)], 8).at(0, y, 0) for y in (-0.72 * r - 0.03, 0.72 * r - 0.02)]).paint(GOLD)
    parts = [body.halo(r * 4.6, "#ff6a35", 0.36), caps]
    if tassel:
        parts.append(lathe([(0.018, 0), (0.05, r * 0.9), (0, r * 0.9)], 5).turn(180, "x").at(0, -0.72 * r - 0.02, 0).paint(RED, "#ff8a5c"))
    return join(parts)


def lanterns(a, b, count, sag, r=0.27) -> tuple[K.Shape, np.ndarray]:
    """A line of lanterns; its shape, and where they hang."""
    line = T.hung(a, b, sag, 10)
    t = (np.arange(count) + 0.5) / count
    at = np.stack([np.interp(t, np.linspace(0, 1, len(line)), line[:, i]) for i in range(3)], 1)
    at[:, 1] -= r * 0.75 + 0.1
    return join([tube(line, 0.014, 3, False).paint("#5a3a2a"), *[lantern(r).turn(17 * i).at(*p) for i, p in enumerate(at)], *[tube([(p[0], p[1] + 0.72 * r, p[2]), (p[0], p[1] + 0.75 * r + 0.12, p[2])], 0.01, 3, False).paint("#5a3a2a") for p in at]]), at


def roof(half, front, back, eave, top, lift, color=JADE, trim=GOLD) -> K.Shape:
    """A tiled roof whose corners sweep up; its eave's edge along z = front."""
    middle = (front + back) / 2

    def slope(u, v, side=1):
        x = (u - 0.5) * 2 * half
        k = np.clip(np.abs(x) / half, 0, 1)
        # (from the eave, v = 0, up to the ridge: steep at the top, nearly flat at the edge)
        run = np.clip(v, 0, 1)
        reach = (front - middle) * side
        z = middle + reach * (1 - run) * (1 + 0.1 * k**6)
        y = eave + (top - eave) * run**1.55 + lift * k**5 * (1 - run) ** 1.3
        row = np.abs(np.sin(np.pi * (x / 0.46)))
        return x * (1 + 0.035 * k**6 * (1 - run)), y + 0.085 * row, z

    parts = [sheet(lambda u, v: slope(u, v, 1), int(half * 2 / 0.153), 6, 0.1).paint(color, "#58c3a2", eave - 0.1, top)]
    parts.append(sheet(lambda u, v: slope(u, v, -1), int(half * 2 / 0.23), 4, 0.1, back=False).paint(color, "#58c3a2", eave - 0.1, top))
    # round tile ends along the eave, a beam under it
    count = int(half * 2 / 0.46)
    for i in range(count):
        u = (i + 0.5) / count
        x, y, z = slope(np.array(u), np.array(0.0))
        parts.append(ball(0.1, 0.1, 0.05, 3, 6).at(float(x), float(y) - 0.06, float(z) + 0.03).paint(trim))
    # the ridge, with a curl at each end and a pearl in the middle
    parts.append(box(half * 1.72, 0.26, 0.24, 0.08, 1).at(0, top + 0.12, middle).paint("#f4e6c8"))
    curl = tube(smooth_line([(half * 0.84, top + 0.12, middle), (half * 0.93, top + 0.26, middle), (half * 0.965, top + 0.62, middle), (half * 0.9, top + 0.86, middle), (half * 0.83, top + 0.74, middle)], 4), np.linspace(0.17, 0.06, 17), 7)
    parts.append(both(curl).paint("#f4e6c8", trim))
    parts.append(ball(0.26, 0.28, 0.26, 7, 11).at(0, top + 0.5, middle).paint("#ffd76a").glow("#ffcf70", 1.4))
    parts.append(lathe(rounded([(0.3, 0), (0.2, 0.12), (0.12, 0.2)], 0.04, 1), 10).at(0, top + 0.2, middle).paint(trim))
    return join(parts)


def couplet(text: str, high: float) -> K.Shape:
    """A line of gold characters down a black board (its middle at the origin)."""
    step = high / len(text)
    board = box(0.52, high + 0.3, 0.07, 0.06, 1).paint("#2b2130") + box(0.58, high + 0.36, 0.04, 0.05, 1).at(0, 0, -0.02).paint(GOLD)
    return join([board, *[K.letters(c, step * 0.86, 0).at(0, high / 2 - step * (i + 0.5), 0.045).paint("#ffd873").glow("#ffb84a", 0.55) for i, c in enumerate(text)]])


def lion() -> K.Shape:
    """A round little guardian lion, facing +z, on its block."""
    block = box(1.0, 0.62, 1.05, 0.08, 2).at(0, 0.31, 0).paint("#cfc6b4", "#ece4d2") + box(1.12, 0.12, 1.17, 0.05).at(0, 0.62, 0).paint("#ece4d2") + box(1.12, 0.12, 1.17, 0.05).at(0, 0.06, 0).paint("#bdb4a3")
    y = 0.68
    body = S.union(0.12, S.ellipsoid((0, y + 0.34, -0.12), (0.29, 0.34, 0.34)), S.ellipsoid((0, y + 0.46, 0.08), (0.25, 0.3, 0.24)), S.mirror(S.capsule((0.17, y + 0.42, 0.2), (0.19, y + 0.05, 0.3), 0.085, 0.1)), S.mirror(S.ellipsoid((0.27, y + 0.12, -0.02), (0.13, 0.13, 0.24))))
    curls = [(math.sin(a) * 0.33 * math.cos(e), y + 0.92 + 0.32 * math.sin(e), 0.06 + 0.3 * math.cos(a) * math.cos(e) - 0.1) for e in (-0.5, 0.15, 0.75) for a in np.arange(0, math.tau, math.tau / 8) + e if math.cos(a) * math.cos(e) < 0.45]
    mane = S.union(0.05, *[S.sphere(c, 0.115) for c in curls], S.sphere((0, y + 0.92, 0.0), 0.3))
    face = S.union(0.05, S.ellipsoid((0, y + 0.92, 0.16), (0.25, 0.24, 0.2)), S.ellipsoid((0, y + 0.84, 0.33), (0.15, 0.1, 0.09)), S.mirror(S.sphere((0.2, y + 1.14, 0.1), 0.075)))
    stone = K.blob(body, (-0.5, y - 0.05, -0.6), (0.5, y + 0.85, 0.5), 420, 0.05, True).paint("#ddd3bf", "#f3ebda")
    stone += K.blob(mane, (-0.5, y + 0.45, -0.5), (0.5, y + 1.45, 0.4), 560, 0.045, True).paint("#6fb8a2", "#a9dcc8")
    stone += K.blob(face, (-0.35, y + 0.6, -0.1), (0.35, y + 1.28, 0.5), 400, 0.035, True).paint("#ddd3bf", "#f8f1e2")
    eyes = both(ball(0.038, 0.045, 0.02, 4, 7).at(0.1, y + 0.99, 0.342)).paint("#3a3440")
    nose = ball(0.05, 0.035, 0.03, 4, 7).at(0, y + 0.9, 0.415).paint("#d2705a")
    orb = ball(0.15, None, None, 6, 10).at(0.25, y + 0.14, 0.4).paint(GOLD, "#ffe08a")
    tail = ball(0.1, 0.17, 0.09, 5, 8).at(0, y + 0.42, -0.47).paint("#6fb8a2", "#a9dcc8")
    return join([block, stone, eyes, nose, orb, tail])


def stone_lantern() -> K.Shape:
    base = lathe(rounded([(0.42, 0), (0.42, 0.1), (0.3, 0.18), (0.15, 0.28), (0.13, 0.72), (0.3, 0.86), (0.36, 0.92), (0.36, 0.98)], 0.04, 1), 6).paint("#c9c0ae", "#ebe3d2")
    room = lathe([(0.26, 0.98), (0.26, 1.34)], 6).paint("#ffe6b8").glow("#ffc069", 2.6).halo(1.7, "#ffae58", 0.4)
    posts = K.around(box(0.07, 0.38, 0.07, 0.02).at(0.0, 1.16, 0.285), 6).paint("#d8cfbd")
    top = lathe(rounded([(0.62, 1.34), (0.6, 1.4), (0.3, 1.58), (0.12, 1.66), (0.12, 1.72), (0.0, 1.9)], 0.05, 2), 6).paint("#8f978f", "#c3cabd")
    return join([base, room, posts, top])


def bamboo(count=7, h=3.4, seed=1) -> K.Shape:
    dice = K.dice_of(seed)
    parts = []
    for i in range(count):
        a, r = i * 2.4, 0.16 + 0.42 * math.sqrt(i / count)
        x, z, tall = math.sin(a) * r, math.cos(a) * r, h * (0.72 + 0.3 * dice.random())
        lean = np.array([math.sin(a), 0, math.cos(a)]) * (0.25 + 0.2 * dice.random())
        stem = [np.array([x, 0, z]) + lean * (t**2) + np.array([0, tall * t, 0]) for t in np.linspace(0, 1, 6)]
        parts.append(tube(stem, 0.05, 5, False).paint("#5f9d4a", "#a5d06a"))
        parts += [lathe([(0.05, -0.02), (0.068, 0), (0.05, 0.02)], 6).at(*stem[k]).paint("#c5e08a") for k in range(1, 5)]
        for k in range(8):
            t = 0.42 + 0.56 * k / 8
            q = np.array([x, 0, z]) + lean * t * t + np.array([0, tall * t, 0])
            b = k * 2.2 + i
            leaf = ball(0.055, 0.014, 0.25, 3, 4).at(0, 0, 0.21).turn(28 + 14 * dice.random(), "x").turn(math.degrees(b)).at(*q)
            parts.append(leaf.paint("#5fae54", "#a7d97a"))
    return join(parts)


def pond(w=2.5, d=3.4) -> K.Shape:
    dice = K.dice_of(3)
    ring = [(math.sin(a) * w / 2, math.cos(a) * d / 2) for a in np.linspace(0, math.tau, 24, endpoint=False)]
    water = K.extrude([(x, z) for x, z in ring], 0).turn(-90, "x").at(0, 0.05, 0).paint("#2f8fa0").glow("#1d3f77", 0.35)
    parts = [water]
    for i, (x, z) in enumerate(ring):
        s = 0.2 + 0.1 * dice.random()
        parts.append(ball(s, s * 0.72, s * 0.95, 4, 7).turn(40 * i).at(x * 1.05, 0.08, -z * 1.05).paint("#a9a79b", "#dcd8ca"))
    for x, z, r in ((-0.55, -0.7, 0.3), (0.5, 0.5, 0.34), (-0.2, 1.05, 0.24), (0.55, -0.9, 0.22), (-0.65, 0.35, 0.2)):
        parts.append(lathe([(r * 0.98, 0.0), (r, 0.03), (0, 0.01)], 11, 330).turn(60 * x + 90 * z).at(x, 0.07, z).paint("#3f9c5e", "#6cc27c"))
    for x, z in ((-0.5, -0.62), (0.42, 0.62)):
        for tier, (r, up) in enumerate(((0.17, 0.05), (0.11, 0.1))):
            parts += [ball(0.055, 0.03, 0.1, 3, 6).turn(-34 - 20 * tier, "x").at(0, 0.03, r * 0.7).turn(60 * k + 30 * tier).at(x, 0.09 + up, z).paint("#ff9fbd", "#ffd9e4") for k in range(6)]
        parts.append(ball(0.05, 0.06, 0.05, 4, 6).at(x, 0.22, z).paint("#ffd96a"))
    for x, z, turn, color in ((0.1, -0.35, 30, "#ff7a3d"), (-0.35, 0.72, -50, "#fff1e2"), (0.6, -0.15, 140, "#ffb03d")):
        fish = ball(0.055, 0.035, 0.17, 4, 7).paint(color) + ball(0.075, 0.012, 0.06, 3, 5).at(0, 0, -0.19).paint(color)
        parts.append(fish.turn(turn).at(x, 0.062, z))
    return join(parts)


def garden_wall(length, h=2.3, gate=None, shapes=(), plain=False) -> K.Shape:
    """A white wall along x facing +z, with a tiled cap; `gate`: where its round gate is; `shapes`: its lattice windows (x, kind)."""
    a, b = -length / 2, length / 2
    outline = [(a, 0), (b, 0), (b, h), (a, h)]
    holes = []
    if gate is not None:
        r = 0.98
        turn = [(gate + math.sin(t) * r, 0.98 - math.cos(t) * r) for t in np.linspace(0.3, math.tau - 0.3, 22)]
        outline = [(a, 0), (gate - math.sin(0.3) * r, 0), *turn[::-1], (gate + math.sin(0.3) * r, 0), (b, 0), (b, h), (a, h)]
    kinds = {"round": [(math.sin(t) * 0.42, math.cos(t) * 0.42) for t in np.linspace(0, math.tau, 18, endpoint=False)], "fan": [(math.sin(t) * 0.78, math.cos(t) * 0.78 - 0.5) for t in np.linspace(-0.75, 0.75, 9)] + [(math.sin(t) * 0.36, math.cos(t) * 0.36 - 0.5) for t in np.linspace(0.75, -0.75, 6)], "six": [(math.sin(t) * 0.46, math.cos(t) * 0.46) for t in np.linspace(0, math.tau, 6, endpoint=False)]}
    parts = []
    for x, kind in shapes:
        line = [(x + px, 1.38 + py) for px, py in kinds[kind]]
        holes.append(line)
        frame = np.array(line)
        parts.append(tube(np.concatenate([[(px, py, 0.07) for px, py in frame], [(frame[0][0], frame[0][1], 0.07)]]), 0.05, 5, False).paint(DARK))
        bars = [((x - 0.4, 1.38), (x + 0.4, 1.38)), ((x, 0.98), (x, 1.78)), ((x - 0.28, 1.1), (x + 0.28, 1.66)), ((x + 0.28, 1.1), (x - 0.28, 1.66))]
        parts += [tube([(p[0], p[1], 0), (q[0], q[1], 0)], 0.022, 4, False).paint(DARK) for p, q in bars]
    wall = K.extrude(outline, 0.24, 0, holes).paint("#efe7d8", "#fffaf0")
    if gate is not None:
        parts.append(tube([(gate + math.sin(t) * 1.03, 0.98 - math.cos(t) * 1.03, 0.1) for t in np.linspace(0.32, math.tau - 0.32, 22)], 0.07, 6, False).paint(DARK, "#7d8691"))
    row = lambda u: 0.0 * u if plain else 0.05 * np.abs(np.sin(np.pi * u * length / 0.36))  # noqa: E731
    for side in (1, -1):
        parts.append(sheet(lambda u, v, side=side: (a - 0.1 + (length + 0.2) * u, h + 0.34 - 0.3 * np.clip(v, 0, 1) ** 0.8 + row(u), side * (0.03 + 0.36 * v)), int(length / (2 if plain else 0.12)), 2, 0.06, back=False).paint(DARK, "#8b95a0"))
    parts.append(tube([(a - 0.1, h + 0.42, 0), (b + 0.1, h + 0.42, 0)], 0.085, 6).paint("#747d88"))
    parts.append(box(length, 0.3, 0.32, 0.05).at(0, 0.15, 0).paint("#a9a79b", "#c9c6b8") if gate is None else join([box(gate - 0.4 - a, 0.3, 0.32, 0.05).at((a + gate - 0.4) / 2, 0.15, 0), box(b - gate - 0.4, 0.3, 0.32, 0.05).at((b + gate + 0.4) / 2, 0.15, 0)]).paint("#a9a79b", "#c9c6b8"))
    return wall + join(parts)


def stage(place: Place) -> None:
    add = place.add
    deep = 4.2
    z = FRONT - deep / 2
    add(box(15.4, 0.7, deep, 0.09, 2, (14, 0, 3)).at(0, 0.35, z).paint("#7a2a2c", "#a23a35"), box(15.7, 0.13, deep + 0.24, 0.055, 1, (20, 0, 5)).at(0, 0.74, z).paint("#c98a56"))
    for i in range(24):
        add(K.card(0.035, deep).turn(-90, "x").at(-7.5 + 15 * i / 23, 0.812, z).paint("#9c6238"))
    # its front: lacquered panels with a gold cloud on each
    for i in range(9):
        x = -6.72 + 1.68 * i
        add(box(1.42, 0.44, 0.06, 0.05).at(x, 0.36, FRONT + 0.02).paint(RED), K.card(1.24, 0.035).at(x, 0.54, FRONT + 0.056).paint(GOLD), K.card(1.24, 0.035).at(x, 0.18, FRONT + 0.056).paint(GOLD))
        add(join([lathe([(0.09, 0), (0, 0.02)], 8).turn(90, "x").at(x + dx, 0.36 + dy, FRONT + 0.055) for dx, dy in ((-0.17, -0.02), (0, 0.045), (0.17, -0.02), (0.31, -0.045), (-0.31, -0.045))]).paint(GOLD))
    # pillars, beams, the board over the stage, the couplet
    for x in (-7.15, -3.5, 3.5, 7.15):
        for pz in (FRONT - 0.42, FRONT - deep + 0.4):
            add(lathe(rounded([(0.27, 0.78), (0.27, 0.9), (0.175, 1.0), (0.172, 2.2), (0.168, 3.4), (0.165, 4.72)], 0.05, 1), 10).at(x, 0, pz).paint(RED), *[lathe([(0.17, y - 0.04), (0.205, y), (0.17, y + 0.04)], 10).at(x, 0, pz).paint(GOLD) for y in (1.18, 4.42)])
    add(box(15.2, 0.3, 0.24, 0.07, 1, (12, 0, 0)).at(0, 4.62, FRONT - 0.42).paint("#2f7f8a", "#4fb0ad"), box(15.2, 0.09, 0.28, 0.03).at(0, 4.44, FRONT - 0.42).paint(GOLD))
    for i in range(15):
        add(K.brick(0.34, 0.16, 0.05).at(-6.6 + 13.2 * i / 14, 4.63, FRONT - 0.29).paint(GOLD if i % 2 else "#ff8f6b"))
    # (hide in the crowd and you're nowhere to be found; show a horse's hoof and somebody knows)
    for x, text in ((-7.15, "藏进人群无处觅"), (7.15, "露出马脚有人知")):
        add(couplet(text, 2.75).at(x, 2.75, FRONT - 0.2))
    add(box(3.1, 0.95, 0.1, 0.09, 2).at(0, 4.62, FRONT - 0.2).paint("#2b2130"), box(3.24, 1.09, 0.06, 0.1, 2).at(0, 4.62, FRONT - 0.24).paint(GOLD), K.letters("大隐于市", 0.66, 0).at(0, 4.62, FRONT - 0.14).paint("#ffd873").glow("#ffbf55", 1.1))
    # the back of the stage: a painted screen, clouds and a sun; curtains gathered at both ends
    back = FRONT - deep + 0.3
    add(box(13.6, 3.7, 0.1, 0.03, 1, (30, 9, 0)).at(0, 2.65, back).paint("#1f6f78", "#e8b38c"))
    add(lathe([(0.92, 0.0), (0, 0.02)], 26).turn(90, "x").at(0, 3.05, back + 0.25).paint("#ffd76a", "#fff0b0").glow("#ffb84a", 0.9))
    for x, y, w in ((-4.4, 1.95, 1.0), (-2.2, 1.6, 0.8), (2.4, 1.7, 0.9), (4.6, 2.05, 1.1), (0.4, 1.45, 0.85)):
        add(join([lathe([(0.34 * w, 0), (0, 0.03)], 12).size(1, 1, 0.72).turn(90, "x").at(x + dx * w, y + dy * w, back + 0.3) for dx, dy in ((-0.45, 0), (0, 0.13), (0.45, 0.02), (0.82, -0.07), (-0.82, -0.07))]).paint("#fff4e2"))
    for side in (-1, 1):
        fold = lambda u, v, side=side: (side * (6.95 - 1.55 * u * (1 - 0.72 * np.sin(np.pi * np.clip(v, 0, 1)) ** 2)), 0.85 + 3.55 * v, back + 1.1 + 0.1 * np.sin(u * 26))  # noqa: E731
        add(sheet(fold, 26, 7, 0.05).paint(DEEP, RED), K.ring(0.42, 0.05, 12, 5).size(1, 1, 0.55).at(side * 6.72, 2.62, back + 1.1).paint(GOLD))
    add(sheet(lambda u, v: (-6.9 + 13.8 * u, 4.42 - (0.42 + 0.2 * np.abs(np.sin(np.pi * u * 6))) * v, FRONT - 0.62 + 0.05 * np.sin(u * 90)), 70, 3, 0.04).paint(RED), T.bulbs([(-6.6 + 13.2 * i / 20, 4.02 - 0.18 * abs(math.sin(math.pi * 6 * i / 20)), FRONT - 0.5) for i in range(21)], ("#ffd98a",), 0.045, 2.6, True, 5))
    # what's on it: a big drum, a gong, a table and two chairs, weapons in their rack
    drum = lathe(rounded([(0.62, 0), (0.78, 0.34), (0.62, 0.68)], 0.5, 4), 16).paint("#c8322b", "#e2523f") + lathe([(0.6, 0.68), (0, 0.7)], 16).paint("#fff0d2") + K.around(ball(0.035, None, None, 3, 5).at(0, 0.62, 0.655), 16).paint(GOLD)
    add(drum.turn(64, "x").at(-5.2, 1.36, -6.75), both(tube(smooth_line([(0.6, 0.02, -0.25), (0.5, 0.5, 0), (0.6, 0.02, 0.45)], 4), 0.05, 6)).paint(WOOD).at(-5.2, 0.8, -6.75))
    gong = lathe(rounded([(0.66, -0.06), (0.6, 0.02), (0.2, 0.02), (0.16, 0.1), (0, 0.1)], 0.03, 1), 20).turn(90, "x")
    add(gong.at(5.2, 1.86, -6.6).paint("#e0a03a", "#ffd76a"), both(tube([(0.86, 0.02, 0), (0.86, 1.95, 0)], 0.055, 7)).at(5.2, 0.8, -6.66).paint(RED), tube(smooth_line([(-1.12, 1.92, 0), (-0.8, 2.02, 0), (0.8, 2.02, 0), (1.12, 1.92, 0)], 3), 0.06, 7).at(5.2, 0.8, -6.66).paint(RED))
    add(box(1.7, 0.08, 0.85, 0.03).at(0, 1.56, -7.0).paint("#ffd76a"), sheet(lambda u, v: (-0.83 + 1.66 * u, 1.53 - 0.62 * v, -6.56 + 0.012 * np.sin(u * 40)), 8, 3, 0.03).paint("#e8553f"), box(1.4, 0.05, 0.02, 0.01).at(0, 1.05, -6.535).paint(GOLD), both(box(0.09, 0.72, 0.09, 0.03).at(0.74, 1.18, -7.3)).paint(WOOD))
    add(lathe(rounded([(0.07, 0), (0.13, 0.08), (0.1, 0.19), (0.04, 0.22)], 0.04, 2), 9).at(0.15, 1.6, -6.95).paint("#4f9fc8", "#bfe3f0"), both(cylinder(0.05, 0.07, 0.06, 0.01, 8).at(0.42, 1.6, -6.85)).paint("#fff4e2"))
    for side in (-1, 1):
        chair = box(0.62, 0.07, 0.58, 0.03).at(0, 0.48, 0).paint(RED) + box(0.56, 0.62, 0.06, 0.05).at(0, 0.86, -0.27).paint(RED) + ball(0.13, 0.13, 0.02, 4, 10).at(0, 0.92, -0.23).paint(GOLD) + both(K.brick(0.06, 0.48, 0.06).at(0.26, 0.24, 0.24) + K.brick(0.06, 0.48, 0.06).at(0.26, 0.24, -0.24)).paint(WOOD)
        add(chair.turn(side * -24).at(side * 1.7, 0.8, -7.0))
    add(roof(8.75, FRONT + 0.45, FRONT - deep - 0.45, 4.95, 7.0, 1.0))
    # steps at both ends
    for side in (-1, 1):
        for i in range(3):
            add(box(0.42, 0.25 * (3 - i), 1.5, 0.05).at(side * (7.95 + 0.4 * i), 0.125 * (3 - i), -6.9).paint(STONE))


def build() -> Place:
    place = Place("courtyard")
    add = place.add
    stage(place)
    for x, pz, power in ((-4.6, -6.3, 8.5), (0, -6.2, 8.5), (4.6, -6.3, 8.5)):
        place.lamp(x, 4.0, pz, "#ffc987", power, 6.5, 0.2, 0.3)
    # the lanterns hung before the stage are the game's own (questSpots.ts): only their light is here
    for x in (-5.25, -1.75, 1.75, 5.25):
        place.lamp(x, 2.62, -4.85, "#ff9a55", 5.5, 5.5, 0.4, 0.2)
    beast = lion()
    add(beast.turn(14).at(-9.0, 0, -4.95), mirrored(beast).turn(-14).at(9.0, 0, -4.95))
    # ---------- the garden on the left ----------
    add(garden_wall(13.6, 2.35, gate=1.2, shapes=((-3.4, "fan"), (4.6, "six"))).turn(90).at(-12.7, 0, 0.6))
    add(bamboo(8, 3.5, 1).at(-11.3, 0, -3.1), bamboo(6, 2.9, 2).at(-11.8, 0, 5.3), T.leafy(3.5, 1.5, 12, "#e0a02c", "#ffe27a", 1500, puffs=17).at(-11.5, 0, 2.75))
    # ---------- and on the right ----------
    add(garden_wall(13.6, 2.35, shapes=((-4.4, "round"), (0.2, "fan"), (4.6, "round"))).turn(-90).at(12.9, 0, 0.6))
    add(T.leafy(3.3, 1.4, 21, "#f07fa6", "#ffd9e6", 1400, "#5a4038", 16).at(11.2, 0, -2.5), bamboo(7, 3.2, 4).at(12.0, 0, 5.4), pond().at(11.1, 0, 2.1))
    for x, pz, seed in ((9.75, 3.9, 11), (12.2, -0.4, 12), (-10.3, 4.6, 13), (-12.0, -0.9, 14)):
        add(T.bush(0.5, seed, "#2f7d4c", "#7cc87a").at(x, 0, pz))
    for side in (-1, 1):
        add(stone_lantern().at(side * 9.65, 0, -0.75))
        place.lamp(side * 9.65, 1.16, -0.75, "#ffb35e", 5.5, 5.0, 0.4, 0.1)
        for pz in (1.0, 3.0) if side < 0 else (0.75,):
            add(join([box(0.42, 0.09, 1.55, 0.035).at(0, 0.5, 0).paint("#c07a45"), *[K.brick(0.07, 0.46, 0.07).at(dx, 0.23, dz).paint(WOOD) for dx in (-0.13, 0.13) for dz in (-0.62, 0.62)]]).at(side * 9.85, 0, pz))
        # lanterns down the side, from the roof's corner to a pole at the front
        post = np.array([side * 9.5, 3.55, 5.3])
        line, spots = lanterns((side * 8.6, 4.75, FRONT + 0.1), post, 7, 0.75, 0.25)
        add(line, to="air")
        add(lathe(rounded([(0.2, 0), (0.2, 0.12), (0.08, 0.24), (0.06, 3.6), (0.0, 3.7)], 0.04, 1), 8).at(post[0], 0, post[2]).paint(RED), ball(0.12, None, None, 5, 8).at(post[0], 3.7, post[2]).paint(GOLD))
        for i in (1, 3, 5):
            place.lamp(*spots[i], "#ff9352", 6.0, 5.8, 0.36, 0.16)
    for x, z in ((-3.8, 0.6), (3.8, 0.6), (0, 2.8)):
        place.lamp(x, 5.4, z, "#ffcf98", 2.2, 9.0, 0.1, 0.8)
    # ---------- beyond the walls ----------
    add(garden_wall(40, 2.7, plain=True).at(0, 0, -11.2), to="far")
    dice = K.dice_of(5)
    for i in range(15):
        x = -21 + 42 * i / 14 + dice.random()
        if abs(x) < 6:
            continue
        s = 1.2 + 0.9 * dice.random()
        add(ball(s, s * 1.05, s, 6, 9).at(x, 1.6 + s * 0.8, -13.4 - 1.5 * dice.random()).paint(*[("#2f7d4c", "#6cc07a"), ("#d98a2b", "#ffd05c"), ("#1f6b4a", "#4aa56b")][int(dice.integers(3))]), to="far")
    pagoda = []
    for i in range(6):
        w = 2.5 - 0.27 * i
        y = 1.95 * i
        pagoda += [box(w, 1.55, w, 0.1).at(0, y + 0.75, 0).paint("#d9553f", "#ee7a55"), T.windows(w * 0.8, 0.8, 3, 1, w / 2 + 0.02, 30 + i, 1, strength=2.4, fill=(0.6, 0.9)).at(0, y + 0.4, 0)]
        pagoda.append(lathe(rounded([(w * 1.02, 1.5), (w * 0.98, 1.6), (w * 0.6, 1.95), (w * 0.52, 2.0)], 0.05, 1), 4).turn(45).at(0, y, 0).paint("#2f7f72", "#54b79c"))
    pagoda.append(cylinder(0.09, 1.9, 0.02, 0.01, 6).at(0, 11.7, 0).paint(GOLD))
    add(join(pagoda).at(-14.5, 0, -24), to="far")
    for i, x in enumerate((-26, 13, 19, 25, 31)):
        add(T.tower(3.2, 6 + 3.5 * dice.random(), 3, ("#f0d9bd", "#d8c0dc", "#c3d8de")[i % 3], 60 + i, 0.8, 0.8, "flat", False, 0.55).at(x, 0, -32 + 2 * dice.random()), to="far")
    add(T.ridge(-60, 60, -52, [(-40, 9, 16), (-18, 12, 15), (6, 9.5, 15), (28, 13, 16), (48, 9, 14)], 8, "#3b7a78", "#7fa8b8", "#ffffff", 11, 60, 4, 4), to="far")
    for i, (x, y, z, w) in enumerate(((-24, 15, -48, 10), (16, 18, -50, 11), (34, 14, -48, 8))):
        add(T.cloud(w, i + 20).at(x, y, z), to="far")
    return place
