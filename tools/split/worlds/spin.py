"""
A world all the way round, as it is turned with a finger: python spin.py <world…> [--frames 48] [--size 336] [--samples 40] [--out DIR] [--threads 0]
Each frame is the same picture render.py takes, with the turntable turned a step on (the lights and the camera stay).
"""
import math
import os
import sys
import time

import bpy

import kit
import worlds

args = sys.argv[1:]
flag = lambda n, d: args[args.index(n) + 1] if n in args else d
names = [a for i, a in enumerate(args) if not a.startswith("--") and (i == 0 or not args[i - 1].startswith("--"))]
frames, size, samples, out, threads = int(flag("--frames", 48)), int(flag("--size", 336)), int(flag("--samples", 40)), flag("--out", "/tmp/spins"), int(flag("--threads", 0))
only = [int(x) for x in flag("--only", "").split(",") if x]
argv, sys.argv = sys.argv, [sys.argv[0]]
from render import bloom  # (its own list of worlds is empty here: nothing is taken twice)
sys.argv = argv

for name in names:
    t = time.time()
    build, look = worlds.WORLDS[name]
    kit.reset()
    build()
    kit.stage(size=size, samples=samples, **look)
    r = bpy.context.scene.render
    r.use_persistent_data = True
    if threads:
        r.threads_mode, r.threads = "FIXED", threads
    to = os.path.join(out, name)
    os.makedirs(to, exist_ok=True)
    for i in only or range(frames):
        png = os.path.join(to, f"{i:02d}.png")
        if os.path.exists(png):
            continue
        kit.ROOT.rotation_euler.z = math.radians(360 * i / frames)
        r.filepath = os.path.join(to, "raw.exr")
        bpy.ops.render.render(write_still=True)
        bloom(r.filepath, png + ".part.png")
        os.replace(png + ".part.png", png)
    if os.path.exists(os.path.join(to, "raw.exr")):
        os.remove(os.path.join(to, "raw.exr"))
    print("SPIN", name, f"{time.time()-t:.1f}s", flush=True)
