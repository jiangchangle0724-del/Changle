"""圣诞歌: the carols the site's radio plays from December 17 to Boxing Day (src/lib/carols.ts), arranged here.

Every tune is old enough to be anybody's: the youngest is from 1857. They are written, played and mixed in the studio
木头人蹦迪's songs were made in (../freeze_songs), with its orchestra (FluidR3, MIT) and drums; none needs Surge.
Each has a beginning and an end (the last bar rings out), so one can follow another. `calm`: for mornings and late nights.
"""
import os, sys, types

FREEZE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../freeze_songs")
sys.path.insert(0, FREEZE)
sys.modules.setdefault("surgepy", types.ModuleType("surgepy"))  # (its synthesizer isn't played here)

import numpy as np  # noqa: E402

import session, studio  # noqa: E402
from session import Session  # noqa: E402
from studio import arp, bassline, changes, comp, later, moved, tune  # noqa: E402

SONGS = {}


def song(id, zh, en, bpm, calm=False, **k):
    def keep(make):
        SONGS[id] = dict(id=id, zh=zh, en=en, bpm=bpm, calm=calm, make=make, **k)
        return make

    return keep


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


# ---------------------------------------------------------------- for a party


@song("wewish", "圣诞快乐歌", "We Wish You a Merry Christmas", 118)
def wewish(s: Session):
    """English, from the 1500s they say. In threes: two of its bars to one of ours"""
    s.track("lead", [("glock", -2), ("celesta", 0), ("piccolo", -9)], -17, verb=0.3, echo=0.06, cut=300, beats=2 / 3)
    s.track("horns", [("trumpet", 0), ("brass", -2)], -16.6, verb=0.24, cut=180)
    s.track("strings", [("strings", 0), ("strings2", -3)], -20, verb=0.34, cut=200, width=1.4)
    s.track("pizz", "pizz", -20, verb=0.24, cut=160, width=1.3)
    s.track("bass", [("upright", 0), ("tuba", -4)], -18.5, verb=0.08)
    s.track("choir", "aahs", -22, verb=0.4, cut=240, width=1.4)
    v = tune("G4t G4/t A4/t G4/t F#4/t E4t E4t E4t | A4t A4/t B4/t A4/t G4/t F#4t D4t D4t | B4t B4/t C5/t B4/t A4/t G4t E4t D4/t D4/t | E4t A4t F#4t G4-t D4t", 4)
    c = tune("G4t G4t G4t F#4-t F#4t | G4t F#4t E4t D4-t A4t | B4t A4t G4t D5t D4t D4/t D4/t | E4t A4t F#4t G4-t D4t", 4)
    pv, pc = changes("G C | A7 D | B7 Em | Am D G ."), changes("G D | A7 D | G D | Am D G .")
    pick = tune("D4t", None)
    lift = (v + later(c, 16))[:-1] + later(tune("E4t", None), 32 - 2 / 3)  # (into the last verse, a step higher)
    soft = {"sleigh": (-13, "3:x.x.x.x.x.x."), "triangle": (-22, "3:x.....x....."), "bd_soft": (-9, "3:x.....x.....")}
    full = {"kick": (-3, "3:x.....x....."), "snare_ac": (-15, "3:..o.o...o.o."), "sleigh": (-11, "3:x.x.x.x.x.x."), "tamb": (-20, "3:..x.x...x.x."), "shaker": (-23, "3:-o-o-o-o-o-o")}
    roll = {"kick": (-3, "3:x.....x....."), "snare_ac": (-13, "3:x.o.o.xoxxxx"), "sleigh": (-10, "3:x.x.x.xxxxxx")}
    # in: the bells alone, plucked strings under them
    a = sec(s, 5, soft)
    s.hit("chime", a, -19)
    s.put("lead", pick, a + 5 / 6)
    s.put("pizz", comp(pc, 1, "x...x...x...x...", low=55), a, 0.8)
    s.put("lead", moved(v, 12), a + 1)
    s.put("pizz", waltz(pv, 4, 55), a + 1)
    s.put("bass", waltz_bass(pv, 4), a + 1, 0.7)
    # good tidings
    b = sec(s, 4, full, last=roll)
    s.hit("cym_orch", b, -15)
    s.put("horns", c, b)
    s.put("lead", moved(c, 12), b, 0.7)
    s.put("pizz", waltz(pc, 4, 55), b)
    s.put("strings", comp(pc, 4, "x-------x-------", low=60), b, 0.8)
    s.put("bass", waltz_bass(pc, 4), b)
    # everybody
    for k, up in ((0, 0), (1, 2)):
        d = sec(s, 8, full, last=roll)
        s.hit("cym_orch", d, -13)
        s.hit("timp", d, -14)
        t = v + later(c, 16) if k else lift
        p = pv + [[x[0] + 16, *x[1:]] for x in pc]
        p = [[x[0], x[1], (x[2] + up) % 12, [(q + up) % 12 for q in x[3]]] for x in p]
        s.put("horns", moved(t, up), d)
        s.put("lead", moved(t, up + 12), d, 0.85)
        s.put("choir", comp(p, 8, "x-------x-------", low=60), d)
        s.put("strings", moved(t, up + 12) if k else comp(p, 8, "x-------x-------", low=64), d, 0.9)
        s.put("pizz", waltz(p, 8, 55), d, 0.8)
        s.put("bass", waltz_bass(p, 8), d)
    end(s, [("horns", ring("A4+C#5+E5+A5", 3), 0.9), ("lead", ring("A5+E6+A6", 3), 0.9), ("strings", ring("A3+E4+C#5+A5", 3), 0.9), ("bass", ring("A1+A2", 3), 1), ("choir", ring("A4+C#5+E5", 3), 0.9)], 2, [("cym_orch", -12), ("timp", -12), ("chime", -18)])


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


