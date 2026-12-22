"""交通站厅: a station hall on a line of its own. A bright toy train at the platform with people in its
windows, a coffee stand, fare gates and ticket machines, vending machines that light the corner by night,
round lamps over the platform; behind it tall arched windows with the city in them."""

from __future__ import annotations

import math

import numpy as np

import kit as K
import things as T
from kit import ball, box, both, brick, card, cylinder, join, lathe, rounded, sheet, smooth_line, tube
from place import Place

NAVY, CREAM, SUN, SKY = "#26406f", "#fbf4e6", "#ffc83d", "#3f8fd6"
GLASS = "#27456b"
FACE = -5.37  # the train's side, where its doors are (the game's lamps hang over them: questSpots.ts)
DOORS = (-5.4, -1.8, 1.8, 5.4)


def pane(w, h, r=0.12, seg=3) -> list:
    """A rounded rectangle's outline."""
    return [tuple(p) for p in rounded([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], r, seg, True)]


def rider(seed: int) -> K.Shape:
    """Someone in a window: a head, hair, shoulders."""
    dice = K.dice_of(seed)
    skin = ("#f2c9a5", "#c98f63", "#8a5a3c", "#e8b48c")[int(dice.integers(4))]
    hair = ("#2a1d18", "#5a3826", "#1b1518", "#c98a3a", "#8c8f98")[int(dice.integers(5))]
    coat = ("#f2604d", "#2f8f86", "#ffc23f", "#6d7fd1", "#f3ead9", "#c65a8a")[int(dice.integers(6))]
    return ball(0.15, 0.16, 0.04, 5, 9).at(0, 0.36, 0).paint(skin) + ball(0.17, 0.12, 0.045, 4, 9).at(0, 0.46, -0.005).paint(hair) + ball(0.24, 0.24, 0.05, 5, 9).at(0, 0.05, -0.01).paint(coat)


def train() -> K.Shape:
    z = -6.5
    parts = [box(17.6, 1.86, 2.24, 0.42, 3, (18, 0, 2)).at(0, 1.98, z).paint(CREAM), box(17.3, 0.82, 2.2, 0.16, 2, (18, 0, 2)).at(0, 0.86, z).paint(SKY, "#58a8ea")]
    parts += [box(16.6, 0.2, 1.5, 0.08).at(0, 2.95, z).paint("#c9d3dc"), *[box(1.5, 0.22, 1.0, 0.08).at(x, 3.1, z).paint("#aab7c4") for x in (-6.2, -2.0, 2.0, 6.2)]]
    parts += [card(17.0, 0.1).at(0, 1.3, FACE + 0.012).paint(SUN), brick(16.4, 0.2, 1.7).at(0, 0.36, z).paint("#2b3040")]
    for x in (-6.7, -4.5, 4.5, 6.7):
        parts.append(lathe(rounded([(0.33, 0), (0.33, 0.12), (0, 0.12)], 0.03, 1), 12).turn(90, "x").at(x, 0.3, FACE - 0.2).paint("#3a4152"))
    # windows between the doors, people behind the glass
    spans = [(-7.55, 1.7), (-3.6, 2.35), (0, 2.35), (3.6, 2.35), (7.55, 1.7)]
    for i, (x, w) in enumerate(spans):
        parts.append(K.extrude(pane(w, 0.98, 0.18), 0).at(x, 2.02, FACE + 0.02).paint("#8fc3e2").glow("#ffd596", 1.5))
        parts.append(tube([(px, py, 0) for px, py in [*pane(w, 0.98, 0.18), pane(w, 0.98, 0.18)[0]]], 0.035, 4, False).at(x, 2.02, FACE + 0.03).paint(NAVY))
        for k in range(3 if w > 2 else 2):
            parts.append(rider(10 * i + k).at(x + (k - (1 if w > 2 else 0.5)) * 0.72, 1.56, FACE + 0.05))
    for x in DOORS:
        parts += [box(1.06, 1.86, 0.08, 0.07, 1).at(x, 1.64, FACE + 0.02).paint(NAVY), brick(0.02, 1.7, 0.02).at(x, 1.64, FACE + 0.065).paint("#0f1a30")]
        for side in (-1, 1):
            parts += [K.extrude(pane(0.36, 0.98, 0.1), 0).at(x + side * 0.25, 1.92, FACE + 0.066).paint("#8fc3e2").glow("#ffd596", 1.4), brick(0.03, 0.42, 0.03).at(x + side * 0.05, 1.18, FACE + 0.08).paint(SUN)]
    # its line, in lights
    # (between the two middle doors: over each door is one of the game's lamps)
    board = box(2.96, 0.36, 0.06, 0.05).at(0, 2.78, FACE - 0.02).paint("#141a2c")
    parts += [board, K.letters("人海线", 0.26, 0).at(-0.93, 2.78, FACE + 0.02).paint("#ffb84a").glow("#ff9022", 1.7), K.letters("CROWD LINE", 0.128, 0, font="latin", gap=0.01).at(0.46, 2.78, FACE + 0.02).paint("#ffb84a").glow("#ff9022", 1.7)]
    # its nose lights
    for side in (-1, 1):
        parts.append(both(ball(0.05, 0.12, 0.12, 5, 8)).at(side * 8.79, 1.1, z + 0.7).paint("#fff4d8").glow("#fff0c4", 3.0))
    return join(parts)


