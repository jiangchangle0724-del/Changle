"""Models the teachers' clothes, hats, shoes and hair for each song, with the skin that shows between them, and packs them:
../../assets/coach/<name>.gz (the head is a file of its own: head.py). The clothes are cut on a clay figure and fitted to the
person's body (fit.py).
    python build.py            all of them (about half a minute each)
    python build.py track-g    just these"""
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent.parent), str(Path(__file__).resolve().parent)]
import numpy as np
from clay import V, turned
import bare
import clothes as C
import figure as F
import fit
import head
import human
import hand as D
import hats as T
import quads
import rig
import shoes as S
import tailor
import hair as H
from cloth import ARM, LEG
from field import Field
from suit import Piece, build

C3 = F.CHIN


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
    # (legs apart pull a shirt's hem apart; the strip its buttons are on stays as wide as it is)
    "placket": lambda v: rig.top_w(v * np.array([0.0, 1.0, 1.0])),
    "top": rig.top_w, "vest": rig.vest_w, "pants": rig.pants_w, "hem": rig.hem_w, "ribbed": rig.ribbed_w, "collar": rig.collar_w, "neck": rig.neck_w, "skirt": rig.skirt_w, "robe": rig.robe_w, "sash": rig.sash_w, "bigbow": rig.hem_w,
    "chest": rig.rigid("chest"), "hood": rig.rigid("chest"), "hips": rig.rigid("hips"), "head": rig.rigid("head"),
    **{k + s: f(s) for s in "RL" for k, f in (("arm", rig.arm_only), ("hand", rig.hand_w), ("shoe", rig.shoe_w), ("boot", rig.boot_w))},
    **{k + s: rig.rigid(b + s) for s in "RL" for k, b in (("fore", "wr"), ("shin", "kn"))},
    **{"leg" + s: rig.pants_w for s in "RL"},
}
RIBS = {"trunk": 120, "neck": 84, "armR": 44, "armL": 44, "legR": 60, "legL": 60, "head": 84}


LINES = {"girl": H.LINE_G, "boy": H.LINE_B}


def hair(who, style, under=None):
    """the style's strips, which of them swing, and the bands that hold them. under: how far inside a hat's edge a point is"""
    S_ = H.Scalp(head.skin(who), LINES[who])
    parts, chains, ties = style(S_, np.random.default_rng(7))
    out, swing = [], []
    for name, h in parts.items():
        m = h.made()
        if under is not None:
            m = H.tucked(m, S_, under)
        w = HANG["head"](m["v"])
        if name in chains:
            c = chains[name]
            hang, ch = swinging(name, "head", [np.asarray(q) for q in c["pts"]], c.get("stiff", 60), c.get("damp", 7), first=c.get("first", 0.35))
            swing.append(ch)
            w = hang(m["v"])
        p = Piece(name, "hair", None, None, None, 0, 0, None)
        p.ready = dict(v=m["v"], n=m["n"], t=m["t"], w=w, aux=np.column_stack([m["d"], m["across"], m["along"]]), ao=m["ao"], seed=m["seed"])
        out.append(p)
    for name, (at, axis, *size) in ties.items():
        f = H.band(at, axis, *size)
        out.append(Piece(name, "tie", f, at - 0.05, at + 0.05, 0.0018, 900, HANG["head"]))
    return out, swing


def swinging(name, parent, pts, stiff, damp, before=None, first=0.35):
    bones = rig.chain(name, parent, pts)
    return (lambda v: rig.chain_w(bones, pts, before or parent, first)(v)), dict(bones=bones, stiff=stiff, damp=damp, len=round(float(np.linalg.norm(pts[-1] - pts[-2])), 4))


