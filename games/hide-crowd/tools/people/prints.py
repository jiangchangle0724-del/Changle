"""The prints on the crowd's clothes: stripes, a zip, buttons, a shirt and tie, flowers.

  python tools/people/prints.py        (needs Pillow and numpy)

It writes src/client/art/crowd-prints.webp: sixteen tiles, four by four, each the chest (left half) and
the back (right half) of a top, see-through where the cloth's own colour shows. A piece of clothing in
crowd-toys.glb knows where on the chest it lies; its look picks the tile (src/client/people.ts, PRINTS,
in this order). All drawn here.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[2] / "src" / "client" / "art" / "crowd-prints.webp"
PRINTS = ["plain", "stripes", "zip", "hoodie", "buttons", "suit", "coat", "rain", "peaks", "jersey", "plaid", "flowers", "heart", "sash", "badge", "zigzag"]

# a tile: half across is 0.42 m of the body, top to bottom 0.72 (tools/people/build_people.py, PRINT_*)
HALF, TALL, FINE = 128, 224, 4
WIDE_M, LOW_M, HIGH_M = 0.42, 0.3221, 1.0439
CREAM, INK, RED, ROSE, SUN, LEAF, SKY = "#fff4e2", "#2b2536", "#e4483f", "#ff9cc5", "#ffcf4a", "#5fae72", "#8fd3ee"


class Side:
    """One half of a tile, drawn in metres: x from the middle, y up from the floor (the body's own)."""

    def __init__(self):
        self.image = Image.new("RGBA", (HALF * FINE, TALL * FINE), (0, 0, 0, 0))
        self.draw = ImageDraw.Draw(self.image)

    def at(self, x: float, y: float):
        return ((x / WIDE_M + 0.5) * HALF * FINE, (HIGH_M - y) / (HIGH_M - LOW_M) * TALL * FINE)

    def line(self, points, width, color):
        self.draw.line([self.at(*p) for p in points], fill=color, width=max(1, round(width / WIDE_M * HALF * FINE)), joint="curve")

    def shape(self, points, color):
        self.draw.polygon([self.at(*p) for p in points], fill=color)

    def dot(self, x, y, r, color):
        a, b = self.at(x - r, y + r), self.at(x + r, y - r)
        self.draw.ellipse([a, b], fill=color)

    def band(self, low, high, color):
        self.shape([(-0.25, low), (0.25, low), (0.25, high), (-0.25, high)], color)

    def block(self, x0, y0, x1, y1, r, color):
        a, b = self.at(x0, y1), self.at(x1, y0)
        self.draw.rounded_rectangle([a, b], round(r / WIDE_M * HALF * FINE), fill=color)


def dark(alpha: int) -> tuple[int, int, int, int]:
    return (30, 20, 40, alpha)


def pale(alpha: int) -> tuple[int, int, int, int]:
    return (255, 246, 232, alpha)


def plain(front: Side, back: Side):
    pass


def stripes(front, back):
    for side in (front, back):
        for i in range(5):
            y = 0.555 + i * 0.078
            side.band(y, y + 0.03, CREAM)


def zipped(front, back):
    front.line([(0, 0.5), (0, 0.99)], 0.013, dark(150))
    front.line([(0, 0.5), (0, 0.99)], 0.0045, pale(230))
    front.block(-0.008, 0.88, 0.008, 0.915, 0.004, CREAM)
    for x in (-1, 1):
        front.line([(x * 0.075, 0.6), (x * 0.12, 0.69)], 0.009, dark(130))
    back.line([(-0.2, 0.88), (0.2, 0.88)], 0.006, dark(90))


def hoodie(front, back):
    pocket = [(-0.1, 0.555), (0.1, 0.555), (0.1, 0.615), (0.062, 0.69), (-0.062, 0.69), (-0.1, 0.615)]
    front.shape(pocket, dark(34))
    front.line(pocket + [pocket[0]], 0.0055, dark(120))
    for x in (-1, 1):
        front.line([(x * 0.03, 0.97), (x * 0.036, 0.9), (x * 0.032, 0.835)], 0.0095, CREAM)
        front.dot(x * 0.032, 0.832, 0.008, CREAM)
    # (the back: a die's five)
    back.block(-0.075, 0.66, 0.075, 0.81, 0.032, CREAM)
    for x, y in ((0, 0), (-1, -1), (1, 1), (-1, 1), (1, -1)):
        back.dot(x * 0.04, 0.735 + y * 0.04, 0.0135, RED if (x, y) == (0, 0) else INK)


def buttons(front, back):
    front.shape([(-0.02, 0.5), (0.02, 0.5), (0.02, 0.99), (-0.02, 0.99)], dark(46))
    front.shape([(-0.052, 0.99), (0.052, 0.99), (0, 0.9)], pale(235))
    for i in range(4):
        front.dot(0, 0.575 + i * 0.085, 0.0125, CREAM)
        front.dot(0, 0.575 + i * 0.085, 0.004, dark(160))
    for x in (-1, 1):
        front.line([(x * 0.06, 0.65), (x * 0.115, 0.65)], 0.0075, dark(110))


def suit(front, back):
    front.shape([(-0.062, 1.0), (0.062, 1.0), (0.0, 0.76)], "#fbf8f2")
    front.shape([(-0.015, 0.965), (0.015, 0.965), (0.011, 0.935), (-0.011, 0.935)], "#b3202f")
    front.shape([(-0.011, 0.935), (0.011, 0.935), (0.02, 0.83), (0, 0.79), (-0.02, 0.83)], RED)
    for x in (-1, 1):
        front.shape([(x * 0.05, 1.0), (x * 0.098, 0.985), (x * 0.082, 0.88), (x * 0.0, 0.752), (x * 0.03, 0.88)], dark(74))
        front.line([(x * 0.066, 0.62), (x * 0.125, 0.62)], 0.0095, dark(110))
    front.line([(0, 0.755), (0.012, 0.47)], 0.0055, dark(130))
    front.dot(0.0, 0.715, 0.01, dark(190))
    front.dot(0.004, 0.645, 0.01, dark(190))
    front.shape([(0.075, 0.855), (0.105, 0.855), (0.1, 0.883), (0.09, 0.871), (0.08, 0.885)], CREAM)
    back.line([(0, 0.47), (0, 0.62)], 0.0055, dark(120))


def coat(front, back):
    front.line([(0.036, 0.35), (0.036, 0.94)], 0.0055, dark(110))
    for y in (0.74, 0.655, 0.57):
        for x in (-0.036, 0.074):
            front.dot(x - 0.019, y, 0.0125, dark(200))
    for x in (-1, 1):
        front.block(min(x * 0.075, x * 0.14), 0.5, max(x * 0.075, x * 0.14), 0.528, 0.006, dark(70))
    back.block(-0.2, 0.62, 0.2, 0.655, 0.004, dark(74))
    back.dot(-0.06, 0.637, 0.01, dark(200))
    back.dot(0.06, 0.637, 0.01, dark(200))


def rain(front, back):
    front.line([(0, 0.38), (0, 0.98)], 0.03, dark(24))
    for y in (0.86, 0.75, 0.64, 0.53):
        front.dot(0, y, 0.0135, "#ffffff")
        front.dot(0, y, 0.0085, dark(50))
    for x in (-1, 1):
        front.block(min(x * 0.062, x * 0.138), 0.545, max(x * 0.062, x * 0.138), 0.575, 0.006, dark(52))
    for side in (front, back):
        side.band(0.445, 0.468, "#eef6f8")


def peaks(front, back):
    front.dot(0, 0.775, 0.088, CREAM)
    front.dot(0.034, 0.812, 0.021, SUN)
    front.shape([(-0.078, 0.735), (-0.03, 0.81), (0.004, 0.757), (0.028, 0.79), (0.078, 0.735), (0.05, 0.705), (-0.05, 0.705)], "#3d6f8e")
    front.shape([(-0.03, 0.81), (-0.045, 0.787), (-0.03, 0.779), (-0.018, 0.79)], "#ffffff")


def number(side, y, tall):
    """88, in thick strokes."""
    w = tall * 0.3
    for cx in (-tall * 0.42, tall * 0.42):
        for cy, r in ((y + tall * 0.25, w * 0.92), (y - tall * 0.25, w * 1.08)):
            side.dot(cx, cy, r, CREAM)
        for cy, r in ((y + tall * 0.25, w * 0.36), (y - tall * 0.25, w * 0.46)):
            a, b = side.at(cx - r, cy + r), side.at(cx + r, cy - r)
            side.draw.ellipse([a, b], fill=(0, 0, 0, 0))


def jersey(front, back):
    for side in (front, back):
        side.band(0.555, 0.578, CREAM)
        side.band(0.592, 0.602, CREAM)
    number(front, 0.77, 0.12)
    number(back, 0.77, 0.18)


def plaid(front, back):
    for side in (front, back):
        for i in range(-3, 4):
            x = i * 0.062
            side.line([(x, 0.3), (x, 1.05)], 0.024, dark(56))
            side.line([(x + 0.026, 0.3), (x + 0.026, 1.05)], 0.0055, pale(150))
        for i in range(12):
            y = 0.34 + i * 0.062
            side.line([(-0.25, y), (0.25, y)], 0.024, dark(56))
            side.line([(-0.25, y + 0.026), (0.25, y + 0.026)], 0.0055, pale(150))
    front.line([(0, 0.4), (0, 0.98)], 0.007, dark(150))
    for i in range(5):
        front.dot(0, 0.54 + i * 0.085, 0.009, CREAM)


def flowers(front, back):
    rng = np.random.default_rng(3)
    for side in (front, back):
        placed: list[tuple[float, float]] = []
        for _ in range(400):
            x, y = rng.uniform(-0.2, 0.2), rng.uniform(0.35, 1.0)
            if any((x - a) ** 2 + (y - b) ** 2 < 0.0046 for a, b in placed):
                continue
            placed.append((x, y))
            petal, heart = [(CREAM, RED), (ROSE, SUN), (SUN, RED)][len(placed) % 3]
            turn = rng.uniform(0, 6)
            for k in range(5):
                a = turn + k * 2 * np.pi / 5
                side.dot(x + 0.0145 * np.cos(a), y + 0.0145 * np.sin(a), 0.0105, petal)
            side.dot(x, y, 0.0078, heart)
            side.dot(x + 0.03 * np.cos(turn), y + 0.03 * np.sin(turn), 0.006, LEAF)


def heart(front, back):
    t = np.linspace(0, 2 * np.pi, 60)
    points = [(0.0044 * 16 * np.sin(a) ** 3, 0.765 + 0.0044 * (13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a))) for a in t]
    front.shape(points, CREAM)
    for side in (front, back):
        side.band(0.9, 0.912, pale(170))