def totem(x: float) -> K.Shape:
    """The route sign; the light switch is on its front (switches.ts)."""
    parts = [box(0.84, 3.4, 0.38, 0.16, 2, (0, 3, 0)).at(0, 1.95, 0).paint(NAVY, "#35598f"), box(1.0, 0.24, 0.56, 0.07).at(0, 0.12, 0).paint("#cfd6dc")]
    parts += [lathe(rounded([(0.3, 0), (0.3, 0.05), (0, 0.05)], 0.02, 1), 18).turn(90, "x").at(0, 3.2, 0.18).paint(CREAM).glow("#fff0cc", 1.6), K.letters("T", 0.3, 0, font="latin").at(0, 3.2, 0.24).paint(NAVY)]
    parts.append(K.extrude(pane(0.6, 1.0, 0.07), 0).at(0, 2.2, 0.2).paint("#dcecf5").glow("#cfe6ff", 1.3))
    for i, tone in enumerate(("#f2604d", SKY, "#3fae7a")):
        line = smooth_line([(-0.22, 1.82 + 0.24 * i, 0.215), (-0.02, 1.9 + 0.2 * i, 0.215), (0.08, 2.2 + 0.1 * i, 0.215), (0.22, 2.3 + 0.12 * i, 0.215)], 3)
        parts.append(tube(line, 0.018, 4, False).paint(tone).glow(tone, 0.8))
    return join(parts).at(x, 0, -1.1)


