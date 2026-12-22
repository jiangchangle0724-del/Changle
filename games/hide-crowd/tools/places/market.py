"""列治文夜市: a parking lot full of light. Four stalls under giant snacks, claw machines full of 团子, a
balloon booth, tables under umbrellas, a neon sign with running bulbs, a lucky cat; behind it a big wheel
turning and a carousel, with a lit train going by on its rail."""

from __future__ import annotations

import math

import numpy as np

import kit as K
import things as T
from kit import S, ball, box, both, brick, card, cylinder, join, lathe, rounded, sheet, smooth_line, tube
from place import Place

CREAM = "#fff3de"
WOOD = "#b9743f"
#: the stalls, left to right (the rules' STALLS): colour, a darker one, its sign, its neon
STALLS = (
    (-5.25, "#ee4b3a", "#c93326", "烤鱿鱼", "#ff6a4d"),
    (-1.75, "#22a18c", "#14796a", "咖喱鱼蛋", "#46ffd0"),
    (1.75, "#8a5bd0", "#6539a8", "珍珠奶茶", "#c08bff"),
    (5.25, "#f3a92a", "#cf8414", "旋风土豆", "#ffd24a"),
)
#: the 团子's eight colours (styles.css --seat-0 to --seat-7)
SEATS = ("#ff5fa2", "#31b9ff", "#f5df3b", "#4be38f", "#b072ff", "#ff8c42", "#f5f4fd", "#b5784a")


def dango(color: str, size=0.3) -> K.Shape:
    """A plush 团子 (the game's own: a die with round corners and a face), facing +z."""
    s = size
    body = box(s, s, s * 0.8, s * 0.3, 1).paint(color)
    face = both(ball(s * 0.055, s * 0.08, s * 0.03, 3, 6).at(s * 0.17, s * 0.05, s * 0.4)).paint("#1b1836") + ball(s * 0.07, s * 0.07, s * 0.02, 3, 6).at(0, s * 0.31, s * 0.36).paint("#1b1836")
    cheeks = both(ball(s * 0.075, s * 0.05, s * 0.02, 3, 6).at(s * 0.29, -s * 0.07, s * 0.38)).paint("#ff8fb0")
    mouth = tube([(-s * 0.08, -s * 0.09, s * 0.405), (0, -s * 0.14, s * 0.41), (s * 0.08, -s * 0.09, s * 0.405)], s * 0.022, 3, False).paint("#1b1836")
    return join([body, face, cheeks, mouth])


# ---------- the giant snacks over the stalls ----------
def squid() -> K.Shape:
    """A grilled squid on a stick."""
    glaze, deep = "#ff9a63", "#e0563a"
    hood = K.blob(S.union(0.08, S.ellipsoid((0, 0.62, 0), (0.33, 0.6, 0.24)), S.mirror(S.ellipsoid((0.3, 0.92, 0), (0.2, 0.17, 0.07)))), (-0.62, -0.1, -0.35), (0.62, 1.35, 0.35), 420, 0.06, True).paint(deep, glaze)
    legs = [tube(smooth_line([(math.sin(a) * 0.16, 0.12, math.cos(a) * 0.12), (math.sin(a) * 0.3, -0.16, math.cos(a) * 0.22), (math.sin(a) * 0.36, -0.42, math.cos(a) * 0.26), (math.sin(a) * (0.5 if i % 2 else 0.24), -0.54, math.cos(a) * 0.36)], 3), np.linspace(0.075, 0.035, 10), 5) for i, a in enumerate(np.linspace(0, math.tau, 7, endpoint=False))]
    marks = [box(0.44 - 0.06 * i, 0.04, 0.03, 0.012).turn(-16, "z").at(0, 0.44 + 0.2 * i, 0.235 - 0.02 * i).paint("#8c2f1e") for i in range(3)]
    eyes = both(ball(0.05, 0.06, 0.03, 4, 7).at(0.12, 0.2, 0.22)).paint("#2a1720") + both(ball(0.018, 0.02, 0.012, 3, 5).at(0.135, 0.225, 0.246)).paint("#ffffff")
    stick = tube([(0, -0.95, 0), (0, 0.4, 0)], 0.045, 6).paint("#d9b27c")
    return join([hood, *legs]).paint(deep, glaze) + join([*marks, eyes, stick])


def fishballs() -> K.Shape:
    """Four curry fish balls on a skewer."""
    parts = [tube([(0, -0.95, 0), (0, 1.45, 0)], 0.04, 6).paint("#d9b27c")]
    for i in range(4):
        parts.append(ball(0.3, 0.27, 0.3, 7, 11).at(0, -0.28 + 0.47 * i, 0).paint("#e08a1e", "#ffc84a", -0.6 + 0.47 * i, 0.0 + 0.47 * i))
        parts.append(ball(0.31, 0.12, 0.31, 4, 11).at(0, -0.17 + 0.47 * i, 0).paint("#ffdc7a"))
    face = both(ball(0.035, 0.045, 0.02, 3, 6).at(0.1, 0.7, 0.275)).paint("#2a1720") + tube([(-0.05, 0.61, 0.29), (0, 0.585, 0.295), (0.05, 0.61, 0.29)], 0.012, 4, False).paint("#2a1720")
    return join([*parts, face])


