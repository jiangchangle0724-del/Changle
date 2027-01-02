"""What we use of MakeHuman's base mesh, its shapes and its bones' weights, taken out of a checkout of
https://github.com/makehumancommunity/makehuman into one small file, human.npz. All of it is asset data its authors
released as CC0 (its LICENSE.md, section C; LICENSE.ASSETS.md): no conditions. Read as data; nothing of theirs is run.
    python fetch_human.py <the checkout>/makehuman/data        (only when who.py or head.py ask for a shape that isn't in the file yet)"""
import json, sys
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
GROUPS = ("body", "helper-l-eye", "helper-r-eye", "helper-lower-teeth", "helper-tongue")


def wanted():
    import who

    names = [n for f in who.FACE.values() for n in f if n != "own"]
    # (head.py's looks: read from its text, since it opens human.npz itself)
    t = (HERE / "head.py").read_text()
    t = t[t.index("EX = "): t.index("# points on the rings")]
    got = {}
    exec(t, got)
    names += [n for p in got["MORPHS"].values() for n, _ in p]
    for s in ("female", "male"):
        names += [f"macrodetails/asian-{s}-young", f"macrodetails/universal-{s}-young-averagemuscle-averageweight"]
    return sorted(set(names))


def main(src):
    src = Path(src)
    v, faces, g = [], {k: [] for k in GROUPS}, None
    for l in open(src / "3dobjs/base.obj"):
        if l.startswith("v "): v.append([float(x) for x in l.split()[1:4]])
        elif l.startswith("g "): g = l.split()[1]
        elif l.startswith("f ") and g in faces: faces[g].append([int(x.split("/")[0]) - 1 for x in l.split()[1:]])
    v = np.array(v, dtype=np.float32)
    sk = json.load(open(src / "rigs/default.mhskel"))
    wt = json.load(open(src / "rigs/default_weights.mhw"))["weights"]
    bones = list(sk["bones"])
    jn = sorted({b[k] for b in sk["bones"].values() for k in ("head", "tail")})
    out = {"v": v, "bones": np.array(bones), "joints": np.array(jn), "joint_points": np.array([i for j in jn for i in sk["joints"][j]], dtype=np.uint16), "joint_at": np.r_[0, np.cumsum([len(sk["joints"][j]) for j in jn])].astype(np.uint16), "ends": np.array([[jn.index(sk["bones"][b]["head"]), jn.index(sk["bones"][b]["tail"])] for b in bones], dtype=np.uint16)}
    for k, q in faces.items(): out["f_" + k] = np.array(q, dtype=np.uint16)
    w = [(int(i), b, x) for b, n in enumerate(bones) for i, x in wt.get(n, [])]
    out["w_i"], out["w_b"], out["w_x"] = np.array([a for a, _, _ in w], dtype=np.uint16), np.array([b for _, b, _ in w], dtype=np.uint8), np.array([c for _, _, c in w], dtype=np.float16)
    names, at, idx, d = wanted(), [0], [], []
    for n in names:
        for l in open(src / "targets" / (n + ".target")):
            if l[0] == "#" or not l.strip(): continue
            a = l.split(); idx.append(int(a[0])); d.append([float(x) for x in a[1:4]])
        at.append(len(idx))
    out["t_names"], out["t_at"], out["t_i"], out["t_d"] = np.array(names), np.array(at, dtype=np.uint32), np.array(idx, dtype=np.uint16), np.array(d, dtype=np.float16)
    np.savez_compressed(HERE / "human.npz", **out)
    print(len(names), "shapes,", (HERE / "human.npz").stat().st_size, "bytes")


if __name__ == "__main__":
    main(sys.argv[1])
