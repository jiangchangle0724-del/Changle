"""猜歌名's record player, straight from above: the lazy Susan's lacquer disc and gold lip with a record on it
(docs/ART.md). One record radius is 1; the picture is 2.56 wide, the record's middle in the middle.

    python deck.py [--draft] [base vinyl arm]

    base   the disc, its lip and the glass bulbs round it (the page lights them)
    vinyl  the record alone: its shine stays put while the page turns the label
    arm    the arm, hanging straight down from its pivot (the page swings it): 0.62 wide, 1.72 tall
"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from kit import *

SPAN = 2.56            # the base and vinyl pictures, in record radii
BULBS, BULB_R = 36, 1.135
ARM_W, ARM_H, ARM_TOP = 0.62, 1.72, 0.36   # the arm's picture, and how far over the pivot it starts
ARM_LEN = 1.16         # pivot to needle


def _above(w, h, px, path, samples, target=(0, 0, 0)):
    s = bpy.context.scene
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    c.type = "ORTHO"; c.sensor_fit = "HORIZONTAL"; c.ortho_scale = w; o.location = (target[0], target[1], 8); o.rotation_euler = (0, 0, 0)
    s.camera = o
    s.render.resolution_x = px; s.render.resolution_y = round(px * h / w); s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.02
    s.render.filepath = path; bpy.ops.render.render(write_still=True)


def _lamps(key=330, rim=260):
    """a window up and to the left, the site's two gels low at the sides"""
    light("AREA", (-3.4, 3.2, 5.0), (0, 0, 0), key, "#fff4e6", 2.4)
    light("AREA", (3.0, 2.4, 5.5), (0, 0, 0), key * 0.35, "#e4deff", 2.6)
    light("AREA", (-4.2, -2.6, 1.4), (0, 0, 0), rim, "pink", 1.4, 3.2)
    light("AREA", (4.2, -2.6, 1.4), (0, 0, 0), rim, "cyan", 1.4, 3.2)


def base_shape():
    lac = mat("lacquer", "#38237e", rough=0.34, coat=1.0, sss=0, spec=0.4)
    dark = mat("well", "#120c2c", rough=0.5, coat=0.6, sss=0)
    gold = mat("lip", "gold", rough=0.2, metal=0.92, coat=0.6, sss=0)
    lathe(round_profile([(0, 0), (1.03, 0), (1.045, 0.02), (1.05, 0.05), (1.215, 0.05), (1.222, 0.0), (1.2, -0.1), (0, -0.1)], 0.012), lac, 256)
    lathe([(0, 0.004), (1.03, 0.004)], dark, 256)                                       # the well the record lies in
    torus(1.045, 0.010, (0, 0, 0.052), m=gold, seg=200)
    lathe(round_profile([(1.208, 0.04), (1.222, 0.075), (1.252, 0.075), (1.268, 0.02), (1.262, -0.08), (1.21, -0.1)], 0.018), gold, 256)
    cup = mat("cup", "#1a1238", rough=0.3, coat=1, sss=0)
    glass = mat("bulb", "#efe6ff", rough=0.12, coat=1.0, sss=0.3)
    for i in range(BULBS):
        a = math.radians(90 - 360 * i / BULBS); x, y = BULB_R * math.cos(a), BULB_R * math.sin(a)
        torus(0.034, 0.008, (x, y, 0.053), m=gold, seg=28); ball(0.030, (x, y, 0.056), (1, 1, 0.8), glass, 24)


def base(path, px, samples):
    reset(); _lamps(); base_shape(); _above(SPAN, SPAN, px, path, samples)


def vinyl_shape():
    m = mat("wax", "#0b0914", rough=0.30, coat=0.25, sss=0, spec=0.75)
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Anisotropic"].default_value = 0.92
    tan = nt.nodes.new("ShaderNodeTangent"); tan.direction_type = "RADIAL"; tan.axis = "Z"; nt.links.new(tan.outputs[0], b.inputs["Tangent"])
    # the grooves, and the smooth gaps between songs
    tc = nt.nodes.new("ShaderNodeTexCoord"); ln = nt.nodes.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"; nt.links.new(tc.outputs["Object"], ln.inputs[0])
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; mul.inputs[1].default_value = 2 * math.pi * 88; nt.links.new(ln.outputs["Value"], mul.inputs[0])
    sn = nt.nodes.new("ShaderNodeMath"); sn.operation = "SINE"; nt.links.new(mul.outputs[0], sn.inputs[0])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.22; bump.inputs["Distance"].default_value = 0.004; nt.links.new(sn.outputs[0], bump.inputs["Height"]); nt.links.new(bump.outputs[0], b.inputs["Normal"])
    lathe(round_profile([(0.0, 0.03), (0.375, 0.03), (0.385, 0.026), (0.94, 0.026), (0.955, 0.034), (0.985, 0.034), (0.998, 0.024), (0.985, 0.0), (0, 0)], 0.006), m, 360)
    gap = mat("gap", "#0d0a18", rough=0.14, coat=0.9, sss=0, spec=0.7)
    for r in (0.400, 0.940): torus(r, 0.004, (0, 0, 0.026), m=gap, seg=240)