def cup() -> K.Shape:
    """A little cup of bubble tea, for a table."""
    return lathe([(0.32, -0.62), (0.44, 0.55), (0.47, 0.6), (0.47, 0.7), (0.3, 0.92), (0, 0.95)], 8).paint("#c98f62", "#f7f1ff", -0.3, 0.62) + tube([(0.1, 0.6, 0), (0.24, 1.42, 0)], 0.065, 4, False).paint("#ff6f91")


def tea() -> K.Shape:
    """A cup of bubble tea."""
    dice = K.dice_of(3)
    cup = lathe(rounded([(0, -0.62), (0.32, -0.62), (0.44, 0.62), (0, 0.62)], 0.05, 1), 16).paint("#c98f62", "#f0cda4", -0.6, 0.6)
    lid = lathe(rounded([(0.47, 0.6), (0.47, 0.7), (0.4, 0.74), (0.3, 0.92), (0, 0.95)], 0.05, 2), 16).paint("#f7f1ff")
    pearls = [ball(0.075, None, None, 3, 6).at(math.sin(a) * (0.33 + 0.012 * r), -0.5 + 0.13 * r, math.cos(a) * (0.33 + 0.012 * r)).paint("#3a2026") for r in range(3) for a in np.arange(9) * math.tau / 9 + 0.35 * r + 0.1 * dice.random()]
    straw = tube([(0.1, 0.4, 0), (0.24, 1.42, 0)], 0.065, 8).paint("#ff6f91")
    face = both(ball(0.04, 0.055, 0.02, 3, 6).at(0.13, 0.17, 0.395)).paint("#3a2026") + both(ball(0.055, 0.035, 0.015, 3, 6).at(0.24, 0.07, 0.36)).paint("#ff9fb0") + tube([(-0.06, 0.08, 0.41), (0, 0.045, 0.415), (0.06, 0.08, 0.41)], 0.014, 4, False).paint("#3a2026")
    return join([cup, lid, *pearls, straw, face, tube([(0, -0.95, 0), (0, -0.6, 0)], 0.08, 6).paint("#8a5bd0")])


def tornado(steps=78) -> K.Shape:
    """A potato cut in a spiral, on a stick."""
    turns = 6.5
    p, n, f = [], [], []
    for i in range(steps + 1):
        t = i / steps
        a = math.tau * turns * t
        r = 0.44 * math.sin(math.pi * (0.13 + 0.78 * t)) ** 0.75
        y = -0.5 + 1.75 * t
        for k, (rr, dy) in enumerate(((0.05, 0.05), (r, -0.02), (r, -0.08), (0.05, -0.02))):
            p.append((math.sin(a) * rr, y + dy, math.cos(a) * rr))
            n.append(((0, 1, 0), (math.sin(a) * 0.7, 0.7, math.cos(a) * 0.7), (math.sin(a) * 0.7, -0.7, math.cos(a) * 0.7), (0, -1, 0))[k])
        if i:
            b = 4 * i
            for k in range(3):
                f += [(b - 4 + k, b + k, b + k + 1), (b - 4 + k, b + k + 1, b - 3 + k)]
    spiral = K.facing_out(K.Shape(p, n, f))
    away = np.sqrt(spiral.p[:, 0] ** 2 + spiral.p[:, 2] ** 2)
    spiral.c = T.mixed("#ffe08a", "#e8932a", T.step01(0.12, 0.44, away))
    return spiral + tube([(0, -0.95, 0), (0, 1.5, 0)], 0.045, 6).paint("#d9b27c")


SNACKS = (squid, fishballs, tea, tornado)


