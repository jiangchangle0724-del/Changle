"""How well 流氓十三张's camera card sees who moved (src/games/rogueEye.ts), on made-up freezes: two to five
of the freeze fixtures' figures (MakeHuman, CC0; nobody real) stand in one of 戏精大赏's rooms, one of them
moves an arm, a head or all of themselves (in a quarter of them nobody does), and a phone in a hand that
shakes, in a dim and grainy room, looks at them for two and a half seconds. The eye says where; this counts.

usage: python3 scripts/rogue_eye_sim.py [how many, 130] [seed, 1]      (needs numpy and opencv; about a second each)
Change a threshold in rogueEye.ts, run it on two seeds, then once on one you haven't looked at.
"""
import json, os, subprocess, sys, tempfile
from collections import Counter, defaultdict

import cv2
import numpy as np

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOW_MANY = int(sys.argv[1]) if len(sys.argv) > 1 else 130
rng = np.random.default_rng(int(sys.argv[2]) if len(sys.argv) > 2 else 1)
S, HALF, EYE = 480, 256, 128  # the camera's square, what the page draws it at, what the eye is given


def cut(img, bones):
    """A figure cut out of its picture: surely along its bones, surely not far from them, GrabCut in between."""
    sure = np.zeros(img.shape[:2], np.uint8)
    for width, *points in bones:
        cv2.polylines(sure, [np.int32(points).reshape(-1, 1, 2)], False, 255, width)
    near = cv2.dilate(sure, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (37, 37)))
    mask = np.full(img.shape[:2], cv2.GC_PR_BGD, np.uint8)
    mask[near == 0] = cv2.GC_BGD
    mask[sure > 0] = cv2.GC_FGD
    cv2.grabCut(img, mask, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
    on = cv2.morphologyEx(((mask == 1) | (mask == 3)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    _, label, stats, _ = cv2.connectedComponentsWithStats(on)
    on = (label == 1 + int(np.argmax(stats[1:, 4]))).astype(np.uint8) * 255
    x, y, w, h = cv2.boundingRect(on)
    return np.dstack([img, cv2.GaussianBlur(on, (3, 3), 0)])[y : y + h, x : x + w]


still = cv2.imread(f"{SITE}/scripts/fixtures/freeze/friends.jpg")
moved = cv2.imread(f"{SITE}/scripts/fixtures/freeze/friends-moved.jpg")
FIGURES = [
    cut(still, [(26, (124, 188), (122, 200)), (40, (95, 250), (95, 340)), (40, (120, 250), (122, 340)), (12, (72, 238), (42, 280), (72, 314)), (12, (152, 236), (186, 288), (176, 252)), (22, (88, 360), (76, 540)), (22, (122, 360), (137, 540))]),
    cut(still, [(24, (280, 236), (281, 252)), (44, (278, 300), (280, 365)), (13, (246, 284), (214, 250), (226, 203)), (13, (312, 284), (346, 250), (334, 203)), (22, (264, 385), (262, 540)), (22, (295, 385), (298, 540))]),
    cut(still, [(24, (407, 240), (406, 258)), (48, (408, 300), (410, 375)), (13, (372, 304), (358, 345), (376, 382)), (13, (446, 304), (462, 345), (447, 382)), (22, (392, 395), (385, 552)), (22, (426, 395), (431, 555))]),
    cut(moved, [(24, (302, 230), (303, 250)), (44, (308, 300), (308, 365)), (13, (270, 284), (226, 266), (222, 206)), (12, (336, 292), (347, 345), (340, 376)), (22, (292, 385), (290, 540)), (22, (326, 385), (326, 540))]),
]
ROOMS = [cv2.imread(f"{SITE}/public/drama/{f}") for f in sorted(os.listdir(f"{SITE}/public/drama")) if f.startswith(("scene-", "group-"))]


def room():
    img = ROOMS[rng.integers(len(ROOMS))]
    h, w = img.shape[:2]
    side = int(rng.uniform(0.6, 0.98) * h)
    y, x = rng.integers(0, h - side + 1), rng.integers(0, w - side + 1)
    return cv2.resize(img[y : y + side, x : x + side], (S, S), interpolation=cv2.INTER_AREA).astype(np.float32) * rng.uniform(1.0, 1.9)


def wander(t, slow, fast, k=4):
    """A curve that wanders about 0, its top about 1."""
    f = rng.uniform(slow, fast, k)
    phase = rng.uniform(0, 2 * np.pi, k)
    return (np.sin(2 * np.pi * f[None] * t[:, None] + phase[None]) / f[None]).sum(1) / (1 / f).sum() * 1.5


def going(t, how):
    """How far a move has got, by time: once and quick, back and forth for a while, or slowly."""
    start = rng.uniform(0.15, 1.7)
    if how == "jerk":
        return np.clip((t - start) / rng.uniform(0.15, 0.5), 0, 1)
    if how == "wobble":
        return np.where((t > start) & (t < start + rng.uniform(0.5, 1.6)), np.sin(2 * np.pi * rng.uniform(0.8, 2.6) * (t - start)), 0)
    return np.clip((t - start) / rng.uniform(1.0, 2.0), 0, 1)


def freeze():
    """One of them: what the eye is given, and the truth."""
    t = np.arange(0, 2.5, 1 / rng.uniform(8, 13))
    back = room()
    n = int(rng.integers(2, 6))
    middles = (np.arange(n) + 0.5 + rng.uniform(-0.18, 0.18, n)) / n * S
    people = []
    for i in range(n):
        f = FIGURES[rng.integers(len(FIGURES))]
        f = f[:, ::-1] if rng.random() < 0.5 else f
        size = rng.uniform(0.42, 0.95) * S * (1.25 if n < 4 else 1) / f.shape[0]
        f = cv2.resize(f, None, fx=size, fy=size, interpolation=cv2.INTER_AREA if size < 1 else cv2.INTER_LINEAR).astype(np.float32)
        f[..., :3] *= rng.uniform(0.35, 0.95) * np.array([rng.uniform(0.75, 1), rng.uniform(0.85, 1), 1])
        # (nobody is a statue, and people are nearer than the wall: they slide a little more than it does)
        people.append({"f": f, "x": middles[i] - f.shape[1] / 2, "y": S * rng.uniform(0.98, 1.3) - f.shape[0], "sway": np.deg2rad(rng.uniform(0.08, 0.3)) * wander(t, 0.3, 1.0), "near": rng.uniform(0, 0.2)})
    who, far, part = -1, 0.0, None
    if rng.random() < 0.75:
        who, far = int(rng.integers(n)), float(rng.choice([0.015, 0.03, 0.06, 0.1]))
        p, go = people[who], going(t, rng.choice(["jerk", "wobble", "drift"]))
        h, w = p["f"].shape[:2]
        if rng.random() < 1 / 3:
            p["sway"] = p["sway"] + go * far * S / h * rng.choice([-1, 1])
        else:
            # an arm or a head: a point of them that is in the picture, away from the middle of the trunk
            ys, xs = np.where(p["f"][: int(h * 0.55), :, 3] > 200)
            seen = (xs + p["x"] > 12) & (xs + p["x"] < S - 12) & (ys + p["y"] > 12) & (ys + p["y"] < S - 12)
            ys, xs = ys[seen], xs[seen]
            if len(ys) < 50:
                who, far = -1, 0.0
            else:
                odds = np.exp(5 * (np.abs(xs - w / 2) / w + (ys < h * 0.16) * 0.4))
                k = rng.choice(len(ys), p=odds / odds.sum())
                way = rng.uniform(0, 2 * np.pi)
                p["part"] = (xs[k], ys[k], rng.uniform(0.07, 0.13) * h, np.cos(way) * far * S * go, np.sin(way) * far * S * go)
                part = ((xs[k] + p["x"]) / S, (ys[k] + p["y"]) / S)
    shake, grain = float(rng.choice([0, 0.006, 0.015, 0.03])), float(rng.choice([2, 5, 10]))
    hx, hy = shake * S * wander(t, 0.4, 3.5), shake * S * wander(t, 0.4, 3.5)
    turn, near = np.deg2rad(shake * 30) * wander(t, 0.4, 3), 1 + shake * 0.35 * wander(t, 0.3, 2)
    light = 1 + rng.uniform(-0.12, 0.12) * np.exp(-t / 0.4) + 0.015 * wander(t, 0.5, 4)
    looks, box = [], None
    for k in range(len(t)):
        img = back.copy()
        for i in np.argsort([p["f"].shape[0] for p in people]):
            p = people[i]
            f = p["f"]
            h, w = f.shape[:2]
            if "part" in p:
                cx, cy, r, dx, dy = p["part"]
                gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
                pull = np.exp(-((((gx - cx) ** 2 + (gy - cy) ** 2) / (2 * r * r)) ** 2))
                f = cv2.remap(f, (gx - pull * dx[k]).astype(np.float32), (gy - pull * dy[k]).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
            a = p["sway"][k]
            f = cv2.warpAffine(f, np.float32([[1, -a, p["x"] + a * h + p["near"] * hx[k]], [a * 0.15, 1, p["y"] + p["near"] * hy[k]]]), (S, S))
            on = f[..., 3:] / 255
            img = img * (1 - on) + f[..., :3] * on
            if i == who and k == len(t) - 1:
                ys, xs = np.where(f[..., 3] > 128)
                box = (xs.min() / S, ys.min() / S, xs.max() / S, ys.max() / S) if len(xs) else (0, 0, 0, 0)
        c, s = np.cos(turn[k]) * near[k], np.sin(turn[k]) * near[k]
        hand = np.float32([[c, -s, S / 2 * (1 - c + s) + hx[k]], [s, c, S / 2 * (1 - s - c) + hy[k]]])
        img = cv2.warpAffine(img, hand, (S, S), borderMode=cv2.BORDER_REPLICATE)
        img = np.clip(img * light[k] + rng.normal(0, grain, img.shape), 0, 255)
        grey = cv2.resize((img @ np.array([0.114, 0.587, 0.299])).astype(np.float32), (HALF, HALF), interpolation=cv2.INTER_LINEAR)
        looks.append(grey.reshape(EYE, 2, EYE, 2).mean((1, 3)))
    seen_at = lambda x, y: [float(v) for v in hand @ np.array([x * S, y * S, 1]) / S]
    truth = {"looks": len(t), "who": who, "far": far, "shake": shake, "box": [*seen_at(*box[:2]), *seen_at(*box[2:])] if box else None, "part": seen_at(*part) if part else None}
    return np.stack(looks).astype(np.float32), truth


def verdict(truth, spots):
    if spots is None:
        return "can't say"
    if not spots:
        return "nobody"
    if truth["who"] < 0:
        return "somebody"
    x, y = spots[0]["x"], spots[0]["y"]
    x0, y0, x1, y1 = truth["box"]
    inside = x0 - 0.03 <= x <= x1 + 0.03 and y0 - 0.04 <= y <= y1 + 0.03
    close = truth["part"] is None or np.hypot(x - truth["part"][0], y - truth["part"][1]) < 0.2
    return "right" if inside and close else "somebody else"


made = [freeze() for _ in range(HOW_MANY)]
base = os.path.join(tempfile.mkdtemp(prefix="rogue-eye-"), "freezes")
with open(base + ".bin", "wb") as f:
    for looks, _ in made:
        f.write(looks.tobytes())
with open(base + ".json", "w") as f:
    json.dump([truth for _, truth in made], f)
subprocess.run(["npx", "tsx", "scripts/rogue_eye_run.ts", base], cwd=SITE, check=True)
said = json.load(open(base + ".said.json"))
tally = defaultdict(Counter)
for (_, truth), spots in zip(made, said):
    answer = verdict(truth, spots)
    tally["somebody moved" if truth["who"] >= 0 else "nobody moved"][answer] += 1
    if truth["who"] >= 0:
        tally[f"  by {truth['far']:.1%} of the picture"][answer] += 1
        tally[f"  a hand that shakes {truth['shake']:.1%}"][answer] += 1
for what in sorted(tally, key=lambda k: (k.startswith("  "), k)):
    n = sum(tally[what].values())
    print(f"{what} ({n}): " + ", ".join(f"{answer} {k / n:.0%}" for answer, k in tally[what].most_common()))