def vinyl(path, px, samples):
    reset()
    # what the grooves catch: two long lamps across from each other make the bow tie
    light("AREA", (-2.6, 3.4, 3.2), (0, 0, 0), 620, "#ffffff", 0.9, 3.6)
    light("AREA", (2.6, -3.4, 3.2), (0, 0, 0), 420, "#d9ccff", 0.9, 3.6)
    light("AREA", (-4.0, -2.2, 1.3), (0, 0, 0), 170, "pink", 1.2, 2.6); light("AREA", (4.0, 2.2, 1.3), (0, 0, 0), 170, "cyan", 1.2, 2.6)
    vinyl_shape(); _above(SPAN, SPAN, px, path, samples)


def arm_shape():
    """the pivot at the origin, the needle at (0, -ARM_LEN)"""
    white = mat("arm", "#f7f3ff", rough=0.2, coat=1.0, sss=0.12); gold = mat("piv", "gold", rough=0.18, metal=0.9, coat=0.7, sss=0)
    dark = mat("dk", "#241b46", rough=0.3, coat=1.0, sss=0); pink = mat("shell", "pink", rough=0.24, coat=1.0, sss=0.1)
    lathe(round_profile([(0, 0.0), (0.205, 0.0), (0.21, 0.05), (0.185, 0.09), (0, 0.095)], 0.02), dark, 128)
    torus(0.19, 0.012, (0, 0, 0.075), m=gold, seg=96)
    lathe(round_profile([(0, 0.09), (0.115, 0.09), (0.12, 0.19), (0.10, 0.225), (0, 0.23)], 0.02), gold, 96)
    ball(0.052, (0, 0, 0.235), (1, 1, 0.5), white)
    # the tube: straight, then a gentle bend towards the record
    tube([(0, 0.24, 0.19), (0, 0.0, 0.20), (0, -0.55, 0.19), (0.012, -0.86, 0.165), (0.0, -1.02, 0.15)], 0.030, white, bez=True)
    cyl(0.078, 0.17, (0, 0.235, 0.19), (90, 0, 0), b=0.02, m=dark); cyl(0.080, 0.035, (0, 0.20, 0.19), (90, 0, 0), b=0.008, m=gold)
    # the shell and its needle
    shape([(-0.060, 0.10), (0.060, 0.10), (0.074, -0.05), (0.050, -0.145), (-0.050, -0.145), (-0.074, -0.05)], 0.07, 0.022, (0, -1.04, 0.13), m=pink)
    shape(rrect(0.075, 0.12, 0.02), 0.03, 0.008, (0, -1.02, 0.172), m=white)
    ball(0.021, (0, -ARM_LEN, 0.10), (1, 1, 1), mat("tip", "#ffffff", rough=0.1, emit=2.2))


def arm(path, px, samples):
    reset(); _lamps(key=360, rim=260); arm_shape(); _above(ARM_W, ARM_H, px, path, samples, (0, ARM_TOP - ARM_H / 2))


PARTS = dict(base=(base, 1296), vinyl=(vinyl, 1100), arm=(arm, 320))


if __name__ == "__main__":
    from PIL import Image
    args = sys.argv[1:]; draft = "--draft" in args
    os.makedirs(f"{HERE}/out", exist_ok=True)
    for part in [a for a in args if a in PARTS] or PARTS:
        t = time.time(); fn, size = PARTS[part]; png = f"{HERE}/out/deck-{part}.png"
        fn(png, size // 2 if draft else size, 20 if draft else 40)
        if not draft: Image.open(png).convert("RGBA").save(f"{HERE}/../../public/art/v1/deck/{part}.webp", "WEBP", quality=80, alpha_quality=82, method=6)
        print("drew", part, round(time.time() - t), "s", flush=True)
