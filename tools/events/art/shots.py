"""
The pictures of the day (city.py): python shots.py --t 12 [--w 900] [--samples 48] [--out DIR]
or all of them: python shots.py --all. One every 24 minutes from 07:00 to 01:48, over a clear background; the
sky behind is the page's own (src/client/sky.ts reads the same table: SUNRISE, SUNSET, FROM, STEP, COUNT).
"""
import json
import math
import os
import sys
import time

import bpy
import cv2
import numpy as np
import OpenEXR
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import city
import kit

SUNRISE, SUNSET = 8.8, 17.4  # Vancouver's, November to January (B.C. keeps UTC-7 all year)
FROM, STEP, COUNT = 7.0, 0.4, 48  # to 25:48
ASPECT = 0.70

args = sys.argv[1:]
flag = lambda n, d: args[args.index(n) + 1] if n in args else d


def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def moment(t):
    """The light at an hour of the day (24 to 26: after midnight)."""
    p = (t - SUNRISE) / (SUNSET - SUNRISE)
    up = math.sin(math.pi * min(1, max(0, p)))
    day = smooth(SUNRISE - 0.7, SUNRISE + 1.0, t) * (1 - smooth(SUNSET - 0.9, SUNSET + 0.55, t))
    night = max(1 - smooth(SUNRISE - 1.2, SUNRISE + 0.1, t), smooth(SUNSET - 0.35, SUNSET + 0.95, t))
    gold = max(math.exp(-(((t - SUNRISE - 0.5) / 0.75) ** 2)), math.exp(-(((t - SUNSET + 0.45) / 0.85) ** 2)))
    return dict(p=min(1, max(0, p)), up=up, day=day, night=night, gold=gold)


def mixl(a, b, k):
    a, b = kit.lin(a), kit.lin(b)
    return tuple(x * (1 - k) + y * k for x, y in zip(a, b))


def stage(w, samples):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling, sc.cycles.adaptive_threshold = True, 0.02
    sc.cycles.max_bounces, sc.cycles.diffuse_bounces, sc.cycles.glossy_bounces, sc.cycles.transmission_bounces = 5, 3, 3, 4
    sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False
    sc.cycles.sample_clamp_indirect = 4
    sc.render.film_transparent = True
    sc.render.use_persistent_data = True
    sc.render.resolution_x, sc.render.resolution_y = w, round(w * ASPECT)
    sc.view_layers[0].use_pass_emit = True
    sc.render.image_settings.media_type = "MULTI_LAYER_IMAGE"
    sc.render.image_settings.file_format = "OPEN_EXR_MULTILAYER"
    sc.render.image_settings.color_depth = "16"
    sc.view_settings.view_transform, sc.view_settings.look = "Standard", "None"
    world = bpy.data.worlds.new("sky")
    world.use_nodes = True
    sc.world = world
    L = {}
    d = bpy.data.lights.new("sun", "SUN")
    d.angle = math.radians(4)
    L["sun"] = bpy.data.objects.new("sun", d)
    sc.collection.objects.link(L["sun"])
    L["pink"] = kit.area((4.6, 3.0, 3.4), (0, 0, 0.8), "pink", 1, 2.4)
    L["cyan"] = kit.area((-4.8, 3.2, 3.0), (0, 0, 0.8), "cyan", 1, 2.4)
    L["moon"] = kit.area((-3.6, -4.8, 6.2), (0, 0, 0.5), "#a9b8ff", 1, 3.4)
    L["fill"] = kit.area((2.8, -6.0, 2.6), (0, 0, 0.5), "#fff1e0", 1, 3.6)
    cam = bpy.data.cameras.new("cam")
    cam.lens = 92.5
    c = bpy.data.objects.new("cam", cam)
    sc.collection.objects.link(c)
    look, elev, dist = Vector((0, 0, 0.50)), math.radians(22), 11.5
    c.location = look + Vector((0, -math.cos(elev), math.sin(elev))) * dist
    c.rotation_euler = (look - c.location).to_track_quat("-Z", "Y").to_euler()
    sc.camera = c
    return L, world