def coffee(place: Place, x, z, turn) -> None:
    wood, cream = "#c98a56", "#fff3de"
    parts = [box(2.3, 1.0, 0.8, 0.09, 2, (5, 0, 0)).at(0, 0.52, 0).paint("#7a4b34", wood), box(2.44, 0.1, 0.94, 0.045).at(0, 1.06, 0).paint(cream)]
    parts += [K.extrude(pane(0.2, 0.62, 0.09), 0).at(-0.88 + 0.35 * i, 0.55, 0.405).paint("#e0a468") for i in range(6)]
    parts += [both(cylinder(0.045, 1.5, None, 0.01, 7).at(1.1, 1.08, 0.32)).paint(cream), both(cylinder(0.045, 1.5, None, 0.01, 7).at(1.1, 1.08, -0.32)).paint(cream)]
    # a glass case of buns, a machine, a stack of cups
    parts += [box(0.95, 0.36, 0.5, 0.06).at(-0.52, 1.3, 0.05).paint("#ffe9c4").glow("#ffc778", 1.7), *[ball(0.1, 0.07, 0.1, 4, 8).at(-0.8 + 0.28 * i, 1.24, 0.33).paint("#d98a3a", "#f3bd6e") for i in range(3)]]
    parts += [box(0.52, 0.5, 0.42, 0.08, 2).at(0.42, 1.36, -0.05).paint("#e2543f", "#ff7a62"), box(0.3, 0.05, 0.2, 0.02).at(0.42, 1.17, 0.22).paint("#3a4152"), brick(0.28, 0.09, 0.02).at(0.42, 1.5, 0.165).paint("#ffe9c4").glow("#9fe8ff", 2.0)]
    parts += [lathe([(0.07, 0), (0.09, 0.42), (0, 0.42)], 8).at(0.88, 1.11, 0.12).paint(cream)]
    # the awning, in stripes, with its scallops; the menu over it; a giant cup on top
    count = 9
    for i in range(count):
        u0, u1 = i / count, (i + 1) / count
        tone = NAVY if i % 2 == 0 else cream
        parts.append(sheet(lambda u, v, u0=u0, u1=u1: (-1.35 + 2.7 * (u0 + (u1 - u0) * u), 2.86 - 0.42 * v**2, -0.42 + 1.22 * v), 1, 5, 0.04).paint(tone))
        parts.append(sheet(lambda u, v, u0=u0, u1=u1: (-1.35 + 2.7 * (u0 + (u1 - u0) * u), 2.44 - (0.08 + 0.13 * np.sin(np.pi * np.clip(u, 0, 1))) * v, 0.81 + 0.0 * u), 5, 1, 0.03).paint(tone))
    cup = lathe(rounded([(0.0, 0), (0.3, 0), (0.42, 0.86), (0.46, 0.88), (0.46, 0.98), (0.36, 1.06), (0.0, 1.06)], 0.03, 1), 16).paint(cream) + lathe([(0.352, 0.24), (0.396, 0.62)], 16).paint("#c98a56") + ball(0.13, 0.15, 0.02, 4, 9).at(0, 0.44, 0.385).turn(0).paint("#7a4b34")
    parts += [cup.at(0.2, 2.86, -0.2), box(1.5, 0.52, 0.06, 0.05).at(-0.1, 2.06, -0.36).paint("#2c3350"), *[card(0.5, 0.05).at(-0.5, 2.2 - 0.13 * i, -0.325).paint(cream).glow("#fff0cc", 1.6) for i in range(3)], *[card(0.36, 0.05).at(0.28, 2.2 - 0.13 * i, -0.325).paint(SUN).glow("#ffc45a", 1.8) for i in range(3)]]
    parts.append(T.bulbs([(-1.28 + 2.56 * i / 8, 2.36, 0.84) for i in range(9)], (T.WARM,), 0.045, 3.0, True, 6))
    # two stools and a board
    for dx in (-0.6, 0.35):
        parts.append((cylinder(0.22, 0.08, None, 0.03, 11).at(0, 0.68, 0).paint("#e2543f") + cylinder(0.035, 0.68, None, 0, 6).paint("#cfd6dc") + cylinder(0.18, 0.04, None, 0.015, 10).paint("#cfd6dc")).at(dx, 0, 0.95))
    place.add(join(parts).turn(turn).at(x, 0, z))
    a = math.radians(turn)
    place.lamp(x + math.sin(a) * 0.75, 2.05, z + math.cos(a) * 0.75, "#ffc27c", 8.5, 5.5, 0.35, 0.2)


def machine(tone: str, high: str, seed: int, w=0.95) -> K.Shape:
    """A vending machine full of drinks, facing +z."""
    dice = K.dice_of(seed)
    parts = [box(w, 1.95, 0.72, 0.09, 2, (0, 3, 0)).at(0, 1.02, 0).paint(tone, high), brick(w * 0.9, 0.08, 0.6).at(0, 0.03, 0).paint("#2b3040")]
    parts.append(K.extrude(pane(w * 0.68, 1.12, 0.06), 0).at(-w * 0.09, 1.3, 0.366).paint("#eaf7ff").glow("#dff2ff", 1.35))
    cans = ("#f2604d", "#ffc23f", "#3fae7a", "#3f8fd6", "#f08fb4", "#fff3de")
    for row in range(4):
        for k in range(5):
            parts.append(lathe([(0.042, 0), (0.042, 0.17), (0, 0.17)], 6).at(-w * 0.09 + (k - 2) * w * 0.128, 0.83 + 0.27 * row, 0.39).paint(cans[int(dice.integers(6))]).glow("#fff4e0", 0.25))
        parts.append(card(w * 0.66, 0.02).at(-w * 0.09, 0.82 + 0.27 * row, 0.372).paint("#9fb4c4"))
    parts += [brick(0.14, 0.24, 0.02).at(w * 0.36, 1.36, 0.365).paint("#2b3040"), brick(0.09, 0.05, 0.02).at(w * 0.36, 1.42, 0.38).paint("#7dffb0").glow("#5cff9c", 2.6), brick(w * 0.56, 0.2, 0.03).at(-w * 0.06, 0.42, 0.365).paint("#1d2436"), card(w * 0.7, 0.09).at(0, 1.92, 0.366).paint("#fff3de").glow("#fff3de", 1.5)]
    return join(parts)


