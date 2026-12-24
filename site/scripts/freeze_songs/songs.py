"""The songs: what each one plays, bar by bar.

The old tunes are nobody's any more (their composers died before 1950, the folk ones have none), and
every note of them was checked against a score; the arrangements, and the tunes marked "ours", were
written here. A round starts at the top of a section, whichever comes next, and most rounds last five
to ten bars: so every section opens on its tune, with nothing to wait through.
"""
from session import Session
from studio import arp, bassline, changes, comp, later, moved, tune

SONGS = {}


def song(id, zh, en, bpm, kind, **k):
    def keep(make):
        SONGS[id] = dict(id=id, zh=zh, en=en, bpm=bpm, kind=kind, make=make, **k)
        return make

    return keep


FOUR = "x...x...x...x..."
BACK = "....x.......x..."
OFF = "..x...x...x...x."


def house(kick="kick", **more):
    """four on the floor"""
    return {kick: (-1, FOUR), "clap": (-7.5, BACK), "ohat": (-15, OFF), "hat": (-19, "x-o-x-o-x-o-x-oo"), "shaker": (-22, "-.o.-.o.-.o.-.o."), **more}


def fill(kit, kick=None, roll="........o.o.oxxx", snare="snare"):
    """the bar before something new: the kick lets go, a snare runs up to it"""
    k = next(x for x in kit if x.startswith("kick"))
    return {**kit, k: (kit[k][0], kick or "x...x...x......."), snare: (-9, roll)}


def part(s, kit, bars, last=None, land=True, start=True):
    """a section with its drums, the last bar a fill; gives back the bar it starts on"""
    a = s.section(bars, start=start)
    s.drums(kit, a, bars - 1)
    s.drums(last or fill(kit), a + bars - 1, 1)
    if land:
        s.land(a)
    return a


def twice(notes, beats):
    return notes + later(notes, beats)


# ---------------------------------------------------------------- tunes everybody can hum


@song("turkish", "土耳其进行曲", "Turkish March", 128, "classic")
def turkish(s: Session):
    """Mozart, K. 331 (1784), as big-room electro"""
    s.track("lead", [("mega", 0), ("remains", -2)], -16.6, verb=0.16, echo=0.12, cut=260)
    s.track("march", [("ring", 0), ("mega", -2)], -16.4, verb=0.2, echo=0.1, cut=240)
    s.track("stab", "stab", -20.5, verb=0.18, duck=0.55, cut=200, width=1.3)
    s.track("saws", "saws", -21, verb=0.2, duck=0.6, cut=220, width=1.4)
    s.track("bass", "bass", -17.5, duck=0.45)
    s.track("bell", "glock", -24, pan=0.3, verb=0.3)
    a1 = tune("C5/ r/ D5// C5// B4// C5// E5/ r/ F5// E5// D#5// E5// | B5// A5// G#5// A5// B5// A5// G#5// A5// C6 A5/ C6/ | B5/ A5/ G5/ A5/ B5/ A5/ G5/ A5/ | B5/ A5/ G5/ F#5/ E5 B4// A4// G#4// A4//", 4)
    a2 = tune("C5/ r/ D5// C5// B4// C5// E5/ r/ F5// E5// D#5// E5// | B5// A5// G#5// A5// B5// A5// G#5// A5// C6 A5/ B5/ | C6/ B5/ A5/ G#5/ A5/ E5/ F5/ D5/ | C5 B4/. A4/// B4/// A4 A5/ B5/", 4)
    b = tune("C#6 A5/ B5/ C#6/ B5/ A5/ G#5/ | F#5/ G#5/ A5/ B5/ G#5/ E5/ A5/ B5/ | C#6 A5/ B5/ C#6/ B5/ A5/ G#5/ | F#5/ B5/ G#5/ E5/ A5 A5/ B5/", 4)
    c = tune("A5// B5// A5// G#5// F#5// A5// G#5// F#5// F5// F#5// G#5// F5// C#5// D#5// F5// C#5// | F#5// F5// F#5// G#5// A5// G#5// A5// B5// C#6// C6// C#6// C6// C#6// D6// C#6// B5// | A5// B5// A5// G#5// F#5// A5// G#5// F#5// E5// F#5// G#5// E5// C#5// D#5// E5// C#5// | D#5// E5// F#5// D#5// C5// C#5// D#5// C5// C#5 C#6// D6// C#6// B5//", 4)
    c2 = tune("A5// B5// A5// G#5// F#5// A5// G#5// F#5// F5// F#5// G#5// F5// C#5// D#5// F5// C#5// | F#5// F5// F#5// G#5// A5// G#5// A5// B5// C#6// C6// C#6// C6// C#6// C6// C#6// A#5// | D6// C#6// D6// C#6// D6// C#6// D6// C#6// D6// C#6// B5// A5// G#5// A5// B5// G#5// | A5// B5// C#6// F#5// F5// F#5// G#5// F5// F#5 B4// A4// G#4// A4//", 4)
    pa = changes("Am | Am | Em | B7 Em | Am | Am F | Am/E Dm | Am/E Am")
    pb = changes("A | D E | A | D E A . | A | D E | A | D E A .")
    pc = changes("F#m C#/G# | F#m C#/F | F#m C#m/G# | G# C#m | F#m C#/G# | F#m C#7 | Bm Bm/D | F#m/C# F#m")
    kit = house()
    # in: one bar of drums, and the four little notes everybody knows
    i = s.section(1)
    s.drums({"kick": (-1, "x...x...x......."), "snare": (-9, "........--oo..xx"), "clap": (-9, "............x...")}, i, 1)
    s.put("lead", tune("B4// A4// G#4// A4//"), i + 0.75)
    s.land(i)
    a = part(s, kit, 8, start=False)
    s.put("lead", a1 + later(a2, 16), a)
    s.put("stab", comp(pa, 8, OFF, low=57), a)
    s.put("bass", bassline(pa, 8, "..r...r...r...ro"), a)
    s.rise(a + 8)
    # the march, everyone together
    m = part(s, {**kit, "ride": (-20, OFF)}, 8, {**kit, "kick": (-1, "x...x...x...x.x."), "snare": (-10, "............xxxx")})
    s.put("march", b + later(b[:-2], 16), m)
    s.put("bell", moved(b + later(b[:-2], 16), 12), m, 0.8)
    s.put("saws", comp(pb, 8, "x--x--x-x--x--x-", low=57), m)
    s.put("bass", bassline(pb, 8, "r-r-r-rorr5-rro-"), m)
    # the running part
    r = part(s, {"kick": (-1, "x.....x...x.....x..x..x...x....."), "snare": (-6, BACK), "hat": (-17, "x-x-x-x-x-x-x-xx"), "ohat": (-17, "..............x."), "shaker": (-20, "-o-o-o-o-o-o-o-o")}, 8, {"kick": (-1, FOUR), "snare": (-8, "o.o.o.o.xxxxxxxx")})
    s.put("lead", c + later(c2, 16), r)
    s.put("bass", bassline(pc, 8, "r--r--r---r-r---", low=30), r)
    s.put("saws", comp(pc, 8, "x---------------", low=54, vel=0.6), r, 0.7)
    s.put("stab", comp(pc, 8, "......x.....x...", low=54), r)
    s.rise(r + 8, 8)
    # and home, the lot
    z = part(s, {**kit, "ride": (-20, OFF), "tamb": (-20, BACK)}, 8, {**kit, "kick": (-1, "x...x..........."), "snare": (-10, "....x.x.xxxxxxxx")})
    s.put("lead", a1 + later(a2[:-2], 16), z)
    s.put("march", moved(a1 + later(a2[:-2], 16), 12), z, 0.7)
    s.put("saws", comp(pa, 8, "x--x--x-x--x--x-", low=57), z)
    s.put("bass", bassline(pa, 8, "r-rrr-rrr-rrr-ro"), z)


@song("cancan", "康康舞", "Can-can", 148, "classic")
def cancan(s: Session):
    """Offenbach's galop from Orpheus (1858), as fast as legs go"""
    s.track("lead", [("mega", 0), ("sax", -3), ("xylo^12", -8)], -16.2, verb=0.16, echo=0.08, cut=260)
    s.track("tune2", [("nice", 0), ("poly", -2)], -16.6, verb=0.18, echo=0.08, cut=260)
    s.track("oompah", [("stab", 0), ("banjo", -4)], -20, duck=0.3, cut=220, width=1.3, verb=0.1)
    s.track("tuba", [("bass", 0), ("tuba", -5)], -17, duck=0.35)
    s.track("saws", "saws", -23, duck=0.55, cut=240, width=1.4, verb=0.15)
    a = tune("C5- D5/ F5/ E5/ D5/ | G5 G5 G5/ A5/ E5/ F5/ | D5 D5 D5/ F5/ E5/ D5/ | C5/ C6/ B5/ A5/ G5/ F5/ E5/ D5/", 4)
    a2 = tune("C5- D5/ F5/ E5/ D5/ | G5 G5 G5/ A5/ E5/ F5/ | D5 D5 D5/ F5/ E5/ D5/ | C5/ G5/ D5/ E5/ C5 r", 4)
    b = tune("E5 C5 A4 G4 | G5/ D5/ E5/ F5/ E5/ D5/ C5 | E5 C5 A4 G4 | F#4/ G4/ A4/ B4/ D5/ C5/ C5", 4)
    pa = changes("C G | C | G | C G")
    pb = changes("C F | G C | C F | G C")
    kit = house("kick_hard", **{"kick_hard": (-1, FOUR), "tamb": (-18, OFF), "snare_mar": (-15, "..x...x...x...xx")})
    x = part(s, kit, 8)
    s.put("lead", a + later(a2, 16), x)
    s.put("oompah", twice(comp(pa, 4, OFF, low=60), 16), x)
    s.put("tuba", twice(bassline(pa, 4, "r...5...r...5..."), 16), x)
    y = part(s, {**kit, "cowbell": (-18, "x...x...x...x...")}, 8)
    s.put("tune2", moved(twice(b, 16), 0), y)
    s.put("lead", moved(later([n for n in b if n[0] % 8 >= 4], 16), 12), y, 0.8)
    s.put("oompah", twice(comp(pb, 4, OFF, low=60), 16), y)
    s.put("tuba", twice(bassline(pb, 4, "r.r.5.5.r.r.5.5."), 16), y)
    s.rise(y + 8, 8)
    # legs higher
    z = part(s, {**kit, "ride": (-19, OFF), "claps": (-10, BACK)}, 8, fill(kit, roll="x.x.x.x.xxxxxxxx"))
    s.put("lead", moved(a + later(a2, 16), 0) + moved(a + later(a2, 16), 12), z)
    s.put("saws", twice(comp(pa, 4, "x-.x-.x-x-.x-.x-", low=60), 16), z)
    s.put("oompah", twice(comp(pa, 4, OFF, low=60), 16), z)
    s.put("tuba", twice(bassline(pa, 4, "r.rro.ror.rro.ro"), 16), z)