def glove(who):
    """on the hand that says which is right: the hand's own shape, a little thicker, with a knitted edge at the wrist"""
    w = head.person(who)["w"]
    m = human.W[:, [i for i, b in enumerate(human.BN) if b.endswith(".L") and b.startswith(("wrist", "meta", "finger", "lowerarm"))]].sum(1)
    faces = [q for q in human.BODY if m[q].mean() > 0.5 and np.mean([w[i, 0] for i in q]) > F.WR["R"][0] - 0.07]
    M, q = quads.refine(human.N, faces, np.ones(len(faces), bool))
    v = M @ w
    t = quads.fan(q, v)
    f = Field(v, quads.normals(v, t), t, 0.0016, 0.012, gap=0.0009)
    at, R = rig.REST["handR"]

    def shape(P):
        y = (P - at) @ R[:, 1]
        return C.smax(f(P) - 0.0014 + C.drawn_in(0.0220 - y, 0.0085) * 0.35, y - 0.0215, 0.0015)

    def hem():
        # its edge, turned in at the wrist
        on, a = lambda P: f(P) - 0.0014, np.linspace(-np.pi, np.pi, 41)[:, None]
        cut = lambda P: (P - at) @ R[:, 1] - 0.0220
        ring = tailor.crossing(on, cut, at + R[:, 1] * 0.0220 + (R[:, 0] * np.cos(a) + R[:, 2] * np.sin(a)) * 0.030)
        ring = tailor.crossing(on, cut, tailor.evenly(ring, 45), 4)
        ring[-1] = ring[0]
        G, N = tailor.laid_out(on, ring, np.full((45, 1), 0.0085) * np.linspace(0, 1, 4), -R[:, 1])
        G[-1], N[-1] = G[0], N[0]
        return tailor.shell(G, N, (0.0010, 0.0013, 0.0011, 0.0006), 0.0016, roll=0.0040, slim=True)[:3]

    lo, hi = v.min(0) - 0.006, v.max(0) + 0.006
    band = Piece("handhem", "glow", None, lo, hi, 0.0017, 0, HANG["handR"])
    made = hem()
    band.made, band.f = lambda: made, tailor.near(lambda: made, 0.0014)
    return [Piece("handR", "glow", shape, lo, hi, 0.0017, 4400, HANG["handR"]), band]


def shoes(kind):
    """a pair of them (shoes.py): each piece made once, and its mirror image for the left"""
    out, sewn_ = [], {}
    for s in "RL":
        at, R = rig.REST["foot" + s]
        at = at + R @ V(0, 0, F.SHOE_Z)
        for name, slot, make, solid in kind:
            if make not in sewn_:
                got = make()
                v = got[0]
                q = got[3] if len(got) > 3 else np.zeros((len(v), 2))
                aux = np.column_stack([np.zeros((len(v), 2)), q, np.zeros(len(v))])
                sewn_[make] = got[:3], aux, solid() if solid else tailor.near(lambda got=got: got[:3], 0.0014)
            got, aux, f = sewn_[make]
            tell = lambda v, aux=aux: aux.copy()
            tell.flat = True
            p = Piece(name + s, slot, f, got[0].min(0) - 0.01, got[0].max(0) + 0.01, 0.002, 0, HANG[("boot" if "shaft" in name else "shoe") + s], tell, place=(at, R, s == "L"))
            p.made, p.hides = lambda got=got: got, getattr(f, "hides", None)
            p.holds, p.drops = getattr(f, "holds", p.hides), getattr(f, "drops", None)
            out.append(p)
    return out


# what goes round the neck: a collar lies on the neck, a scarf and a garland on what's worn under them
COLLARS = {"collar": 0.0018, "stand": 0.0020}
EVEN = {"lapels": 0.050, "fall": 0.040, "edge": 0.045}
LIES = {"scarf": (-0.0004, 0.030), "lanyard": (0.0002, 0.012), **{f"lei{k}": (-0.0012, C.BLOOM) for k in range(3)}}


def garments(list_, chains, fitted):
    out = []
    beneath = [q[2] for q in list_ if q[1] in ("top", "inner", "trim", "rib", "vest") and q[7] in ("top", "vest", "collar", "hood", "chest")]
    # a belt is drawn tight over what it holds
    for name, _, f, *_ in list_:
        if name in ("belt", "waist") and isinstance(getattr(f, "__self__", None), C.Belt):
            f.__self__.lie([C.skin_under, *(q[2] for q in list_ if q[0] in ("pants", "skirt"))], [q[2] for q in list_ if q[0] in ("top", "tee")])
    for name, _, f, *_ in list_:
        if name == "apronband":
            f.__self__.lie([q[2] for q in list_ if q[0] in ("top", "pants", "belt", "apron")])
    for name, slot, f, lo, hi, st, n, hang, rib in list_:
        # (bare skin is the body's own: bare.py)
        if slot == "skin":
            continue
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
        p = Piece(name, slot, f, V(*lo), V(*hi), st, n, w, rib if callable(rib) else ribs(rib, RIBS[rib]) if rib else None)
        p.fit = fitted
        p.even = EVEN.get(name, 0)
        if name in COLLARS:
            p.on = [(F.neck, COLLARS[name], 0.016), (fit.clay, -0.014, 0.016)]
        elif name in LIES:
            p.on = [(lambda P: np.min([fit.clay(P)] + [q(P) for q in beneath], axis=0), *LIES[name])]
        if callable(n):
            p.made = n
        out.append(p)
    belts = [(name, f.__self__) for name, _, f, *_ in list_ if isinstance(getattr(f, "__self__", None), C.Belt)]
    for p in out:
        if p.slot in ("top", "inner", "pants", "skirt") and (p.made is None or p.name == "skirt"):
            p.belts = [b for name, b in belts if b.holds(p.f)]
    return out


