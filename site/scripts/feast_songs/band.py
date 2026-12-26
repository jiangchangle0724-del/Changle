"""What the arrangements of every feast share (xmas.py, newyear.py): the drums the dance songs had no use for, a last chord
that rings out, basses that walk, waltzes. The studio itself is 木头人蹦迪's (../freeze_songs), with its orchestra (FluidR3,
MIT) and drums; none of these songs needs Surge.
"""
import os, re, sys, types

FREEZE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../freeze_songs")
sys.path.insert(0, FREEZE)
sys.modules.setdefault("surgepy", types.ModuleType("surgepy"))  # (its synthesizer isn't played here)

import numpy as np  # noqa: E402

import session, studio  # noqa: E402
from session import Session  # noqa: E402, F401
from studio import arp, bassline, changes, comp, later, moved, tune  # noqa: E402, F401


def book():
    """a feast's songs, and the way to put one in: `calm` ones are for mornings and late nights"""
    songs = {}

    def song(id, zh, en, bpm, calm=False, **k):
        def keep(make):
            songs[id] = dict(id=id, zh=zh, en=en, bpm=bpm, calm=calm, make=make, **k)
            return make

        return keep

    return songs, song


# ---------------------------------------------------------------- a few drums the dance songs had no use for

_drum = studio.drum
MORE = {
    "brush": lambda: studio.d_gm(38, 40),
    "brush_slap": lambda: studio.d_gm(39, 40),
    "swirl": lambda: studio.d_gm(40, 40, 0.9),
    "ride_soft": lambda: studio.lp(studio.d_gm(51, 40), 9000),
    "foot": lambda: studio.d_gm(44, 40),
    "bd_soft": lambda: studio.lp(studio.d_gm(36, 40), 900),
    "timp": lambda: studio.fluid([(0.0, 0.8, 43, 1.0)], 2.0, studio.GM["timpani"]),
    "timp_hi": lambda: studio.fluid([(0.0, 0.8, 50, 1.0)], 2.0, studio.GM["timpani"]),
    "chime": lambda: chime(),
}
_kept = {}


def drum(name):
    if name not in MORE:
        return _drum(name)
    if name not in _kept:
        x = studio.stereo(np.asarray(MORE[name](), dtype=np.float32))
        _kept[name] = (x / np.abs(x).max()).astype(np.float32)
    return _kept[name]


def chime(dur=2.6, up=True):
    """a hand along a row of little bars"""
    t = studio._t(dur)
    r = np.random.default_rng(5)
    out = np.zeros((2, len(t)))
    for i in range(30):
        s, f = i * 0.032 + r.uniform(0, 0.008), 2300 * 2 ** ((i if up else 29 - i) / 17)
        tt = np.maximum(0, t - s)
        x = sum(a * np.sin(2 * np.pi * f * m * tt) for m, a in ((1, 1), (2.76, 0.35))) * np.exp(-tt / 0.5) * (t >= s)
        out += np.stack([x * (1 - i / 40), x * (0.3 + i / 40)])
    return out * np.minimum(1, (dur - t) / 0.4)


studio.drum = session.drum = drum


def end(s, notes, bars=1, hit=None):
    """the last chord, and room for it to die away"""
    a = s.section(bars, start=False)
    for name, n, gain in notes:
        s.put(name, n, a, gain)
    for name, gain in hit or ():
        s.hit(name, a, gain)
    return a


def sec(s, bars, *kits, last=None):
    a = s.section(bars)
    for kit in kits:
        s.drums(kit, a, bars - (1 if last else 0))
    if last:
        s.drums(last, a + bars - 1, 1)
    return a


ring = lambda text, beats=4: [(0.0, beats, studio.midi(p), 0.85) for p in text.split("+")]  # noqa: E731


# ---------------------------------------------------------------- basses, waltzes, harps


def walking(prog, bars, low):
    """a bass that walks: root, third or fifth, and a step into the next one"""
    out = []
    for i in range(int(bars * 4)):
        _, n, b, pcs = studio.at_chord(prog, i)
        start = next(c[0] for c in prog if c[0] <= i < c[0] + c[1])
        root = low + (b - low) % 12
        nxt = studio.at_chord(prog, (i + 1) % (bars * 4))[2]
        k = int(i - start)
        if n - k <= 1 and k > 0:
            to = low + (nxt - low) % 12
            m = to + (1 if to < root else -1) if to != root else root + 7
        else:
            m = [root, root + (pcs[1] - pcs[0]) % 12, root + 7, root + 9][min(k, 3)]
        while m > low + 14:
            m -= 12
        out.append((float(i), 0.85, m, 0.86 if i % 2 == 0 else 0.78))
    return out