def sash(front, back):
    for side, lean in ((front, 1), (back, -1)):
        side.shape([(-0.25 * lean, 0.93), (-0.25 * lean, 0.83), (0.25 * lean, 0.6), (0.25 * lean, 0.7)], CREAM)
        side.shape([(-0.25 * lean, 0.81), (-0.25 * lean, 0.785), (0.25 * lean, 0.555), (0.25 * lean, 0.58)], SUN)


def badge(front, back):
    zipped(front, back)
    front.block(0.056, 0.835, 0.108, 0.872, 0.008, CREAM)
    front.dot(0.07, 0.853, 0.0085, RED)
    front.line([(0.084, 0.853), (0.1, 0.853)], 0.007, INK)


def zigzag(front, back):
    for side in (front, back):
        for y, color, width in ((0.86, CREAM, 0.0135), (0.815, SUN, 0.0085), (0.905, SKY, 0.0085)):
            side.line([(-0.24 + i * 0.03, y + (0.014 if i % 2 else -0.014)) for i in range(17)], width, color)
        for i in range(8):
            side.dot(-0.21 + i * 0.06, 0.765, 0.0085, CREAM)
        side.band(0.545, 0.556, CREAM)


DRAW = [plain, stripes, zipped, hoodie, buttons, suit, coat, rain, peaks, jersey, plaid, flowers, heart, sash, badge, zigzag]


def main() -> None:
    sheet = Image.new("RGBA", (HALF * 2 * 4, TALL * 4), (0, 0, 0, 0))
    for index, draw in enumerate(DRAW):
        sides = Side(), Side()
        draw(*sides)
        for half, side in enumerate(sides):
            # (shrunk with its colours weighted by how solid they are, so no dark rims)
            image = np.asarray(side.image, float)
            solid = image[..., 3:] / 255
            small = np.concatenate([image[..., :3] * solid, solid], -1).reshape(TALL, FINE, HALF, FINE, 4).mean((1, 3))
            color = small[..., :3] / np.maximum(small[..., 3:], 1e-4)
            tile = Image.fromarray(np.concatenate([color, small[..., 3:] * 255], -1).round().clip(0, 255).astype(np.uint8), "RGBA")
            sheet.paste(tile, ((index % 4) * HALF * 2 + half * HALF, (index // 4) * TALL))
    sheet.save(OUT, "WEBP", lossless=True, quality=100, method=6)
    print(f"{OUT.name}: {sheet.size[0]}x{sheet.size[1]}, {OUT.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
