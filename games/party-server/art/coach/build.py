"""Models the teachers, dressed for each song, and packs them: ../../assets/coach/<name>.gz
    python build.py            all of them (about half a minute each)
    python build.py track-g    just these"""
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent.parent), str(Path(__file__).resolve().parent)]
import numpy as np
from clay import V, turned
import clothes as C
import figure as F
import hair as H
import hand as D
import hats as T
import rig
import shoes as S
from cloth import ARM, LEG
from suit import Piece, build

C3 = F.CHIN


def run(f):
    """which way the hair goes, how far across its lock and along it"""
    return lambda v: f.flow(v)[:, :5]


def ribs(kind, n):
    """round what the ribs run, and how many of them"""

    def aux(v):
        if kind == "trunk":
            th = np.arctan2(v[:, 0], v[:, 2])
        elif kind == "head":
            q = v - C3
            th = np.arctan2(q[:, 0], q[:, 2] + 0.012 * F.HS)
        elif kind == "neck":
            q = C.neck_axis(v)
            th = np.arctan2(q[:, 0], q[:, 2])
        elif kind[:3] == "arm":
            th = ARM[kind[3]](v)[2]
        else:
            th = LEG[kind[3]](v)[2]
        return np.column_stack([np.cos(th), np.sin(th), np.zeros(len(v)), np.full(len(v), n / 127), np.zeros(len(v))])

    return aux


HANG = {
    "top": rig.top_w, "pants": rig.pants_w, "hem": rig.hem_w, "collar": rig.collar_w, "neck": rig.neck_w, "skirt": rig.skirt_w, "robe": rig.robe_w, "sash": rig.sash_w, "bigbow": rig.hem_w,
    "chest": rig.rigid("chest"), "hood": rig.rigid("chest"), "hips": rig.rigid("hips"), "head": rig.rigid("head"),
    **{k + s: f(s) for s in "RL" for k, f in (("arm", rig.arm_only), ("hand", rig.hand_w), ("shoe", rig.shoe_w))},
    **{k + s: rig.rigid(b + s) for s in "RL" for k, b in (("fore", "wr"), ("shin", "kn"))},
    **{"leg" + s: rig.pants_w for s in "RL"},
}
RIBS = {"trunk": 96, "neck": 60, "armR": 34, "armL": 34, "legR": 40, "legL": 40, "head": 72}


def head(style, under=None, bald=False):
    lo, hi = C3 + V(-0.17, -0.17, -0.17), C3 + V(0.17, 0.36, 0.17)
    out = [
        Piece("head", "skin", F.head, lo, hi, 0.0030, 5000, HANG["head"]),
        Piece("neck", "skin", F.neck, C3 + V(-0.09, -0.17, -0.11), C3 + V(0.09, 0.1, 0.08), 0.0040, 600, HANG["neck"]),
    ]
    h = style()
    if bald:
        h.pop("fringe", None)
    swing = h.pop("swing", {})
    chains = []
    for name, f in h.items():
        hang = HANG["head"]
        if name in swing:
            c = swing[name]
            hang, ch = swinging(name, "head", [C3 + np.asarray(p) * F.HS for p in c["pts"]], c.get("stiff", 60), c.get("damp", 7))
            chains.append(ch)
        if isinstance(f, H.Hair):
            if under is not None and name in ("top", "fringe"):
                f.under = under
            n = {"top": 5600, "fringe": 4000}.get(name, 3000)
            out.append(Piece(name, "hair", f, C3 + V(-0.17, -0.06, -0.34), C3 + V(0.17, 0.36, 0.17), 0.0026, n, hang, run(f), seed=len(out)))
        else:
            out.append(Piece(name, "tie", f, C3 + V(-0.17, -0.06, -0.34), C3 + V(0.17, 0.36, 0.17), 0.0024, 1000, HANG["head"]))
    return out, chains


def swinging(name, parent, pts, stiff, damp, before=None, first=0.35):
    bones = rig.chain(name, parent, pts)
    return rig.chain_w(bones, pts, before or parent, first), dict(bones=bones, stiff=stiff, damp=damp, len=round(float(np.linalg.norm(pts[-1] - pts[-2])), 4))


