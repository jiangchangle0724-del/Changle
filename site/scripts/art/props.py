"""What stands on a game's own stage: the same toys, drawn so that a page can turn them (seen from straight
above), fill them (seen from the front, in layers) or throw them (a strip of frames). Each is drawn alone,
centred on the point it turns about. site/src/ui/props.ts says where each one's middle and edges are."""
from kit import *
from models import W, cloche, hand_glove, sdf_mesh, smax
from table import RD, disc
import numpy as np


def down(ortho):
    """the eye straight above, the page's up to the north"""
    o = camera(90, ortho, (0, 0, 0)); o.rotation_euler = (0, 0, 0); return o


def shiny(name, rough=0.16):
    """gold that stays gold when the room round it is dark"""
    return mat(name, "gold", rough=rough, metal=0.35, coat=1.0, sss=0, emit=0.12)


def clear(name="clear"):
    """thin glass: nothing where you look through it, bright where it turns away"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); mix = nt.nodes.new("ShaderNodeMixShader"); tr = nt.nodes.new("ShaderNodeBsdfTransparent"); gl = nt.nodes.new("ShaderNodeBsdfGlossy"); lw = nt.nodes.new("ShaderNodeLayerWeight"); ramp = nt.nodes.new("ShaderNodeValToRGB")
    lw.inputs["Blend"].default_value = 0.32; ramp.color_ramp.elements[0].position = 0.10; ramp.color_ramp.elements[0].color = (0.045,) * 3 + (1,); ramp.color_ramp.elements[1].position = 0.92; ramp.color_ramp.elements[1].color = (0.95,) * 3 + (1,)
    gl.inputs["Color"].default_value = srgb("#f2eeff"); gl.inputs["Roughness"].default_value = 0.05
    nt.links.new(lw.outputs["Facing"], ramp.inputs[0]); nt.links.new(ramp.outputs[0], mix.inputs[0]); nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(gl.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs[0]); return m


def over(ortho, key=330):
    """the lamp straight above, too: a thing that turns has to look right at every angle"""
    light("AREA", (0, 0.4, 7), (0, 0, 0), key, "#fff6ea", 5.0)
    light("AREA", (-4.6, 0, 2.4), (0, 0, 0.2), 210, "pink", 1.4, 5.0)
    light("AREA", (4.6, 0, 2.4), (0, 0, 0.2), 210, "cyan", 1.4, 5.0)
    down(ortho)


def table_top():
    """the lazy Susan from above, without its inlay (table/inlay.svg and table/bulbs.svg lie on it)"""
    light("AREA", (-3.4, 0.5, 4.2), (0, 0, 0), 190, "pink", 3.4)
    light("AREA", (3.4, 0.5, 4.2), (0, 0, 0), 190, "cyan", 3.4)
    light("AREA", (0, 5.5, 3.4), (0, 0, 0), 320, "#d9ccff", 6.0, 1.8)
    disc(hub=False); down(2 * (RD + 0.055) / 0.96)


def bottle():
    """Truth or Dare's bottle lying on the table, its neck up the picture, its star to the lamp"""
    over(2.4)
    glass = mat("glass", "#12a46b", rough=0.08, coat=1.0, sss=0, trans=0.30, ior=1.45)
    prof = round_profile([(0, 0), (0.30, 0), (0.31, 0.10), (0.31, 0.98), (0.235, 1.18), (0.115, 1.36), (0.105, 1.70), (0.13, 1.70), (0.13, 1.76), (0, 1.76)], 0.07)
    with Collect() as c:
        lathe(prof, glass)
        lathe(round_profile([(0, 1.60), (0.135, 1.60), (0.14, 1.90), (0.06, 1.92), (0, 1.92)], 0.03), mat("cap", "pink", rough=0.25, coat=1))
        lathe([(0.3135, 0.30), (0.319, 0.31), (0.319, 0.84), (0.3135, 0.85)], mat("label", "#fff8f0", rough=0.5, coat=0.2))
        for z in (0.36, 0.78): lathe([(0.3195, z), (0.3215, z + 0.004), (0.3215, z + 0.036), (0.3195, z + 0.04)], mat("stripe", "pink", rough=0.4))
        shape(star(0.165, 0.074), 0.012, 0.004, (0, -0.322, 0.59), (90, 0, 0), mat("st", "#ff3d86", rough=0.6, coat=0.1))
    group(c.objs, (0, -0.86, 0.31), (-90, 0, 0))