def tickets() -> K.Shape:
    """A ticket machine, facing +z."""
    parts = [box(0.86, 1.72, 0.52, 0.12, 2, (0, 3, 0)).at(0, 0.88, 0).paint(CREAM), box(0.88, 0.3, 0.54, 0.1, 2).at(0, 1.66, 0).paint(SKY)]
    parts += [K.extrude(pane(0.56, 0.42, 0.05), 0).at(0, 1.2, 0.268).paint("#bfe6ff").glow("#9adcff", 1.8), *[card(0.16, 0.1).at(-0.17 + 0.18 * i, 1.13, 0.273).paint(c).glow(c, 1.6) for i, c in enumerate(("#ffc23f", "#7dffb0", "#ff8f7a"))]]
    parts += [brick(0.3, 0.07, 0.03).at(-0.1, 0.84, 0.265).paint("#2b3040"), brick(0.16, 0.12, 0.03).at(0.24, 0.84, 0.265).paint(SUN), brick(0.5, 0.16, 0.04).at(0, 0.5, 0.262).paint("#2b3040"), K.letters("车票", 0.2, 0).at(0, 1.66, 0.275).paint(CREAM).glow("#fff3de", 1.4)]
    return join(parts)


def gate(green=True) -> K.Shape:
    """One side of a fare gate, along z."""
    tone, light = ("#7dffb0", "#4dff96") if green else ("#ff9a8a", "#ff5a48")
    parts = [box(0.34, 1.0, 1.7, 0.14, 2, (0, 0, 4)).at(0, 0.52, 0).paint(CREAM), box(0.36, 0.2, 1.74, 0.07, 1).at(0, 0.14, 0).paint(NAVY), brick(0.2, 0.012, 0.5).at(0, 1.026, 0.36).paint("#1d2436")]
    parts += [lathe([(0.075, 0), (0, 0.004)], 12).at(0, 1.034, 0.42).paint("#bfe6ff").glow("#8fdcff", 2.4), join([card(0.05, 0.2).turn(-90, "x").turn(s * 40).at(s * 0.055, 1.036, 0.2) for s in (-1, 1)]).paint(tone).glow(light, 3.0)]
    parts += [sheet(lambda u, v: (0.17 + 0.42 * u, 0.42 + 0.52 * v - 0.1 * u * (1 - v), 0.0 * u), 2, 2, 0.04).paint("#ff8f7a").glow("#ff6a55", 0.25)]
    return join(parts)


def pillar(h=7.6, z=0.0) -> K.Shape:
    """A tall white column with a band of light round it."""
    parts = [lathe(rounded([(0.52, 0), (0.52, 0.42), (0.36, 0.55), (0.34, 2.4), (0.34, 4.4), (0.4, h), (0, h)], 0.05, 1), 14).paint("#efe6d6", "#fffaf0"), lathe([(0.525, 0.06), (0.525, 0.34)], 14).paint(NAVY)]
    parts.append(lathe([(0.352, 3.0), (0.352, 3.22)], 14).paint("#fff4dc").glow("#ffe0a4", 3.0))
    return join(parts).at(0, 0, z)


def pendant(r=0.24, drop=1.6) -> K.Shape:
    return join([tube([(0, r, 0), (0, r + drop, 0)], 0.014, 4, False).paint("#3a4152"), lathe(rounded([(0.13, r * 0.72), (0.1, r * 1.1), (0.0, r * 1.2)], 0.03, 1), 9).paint(SUN), ball(r, None, None, 7, 11).paint("#fff3dc").glow("#ffe0ac", 3.2).halo(r * 6.6, "#ffb965", 0.42)])