@song("deck", "装点厅堂", "Deck the Halls", 112, swing=0.22)
def deck(s: Session):
    """Welsh (Nos Galan, 1700s), in a dance hall of the 1930s"""
    s.track("clar", [("clarinet", 0), ("glock^12", -14)], -17, verb=0.18, echo=0.05, cut=200)
    s.track("horns", [("brass", 0), ("trumpet", -2)], -17, verb=0.2, cut=180, width=1.2)
    s.track("mute", "muttrumpet", -18, pan=0.2, verb=0.24, cut=240)
    s.track("piano", "bright", -20, pan=-0.2, verb=0.14, cut=140, width=1.2)
    s.track("gtr", "jazzgtr", -23, pan=0.3, verb=0.12, cut=200)
    s.track("bass", [("upright", 0), ("fingerbass", -8)], -17.5)
    s.track("vibes", "vibes", -21, pan=0.25, verb=0.3, cut=260)
    one = "C5/. Bb4// A4/ G4/ F4/ G4/ A4/ F4/ | G4// A4// Bb4// G4// A4/. G4// F4/ E4/ F4"
    t = tune(f"{one} | {one} | G4/. A4// Bb4/ G4/ A4/. Bb4// C5/ G4/ | A4// B4// C5/ D5// E5// F5/ E5/ D5/ C5 | C5/. Bb4// A4/ G4/ F4/ G4/ A4/ F4/ | D5// D5// D5// D5// C5/. Bb4// A4/ G4/ F4", 8)
    p = changes("F . Dm . | C7 F C7 F | F . Dm . | C7 F C7 F | C7 . F C | F Dm G7 C | F . Dm . | Bb F C7 F")
    kit = {"kick": (-3, "x...x...x...x..."), "claps": (-12, "....x.......x..."), "hat": (-18, "x..ox..ox..ox..o"), "sleigh": (-13, "x...x...x...x..."), "brush": (-19, "..o...o...o...o.")}
    brk = {"kick": (-3, "x...x...x......."), "snare_ac": (-13, "....x..o..xx.xxx"), "sleigh": (-11, "x...x...x.x.x.x.")}
    walk = lambda prog, bars: walking(prog, bars, 33)  # noqa: E731
    # in: the hall is empty: piano, bass, brushes
    a = sec(s, 2, {"brush": (-16, "..o...o...o...o."), "hat": (-18, "x..ox..ox..ox..o"), "bd_soft": (-10, "x.......x.......")})
    s.put("bass", walk(p[-4:] and changes("F . Dm . | Gm . C7 ."), 2), a)
    s.put("piano", comp(changes("F . Dm . | Gm . C7 ."), 2, "...x..x....x..x.", low=53), a)
    s.put("vibes", tune("r A5/ C6/ r F5 | r Bb5/ D6/ E6/ C6/ G5", 2), a)
    # the clarinet has it
    b = sec(s, 8, kit, last=brk)
    s.put("clar", moved(t, 12), b)
    s.put("bass", walk(p, 8), b)
    s.put("piano", comp(p, 8, "...x..x....x..x.", low=53), b)
    s.put("gtr", comp(p, 8, "x...x...x...x...", low=52, gate=0.5), b)
    # the band answers itself
    c = sec(s, 8, {**kit, "tamb": (-20, "..x...x...x...x.")}, last=brk)
    s.land(c, -3)
    fa = [n for n in t if (4 <= n[0] < 8) or (12 <= n[0] < 16) or (20 <= n[0] < 24) or (28 <= n[0] < 32)]
    deck_ = [n for n in t if n not in fa]
    s.put("mute", deck_, c)
    s.put("horns", fa, c)
    s.put("horns", moved(fa, -5), c, 0.55)
    s.put("clar", arp(p, 8, "..0.2.1...3.2.1.", low=72, vel=0.5), c, 0.7)
    s.put("bass", walk(p, 8), c)
    s.put("piano", comp(p, 8, "...x..x....x..x.", low=53), c)
    s.put("gtr", comp(p, 8, "x...x...x...x...", low=52, gate=0.5), c)
    # all of them, a step higher
    q = [[x[0], x[1], (x[2] + 2) % 12, [(m + 2) % 12 for m in x[3]]] for x in p]
    d = sec(s, 8, {**kit, "tamb": (-19, "..x...x...x...x."), "ride": (-22, "x..xx..xx..xx..x")}, last=brk)
    s.land(d)
    s.put("horns", moved(t, 2), d)
    s.put("clar", moved(t, 14), d, 0.85)
    s.put("vibes", moved(t, 14), d, 0.7)
    s.put("bass", walk(q, 8), d)
    s.put("piano", comp(q, 8, "x..x..x.x..x..x.", low=55), d)
    s.put("gtr", comp(q, 8, "x...x...x...x...", low=52, gate=0.5), d)
    end(s, [("horns", ring("G4+B4+D5+G5", 0.7), 1), ("clar", ring("G5+B5", 0.7), 1), ("piano", ring("G3+B3+D4+E4+G4", 2.5), 0.9), ("bass", ring("G1", 2.5), 1), ("vibes", ring("B5+E6+G6", 3), 0.9)], 1, [("crash", -14), ("kick", -5)])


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