def waltz(prog, bars, low):
    """the second and third beats of a waltz, two of its bars to one of ours"""
    out = []
    for i in range(int(bars * 2)):
        for k in (1, 2):
            at = i * 2 + k * 2 / 3
            _, _, _, pcs = studio.at_chord(prog, at)
            out += [(at, 0.5, m, 0.68 if k == 1 else 0.6) for m in studio.voiced(pcs, low)]
    return out


def waltz_bass(prog, bars, low=36, vel=0.85):
    out = []
    for i in range(int(bars * 2)):
        _, _, b, pcs = studio.at_chord(prog, i * 2)
        root = low + (b - low) % 12
        out.append((i * 2.0, 0.9, root + (7 if i % 2 and studio.at_chord(prog, i * 2 - 2)[2] == b and root < 43 else 0), vel))
        _, _, b2, _ = studio.at_chord(prog, i * 2 + 1.34)
        if b2 != b:
            out.append((i * 2 + 4 / 3, 0.5, low + (b2 - low) % 12, vel * 0.85))
    return out


def waltz_walk(prog, bars, low):
    out = []
    for i in range(int(bars * 2)):
        _, _, b, pcs = studio.at_chord(prog, i * 2)
        root = low + (b - low) % 12
        third_ = root + (pcs[1] - pcs[0]) % 12
        nb = studio.at_chord(prog, (i * 2 + 2) % (bars * 4))[2]
        to = low + (nb - low) % 12
        for k, m in enumerate((root, third_ if i % 2 else root + 7, to + (1 if to <= root else -1))):
            out.append((i * 2 + k * 2 / 3, 0.6, m if m < low + 15 else m - 12, 0.82 if k == 0 else 0.7))
    return out


def trip(prog, bars, order, low):
    """a harp in sixes: two groups to every half bar's chord"""
    out = []
    for i in range(int(bars * 12)):
        at = i / 3
        _, _, b, pcs = studio.at_chord(prog, at)
        v = [low + (b - low) % 12] + [m for m in studio.voiced(pcs, low + 7)]
        v = sorted(set(v + [m + 12 for m in v]))
        k = order[i % len(order)]
        out.append((at, 0.9, v[min(k, len(v) - 1)], 0.62 if i % 6 == 0 else 0.5))
    return out


def slow_bass(prog, bars, low):
    return [(c[0], c[1] * 0.96, low + (c[2] - low) % 12, 0.7) for c in prog if c[0] < bars * 4]


SCALE = {"C": (0, 2, 4, 5, 7, 9, 11), "F": (5, 7, 9, 10, 0, 2, 4), "D": (2, 4, 6, 7, 9, 11, 1), "G": (7, 9, 11, 0, 2, 4, 6), "Bb": (10, 0, 2, 3, 5, 7, 9)}


def third(notes, key, steps=-2):
    """the same tune a third below, in the key"""
    sc = sorted(SCALE[key])
    out = []
    for a, n, m, v in notes:
        o, pc = divmod(m, 12)
        i = sc.index(pc) if pc in sc else min(range(7), key=lambda j: abs(sc[j] - pc))
        j = i + steps
        out.append((a, n, (o + j // 7) * 12 + sc[j % 7], v))
    return out


def under(notes, prog, least=3):
    """a second voice below the tune that always sits in the chord: the nearest of its notes a third or more down"""
    out = []
    for a, n, m, v in notes:
        pcs = studio.at_chord(prog, a % (prog[-1][0] + prog[-1][1]))[3]
        out.append((a, n, next(q for q in range(m - least, m - least - 12, -1) if q % 12 in pcs), v))
    return out


def tied(text, bars=None):
    """tune(), where "_" after a note holds it on into the next one"""
    words, held, i = [], [], 0
    for tok in text.replace("|", " ").split():
        if tok.endswith("_"):
            held.append(i)
        words.append(tok.rstrip("_"))
        i += 0 if tok.startswith("r") else tok.count("+") + 1
    notes = tune(" ".join(words), bars)
    for i in reversed(held):
        a, n, m, v = notes[i]
        if notes[i + 1][2] != m:
            raise ValueError(f"tied to another note: {text[:40]}")
        notes[i] = (a, n + notes[i + 1][1], m, v)
        del notes[i + 1]
    return notes