def stall(place: Place, index: int) -> None:
    x, color, deep, name, neon = STALLS[index]
    parts = [box(2.72, 0.92, 0.72, 0.09, 2, (6, 0, 0)).at(0, 0.48, -4.72).paint(deep, color), box(2.88, 0.09, 0.9, 0.04).at(0, 0.98, -4.72).paint(CREAM)]
    parts += [card(0.17, 0.72).at(-1.12 + 0.448 * i, 0.48, -4.357).paint(CREAM) for i in range(6)]
    parts += [box(2.72, 2.35, 0.14, 0.05, 1, (6, 5, 0)).at(0, 1.2, -6.25).paint("#6b4128", "#9a6238"), both(box(0.12, 2.35, 1.5, 0.04, 1, (0, 4, 3)).at(1.36, 1.2, -5.6)).paint("#7a4b2e", "#a86c40")]
    parts += [both(cylinder(0.05, 1.55, None, 0.01, 7).at(1.3, 1.0, -4.42)).paint(CREAM)]
    # the awning, in stripes, with its scallops
    for i in range(9):
        u0, u1 = i / 9, (i + 1) / 9
        tone = color if i % 2 == 0 else CREAM
        parts.append(sheet(lambda u, v, u0=u0, u1=u1: (-1.52 + 3.04 * (u0 + (u1 - u0) * u), 3.0 - 0.52 * np.abs(v) ** 1.7, -6.05 + 2.05 * v), 1, 6, 0.04).paint(tone))
        parts.append(sheet(lambda u, v, u0=u0, u1=u1: (-1.52 + 3.04 * (u0 + (u1 - u0) * u), 2.49 - (0.08 + 0.15 * np.sin(np.pi * np.clip(u, 0, 1))) * v, -3.99 + 0.0 * u), 5, 1, 0.03).paint(tone))
    parts.append(T.bulbs([(-1.35 + 0.45 * i, 2.27, -4.1) for i in range(7)], (T.WARM,), 0.066, 3.4, True, 10 + index))
    # its sign, in neon
    parts += [box(2.5, 0.66, 0.12, 0.07, 1).at(0, 3.32, -4.62).turn(-14, "x", (0, 3.0, -4.62)).paint("#1d1a35"), tube(np.array([(px, py, 0.075) for px, py in [*rounded([(-1.18, -0.26), (1.18, -0.26), (1.18, 0.26), (-1.18, 0.26)], 0.1, 2, True), (-1.13, -0.26)]]), 0.022, 4, False).at(0, 3.32, -4.62).turn(-14, "x", (0, 3.0, -4.62)).paint(CREAM).glow(neon, 1.5)]
    parts.append(K.letters(name, 0.42, 0).at(0, 3.32, -4.545).turn(-14, "x", (0, 3.0, -4.62)).paint(CREAM).glow(neon, 1.7).halo(2.9, neon, 0.24))
    parts.append(SNACKS[index]().size(0.98).turn((-10, 8, -6, 10)[index], "z").at(0, 4.62, -5.05))
    parts.append(box(0.5, 0.2, 0.5, 0.05).at(0, 3.68, -5.05).paint(deep))
    # what's cooking
    if index == 0:
        parts += [box(1.5, 0.14, 0.52, 0.04).at(-0.4, 1.09, -4.72).paint("#3a4152"), card(1.36, 0.4).turn(-90, "x").at(-0.4, 1.165, -4.72).paint("#ff7a3a").glow("#ff6a2a", 1.5), *[ball(0.13, 0.05, 0.19, 4, 7).at(-0.95 + 0.37 * i, 1.2, -4.7).paint("#d9653a", "#ffab74") for i in range(4)], *[tube([(-0.95 + 0.37 * i, 1.2, -4.52), (-0.95 + 0.37 * i, 1.22, -4.28)], 0.014, 4, False).paint("#d9b27c") for i in range(4)]]
    elif index == 1:
        for cx in (-0.7, 0.15):
            parts += [lathe(rounded([(0.3, 0), (0.34, 0.24), (0.29, 0.25), (0.28, 0.19), (0, 0.19)], 0.02, 1), 13).at(cx, 1.03, -4.72).paint("#c3ccd4"), lathe([(0.285, 0.2), (0, 0.2)], 13).at(cx, 1.03, -4.72).paint("#e8a32a").glow("#ffb13a", 0.4), *[ball(0.075, None, None, 4, 6).at(cx + 0.15 * math.sin(k * 1.26), 1.25, -4.72 + 0.15 * math.cos(k * 1.26)).paint("#e89a2a", "#ffd36a") for k in range(5)]]
    elif index == 2:
        for i, tone in enumerate(("#c98f62", "#e8b0c8", "#a8d48a", "#d98f4a")):
            parts += [lathe(rounded([(0, 0), (0.09, 0), (0.12, 0.3), (0, 0.3)], 0.02, 1), 9).at(-1.0 + 0.32 * i, 1.03, -4.62).paint(tone, CREAM), lathe([(0.13, 0.3), (0.12, 0.34), (0, 0.36)], 9).at(-1.0 + 0.32 * i, 1.03, -4.62).paint("#f7f1ff")]
        parts.append(box(0.5, 0.56, 0.4, 0.08, 2).at(0.75, 1.31, -4.78).paint("#f7f1ff") + card(0.3, 0.16).at(0.75, 1.42, -4.575).paint("#ffd6f0").glow("#ff9ae0", 2.2))
    else:
        parts += [box(1.2, 0.18, 0.5, 0.05).at(-0.45, 1.1, -4.72).paint("#c3ccd4"), *[tornado(34).size(0.24).turn(82, "x").turn(8 * (i - 1.5)).at(-0.85 + 0.27 * i, 1.26, -4.68) for i in range(4)]]
        parts += [cylinder(0.055, 0.2, 0.04, 0.02, 8).at(0.62, 1.03, -4.55).paint("#e23b30"), cylinder(0.055, 0.2, 0.04, 0.02, 8).at(0.8, 1.03, -4.55).paint("#ffd23f")]
    # shelves at the back, with jars, lit
    parts += [box(2.3, 0.06, 0.26, 0.02).at(0, 1.75, -6.05).paint(WOOD), *[lathe([(0, 0), (0.09, 0), (0.09, 0.2), (0, 0.22)], 7).at(-0.95 + 0.27 * i, 1.78, -6.03).paint((color, CREAM, "#ffd36a", "#7cc7a2")[i % 4]) for i in range(8)]]
    place.add(join(parts).at(x, 0, 0))
    place.lamp(x, 2.15, -4.75, "#ffbf74", 10.0, 5.4, 0.12, 0.35)
    place.lamp(x, 3.7, -4.0, neon, 4.5, 5.5, 0.15, 0.3)