@song("king", "山魔王的宫殿", "Mountain King", 132, "classic")
def king(s: Session):
    """Grieg, Peer Gynt (1875): tiptoe, then run"""
    s.track("tiptoe", [("xylo^12", 0), ("nice", -2), ("pizz", -4)], -17, verb=0.3, echo=0.12, cut=120)
    s.track("lead", [("boss", 0), ("ring", -1)], -15.6, verb=0.16, cut=240)
    s.track("low", [("bass", 0)], -16.5, duck=0.4)
    s.track("stab", [("stab", 0), ("hit", -5)], -18.5, verb=0.22, duck=0.35, cut=180, width=1.3)
    s.track("choir", [("aahs", 0), ("pad", -5)], -20.5, verb=0.35, duck=0.5, cut=240, width=1.4)
    a = tune("B4/ C#5/ D5/ E5/ F#5/ D5/ F#5 | F5/ C#5/ F5 E5/ C5/ E5 | B4/ C#5/ D5/ E5/ F#5/ D5/ F#5/ B5/ | A5/ F#5/ D5/ F#5/ A5 r", 4)
    b = tune("F#5/ G#5/ A#5/ B5/ C#6/ A#5/ C#6 | D6/ A#5/ D6 C#6/ A#5/ C#6 | F#5/ G#5/ A#5/ B5/ C#6/ A#5/ C#6 | D6/ A#5/ D6 C#6/ A#5/ C#6", 4)
    pa = changes("Bm | Bdim C | Bm | D")
    pb = changes("F# | F# | F# | F#")
    sneak = {"kick_deep": (-2, "x.......x......."), "rim": (-15, "....x.......x..."), "hat_tight": (-18, "..x...x...x...xo"), "wood_lo": (-17, "x...x...x...x...")}
    x = part(s, sneak, 8, {**sneak, "snare": (-13, "............--oo")}, land=False)
    s.hit("taiko_lo", x, -8)
    s.put("tiptoe", moved(a, -12) + later(moved(a, 0), 16), x)
    s.put("low", twice(bassline(pa, 4, "r.......5.......", gate=0.35), 16), x, 0.8)
    y = part(s, {"kick": (-1, FOUR), "hat": (-17, "..x...x...x...x."), "clap": (-10, BACK), "taiko": (-13, "x.....x.....x...")}, 8, {"kick": (-1, "x.x.x.x.x.x.x.x."), "snare": (-9, "x.x.x.x.xxxxxxxx")})
    s.put("tiptoe", twice(moved(b, -12), 16), y)
    s.put("lead", later(moved(b, -12), 16), y, 0.8)
    s.put("low", twice(bassline(pb, 4, "r.r.r.r.r.r.r.r.", low=30), 16), y)
    s.put("choir", twice(comp(pb, 4, "x---------------", low=54), 16), y, 0.7)
    s.rise(y + 8, 16, -13)
    kit = house("kick_hard", ride=(-19, OFF), taiko=(-13, "x.......x...x..."))
    z = part(s, kit, 8)
    s.put("lead", twice(a, 16), z)
    s.put("tiptoe", twice(moved(a, 0), 16), z, 0.8)
    s.put("stab", twice(comp(pa, 4, "x..x..x...x..x..", low=54), 16), z)
    s.put("low", twice(bassline(pa, 4, "r.rr.rr.r.rr.rro"), 16), z)
    s.put("choir", twice(comp(pa, 4, "x-------x-------", low=59), 16), z)
    w = part(s, kit, 8, {"kick_hard": (-1, "x.x.x.x.xxxxxxxx"), "snare": (-9, "x.x.x.x.xxxxxxxx")})
    s.put("lead", twice(moved(b, 0), 16), w)
    s.put("stab", twice(comp(pb, 4, "x..x..x.x..x..x.", low=54), 16), w)
    s.put("low", twice(bassline(pb, 4, "r.rr.rr.r.rr.rro", low=30), 16), w)
    s.put("choir", twice(comp(pb, 4, "x-------x-------", low=58), 16), w)


@song("carmen", "卡门", "Carmen", 98, "classic", swing=0.0)
def carmen(s: Session):
    """Bizet's Habanera (1875): it was a dance from Havana to begin with, so it goes to reggaeton easily"""
    s.track("lead", [("steeldrum", 0), ("nice", -4), ("nylon", -4)], -17, verb=0.22, echo=0.14, cut=220)
    s.track("brass", [("fiddle", 0), ("mega", -3)], -16.8, verb=0.2, echo=0.1, cut=240)
    s.track("stab", [("stab", 0), ("nylon", -2)], -20.5, verb=0.16, duck=0.35, cut=200, width=1.3)
    s.track("bass", "bass", -16.5, duck=0.4)
    s.track("strings", "strings", -23.5, verb=0.3, duck=0.4, cut=260, width=1.3)
    v = tune("C5// C5/ C5// B4/ Bb4/ A4/. A4// G#4/ G4/ | F4// G4// E4// F4// G4/ F4/ E4 D5/ C#5/ | C5// C5/ C5// B4/ Bb4/ A4/. A4// G4/ F4/ | E4// F4// D4// E4// F4/ E4/ D4 D5/ C#5/", 4)
    c = tune("D5 D5/ E5/ F#5 F#5/ E5/ | D5 F#5/ G5/ A5// A5// A5// A5// B5/ A5/ | G5 E5/ F#5/ G5 G5/ F#5/ | E5 G5/ A5/ B5// B5// B5// B5// C#6/ B5/ | A5 D6/ E6/ F#6 F#5/ E5/ | D5 F#5/ G5/ A5// A5// A5// A5// D6/ C#6/ | B5 E6/ F#6/ G6 G5/ F#5/ | E5 G5/ A5/ C#6// B5/ A5// G5// F#5/ E5//", 8)
    pv = changes("Dm | Dm A7 | Dm | A7 Dm")
    pc = changes("D | D | Em A7 | A7 | D | D | Em | A7")
    dembow = {"kick": (-1, FOUR), "snare": (-8, "...x..x....x..x."), "rim": (-14, "...x..x....x..x."), "hat": (-19, "x.x.x.x.x.x.x.xo"), "shaker": (-20, "-o-o-o-o-o-o-o-o"), "conga_op": (-17, "......x.......x.", 0.3), "conga_lo": (-17, "x.........x.....", -0.3)}
    x = part(s, dembow, 8, {**dembow, "tom1": (-10, "........x.x....."), "tom3": (-9, "............x.x.")})
    s.put("lead", v + later(moved(v[:-2], 12), 16), x)
    s.put("stab", twice(comp(pv, 4, "...x..x....x..x.", low=57), 16), x)
    s.put("bass", twice(bassline(pv, 4, "r--.5-r-r--.5-r-", low=26 + 12), 16), x)
    s.put("strings", twice(comp(pv, 4, "x---------------", low=62), 16), x, 0.7)
    s.rise(x + 8, 4)
    y = part(s, {**dembow, "claps": (-11, BACK), "tamb": (-19, "..x...x...x...x.")}, 8, {**dembow, "snare": (-8, "...x..x.x.x.xxxx")})
    s.put("brass", c, y)
    s.put("stab", comp(pc, 8, "...x..x....x..x.", low=57), y)
    s.put("bass", bassline(pc, 8, "r--r--5-r--r--5-", low=33), y)
    s.put("strings", comp(pc, 8, "x---------------", low=62), y)
    z = part(s, {**dembow, "claps": (-11, BACK), "ride": (-21, OFF)}, 8, {**dembow, "tom1": (-10, "........x.x....."), "tom3": (-9, "............x.x.")})
    s.put("brass", v + later(v[:-2], 16), z)
    s.put("lead", moved(v + later(v[:-2], 16), 12), z, 0.8)
    s.put("stab", twice(comp(pv, 4, "...x..x....x..x.", low=57), 16), z)
    s.put("bass", twice(bassline(pv, 4, "r--r--5-r--r-ro-", low=38), 16), z)


