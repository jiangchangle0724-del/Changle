"""Covers of our own for the songs in 一人一首's film (a real one belongs to somebody): soft colours with one plain shape on
each, and for the nursery rhyme two tigers, one of them without ears, as the song has it.

usage: python3 scripts/tune_film/ours_covers.py        (pip install cairocffi) writes covers/*.png beside the takes
"""
import math, os
import cairocffi as cairo
from tape import OUT
OUT = f"{OUT}/covers"; os.makedirs(OUT, exist_ok=True)
S = 600
P = [("#ff9a5a", "#c2308a", "sun"), ("#3fd0ff", "#2b3fd6", "wave"), ("#ffd15a", "#ff6a3d", "ring"), ("#8c6bff", "#2a1470", "moon"), ("#35e0a8", "#0d6f8f", "hill"), ("#ff7fb0", "#7a2bd0", "dots"), ("#f4e4c1", "#d98b4a", "ring"), ("#6be0ff", "#7a5bff", "sun"), ("#ff5f7a", "#5a1050", "wave"), ("#b8f06a", "#1c8f6a", "moon"), ("#ffc2dd", "#ff6f91", "hill"), ("#5a7bff", "#101a5a", "dots")]
rgb = lambda h: tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
for k, (a, b, shape) in enumerate(P):
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, S, S); c = cairo.Context(s)
    g = cairo.LinearGradient(0, 0, S * .6, S); g.add_color_stop_rgb(0, *rgb(a)); g.add_color_stop_rgb(1, *rgb(b)); c.set_source(g); c.paint()
    w = lambda al: c.set_source_rgba(1, 1, 1, al)
    if shape == "sun": w(.92); c.arc(S / 2, S * .56, S * .2, 0, 2 * math.pi); c.fill(); w(.25); c.arc(S / 2, S * .56, S * .29, 0, 2 * math.pi); c.fill()
    if shape == "moon": w(.92); c.arc(S * .5, S * .48, S * .23, 0, 2 * math.pi); c.fill(); c.set_source_rgb(*rgb(a)); c.arc(S * .59, S * .42, S * .2, 0, 2 * math.pi); c.fill()
    if shape == "ring":
        for r, al in ((.32, .3), (.24, .55), (.13, .95)): w(al); c.set_line_width(S * .035); c.arc(S / 2, S / 2, S * r, 0, 2 * math.pi); c.stroke()
    if shape == "wave":
        for j in range(4):
            w(.22 + .2 * j); c.move_to(0, S * (.5 + .12 * j))
            for x in range(0, S + 1, 6): c.line_to(x, S * (.5 + .12 * j) + math.sin(x / S * 2 * math.pi * 1.5 + j * 1.1) * S * .05)
            c.line_to(S, S); c.line_to(0, S); c.fill()
    if shape == "hill":
        for j, (x, y, r) in enumerate(((.25, 1.02, .5), (.8, 1.08, .55))): w(.35 + .4 * j); c.arc(S * x, S * y, S * r, 0, 2 * math.pi); c.fill()
        w(.95); c.arc(S * .7, S * .26, S * .08, 0, 2 * math.pi); c.fill()
    if shape == "dots":
        for i in range(4):
            for j in range(4): w(.2 + .22 * ((i + j) % 4)); c.arc(S * (.2 + .2 * i), S * (.2 + .2 * j), S * .062, 0, 2 * math.pi); c.fill()
    s.write_to_png(f"{OUT}/{k}.png")

# two tigers
S = 900; s = cairo.ImageSurface(cairo.FORMAT_RGB24, S, S); c = cairo.Context(s)
T = 2 * math.pi
def disc(x, y, r, col, ry=None):
    c.save(); c.translate(x, y); c.scale(1, (ry or r) / r); c.arc(0, 0, r, 0, T); c.restore(); c.set_source_rgb(*rgb(col)); c.fill()
g = cairo.LinearGradient(0, 0, 0, S); g.add_color_stop_rgb(0, *rgb("#35d6b4")); g.add_color_stop_rgb(1, *rgb("#0b8a9c")); c.set_source(g); c.paint()
# a sun behind them, and two hills
c.set_source_rgba(1, 1, 1, .16); c.arc(S * .5, S * .5, S * .42, 0, T); c.fill(); c.set_source_rgba(1, 1, 1, .16); c.arc(S * .5, S * .5, S * .33, 0, T); c.fill()
disc(S * .12, S * 1.16, S * .5, "#12695f"); disc(S * .92, S * 1.2, S * .56, "#0f5a55")
def tiger(x, y, r, ears, look, tilt):
    c.save(); c.translate(x, y); c.rotate(tilt); c.scale(r, r)
    def d(px, py, pr, col, ry=None):
        c.save(); c.translate(px, py); c.scale(1, (ry or pr) / pr); c.arc(0, 0, pr, 0, T); c.restore(); c.set_source_rgb(*rgb(col)); c.fill()
    if ears:
        for sx in (-1, 1): d(sx * .66, -.72, .34, "#ff9d2e"); d(sx * .66, -.72, .2, "#ffe1b8")
    d(0, .06, 1.0, "#e07d12", .93); d(0, 0, 1.0, "#ffa437", .92)
    # 王 on its forehead, and the stripes on its cheeks
    c.set_source_rgb(*rgb("#4a2410")); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_width(.085)
    for yy, w in ((-.68, .2), (-.52, .16), (-.35, .22)): c.move_to(-w, yy); c.line_to(w, yy); c.stroke()
    c.move_to(0, -.68); c.line_to(0, -.35); c.stroke()
    c.set_line_width(.1)
    for sx in (-1, 1):
        for yy, l in ((-.1, .2), (.12, .24), (.34, .18)): c.move_to(sx * .94 * math.cos(yy), yy); c.line_to(sx * (.94 * math.cos(yy) - l), yy + .03); c.stroke()
    for sx in (-1, 1): d(sx * .2, .4, .27, "#fff6e6", .22)
    d(0, .24, .12, "#4a2410", .085)
    c.set_line_width(.055)
    for sx in (-1, 1): c.arc(sx * .125, .36, .125, .1 if sx > 0 else .4, math.pi - (.4 if sx > 0 else .1)); c.set_source_rgb(*rgb("#4a2410")); c.stroke()
    for sx in (-1, 1): d(sx * .4 + look * .02, -.04, .125, "#2a1206", .15); d(sx * .4 + look * .07, -.1, .042, "#ffffff"); d(sx * .62, .2, .115, "#ff7d6b", .075)
    c.restore()
tiger(S * .705, S * .56, S * .205, True, -1, .1); tiger(S * .295, S * .53, S * .225, False, 1, -.09)
# notes
def note(x, y, k, rot):
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k); c.set_source_rgb(1, 1, 1); c.save(); c.translate(0, 0); c.rotate(-.35); c.scale(1.25, 1); c.arc(0, 0, 9, 0, T); c.restore(); c.fill(); c.rectangle(7.6, -48, 4.6, 46); c.fill(); c.move_to(7.6, -48); c.curve_to(14, -36, 30, -34, 26, -16); c.curve_to(26, -26, 16, -30, 12.2, -30); c.close_path(); c.fill(); c.restore()
note(S * .2, S * .2, 1.7, -.15); note(S * .77, S * .2, 1.35, .15); note(S * .5, S * .17, 1.1, 0)
s.write_to_png(f"{OUT}/tigers.png"); print(OUT)
