"""
Take a world's picture: python render.py <world> [--size 960] [--samples 96] [--out DIR] [--turn DEG]
The light things in it glow (bloom), as they do on the site, over a clear background.
"""
import math
import os
import sys
import time

import bpy
import cv2
import numpy as np
import OpenEXR

import importlib
import kit
import worlds

args = sys.argv[1:]
flag = lambda n, d: args[args.index(n) + 1] if n in args else d
names = [a for i, a in enumerate(args) if not a.startswith("--") and (i == 0 or not args[i - 1].startswith("--"))]
size, samples, out, turn = int(flag("--size", 480)), int(flag("--samples", 32)), flag("--out", "/tmp/worlds"), float(flag("--turn", 0))
os.makedirs(out, exist_ok=True)


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 1e-9), 1 / 2.4) - 0.055)


def bloom(path, to, strength=1.0):
    """What glows spills light round it, in its own colour: worked out from Blender's light pass, with an alpha of its own over the clear background."""
    f = OpenEXR.File(path)
    get = lambda want: next(np.asarray(v.pixels, np.float32) for part in f.parts for k, v in part.channels.items() if want in k)
    rgba, emit = get("Combined"), get("Emission")
    rgb, a = rgba[..., :3], np.clip(rgba[..., 3:4], 0, 1)
    s = rgb.shape[0] / 960
    glow = np.zeros_like(rgb)
    hot = np.clip(emit[..., :3], 0, 2)
    for sigma, w in ((5 * s, 0.34), (16 * s, 0.34), (44 * s, 0.42)):
        glow += w * cv2.GaussianBlur(hot, (0, 0), sigma)
    glow *= strength
    whole = rgb + glow * (1 - 0.45 * np.clip(rgb, 0, 1))
    ga = srgb(glow).max(axis=2, keepdims=True)
    outa = np.clip(a + (1 - a) * np.clip(ga, 0, 1), 0, 1)
    # nothing is cut off at the picture's edge: the last of the glow fades out before it
    n = outa.shape[0]
    d = np.minimum(np.arange(n), np.arange(n)[::-1]) / (0.035 * n)
    e = np.clip(d, 0, 1) ** 1.2
    straight = srgb(whole) / np.maximum(outa, 1e-3)
    outa = outa * (e[:, None] * e[None, :])[..., None]
    res = np.concatenate([np.clip(straight, 0, 1)[..., ::-1], outa], axis=2)
    cv2.imwrite(to, (res * 255 + 0.5).astype(np.uint8))


for name in names:
    t = time.time()
    build, look = worlds.WORLDS[name]
    root = kit.reset()
    random_state = None
    build()
    kit.stage(size=size, samples=samples, **look)
    kit.ROOT.rotation_euler.z = math.radians(turn)
    raw = os.path.join(out, f"{name}.raw.exr")
    bpy.context.scene.render.filepath = raw
    bpy.ops.render.render(write_still=True)
    bloom(raw, os.path.join(out, f"{name}.png"))
    print("WORLD", name, f"{time.time()-t:.1f}s", flush=True)