@song("bumblebee", "野蜂飞舞", "Flight of the Bumblebee", 172, "classic")
def bumblebee(s: Session):
    """Rimsky-Korsakov (1900), chased by drum and bass"""
    s.track("bee", [("ring", 0), ("nice", -3)], -18.4, verb=0.14, echo=0.08, cut=300)
    s.track("horn", "mega", -16.4, verb=0.22, cut=220)
    s.track("reese", "reese", -16.5, duck=0.4)
    s.track("pad", [("strings", 0), ("pad", -3)], -22, verb=0.3, duck=0.45, cut=260, width=1.4)
    s.track("stab", "stab", -20, verb=0.2, duck=0.3, cut=220, width=1.3)
    down = tune("E6// D#6// D6// C#6// D6// C#6// C6// B5// C6// B5// A#5// A5// G#5// G5// F#5// F5// | E5// D#5// D5// C#5// D5// C#5// C5// B4// C5// B4// A#4// A4// G#4// G4// F#4// F4//", 2)
    w = "E5// D#5// D5// C#5// C5// F5// E5// D#5//"
    v = "E5// D#5// D5// C#5// C5// C#5// D5// D#5//"
    t = "E5// D#5// D5// C#5// D5// C#5// C5// B4//"
    hi = lambda q: " ".join(q)  # noqa: E731
    a = tune(hi([w, v, w, v, t, "C5// C#5// D5// D#5// E5// F5// E5// D#5//", t, "C5// C#5// D5// D#5// E5// F#5// G5// G#5//"]), 4)
    W = "A5// G#5// G5// F#5// F5// A#5// A5// G#5//"
    V = "A5// G#5// G5// F#5// F5// F#5// G5// G#5//"
    T = "A5// G#5// G5// F#5// G5// F#5// F5// E5//"
    U = "F5// F#5// G5// G#5// A5// A#5// A5// G#5//"
    a2 = tune(hi([W, V, W, V, T, U, T, U]), 4)
    call = tune("A4/ r/ A4 Bb4- | A4 A4 Bb4- | r-- r | r-- r | D5/ r/ D5 Eb5- | D5 D5 Eb5- | r-- r | r-- r", 8)
    buzz = later(tune("A5// A#5// A5// G#5// A5// A#5// A5// G#5// A5// A#5// A5// G#5// A5// A#5// A5// G#5// | A5// A#5// B5// C6// C#6// C6// B5// A#5// A5// A#5// B5// C6// C#6// C6// B5// A#5//", 2), 8)
    buzz2 = later(moved(tune("A5// A#5// A5// G#5// A5// A#5// A5// G#5// A5// A#5// A5// G#5// A5// A#5// A5// G#5// | A5// A#5// B5// C6// C#6// C6// B5// A#5// A5// A#5// B5// C6// C#6// C6// B5// A#5//", 2), 5), 24)
    pa = changes("Am | Am | Am F Am E | Am F Am E | A7 Dm Dm Gm | A7 Dm Dm Gm | Dm Gm Dm A7 | Dm Gm Dm E")
    pb = changes("Dm Bb | Dm Bb | Dm | Dm A | Gm Eb | Gm Eb | Gm | Gm E")
    amen = {"kick_dnb": (-1, "x.........x....."), "snare_dnb": (-5, "....x.......x..."), "snare_ac": (-16, ".......-.-.....-"), "hat": (-16, "x.x.x.x.x.x.x.x."), "ride": (-20, "x...x...x...x..."), "shaker": (-20, "-o-o-o-o-o-o-o-o")}
    i = s.section(2)
    s.drums({"kick_dnb": (-1, "x...............x.......x......."), "snare_dnb": (-7, "................x.x.x.x.xxxxxxxx"), "hat": (-17, "x.x.x.x.x.x.x.x.")}, i, 2)
    s.put("bee", down, i)
    s.land(i)
    x = part(s, amen, 8, {**amen, "snare_dnb": (-5, "....x..x.x..xxxx")}, start=False)
    s.put("bee", a + later(a2, 16), x)
    s.put("reese", bassline(pa, 8, "r-----r---r-----", low=28), x)
    s.put("stab", comp(pa, 8, "x.....x.....x...", low=57), x)
    y = part(s, {**amen, "china": (-19, "x.......x.......")}, 8, {**amen, "snare_dnb": (-5, "....x.x.xxxxxxxx")})
    s.put("horn", call + moved(call, 12), y)
    s.put("bee", buzz + buzz2, y)
    s.put("reese", bassline(pb, 8, "r---r-r---r-r-r-", low=28), y)
    s.put("pad", comp(pb, 8, "x-------x-------", low=57), y)
    z = part(s, amen, 8, {**amen, "snare_dnb": (-5, "x.x.x.x.xxxxxxxx")})
    s.put("bee", a + later(a2, 16) + moved(a + later(a2, 16), 12), z, 0.9)
    s.put("reese", bassline(pa, 8, "r---r-r--rr---r-", low=28), z)
    s.put("pad", comp(pa, 8, "x-------x-------", low=60), z)
    s.put("stab", comp(pa, 8, "x.....x.....x...", low=57), z)


@song("gallop", "威廉·退尔", "William Tell", 144, "classic")
def gallop(s: Session):
    """Rossini's overture (1829): horses"""
    s.track("lead", [("mega", 0), ("nice", -3)], -16.6, verb=0.16, echo=0.06, cut=260)
    s.track("fiddles", [("blekinge", 0), ("halffm", -3)], -17, verb=0.16, cut=280)
    s.track("oompah", [("stab", 0), ("pizz", -2)], -20, duck=0.35, cut=220, width=1.3, verb=0.12)
    s.track("bass", [("bass", 0), ("tuba", -6)], -17, duck=0.35)
    s.track("saws", "saws", -23, duck=0.55, cut=240, width=1.4, verb=0.15)
    a = tune("G4/ G4// G4// G4/ G4// G4// C5/ D5/ E5/ G4// G4// | G4/ G4// G4// C5/ E5// E5// D5/ B4/ G4/ G4// G4// | G4/ G4// G4// G4/ G4// G4// C5/ D5/ E5/ C5// E5// | G5 G5// F5// E5// D5// C5/ E5/ C5/ G4// G4//", 4)
    b = tune("E5/ E5// E5// E5/ E5// E5// E5/ A5/ E5/ A5/ | E5/ A5/ E5/ D5/ C5/ B4/ A4/ E5// E5// | E5/ E5// E5// E5/ E5// E5// E5/ A5/ E5/ A5/ | E5/ A5/ E5/ D5/ C5/ B4/ A4/ G4// G4//", 4)
    pa = changes("C | C G | C | G C")
    pb = changes("Am | Am E7 Am . | Am | Am E7 Am .")
    hoof = house("kick_hard", wood_hi=(-14, "x.xxx.xxx.xxx.xx", 0.25), wood_lo=(-15, "x...x...x...x...", -0.25), snare_mar=(-16, "x.xxx.xxx.xxx.xx"))
    x = part(s, hoof, 8)
    s.put("lead", moved(a + later(a, 16), 0), x)
    s.put("fiddles", later(moved(a, 12), 16), x, 0.8)
    s.put("oompah", twice(comp(pa, 4, OFF, low=60), 16), x)
    s.put("bass", twice(bassline(pa, 4, "r...5...r...5..."), 16), x)
    y = part(s, {**hoof, "tamb": (-18, OFF)}, 8, fill(hoof, roll="x.xxx.xxx.xxxxxx"))
    s.put("fiddles", b + later(b, 16), y)
    s.put("lead", later(b, 16), y, 0.7)
    s.put("oompah", twice(comp(pb, 4, OFF, low=60), 16), y)
    s.put("bass", twice(bassline(pb, 4, "r.rr5.rrr.rr5.rr"), 16), y)
    s.rise(y + 8, 8)
    z = part(s, {**hoof, "ride": (-19, OFF), "claps": (-11, BACK)}, 8, fill(hoof, roll="x.xxx.xxxxxxxxxx"))
    s.put("lead", a + later(a, 16) + moved(a + later(a, 16), 12), z)
    s.put("saws", twice(comp(pa, 4, "x-.x-.x-x-.x-.x-", low=60), 16), z)
    s.put("oompah", twice(comp(pa, 4, OFF, low=60), 16), z)
    s.put("bass", twice(bassline(pa, 4, "r.rro.rrr.rro.ro"), 16), z)


@song("swans", "四小天鹅", "Little Swans", 112, "classic", swing=0.18)
def swans(s: Session):
    """Tchaikovsky, Swan Lake (1877): four small birds with a big bass"""
    s.track("oboe", [("halffm", 0), ("gentle", -2)], -16.8, verb=0.2, echo=0.1, cut=240)
    s.track("high", [("pops", 0), ("halffm", -3)], -17, verb=0.2, echo=0.12, cut=300)
    s.track("bassoon", [("bassoon", 0), ("bass", -2)], -17, duck=0.3)
    s.track("sub", "808", -18, duck=0.3)
    s.track("stab", [("stab", 0), ("ep", -2)], -21, duck=0.4, cut=220, verb=0.2, width=1.3)
    a = tune("r/ C5/ C5/ C5/ C5/ B4// C5// D5/ C5/ | B4/ D5/ D5/ D5/ D5/ C5// D5// E5/ D5/ | C5/ E5/ A5/ G#5/ E5/ B4/ E5// D5// C5// B4// | C5/ E5/ A5/ G#5/ E5/ B4/ E5// D5// C5// B4//", 4)
    b = tune("A4/ E5/ E5/ E5/ E5/ E5/ A5// G5// F5// E5// | D5/ E5/ Bb4/ F5/ A4/ C#5/ G4/ D5/ | D5/ D5/ D5/ D5/ D5/ D5/ G5// F5// E5// D5// | C5/ A4/ B4// C5// D5// D#5// E5/ E4/ F4// F#4// G4// G#4//", 4)
    e = tune("A4/ A5/ G#5/ E5/ A5/ A5/ G#5/ E5/ | A5/ E5/ r/ D5/ r/ C5/ r/ B4/ | A4/ A5/ G#5/ E5/ A5/ A5/ G#5/ E5/ | A5/ E5/ D5/ B4/ A4 r", 4)
    pa = changes("Am | E7/A | Am E/A | Am E/A")
    pb = changes("A7 | Dm | G7 | Am E7")
    pe = changes("Am E | Am E | Am E | Am E Am .")
    walk = "r.5.r.5.r.5.r.5."
    bop = {"kick": (-1, "x.....x.x......."), "snare": (-7, BACK), "clap": (-11, BACK), "hat": (-16, "x.xox.xox.xox.xx"), "ohat": (-19, "......x........."), "rim": (-17, "..........x..x..")}
    x = part(s, bop, 8, {**bop, "snare": (-7, "....x..x..x.xxxx")})
    s.put("oboe", a + later(b, 16), x)
    s.put("bassoon", bassline(pa + [[c[0] + 16, *c[1:]] for c in pb], 8, walk, gate=0.55), x)
    s.put("stab", comp(pa + [[c[0] + 16, *c[1:]] for c in pb], 8, "....x.......x...", low=60), x)
    y = part(s, {**bop, "tamb": (-19, OFF), "wood_hi": (-18, "..x..x....x..x..", 0.3)}, 8, {**bop, "snare": (-7, "x..x..x.x.x.xxxx")})
    s.put("high", a + later(e, 16), y)
    s.put("oboe", a + later(e, 16), y, 0.7)
    s.put("bassoon", bassline(pa + [[c[0] + 16, *c[1:]] for c in pe], 8, walk, gate=0.55), y)
    s.put("sub", bassline(pa + [[c[0] + 16, *c[1:]] for c in pe], 8, "r-----..r---....", low=33), y)
    s.put("stab", comp(pa + [[c[0] + 16, *c[1:]] for c in pe], 8, "..x...x...x...x.", low=60), y)
    # and then the floor drops
    big = {"kick_808": (-2, "x.....x...x....."), "snare_trap": (-6, "........x......."), "hat_tight": (-15, "x.x.x.xxx.x.x.x.x.x.xxxxx.x.x.xo"), "ohat": (-18, "..............x."), "cowbell": (-19, "....x..x....x...")}
    z = part(s, big, 8, {**big, "snare_trap": (-6, "........x.x.xxxx")})
    s.put("oboe", moved(a, 0) + later(b, 16), z)
    s.put("high", moved(a, 12) + later(moved(b, 12), 16), z, 0.7)
    s.put("sub", bassline(pa + [[c[0] + 16, *c[1:]] for c in pb], 8, "r-----r-..r---r-", low=33), z)
    s.put("stab", comp(pa + [[c[0] + 16, *c[1:]] for c in pb], 8, "x-----x---x-----", low=60), z)


