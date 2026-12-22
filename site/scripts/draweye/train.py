"""团子's eye, 2 of 3: the net learns (fetch.py says how all of this goes together).

A small net of 3x3 squares, 24 to 192 wide, about 140,000 weights. It is shown drawings that are only
partly drawn as often as whole ones, since 团子 looks at the board while someone is still drawing, and
each of them turned, stretched, mirrored and wobbled a little. raster.c makes them small and gray with
the same arithmetic as the phone.
"""
import ctypes, time
import numpy as np, torch, torch.nn as nn, torch.nn.functional as F

S = 32
WIDTH = (24, 48, 96, 192)
EPOCHS, BATCH = 2, 512
KEPT_BACK = 20000

names = [l.split("|")[0] for l in open("classes.txt").read().strip().split("\n")]
K = len(names)
lib = ctypes.CDLL("./raster.so")
P, E, D0, D1, Y = [], [], [], [], []
points = strokes = 0
for k, n in enumerate(names):
    z = np.load(f"data/{n.replace(' ', '_')}.npz")
    P.append(z["pts"])
    E.append(z["send"].astype(np.int64) + points)
    D0.append(np.concatenate([[0], z["dend"][:-1]]).astype(np.int64) + strokes)
    D1.append(z["dend"].astype(np.int64) + strokes)
    Y.append(np.full(len(z["dend"]), k, np.int64))
    points += len(z["pts"])
    strokes += len(z["send"])
P = np.ascontiguousarray(np.concatenate(P), dtype=np.uint8)
E, D0, D1, Y = np.concatenate(E).astype(np.int32), np.concatenate(D0), np.concatenate(D1), np.concatenate(Y)
rng = np.random.default_rng(7)
mixed = rng.permutation(len(Y))
VAL, TRAIN = mixed[:KEPT_BACK], mixed[KEPT_BACK:]


def draw(which, much, change, seed):
    """These drawings as the net sees them, the first `much` (0 to 1) of each; `change`: turned and wobbled a little."""
    n = len(which)
    out = np.zeros((n, 1, S, S), np.float32)
    at = lambda a, t: a.ctypes.data_as(ctypes.POINTER(t))
    a, b, f, sd = D0[which].copy(), D1[which].copy(), np.asarray(much, np.float32).copy(), (seed + np.arange(n)).astype(np.uint32)
    lib.draw_many(at(P, ctypes.c_uint8), at(E, ctypes.c_int32), at(a, ctypes.c_int64), at(b, ctypes.c_int64), at(f, ctypes.c_float), at(sd, ctypes.c_uint32), int(change), n, at(out, ctypes.c_float))
    return torch.from_numpy(out)


class Step(nn.Module):
    def __init__(s, i, o, st=1):
        super().__init__()
        s.d, s.b1 = nn.Conv2d(i, i, 3, st, 1, groups=i, bias=False), nn.BatchNorm2d(i)
        s.p, s.b2 = nn.Conv2d(i, o, 1, bias=False), nn.BatchNorm2d(o)
        s.res = i == o and st == 1

    def forward(s, x):
        y = s.b2(s.p(F.relu(s.b1(s.d(x)))))
        return F.relu(x + y) if s.res else F.relu(y)


class Net(nn.Module):
    def __init__(s):
        super().__init__()
        a, b, c, d = WIDTH
        s.c, s.b = nn.Conv2d(1, a, 3, 1, 1, bias=False), nn.BatchNorm2d(a)
        s.m = nn.Sequential(Step(a, b, 2), Step(b, b), Step(b, c, 2), Step(c, c), Step(c, c), Step(c, d, 2), Step(d, d))
        s.f = nn.Linear(d, K)

    def forward(s, x):
        return s.f(s.m(F.relu(s.b(s.c(x)))).mean((2, 3)))


def main():
    torch.set_num_threads(2)
    net = Net().to(memory_format=torch.channels_last)
    steady = Net()  # an average of the last many steps: what is kept
    steady.load_state_dict(net.state_dict())
    many = [p for p in net.parameters() if p.ndim > 1]
    few = [p for p in net.parameters() if p.ndim <= 1]
    opt = torch.optim.AdamW([{"params": many, "weight_decay": 0.02}, {"params": few, "weight_decay": 0}], lr=1e-3)
    steps = int(EPOCHS * len(TRAIN) / BATCH)
    pace = torch.optim.lr_scheduler.OneCycleLR(opt, 6e-3, total_steps=steps, pct_start=0.15, final_div_factor=200)
    seen = {f: draw(VAL, np.full(len(VAL), f), 0, 1) for f in (1.0, 0.6, 0.35)}
    of = torch.from_numpy(Y[VAL])
    order, pos, loss, t0 = rng.permutation(TRAIN), 0, None, time.time()
    for st in range(steps):
        if pos + BATCH > len(order):
            order, pos = rng.permutation(TRAIN), 0
        which, pos = order[pos : pos + BATCH], pos + BATCH
        much = np.where(rng.random(BATCH) < 0.45, 1.0, rng.uniform(0.3, 1.0, BATCH))
        x = draw(which, much, 1, int(rng.integers(1 << 30))).to(memory_format=torch.channels_last)
        l = F.cross_entropy(net(x), torch.from_numpy(Y[which]), label_smoothing=0.05)
        opt.zero_grad(set_to_none=True)
        l.backward()
        opt.step()
        pace.step()
        loss = l.item() if loss is None else 0.98 * loss + 0.02 * l.item()
        if st % 4 == 0:
            a = min(0.999, (1 + st) / (10 + st)) ** 4
            with torch.no_grad():
                for p, q in zip(steady.state_dict().values(), net.state_dict().values()):
                    p.mul_(a).add_(q, alpha=1 - a) if p.dtype.is_floating_point else p.copy_(q)
        if st % 1000 == 999:
            print(f"{st + 1}/{steps} loss {loss:.3f} {(time.time() - t0) / 60:.0f} min", flush=True)
        if st % 2000 == 1999 or st == steps - 1:
            steady.eval()
            with torch.no_grad():
                for f, v in seen.items():
                    top = torch.cat([steady(v[i : i + 2000]) for i in range(0, len(v), 2000)]).topk(3, 1).indices
                    print(f"  {f:.0%} drawn: right {(top[:, 0] == of).float().mean():.3f}, among its first three {(top == of[:, None]).any(1).float().mean():.3f}", flush=True)
            torch.save(steady.state_dict(), "net.pt")


if __name__ == "__main__":
    main()
