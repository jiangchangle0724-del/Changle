"""团子's eye, 3 of 3: the net as the phone reads it (fetch.py says how all of this goes together).

Its weights become a byte each (eye.bin: every output's scale and its own number for each layer, then
all the weights), it is asked about 20,000 drawings it has never seen, and from how often it was right
come the levels of data/drawEye.ts. 32 of those drawings go with the test (tests/draweye.test.ts).

usage: python3 export.py <the site folder>
"""
import json, os, sys
import numpy as np, torch, torch.nn.functional as F
from train import D0, D1, E, K, Net, P, VAL, Y, draw

SITE = sys.argv[1]
KINDS = [l.rstrip("\n").split("|") for l in open("classes.txt").read().strip().split("\n")]
# never asked for: too plain to draw, or not for every table
SPARED = {"syringe", "wine bottle", "line", "circle", "square", "triangle", "zigzag", "snake", "lightning", "The Great Wall of China"}
# right about so many of them, whole: nearly always, mostly, when it's drawn clearly
LEVELS = ((1, 0.86), (2, 0.76), (3, 0.64))

net = Net()
net.load_state_dict(torch.load("net.pt", map_location="cpu"))
net.eval()


def folded(conv, bn):
    g = (bn.weight / torch.sqrt(bn.running_var + bn.eps)).detach()
    return conv.weight.detach() * g[:, None, None, None], (bn.bias - bn.running_mean * g).detach()


layers = [folded(net.c, net.b)]
for m in net.m:
    layers += [folded(m.d, m.b1), folded(m.p, m.b2)]
layers.append((net.f.weight.detach(), net.f.bias.detach()))
small = []
for w, b in layers:
    flat = w.numpy().reshape(len(b), -1)
    scale = np.maximum(np.abs(flat).max(1) / 127, 1e-9).astype(np.float32)
    small.append((np.clip(np.round(flat / scale[:, None]), -127, 127).astype(np.int8), scale, b.numpy().astype(np.float32), w.shape))
file = b"".join(s.tobytes() + b.tobytes() for _, s, b, _ in small) + b"".join(i.tobytes() for i, *_ in small)
open(f"{SITE}/src/party/draw/eye.bin", "wb").write(file)
print("eye.bin", len(file), "bytes")

W = [torch.from_numpy((i * s[:, None]).reshape(shape)) for i, s, _, shape in small]
B = [torch.from_numpy(b) for _, _, b, _ in small]


def sees(x):
    """What the phone will say (the same small weights)."""
    x, k = F.relu(F.conv2d(x, W[0], B[0], padding=1)), 1
    for m in net.m:
        a, st = m.d.in_channels, m.d.stride[0]
        y = F.conv2d(F.relu(F.conv2d(x, W[k], B[k], stride=st, padding=1, groups=a)), W[k + 1], B[k + 1])
        x, k = F.relu(x + y) if m.res else F.relu(y), k + 2
    return (x.mean((2, 3)) @ W[k].T + B[k]).softmax(1)


@torch.no_grad()
def asked(which, much):
    x = draw(which, np.full(len(which), much), 0, 1)
    return torch.cat([sees(x[i : i + 1500]) for i in range(0, len(x), 1500)]).numpy()


of = Y[VAL]
for much in (1.0, 0.75, 0.5, 0.35):
    p = asked(VAL, much)
    first = np.argsort(-p, 1)[:, :3]
    print(f"{much:.0%} drawn: right {np.mean(first[:, 0] == of):.3f}, among its first three {np.mean((first == of[:, None]).any(1)):.3f}")
    if much == 1.0:
        right = [float(np.mean(p[of == k].argmax(1) == k)) for k in range(K)]

rows, count = [], [0, 0, 0, 0]
for k, (ours, _, zh, en, ask) in enumerate(KINDS):
    level = 0 if ask == "0" or ours in SPARED else next((n for n, least in LEVELS if right[k] >= least), 0)
    count[level] += 1
    rows.append(f"{zh}|{en}|{level}")
ts = f"{SITE}/src/data/drawEye.ts"
old = open(ts).read()
head, tail = old[: old.index("const LIST = [\n") + 15], old[old.index("\n];") :]
open(ts, "w").write(head + "\n".join('  "' + '", "'.join(rows[i : i + 6]) + '",' for i in range(0, len(rows), 6)) + tail)
print("only guessed, and levels 1, 2, 3:", count)


def lines(i):
    a, b = int(D0[i]), int(D1[i])
    at, out = int(E[a - 1]) if a else 0, []
    for q in range(a, b):
        out.append(P[at : int(E[q])].reshape(-1).tolist())
        at = int(E[q])
    return out


some, had = [], set()
for i in VAL:
    if Y[i] not in had and len(some) < 32:
        had.add(Y[i])
        some.append(i)
p = asked(np.array(some), 1.0)
test = [{"of": int(Y[i]), "says": int(q.argmax()), "sure": round(float(q.max()), 4), "lines": lines(i)} for i, q in zip(some, p)]
os.makedirs(f"{SITE}/tests/fixtures", exist_ok=True)
json.dump(test, open(f"{SITE}/tests/fixtures/draweye.json", "w"), separators=(",", ":"))
print("the test's drawings:", sum(t["of"] == t["says"] for t in test), "right of", len(test))

# how a round goes with the rules of src/party/draw/soloRules.ts, drawn in 6, 10 and 15 seconds
SURE, GAP, LONG, KNOWS, QUICK, LOOK = 0.24, 1.05, 2.5, 0.44, 0.32, 0.32
level = np.array([int(r.rsplit("|", 1)[1]) for r in rows])
pool = np.array([i for i in VAL if level[Y[i]] > 0][:3000])
steps = np.arange(0.1, 1.01, 0.05)
views = np.stack([asked(pool, f) for f in steps])
for whole in (6, 10, 15):
    won, when, wrong = np.zeros(len(pool)), [], []
    for n, i in enumerate(pool):
        t, last, said, y = 0.0, 0.0, [], Y[i]
        while t < 19:
            q = views[int(np.clip(round((min(1, max(t, 0.5) / whole) - 0.1) / 0.05), 0, len(steps) - 1)), n].copy()
            q[said] = 0
            q /= max(q.sum(), 0.05)
            best, since = int(q.argmax()), t - last
            speaks = (q[best] >= SURE and since >= GAP) or since >= LONG
            if (q[y] >= KNOWS and since >= QUICK) or (best == y and speaks):
                won[n] = 1
                when.append(t)
                break
            if speaks:
                said.append(best)
                last = t
            t += LOOK
        wrong.append(len(said))
    by = " ".join(f"{won[level[Y[pool]] == n].mean():.2f}" for n in (1, 2, 3))
    print(f"drawn in {whole}s: it gets {won.mean():.2f} of them (levels 1, 2, 3: {by}), half of them within {np.median(when):.1f}s, after {np.mean(wrong):.1f} wrong ones")