@song("joyworld", "普世欢腾", "Joy to the World", 114)
def joyworld(s: Session):
    """Lowell Mason (1839), with everything the orchestra has"""
    s.track("horns", [("trumpet", 0), ("horn", -1), ("trombone", -4)], -16.6, verb=0.28, cut=160)
    s.track("bells", [("glock", 0), ("tubular", -8)], -20, verb=0.34, cut=300)
    s.track("strings", [("strings", 0), ("strings2", -2)], -18.5, verb=0.34, cut=200, width=1.4)
    s.track("choir", [("aahs", 0), ("oohs", -6)], -19.5, verb=0.42, cut=220, width=1.4)
    s.track("piano", "bright", -21, verb=0.2, duck=0.3, cut=160, width=1.2)
    s.track("bass", [("fingerbass", 0), ("cello", -6)], -17, duck=0.35)
    s.track("harp", "harp", -21, pan=-0.25, verb=0.34, cut=200)
    t = tune("D5 C#5/. B4// A4. G4/ | F#4 E4 D4. A4/ | B4. B4/ C#5. C#5/ | D5. D5/ D5/ C#5/ B4/ A4/ | A4/. G4// F#4/ D5/ D5/ C#5/ B4/ A4/ | A4/. G4// F#4/ F#4/ F#4/ F#4/ F#4/ F#4// G4// | A4. G4// F#4// E4/ E4/ E4/ E4// F#4// | G4. F#4// E4// D4/ D5 B4/ | A4/. G4// F#4/ G4/ F#4 E4 | D4--- ", 10)
    p = changes("D . . . | D A D . | G . A . | D . . . | D . . . | D . . . | D . A . | A7 . D G | D . A7 . | D . . .")
    four = {"kick": (-2, "x...x...x...x..."), "claps": (-10, "....x.......x..."), "ohat": (-19, "..x...x...x...x."), "sleigh": (-12, "x.x.x.x.x.x.x.x."), "shaker": (-23, "-.o.-.o.-.o.-.o.")}
    up = {"kick": (-2, "x...x...x......."), "snare_ac": (-11, "....x...o.o.xxxx"), "sleigh": (-10, "x.x.x.x.xxxxxxxx")}
    # in: a peal, the harp running up to the first note
    a = sec(s, 2, {"sleigh": (-13, "x...x...x...x...")})
    s.hit("chime", a, -18)
    s.put("bells", tune("D6 C#6/. B5// A5. G5/ | F#5 E5 D5-", 2), a)
    s.put("harp", arp(changes("D . . . | D A D ."), 2, "0123456789876543", low=50, vel=0.6), a)
    s.put("strings", comp(changes("D | A"), 2, "x---------------", low=57), a, 0.7)
    s.rise(a + 2, 4, -17)
    # brass and strings, half the drums
    b = sec(s, 10, {"kick": (-2, "x.......x......."), "snare_ac": (-14, "....x..o....x..."), "sleigh": (-12, "x.x.x.x.x.x.x.x."), "tamb": (-20, "..x...x...x...x.")}, last=up)
    s.hit("timp", b, -12)
    s.hit("cym_orch", b, -13)
    s.put("horns", t, b)
    s.put("strings", comp(p, 10, "x-------x-------", low=62), b)
    s.put("bass", bassline(p, 10, "r---5---r---5---", low=33), b)
    s.put("harp", arp(p, 10, "0.2.4.2.0.2.4.2.", low=62, vel=0.55), b, 0.8)
    # the dance
    c = sec(s, 10, four, last=up)
    s.land(c)
    s.put("horns", t, c)
    s.put("bells", moved(t, 12), c)
    s.put("choir", comp(p, 10, "x-------x-------", low=62), c)
    s.put("strings", moved(t, 12), c, 0.75)
    s.put("piano", comp(p, 10, "..x..x....x..x..", low=57), c)
    s.put("bass", bassline(p, 10, "..r...r...r...rr", low=33), c)
    # and once more from "heaven and nature sing"
    tail, ptail = [(n[0] - 20, *n[1:]) for n in t if n[0] >= 20], [[x[0] - 20, *x[1:]] for x in p if x[0] >= 20]
    d = sec(s, 5, four, last=None)
    s.hit("crash", d, -14)
    s.put("horns", moved(tail, 0), d)
    s.put("strings", moved(tail, 12), d)
    s.put("bells", moved(tail, 12), d)
    s.put("choir", comp(ptail, 5, "x-------x-------", low=62), d)
    s.put("piano", comp(ptail, 5, "..x..x....x..x..", low=57), d)
    s.put("bass", bassline(ptail, 5, "..r...r...r...rr", low=33), d)
    end(s, [("horns", ring("D4+F#4+A4+D5", 3), 1), ("strings", ring("D4+A4+F#5+D6", 3), 1), ("choir", ring("D4+F#4+A4+D5", 3), 1), ("bass", ring("D2", 3), 1), ("bells", ring("D6+A6", 3), 1)], 2, [("cym_orch", -11), ("timp", -11), ("boom", -14), ("chime", -19)])