def claw(tone: str, neon: str, seed: int) -> K.Shape:
    """A claw machine full of 团子, facing +z."""
    dice = K.dice_of(seed)
    parts = [box(1.12, 0.78, 1.0, 0.1, 2, (3, 0, 0)).at(0, 0.42, 0).paint(tone, None), box(1.16, 0.42, 1.04, 0.12, 2).at(0, 2.2, 0).paint(tone)]
    for sx in (-1, 1):
        for sz in (-1, 1):
            parts.append(brick(0.07, 1.25, 0.07).at(sx * 0.51, 1.4, sz * 0.45).paint(CREAM).glow(neon, 1.5))
    parts += [card(0.96, 1.2).at(0, 1.4, -0.44).paint("#fff0fb").glow(neon, 0.75), card(1.0, 0.9).turn(-90, "x").at(0, 0.815, 0).paint("#fff0fb").glow(neon, 0.6)]
    for i in range(9):
        parts.append(dango(SEATS[(i * 3 + seed) % 8], 0.29).turn(60 * (dice.random() - 0.5)).turn(40 * (dice.random() - 0.5), "z").at(-0.33 + 0.33 * (i % 3), 0.98 + 0.13 * dice.random() + 0.12 * (i // 6), 0.24 - 0.27 * (i // 3)))
    grip = join([tube(smooth_line([(math.sin(a) * 0.03, 0.12, math.cos(a) * 0.03), (math.sin(a) * 0.15, 0.03, math.cos(a) * 0.15), (math.sin(a) * 0.09, -0.12, math.cos(a) * 0.09)], 2), 0.018, 4) for a in (0, 2.1, 4.2)]).paint("#c3ccd4")
    parts += [grip.at(0.1, 1.56, 0.05), brick(0.02, 0.4, 0.02).at(0.1, 1.84, 0.05).paint("#c3ccd4"), dango(SEATS[seed % 8], 0.24).at(0.1, 1.36, 0.06)]
    parts += [box(0.62, 0.16, 0.3, 0.05).at(-0.12, 0.8, 0.6).turn(16, "x", (0, 0.8, 0.5)).paint(CREAM), cylinder(0.02, 0.16, None, 0, 5).at(-0.28, 0.88, 0.6).paint("#3a4152"), ball(0.05, None, None, 4, 7).at(-0.28, 1.06, 0.6).paint("#ff4d5e"), ball(0.055, 0.03, 0.055, 3, 7).at(0.03, 0.9, 0.62).paint("#ffd83d").glow("#ffd24a", 2.4), brick(0.34, 0.24, 0.03).at(0.28, 0.32, 0.505).paint("#1d1a35")]
    parts += [K.letters("抓团子", 0.26, 0).at(0, 2.2, 0.53).paint(CREAM).glow(neon, 1.7), T.bulbs([(-0.5 + 0.25 * i, 2.44, 0.46) for i in range(5)], ("#fff0c8",), 0.05, 3.2, True, seed, 5.5)]
    return join(parts)


def balloons(seed=4) -> K.Shape:
    """A balloon booth: burst one, win a 团子. Facing +z."""
    dice = K.dice_of(seed)
    parts = [box(2.5, 0.85, 0.62, 0.09, 2, (5, 0, 0)).at(0, 0.45, 0.62).paint("#ff7a9c", "#ff9fb8"), box(2.62, 0.08, 0.74, 0.035).at(0, 0.9, 0.62).paint(CREAM), box(2.6, 2.0, 0.1, 0.05, 1, (5, 4, 0)).at(0, 1.35, -0.5).paint("#2f7fc0", "#5fb4ea"), both(box(0.12, 2.6, 0.12, 0.04).at(1.28, 1.3, -0.45) + box(0.1, 1.5, 0.1, 0.03).at(1.26, 1.65, 0.8)).paint(CREAM)]
    for row in range(3):
        for k in range(6):
            tone = ("#ff5b6e", "#ffd83d", "#5fe08f", "#b377ff", "#ff9a3d", "#fff3de")[int(dice.integers(6))]
            parts.append((ball(0.145, 0.175, 0.13, 6, 9).paint(tone) + lathe([(0.0, -0.17), (0.03, -0.21), (0, -0.21)], 5).paint(tone)).at(-0.98 + 0.39 * k, 1.05 + 0.44 * row, -0.36))
    for i in range(7):
        u0, u1 = i / 7, (i + 1) / 7
        tone = "#ff5b7e" if i % 2 == 0 else CREAM
        parts.append(sheet(lambda u, v, u0=u0, u1=u1: (-1.42 + 2.84 * (u0 + (u1 - u0) * u), 2.85 - 0.36 * np.abs(v) ** 1.7, -0.6 + 1.62 * v), 1, 5, 0.04).paint(tone))
        parts.append(sheet(lambda u, v, u0=u0, u1=u1: (-1.42 + 2.84 * (u0 + (u1 - u0) * u), 2.5 - (0.07 + 0.13 * np.sin(np.pi * np.clip(u, 0, 1))) * v, 1.03 + 0.0 * u), 5, 1, 0.03).paint(tone))
    parts.append(T.bulbs([(-1.2 + 0.4 * i, 2.3, 0.95) for i in range(7)], (T.WARM, "#ff9ac0"), 0.06, 3.2, True, 21))
    parts += [dango(SEATS[i], 0.42).turn(12 * (i - 1.5)).at(-0.85 + 0.56 * i, 1.16, 0.62) for i in (0, 1, 2, 3)]
    return join(parts)


def table(seed=1) -> K.Shape:
    """A round table under an umbrella, stools about it, something good on it."""
    parts = [lathe(rounded([(0.62, 0.7), (0.62, 0.77), (0, 0.77)], 0.03, 1), 16).paint(CREAM), cylinder(0.05, 2.25, 0.04, 0.01, 7).paint("#e8d9bd"), lathe(rounded([(0.34, 0), (0.3, 0.08), (0, 0.1)], 0.03, 1), 12).paint("#6b7686")]
    parts.append(T.umbrella(1.22, 0.42, ("#ee4b3a", "#ffb43d") if seed % 2 else ("#22a18c", CREAM), 8, 2.12))
    parts.append(T.bulbs([(math.sin(a) * 1.13, 2.03, math.cos(a) * 1.13) for a in np.linspace(0, math.tau, 8, endpoint=False)], (T.WARM,), 0.055, 3.0, True, seed))
    for a in (0.6, 2.4, 4.5):
        parts.append((lathe(rounded([(0.19, 0), (0.15, 0.2), (0.2, 0.42), (0.2, 0.47), (0, 0.48)], 0.03, 1), 9).paint("#ff7a5a" if seed % 2 else "#ffc23f")).at(math.sin(a) * 1.05, 0, math.cos(a) * 1.05))
    parts += [lathe([(0, 0), (0.17, 0.03), (0.19, 0.06), (0, 0.045)], 12).at(0.28, 0.77, 0.18).paint("#ffffff"), *[ball(0.05, 0.045, 0.05, 3, 6).at(0.28 + 0.08 * math.sin(k * 2.1), 0.84, 0.18 + 0.08 * math.cos(k * 2.1)).paint("#e08a1e", "#ffc84a") for k in range(3)], cup().size(0.2).at(-0.28, 0.93, 0.2), cup().size(0.2).at(-0.08, 0.93, -0.32)]
    return join(parts)


def cat() -> K.Shape:
    """A lucky cat waving everyone in, facing +z."""
    body = S.union(0.14, S.ellipsoid((0, 0.62, 0), (0.52, 0.6, 0.45)), S.ellipsoid((0, 1.42, 0.02), (0.55, 0.45, 0.44)))
    ears = S.mirror(S.chain([(0.3, 1.72, 0.02), (0.41, 1.98, 0.02)], [0.17, 0.045]))
    arm = S.capsule((0.47, 1.0, 0.18), (0.66, 1.62, 0.26), 0.13, 0.15)
    other = S.capsule((-0.42, 0.95, 0.22), (-0.2, 0.62, 0.5), 0.13, 0.13)
    feet = S.mirror(S.ellipsoid((0.27, 0.14, 0.38), (0.19, 0.14, 0.2)))
    whole = K.blob(S.union(0.06, body, ears, arm, other, feet), (-0.85, -0.05, -0.6), (0.95, 2.15, 0.75), 1100, 0.075, True).paint("#fff1dc", "#fffaf0")
    parts = [whole, both(ball(0.09, 0.12, 0.03, 4, 6).turn(-18, "z").at(0.34, 1.83, 0.12)).paint("#ff9fb0")]
    parts += [both(tube([(0.13, 1.47, 0.435), (0.2, 1.52, 0.425), (0.27, 1.47, 0.4)], 0.02, 4)).paint("#3a2430"), ball(0.045, 0.035, 0.03, 4, 6).at(0, 1.38, 0.465).paint("#ff7a8a"), both(ball(0.085, 0.055, 0.02, 3, 7).at(0.33, 1.33, 0.36)).paint("#ffb0bd")]
    parts += [K.ring(0.42, 0.055, 16, 6).size(1.05, 1, 0.92).at(0, 1.06, 0.02).paint("#e5392e"), ball(0.1, None, None, 6, 9).at(0, 0.98, 0.43).paint("#ffc83d", "#ffe48a")]
    coin = lathe(rounded([(0.27, 0), (0.27, 0.06), (0, 0.06)], 0.02, 1), 18).size(0.8, 1, 1.15).turn(80, "x").at(-0.03, 0.58, 0.5).paint("#ffc83d", "#ffe48a").glow("#ffb93a", 0.5)
    parts += [coin, K.letters("福", 0.32, 0).turn(-10, "x").at(-0.03, 0.585, 0.578).paint("#c93326"), box(1.4, 0.26, 1.2, 0.08, 2).at(0, 0.0, 0).paint("#c93326", "#ee4b3a")]
    return join(parts)


def marquee() -> K.Shape:
    """The market's neon sign on its legs: 夜市, and an arrow of running bulbs. Facing +z."""
    parts = [box(2.3, 1.35, 0.2, 0.14, 2).at(0, 1.72, 0).paint("#251f47"), both(box(0.12, 1.2, 0.12, 0.03).at(0.8, 0.55, 0)).paint("#3f4767")]
    parts += [K.letters("夜市", 0.98, 0).at(-0.02, 1.74, 0.115).paint("#ffd6ec").glow("#ff3f9f", 1.9).halo(3.2, "#ff4fa8", 0.34)]
    edge = rounded([(-1.06, -0.58), (1.06, -0.58), (1.06, 0.58), (-1.06, 0.58)], 0.12, 2, True)
    whole = np.concatenate([edge, edge[:1]])
    away = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(whole, axis=0), axis=1))])
    spots = [(float(np.interp(s, away, whole[:, 0])), 1.72 + float(np.interp(s, away, whole[:, 1])), 0.13) for s in np.linspace(0, away[-1], 22, endpoint=False)]
    parts.append(T.bulbs(spots, ("#ffe08a", "#ffffff"), 0.05, 3.4, True, 9, 5.0))
    arrow = [(-0.7, 0.13), (0.25, 0.13), (0.25, 0.34), (0.75, 0.0), (0.25, -0.34), (0.25, -0.13), (-0.7, -0.13)]
    parts += [K.extrude(arrow[::-1], 0.16, 0.03).at(0.1, 0.72, 0.02).paint("#ffc23f").glow("#ffb02e", 0.8), T.bulbs([(-0.45 + 0.24 * i, 0.72, 0.13) for i in range(5)], ("#fff0c8",), 0.05, 3.4, True, 12, 5.0)]
    return join(parts)