def lid():
    studio(); cloche(); camera(22, 2.6, (0, 0, 0.55))


def saucer():
    studio(); bounce(); plate(rim="gold"); camera(22, 2.6, (0, 0, 0.55))


def cube(rot=(0, 0, 0), s=1.0):
    """a die with all six faces, 1 and 4 in red as Chinese dice have them"""
    w = mat("die", "#fbfaff", rough=0.16, coat=1.0, sss=0.15); ink = mat("pip", "ink", rough=0.2, coat=1, sss=0); red = mat("pipr", "#f0264a", rough=0.2, coat=1, sss=0)
    with Collect() as c:
        box((s, s, s), r=0.23 * s, m=w, seg=12); h = s / 2 - 0.004; q = 0.245 * s
        P = {1: [(0, 0)], 2: [(-q, -q), (q, q)], 3: [(-q, -q), (0, 0), (q, q)], 4: [(-q, -q), (q, q), (-q, q), (q, -q)], 5: [(-q, -q), (q, q), (-q, q), (q, -q), (0, 0)], 6: [(-q, -q), (-q, 0), (-q, q), (q, -q), (q, 0), (q, q)]}
        for ax, n in (("z", 5), ("-z", 2), ("-y", 4), ("y", 3), ("x", 6), ("-x", 1)):
            for u, v in P[n]:
                l = {"z": (u, v, h), "-z": (u, v, -h), "-y": (u, -h, v), "y": (u, h, v), "x": (h, u, v), "-x": (-h, u, v)}[ax]
                k = {"z": (1, 1, .09), "y": (1, .09, 1), "x": (.09, 1, 1)}[ax[-1]]
                ball((0.105 if n != 1 else 0.175) * s, l, k, red if n in (1, 4) else ink, 28)
    return group(c.objs, (0, 0, 0), rot)


UP = {5: (0, 0), 4: (-90, 0), 3: (90, 0), 2: (180, 0), 6: (0, -90), 1: (0, 90)}


def die_at(n, yaw=0):
    """resting, `n` up"""
    studio(rimA="violet", rimB="aqua"); bounce(-0.52); g = cube(); rx, ry = UP[n]
    g.rotation_euler = (Matrix.Rotation(math.radians(yaw), 4, "Z") @ Matrix.Rotation(math.radians(rx), 4, "X") @ Matrix.Rotation(math.radians(ry), 4, "Y")).to_euler(); camera(56, 1.86, (0, 0, 0))


def die_turning(k, n):
    """frame `k` of `n` of one full tumble"""
    studio(rimA="violet", rimB="aqua"); g = cube()
    g.rotation_euler = (Matrix.Rotation(2 * math.pi * k / n, 4, Vector((1, 0.42, 0.3)).normalized()) @ Matrix.Rotation(math.radians(20), 4, "Z")).to_euler(); camera(56, 1.86, (0, 0, 0))


GR0, GR1, GH = 0.40, 0.50, 1.36          # the beer glass: its foot, its lip, how tall
def glass():
    studio(key=420)
    for x, e in ((-3.4, 900), (3.0, 620)): light("AREA", (x, -4.4, 0.9), (0, 0, 0.7), e, "#ffffff", 0.34, 3.4)      # two tall lamps: the long glints
    lathe(round_profile([(0, 0.0), (GR0, 0.0), (GR1, GH), (GR1 - 0.035, GH), (GR0 - 0.05, 0.13), (0, 0.13)], 0.03), clear()); camera(8, 1.7, (0, 0, GH / 2))


def beer():
    """the glass's inside, full to the lip: a page shows as much of it as there is"""
    studio(key=420); r = lambda z: GR0 - 0.052 + (GR1 - GR0 + 0.012) * z / GH
    lathe([(0, 0.135), (r(0.135), 0.135), (r(GH), GH), (0, GH)], mat("beer", "#ff9a0a", rough=0.10, coat=1.0, sss=0.1, emit=0.5))
    R = random.Random(5); bub = mat("bub", "#ffe2a0", rough=0.2, coat=1, emit=0.5)
    for _ in range(26): z = R.uniform(0.2, 1.3); a = R.uniform(math.pi * 1.1, math.pi * 1.9); ball(R.uniform(0.010, 0.022), (r(z) * math.cos(a), r(z) * math.sin(a), z), m=bub, seg=16)
    camera(8, 1.7, (0, 0, GH / 2))