# ---------------------------------------------------------------- 国风


@song("jasmine", "茉莉花", "Jasmine Flower", 104, "guofeng")
def jasmine(s: Session):
    """a folk song from Jiangsu, two hundred years old and in bloom again"""
    s.track("zheng", [("nylon", 0), ("xylo^12", -2), ("nice", -3)], -17, verb=0.3, echo=0.2, cut=200)
    s.track("flute", [("breath", 0), ("halffm", -4)], -17.6, verb=0.35, echo=0.16, cut=280)
    s.track("super", [("mega", 0), ("overdrive", -5)], -16.6, verb=0.22, echo=0.14, cut=240)
    s.track("saws", "saws", -19.5, verb=0.24, duck=0.6, cut=200, width=1.5)
    s.track("bass", [("sub", 0), ("bass", -4)], -16.5, duck=0.45)
    s.track("harp", "harp", -23, verb=0.4, pan=0.35, cut=300)
    a = tune("A4 A4/ C5/ D5/ F5/ F5/ D5/ | C5 C5/ D5/ C5- | A4 A4/ C5/ D5/ F5/ F5/ D5/ | C5 C5/ D5/ C5- | C5 C5 C5 A4/ C5/ | D5 D5 C5- | A4 G4/ A4/ C5 A4/ G4/ | F4 F4/ G4/ F4-", 8)
    b = tune("A4/ G4/ F4/ A4/ G4. A4/ | C5 D5/ F5/ C5- | G4 A4/ C5/ G4/ A4/ F4/ D4/ | C4- D4 F4 | G4. A4/ F4/ G4/ F4/ D4/ | C4-- r | G5. A5/ F5/ G5/ F5/ D5/ | C5-- r", 8)
    pa = changes("F Bb | F | Dm Bb | F C | F Am | Bb F | Dm C | Bb F")
    pb = changes("Dm Gm | Am C | Gm C | F Dm | Gm Dm | C | Gm Dm | C")
    soft = {"kick": (-1, "x.....x...x....."), "clap": (-8, BACK), "hat": (-18, "..x...x...x...xo"), "shaker": (-20, "-o-o-o-o-o-o-o-o"), "rim": (-17, "...x..x....x....")}
    x = part(s, soft, 8)
    s.put("zheng", a, x)
    s.put("flute", moved(a, 12), x, 0.6)
    s.put("bass", bassline(pa, 8, "r-----r---r-----", low=29), x)
    s.put("harp", arp(pa, 8, "0.1.2.3.4.3.2.1.", low=60), x)
    s.put("saws", comp(pa, 8, "x-----x---x-----", low=57), x, 0.6)
    y = part(s, {**soft, "tamb": (-20, BACK), "taiko": (-14, "x.........x.....")}, 8)
    s.put("flute", moved(b, 12), y)
    s.put("zheng", b, y, 0.8)
    s.put("bass", bassline(pb, 8, "r-----r---r-r---", low=29), y)
    s.put("harp", arp(pb, 8, "0.1.2.3.4.3.2.1.", low=60), y)
    s.put("saws", comp(pb, 8, "x-----x---x-----", low=57), y, 0.6)
    s.rise(y + 8, 8)
    drop = {"kick": (-1, "x..x......x....."), "snare_trap": (-6, "........x......."), "clap": (-9, "........x......."), "hat_tight": (-16, "x.x.x.x.x.x.xxxx"), "ohat": (-18, "......x.......x."), "taiko": (-13, "x..x......x.....")}
    z = part(s, drop, 8, {**drop, "snare_trap": (-6, "........x.x.xxxx")})
    s.put("super", moved(a, 12), z)
    s.put("zheng", a, z, 0.7)
    s.put("saws", comp(pa, 8, "x--x--x-x-.x-.x-", low=57), z)
    s.put("bass", bassline(pa, 8, "r--r------r-r---", low=29), z)


@song("newyear", "新年好", "Happy New Year", 128, "guofeng", season="cny")
def newyear(s: Session):
    """every child's New Year song (the tune is Clementine's, 1884), with a lion dance behind it"""
    s.track("lead", [("mega", 0), ("remains", -2), ("glock", -10)], -16.6, verb=0.18, echo=0.1, cut=260)
    s.track("suona", [("ring", 0), ("suona", -6)], -17, verb=0.2, echo=0.12, cut=300)
    s.track("stab", "stab", -20, verb=0.16, duck=0.5, cut=200, width=1.3)
    s.track("saws", "saws", -22, verb=0.2, duck=0.6, cut=220, width=1.4)
    s.track("bass", "bass", -17.5, duck=0.45)
    a = tune("C5/ C5/ C5 G4- | E5/ E5/ E5 C5- | C5/ E5/ G5 G5- | F5/ E5/ D5-- | D5/ E5/ F5 F5- | E5/ D5/ E5 C5- | C5/ E5/ D5 G4- | B4/ D5/ C5--", 8)
    b = tune("G5/ E5// G5// A5/ G5/ E5 C5/ D5/ | E5/ G5/ D5/ E5/ C5- | A5/ G5// A5// C6/ A5/ G5 E5/ G5/ | A5/ G5/ E5/ C5/ D5- | G5/ E5// G5// A5/ G5/ E5 C5/ D5/ | E5/ G5/ A5/ C6/ A5- | C6/ A5/ G5/ E5/ D5/ E5/ G5/ D5/ | C5 C5/. G4// C5 r", 8)
    pa = changes("C G | C Am | C Am | G | Dm G | C Am | Am G | G C")
    pb = changes("C Am | C G Am . | F C | F G | C Am | C F | Am G | G C")
    # 咚咚锵: the drum, the cymbals and the little gong answer every line
    lion = {"taiko_lo": (-9, "........x.x....."), "china": (-15, "............x..."), "gong_s": (-14, "........-.-.x...")}
    kit = house(**lion)
    x = part(s, kit, 8)
    s.put("lead", a, x)
    s.put("stab", comp(pa, 8, OFF, low=57), x)
    s.put("bass", bassline(pa, 8, "..r...r...r...ro", low=33), x)
    y = part(s, house(taiko=(-11, "x..x..x.x..x.xx."), gong_s=(-15, "..x...x...x...x."), china=(-18, BACK)), 8)
    s.put("suona", b, y)
    s.put("lead", moved(b, 0), y, 0.6)
    s.put("saws", comp(pb, 8, "x--x--x-x--x--x-", low=57), y)
    s.put("bass", bassline(pb, 8, "r-rrr-rrr-rrr-ro", low=33), y)
    s.rise(y + 8, 4)
    z = part(s, {**kit, "ride": (-20, OFF), "claps": (-11, BACK)}, 8, fill(kit, roll="x.x.x.x.xxxxxxxx"))
    s.put("lead", a + moved(a, 12), z)
    s.put("suona", [n for n in b if n[0] >= 24], z, 0.6)
    s.put("saws", comp(pa, 8, "x--x--x-x--x--x-", low=57), z)
    s.put("bass", bassline(pa, 8, "r-rrr-rrr-rrr-ro", low=33), z)