def hands(glove=True):
    out = []
    for s in "RL":
        at, R = rig.REST["hand" + s]
        g = glove and s == "R"
        out.append(Piece("hand" + s, "glow" if g else "skin", (lambda P: D.hand(P, 0.0016)) if g else D.hand, V(-0.08, -0.23, -0.05), V(0.13, 0.05, 0.06), 0.0016, 3200, HANG["hand" + s], place=(at, R, s == "L")))
        if not g:
            out.append(Piece("nails" + s, "nail", D.nails, V(-0.08, -0.23, -0.05), V(0.13, 0.05, 0.06), 0.0010, 360, HANG["hand" + s], place=(at, R, s == "L")))
    return out


def shoes(kind):
    out = []
    for s in "RL":
        at, R = rig.REST["foot" + s]
        for name, slot, f, st, n in kind:
            out.append(Piece(name + s, slot, f, V(-0.08, -0.09, -0.11), V(0.08, 0.22, 0.21), st, n, HANG["shoe" + s], place=(at, R, s == "L")))
    return out


def garments(list_, chains):
    out = []
    for name, slot, f, lo, hi, st, n, hang, rib in list_:
        if hang.startswith("wing"):
            # a wide sleeve's hanging part swings from the forearm
            A = ARM[hang[4]]
            down = np.cross(A.f, A.d)
            down = down * (1 if down[1] < 0 else -1)
            pts = [A.a + A.d * 0.40 + down * h for h in (0.030, 0.085, 0.140, 0.200)]
            w, ch = swinging(hang, "lo" + hang[4], pts, 26, 6, first=0.9)
            chains.append(ch)
        else:
            w = HANG[hang]
        p = Piece(name, slot, f, V(*lo), V(*hi), st, n, w, ribs(rib, RIBS[rib]) if rib else None)
        if callable(n):
            p.made = n
        out.append(p)
    return out


SOCK = ("sock", "sock", S.sock, 0.0030, 240)
INSTEP = ("instep", "sock", S.instep, 0.0030, 500)


def track(who, whistle=True, scarf=False):
    a, body, collar = C.track_jacket()
    return a + (C.whistle(body, collar) if whistle else []) + ([C.red_scarf(body, collar)] if scarf else []) + C.joggers()


def hat(h):
    return h if isinstance(h, tuple) else (h, None, None)