def foam():
    """the head on the beer, as wide as the glass's lip"""
    studio(key=420); m = mat("foam", "#fffaf0", rough=0.6, coat=0.1, sss=0.3, emit=0.42); R = random.Random(3)
    for ring, n, r in ((0.0, 1, 0.17), (0.20, 7, 0.14), (0.36, 13, 0.115)):
        for i in range(n): a = 2 * math.pi * i / n + ring; ball(r * R.uniform(0.92, 1.12), (ring * math.cos(a), ring * math.sin(a), 0.03 + 0.05 * (0.4 - ring)), (1, 1, 0.78), m, 28)
    camera(8, 1.7, (0, 0, 0))


def crown_flat(k=1.0):
    pts = [(-0.30, -0.17), (0.30, -0.17), (0.36, 0.20), (0.17, 0.03), (0, 0.28), (-0.17, 0.03), (-0.36, 0.20)]
    return [(x * k, y * k) for x, y in pts]


CR0, CR1, CH = 0.66, 0.78, 1.18          # the cup of sticks
def cup():
    """King's Game: a lacquer cup with a gold lip; the sticks stand between its back and its front"""
    studio(rimA="amber", rimB="violet")
    red = mat("lac", "#c3122f", rough=0.22, coat=1.0, sss=0.02); gold = shiny("gold"); dark = mat("in", "#2a0710", rough=0.7, coat=0, sss=0)
    prof = lambda z: CR0 + (CR1 - CR0) * (z / CH) ** 1.6
    zs = [CH * i / 14 for i in range(15)]
    lathe([(0, 0)] + [(prof(z), z) for z in zs], red, 160); lathe([(prof(CH) - 0.05, CH)] + [(prof(z) - 0.05, z) for z in reversed(zs[2:])] + [(0, zs[2])], dark, 160)
    torus(CR1 - 0.022, 0.044, (0, 0, CH), m=gold, seg=160); torus(CR0 + 0.012, 0.040, (0, 0, 0.03), m=gold, seg=160); torus(prof(CH * 0.80) + 0.004, 0.012, (0, 0, CH * 0.80), m=gold, seg=160); torus(prof(CH * 0.20) + 0.004, 0.012, (0, 0, CH * 0.20), m=gold, seg=160)
    shape(crown_flat(0.72), 0.10, 0.03, (0, -prof(CH * 0.48) - 0.02, CH * 0.49), (84, 0, 0), gold)
    for x, z in ((-0.26, 0.145), (0, 0.205), (0.26, 0.145)): ball(0.040, (x, -prof(CH * 0.48) - 0.05, CH * 0.49 + z), m=gold, seg=24)
    camera(20, 2.4, (0, 0, 0.60))


def stick(end=None):
    """a bamboo stick, its hidden end down; `end`: None (still in the cup), "number" or "king" """
    light("AREA", (-2.4, -5.0, 2.6), (0, 0, 0), 420, "#fff4e6", 2.6); light("AREA", (3.4, -3.0, 0.6), (0, 0, 0), 120, "cyan", 2.0); light("AREA", (0, 2, 5), (0, 0, 0), 160, "#ffffff", 3.0)
    wood = mat("wood", "#ffdf9e", rough=0.34, coat=0.7, sss=0.12); red = mat("tip", "#e5304a", rough=0.22, coat=1); gold = shiny("gold")
    box((0.15, 0.07, 2.30), (0, 0, 0.06), r=0.034, m=wood); box((0.158, 0.078, 0.36), (0, 0, 1.03), r=0.036, m=red); box((0.164, 0.084, 0.045), (0, 0, 0.835), r=0.02, m=gold)
    if end:
        k = end == "king"; box((0.40, 0.11, 0.60), (0, -0.01, -0.90), r=0.052, m=gold if k else mat("tag", "#fffaf0", rough=0.25, coat=0.9)); box((0.34, 0.12, 0.54), (0, -0.012, -0.90), r=0.055, m=red if k else mat("tag2", "#fff3dc", rough=0.3, coat=0.8))
        if k: shape(crown_flat(0.36), 0.05, 0.016, (0, -0.082, -0.90), (90, 0, 0), gold)
    camera(0, 2.56, (0, 0, 0))