@song("square", "广场舞", "Square Dance", 130, "guofeng")
def square(s: Session):
    """ours: seven in the evening, every square in China"""
    s.track("lead", [("boss", 0), ("suona", -6)], -16.8, verb=0.2, echo=0.16, cut=280)
    s.track("answer", [("halffm", 0), ("dulcimer^12", -6)], -18.5, verb=0.24, echo=0.2, pan=0.2, cut=300)
    s.track("stab", [("stab", 0), ("organ", -4)], -20, verb=0.14, duck=0.5, cut=200, width=1.3)
    s.track("strings", [("strings2", 0), ("saws", -3)], -22, verb=0.22, duck=0.55, cut=260, width=1.4)
    s.track("bass", "bass", -17, duck=0.45)
    a = tune("A4/ C5/ D5/ E5/ E5. D5/ | C5/ D5/ E5/ G5/ E5- | A5/ A5/ G5/ E5/ G5. E5/ | D5/ E5/ D5/ C5/ A4- | A4/ C5/ D5/ E5/ E5. G5/ | A5/ G5/ E5/ G5/ A5- | C6/ A5/ G5/ E5/ D5/ E5/ G5/ E5/ | D5/ C5/ A4/ C5/ A4-", 8)
    b = tune("E5/ E5// E5// G5/ E5/ D5/ C5/ D5 | E5/ E5// E5// G5/ A5/ G5- | A5/ A5// A5// C6/ A5/ G5/ E5/ G5 | E5/ D5/ C5/ D5/ E5- | E5/ E5// E5// G5/ E5/ D5/ C5/ D5 | E5/ E5// E5// G5/ A5/ C6- | A5/ C6/ A5/ G5/ E5/ G5/ E5/ D5/ | C5/ D5/ E5/ C5/ A4-", 8)
    reply = tune("r- r/ E6// G6// A6/ G6/ | r- r/ A6// G6// E6/ D6/ | r- r/ G6// A6// G6/ E6/ | r- r/ D6// E6// G6/ A6/ | r- r/ E6// G6// A6/ G6/ | r- r/ A6// C7// A6/ G6/ | r--- | r- r/ E6// G6// A6", 8)
    pa = changes("Am | C Em | F C | G Am | Am | F | C G | Em Am")
    pb = changes("Am G | C G | F C | G Am | Am G | C F | F G | Em Am")
    kit = house(tamb=(-19, "x.xxx.xxx.xxx.xx"), tom2=(-15, "..............xx"))
    x = part(s, kit, 8)
    s.put("lead", a, x)
    s.put("answer", moved(reply, -12), x)
    s.put("stab", comp(pa, 8, OFF, low=57), x)
    s.put("bass", bassline(pa, 8, "r.r.o.r.r.r.o.r.", low=33), x)
    s.put("strings", comp(pa, 8, "x---------------", low=62), x, 0.7)
    y = part(s, {**kit, "claps": (-11, BACK), "taiko": (-14, "x.....x...x.....")}, 8, fill(kit, roll="x..x..x.xxxxxxxx"))
    s.put("lead", b, y)
    s.put("answer", moved(reply, -12), y, 0.8)
    s.put("stab", comp(pb, 8, "..x...x...x...xx", low=57), y)
    s.put("bass", bassline(pb, 8, "r.rro.rrr.rro.ro", low=33), y)
    s.put("strings", comp(pb, 8, "x-------x-------", low=62), y)
    s.rise(y + 8, 4)
    z = part(s, {**kit, "ride": (-20, OFF), "claps": (-11, BACK)}, 8, fill(kit, roll="x.x.x.x.xxxxxxxx"))
    s.put("lead", a + moved(a, 12), z, 0.95)
    s.put("stab", comp(pa, 8, "x.xx.xx.x.xx.xx.", low=57), z)
    s.put("bass", bassline(pa, 8, "r.rro.rrr.rro.ro", low=33), z)
    s.put("strings", comp(pa, 8, "x-------x-------", low=62), z)


@song("tigers", "两只老虎", "Two Tigers", 138, "guofeng")
def tigers(s: Session):
    """Frère Jacques, which every child in the world has: first as they sing it, then as the tigers do"""
    s.track("toy", [("pops", 0), ("halffm", -3), ("musicbox", -5)], -16.8, verb=0.22, echo=0.14, cut=260)
    s.track("lead", [("mega", 0), ("rave^12", -4)], -16.6, verb=0.14, echo=0.1, cut=240)
    s.track("round", [("hollow^12", 0), ("glock", -6)], -19, verb=0.24, echo=0.2, pan=-0.25, cut=300)
    s.track("stab", "stab", -20, verb=0.16, duck=0.5, cut=200, width=1.3)
    s.track("acid", "acid", -18.5, duck=0.4, verb=0.06)
    s.track("bass", "rave", -17, duck=0.4)
    a = tune("C5 D5 E5 C5 | C5 D5 E5 C5 | E5 F5 G5- | E5 F5 G5- | G5/ A5/ G5/ F5/ E5 C5 | G5/ A5/ G5/ F5/ E5 C5 | C5 G4 C5- | C5 G4 C5-", 8)
    m = tune("C5 D5 Eb5 C5 | C5 D5 Eb5 C5 | Eb5 F5 G5- | Eb5 F5 G5- | G5/ Ab5/ G5/ F5/ Eb5 C5 | G5/ Ab5/ G5/ F5/ Eb5 C5 | C5 G4 C5- | C5 G4 C5-", 8)
    pa = changes("C | C | Am | Am | F | F | G | C")
    pm = changes("Cm | Cm | Ab | Ab | Fm | Fm | G | Cm")
    play = {"kick": (-1, FOUR), "clap": (-8, BACK), "ohat": (-15, OFF), "wood_hi": (-17, "..x..x....x..x.."), "hat": (-19, "x-o-x-o-x-o-x-oo")}
    x = part(s, play, 8)
    s.put("toy", a, x)
    s.put("round", [n for n in later(a, 8) if n[0] < 32], x, 0.8)
    s.put("stab", comp(pa, 8, OFF, low=60), x)
    s.put("bass", bassline(pa, 8, "r...r...r...r.r.", low=36), x, 0.8)
    s.rise(x + 8, 8)
    hard = {"kick_hard": (0, FOUR), "clap": (-7, BACK), "ohat": (-13, OFF), "hat": (-17, "xxxxxxxxxxxxxxxx"), "ride": (-20, FOUR)}
    y = part(s, hard, 8, {**hard, "snare": (-8, "x.x.x.x.xxxxxxxx")})
    s.put("lead", m, y)
    s.put("acid", bassline(pm, 8, "r.ro.r3.r.or.5r.", low=36), y)
    s.put("bass", bassline(pm, 8, "..r...r...r...r.", low=36), y)
    s.put("stab", comp(pm, 8, "...x..x....x..x.", low=60), y)
    z = part(s, hard, 8, {**hard, "snare": (-8, "x.x.x.x.xxxxxxxx")})
    s.put("lead", m + moved(m, 12), z)
    s.put("round", [n for n in later(m, 8) if n[0] < 32], z)
    s.put("acid", bassline(pm, 8, "roro.r3or.or35ro", low=36), z)
    s.put("bass", bassline(pm, 8, "..r...r...r...rr", low=36), z)


# ---------------------------------------------------------------- for the holidays


@song("jingle", "铃儿响叮当", "Jingle Bells", 116, "holiday", season="xmas")
def jingle(s: Session):
    """Pierpont (1857) in disco shoes"""
    s.track("lead", [("mega", 0), ("nice", -3), ("glock", -10)], -15.6, verb=0.2, echo=0.1, cut=260)
    s.track("verse", "ring", -16.6, verb=0.2, echo=0.12, cut=260)
    s.track("stab", [("stab", 0), ("ep", -3)], -20, verb=0.16, duck=0.45, cut=200, width=1.3)
    s.track("strings", "strings2", -22.5, verb=0.25, duck=0.4, cut=300, width=1.4)
    s.track("bass", [("bass", 0), ("slap", -6)], -17, duck=0.35)
    s.track("bells", "tubular", -24, verb=0.4)
    c = tune("B4/ B4/ B4 B4/ B4/ B4 | B4/ D5/ G4/. A4// B4- | C5/ C5/ C5/. C5// C5/ B4/ B4/ B4// B4// | B4/ A4/ A4/ B4/ A4 D5 | B4/ B4/ B4 B4/ B4/ B4 | B4/ D5/ G4/. A4// B4- | C5/ C5/ C5/. C5// C5/ B4/ B4/ B4// B4// | D5/ D5/ C5/ A4/ G4-", 8, up=12)
    v = tune("D4/ B4/ A4/ G4/ D4. D4// D4// | D4/ B4/ A4/ G4/ E4- | E4/ C5/ B4/ A4/ F#4- | D5/ D5/ C5/ A4/ B4- | D4/ B4/ A4/ G4/ D4- | D4/ B4/ A4/ G4/ E4. E4/ | E4/ C5/ B4/ A4/ D5/ D5/ D5/ D5/ | E5/ D5/ C5/ A4/ G4 D5", 8, up=12)
    pc = changes("G | G Em | C G | A7 D | G | G Em | C G | D G")
    pv = changes("G | G C | Am D | D G | G | G C | Am D | D G")
    kit = house(sleigh=(-11, "x.x.x.x.x.x.x.xx"), tamb=(-20, BACK))
    octo = "r.o.r.o.r.o.r.oo"
    x = part(s, kit, 8)
    s.put("lead", c, x)
    s.put("stab", comp(pc, 8, "..x..x....x..x..", low=59), x)
    s.put("strings", comp(pc, 8, "x---------------", low=62), x)
    s.put("bass", bassline(pc, 8, octo, low=31), x)
    s.put("bells", bassline(pc, 8, "x...............".replace("x", "r"), low=60), x)
    y = part(s, kit, 8)
    s.put("verse", v, y)
    s.put("stab", comp(pv, 8, "..x..x....x..x..", low=59), y)
    s.put("strings", comp(pv, 8, "x-------x-------", low=62), y)
    s.put("bass", bassline(pv, 8, octo, low=31), y)
    s.rise(y + 8, 4)
    z = part(s, {**kit, "claps": (-11, BACK), "ride": (-20, OFF)}, 8, fill(kit, roll="x.x.x.x.xxxxxxxx"))
    s.put("lead", c + moved(c, 12), z)
    s.put("verse", c, z, 0.6)
    s.put("stab", comp(pc, 8, "x.xx.xx.x.xx.xx.", low=59), z)
    s.put("strings", comp(pc, 8, "x-------x-------", low=62), z)
    s.put("bass", bassline(pc, 8, "r.oor.oor.oor.oo", low=31), z)


