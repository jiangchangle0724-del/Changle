"""Furniture for the big screen's shows (docs/ART.md, tv): the winners' steps. Each is a round block seen a little from
above, taller than the page ever shows (it cuts the foot off): lacquer with a rim of gold, silver or bronze. Their light
strip is a stencil of its own, which the page fills with the game's colour."""
from kit import *


def lantern(part, png, px=420, samples=64):
    """a paper lantern on its cord, seen from below the way one hangs over a room. `body`: the paper, its ribs and gold
    caps, the tassel; `glow`: the paper's own light and what it throws, a stencil for the game's colour"""
    s = reset(); glow = part == "glow"
    gold, silk = mat("lgold", "gold", rough=0.25, metal=0.9, coat=0.4, sss=0), mat("silk", "#e0527e", rough=0.6, coat=0, sss=0.2)
    paper = mat("paper", "#ffffff" if glow else "#b8648e", rough=0.6, coat=0.15, sss=0.0, emit=2.4 if glow else 0.32)
    prof = [(0.86 * math.sin(t) ** 0.86, -0.66 * math.cos(t)) for t in [0.32 + (math.pi - 0.64) * i / 40 for i in range(41)]]
    lathe(prof, paper, 96)
    if glow: s.world.node_tree.nodes["Background"].inputs[1].default_value = 0.0; gold = silk = mat("dark", "#000000", rough=1, coat=0, sss=0, spec=0)
    else: studio(key=30, rim=120)
    for i in range(18):                                           # ribs
        a = 2 * math.pi * i / 18; tube([(r * 1.004 * math.cos(a), r * 1.004 * math.sin(a), z) for r, z in prof], 0.006, gold)
    for z0, z1 in ((0.60, 0.74), (-0.74, -0.60)): lathe(round_profile([(0, z0), (0.30, z0), (0.30, z1), (0, z1)], 0.03), gold, 64)
    capsule((0, 0, 0.72), (0, 0, 3.4), 0.010, gold); ball(0.07, (0, 0, -0.82), m=gold)
    for i in range(26):
        a = 2 * math.pi * i / 26; tube([(0.05 * math.cos(a), 0.05 * math.sin(a), -0.88), (0.085 * math.cos(a), 0.085 * math.sin(a), -1.16), (0.075 * math.cos(a), 0.075 * math.sin(a), -1.52)], 0.012, silk)
    c = camera(-6, 2.0, (0, 0, -0.10)); s.render.resolution_x, s.render.resolution_y = px, round(px * 1.75); c = s.camera.data
    c.sensor_fit = "HORIZONTAL"; c.ortho_scale = 2.0; c.shift_y = 0.0
    s.render.resolution_percentage = 100; s.cycles.samples = samples; s.render.filepath = png; bpy.ops.render.render(write_still=True)


PITCH, WIDTH, R = 17, 2.7, 1.28        # 100 px of the page to one unit: 270 px wide


def block(metal, strip=False):
    lac = mat("lac", "#3a2480", rough=0.26, coat=1.0, sss=0, spec=0.5); rim = mat("rim", metal, rough=0.2, metal=0.92, coat=0.5, sss=0)
    lathe(round_profile([(0, 0.0), (R - 0.06, 0.0), (R - 0.06, -3.4), (0, -3.4)], 0.05), lac, 160)
    lathe(round_profile([(R - 0.10, -0.01), (R - 0.05, 0.045), (R, 0.03), (R, -0.10), (R - 0.09, -0.12)], 0.03), rim, 160)
    if not strip: lathe(round_profile([(0, 0.004), (R - 0.24, 0.004), (R - 0.24, 0.001), (0, 0.001)], 0.0005), mat("felt", "#4b2f96", rough=0.75, coat=0.1, sss=0), 160)
    if strip: return
    torus(R - 0.24, 0.012, (0, 0, 0.004), m=rim, seg=160)
    # fairground bulbs under the rim, as round the lazy Susan
    bulb = mat("bulb", "#fff0cf", rough=0.3, coat=0.5, sss=0, emit=2.6)
    for i in range(26):
        a = 2 * math.pi * (i + 0.5) / 26; ball(0.052, ((R - 0.045) * math.cos(a), (R - 0.045) * math.sin(a), -0.34), m=bulb, seg=20)


def strip():
    """the light under the rim, and what it lights"""
    lathe(round_profile([(R - 0.075, -0.150), (R - 0.045, -0.150), (R - 0.045, -0.180), (R - 0.075, -0.180)], 0.006), mat("strip", "#ffffff", rough=0.5, coat=0, sss=0, emit=14), 160)


def step(kind, png, px=540, samples=64):
    s = reset()
    if kind == "light":
        s.world.node_tree.nodes["Background"].inputs[1].default_value = 0.0; block("#8a8a96", True); strip()
    else:
        studio(key=50, rim=190); bounce(); light("AREA", (-2.6, -7.5, 2.0), (0, 0, -0.9), 330, "#fff3e6", 3.2); light("AREA", (4.6, -5.0, -0.4), (0, 0, -1.0), 120, "#c9b4ff", 2.0); block({"gold": "gold", "silver": "#cfd4e6", "bronze": "#c47a4a"}[kind])
    h = 2.9; top = R * math.sin(math.radians(PITCH)) + 0.10          # the picture starts just above the far rim
    camera(PITCH, WIDTH, (0, 0, 0)); c = s.camera; c.data.sensor_fit = "HORIZONTAL"; c.data.ortho_scale = WIDTH; c.data.shift_y = (top - h / 2) / WIDTH
    s.render.resolution_x, s.render.resolution_y = px, round(px * h / WIDTH); s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.render.filepath = png; bpy.ops.render.render(write_still=True)