@song("angels", "天使歌唱在高天", "Angels We Have Heard on High", 122)
def angels(s: Session):
    """French, from the 1700s (Les anges dans nos campagnes): the longest Gloria there is, over a house beat"""
    s.track("choir", [("aahs", 0), ("oohs", -4)], -17.4, verb=0.42, cut=200, width=1.4)
    s.track("piano", "bright", -18.5, verb=0.2, duck=0.35, cut=160, width=1.3)
    s.track("strings", [("strings2", 0), ("strings", -3)], -20, verb=0.34, duck=0.3, cut=220, width=1.5)
    s.track("lead", [("celesta^12", 0), ("glock", -5)], -19, verb=0.34, echo=0.16, cut=300)
    s.track("bass", [("fingerbass", 0)], -17, duck=0.4)
    s.track("harp", "harp", -22, pan=0.25, verb=0.3, cut=240)
    v = tune("A4 A4 A4 C5 | C5. Bb4/ A4- | A4 G4 A4 C5 | A4. G4/ F4-", 4)
    g = tune("C5- D5/ C5/ Bb4/ A4/ | Bb4- C5/ Bb4/ A4/ G4/ | A4- Bb4/ A4/ G4/ F4/ | G4. C4/ C4- | F4 G4 A4 Bb4 | A4- G4-", 6)
    g2 = tune("C5- D5/ C5/ Bb4/ A4/ | Bb4- C5/ Bb4/ A4/ G4/ | A4- Bb4/ A4/ G4/ F4/ | G4. C4/ C4- | F4 G4 A4 Bb4 | A4- G4- | F4--- | r---", 8)
    pv = changes("F . . . | F C7 F . | F C F . | F C7 F .")
    pg = changes("F . D7 . | Gm . C7 . | F . Bb . | C . . . | F C F Bb | F . C .")
    pg2 = changes("F . D7 . | Gm . C7 . | F . Bb . | C . . . | F C F Bb | F . C . | F . . . | F . . .")
    kit = {"kick": (-1.5, "x...x...x...x..."), "clap": (-9, "....x.......x..."), "ohat": (-17, "..x...x...x...x."), "hat": (-21, "x-o-x-o-x-o-x-oo"), "sleigh": (-13, "x.o.x.o.x.o.x.o.")}
    up = {"kick": (-1.5, "x...x...x......."), "snare": (-10, "........o.o.oxxx"), "sleigh": (-11, "x.x.x.x.xxxxxxxx"), "clap": (-9, "....x.......x...")}
    a = sec(s, 4, {"sleigh": (-14, "x...x...x...x..."), "bd_soft": (-9, "x.......x.......")})
    s.hit("chime", a, -20)
    s.put("lead", v, a)
    s.put("harp", arp(pv, 4, "0123454321234543", low=53, vel=0.55), a)
    s.put("strings", comp(pv, 4, "x-------x-------", low=57), a, 0.6)
    b = sec(s, 4, {"kick": (-1.5, "x...x...x...x..."), "sleigh": (-13, "x.o.x.o.x.o.x.o."), "hat": (-21, "x-o-x-o-x-o-x-oo")}, last=up)
    s.put("choir", v, b)
    s.put("piano", comp(pv, 4, "x..x..x...x..x..", low=57), b, 0.8)
    s.put("bass", bassline(pv, 4, "r-------r-------", low=29), b, 0.8)
    s.rise(b + 4, 4, -15)
    for k, (tune_, prog, n) in enumerate(((g, pg, 6), (g2, pg2, 8))):
        c = sec(s, n, kit, last=up if k == 0 else None)
        s.land(c, -k)
        s.put("choir", tune_, c)
        s.put("strings", moved(tune_, 12), c, 0.8)
        s.put("lead", tune_, c, 0.9)
        s.put("piano", comp(prog, n, "x..x..x...x..x..", low=57), c)
        s.put("bass", bassline(prog, n, "..r...r...r...ro", low=29), c)
    # the verse again over the beat, and out on the Gloria
    d = sec(s, 4, kit, last=up)
    s.put("lead", moved(v, 0), d)
    s.put("strings", moved(v, 12), d, 0.7)
    s.put("piano", comp(pv, 4, "x..x..x...x..x..", low=57), d)
    s.put("bass", bassline(pv, 4, "..r...r...r...ro", low=29), d)
    e = sec(s, 6, {**kit, "claps": (-13, "....x.......x..."), "tamb": (-20, "..x...x...x...x.")})
    s.land(e)
    for name, up_, gain in (("choir", 0, 1), ("choir", -5, 0.5), ("strings", 12, 0.9), ("lead", 0, 1)):
        s.put(name, moved(g, up_) if up_ != -5 else [], e, gain)
    s.put("piano", comp(pg, 6, "x..x..x...x..x..", low=57), e)
    s.put("bass", bassline(pg, 6, "..r...r...r...ro", low=29), e)
    end(s, [("choir", ring("F4+A4+C5+F5", 3.5), 1), ("strings", ring("F3+C4+A4+F5", 3.5), 1), ("piano", ring("F2+F3+A3+C4+F4", 3.5), 1), ("bass", ring("F1", 3.5), 1), ("lead", ring("F5+C6", 3), 1)], 2, [("crash", -13), ("boom", -13), ("chime", -19)])