@song("bells", "钟声颂歌", "Carol of the Bells", 118, "holiday", season="xmas")
def bells(s: Session):
    """Leontovych (1916), in threes over a big slow beat"""
    s.track("ring", [("celesta^12", 0), ("glock", -5), ("pluck^12", -1), ("musicbox^12", -4)], -16, verb=0.32, echo=0.1, cut=300, beats=2 / 3)
    s.track("lead", [("mega", 0), ("strings", -3)], -15.8, verb=0.26, cut=240)
    s.track("choir", [("aahs", 0), ("pad", -4)], -20.5, verb=0.4, duck=0.4, cut=240, width=1.4)
    s.track("tubular", "tubular", -21, verb=0.4)
    s.track("bass", [("reese", 0), ("808", -2)], -16.5, duck=0.35)
    s.track("stab", [("stab", 0), ("hit", -6)], -19.5, verb=0.24, duck=0.3, cut=180, width=1.3)
    o = "Bb4t A4/t Bb4/t G4t "
    h = "D5t C5/t D5/t Bb4t "
    low = tune(o * 4, 2)
    high = tune(h * 4, 2)
    fall = tune("G5t G5/t G5/t F5/t Eb5/t D5t D5/t D5/t C5/t Bb4/t | C5t C5/t C5/t D5/t C5/t " + o, 2)
    run = tune("D4/t E4/t F#4/t G4/t A4/t Bb4/t C5/t D5/t C5t Bb4t | D4/t E4/t F#4/t G4/t A4/t Bb4/t C5/t D5/t C5t Bb4t", 2)
    p1 = changes("Gm Gm/F | Eb D | Gm Gm/F | Eb D | Eb Bb | Cm Gm | D7 | D7")
    p2 = changes("Gm Gm/F | Eb D | Gm Gm/F | Eb D | Eb Bb | Cm Gm | D7 Gm | D7 Gm")
    hush = {"kick_deep": (-2, "3:x...........") , "sleigh": (-15, "3:x..x..x..x.."), "hat": (-19, "3:x.xx.xx.xx.x"), "rim": (-17, "3:......x.....")}
    x = part(s, hush, 8, {"kick_deep": (-2, "3:x..x..x..x.."), "snare": (-9, "3:x..x..x.xxxx"), "sleigh": (-15, "3:x..x..x..x..")}, land=False)
    s.hit("cym_orch", x, -12)
    s.put("ring", low + later(high, 8) + later(fall, 16) + later(run, 24), x)
    s.put("choir", comp(p1, 8, "x-------x-------", low=55), x, 0.8)
    s.put("tubular", bassline(p1, 8, "r.......r.......", low=55), x)
    s.put("bass", bassline(p1, 8, "r-------r-------", low=31), x, 0.7)
    s.rise(x + 8, 8, -13)
    stomp = {"kick_hard": (-1, "3:x....x......"), "snare_trap": (-5, "3:......x....."), "claps": (-9, "3:......x....."), "hat": (-16, "3:x.xx.xx.xx.x"), "sleigh": (-13, "3:x..x..x..x.."), "taiko_lo": (-11, "3:x....x...x..")}
    for up in (0, 12):
        y = part(s, stomp, 8, {**stomp, "snare_trap": (-6, "3:x..x..x.xxxx")})
        s.put("lead", moved(low + later(high, 8) + later(fall, 16) + later(run, 24), up), y)
        s.put("ring", moved(low + later(low, 8) + later(fall, 16) + later(run, 24), 0), y, 0.8)
        s.put("choir", comp(p2, 8, "x-------x-------", low=58), y)
        s.put("bass", bassline(p2, 8, "r-----r-r-----r-", low=31), y)
        s.put("stab", comp(p2, 8, "x.......x.......", low=55), y)
        s.put("tubular", bassline(p2, 8, "r.......r.......", low=55), y)


@song("joy", "欢乐颂", "Ode to Joy", 130, "holiday", season="nye")
def joy(s: Session):
    """Beethoven's Ninth (1824), for the last night of the year"""
    s.track("lead", [("ring", 0), ("mega", -1)], -16.4, verb=0.24, echo=0.12, cut=240)
    s.track("pluck", [("pops", 0), ("halffm", -3)], -16.6, verb=0.24, echo=0.22, cut=240)
    s.track("saws", "saws", -20, verb=0.22, duck=0.65, cut=200, width=1.5)
    s.track("choir", "aahs", -23, verb=0.4, duck=0.5, cut=260, width=1.4)
    s.track("bass", "bass", -17, duck=0.5)
    s.track("arp", "pluck^12", -23, verb=0.24, echo=0.24, duck=0.4, cut=400, width=1.5)
    a = tune("F#5 F#5 G5 A5 | A5 G5 F#5 E5 | D5 D5 E5 F#5 | F#5. E5/ E5-", 4)
    a2 = tune("F#5 F#5 G5 A5 | A5 G5 F#5 E5 | D5 D5 E5 F#5 | E5. D5/ D5-", 4)
    b = tune("E5 E5 F#5 D5 | E5 F#5/ G5/ F#5 D5 | E5 F#5/ G5/ F#5 E5 | D5 E5 A4 F#5!", 4)
    pa = changes("D | A | Bm | F#m A | D | A | Bm | A D")
    pb = changes("A Bm | A D | A F#7 | Bm E A . | D | A | Bm | A D")
    build = {"kick": (-1, FOUR), "clap": (-10, BACK), "hat": (-18, OFF), "shaker": (-21, "-o-o-o-o-o-o-o-o")}
    x = part(s, build, 8, {"kick": (-1, "x.x.x.x.x.x.x.x."), "snare": (-9, "x.x.x.x.xxxxxxxx")})
    s.put("pluck", a + later(a2, 16), x)
    s.put("saws", comp(pa, 8, "x-----x---x-----", low=57), x, 0.7)
    s.put("bass", bassline(pa, 8, "r-------r---r---", low=33), x, 0.8)
    s.put("arp", arp(pa, 8, "0.2.1.2.0.2.1.3.", low=62), x)
    s.rise(x + 8, 16, -13)
    kit = house(ride=(-19, OFF), claps=(-11, BACK))
    y = part(s, kit, 8)
    s.put("lead", a + later(a2, 16), y)
    s.put("saws", comp(pa, 8, "x-.x-.x-.x-.x-x-", low=57), y)
    s.put("bass", bassline(pa, 8, "..r...r...r...rr", low=33), y)
    s.put("arp", arp(pa, 8, "0123012301230123", low=62), y)
    s.put("choir", comp(pa, 8, "x---------------", low=62), y)
    z = part(s, kit, 8, fill(kit, roll="x.x.x.x.xxxxxxxx"))
    s.put("lead", b[:-1] + later(tune("F#5"), 15) + later(a2, 16), z)
    s.put("lead", moved(b + later(a2, 16), 12), z, 0.6)
    s.put("saws", comp(pb, 8, "x-.x-.x-.x-.x-x-", low=57), z)
    s.put("bass", bassline(pb, 8, "..r...r...r...rr", low=33), z)
    s.put("arp", arp(pb, 8, "0123012301230123", low=62), z)
    s.put("choir", comp(pb, 8, "x---------------", low=62), z)


# ---------------------------------------------------------------- the party


@song("jig", "爱尔兰踢踏", "Irish Jig", 126, "party")
def jig(s: Session):
    """The Irish Washerwoman, a jig from before 1800, with a kick drum in the pub"""
    s.track("fiddle", [("fiddle", 0), ("mega", -3)], -16.6, verb=0.18, echo=0.06, cut=280)
    s.track("whistle", [("piccolo", 0), ("panflute", -2)], -18.5, verb=0.24, echo=0.1, cut=400)
    s.track("strum", [("steel", 0), ("stab", -3)], -20, duck=0.4, cut=200, width=1.3, verb=0.12)
    s.track("pipes", [("bagpipe", 0), ("saws", -2)], -23, duck=0.5, cut=240, verb=0.2)
    s.track("bass", "bass", -17, duck=0.4)

    def q(text):
        return tune(" ".join(x + "/t" for x in text.replace("|", " ").split()))

    a = q("A4 F4 F4 C4 F4 F4 | A4 F4 A4 C5 Bb4 A4 | Bb4 G4 G4 C4 G4 G4 | Bb4 G4 Bb4 D5 C5 Bb4 | A4 F4 F4 C4 F4 F4 | A4 F4 A4 C5 Bb4 A4 | Bb4 A4 Bb4 G4 C5 Bb4 | A4 F4 F4 F4 C5 Bb4")
    b = q("A4 F4 F4 C4 F4 F4 | A4 F4 A4 A4 G4 F4 | G4 E4 E4 C4 E4 E4 | G4 E4 G4 G4 F4 E4 | D4 F4 F4 C4 F4 F4 | Bb3 F4 F4 A3 F4 F4 | Bb4 A4 Bb4 G4 C5 Bb4 | A4 F4 F4 F4 C5 Bb4")
    a, b = moved(a, 12), moved(b, 12)
    pa = changes("F | C7 | F | C7 F")
    pb = changes("F | C | Dm Bb | C7 F")
    kit = {"kick": (-1, "3:x..x..x..x.."), "clap": (-8, "3:...x.....x.."), "hat": (-17, "3:x.xx.xx.xx.x"), "ohat": (-16, "3:..x..x..x..x"), "tamb": (-17, "3:x.xx.xx.xx.x"), "stomp": (-10, "3:x.....x.....")}
    x = part(s, kit, 8, {**kit, "snare": (-9, "3:......x.xxxx")})
    s.put("fiddle", twice(a, 16), x)
    s.put("strum", twice(comp(pa, 4, "....x.......x...", low=57), 16), x)
    s.put("bass", twice(bassline(pa, 4, "r---....5---....", low=29), 16), x)
    s.put("pipes", twice(comp(pa, 4, "x---------------", low=53), 16), x, 0.6)
    y = part(s, kit, 8, {**kit, "snare": (-9, "3:x..x..x.xxxx")})
    s.put("fiddle", twice(b, 16), y)
    s.put("whistle", later(b, 16), y)
    s.put("strum", twice(comp(pb, 4, "....x.......x...", low=57), 16), y)
    s.put("bass", twice(bassline(pb, 4, "r---r---5---r---", low=29), 16), y)
    s.rise(y + 8, 4)
    loud = {**kit, "kick_hard": (-1, "3:x..x..x..x.."), "ride": (-19, "3:..x..x..x..x"), "claps": (-10, "3:...x.....x..")}
    loud.pop("kick")
    z = part(s, loud, 8, {**loud, "snare": (-9, "3:x.xx.xxxxxxx")})
    s.put("fiddle", twice(a, 16), z)
    s.put("whistle", twice(moved(a, 12), 16), z)
    s.put("pipes", twice(comp(pa, 4, "x---------------", low=53), 16), z)
    s.put("strum", twice(comp(pa, 4, "....x.......x...", low=57), 16), z)
    s.put("bass", twice(bassline(pa, 4, "r---r---r---o---", low=29), 16), z)


