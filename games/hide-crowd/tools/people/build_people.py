"""Build the crowd of 藏在人群里 · Hide in the Crowd: little toy people, sculpted here from scratch.

  python tools/people/build_people.py        (needs numpy, scikit-image and fast-simplification)

It reads tools/people/source/crowd-people.glb (the skeleton and the eleven clips the game has used since
2026-11-12, from Quaternius's CC0 Universal Animation Library: tools/blender/build_crowd_people.py made
it) and writes src/client/art/crowd-toys.glb:

* the same skeleton at a toy's proportions (short legs, short arms, a big head: about three heads
  tall), so the same clips move it: they only turn bones, and the hips' height is brought down with the
  legs (the clips go to crowd-clips.bin);
* a wardrobe: heads, hair, hats, tops, bottoms, shoes, bags and things to hold, each a piece of its own,
  skinned to the skeleton. The game puts a look together from them (src/client/people.ts, LOOKS) and
  gives every part its colour, so there are far more people than pieces.

Each piece's points carry which part of the look they are (`CELLS`, in the colour's green), how open the
air is there (a crease is darker, in its red), and where on the chest or the back they lie, for a print
(stripes, a zip, buttons: tools/people/prints.py). No outside textures; everything made here is ours.
"""

from __future__ import annotations

import json
import struct
import subprocess
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from sculpt import ball, box, capsule, chain, cut, ellipsoid, keep, mesh, mirror, norm, plane, shade, slope, smax, smin, sphere, torus, turned, union, vec  # noqa: E402

HERE = Path(__file__).resolve().parent
SOURCE = HERE / "source" / "crowd-people.glb"
OUT = HERE.parents[1] / "src" / "client" / "art" / "crowd-toys.glb"
CLIPS = OUT.with_name("crowd-clips.bin")

# the parts of a look, each with its own colour (src/client/people.ts reads them in this order)
CELLS = ["skin", "top", "sleeve", "trim", "bottom", "shin", "shoes", "sole", "hair", "hat", "bag", "strap", "eyes", "glint", "mouth", "brows", "blush", "gear", "gear2", "inner"]

# ---------- the skeleton at a toy's proportions ----------
# how much of each bone's length is kept (its step from its parent)
KEPT = {
    "spine_01": 0.72, "spine_02": 0.72, "spine_03": 0.72, "neck_01": 0.62, "Head": 0.36,
    "lowerarm_l": 0.74, "lowerarm_r": 0.74, "hand_l": 0.74, "hand_r": 0.74,
    "calf_l": 0.60, "calf_r": 0.60, "foot_l": 0.60, "foot_r": 0.60, "ball_l": 0.72, "ball_r": 0.72,
}
# the hips: walking they come down as the legs did; lying on the floor they stay a rounder body's thickness up
HIPS = (0.502, 0.0998)


def toy_step(name: str, step: np.ndarray) -> np.ndarray:
    if name == "pelvis":
        return np.array([step[0] * 0.6, step[1] * 0.6, step[2] * HIPS[0] + HIPS[1]])
    if name.startswith("clavicle"):
        return step * vec(0.7, 0.66, 0.66)
    if name.startswith("upperarm"):
        return step * vec(0.8, 0.82, 0.8)
    if name.startswith("thigh"):
        return step * vec(0.95, 0.6, 0.6)
    return step * KEPT.get(name, 1.0)


def quat(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


class Source:
    def __init__(self, path: Path):
        raw = path.read_bytes()
        n = struct.unpack("<I", raw[12:16])[0]
        self.json = json.loads(raw[20 : 20 + n])
        self.bin = raw[28 + n :]

    def read(self, index: int) -> np.ndarray:
        a = self.json["accessors"][index]
        view = self.json["bufferViews"][a["bufferView"]]
        kind = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]]
        size = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
        start = view.get("byteOffset", 0) + a.get("byteOffset", 0)
        stride = view.get("byteStride")
        width = np.dtype(kind).itemsize * size
        if stride and stride != width:
            rows = [np.frombuffer(self.bin, kind, size, start + i * stride) for i in range(a["count"])]
            return np.array(rows).reshape(a["count"], size)
        return np.frombuffer(self.bin, kind, a["count"] * size, start).reshape(a["count"], size)


source = Source(SOURCE)
nodes = source.json["nodes"]
BONES = [nodes[i]["name"] for i in source.json["skins"][0]["joints"]]
rest: dict[str, np.ndarray] = {}  # each bone's frame in the rest pose
steps: dict[str, np.ndarray] = {}


def place(index: int, parent: np.ndarray) -> None:
    node = nodes[index]
    if "mesh" in node:
        return
    name = node["name"]
    step = toy_step(name, np.array(node.get("translation", [0, 0, 0]), float))
    m = np.eye(4)
    m[:3, :3] = quat(node.get("rotation", [0, 0, 0, 1]))
    m[:3, 3] = step
    steps[name] = step
    rest[name] = parent @ m
    for child in node.get("children", []):
        place(child, rest[name])


place(next(i for i, n in enumerate(nodes) if n.get("name") == "root"), np.eye(4))
at = {name: m[:3, 3] for name, m in rest.items()}
HIP, KNEE, ANKLE = at["thigh_l"], at["calf_l"], at["foot_l"]
SHOULDER, ELBOW, WRIST = at["upperarm_l"], at["lowerarm_l"], at["hand_l"]
SPINE = [at["pelvis"][1], at["spine_01"][1], at["spine_02"][1], at["spine_03"][1]]
NECK = at["neck_01"][1]
SKULL = at["Head"][1]


# (the face's own bones, on the head, square to the body: an eye shuts by its bone's height, a brow
# lifts and turns, the mouth opens, its corners go up: src/client/people.ts, Person.express)
FACE_BONES = ["eye_l", "eye_r", "brow_l", "brow_r", "mouth", "mouth_l", "mouth_r", "gape"]