@song("jolly", "圣尼古拉老爷爷", "Jolly Old Saint Nicholas", 104, swing=0.1)
def jolly(s: Session):
    """American, 1860s, off to the islands for the winter"""
    s.track("steel", "steeldrum", -16.8, verb=0.24, echo=0.1, cut=240)
    s.track("mar", "marimba", -18.5, pan=-0.2, verb=0.18, cut=180, width=1.3)
    s.track("whist", [("piccolo", 0), ("flute^12", -3)], -19.5, pan=0.15, verb=0.26, cut=300)
    s.track("uke", "nylon^12", -20.5, pan=0.28, verb=0.12, cut=260)
    s.track("bass", "fingerbass", -16.8)
    s.track("horns", [("brass", 0), ("trombone", -5)], -19, verb=0.2, cut=180)
    h1 = "B4/ B4/ B4/ B4/ A4/ A4/ A4 | G4/ G4/ G4/ G4/ B4- | E4/ E4/ E4/ E4/ D4/ D4/ G4 | "
    t = tune(h1 + "A4/ G4/ A4/ B4/ A4- | " + h1 + "A4/ G4/ A4/ B4/ G4-", 8)
    p = changes("G . D . | Em . B7 . | C . G . | A7 . D . | G . D . | Em . B7 . | C . G . | D7 . G .")
    kit = {"kick": (-3, "x.....x.x.....x."), "rim": (-14, "...x..x....x..x."), "conga_lo": (-13, "......x.......x."), "conga_op": (-14, "..x.......x....."), "shaker": (-18, "x-o-x-o-x-o-x-o-"), "sleigh": (-14, "x...x...x...x...")}
    brk = {"kick": (-3, "x.....x.x......."), "tom1": (-9, "........x.x....."), "tom2": (-9, "...........x.x.."), "sleigh": (-11, "x...x...x.x.xxxx")}
    skank = "..x...x...x...x."
    a = sec(s, 2, {"shaker": (-18, "x-o-x-o-x-o-x-o-"), "sleigh": (-14, "x...x...x...x..."), "conga_op": (-14, "..x.......x.....")})
    s.put("mar", arp(changes("G . D . | C . D7 ."), 2, "0.2.1.2.0.2.1.3.", low=60, vel=0.7), a)
    s.put("bass", bassline(changes("G . D . | C . D7 ."), 2, "r..r..5.r..r..5.", low=31), a)
    b = sec(s, 8, kit, last=brk)
    s.put("steel", moved(t, 12), b)
    s.put("uke", comp(p, 8, skank, low=55, gate=0.6), b)
    s.put("bass", bassline(p, 8, "r..r..5.r..r..5.", low=31), b)
    s.put("mar", arp(p, 8, "0.2.1.2.0.2.1.3.", low=60, vel=0.6), b, 0.7)
    c = sec(s, 8, {**kit, "cowbell": (-21, "x...x...x...x...")}, last=brk)
    s.land(c, -4)
    s.put("whist", moved(t, 12), c)
    s.put("horns", comp(p, 8, "......x.......xx", low=59, gate=0.7), c)
    s.put("steel", arp(p, 8, "3...2.1...2.3.2.", low=67, vel=0.6), c, 0.8)
    s.put("uke", comp(p, 8, skank, low=55, gate=0.6), c)
    s.put("bass", bassline(p, 8, "r..r..5.r..r..5.", low=31), c)
    d = sec(s, 8, {**kit, "clap": (-13, "....x.......x..."), "tamb": (-20, "..x...x...x...x.")}, last=brk)
    s.land(d, -2)
    s.put("steel", moved(t, 12), d)
    s.put("whist", moved(t, 16) and moved(t, 12), d, 0.7)
    s.put("horns", comp(p, 8, "x-----x---------", low=59), d, 0.9)
    s.put("mar", arp(p, 8, "0.2.1.2.0.2.1.3.", low=60, vel=0.7), d)
    s.put("uke", comp(p, 8, skank, low=55, gate=0.6), d)
    s.put("bass", bassline(p, 8, "r..r..5.r..r..5.", low=31), d)
    end(s, [("steel", ring("G5+B5+D6", 1), 1), ("mar", ring("G4+B4+D5+G5", 1), 1), ("horns", ring("G4+B4+D5", 0.5), 1), ("bass", ring("G1", 1), 1), ("uke", ring("G4+B4+D5+G5", 1), 1)], 1, [("crash", -16), ("kick", -5)])