@song("shanty", "海盗船歌", "Sea Shanty", 112, "party")
def shanty(s: Session):
    """Drunken Sailor, sung on ships since the 1830s: feet, hands, then everything"""
    s.track("lead", [("fiddle", 0), ("mega", -3), ("accordion", -6)], -16.6, verb=0.2, echo=0.06, cut=260)
    s.track("crew", [("aahs", 0), ("cello", -2)], -17.5, verb=0.3, cut=200)
    s.track("strum", [("steel", 0), ("banjo", -4)], -20.5, cut=200, width=1.3, verb=0.12, duck=0.25)
    s.track("bass", [("bass", 0), ("upright", -3)], -17, duck=0.35)
    s.track("saws", "saws", -21.5, duck=0.55, cut=240, width=1.4, verb=0.18)
    a = tune("B4/ B4// B4// B4/ B4// B4// B4/ E4/ G4/ B4/ | A4/ A4// A4// A4/ A4// A4// A4/ D4/ F#4/ A4/ | B4/ B4// B4// B4/ B4// B4// B4/ C#5/ D5/ E5/ | D5/ B4/ A4/ F#4/ E4 E4", 4)
    c = tune("B4 B4 B4/ E4/ G4/ B4/ | A4 A4 A4/ D4/ F#4/ A4/ | B4 B4 B4/ C#5/ D5/ E5/ | D5/ B4/ A4/ F#4/ E4 E4", 4)
    p = changes("Em | D | Em | D Em")
    feet = {"stomp": (-3, "x...x...x...x..."), "claps": (-7, "..x...x...x...x."), "tamb": (-17, "..x...x...x...x.")}
    x = s.section(8)
    s.drums(feet, x, 7, kick="stomp")
    s.drums({**feet, "snare_mar": (-10, "........x.xxxxxx")}, x + 7, 1, kick="stomp")
    s.hit("taiko_lo", x, -6)
    s.put("lead", moved(a, 12) + later(moved(c, 12), 16), x)
    s.put("crew", later(c, 16), x)
    s.put("strum", twice(comp(p, 4, "x.xxx.xxx.xxx.xx", low=52), 16), x, 0.8)
    s.put("bass", twice(bassline(p, 4, "r---5---r---5---", low=28), 16), x)
    kit = {"kick": (-1, FOUR), "claps": (-7, OFF), "stomp": (-9, FOUR), "snare": (-11, BACK), "hat": (-17, "x.xxx.xxx.xxx.xx"), "tamb": (-16, OFF)}
    s.rise(x + 8, 4)
    y = part(s, kit, 8)
    s.put("lead", moved(a, 12) + later(moved(c, 12), 16), y)
    s.put("crew", c + later(c, 16), y)
    s.put("strum", twice(comp(p, 4, "x.xxx.xxx.xxx.xx", low=52), 16), y)
    s.put("bass", twice(bassline(p, 4, "r.rr5.rrr.rr5.rr", low=28), 16), y)
    s.put("saws", twice(comp(p, 4, "x-------x-------", low=59), 16), y)
    half = {"kick_hard": (-1, "x.....x.....x..."), "snare_trap": (-5, "........x......."), "claps": (-8, "........x......."), "hat": (-17, "x.x.x.x.x.x.x.xx"), "taiko_lo": (-10, "x.....x.....x...")}
    z = part(s, half, 8, {**half, "snare_trap": (-6, "x.x.x.x.xxxxxxxx")})
    s.put("lead", moved(c, 12) + later(moved(a, 12), 16), z)
    s.put("crew", c + moved(c, 12) + later(a, 16), z)
    s.put("saws", twice(comp(p, 4, "x-----x-----x---", low=59), 16), z)
    s.put("bass", twice(bassline(p, 4, "r-----r-----r-r-", low=28), 16), z)


@song("pixel", "像素", "8-bit", 150, "party")
def pixel(s: Session):
    """ours: a game from 1987, played through a club's speakers"""
    s.track("lead", [("mega", 0), ("chip25", -6), ("nice", -5)], -16, echo=0.14, verb=0.14, cut=260)
    s.track("two", [("chip50", 0), ("poly", -3)], -21.5, echo=0.1, pan=0.3, cut=260)
    s.track("arp", [("nice", 0), ("chip12", -7)], -21.5, pan=-0.35, echo=0.1, verb=0.1, duck=0.3, cut=300)
    s.track("chords", [("stab", 0), ("saws", -3)], -20.5, verb=0.2, duck=0.55, cut=200, width=1.4)
    s.track("bass", [("bass", 0), ("chiptri", -5)], -16, duck=0.6)
    a = tune("E5/ G5/ C6/ G5/ A5/ G5/ E5 | F5/ A5/ D6/ A5/ B5/ A5/ F5 | E5/ G5/ C6/ E6/ D6/ C6/ B5/ A5/ | G5. E5/ G5- | E5/ G5/ C6/ G5/ A5/ G5/ E5 | F5/ A5/ D6/ A5/ B5/ C6/ D6 | E6/ D6/ C6/ A5/ B5/ G5/ A5/ B5/ | C6. G5/ C6-", 8)
    b = tune("A5/ E5/ A5/ B5/ C6/ B5/ A5 | F5/ C5/ F5/ A5/ C6/ A5/ F5 | G5/ D5/ G5/ B5/ D6/ B5/ G5 | E5/ G#5/ B5/ E6/ D6/ B5/ G#5 | A5/ E5/ A5/ B5/ C6/ D6/ E6 | F6/ E6/ D6/ C6/ A5/ C6/ F5 | E5/ A5/ C6/ E6/ D6/ C6/ B5/ G#5/ | A5. E5/ A5-", 8)
    pa = changes("C | Dm | C Am | G | C | Dm | F G | C")
    pb = changes("Am | F | G | E | Am | F | Am E | Am")
    kit = house("kick_hard", hat_tight=(-20, "x.xxx.xxx.xxx.xx"))
    x = part(s, kit, 8, fill(kit, roll="x...x...x.x.xxxx"))
    s.put("lead", a, x)
    s.put("arp", arp(pa, 8, "0123012301230123", low=60), x, 0.8)
    s.put("chords", comp(pa, 8, "..x...x...x...x.", low=60), x, 0.8)
    s.put("bass", bassline(pa, 8, "..r...r...r...ro", low=36, gate=0.9), x)
    y = part(s, {**kit, "ride": (-21, OFF)}, 8, fill(kit, roll="........o.o.oxxx"))
    s.put("lead", b, y)
    s.put("two", moved(b, -12), y, 0.7)
    s.put("arp", arp(pb, 8, "0213021302130213", low=60), y, 0.8)
    s.put("chords", comp(pb, 8, "x..x..x.x..x..x.", low=60), y)
    s.put("bass", bassline(pb, 8, "r.rrr.rrr.rrr.rr", low=33, gate=0.7), y)
    s.rise(y + 8, 4)
    # level two: an octave more of everything
    z = part(s, {**kit, "ride": (-20, OFF), "claps": (-11, BACK)}, 8, fill(kit, roll="x.x.x.x.xxxxxxxx"))
    s.put("lead", a + moved(a, 12), z, 0.9)
    s.put("two", moved(a, -12), z, 0.6)
    s.put("arp", arp(pa, 8, "0123012301230123", low=60), z)
    s.put("chords", comp(pa, 8, "x..x..x.x..x..x.", low=60), z)
    s.put("bass", bassline(pa, 8, "r.rrr.rrr.rrr.ro", low=36, gate=0.7), z)