def step01(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---------- which bones move which points ----------
Weights = dict[str, np.ndarray]


def on(bone: str):
    return lambda p: {bone: np.ones(len(p))}


def spine(p) -> Weights:
    y = p[:, 1]
    names = ["pelvis", "spine_01", "spine_02", "spine_03"]
    marks = [SPINE[0] + 0.04, SPINE[1] + 0.03, SPINE[2] + 0.03, SPINE[3] + 0.01]
    out = {}
    for i, name in enumerate(names):
        up = np.ones(len(p)) if i == 0 else np.clip((y - marks[i - 1]) / (marks[i] - marks[i - 1]), 0, 1)
        down = np.ones(len(p)) if i == 3 else np.clip((marks[i + 1] - y) / (marks[i + 1] - marks[i]), 0, 1)
        out[name] = np.minimum(up, down)
    return out


def torso(p) -> Weights:
    """The trunk, and out along the arms: the shoulder takes over from the chest, the elbow bends."""
    x = np.abs(p[:, 0])
    left = p[:, 0] >= 0
    arm = step01(SHOULDER[0] - 0.055, SHOULDER[0] + 0.05, x) * step01(SHOULDER[1] - 0.135, SHOULDER[1] - 0.06, p[:, 1])
    bend = step01(ELBOW[0] - 0.05, ELBOW[0] + 0.05, x)
    collar = 0.45 * 4 * arm * (1 - arm) * 0.5
    out = {k: v * (1 - arm) * (1 - collar) for k, v in spine(p).items()}
    for side, mine in (("l", left), ("r", ~left)):
        out[f"clavicle_{side}"] = collar * mine
        out[f"upperarm_{side}"] = arm * (1 - collar) * (1 - bend) * mine
        out[f"lowerarm_{side}"] = arm * (1 - collar) * bend * mine
    return out


def legs(p) -> Weights:
    y = p[:, 1]
    side = step01(-0.025, 0.025, p[:, 0])
    thigh = step01(HIP[1] + 0.03, HIP[1] - 0.075, y)
    bend = step01(KNEE[1] + 0.05, KNEE[1] - 0.05, y)
    out = {"pelvis": 1 - thigh}
    for s, mine in (("l", side), ("r", 1 - side)):
        out[f"thigh_{s}"] = thigh * (1 - bend) * mine
        out[f"calf_{s}"] = thigh * bend * mine
    return out


def hem(sway: float):
    """A coat's or a skirt's skirts: the hips carry them, and each leg pushes its side out a little."""

    def f(p) -> Weights:
        low = step01(HIP[1] + 0.02, HIP[1] - 0.12, p[:, 1])
        side = step01(-0.07, 0.07, p[:, 0])
        out = {k: v * (1 - low * sway) for k, v in torso(p).items()}
        out["thigh_l"] = low * sway * side
        out["thigh_r"] = low * sway * (1 - side)
        return out

    return f


def feet(p) -> Weights:
    toe = step01(0.035, 0.1, p[:, 2])
    out = {}
    for s, mine in (("l", p[:, 0] >= 0), ("r", p[:, 0] < 0)):
        out[f"foot_{s}"] = (1 - toe) * mine
        out[f"ball_{s}"] = toe * mine
    return out


def calves(p) -> Weights:
    return {"calf_l": (p[:, 0] >= 0) * 1.0, "calf_r": (p[:, 0] < 0) * 1.0}


def hands(p) -> Weights:
    return {"hand_l": (p[:, 0] >= 0) * 1.0, "hand_r": (p[:, 0] < 0) * 1.0}


def blend(a: Weights, b: Weights, t) -> Weights:
    out = {k: v * (1 - t) for k, v in a.items()}
    for k, v in b.items():
        out[k] = out.get(k, 0) + v * t
    return out


# ---------- the bodies the clothes are cut to ----------
HEAD = vec(0, SKULL + 0.205, 0.014)
skull = union(0.1, ellipsoid(HEAD, (0.222, 0.212, 0.208)), ellipsoid(HEAD + vec(0, -0.075, 0.018), (0.2, 0.138, 0.182)))
trunk = union(0.08, ellipsoid((0, SPINE[0] + 0.035, -0.004), (0.142, 0.115, 0.118)), ellipsoid((0, SPINE[3] - 0.015, -0.002), (0.148, 0.135, 0.112)), capsule((-0.1, SHOULDER[1] - 0.012, -0.03), (0.1, SHOULDER[1] - 0.012, -0.03), 0.062))
arm = capsule(SHOULDER + vec(-0.02, 0, 0), WRIST, 0.056, 0.046)
leg = capsule(HIP + vec(0.006, 0.0, 0), ANKLE + vec(0.006, 0, 0.004), 0.074, 0.052)
foot = union(0.03, ellipsoid(ANKLE + vec(0.008, -0.016, 0.052), (0.07, 0.058, 0.112)), capsule(ANKLE + vec(0.006, 0.03, 0), ANKLE + vec(0.006, -0.02, 0.01), 0.052))
everything = union(0.02, skull, trunk, mirror(arm), mirror(leg), mirror(foot))

pieces: dict[str, list[dict]] = {}
# how much of the triangles asked for below a phone gets (the shapes stay round: their normals are the field's own)
DETAIL = 0.66


def add(name: str, cell: str, f, low, high, tris: int, weights, step=0.0085, both=False, printed=False, context=None, strength=1.0, even=False):
    """One piece of a module: `both`: sculpted on the left, the same on the right."""
    p, faces, n = mesh(f, low, high, step, round(tris * (DETAIL if tris > 100 else 0.85)), even)
    ao = shade(context or everything, p, n, strength=strength)
    if both:
        flip = vec(-1, 1, 1)
        faces = np.concatenate([faces, faces[:, ::-1] + len(p)])
        p, n, ao = np.concatenate([p, p * flip]), np.concatenate([n, n * flip]), np.concatenate([ao, ao])
    raw(name, cell, p, faces, n, weights, ao, printed)


def raw(name: str, cell: str, p, faces, n, weights, ao=None, printed=False):
    # (only the points a triangle uses)
    used, index = np.unique(np.asarray(faces, int), return_inverse=True)
    p, n, faces = p[used], n[used], index.reshape(-1, 3)
    ao = None if ao is None else ao[used]
    pieces.setdefault(name, []).append({"cell": cell, "p": p, "faces": faces, "n": n, "w": weights(p), "ao": np.ones(len(p)) if ao is None else ao, "printed": printed})


def small(name: str, cell: str, c, r, weights, rings=6, around=10, both=False):
    p, faces, n = ball(c, r, rings, around)
    if both:
        flip = vec(-1, 1, 1)
        faces = np.concatenate([faces, faces[:, ::-1] + len(p)])
        p, n = np.concatenate([p, p * flip]), np.concatenate([n, n * flip])
    raw(name, cell, p, faces, n, weights)


def face_z(x: float, y: float) -> float:
    """How far forward the face is at (x, y)."""
    z = np.linspace(0.32, 0.0, 400)
    d = skull(np.stack([np.full_like(z, x), np.full_like(z, y), z], -1))
    inside = np.nonzero(d < 0)[0]
    return float(z[inside[0]]) if len(inside) else 0.2


def on_face(points):
    """Points given as (x, y, lift): laid on the face's skin."""
    return np.array([(x, y, face_z(x, y) + lift) for x, y, lift in points])


head_only = lambda p: skull(p)  # noqa: E731
H = HEAD

# ---------- the head ----------
ears = mirror(union(0.012, ellipsoid(H + vec(0.224, -0.03, -0.022), (0.026, 0.044, 0.034))))
nose = ellipsoid((0, H[1] - 0.047, face_z(0, H[1] - 0.047) - 0.002), (0.024, 0.018, 0.018))
neck = capsule((0, NECK - 0.05, -0.012), (0, SKULL + 0.05, 0), 0.066, 0.07)
add("head", "skin", union(0.022, skull, ears, nose), (-0.28, SKULL - 0.04, -0.24), (0.28, SKULL + 0.45, 0.27), 900, on("Head"), 0.0085, context=union(0.02, skull, trunk))
add("head", "skin", neck, (-0.1, NECK - 0.13, -0.1), (0.1, SKULL + 0.14, 0.1), 70, lambda p: {"neck_01": np.full(len(p), 0.7), "spine_03": np.full(len(p), 0.3)}, 0.012)

EYE = (0.079, H[1] - 0.012)
eye_z = face_z(*EYE)
MOUTH = (0.036, H[1] - 0.093)
for name, spot in (
    ("eye_l", (EYE[0], EYE[1], eye_z)), ("eye_r", (-EYE[0], EYE[1], eye_z)),
    ("brow_l", (0.078, H[1] + 0.068, face_z(0.078, H[1] + 0.068))), ("brow_r", (-0.078, H[1] + 0.068, face_z(0.078, H[1] + 0.068))),
    ("mouth", (0, MOUTH[1], face_z(0, MOUTH[1]))), ("mouth_l", (MOUTH[0], MOUTH[1], face_z(*MOUTH))), ("mouth_r", (-MOUTH[0], MOUTH[1], face_z(*MOUTH))),
    ("gape", (0, MOUTH[1] - 0.006, face_z(0, MOUTH[1] - 0.006))),
):
    m = np.eye(4)
    m[:3, 3] = spot
    rest[name] = m
    BONES.append(name)
sided = lambda name: (lambda p: {f"{name}_l": (p[:, 0] >= 0) * 1.0, f"{name}_r": (p[:, 0] < 0) * 1.0})  # noqa: E731


def lips(p) -> Weights:
    corner = step01(0.25, 1.0, np.abs(p[:, 0]) / MOUTH[0])
    return {"mouth": 1 - corner, "mouth_l": corner * (p[:, 0] >= 0), "mouth_r": corner * (p[:, 0] < 0)}


small("eyes", "eyes", (EYE[0], EYE[1], eye_z - 0.003), (0.0255, 0.0385, 0.014), sided("eye"), 7, 12, both=True)
for side in (1, -1):
    small("glint", "glint", (side * EYE[0] + 0.0085, EYE[1] + 0.0145, eye_z + 0.0092), (0.0092, 0.011, 0.0045), sided("eye"), 4, 8)


def ribbon(name, cell, line, half, thick, weights):
    """A thin raised band along a line on the face (a brow, a mouth, a moustache's edge)."""
    line = np.array(line, float)
    n = len(line)
    points, faces, normals = [], [], []
    along = np.gradient(line, axis=0)
    along /= norm(along)[:, None]
    out = slope(skull, line)
    up = np.cross(out, along)
    up /= norm(up)[:, None]
    half = np.broadcast_to(half, (n,))
    for i in range(n):
        for u, o in ((-1, -0.5), (-0.62, 1), (0.62, 1), (1, -0.5)):
            points.append(line[i] + up[i] * u * half[i] + out[i] * o * thick)
            normals.append(up[i] * u * 0.5 + out[i])
    for i in range(n - 1):
        for j in range(3):
            a, b, c, d = i * 4 + j, i * 4 + j + 1, (i + 1) * 4 + j, (i + 1) * 4 + j + 1
            faces += [(a, c, b), (b, c, d)]
    points, faces, normals = np.array(points), np.array(faces), np.array(normals)
    a, b, c = (points[faces[:, k]] for k in range(3))
    if ((np.cross(b - a, c - a) * normals[faces].mean(1)).sum(-1) < 0).mean() > 0.5:
        faces = faces[:, ::-1]
    raw(name, cell, points, faces, normals / norm(normals)[:, None], weights)


for side in (1, -1):
    xs = np.linspace(0.043, 0.112, 6)
    ribbon("brows", "brows", on_face([(side * x, H[1] + 0.062 + 0.011 * np.sin((x - 0.043) / 0.069 * np.pi) - 0.004 * (x - 0.043) / 0.069, 0.002) for x in xs]), 0.0066 * np.array([0.7, 1, 1, 1, 0.9, 0.55]), 0.004, sided("brow"))
xs = np.linspace(-0.036, 0.036, 9)
ribbon("mouth", "mouth", on_face([(x, MOUTH[1] + 0.011 * (x / 0.036) ** 2, 0.0015) for x in xs]), 0.0062 * np.array([0.55, 0.85, 1, 1, 1, 1, 1, 0.85, 0.55]), 0.0035, lips)
# (a mouth wide open: a dark oval that grows from nothing, the line shrinking into it)
n = slope(skull, np.array([[0, MOUTH[1] - 0.006, face_z(0, MOUTH[1] - 0.006)]]))[0]
p, faces, normals = ball((0, 0, 0), (0.027, 0.034, 0.005), 6, 14)
turn = np.stack([vec(1, 0, 0), np.cross(n, vec(1, 0, 0)), n], 1)
raw("gape", "mouth", p @ turn.T + vec(0, MOUTH[1] - 0.006, face_z(0, MOUTH[1] - 0.006) + 0.001), faces, normals @ turn.T, on("gape"))
for side in (1, -1):
    x, y = side * 0.127, H[1] - 0.066
    n = slope(skull, np.array([[x, y, face_z(x, y)]]))[0]
    p, faces, normals = ball((0, 0, 0), (0.03, 0.019, 0.003), 4, 12)
    turn = np.stack([np.cross((0, 1, 0), n) / norm(np.cross((0, 1, 0), n)), np.cross(n, np.cross((0, 1, 0), n)) / norm(np.cross((0, 1, 0), n)), n], 1)
    raw("blush", "blush", p @ turn.T + vec(x, y, face_z(x, y) + 0.0005), faces, normals @ turn.T, on("Head"))
# (a flick at the outer corner of each eye)
for side in (1, -1):
    ribbon("lashes", "eyes", on_face([(side * (EYE[0] + 0.014), EYE[1] + 0.024, 0.004), (side * (EYE[0] + 0.024), EYE[1] + 0.031, 0.004), (side * (EYE[0] + 0.034), EYE[1] + 0.041, 0.003)]), [0.006, 0.0045, 0.0015], 0.004, sided("eye"))

# ---------- hands, legs and feet ----------
palm = WRIST + vec(0.052, 0.0, 0.004)
# (with a wrist that goes up into the sleeve: a fist going out grows, and keeps hold of its arm)
mitten = union(0.022, ellipsoid(palm, (0.062, 0.046, 0.052)), capsule(palm + vec(-0.012, -0.004, 0.034), palm + vec(0.018, -0.006, 0.066), 0.019, 0.017), capsule(WRIST - vec(0.062, 0, 0), palm, 0.03, 0.036))
add("hands", "skin", mitten, palm - vec(0.16, 0.1, 0.1), palm + 0.1, 250, hands, 0.0075, both=True, context=mitten, even=True)
add("forearms", "skin", capsule(ELBOW + vec(-0.1, 0, 0), WRIST + vec(0.02, 0, 0), 0.05, 0.043), ELBOW - vec(0.17, 0.08, 0.08), WRIST + 0.09, 120, torso, 0.011, both=True, context=arm, even=True)
add("legs", "shin", capsule(HIP + vec(0.006, -0.06, 0), ANKLE + vec(0.006, 0.0, 0.004), 0.062, 0.05), (0.0, 0.0, -0.09), (0.19, 0.62, 0.09), 200, legs, 0.011, both=True, even=True)

upper = union(0.035, ellipsoid(ANKLE + vec(0.008, -0.012, 0.055), (0.071, 0.056, 0.112)), capsule(ANKLE + vec(0.006, 0.035, -0.004), ANKLE + vec(0.006, -0.01, 0.005), 0.054, 0.058))
flat = plane((0, 0.024, 0), (0, -1, 0))
add("sneakers", "shoes", keep(upper, flat, 0.01), (0.0, 0.0, -0.12), (0.2, 0.2, 0.2), 230, feet, 0.0085, both=True)
sole = keep(keep(ellipsoid(ANKLE + vec(0.008, -0.035, 0.045), (0.08, 0.2, 0.124)), plane((0, 0.03, 0), (0, 1, 0)), 0.012), plane((0, 0.0, 0), (0, -1, 0)), 0.008)
add("sneakers", "sole", sole, (-0.01, -0.02, -0.13), (0.2, 0.06, 0.2), 130, feet, 0.008, both=True)
boot = union(0.03, ellipsoid(ANKLE + vec(0.008, -0.01, 0.052), (0.074, 0.062, 0.114)), capsule(ANKLE + vec(0.006, 0.13, 0.0), ANKLE + vec(0.006, -0.01, 0.0), 0.068, 0.062))
add("boots", "shoes", keep(keep(boot, plane((0, 0.02, 0), (0, -1, 0)), 0.01), plane((0, ANKLE[1] + 0.13, 0), (0, 1, 0)), 0.012), (0.0, 0.0, -0.13), (0.2, 0.3, 0.2), 340, lambda p: blend(feet(p), calves(p), step01(ANKLE[1] + 0.02, ANKLE[1] + 0.09, p[:, 1])), 0.0085, both=True)
add("boots", "sole", sole, (-0.01, -0.02, -0.13), (0.2, 0.06, 0.2), 120, feet, 0.008, both=True)

# ---------- tops ----------
SY = SHOULDER[1]
LOW = HIP[1]  # the hips' height


def lathe(ys, rs, deep=0.84, z=-0.004, folds=0, fold=0.0, from_y=0.0):
    """Cloth hung round the body: how wide it is at each height, flatter front to back, with folds low down."""
    ys, rs = np.array(ys, float), np.array(rs, float)
    order = np.argsort(ys)

    def f(p):
        q = p - vec(0, 0, z)
        around = np.arctan2(q[:, 2] / deep, q[:, 0])
        wide = np.interp(p[:, 1], ys[order], rs[order])
        if folds:
            wide = wide + fold * np.cos(around * folds) * np.clip((from_y - p[:, 1]) / 0.15, 0, 1)
        return (np.sqrt(q[:, 0] ** 2 + (q[:, 2] / deep) ** 2) - wide) * 0.8

    return f


def between(f, low, high, k=0.02):
    return keep(keep(f, plane((0, low, 0), (0, -1, 0)), k), plane((0, high, 0), (0, 1, 0)), k)


def trunk_of(fat: float):
    return union(
        0.06,
        ellipsoid((0, LOW + 0.02, -0.004), (0.152 + fat, 0.125 + fat, 0.126 + fat)),
        ellipsoid((0, SPINE[3] - 0.03, -0.004), (0.148 + fat, 0.15 + fat, 0.118 + fat)),
        capsule((-0.115, SY - 0.018, -0.028), (0.115, SY - 0.018, -0.028), 0.064 + fat * 0.7),
    )


def sleeve(r0, r1, to=0.0):
    return keep(capsule(SHOULDER + vec(-0.035, -0.004, 0.006), WRIST + vec(0.02, 0, 0), r0, r1), plane(WRIST - vec(to, 0, 0), (1, 0, 0)), 0.016)


def cuff(r, at_x=0.0, width=0.03):
    c = WRIST - vec(at_x, 0, 0)
    return keep(keep(capsule(c - vec(0.1, 0, 0), c + vec(0.1, 0, 0), r), plane(c + vec(width / 2, 0, 0), (1, 0, 0)), 0.012), plane(c - vec(width / 2, 0, 0), (-1, 0, 0)), 0.012)


def band(y, wide, deep, tall, z=-0.004):
    """A ribbed hem round the body."""
    return between(lambda p: (np.sqrt((p[:, 0] / wide) ** 2 + ((p[:, 2] - z) / deep) ** 2) - 1) * min(wide, deep), y - tall / 2, y + tall / 2, 0.016)


BODY = ((-0.3, LOW - 0.35, -0.28), (0.3, NECK + 0.13, 0.28))
SLEEVE = ((0.08, SY - 0.12, -0.17), (WRIST[0] + 0.05, SY + 0.12, 0.12))
waist = LOW - 0.045

# a hoodie: a round body, a ribbed hem and cuffs, the hood lying on the back
body = keep(trunk_of(0.024), plane((0, waist, 0), (0, -1, 0)), 0.03)
add("hoodie", "top", body, *BODY, 520, torso, 0.0095, printed=True)
add("hoodie", "sleeve", sleeve(0.074, 0.062, 0.03), *SLEEVE, 250, torso, 0.0095, both=True, context=union(0.02, trunk, arm), even=True)
add("hoodie", "trim", band(waist + 0.012, 0.166, 0.142, 0.042), *BODY, 190, torso, 0.0095)
add("hoodie", "trim", cuff(0.055, 0.018, 0.036), *SLEEVE, 80, torso, 0.0085, both=True, context=arm)
lying = union(0.035, turned(torus((0, NECK + 0.004, -0.03), 0.094, 0.036, 1, (1, 1.2, 1)), (0, NECK, -0.03), (1, 0, 0), -0.35), ellipsoid((0, NECK - 0.05, -0.122), (0.092, 0.078, 0.046)))
add("hoodie", "top", lying, (-0.2, NECK - 0.2, -0.24), (0.2, NECK + 0.13, 0.16), 300, lambda p: {"spine_03": np.ones(len(p))}, 0.0095, context=union(0.02, trunk, skull))


def quilt(f, along, start, tall, puff):
    """Down in rows: puffed between the seams."""
    return lambda p: f(p) - puff * np.sqrt(np.abs(np.sin(np.pi * (p[:, along] - start) / tall)) + 1e-4) + puff * 0.25


# a down jacket, and the vest of it
down = keep(quilt(trunk_of(0.03), 1, waist, 0.082, 0.019), plane((0, waist, 0), (0, -1, 0)), 0.03)
collar = torus((0, NECK + 0.014, -0.006), 0.083, 0.032, 1, (1, 1.4, 1))
for name in ("puffer", "vest"):
    add(name, "top", down, *BODY, 760, torso, 0.0085, printed=True)
    add(name, "top", collar, (-0.2, NECK - 0.1, -0.2), (0.2, NECK + 0.12, 0.2), 200, lambda p: {"spine_03": np.full(len(p), 0.75), "neck_01": np.full(len(p), 0.25)}, 0.0095, context=union(0.02, trunk, skull))
add("puffer", "sleeve", keep(quilt(sleeve(0.08, 0.066, 0.02), 0, SHOULDER[0], 0.082, 0.015), plane(WRIST - vec(0.02, 0, 0), (1, 0, 0)), 0.02), *SLEEVE, 420, torso, 0.0085, both=True, context=union(0.02, trunk, arm), even=True)
add("vest", "sleeve", sleeve(0.064, 0.054, 0.015), *SLEEVE, 200, torso, 0.0095, both=True, context=union(0.02, trunk, arm), even=True)
add("vest", "sleeve", band(waist - 0.004, 0.158, 0.134, 0.05), *BODY, 150, torso, 0.0095)

# a T-shirt: wide short sleeves, bare arms
shirt = keep(trunk_of(0.016), plane((0, waist - 0.012, 0), (0, -1, 0)), 0.018)
add("tee", "top", shirt, *BODY, 460, torso, 0.0095, printed=True)
wide = keep(capsule(SHOULDER + vec(-0.035, -0.004, 0.006), ELBOW + vec(0.04, 0, 0), 0.07, 0.083), plane(ELBOW - vec(0.03, 0, 0), (1, 0, 0)), 0.012)
add("tee", "sleeve", wide, *SLEEVE, 170, torso, 0.0095, both=True, context=union(0.02, trunk, arm), even=True)
add("tee", "trim", torus((0, NECK - 0.008, -0.004), 0.076, 0.0135, 1), (-0.13, NECK - 0.05, -0.13), (0.13, NECK + 0.04, 0.13), 110, on("spine_03"), 0.0075, context=trunk)

# a jumper: soft, thick, a rolled neck
knit = keep(trunk_of(0.026), plane((0, waist, 0), (0, -1, 0)), 0.03)
add("sweater", "top", knit, *BODY, 480, torso, 0.0095, printed=True)
add("sweater", "sleeve", sleeve(0.074, 0.066, 0.022), *SLEEVE, 230, torso, 0.0095, both=True, context=union(0.02, trunk, arm), even=True)
add("sweater", "trim", band(waist + 0.012, 0.168, 0.144, 0.045), *BODY, 180, torso, 0.0095)
add("sweater", "trim", cuff(0.06, 0.012, 0.036), *SLEEVE, 80, torso, 0.0085, both=True, context=arm)
add("sweater", "trim", torus((0, NECK + 0.012, -0.004), 0.07, 0.026, 1, (1, 1.15, 1)), (-0.15, NECK - 0.06, -0.15), (0.15, NECK + 0.08, 0.15), 170, lambda p: {"spine_03": np.full(len(p), 0.6), "neck_01": np.full(len(p), 0.4)}, 0.0085, context=union(0.02, trunk, skull))

# a wool coat to the knee: straight, a wide collar
line = lathe([SY + 0.02, SPINE[3], LOW + 0.05, LOW - 0.21], [0.13, 0.166, 0.176, 0.212], 0.86, folds=6, fold=0.006, from_y=LOW)
coat = between(union(0.07, line, capsule((-0.115, SY - 0.018, -0.028), (0.115, SY - 0.018, -0.028), 0.078)), LOW - 0.205, SY + 0.09, 0.026)
add("coat", "top", coat, *BODY, 640, hem(0.5), 0.0095, printed=True)
add("coat", "sleeve", sleeve(0.074, 0.066, 0.012), *SLEEVE, 220, torso, 0.0095, both=True, context=union(0.02, trunk, arm), even=True)
lapel = union(0.02, turned(torus((0, NECK + 0.0, -0.006), 0.088, 0.027, 1, (1, 1.2, 1)), (0, NECK, 0), (1, 0, 0), 0.22))
add("coat", "trim", lapel, (-0.18, NECK - 0.12, -0.18), (0.18, NECK + 0.1, 0.18), 190, on("spine_03"), 0.0095, context=union(0.02, trunk, skull))

# a raincoat: a bell with its hood up (the hood is a hat)
bell = lathe([SY + 0.02, SPINE[3], LOW + 0.02, LOW - 0.2], [0.135, 0.176, 0.205, 0.262], 0.9, folds=7, fold=0.009, from_y=LOW + 0.04)
rain = between(union(0.07, bell, capsule((-0.115, SY - 0.018, -0.028), (0.115, SY - 0.018, -0.028), 0.082)), LOW - 0.17, SY + 0.09, 0.02)
add("raincoat", "top", rain, *BODY, 640, hem(0.45), 0.0095, printed=True)
add("raincoat", "sleeve", sleeve(0.078, 0.08, 0.02), *SLEEVE, 200, torso, 0.0095, both=True, context=union(0.02, trunk, arm), even=True)

# a suit jacket: a shirt's cuffs showing
cloth = lathe([SY + 0.02, SPINE[3], LOW + 0.06, LOW - 0.08], [0.13, 0.17, 0.164, 0.182], 0.82)
suit = between(union(0.05, cloth, capsule((-0.13, SY - 0.012, -0.028), (0.13, SY - 0.012, -0.028), 0.068)), LOW - 0.075, SY + 0.08, 0.02)
add("suit", "top", suit, *BODY, 520, hem(0.3), 0.0095, printed=True)
add("suit", "sleeve", sleeve(0.068, 0.06, 0.03), *SLEEVE, 200, torso, 0.0095, both=True, context=union(0.02, trunk, arm), even=True)
add("suit", "trim", cuff(0.052, 0.012, 0.034), *SLEEVE, 70, torso, 0.0085, both=True, context=arm)
add("suit", "trim", torus((0, NECK + 0.0, -0.002), 0.07, 0.02, 1, (1, 1.3, 1)), (-0.13, NECK - 0.06, -0.13), (0.13, NECK + 0.06, 0.13), 130, on("spine_03"), 0.0085, context=union(0.02, trunk, skull))

# ---------- bottoms ----------
LEGS = ((-0.26, 0.0, -0.2), (0.26, LOW + 0.14, 0.2))
# (behind the thighs' fronts, or it shows between the legs)
hips = ellipsoid((0, SPINE[0] + 0.022, -0.016), (0.146, 0.082, 0.1))


def trousers(name, r0, r1, to, tris):
    """Hips, and each leg on its own (they touch in the rest pose: melted together, they'd web as they part)."""
    one = union(0.05, capsule(HIP + vec(0.01, -0.03, 0), ANKLE + vec(0.01, 0.0, 0.004), r0, r1), ellipsoid(HIP + vec(-0.02, -0.005, -0.005), (0.092, 0.09, 0.112)))
    one = keep(keep(one, plane((0, to, 0), (0, -1, 0)), 0.014), plane((0.004, 0, 0), (-1, 0, 0)), 0.012)
    add(name, "bottom", one, (-0.01, 0.0, -0.2), (0.26, LOW + 0.14, 0.2), tris // 2, legs, 0.0095, both=True, context=union(0.02, trunk, leg), even=True)
    add(name, "bottom", hips, *LEGS, 150, legs, 0.0115, even=True)


trousers("trousers", 0.08, 0.071, 0.075, 470)
trousers("wide", 0.084, 0.101, 0.052, 470)
trousers("shorts", 0.09, 0.112, KNEE[1] - 0.012, 320)
trousers("leggings", 0.07, 0.054, 0.05, 420)
swing = lambda p: {k: v for k, v in blend(spine(p), {"thigh_l": step01(-0.07, 0.07, p[:, 0]), "thigh_r": 1 - step01(-0.07, 0.07, p[:, 0])}, 0.5 * step01(LOW + 0.03, LOW - 0.14, p[:, 1])).items()}  # noqa: E731
pleats = between(lathe([LOW + 0.1, LOW + 0.03, LOW - 0.19], [0.13, 0.152, 0.235], 0.92, folds=13, fold=0.0085, from_y=LOW + 0.04), LOW - 0.18, LOW + 0.1, 0.012)
add("skirt", "bottom", pleats, *LEGS, 620, swing, 0.0085)
long = between(lathe([LOW + 0.1, LOW + 0.03, LOW - 0.2, 0.12], [0.13, 0.152, 0.186, 0.205], 0.92, folds=8, fold=0.008, from_y=LOW), 0.135, LOW + 0.1, 0.014)
add("maxi", "bottom", long, *LEGS, 560, lambda p: blend(swing(p), legs(p), 0.35 * step01(LOW - 0.12, 0.18, p[:, 1])), 0.0095)

# ---------- hair ----------
HAIR = (H - vec(0.36, 0.5, 0.42), H + vec(0.36, 0.42, 0.36))
over = lambda grow, up=0.012, back=-0.014: union(0.1, ellipsoid(H + vec(0, up, back), (0.222 + grow, 0.212 + grow, 0.208 + grow)), ellipsoid(H + vec(0, -0.075 + up, 0.018 + back), (0.2 + grow, 0.138 + grow, 0.182 + grow)))  # noqa: E731
window = lambda top=0.055, wide=0.205, low=-0.26: union(0.06, ellipsoid(H + vec(0, low / 2 + top / 2, 0.235), (wide, (top - low) / 2, 0.2)))  # noqa: E731
tied = union(0.02, skull)


def hair(name, f, tris, step=0.0095, cell="hair", weights=None, box_=None, hatted=False):
    add(name, cell, f, *(box_ or HAIR), tris, weights or on("Head"), step, context=union(0.01, skull, trunk), strength=0.8)
    # (the same hair for under a hat: only what shows below its edge)
    if hatted:
        under = keep(keep(f, plane(H + vec(0, 0.088, 0), (0, 1, -0.06)), 0.02), lambda p: skull(p) - 0.032 - 2.6 * np.clip(H[1] + 0.045 - p[:, 1], 0, 1), 0.02)
        add(f"{name}_hat", cell, under, *(box_ or HAIR), int(tris * 0.62), weights or on("Head"), step, context=union(0.01, skull, trunk), strength=0.8)


def locks(*rows):
    """A few soft locks laid over the forehead: where, how big, and how each leans."""
    parts = [turned(ellipsoid(H + vec(x, y, z), (rx, ry, 0.034)), H + vec(x, y, z), (0, 0, 1), lean) for x, y, z, rx, ry, lean in rows]
    return union(0.018, *parts)


nape = plane(H + vec(0, -0.105, 0), (0, -1, 0.32))
short = keep(cut(over(0.02), window(0.075, 0.2), 0.03), nape, 0.03)
fringe = locks((0.085, 0.112, 0.168, 0.075, 0.04, 0.5), (0.0, 0.122, 0.186, 0.085, 0.04, 0.32), (-0.09, 0.108, 0.166, 0.07, 0.042, 0.1))
hair("crop", union(0.03, short, fringe), 760, hatted=True)
swept = union(0.03, short, turned(ellipsoid(H + vec(0.03, 0.185, 0.09), (0.15, 0.055, 0.11)), H + vec(0.03, 0.185, 0.09), (0, 0, 1), -0.16), locks((-0.1, 0.12, 0.165, 0.075, 0.042, -0.35), (0.03, 0.142, 0.184, 0.105, 0.036, -0.12)))
hair("parted", swept, 760, hatted=True)
quiff = union(0.03, short, ellipsoid(H + vec(0, 0.2, 0.09), (0.13, 0.07, 0.1)), ellipsoid(H + vec(0.05, 0.235, 0.12), (0.075, 0.05, 0.06)), ellipsoid(H + vec(-0.05, 0.215, 0.13), (0.07, 0.045, 0.055)))
hair("quiff", quiff, 760)
bob = keep(cut(union(0.05, over(0.028), ellipsoid(H + vec(0, -0.1, -0.03), (0.258, 0.135, 0.215))), window(0.062, 0.182, -0.36), 0.03), plane(H + vec(0, -0.19, 0), (0, -1, 0.1)), 0.05)
bangs = locks((0.1, 0.094, 0.166, 0.062, 0.046, 0.16), (0.034, 0.1, 0.19, 0.062, 0.048, 0.05), (-0.034, 0.1, 0.19, 0.062, 0.048, -0.05), (-0.1, 0.094, 0.166, 0.062, 0.046, -0.16))
hair("bob", union(0.028, bob, bangs), 860, hatted=True)
pulled = keep(cut(over(0.018), window(0.09, 0.205), 0.035), plane(H + vec(0, -0.14, 0), (0, -1, 0.5)), 0.035)
side_swept = locks((0.1, 0.13, 0.15, 0.085, 0.036, -0.55), (-0.06, 0.146, 0.166, 0.1, 0.036, 0.3))
bun = union(0.02, pulled, side_swept, ellipsoid(H + vec(0, 0.262, -0.05), (0.09, 0.08, 0.086)))
hair("bun", bun, 820)
low_bun = union(0.02, pulled, side_swept, ellipsoid(H + vec(0, 0.0, -0.262), (0.088, 0.08, 0.07)))
hair("lowbun", low_bun, 820, hatted=True)
tail = union(0.03, pulled, side_swept, chain([H + vec(0, 0.13, -0.225), H + vec(0, 0.07, -0.3), H + vec(0, -0.08, -0.31), H + vec(0, -0.2, -0.26)], [0.05, 0.068, 0.058, 0.02]))
hair("tail", tail, 900, hatted=True)
pigtails = union(0.03, pulled, bangs, mirror(chain([H + vec(0.215, 0.05, -0.05), H + vec(0.285, 0.02, -0.05), H + vec(0.3, -0.1, -0.04), H + vec(0.28, -0.19, -0.03)], [0.04, 0.062, 0.056, 0.022])))
hair("pigtails", pigtails, 1000, hatted=True)
flow = keep(cut(union(0.05, over(0.026), chain([H + vec(0, 0.02, -0.1), H + vec(0, -0.17, -0.135), H + vec(0, -0.33, -0.15)], [0.225, 0.185, 0.13])), window(0.066, 0.185, -0.5), 0.03), plane(H + vec(0, -0.36, 0), (0, -1, 0)), 0.05)
part = locks((0.11, 0.115, 0.158, 0.1, 0.036, -0.75), (-0.11, 0.115, 0.158, 0.1, 0.036, 0.75))
hair("long", union(0.03, flow, part), 940, weights=lambda p: blend(on("Head")(p), on("spine_03")(p), 0.55 * step01(H[1] - 0.16, H[1] - 0.36, p[:, 1])), hatted=True)
rng = np.random.default_rng(7)
curls = []
for i in range(46):
    y = 1 - 1.55 * (i + 0.5) / 46
    a = i * 2.39996
    s = np.sqrt(max(0, 1 - y * y))
    d = vec(s * np.cos(a), y, s * np.sin(a))
    if d[2] > 0.42 and d[1] < 0.5:
        continue
    curls.append(sphere(H + vec(0, 0.014, -0.012) + d * vec(0.226, 0.224, 0.222), 0.056 + rng.uniform(-0.006, 0.008)))
hair("curly", union(0.016, cut(over(0.012), window(0.07, 0.2), 0.03), *curls), 1500, 0.0095, hatted=True)
puffs = [np.radians(a) for a in (74, 100, 126, 152, 180, 208, 234, 260, 286)]
sides = union(0.03, *[ellipsoid(H + vec(0.212 * np.sin(a), (0.012 if 60 < np.degrees(a) < 300 else 0.0) - 0.012 * (i % 2), 0.206 * np.cos(a) - 0.012), (0.046 + 0.012 * abs(np.cos(a)), 0.064 if 60 < np.degrees(a) < 300 else 0.046, 0.05)) for i, a in enumerate(puffs)], *[ellipsoid(H + vec(0.18 * np.sin(a), -0.075, 0.178 * np.cos(a) - 0.012), (0.05, 0.05, 0.05)) for a in puffs[2:7]])
hair("sides", sides, 760)
hair("moustache", mirror(union(0.012, turned(ellipsoid(vec(0.032, H[1] - 0.076, face_z(0.032, H[1] - 0.076) + 0.006), (0.04, 0.0155, 0.017)), (0.032, H[1] - 0.076, 0.2), (0, 0, 1), -0.3))), 150, 0.006, box_=(H + vec(-0.12, -0.13, 0.1), H + vec(0.12, -0.02, 0.28)))
chin = cut(keep(keep(lambda p: skull(p) - 0.018, plane(H + vec(0, -0.055, 0), (0, 1, 0)), 0.02), plane(H + vec(0, 0, -0.01), (0, 0.25, -1)), 0.03), ellipsoid(vec(0, H[1] - 0.09, 0.24), (0.062, 0.034, 0.09)), 0.02)
hair("beard", chin, 620)

# ---------- hats ----------
def hat(name, cell, f, tris, step=0.0095, strength=0.8, box_=None):
    add(name, cell, f, *(box_ or HAIR), tris, on("Head"), step, context=union(0.01, skull, trunk), strength=strength)


tilt = lambda f: turned(f, H, (1, 0, 0), -0.12)  # noqa: E731
brow = H[1] + 0.085
hat("beanie", "hat", tilt(keep(over(0.03, 0.022, -0.012), plane(H + vec(0, 0.075, 0), (0, -1, 0)), 0.02)), 420)
ribs = lambda f: (lambda p: f(p) - 0.0035 * np.cos(np.arctan2(p[:, 2] - H[2], p[:, 0]) * 26))  # noqa: E731
hat("beanie", "hat", tilt(ribs(keep(keep(over(0.046, 0.018, -0.012), plane(H + vec(0, 0.062, 0), (0, -1, 0)), 0.02), plane(H + vec(0, 0.128, 0), (0, 1, 0)), 0.02))), 480, 0.0085)
hat("pompom", "gear", tilt(lambda p: sphere(H + vec(0, 0.285, -0.014), 0.05)(p) - 0.006 * np.sin(p[:, 0] * 150) * np.sin(p[:, 1] * 150) * np.sin(p[:, 2] * 150)), 260, 0.0075)
dome = tilt(keep(over(0.026, 0.016, -0.012), plane(H + vec(0, 0.082, 0), (0, -1, 0)), 0.016))
peak = turned(keep(ellipsoid(H + vec(0, 0.088, 0.22), (0.17, 0.02, 0.16)), plane(H + vec(0, 0, 0.13), (0, 0, -1)), 0.02), H + vec(0, 0.088, 0.13), (1, 0, 0), 0.06)
hat("cap", "hat", dome, 420)
hat("cap", "gear", peak, 220, 0.0085)
hat("cap", "gear", sphere(H + vec(0, 0.248, -0.044), 0.02), 60, 0.006)
hat("capback", "hat", turned(dome, H, (0, 1, 0), np.pi), 420)
hat("capback", "gear", turned(turned(keep(ellipsoid(H + vec(0, 0.07, 0.22), (0.165, 0.02, 0.15)), plane(H + vec(0, 0, 0.13), (0, 0, -1)), 0.02), H + vec(0, 0.07, 0.13), (1, 0, 0), 0.5), H, (0, 1, 0), np.pi), 220, 0.0085)


def brim(y, r0, r1, thick, droop, deep=0.96):
    def f(p):
        q = p - H
        r = np.sqrt(q[:, 0] ** 2 + (q[:, 2] / deep) ** 2)
        height = q[:, 1] - (y - droop * np.clip((r - r0) / (r1 - r0), 0, 1.2) ** 1.4)
        return smax(np.abs(height) - thick, r - r1, 0.012) * 0.9

    return f


crown = keep(union(0.03, over(0.03, 0.03, -0.01)), plane(H + vec(0, 0.07, 0), (0, -1, 0)), 0.012)
flat_top = keep(crown, plane(H + vec(0, 0.235, 0), (0, 1, 0)), 0.035)
hat("bucket", "hat", union(0.02, flat_top, cut(brim(0.085, 0.22, 0.32, 0.012, 0.062), ellipsoid(H + vec(0, 0.02, 0), (0.215, 0.2, 0.2)), 0.012)), 760)
hat("sunhat", "hat", union(0.03, crown, cut(brim(0.1, 0.22, 0.4, 0.011, 0.035), ellipsoid(H + vec(0, 0.02, 0), (0.215, 0.2, 0.2)), 0.012)), 820, box_=(H - vec(0.46, 0.1, 0.46), H + vec(0.46, 0.4, 0.46)))
hat("sunhat", "gear", keep(keep(over(0.038, 0.03, -0.01), plane(H + vec(0, 0.095, 0), (0, -1, 0)), 0.01), plane(H + vec(0, 0.138, 0), (0, 1, 0)), 0.01), 300, 0.0085)
hat("visor", "hat", tilt(keep(keep(over(0.066, 0.02, -0.012), plane(H + vec(0, 0.085, 0), (0, -1, 0)), 0.012), plane(H + vec(0, 0.135, 0), (0, 1, 0)), 0.012)), 520, 0.0085, box_=(H - vec(0.4, 0.1, 0.4), H + vec(0.4, 0.3, 0.4)))
hat("visor", "gear", turned(keep(ellipsoid(H + vec(0, 0.098, 0.2), (0.235, 0.018, 0.22)), plane(H + vec(0, 0, 0.12), (0, 0, -1)), 0.02), H + vec(0, 0.098, 0.13), (1, 0, 0), 0.02), 280, 0.0085, box_=(H - vec(0.36, 0.3, 0.1), H + vec(0.36, 0.3, 0.5)))
hat("beret", "hat", turned(union(0.02, ellipsoid(H + vec(0.03, 0.185, -0.02), (0.245, 0.072, 0.235)), capsule(H + vec(0.03, 0.24, -0.02), H + vec(0.034, 0.285, -0.02), 0.012)), H, (0, 0, 1), -0.2), 520)
up = cut(union(0.05, over(0.045, 0.02, -0.02), ellipsoid(H + vec(0, 0.14, -0.13), (0.15, 0.13, 0.15)), ellipsoid(H + vec(0, -0.2, -0.05), (0.19, 0.1, 0.16))), union(0.05, ellipsoid(H + vec(0, -0.03, 0.26), (0.178, 0.17, 0.21))), 0.03)
hat("hoodup", "top", up, 900)
hat("headphones", "gear", turned(keep(torus(H + vec(0, 0.02, -0.01), 0.252, 0.0155, 2, (1, 1, 1.7)), plane(H + vec(0, 0.0, 0), (0, -1, 0)), 0.012), H, (1, 0, 0), -0.1), 300, 0.0075, box_=(H - vec(0.36, 0.1, 0.12), H + vec(0.36, 0.36, 0.12)))
hat("headphones", "gear", mirror(union(0.014, ellipsoid(H + vec(0.25, -0.022, -0.012), (0.036, 0.07, 0.064)))), 300, 0.0085)
hat("headphones", "gear2", mirror(ellipsoid(H + vec(0.276, -0.022, -0.012), (0.016, 0.046, 0.042))), 160, 0.007)

# ---------- on the face ----------
def round_frame(x, r, tube):
    c = vec(x, EYE[1] - 0.002, face_z(x, EYE[1]) + 0.012)
    n = slope(skull, c[None] - vec(0, 0, 0.012))[0]
    return turned(torus(c, r, tube, 2), c, (0, 1, 0), np.arctan2(n[0], n[2]) * 0.55)


FACE_BOX = (H + vec(-0.3, -0.13, -0.12), H + vec(0.3, 0.12, 0.3))
temples = lambda y: mirror(capsule(vec(0.135, y, 0.178), vec(0.226, y + 0.004, -0.02), 0.0065))  # noqa: E731
frames = union(0.006, round_frame(EYE[0], 0.049, 0.0068), round_frame(-EYE[0], 0.049, 0.0068), capsule((-0.03, EYE[1] + 0.006, face_z(0.03, EYE[1]) + 0.014), (0.03, EYE[1] + 0.006, face_z(0.03, EYE[1]) + 0.014), 0.006), temples(EYE[1] + 0.01))
hat("glasses", "gear2", frames, 620, 0.0055, 0.2, FACE_BOX)
lens = lambda x: turned(ellipsoid((x, EYE[1] - 0.004, face_z(x, EYE[1]) + 0.012), (0.06, 0.044, 0.012)), (x, EYE[1], face_z(x, EYE[1]) + 0.012), (0, 1, 0), 0.32 * np.sign(x))  # noqa: E731
hat("shades", "gear2", union(0.008, lens(EYE[0]), lens(-EYE[0]), capsule((-0.03, EYE[1] + 0.014, face_z(0.03, EYE[1]) + 0.012), (0.03, EYE[1] + 0.014, face_z(0.03, EYE[1]) + 0.012), 0.007), temples(EYE[1] + 0.012)), 420, 0.0065, 0.2, FACE_BOX)

# ---------- bags, and things to hold ----------
chest = on("spine_03")
CARRY = ((-0.32, LOW - 0.2, -0.46), (0.32, SY + 0.14, 0.3))
back_y = SPINE[3] - 0.045
pack = union(0.02, box((0, back_y, -0.215), (0.13, 0.165, 0.074), 0.055), box((0, back_y - 0.065, -0.29), (0.094, 0.072, 0.03), 0.028))
add("backpack", "bag", pack, *CARRY, 420, chest, 0.0105, context=union(0.02, trunk, pack))
strap_line = [(0.088, SY - 0.02, -0.17), (0.092, SY + 0.062, -0.075), (0.09, SY + 0.05, 0.03), (0.092, SY - 0.05, 0.122), (0.102, SPINE[2] + 0.0, 0.142), (0.15, SPINE[1] + 0.02, 0.07), (0.15, SPINE[1] + 0.0, -0.09)]
add("backpack", "strap", mirror(chain(strap_line, [0.0165] * 7)), *CARRY, 420, torso, 0.0085, context=union(0.02, trunk))
load = box((0, back_y + 0.055, -0.29), (0.172, 0.18, 0.135), 0.024)
add("delivery", "bag", load, *CARRY, 260, chest, 0.0105, context=union(0.02, trunk, load))
add("delivery", "strap", box((0, back_y + 0.13, -0.29), (0.176, 0.013, 0.139), 0.012), *CARRY, 220, chest, 0.0085, context=load)
add("delivery", "strap", mirror(chain(strap_line, [0.0165] * 7)), *CARRY, 420, torso, 0.0085, context=union(0.02, trunk))
across = [(0.1, SY + 0.056, -0.045), (0.05, SY - 0.03, 0.115), (-0.06, SPINE[2] + 0.01, 0.16), (-0.155, LOW + 0.05, 0.13), (-0.215, LOW - 0.0, 0.0), (-0.15, LOW + 0.06, -0.135), (0.0, SPINE[2] + 0.02, -0.165), (0.08, SY - 0.02, -0.14), (0.1, SY + 0.056, -0.045)]
add("satchel", "strap", chain(across, [0.0135] * 9), *CARRY, 460, torso, 0.0085, context=union(0.02, trunk))
bag = union(0.012, box((-0.232, LOW - 0.045, 0.0), (0.044, 0.085, 0.115), 0.026), box((-0.262, LOW - 0.02, 0.0), (0.024, 0.056, 0.112), 0.018))
add("satchel", "bag", bag, *CARRY, 260, on("pelvis"), 0.0095, context=bag)
tote = box((0.236, LOW - 0.02, -0.05), (0.034, 0.12, 0.12), 0.026)
add("tote", "bag", tote, *CARRY, 220, on("pelvis"), 0.0105, context=tote)
add("tote", "strap", chain([(0.226, LOW + 0.08, 0.02), (0.188, SPINE[3], 0.02), (0.128, SY + 0.056, -0.03), (0.188, SPINE[3], -0.11), (0.226, LOW + 0.08, -0.11)], [0.011] * 5), *CARRY, 260, torso, 0.0085, context=union(0.02, trunk))
add("scarf", "gear", union(0.02, torus((0, NECK + 0.026, 0.0), 0.108, 0.045, 1, (1, 0.95, 1)), chain([(0.06, NECK + 0.01, 0.13), (0.075, NECK - 0.1, 0.17), (0.07, NECK - 0.2, 0.172)], [0.032, 0.035, 0.04])), (-0.2, NECK - 0.28, -0.2), (0.2, NECK + 0.12, 0.26), 460, lambda p: {"spine_03": np.full(len(p), 0.85), "neck_01": np.full(len(p), 0.15)}, 0.0095, context=union(0.02, trunk, skull))
add("camera", "gear2", union(0.008, box((0, SPINE[2] + 0.04, 0.168), (0.058, 0.038, 0.022), 0.012), box((0.02, SPINE[2] + 0.084, 0.168), (0.02, 0.01, 0.014), 0.006)), *CARRY, 160, chest, 0.0075, context=trunk)
add("camera", "gear", capsule((0, SPINE[2] + 0.04, 0.18), (0, SPINE[2] + 0.04, 0.212), 0.026), *CARRY, 90, chest, 0.0075, context=trunk)
add("camera", "strap", mirror(chain([(0.05, SPINE[2] + 0.07, 0.165), (0.085, SY - 0.02, 0.105), (0.08, SY + 0.052, -0.02), (0.0, SY + 0.05, -0.098)], [0.0085] * 4)), *CARRY, 260, chest, 0.0075, context=trunk)
# (held: in the rest pose the hand points out along x, its palm down; hanging, the fingers point at the floor)
R = vec(-1, 1, 1)
held = palm * R
add("phone", "gear2", box(held + vec(-0.03, -0.026, 0.05), (0.062, 0.0085, 0.034), 0.0075), held - 0.14, held + 0.14, 110, on("hand_r"), 0.0065, context=mitten)
grip = palm + vec(0.012, -0.002, 0.074)
add("boba", "gear", keep(capsule(grip + vec(0.05, 0, 0), grip + vec(-0.05, 0, 0), 0.03, 0.041), plane(grip + vec(-0.055, 0, 0), (-1, 0, 0)), 0.006), palm - 0.18, palm + 0.18, 170, on("hand_l"), 0.0075, context=mitten)
add("boba", "gear2", union(0.004, keep(keep(capsule(grip + vec(0.052, 0, 0), grip + vec(0.02, 0, 0), 0.0315, 0.034), plane(grip + vec(0.022, 0, 0), (-1, 0, 0)), 0.004), sphere(grip, 0.2), 0.004)), palm - 0.18, palm + 0.18, 100, on("hand_l"), 0.0075, context=mitten)
add("boba", "strap", capsule(grip + vec(-0.05, 0.008, 0), grip + vec(-0.115, 0.022, 0), 0.0075), palm - 0.22, palm + 0.18, 50, on("hand_l"), 0.0055, context=mitten)
add("coffee", "gear", capsule(grip + vec(0.045, 0, 0), grip + vec(-0.035, 0, 0), 0.027, 0.035), palm - 0.18, palm + 0.18, 130, on("hand_l"), 0.0075, context=mitten)
add("coffee", "gear2", keep(capsule(grip + vec(-0.03, 0, 0), grip + vec(-0.06, 0, 0), 0.0385, 0.036), plane(grip + vec(-0.066, 0, 0), (-1, 0, 0)), 0.006), palm - 0.18, palm + 0.18, 90, on("hand_l"), 0.0075, context=mitten)
# the bike's rider: a helmet
hat("helmet", "hat", tilt(cut(keep(over(0.045, 0.02, -0.014), plane(H + vec(0, 0.055, 0), (0, -1, 0)), 0.02), ellipsoid(H + vec(0, 0.02, 0.26), (0.2, 0.06, 0.1)), 0.02)), 460)
hat("helmet", "gear", tilt(union(0.004, *[turned(capsule(H + vec(x, 0.2, -0.17), H + vec(x, 0.24, 0.1), 0.019), H, (0, 0, 1), 0) for x in (-0.085, 0, 0.085)])), 260, 0.0075)


# ---------- the file ----------
# the chest's and the back's print: how much of the body it covers (x across, y up)
PRINT_X, PRINT_LOW, PRINT_HIGH = 0.21, LOW - 0.25, SY + 0.1


def packed(module: list[dict]):
    """A module's pieces in one mesh. A printed piece is split where the front meets the back."""
    out = {k: [] for k in ("p", "n", "uv", "j", "w", "c")}
    faces_out, base = [], 0
    for piece in module:
        p, n, faces = piece["p"], piece["n"], np.asarray(piece["faces"], int)
        ao = piece["ao"]
        names = [b for b in piece["w"] if b in BONES]
        table = np.stack([np.broadcast_to(piece["w"][b], (len(p),)) for b in names], 1).astype(float)
        uv = np.zeros((len(p), 2))
        if piece["printed"]:
            back = n[faces].mean(1)[:, 2] < 0
            sides = []
            for i, chosen in enumerate((~back, back)):
                used, index = np.unique(faces[chosen], return_inverse=True)
                q = p[used]
                u = np.clip((q[:, 0] + PRINT_X) / (2 * PRINT_X), 0.004, 0.996)
                u = 1 - u if i else u  # (the back reads the right way round from behind)
                v = np.clip((PRINT_HIGH - q[:, 1]) / (PRINT_HIGH - PRINT_LOW), 0.002, 0.998)
                sides.append((used, index.reshape(-1, 3), np.stack([0.5 * (u + i), v], 1)))
            offset = len(sides[0][0])
            keep_ = np.concatenate([sides[0][0], sides[1][0]])
            faces = np.concatenate([sides[0][1], sides[1][1] + offset])
            uv = np.concatenate([sides[0][2], sides[1][2]])
            p, n, ao, table = p[keep_], n[keep_], ao[keep_], table[keep_]
        order = np.argsort(-table, 1)[:, :4]
        weight = np.take_along_axis(table, order, 1)
        weight /= weight.sum(1, keepdims=True)
        whole = np.round(weight * 255).astype(int)
        whole[:, 0] += 255 - whole.sum(1)
        joints = np.array([BONES.index(b) for b in names])[order]
        joints[whole == 0] = 0
        if joints.shape[1] < 4:
            joints = np.pad(joints, ((0, 0), (0, 4 - joints.shape[1])))
            whole = np.pad(whole, ((0, 0), (0, 4 - whole.shape[1])))
        color = np.stack([np.round(ao * 255), np.full(len(p), CELLS.index(piece["cell"])), np.full(len(p), 255 if piece["printed"] else 0), np.full(len(p), 255)], 1)
        for key, value in (("p", p), ("n", n), ("uv", uv), ("j", joints), ("w", whole), ("c", color)):
            out[key].append(value)
        faces_out.append(faces + base)
        base += len(p)
    return {k: np.concatenate(v) for k, v in out.items()}, np.concatenate(faces_out)


class File:
    """A glTF file, built up piece by piece."""

    def __init__(self):
        self.bin = bytearray()
        self.json = {"asset": {"version": "2.0", "generator": "hide-crowd tools/people/build_people.py"}, "accessors": [], "bufferViews": [], "meshes": [], "nodes": [], "skins": [], "animations": [], "scenes": [{"nodes": [0]}], "scene": 0, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"]}

    def put(self, values: np.ndarray, kind: str, size: str, normalized=False, target=None, bounds=False) -> int:
        code = {"i1": 5120, "u1": 5121, "<i2": 5122, "<u2": 5123, "<u4": 5125, "<f4": 5126}[kind]
        data = np.asarray(values).astype(kind)
        rows = data.reshape(len(data), -1)
        width = rows.shape[1] * rows.dtype.itemsize
        pad = (-width) % 4 if target == 34962 else 0
        while len(self.bin) % 4:
            self.bin.append(0)
        start = len(self.bin)
        if pad:
            rows8 = np.frombuffer(rows.tobytes(), np.uint8).reshape(len(rows), width)
            self.bin += np.pad(rows8, ((0, 0), (0, pad))).tobytes()
        else:
            self.bin += rows.tobytes()
        view = {"buffer": 0, "byteOffset": start, "byteLength": len(self.bin) - start}
        if target:
            view["target"] = target
        if pad:
            view["byteStride"] = width + pad
        self.json["bufferViews"].append(view)
        accessor = {"bufferView": len(self.json["bufferViews"]) - 1, "componentType": code, "count": len(data), "type": size}
        if normalized:
            accessor["normalized"] = True
        if bounds:
            accessor["min"], accessor["max"] = [x.item() for x in rows.min(0)], [x.item() for x in rows.max(0)]
        self.json["accessors"].append(accessor)
        return len(self.json["accessors"]) - 1

    def save(self, path: Path) -> None:
        while len(self.bin) % 4:
            self.bin.append(0)
        self.json["buffers"] = [{"byteLength": len(self.bin)}]
        text = json.dumps(self.json, separators=(",", ":")).encode()
        text += b" " * (-len(text) % 4)
        path.write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(self.bin)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(self.bin), b"BIN\0") + bytes(self.bin))


# points are whole tenths of a millimetre (people.ts multiplies them back)
UNIT = 10_000


def write() -> None:
    """The skeleton and the wardrobe: every piece one after another in one mesh, its place listed beside it."""
    file = File()
    out = file.json
    out["nodes"].append({"name": "people", "children": []})
    index: dict[str, int] = {}

    def bone(i: int) -> int:
        node = nodes[i]
        n = len(out["nodes"])
        entry = {"name": node["name"], "translation": [round(float(v), 6) for v in steps[node["name"]]], "rotation": [round(float(v), 7) for v in node.get("rotation", [0, 0, 0, 1])]}
        out["nodes"].append(entry)
        index[node["name"]] = n
        children = [bone(c) for c in node.get("children", []) if "mesh" not in nodes[c]]
        if node["name"] == "Head":
            for name in FACE_BONES:
                local = np.linalg.inv(rest["Head"]) @ rest[name]
                index[name] = len(out["nodes"])
                children.append(index[name])
                out["nodes"].append({"name": name, "translation": [round(float(v), 6) for v in local[:3, 3]], "rotation": [round(float(v), 7) for v in turn_of(local[:3, :3])]})
        if children:
            entry["children"] = children
        return n

    out["nodes"][0]["children"].append(bone(next(i for i, n in enumerate(nodes) if n.get("name") == "root")))
    inverse = np.stack([np.linalg.inv(rest[b]).T.reshape(-1) for b in BONES])
    out["skins"].append({"name": "people", "joints": [index[b] for b in BONES], "inverseBindMatrices": file.put(inverse, "<f4", "MAT4")})
    all_, faces_, where = {k: [] for k in ("p", "n", "uv", "j", "w", "c")}, [], {}
    first, corner = 0, 0
    for name, module in pieces.items():
        v, faces = packed(module)
        for key in all_:
            all_[key].append(v[key])
        faces_.append(faces + first)
        where[name] = [first, len(v["p"]), corner, faces.size]
        first += len(v["p"])
        corner += faces.size
        print(f"{name:14s} {len(v['p']):5d} points {len(faces):5d} faces")
    v = {k: np.concatenate(x) for k, x in all_.items()}
    assert first < 65_536
    attributes = {
        "POSITION": file.put(np.round(v["p"] * UNIT), "<i2", "VEC3", target=34962, bounds=True),
        "NORMAL": file.put(np.round(np.clip(v["n"], -1, 1) * 127), "i1", "VEC3", normalized=True, target=34962),
        "TEXCOORD_0": file.put(np.round(np.clip(v["uv"], 0, 1) * 65535), "<u2", "VEC2", normalized=True, target=34962),
        "COLOR_0": file.put(v["c"], "u1", "VEC4", normalized=True, target=34962),
        "JOINTS_0": file.put(v["j"], "u1", "VEC4", target=34962),
        "WEIGHTS_0": file.put(v["w"], "u1", "VEC4", normalized=True, target=34962),
    }
    # (`pieces`: each one's first point, points, first corner, corners)
    out["meshes"].append({"name": "wardrobe", "extras": {"pieces": where}, "primitives": [{"attributes": attributes, "indices": file.put(np.concatenate(faces_).reshape(-1), "<u2", "SCALAR", target=34963)}]})
    out["nodes"].append({"name": "wardrobe", "mesh": 0, "skin": 0})
    out["nodes"][0]["children"].append(len(out["nodes"]) - 1)
    del out["animations"]
    raw_ = OUT.with_suffix(".raw.glb")
    file.save(raw_)
    # (packed smaller with meshoptimizer: tools/people/pack.mjs)
    subprocess.run(["node", str(HERE / "pack.mjs"), str(raw_), str(OUT)], check=True)
    raw_.unlink()
    print(f"{OUT.name}: {OUT.stat().st_size / 1024:.0f} KB, {corner // 3} faces, {first} points in the wardrobe")


def write_clips(clips: dict[str, dict]) -> None:
    """
    Every clip in one small file: a line of JSON (each clip's length in seconds, its frames, the bones it
    turns), then its turns (bone after bone, four small integers a frame) and the hips' path (three floats a frame).
    """
    head, data = [], bytearray()
    for name, tracks in clips.items():
        end = max(t[-1] for t, _ in tracks.values())
        frames = max(2, round(end * 15) + 1)
        times = np.linspace(0, end, frames)
        bones = [b for (b, path) in tracks if path == "rotation"]
        turns = []
        for b in bones:
            t, q = tracks[(b, "rotation")]
            q = q / norm(q)[:, None]
            for i in range(1, len(q)):
                if q[i] @ q[i - 1] < 0:
                    q[i] = -q[i]
            at_ = np.stack([np.interp(times, t, q[:, k]) for k in range(4)], 1)
            turns.append(at_ / norm(at_)[:, None])
        t, path = tracks[("pelvis", "translation")]
        hips_ = np.stack([np.interp(times, t, path[:, k]) for k in range(3)], 1)
        head.append({"name": name, "duration": round(float(end), 4), "frames": frames, "bones": bones, "at": len(data)})
        data += np.round(np.stack(turns, 0) * 32767).astype("<i2").tobytes() + hips_.astype("<f4").tobytes()
    text = json.dumps(head, separators=(",", ":")).encode()
    text += b" " * (-(len(text) + 4) % 4)
    CLIPS.write_bytes(struct.pack("<I", len(text)) + text + bytes(data))
    print(f"{CLIPS.name}: {CLIPS.stat().st_size / 1024:.0f} KB, {len(clips)} clips")


def turn_of(m):
    """A turn's quaternion (x, y, z, w)."""
    w = np.sqrt(max(0, 1 + m[0, 0] + m[1, 1] + m[2, 2])) / 2
    return np.array([(m[2, 1] - m[1, 2]) / (4 * w), (m[0, 2] - m[2, 0]) / (4 * w), (m[1, 0] - m[0, 1]) / (4 * w), w])


def clips_of(src: Source) -> dict[str, dict]:
    """Every bone's turns and the hips' path, from a file's clips."""
    out = {}
    for animation in src.json["animations"]:
        tracks = {}
        for channel in animation["channels"]:
            target, path = src.json["nodes"][channel["target"]["node"]]["name"], channel["target"]["path"]
            if path != "rotation" and not (path == "translation" and target == "pelvis"):
                continue
            sampler = animation["samplers"][channel["sampler"]]
            t = src.read(sampler["input"]).astype(float).reshape(-1)
            values = src.read(sampler["output"]).astype(float)
            accessor = src.json["accessors"][sampler["output"]]
            if accessor.get("normalized"):
                values = values / {5120: 127, 5122: 32767}[accessor["componentType"]]
            tracks[(target, path)] = (t, values)
        out[animation["name"]] = tracks
    return out


def toy_clips(clips: dict[str, dict]) -> dict[str, dict]:
    for tracks in clips.values():
        for (target, path), (t, values) in list(tracks.items()):
            if path == "translation":
                tracks[(target, path)] = (t, np.stack([values[:, 0] * 0.6, values[:, 1] * 0.6, values[:, 2] * HIPS[0] + HIPS[1]], 1))
    return clips


if __name__ == "__main__":
    write()
    write_clips(toy_clips({**clips_of(source), **clips_of(Source(HERE / "source" / "crowd-moves.glb"))}))