# what's seen of the foot in a shoe: a short sock over the ankle; the whole foot in its sock; the bare foot
SOCK, INSTEP, BARE = "sock", "instep", "bare"


def track(who, whistle=True, scarf=False):
    j = C.joggers()
    a, body, collar = C.track_jacket([q[2] for q in j if q[0] in ("pants", "waist")])
    return a + (C.whistle(body, collar) if whistle else []) + ([C.red_scarf(body, collar)] if scarf else []) + j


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
    "pop-g": ("girl", H.twintails, [], lambda: C.tee(0.945, 0.105, 0.006, 0.0, True)[0] + C.skirt(0.665, 0.250, 24) + C.high_socks(), S.TRAINER + [INSTEP]),
    "jeans-g": ("girl", H.bob, [T.bow], lambda: C.tee(0.938, 0.115, 0.009, 0.0)[0] + C.jeans(True), S.TRAINER + [SOCK]),
    "dress-g": ("girl", H.long, [T.blossom], lambda: C.bodice()[0] + C.skirt(0.560, 0.285, tiers=3, y0=F.HIP_Y + 0.085), S.SLIPPER + [BARE]),
    "summer-g": ("girl", H.ponytail, [T.headband], lambda: C.crop_top()[0] + C.shorts() + C.lei(), S.TRAINER + [SOCK]),
    "kimono-g": ("girl", H.buns, [T.blossom], lambda: C.kimono()[0] + C.skirt(0.615, 0.245, 26, 0.0060) + C.high_socks(0.500, 0.0490), S.SLIPPER + [INSTEP]),
    "disco-g": ("girl", H.long, [T.stars], lambda: C.shirt(False, True)[0] + C.undershirt(0.056) + C.slacks(True), S.boot(0.06, slim=True)),
    "tang-g": ("girl", H.buns, [], lambda: C.tang(0.934)[0] + C.skirt(0.620, 0.240, 20) + C.high_socks(0.470, 0.0510), S.SLIPPER + [INSTEP]),
    "goat-g": ("girl", H.bob, [T.goat], lambda: C.hoodie()[0] + [C.scarf(lambda P: C.trunk(P, 0.018), True)] + C.skirt(0.660, 0.250, 24, y0=F.HIP_Y + 0.030, under=0.873) + C.high_socks(0.380, 0.0560), S.boot(0.075, 0.0)),
    "suit-b": ("boy", H.slick, [T.shades], lambda: C.blazer()[0] + C.shirt_front(tie="bow") + C.slacks(), S.DERBY + [SOCK]),
    "fedora-b": ("boy", H.crop, [T.fedora, T.shades], lambda: C.blazer(shawl=False)[0] + C.shirt_front(True) + C.slacks(), S.DERBY + [SOCK]),
    "hoodie-b": ("boy", H.crop, [lambda: T.cap(True)], lambda: C.hoodie()[0] + C.jeans(belted=False), S.TRAINER + [SOCK]),
    "beanie-b": ("boy", H.crop, [T.beanie], lambda: C.tee(0.850, 0.165, 0.020, 0.012)[0] + C.jeans(belted=False), S.TRAINER + [SOCK]),
    "cowboy-b": ("boy", H.crop, [T.cowboy], lambda: (lambda sh: sh[0] + C.waistcoat(sh[1]) + [C.scarf(sh[1])] + C.jeans(tucked=True))(C.shirt(False, True)), S.boot(0.17, 0.014)),
    "beach-b": ("boy", H.crop, [T.seaweed, T.shades], lambda: C.shirt(True, False, True)[0] + C.undershirt(0.066, 0.090) + C.shorts(0.245, 0.104, False) + C.lei(), S.SLIDE + [BARE]),
    "waiter-b": ("boy", H.slick, [], lambda: (lambda sh: sh[0] + [C.bow_tie((0, 1.372, 0.080))] + C.apron(sh[1]) + C.slacks())(C.shirt(False, True, shut=True)), S.DERBY + [SOCK]),
    # 花鼓灯's drummer: a plain jacket, a red sash and headband, loose trousers, cloth shoes
    "drum-b": ("boy", H.crop, [T.headband], lambda: (lambda t: t[0] + C.sash(t[1], out=0.006) + C.joggers())(C.tang(0.800, tails=True)), S.SLIPPER + [INSTEP]),
    "wealth-b": ("boy", H.crop, [T.wealth], lambda: (lambda t: t[0] + C.sash(t[1]) + C.slacks())(C.tang(robe=True)), S.boot(0.06, slim=True)),
}