@song("phonk", "漂移", "Phonk", 130, "party")
def phonk(s: Session):
    """ours: a car park at two in the morning"""
    s.track("bell", "cowbells", -19, verb=0.12, echo=0.08, cut=300)
    s.track("bell2", [("cowbells^12", 0)], -20, verb=0.2, echo=0.2, pan=0.3, cut=500)
    s.track("low", "808", -14.5, duck=0.25)
    s.track("choir", [("oohs", 0), ("pad", -3)], -22, verb=0.4, duck=0.5, cut=240, width=1.4)
    s.track("stab", [("stab", 0), ("hit", -5)], -20.5, verb=0.24, duck=0.3, cut=200, width=1.3)
    a = tune("C5/ C5// C5// Eb5/ C5/ Bb4/ C5/ G4 | C5/ C5// C5// Eb5/ F5/ Eb5/ C5/ Bb4 | Ab4/ Ab4// Ab4// C5/ Ab4/ G4/ Ab4/ Eb4 | G4/ G4// G4// Bb4/ G4/ B4/ D5/ G4 | C5/ C5// C5// Eb5/ C5/ Bb4/ C5/ G4 | C5/ C5// C5// Eb5/ F5/ G5/ F5/ Eb5 | Ab5/ G5/ F5/ Eb5/ F5/ Eb5/ C5/ Bb4/ | C5 G4/ Bb4/ C5-", 8)
    b = tune("G5/ r/ G5/ F5/ Eb5/ F5/ C5 | G5/ r/ G5/ F5/ Eb5/ D5/ C5 | Ab5/ r/ Ab5/ G5/ F5/ G5/ Eb5 | D5/ Eb5/ D5/ B4/ G4- | G5/ r/ G5/ F5/ Eb5/ F5/ C5 | G5/ r/ G5/ Bb5/ C6/ Bb5/ G5 | Ab5/ G5/ F5/ Eb5/ D5/ Eb5/ F5/ D5/ | C5 C5 C5-", 8)
    pa = changes("Cm | Cm | Ab | G | Cm | Cm | Ab Bb | Cm")
    kit = {"kick_hard": (-1, "x.....x...x..x.."), "clap": (-6, BACK), "hat_tight": (-14, "x.x.x.x.x.x.xxxxx.x.x.x.xxx.x.xx"), "ohat": (-17, "..............x."), "snare_trap": (-14, "...............x"), "crash": (-22, "x..............."+"................"*3)}
    x = part(s, kit, 8, {**kit, "clap": (-6, "....x...x.x.xxxx")})
    s.put("bell", a, x)
    s.put("low", bassline(pa, 8, "r-----r---r--r--", low=24 + 12, gate=1), x)
    s.put("choir", comp(pa, 8, "x---------------", low=60), x, 0.7)
    y = part(s, {**kit, "claps": (-10, BACK)}, 8, {**kit, "clap": (-6, "x...x...xxxxxxxx")})
    s.put("bell", b, y)
    s.put("bell2", a, y, 0.8)
    s.put("low", bassline(pa, 8, "r--r--r-r-r--ro-", low=36, gate=1), y)
    s.put("choir", comp(pa, 8, "x---------------", low=60), y)
    s.put("stab", comp(pa, 8, "x.......x.......", low=60), y)
    s.rise(y + 8, 4)
    four = {**kit, "kick_hard": (-1, FOUR), "ohat": (-14, OFF), "claps": (-10, BACK)}
    z = part(s, four, 8, {**four, "clap": (-6, "x.x.x.x.xxxxxxxx")})
    s.put("bell", a, z)
    s.put("bell2", moved(b, -12), z, 0.8)
    s.put("low", bassline(pa, 8, "..r...r...r...ro", low=36, gate=1), z)
    s.put("stab", comp(pa, 8, "x..x..x...x..x..", low=60), z)


@song("bhangra", "旁遮普鼓", "Bhangra", 104, "party", swing=0.3)
def bhangra(s: Session):
    """ours: a Punjabi wedding in Surrey, arms up"""
    s.track("tumbi", [("banjo", 0), ("remains", -1)], -18.5, verb=0.14, echo=0.12, cut=400)
    s.track("lead", [("mega", 0), ("remains", -2)], -16.8, verb=0.2, echo=0.12, cut=260)
    s.track("drone", [("sitar", 0), ("saws", -3)], -22, verb=0.2, duck=0.4, cut=200, width=1.3)
    s.track("bass", [("808", 0), ("bass", -3)], -16, duck=0.35)
    r1 = "E5// E5// G5// E5// A5// G5// E5// D5// E5// E5// G5// E5// D5// C5// D5// E5// | "
    r2 = "E5// E5// G5// E5// A5// B5// A5// G5// A5// G5// E5// D5// E5/ E5/ | "
    riff = tune(r1 + r2 + r1 + "G5// G5// A5// G5// E5// D5// C5// D5// E5// D5// C5// B4// A4/ A4/", 4)
    a = tune("A4/ C5/ D5/ E5/ E5. D5/ | E5/ G5/ E5/ D5/ C5 D5 | E5/ E5/ A5/ G5/ E5. D5/ | C5/ D5/ C5/ B4/ A4- | A4/ C5/ D5/ E5/ E5. G5/ | A5/ B5/ A5/ G5/ E5 G5 | A5/ A5/ G5/ E5/ D5/ E5/ G5/ E5/ | D5/ C5/ B4/ C5/ A4-", 8)
    p = changes("Am | Am | G | Am")
    pa = changes("Am | C G | Am | G Am | Am | F C | Am G | Em Am")
    dhol = {"kick": (0, "x.....x.x......."), "dhol_lo": (-7, "x.....x.x.....x."), "dhol_hi": (-12, "..x.xx..x.x.xx.x", 0.2), "claps": (-12, BACK), "tamb": (-20, "x.x.x.x.x.x.x.x."), "hat": (-22, "xoxoxoxoxoxoxoxo")}
    x = part(s, dhol, 8, {**dhol, "dhol_hi": (-11, "x.xxx.xxxxxxxxxx", 0.2)})
    s.put("tumbi", twice(riff, 16), x)
    s.put("bass", twice(bassline(p, 4, "r-----r-r-----5-", low=33, gate=1), 16), x)
    s.put("drone", twice(comp(p, 4, "x---------------", low=57), 16), x)
    y = part(s, {**dhol, "snare": (-11, BACK)}, 8, {**dhol, "dhol_hi": (-11, "xxxxxxxxxxxxxxxx", 0.2)})
    s.put("lead", a, y)
    s.put("tumbi", twice(riff, 16), y, 0.6)
    s.put("bass", bassline(pa, 8, "r-----r-r-----5-", low=33, gate=1), y)
    s.put("drone", comp(pa, 8, "x-------x-------", low=57), y)
    s.rise(y + 8, 4)
    big = {**dhol, "kick": (1, FOUR), "ride": (-21, OFF), "clap": (-9, BACK)}
    z = part(s, big, 8, {**big, "dhol_hi": (-11, "x.xxx.xxxxxxxxxx", 0.2)})
    s.put("lead", a + moved(a, 12), z, 0.9)
    s.put("tumbi", twice(riff, 16), z, 0.7)
    s.put("bass", bassline(pa, 8, "r-r---r-r-r---ro", low=33, gate=1), z)
    s.put("drone", comp(pa, 8, "x-------x-------", low=57), z)


@song("samba", "桑巴", "Samba", 124, "party")
def samba(s: Session):
    """ours: a street in February with no cars in it"""
    s.track("brass", [("mega", 0), ("remains", -2), ("brass", -7)], -16.6, verb=0.18, echo=0.08, cut=260)
    s.track("flute", [("flute", 0), ("steeldrum", -3), ("nice", -5)], -17.6, verb=0.24, echo=0.14, cut=320)
    s.track("cavaco", [("nylon^12", 0), ("steel", -2)], -20, verb=0.12, pan=-0.2, cut=260, duck=0.2)
    s.track("ep", "ep", -22, verb=0.2, duck=0.3, cut=200)
    s.track("bass", [("fingerbass", 0), ("bass", -2)], -17, duck=0.3)
    a = tune("G5/ E5// G5// r/ A5/ G5/ E5/ C5 | r/ D5/ E5/ G5/ A5/. G5// E5 | F5/ D5// F5// r/ A5/ G5/ F5/ D5 | r/ E5/ F5/ A5/ B5/. A5// G5 | G5/ E5// G5// r/ A5/ C6/ A5/ G5 | r/ C6/ B5/ A5/ G5/. A5// E5 | F5/ A5/ G5/ F5/ E5/ D5/ B4/ D5/ | C5 r/ G4// B4// C5-", 8)
    b = tune("E5. C5/ D5/ E5/ G5 | A5. G5/ E5- | F5. D5/ E5/ F5/ A5 | G5. F5/ D5- | E5. C5/ D5/ E5/ G5 | A5/ C6/ B5/ A5/ G5- | A5/ G5/ F5/ E5/ D5/ E5/ F5/ B4/ | C5. G4/ C5-", 8)
    pa = changes("C6 | Am7 | Dm7 | G7 | C6 | Am7 | Dm7 G7 | C6")
    bat = {"kick": (-3, "x...x...x...x..."), "surdo": (-6, "....x.......x.x."), "snare_ac": (-13, "xoxxoxxoxoxxoxxo"), "agogo_hi": (-14, "x.x...x.x....x..", 0.3), "agogo_lo": (-14, "....x......x...x", 0.3), "shaker": (-14, "xoxoxoxoxoxoxoxo"), "tamb": (-17, "xooxxooxxooxxoox", -0.3), "cuica": (-19, "......x.......x.", -0.4)}
    x = part(s, bat, 8, {**bat, "snare_ac": (-9, "x.xx.xx.xxxxxxxx"), "whistle_s": (-15, "x.x.x..........."), "surdo": (-6, "x...x...x.x.x.x.")})
    s.hit("whistle_l", x, -17)
    s.put("brass", a, x)
    s.put("cavaco", comp(pa, 8, "x.xx.xx.x.xx.xx.", low=62), x)
    s.put("ep", comp(pa, 8, "x-----x---x-----", low=57), x)
    s.put("bass", bassline(pa, 8, "r..r5..5r..r5..5", low=36), x)
    y = part(s, bat, 8, {**bat, "snare_ac": (-9, "xxx.xxx.xxxxxxxx"), "whistle_s": (-15, "x...x...x.x.x...")})
    s.put("flute", b, y)
    s.put("cavaco", comp(pa, 8, "x.xx.xx.x.xx.xx.", low=62), y)
    s.put("ep", comp(pa, 8, "x-----x---x-----", low=57), y)
    s.put("bass", bassline(pa, 8, "r..r5..5r..r5..5", low=36), y)
    s.rise(y + 8, 4)
    z = part(s, {**bat, "clap": (-10, BACK), "ohat": (-17, OFF), "kick": (-1, FOUR)}, 8, {**bat, "snare_ac": (-9, "xxxxxxxxxxxxxxxx")})
    s.hit("whistle_l", z, -17)
    s.put("brass", a + moved(a, 12), z, 0.95)
    s.put("flute", b, z, 0.7)
    s.put("cavaco", comp(pa, 8, "x.xx.xx.x.xx.xx.", low=62), z)
    s.put("bass", bassline(pa, 8, "r..ro..or..ro..o", low=36), z)