# who; their hair; what's on their head; what they wear; their shoes
OUTFITS = {
    "track-g": ("girl", H.ponytail, [], lambda: track("girl"), S.TRAINER + [SOCK]),
    "track-b": ("boy", H.crop, [T.cap, T.phones], lambda: track("boy", False), S.TRAINER + [SOCK]),
    # a school's tracksuit and its red scarf
    "school-g": ("girl", H.ponytail, [], lambda: track("girl", False, True), S.TRAINER + [SOCK]),
    # and the same without it, for the secondary school's two sets: a boy, a girl
    "school-b": ("boy", H.crop, [], lambda: track("boy", False), S.TRAINER + [SOCK]),
    "senior-g": ("girl", H.bob, [], lambda: track("girl", False), S.TRAINER + [SOCK]),
    "pop-g": ("girl", H.twintails, [], lambda: C.tee(0.945, 0.105, 0.006, 0.0, True)[0] + C.bare_arms(0.045) + C.skirt(0.665, 0.250, 24) + C.bare_legs(0.05) + C.high_socks(), S.TRAINER),
    "jeans-g": ("girl", H.bob, [T.bow], lambda: C.tee(0.938, 0.115, 0.009, 0.0)[0] + C.bare_arms(0.055) + C.jeans(True), S.TRAINER + [SOCK]),
    "dress-g": ("girl", H.long, [T.blossom], lambda: C.bodice()[0] + C.bare_arms(0.070) + C.skirt(0.560, 0.285, tiers=3, y0=F.HIP_Y + 0.085) + C.bare_legs(0.05), S.SLIPPER),
    "summer-g": ("girl", H.ponytail, [T.headband], lambda: C.crop_top()[0] + C.shorts() + C.lei(), S.TRAINER + [SOCK]),
    "kimono-g": ("girl", H.buns, [T.blossom], lambda: C.kimono()[0] + C.bare_arms(0.16) + C.skirt(0.615, 0.245, 26, 0.0060) + C.bare_legs(0.05) + C.high_socks(0.500, 0.0490), S.SLIPPER + [INSTEP]),
    "disco-g": ("girl", H.long, [T.stars], lambda: C.shirt(False, True)[0] + [C.undershirt(0.056)] + C.slacks(True), S.boot(0.06, 0.004)),
    "tang-g": ("girl", H.buns, [], lambda: C.tang(0.905)[0] + C.skirt(0.620, 0.240, 20) + C.bare_legs(0.05) + C.high_socks(0.470, 0.0510), S.SLIPPER + [INSTEP]),
    "goat-g": ("girl", H.bob, [T.goat], lambda: C.hoodie()[0] + [C.scarf(lambda P: C.trunk(P, 0.018), True)] + C.skirt(0.660, 0.250, 24) + C.bare_legs(0.05) + C.high_socks(0.380, 0.0560), S.boot(0.075, 0.0)),
    "suit-b": ("boy", H.slick, [T.shades], lambda: C.blazer()[0] + C.shirt_front(tie="bow") + C.slacks(), S.DERBY + [SOCK]),
    "fedora-b": ("boy", H.crop, [T.fedora, T.shades], lambda: C.blazer(shawl=False)[0] + C.shirt_front(True) + C.slacks(), S.DERBY + [SOCK]),
    "hoodie-b": ("boy", H.crop, [lambda: T.cap(True)], lambda: C.hoodie()[0] + C.jeans(belted=False), S.TRAINER + [SOCK]),
    "beanie-b": ("boy", H.crop, [T.beanie], lambda: C.tee(0.850, 0.165, 0.020, 0.012)[0] + C.bare_arms(0.08) + C.jeans(belted=False), S.TRAINER + [SOCK]),
    "cowboy-b": ("boy", H.crop, [T.cowboy], lambda: (lambda sh: sh[0] + C.waistcoat(sh[1]) + [C.scarf(sh[1])] + C.jeans())(C.shirt(False, True)), S.boot(0.17, 0.014)),
    "beach-b": ("boy", H.crop, [T.seaweed, T.shades], lambda: C.shirt(True, False, True)[0] + [C.undershirt(0.066)] + C.bare_arms(0.09) + C.shorts(0.245, 0.104, False) + C.lei(), S.SLIPPER + [INSTEP]),
    "waiter-b": ("boy", H.slick, [], lambda: (lambda sh: sh[0] + [C.bow_tie((0, 1.366, 0.082)), C.undershirt(0.052)] + C.apron(sh[1]) + C.slacks())(C.shirt(False, True)), S.DERBY + [SOCK]),
    # 花鼓灯's drummer: a plain jacket, a red sash and headband, loose trousers, cloth shoes
    "drum-b": ("boy", H.crop, [T.headband], lambda: (lambda t: t[0] + [C.sash(t[1])] + C.joggers())(C.tang(0.850)), S.SLIPPER + [INSTEP]),
    "wealth-b": ("boy", H.crop, [T.wealth], lambda: (lambda t: t[0] + [C.sash(t[1])] + C.slacks())(C.tang(robe=True)), S.boot(0.06, 0.0)),
}


def make(name):
    who, style, on, clothes, sh = OUTFITS[name]
    F.be("girl" if who == "boy" else "boy")
    F.be(who)
    wear, under, room = [], [], None
    for h in on:
        p, line, r = hat(h())
        wear += p
        if line is not None:
            under.append(line)
        room = r or room
    # (nothing hangs out from under a cap worn backwards)
    h, chains = head(style, (lambda Q: np.max([u(Q) for u in under], axis=0)) if under else None, name in ("hoodie-b", "beanie-b"))
    pieces = h + hands() + garments(wear + clothes(), chains) + shoes(sh)
    e = V(0, F.EYE[1], 0) * F.HS + C3
    build(name, pieces, dict(who=who, face=[0, round(float(e[1]), 5), round(float(C3[2]), 5), round(F.HS / 1.17, 4)], chains=chains, **({"hat": room} if room else {})))


if __name__ == "__main__":
    for n in sys.argv[1:] or list(OUTFITS):
        print(n, flush=True)
        make(n)