# ---------------------------------------------------------------- for a morning, or late at night


@song("silent", "平安夜", "Silent Night", 50, calm=True)
def silent(s: Session):
    """Franz Gruber (1818): a music box, a harp, a few strings, snow outside"""
    s.track("box", [("musicbox", 0), ("celesta", -3)], -18, verb=0.5, echo=0.05, cut=260, beats=1 / 3, long=2.6)
    s.track("harp", [("harp", 0), ("nylon", -6)], -21, pan=-0.15, verb=0.4, cut=120, long=2.4)
    s.track("strings", [("strings2", 0), ("strings", -4)], -22, verb=0.5, cut=150, width=1.5, long=2.8)
    s.track("cello", "cello", -21, pan=0.12, verb=0.36, cut=80, long=2.4)
    s.track("choir", "oohs", -21.5, verb=0.55, cut=220, width=1.4, long=2.8)
    s.track("ep", "vibes", -23, pan=0.2, verb=0.45, cut=240, long=2.6)
    t = tune("G4/ A4//t G4/t E4 G4/ A4//t G4/t E4 | D5t D5/t B4 C5t C5/t G4 | A4t A4/t C5/ B4//t A4/t G4/ A4//t G4/t E4 | A4t A4/t C5/ B4//t A4/t G4/ A4//t G4/t E4 | D5t D5/t F5/ D5//t B4/t C5 E5 | C5/ G4//t E4/t G4/ F4//t D4/t C4-", 6)
    p = changes("C | G7 C | F C | F C | G7 C | C G7 C .")
    up = lambda n: n  # noqa: E731
    six = "3:0"
    a = sec(s, 1, {"sleigh": (-24, "3:x.....x.....")})
    s.hit("chime", a, -24)
    s.put("harp", trip(changes("C | C"), 1, (0, 2, 4, 5, 4, 2), 48), a)
    b = sec(s, 6, {"sleigh": (-25, "3:x.....x.....")})
    s.put("box", moved(t, 12), b)
    s.put("harp", trip(p, 6, (0, 2, 4, 5, 4, 2), 48), b)
    s.put("strings", comp(p, 6, "x-------x-------", low=55), b, 0.55)
    s.put("cello", slow_bass(p, 6, 36), b, 0.6)
    c = sec(s, 6, {"sleigh": (-24, "3:x..o..x..o.."), "swirl": (-27, "3:x.....x.....")})
    s.put("choir", t, c)
    s.put("choir", third(t, "C"), c, 0.6)
    s.put("box", [n for n in moved(t, 24) if n[0] % 1 < 0.01], c, 0.5)
    s.put("strings", comp(p, 6, "x-------x-------", low=60), c)
    s.put("harp", trip(p, 6, (0, 2, 4, 6, 4, 2), 48), c)
    s.put("cello", slow_bass(p, 6, 36), c)
    s.put("ep", comp(p, 6, "x-------x-------", low=67), c, 0.5)
    end(s, [("box", tune("C6t C6/t G6 C7-", 1), 0.7), ("harp", trip(changes("C"), 1, (0, 2, 4, 6, 8, 9), 48)[:6], 1), ("strings", ring("C4+G4+E5", 3.4), 0.8), ("cello", ring("C2+G2", 3.4), 0.7), ("choir", ring("C4+E4+G4", 3.2), 0.6)], 1, [("chime", -25)])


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


SCALE = {"C": (0, 2, 4, 5, 7, 9, 11), "F": (5, 7, 9, 10, 0, 2, 4), "D": (2, 4, 6, 7, 9, 11, 1), "G": (7, 9, 11, 0, 2, 4, 6)}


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