def hall(place: Place) -> None:
    """The back wall: seven tall arched windows."""
    w, h, z = 52.0, 10.5, -10.2
    holes, bars, panes = [], [], []
    for i in range(7):
        x = -18.6 + 6.2 * i
        half, spring = 2.35, 5.6
        arch = [(x - half, 1.2), (x + half, 1.2), (x + half, spring), *[(x + half * math.cos(t), spring + half * math.sin(t)) for t in np.linspace(0, math.pi, 13)[1:-1]], (x - half, spring)]
        holes.append(arch)
        frame = [(px, py, 0.2) for px, py in [*arch, arch[0]]]
        bars.append(tube(frame, 0.13, 5, False).paint("#e2d3b8"))
        for dx in (-1.18, 0, 1.18):
            bars.append(brick(0.09, spring - 1.2 + math.sqrt(max(0, half * half - dx * dx)), 0.09).at(x + dx, 1.2 + (spring - 1.2 + math.sqrt(max(0, half * half - dx * dx))) / 2, 0).paint(NAVY))
        for y in (2.9, 4.4, spring):
            bars.append(brick(2 * half, 0.09, 0.09).at(x, y, 0).paint(NAVY))
        del panes[:]
    wall = K.extrude([(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], 0.4, 0, holes, False).paint("#d9c3a0", "#f3e6cd")
    place.add(wall.at(0, 0, z), join(bars).at(0, 0, z), box(w, 0.4, 0.8, 0.1).at(0, h, z + 0.2).paint("#f7ecd8"), box(w, 1.1, 0.55, 0.08).at(0, 0.55, z + 0.1).paint(NAVY, "#35598f"), to="far")
    # the station's clock and its name
    clock = lathe(rounded([(0.95, 0), (0.95, 0.16), (0, 0.16)], 0.05, 2), 26).paint(SUN) + lathe([(0.8, 0.165), (0, 0.17)], 26).paint("#fff7e6").glow("#fff0cc", 1.9) + join([brick(0.05, 0.02, 0.14).at(0, 0.18, 0.66).turn(30 * i) for i in range(12)]).paint(NAVY) + (brick(0.07, 0.02, 0.44).at(0, 0.19, -0.2).turn(-50) + brick(0.05, 0.02, 0.62).at(0, 0.2, -0.28).turn(58)).paint(NAVY)
    place.add(clock.turn(90, "x").at(3.1, 9.0, z + 0.25), clock.turn(90, "x").at(-3.1, 9.0, z + 0.25), to="far")
    for side in (-1, 1):
        for k in range(4):
            place.add(pillar(10.2).at(side * (15.4 + 0.0 * k), 0, -7.6 + 5.0 * k), to="far")
        place.add(box(0.5, h, 26, 0.1, 1, (0, 3, 8)).at(side * 19.5, h / 2, 2.5).paint("#d9c3a0", "#f3e6cd"), to="far")


def build() -> Place:
    place = Place("transit")
    add = place.add
    add(train())
    add(totem(-8.9), totem(8.9))
    # the platform's edge: a yellow strip of studs
    add(box(21.5, 0.1, 0.46, 0.035, 1, (18, 0, 0)).at(0, 0.05, -4.98).paint("#ffcf4d"), *[lathe([(0.05, 0), (0.035, 0.03), (0, 0.03)], 6).at(-10.5 + 21 * i / 55, 0.1, -4.98 + dz).paint("#ffe28a") for i in range(56) for dz in (-0.1, 0.1)])
    # round lamps over the platform
    for x in (-8.4, -4.2, 0, 4.2, 8.4):
        add(pendant(0.25, 2.6).at(x, 4.3, -4.75), to="air")
        place.lamp(x, 4.3, -4.75, "#ffdca8", 12.0, 8.0, 0.4, 0.2)
    add(brick(20, 0.12, 0.12).at(0, 7.2, -4.75).paint(NAVY), to="air")
    # ---------- the left side ----------
    coffee(place, -11.15, -3.7, 34)
    for i, z in enumerate((1.45, 3.35, 5.25)):
        add(gate(i != 2).turn(90).at(-10.75, 0, z))
    add(T.planter(1.5, 0.7, 0.5, 21, "#dfe6ea", ("#ffd35c", "#fff4e4", "#ff9a7a"), 14).turn(90).at(-12.3, 0, -0.3), T.bush(0.42, 5).at(-12.3, 0.42, -0.3))
    # ---------- and the right ----------
    for i, (tone, high) in enumerate((("#e2543f", "#ff7f68"), ("#2f8f9f", "#54bfcb"), ("#e8a92c", "#ffd15e"))):
        add(machine(tone, high, 40 + i).turn(-34).at(10.15 + 0.86 * i, 0, -4.35 + 0.6 * i))
    place.lamp(10.7, 1.6, -3.0, "#dff0ff", 7.0, 5.0, 0.3, 0.3)
    for z in (1.5, 2.7):
        add(tickets().turn(-90).at(10.75, 0, z))
    place.lamp(10.0, 1.5, 1.8, "#a9e2ff", 4.5, 4.5, 0.2, 0.3)
    add(T.bench(1.8, "#d89a58", NAVY).turn(-90).at(10.7, 0, 4.35))
    add(T.planter(1.3, 0.7, 0.5, 23, "#dfe6ea", ("#ff9ec4", "#fff4e4", "#ffd35c"), 14).turn(90).at(12.3, 0, -0.3), T.leafy(2.3, 0.72, 31, "#2f7d4c", "#7cc87a", 520, "#8a5c3c", 9).at(12.3, 0.4, -0.3))
    for side in (-1, 1):
        for z in (-1.9, 3.4):
            add(pillar(7.4).at(side * 12.7, 0, z))
            place.lamp(side * 11.9, 3.1, z, "#ffdca4", 11.0, 7.0, 0.35, 0.25)
        # a suitcase or two left standing
    cases = [(-9.75, 4.1, "#ff8f6b", 12), (9.7, -2.3, "#3fae9a", -20)]
    for x, z, tone, turn in cases:
        add((box(0.52, 0.72, 0.26, 0.09, 2).at(0, 0.46, 0).paint(tone) + both(tube([(0.13, 0.8, -0.06), (0.13, 1.12, -0.06)], 0.014, 4) + ball(0.05, None, None, 4, 6).at(0.18, 0.05, 0)).paint("#3a4152") + tube([(-0.13, 1.12, -0.06), (0.13, 1.12, -0.06)], 0.022, 5).paint("#3a4152") + both(brick(0.04, 0.74, 0.28).at(0.14, 0.46, 0)).paint(CREAM)).turn(turn).at(x, 0, z))
    for x, z in ((-3.8, 0.6), (3.8, 0.6), (0, 3.0)):
        place.lamp(x, 5.6, z, "#ffe6c0", 3.0, 9.5, 0.1, 0.8)
    # ---------- behind ----------
    hall(place)
    dice = K.dice_of(8)
    for i in range(17):
        x = -30 + 60 * i / 16 + 1.4 * (dice.random() - 0.5)
        add(T.tower(2.3 + dice.random(), 5 + 9 * dice.random(), 2.4, ("#fbeed9", "#ffd9c4", "#cfe6ea", "#e6dbf4", "#ffeec2")[i % 5], 90 + i, 0.75, 0.75, ("flat", "step", "slope")[i % 3], False, 0.62).at(x, 0, -25 - 5 * dice.random()), to="far")
    add(T.ridge(-60, 60, -50, [(-42, 13, 15), (-22, 16, 15), (-2, 12, 14), (16, 17, 15), (36, 13, 14), (54, 15, 14)], 8, "#3f7f86", "#86b3c6", "#ffffff", 9.5, 60, 4, 6), to="far")
    for i, (x, y, z, w) in enumerate(((-18, 17, -46, 9), (8, 20, -47, 10), (28, 16, -46, 8))):
        add(T.cloud(w, i + 40).at(x, y, z), to="far")
    return place