def big_wheel(r=7.2) -> tuple[K.Shape, K.Shape]:
    """The big wheel: what turns (its middle at the origin), and what it stands on."""
    turning, count = [], 12
    for z in (-0.55, 0.55):
        turning += [K.ring(r, 0.13, 48, 5).turn(90, "x").at(0, 0, z).paint("#f7f1ff"), K.ring(r * 0.7, 0.08, 40, 4).turn(90, "x").at(0, 0, z).paint("#f7f1ff")]
        for i in range(count):
            a = math.tau * i / count
            turning.append(tube([(0, 0, z * 0.5), (math.sin(a) * r, math.cos(a) * r, z)], 0.06, 4, False).paint("#d9d2ee"))
    for i in range(count):
        a = math.tau * (i + 0.5) / count
        turning.append(brick(0.1, 0.1, 1.1).at(math.sin(a) * r, math.cos(a) * r, 0).paint("#d9d2ee"))
    lights = [(math.sin(a) * rr, math.cos(a) * rr, 0.72) for rr, k in ((r, 48), (r * 0.7, 30)) for a in np.linspace(0, math.tau, k, endpoint=False)]
    turning.append(T.bulbs(lights, ("#ff6fb0", "#ffd84a", "#58f0ff", "#b98aff"), 0.13, 3.6, False, 5, 6.0))
    for i in range(count):
        a = math.tau * i / count
        for q in (0.32, 0.5, 0.85):
            turning.append(ball(0.1, None, None, 3, 5).at(math.sin(a) * r * q, math.cos(a) * r * q, 0.66).paint("#fff1d6").glow(("#ff6fb0", "#ffd84a", "#58f0ff")[i % 3], 3.4))
    turning.append(lathe(rounded([(0.75, -0.8), (0.75, 0.8), (0, 0.8)], 0.15, 2), 16).turn(90, "x").paint("#ffc23f") + ball(0.4, 0.4, 0.2, 6, 10).at(0, 0, 0.82).paint("#fff1d6").glow("#fff0c0", 2.4))
    legs = join([tube([(sx * 3.6, -r - 1.2, sz * 1.5), (0, 0, sz * 1.0)], np.array([0.26, 0.17]), 6).paint("#8a7fd0") for sx in (-1, 1) for sz in (-1, 1)])
    return join(turning), legs + box(9, 0.5, 4, 0.12).at(0, -r - 1.2, 0).paint("#4b4684")