@song("tannenbaum", "圣诞树", "O Christmas Tree", 78, calm=True)
def tannenbaum(s: Session):
    """German (O Tannenbaum, 1824), a trio playing it in a corner of the bar"""
    s.track("vibes", [("vibes", 0), ("celesta", -10)], -18, pan=0.12, verb=0.3, cut=200, long=1.9)
    s.track("piano", "piano", -18.5, pan=-0.16, verb=0.2, cut=100, width=1.2)
    s.track("bass", "upright", -17.5, verb=0.06)
    s.track("strings", "strings2", -25, verb=0.4, cut=240, width=1.5, long=2.4)
    line = "F4/ F4//t F4t G4t A4/ A4//t A4 A4/t | G4/t A4/t Bb4t E4t G4t F4t"
    t = tune(f"{line} C4t | {line} r/t C5/t | C5/t A4/t D5 C5/t C5/t Bb4/t Bb4 Bb4/t | Bb4/t G4/t C5 Bb4/t Bb4/t A4/t A4t C4t | F4/ F4//t F4t G4t A4/ A4//t A4 A4/t | G4/t A4/t Bb4t E4t G4t F4-t", 8)
    p = changes("Fmaj7 . F6 D7 | Gm7 C7 F6 C7 | Fmaj7 . F6 D7 | Gm7 C7 F6 . | Fmaj7 . Gm7 C7 | C7 . Fmaj7 C7 | Fmaj7 . F6 D7 | Gm7 C7 F6 .")
    pt = changes("Fmaj7 . F6 . | Gm7 . C7 .")
    brushes = {"swirl": (-17, "3:x..x..x..x.."), "brush": (-17, "3:..o.o...o.o."), "ride_soft": (-20, "3:x.oo.ox.oo.o"), "foot": (-22, "3:..x.....x..."), "bd_soft": (-15, "3:x.....x.....")}
    more = {**brushes, "sleigh": (-22, "3:x.....x.....")}
    comp3 = lambda prog, bars, low, vel=0.55: [(i * 2 + k, 0.55, m, vel) for i in range(int(bars * 2)) for k in ((2 / 3, 5 / 3) if i % 2 else (1 / 3, 4 / 3)) for m in studio.voiced(studio.at_chord(prog, i * 2 + k)[3], low)]  # noqa: E731
    a = sec(s, 2, brushes)
    s.put("piano", comp3(pt, 2, 53), a)
    s.put("bass", waltz_walk(pt, 2, 34), a)
    s.put("piano", tune("r r/t C4t", None), a + 1.5)
    b = sec(s, 8, brushes)
    s.put("piano", t, b)
    s.put("piano", moved(t, 12), b, 0.5)
    s.put("piano", comp3(p, 8, 52, 0.4), b, 0.9)
    s.put("bass", waltz_walk(p, 8, 34), b)
    c = sec(s, 8, more)
    s.put("vibes", moved(t, 12), c)
    s.put("piano", comp3(p, 8, 53), c)
    s.put("bass", waltz_walk(p, 8, 34), c)
    s.put("strings", comp(p, 8, "x-------x-------", low=60), c)
    end(s, [("vibes", tune("A5/t C6/t E6/t G6-", None), 0.8), ("piano", ring("F2+C3+A3+E4+G4", 3), 0.8), ("bass", ring("F1", 3), 0.9), ("strings", ring("C4+A4+E5", 3), 0.8)], 1, [("ride_soft", -16), ("chime", -25)])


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


@song("noel", "牧人闻信", "The First Noel", 62, calm=True)
def noel(s: Session):
    """Cornish, printed in 1823: a guitar by the fire, then the room joins in"""
    s.track("gtr", [("nylon", 0), ("steel", -7)], -18.5, pan=-0.12, verb=0.26, cut=90, width=1.2, long=2.0)
    s.track("flute", [("flute", 0), ("oboe", -9)], -18, pan=0.12, verb=0.36, cut=220, long=2.2)
    s.track("strings", [("strings", 0), ("strings2", -3)], -20.5, verb=0.44, cut=160, width=1.5, long=2.6)
    s.track("cello", "cello", -21, pan=0.1, verb=0.3, cut=80, long=2.2)
    s.track("cel", "celesta", -22, verb=0.4, cut=300, long=2.4)
    s.track("choir", "aahs", -23, verb=0.5, cut=220, width=1.4, long=2.6)
    v = tune("D4 E4/t F#4/t G4/t A4-t B4/t C#5/t | D5t C#5t B4t A4-t B4/t C#5/t | D5t C#5t B4t A4t B4t C#5t | D5t A4t G4t F#4-t F#4/t E4/t", 4)
    r = tune("D4 E4/t F#4/t G4/t A4-t D5/t C#5/t | B4-t B4t A4- | D5t C#5t B4t A4t B4t C#5t | D5t A4t G4t F#4-", 4)
    pv = changes("D A | G D | G D | D A7 D .")
    pr = changes("Bm F#m | G D | Bm F#m | G A7 D .")
    a = sec(s, 1)
    s.put("gtr", trip(changes("D"), 1, (0, 2, 4, 5, 4, 2), 50), a)
    s.put("flute", tune("F#4/t E4/t", None), a + 10 / 12)
    b = sec(s, 4, {"sleigh": (-26, "3:x.....x.....")})
    s.put("flute", v, b)
    s.put("gtr", trip(pv, 4, (0, 2, 4, 5, 4, 2), 45), b)
    s.put("cello", slow_bass(pv, 4, 38), b, 0.6)
    c = sec(s, 4, {"sleigh": (-24, "3:x.....x....."), "swirl": (-26, "3:x.....x.....")})
    s.put("strings", moved(r, 12), c)
    s.put("strings", comp(pr, 4, "x-------x-------", low=57), c, 0.6)
    s.put("gtr", trip(pr, 4, (0, 2, 4, 5, 4, 2), 45), c)
    s.put("cello", slow_bass(pr, 4, 38), c)
    s.put("cel", moved(r, 12), c, 0.7)
    s.put("flute", tune("F#4/t E4/t", None), c + 3 + 10 / 12, 0.8)
    d = sec(s, 4, {"sleigh": (-24, "3:x..o..x..o.."), "swirl": (-25, "3:x.....x.....")})
    s.put("flute", v, d)
    s.put("cel", [(x[0], x[1], x[2] + 12, x[3]) for x in third(v, "D", 2)], d, 0.5)
    s.put("strings", comp(pv, 4, "x-------x-------", low=62), d)
    s.put("gtr", trip(pv, 4, (0, 2, 4, 6, 4, 2), 45), d)
    s.put("cello", slow_bass(pv, 4, 38), d)
    e = sec(s, 4, {"sleigh": (-22, "3:x.x.x.x.x.x."), "swirl": (-25, "3:x.....x....."), "bd_soft": (-16, "3:x.....x.....")})
    s.hit("chime", e, -25)
    s.put("choir", r, e)
    s.put("choir", third(r, "D"), e, 0.7)
    s.put("strings", moved(r, 12), e)
    s.put("flute", moved(third(r, "D", 2), 0), e, 0.6)
    s.put("gtr", trip(pr, 4, (0, 2, 4, 6, 4, 2), 45), e)
    s.put("cello", slow_bass(pr, 4, 38), e)
    end(s, [("gtr", ring("D3+A3+D4+F#4+A4", 3.4), 0.8), ("strings", ring("D4+A4+F#5", 3.4), 0.8), ("cello", ring("D2", 3.4), 0.7), ("cel", tune("D6/t F#6/t A6-", None), 0.6), ("choir", ring("D4+F#4+A4", 3.2), 0.7)], 1, [("chime", -26)])