WR = 1.0                                 # the wheel: its slices' edge
def wheel_rim():
    """the ring round the slices, with its bulbs; the slices themselves are the page's"""
    over(2 * 1.19, 150); gold = shiny("gold", 0.2); band = mat("band", "#3b1d78", rough=0.25, coat=1, sss=0)
    lathe(round_profile([(WR - 0.012, -0.05), (WR - 0.012, 0.05), (WR + 0.012, 0.07), (WR + 0.030, 0.05), (WR + 0.030, -0.05)], 0.01), gold, 256)
    lathe(round_profile([(WR + 0.025, -0.05), (WR + 0.030, 0.035), (WR + 0.125, 0.035), (WR + 0.13, -0.05)], 0.012), band, 256)
    lathe(round_profile([(WR + 0.120, -0.05), (WR + 0.120, 0.055), (WR + 0.150, 0.075), (WR + 0.180, 0.03), (WR + 0.175, -0.05)], 0.012), gold, 256)
    n = 30
    for i in range(n):
        a = 2 * math.pi * i / n; col = ("#ffd9ec", "#fff1c9", "#cfeeff")[i % 3]; ball(0.030, ((WR + 0.077) * math.sin(a), (WR + 0.077) * math.cos(a), 0.045), m=mat("bulb%d" % (i % 3), col, rough=0.2, coat=1, emit=1.5), seg=24)


def wheel_hub():
    over(0.66, 300); gold = shiny("gold")
    lathe(round_profile([(0, 0.16), (0.10, 0.155), (0.21, 0.10), (0.235, 0.02), (0.235, -0.04)], 0.03), mat("hub", "#fbfaff", rough=0.16, coat=1, sss=0.1), 160); torus(0.235, 0.024, (0, 0, 0.0), m=gold); shape(star(0.115, 0.052), 0.05, 0.018, (0, 0, 0.165), m=mat("star", "#ff2f5c", rough=0.35, coat=0.4))


def wheel_flap():
    """the pointer under the wheel, tip up, turning about the pin at the picture's middle"""
    over(1.0, 300); f = lambda X, Y, Z: smax(np.minimum(np.hypot(X, Y) - 0.13, np.maximum(np.abs(X) - np.clip(0.125 * (0.42 - Y) / 0.42, 0.012, 0.13), np.maximum(-Y, Y - 0.40))), np.abs(Z) - 0.055, 0.05)
    sdf_mesh(f, (-0.2, -0.2, -0.12), (0.2, 0.46, 0.12), 170, mat("flap", "#ff4d6d", rough=0.16, coat=1)); ball(0.055, (0, 0, 0.06), (1, 1, 0.6), shiny("pin"))


def hand(up):
    """the glove with `up` fingers up, as people count: one is the index, four fold the thumb"""
    fold = {0: (0, 1, 2, 3, 4), 1: (0, 1, 2, 4), 2: (0, 1, 4), 3: (0, 4), 4: (4,), 5: ()}[up]
    studio(); g = hand_glove("mint", fold); g.scale = (0.92, 0.80, 0.92); g.rotation_euler = (math.radians(-10), math.radians(-4), math.radians(8))
    bounce(); light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 120, "#ffffff", 4.0); camera(14, 1.82, (0.06, 0, 0.78))


TUMBLE = 12
# name: (what to build, how large the picture is, how large it goes to the page)
PROPS = {
    "table": (table_top, 1000, 900), "bottle": (bottle, 860, 760), "lid": (lid, 620, 520), "saucer": (saucer, 620, 520),
    **{f"die-{n}": ((lambda n=n: die_at(n, (-9, 13, 7, -14, 11, -6)[n - 1])), 420, 320) for n in range(1, 7)},
    **{f"tumble-{k}": ((lambda k=k: die_turning(k, TUMBLE)), 320, 256) for k in range(TUMBLE)},
    "glass": (glass, 620, 520), "beer": (beer, 620, 520), "foam": (foam, 620, 520),
    "cup": (cup, 760, 640), "stick": (stick, 900, 760), "stick-number": ((lambda: stick("number")), 900, 760), "stick-king": ((lambda: stick("king")), 900, 760),
    **{f"hand-{n}": ((lambda n=n: hand(n)), 480, 288) for n in range(6)},
    "wheel": (wheel_rim, 1000, 900), "hub": (wheel_hub, 300, 240), "flap": (wheel_flap, 420, 320),
}