def light(L, world, t):
    m = moment(t)
    az = math.radians(60 - 120 * m["p"])  # from the right in the morning, round the front, to the left
    el = math.radians(9 + 43 * m["up"])
    to = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el) * 0.9, math.sin(el)))
    L["sun"].rotation_euler = to.to_track_quat("Z", "Y").to_euler()
    L["sun"].data.color = mixl("#fff3e2", "#ff9a45", min(1, m["gold"] * 0.95))
    L["sun"].data.energy = 3.9 * m["day"] * (1 + 0.55 * m["gold"])
    k = m["night"]
    L["pink"].data.energy = 40 * m["day"] + 520 * k
    L["cyan"].data.energy = 40 * m["day"] + 400 * k
    L["moon"].data.energy = 120 * k + 50 * m["gold"]
    L["fill"].data.energy = 90 * m["day"] + 36 * k
    sky = mixl("#a9d4ff", "#c9a6e8", m["gold"] * 0.8)
    sky = tuple(a * (1 - k) + b * k for a, b in zip(sky, kit.lin("#453fa6")))
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (*sky, 1)
    bg.inputs[1].default_value = 0.52 * (1 - k) + 0.20 * k
    # the lights come on a few at a time from half an hour before sunset, and the windows go out late
    for i, (name, (mt, color, power)) in enumerate(sorted(city.LIT.items())):
        first = SUNSET - 0.75 + (sum(map(ord, name)) % 7) * 0.16
        on = max(smooth(first, first + 0.5, t), 1 - smooth(SUNRISE - 1.0, SUNRISE - 0.1, t))
        if name.startswith("win-"):
            on *= 1 - (0.75 if name[-1] in "bd" else 0.35) * smooth(23.2, 25.6, t)
        if name == "sail":
            on = max(on, 0.0)
        mt.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = power * on
    for o, watts in city.LAMPS:
        o.data.energy = watts * max(smooth(SUNSET - 0.3, SUNSET + 0.7, t), 1 - smooth(SUNRISE - 0.8, SUNRISE - 0.1, t))


def pose(t):
    kit.ROOT.rotation_euler.z = math.radians(-(t - city.NOON) * city.HOUR)
    bus = city.MOVES["bus"]
    s = (math.sin(t * 2.1) + 1) / 2
    bus.location = (-0.42 + 0.86 * s, 0.93 - 0.05 * s, city.W)
    bus.rotation_euler.z = math.radians(-4 if math.cos(t * 2.1) > 0 else 176)
    city.MOVES["train"]((1 - math.cos(t * 1.7)) / 2)
    for g, a in city.MOVES["skaters"]:
        g.rotation_euler.z = math.radians(a + t * 131)


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 1e-9), 1 / 2.4) - 0.055)


def shoulder(x, a=0.72):
    """Bright whites roll off instead of clipping."""
    return np.where(x < a, x, a + (1 - a) * (1 - np.exp(-(x - a) / (1 - a))))


def develop(raw, png, k=1.0):
    f = OpenEXR.File(raw)
    get = lambda want: next(np.asarray(v.pixels, np.float32) for part in f.parts for n, v in part.channels.items() if want in n)
    rgba, emit = get("Combined"), get("Emission")
    rgb, a = shoulder(rgba[..., :3]), np.clip(rgba[..., 3:4], 0, 1)
    s = rgb.shape[1] / 960
    hot = np.clip(emit[..., :3], 0, 2)
    glow = np.zeros_like(rgb)
    for sigma, w in ((3.2 * s, 0.30), (11 * s, 0.30), (34 * s, 0.34)):
        glow += w * cv2.GaussianBlur(hot, (0, 0), sigma)
    glow *= k
    whole = rgb + glow * (1 - 0.45 * np.clip(rgb, 0, 1))
    ga = srgb(glow).max(axis=2, keepdims=True)
    ga = np.clip((ga - 0.03) / 0.97, 0, 1)  # to nothing before the glow gets too thin for a WebP's alpha: it would end in a ring
    outa = np.clip(a + (1 - a) * np.clip(ga, 0, 1), 0, 1)
    h = outa.shape[0]
    top = np.clip(np.arange(h) / (0.05 * h), 0, 1)[:, None, None] ** 1.2
    straight = srgb(whole) / np.maximum(outa, 1e-3)
    cv2.imwrite(png, (np.concatenate([np.clip(straight, 0, 1)[..., ::-1], outa * top], axis=2) * 255 + 0.5).astype(np.uint8))


def main():
    w, samples, out = int(flag("--w", 900)), int(flag("--samples", 48)), flag("--out", "/tmp/v3/city")
    os.makedirs(out, exist_ok=True)
    kit.reset()
    city.build()
    L, world = stage(w, samples)
    times = [FROM + STEP * i for i in range(COUNT)] if "--all" in args else [float(x) for x in flag("--t", "12").split(",")]
    for i, t in enumerate(times):
        name = f"{i:02d}" if "--all" in args else f"t{t:g}"
        png = os.path.join(out, name + ".png")
        if "--all" in args and os.path.exists(png):
            continue
        s = time.time()
        light(L, world, t), pose(t)
        raw = os.path.join(out, name + ".exr")
        bpy.context.scene.render.filepath = raw
        bpy.ops.render.render(write_still=True)
        develop(raw, png)
        os.remove(raw)
        print("SHOT", name, f"{t:.2f}h", f"{time.time() - s:.1f}s", flush=True)


main()