def gondola(tone: str) -> K.Shape:
    """One of the wheel's cabins, hanging from its top (the origin)."""
    return join([tube([(0, 0, 0), (0, -0.35, 0)], 0.05, 5, False).paint("#d9d2ee"), K.dome(0.72, 0.42, 11, 3).at(0, -0.72, 0).paint(tone), lathe(rounded([(0.42, -1.55), (0.62, -1.4), (0.68, -1.12), (0.68, -1.06)], 0.08, 1), 11).paint(tone), lathe([(0.6, -1.12), (0.6, -0.7)], 11).paint("#ffe9c4").glow("#ffd08a", 1.9)])


def carousel() -> K.Shape:
    parts = [lathe(rounded([(3.0, 0), (3.0, 0.45), (0, 0.45)], 0.1, 2), 26).paint("#ff7a9c"), cylinder(0.5, 3.2, None, 0.05, 12).at(0, 0.4, 0).paint("#ffe9c4").glow("#ffc98a", 1.4)]
    for i in range(12):
        a0, a1 = math.tau * i / 12, math.tau * (i + 1) / 12
        parts.append(sheet(lambda u, v, a0=a0, a1=a1: (np.sin(a0 + (a1 - a0) * u) * 3.35 * v, 5.4 - 1.9 * np.abs(v) ** 0.75, np.cos(a0 + (a1 - a0) * u) * 3.35 * v), 2, 5, 0.04, back=False).paint("#ff5b8e" if i % 2 else CREAM).glow("#ff5b8e" if i % 2 else "#ffd9a8", 0.35))
        a = (a0 + a1) / 2
        parts += [tube([(math.sin(a) * 2.35, 0.45, math.cos(a) * 2.35), (math.sin(a) * 2.35, 3.5, math.cos(a) * 2.35)], 0.05, 5, False).paint("#ffd76a")]
        if i % 2 == 0:
            parts.append((ball(0.24, 0.26, 0.48, 5, 8).paint(CREAM) + ball(0.13, 0.3, 0.16, 5, 7).at(0, 0.34, 0.42).paint(CREAM) + ball(0.11, 0.12, 0.22, 4, 6).at(0, 0.6, 0.54).paint(CREAM)).turn(math.degrees(a) + 90).at(math.sin(a) * 2.35, 1.5 + 0.35 * math.sin(i), math.cos(a) * 2.35))
    parts.append(T.bulbs([(math.sin(a) * 3.36, 3.42, math.cos(a) * 3.36) for a in np.linspace(0, math.tau, 26, endpoint=False)], ("#fff0c0", "#ff9ac8"), 0.09, 3.6, True, 14, 6.0))
    parts.append(ball(0.2, None, None, 5, 8).at(0, 5.6, 0).paint("#ffd76a").glow("#ffcf5a", 2.6))
    return join(parts)