GLASSES = ("lens", "rims")
# how taut the trousers and the sleeves fall, from where the limb's thickest (1: a straight line; 0: close to the body all the way)
FALL = {"track": (0.50, 0.60), "school": (0.50, 0.60), "senior": (0.50, 0.60), "drum": (0.50, 0.40), "jeans": (0.10, 0.0), "disco": (0.25, 0.60), "suit": (0.70, 0.80), "fedora": (0.70, 0.80), "waiter": (0.70, 0.70), "wealth": (0.70, 0.40), "cowboy": (0.45, 0.70), "kimono": (0, 0)}
# how loosely a tucked in shirt hangs over its belt (the topmost of its bands: suit.cinched)
FULL = {"waiter": 1.0, "disco": 0.7, "jeans": 0.5}
LEGS, ARMS = ("pants", "turnup", "rib2"), ("top", "rib", "button", "trim", "inner", "vest")


def make(name):
    who, style, on, clothes, sh = OUTFITS[name]
    F.be("girl" if who == "boy" else "boy")
    F.be(who)
    body, hats, eyes = fit.fit(who), fit.HatFit(who), fit.HatFit(who, True)
    wear, under, room = [], [], None
    for h in on:
        p, line, r = hat(h())
        wear += p
        if line is not None:
            under.append(line)
        room = r or room
    h, chains = hair(who, style, (lambda P: np.max([u(hats.q(P)) for u in under], axis=0)) if under else None)
    w = garments(wear, chains, hats)
    for p in w:
        if p.name in GLASSES:
            p.fit = eyes
    worn = [q for q in sh if isinstance(q, str)]
    dressed = garments(clothes(), chains, body)
    vest = next((p for p in dressed if p.name == "vest"), None)
    for p in dressed:
        if vest is not None and p.name in ("top", "placket"):
            p.under = vest.f, vest.hang
    leg, arm = FALL.get(name.split("-")[0], (0.65, 0.60))
    for p in dressed:
        if p.name == "top" and p.belts:
            p.full, p.belts = FULL.get(name.split("-")[0], 0), sorted(p.belts, key=lambda b: b.mid + b.h)
            for q in dressed:
                if q.name in ("placket", "buttons"):
                    q.rides = p
        p.falls = [("leg", leg)] if p.slot in LEGS and leg else [("arm", arm)] if p.slot in ARMS and arm else None
    pieces = h + glove(who) + w + dressed + shoes([q for q in sh if not isinstance(q, str)])
    if room:
        # (told round the clay head, as the hats are)
        up, out = room
        q = hats.new(F.HEAD + np.array([[0, 0.170, -0.012], [0, 0.170 + up, -0.012]])) - F.HEAD_AT
        room = [round(float(x), 4) for x in (q[0, 1], q[1, 1], out * hats.S[0] / hats.hs)]
    build(name, pieces, dict(who=who, chains=chains, **({"hat": room} if room else {})), body.skin, lambda covers: bare.pieces(who, covers, True, 0.165 if worn and worn[0] != BARE else 0, worn and worn[0] != SOCK))


if __name__ == "__main__":
    for n in sys.argv[1:] or list(OUTFITS):
        print(n, flush=True)
        make(n)