@song("godrest", "天赐欢乐", "God Rest Ye Merry, Gentlemen", 92, calm=True, swing=0.3)
def godrest(s: Session):
    """English, 1700s and in a minor key: a small band after midnight"""
    s.track("mute", [("muttrumpet", 0)], -18, pan=0.14, verb=0.32, echo=0.08, cut=240, long=1.9)
    s.track("clar", "clarinet", -18.5, pan=-0.12, verb=0.28, cut=180, long=1.8)
    s.track("vibes", "vibes", -21, pan=0.25, verb=0.34, cut=220, long=2.0)
    s.track("piano", "piano", -20, pan=-0.22, verb=0.18, cut=110, width=1.2)
    s.track("bass", "upright", -16.8, verb=0.05)
    s.track("strings", "strings2", -25, verb=0.4, cut=240, width=1.5, long=2.4)
    a1 = "E4/ B4/ B4/ A4/ G4/ F#4/ E4/ D4/ | E4/ F#4/ G4/ A4/ B4. "
    t = tune("E4/ B4/ B4/ A4/ G4/ F#4/ E4/ D4/ | E4/ F#4/ G4/ A4/ B4. E4/ | E4/ B4/ B4/ A4/ G4/ F#4/ E4/ D4/ | E4/ F#4/ G4/ A4/ B4. B4/ | C5/ A4/ B4/ C5/ D5/ E5/ B4/ A4/ | G4/ E4/ F#4/ G4/ A4 G4/ A4/ | B4 C5/ B4/ B4/ A4/ G4/ F#4/ | E4 G4// F#4// E4/ A4 G4/ A4/ | B4/ C5/ D5/ E5/ B4/ A4/ G4/ F#4/ | E4--- ", 10)
    del a1
    p = changes("Em . . . | C . B7 . | Em . . . | C . B7 . | Am . G . | C . D . | G . Em B7 | C . D . | G . B7 . | Em . . .")
    groove = {"kick_deep": (-6, "x......x..x....."), "brush_slap": (-13, "....x.......x..."), "ride_soft": (-19, "x..xx..xx..xx..x"), "foot": (-22, "....x.......x..."), "brush": (-22, "..o...o...o...o.")}
    a = sec(s, 2, {"ride_soft": (-19, "x..xx..xx..xx..x"), "foot": (-21, "....x.......x...")})
    q = changes("Em . . . | C . B7 .")
    s.put("bass", walking(q, 2, 28), a)
    s.put("piano", comp(q, 2, "......x....x....", low=52), a, 0.8)
    s.put("mute", tune("E4/", None), a + 1 + 7 / 8, 0.8)
    b = sec(s, 10, groove)
    s.put("mute", t, b)
    s.put("bass", walking(p, 10, 28), b)
    s.put("piano", comp(p, 10, "...x..x....x....", low=52), b, 0.8)
    s.put("strings", comp(p, 10, "x-------x-------", low=59), b, 0.6)
    c = sec(s, 10, {**groove, "sleigh": (-21, "x...x...x...x...")})
    s.put("clar", moved(t, 0), c)
    s.put("vibes", moved(third(t, "G", 2), 0), c, 0.7)
    s.put("bass", walking(p, 10, 28), c)
    s.put("piano", comp(p, 10, "...x..x....x....", low=52), c, 0.8)
    s.put("strings", comp(p, 10, "x-------x-------", low=59), c)
    s.put("mute", tune("r r r B4/ E5/ | r r r r | r r r r | r r r r", None), c + 8, 0.5)
    end(s, [("vibes", tune("E5/t B5/t F#6-.", None), 0.8), ("piano", ring("E2+B2+G3+D4+F#4", 3), 0.7), ("bass", ring("E1", 3), 0.9), ("strings", ring("B3+G4+F#5", 3), 0.8)], 1, [("ride_soft", -15)])