def city_train() -> K.Shape:
    parts = []
    for i in range(3):
        x = 5.6 * (i - 1)
        parts += [box(5.4, 1.25, 1.5, 0.28, 2).at(x, 0.85, 0).paint(CREAM), box(5.36, 0.32, 1.52, 0.08).at(x, 0.42, 0).paint("#3f8fd6"), T.windows(4.7, 0.62, 6, 1, 0.76, 70 + i, 1, strength=2.8, fill=(0.8, 0.95)).at(x, 0.72, 0)]
    return join(parts)


def build() -> Place:
    place = Place("market")
    add = place.add
    for index in range(4):
        stall(place, index)
    # lanterns hung between the stalls, on their poles
    from courtyard import lantern

    for x in (-3.5, 0.0, 3.5, -7.1, 7.1):
        add(cylinder(0.06, 5.1, 0.045, 0.01, 7).at(x, 0, -6.35).paint("#4b4f68"), tube(smooth_line([(x, 4.9, -6.35), (x, 5.02, -5.8), (x, 4.75, -4.75)], 4), 0.035, 5).paint("#4b4f68"))
        for i, y in enumerate((4.05, 3.3)):
            add(lantern(0.31 - 0.03 * i).at(x, y, -4.75), to="air")
        add(tube([(x, 3.5, -4.75), (x, 4.75, -4.75)], 0.012, 3, False).paint("#5a3a2a"))
    # ---------- the left side ----------
    add(claw("#ff5fa2", "#ff8fe0", 1).turn(40).at(-9.75, 0, -4.65), claw("#2fb8ff", "#7ae4ff", 6).turn(48).at(-11.0, 0, -3.65))
    place.lamp(-9.6, 1.5, -3.55, "#ff86d8", 7.0, 5.0, 0.3, 0.3)
    place.lamp(-10.4, 1.5, -2.7, "#7ae0ff", 5.5, 4.6, 0.3, 0.3)
    sign = marquee().turn(24).at(-10.75, 0, 4.35)
    add(sign)
    place.lamp(-10.2, 1.9, 5.2, "#ff66b8", 8.0, 5.6, 0.15, 0.3)
    # ---------- and the right ----------
    add(balloons().turn(-36).at(10.35, 0, -4.35))
    place.lamp(9.9, 2.0, -3.3, "#ffb48a", 8.0, 5.4, 0.2, 0.3)
    add(cat().turn(-24).at(10.75, 0.12, 4.3))
    place.lamp(9.8, 2.2, 5.4, "#ffcf7a", 7.0, 5.4, 0.15, 0.3)
    for side in (-1, 1):
        for z, seed in ((-0.75 if side < 0 else -0.95, 1), (1.75, 2)):
            add(table(seed + (side > 0)).turn(40 * seed).at(side * 10.55, 0, z))
            place.lamp(side * 10.55, 1.95, z, "#ffbe78", 6.0, 4.6, 0.12, 0.25)
        # bulbs from the stalls' ends to poles at the front
        post = (side * 9.15, 3.7, 5.5)
        add(cylinder(0.07, 3.75, 0.05, 0.01, 7).at(post[0], 0, post[2]).paint("#4b4f68"), ball(0.09, None, None, 4, 7).at(*post).paint("#ffc23f"))
        place.add(T.string((side * 7.1, 4.9, -6.3), post, 25, 1.0, ("#ffd08a", "#ff8fc4", "#8fe8ff"), 0.068, 3.4, "#2a2745", side + 5), to="air")
        place.add(T.string((side * 7.1, 4.9, -6.3), (side * 13.5, 4.1, 0.5), 17, 0.8, ("#ffd08a", "#c79bff", "#ffd08a"), 0.068, 3.4, "#2a2745", side + 9), to="air")
        add(cylinder(0.07, 4.2, 0.05, 0.01, 7).at(side * 13.5, 0, 0.5).paint("#4b4f68"))
    for i in range(4):
        a, b = (-7.1, -3.5, 0.0, 3.5)[i], (-3.5, 0.0, 3.5, 7.1)[i]
        add(T.string((a, 5.05, -6.35), (b, 5.05, -6.35), 8, 0.45, ("#ffd08a", "#ff8fc4", "#8fe8ff"), 0.07, 3.4, "#2a2745", 30 + i), to="air")
    # crates and a drum of ice by the stalls
    for x, z, turn in ((-7.55, -4.9, 10), (7.6, -4.95, -14)):
        crate = join([box(0.78, 0.5, 0.6, 0.05).paint(WOOD, "#d6955a"), *[card(0.74, 0.03).at(0, -0.12 + 0.16 * i, 0.303).paint("#7a4b2e") for i in range(3)]])
        add((crate.at(0, 0.25, 0) + crate.turn(16).at(0.03, 0.76, 0) + join([ball(0.12, None, None, 5, 7).at(-0.22 + 0.15 * i, 1.06, 0.1 * (i % 2)).paint("#ff9a3d", "#ffc46a") for i in range(4)])).turn(turn).at(x, 0, z))
    for x, z in ((-3.6, 1.0), (3.6, 1.0), (0, 3.2)):
        place.lamp(x, 5.6, z, "#ffd0b0", 3.2, 9.5, 0.1, 0.8)
    # ---------- behind ----------
    turning, stand = big_wheel()
    centre = (8.6, 8.6, -21.0)
    place.mover("wheel", centre, turning)
    add(stand.at(*centre), to="far")
    for i in range(12):
        place.mover(f"cabin-{i:02d}", (centre[0] + math.sin(math.tau * (i + 0.5) / 12) * 7.2, centre[1] + math.cos(math.tau * (i + 0.5) / 12) * 7.2, centre[2]), gondola(SEATS[i % 7]))
    add(carousel().at(-9.0, 0, -18.5), to="far")
    # the way in: a gate with the market's name
    add(join([both(box(0.5, 6.8, 0.5, 0.1).at(5.2, 3.4, 0)).paint("#ee4b3a"), box(11.6, 1.5, 0.4, 0.2, 2).at(0, 6.6, 0).paint("#251f47"), K.letters("列治文夜市", 1.0, 0).at(-1.6, 6.62, 0.22).paint(CREAM).glow("#ffb02e", 1.9), K.letters("RICHMOND", 0.34, 0, font="latin").at(3.7, 6.85, 0.22).paint(CREAM).glow("#36dcff", 1.7), K.letters("NIGHT MARKET", 0.26, 0, font="latin").at(3.7, 6.35, 0.22).paint(CREAM).glow("#ff4f9f", 1.7)]).at(-1.0, 0, -12.5), to="far")
    # the train's rail on its pillars
    add(box(110, 0.7, 1.7, 0.15, 1, (20, 0, 0)).at(0, 5.2, -31).paint("#8f8bb5"), *[box(0.9, 5.2, 0.9, 0.15).at(-44 + 11 * i, 2.6, -31).paint("#7d79a4") for i in range(9)], to="far")
    place.mover("train", (0, 5.55, -31), city_train())
    dice = K.dice_of(12)
    for i in range(15):
        x = -36 + 72 * i / 14 + dice.random()
        add(T.tower(2.6 + dice.random(), 5 + 7 * dice.random(), 2.4, ("#d8c0dc", "#c3c8e6", "#f0d0c4", "#cfe0ea")[i % 4], 120 + i, 0.75, 0.75, ("flat", "step", "flat")[i % 3], False, 0.66).at(x, 0, -38 - 4 * dice.random()), to="far")
    add(T.ridge(-70, 70, -58, [(-46, 11, 18), (-20, 14, 17), (4, 10, 15), (26, 15, 17), (50, 11, 16)], 8, "#34607a", "#7a94bc", "#ffffff", 9, 60, 4, 9), to="far")
    # more stalls' tops beyond the gate, small and bright
    for i in range(8):
        x = -15.5 + 4.4 * i
        tone = (STALLS[i % 4][1], CREAM)
        add(join([sheet(lambda u, v, i=i: (x - 1.6 + 3.2 * u, 3.0 - 0.6 * v, -14.6 + 1.6 * v), 8, 2, 0.04, back=False).paint(tone[0]), box(3.0, 1.1, 0.7, 0.08).at(x, 0.55, -13.7).paint(tone[0]), box(2.9, 1.2, 0.05, 0.02).at(x, 1.75, -14.5).paint("#ffe2b0").glow("#ffb865", 1.5)]), T.bulbs([(x - 1.4 + 0.56 * k, 2.3, -12.95) for k in range(6)], (T.WARM,), 0.07, 3.2, True, 60 + i), to="far")
    return place
