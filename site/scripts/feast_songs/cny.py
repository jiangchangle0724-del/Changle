"""春节的歌: what the site's radio plays from January 21 to the lanterns (src/lib/feasts.ts), arranged here for the instruments
a village band has: suona, flute, strings plucked and hammered, a drum, a pair of cymbals, a small gong.

The tunes are folk songs, taken down between 1884 and 1956; the youngest is Nie Er's Golden Snake (1934; he died in 1935),
itself an old tune played backwards. Each has a beginning and an end (the last bar rings out), so one can follow another.
`calm`: for mornings and late nights. What they are played on: band.py.
"""
from band import *  # noqa: F401, F403
from band import book, end, ring, sec, tied, under

SONGS, song = book()

#: 咚咚锵: the drum and the cymbals answer the end of a line
ANSWER = {"taiko_lo": (-9, "........x.x....."), "china": (-16, "............x..."), "gong_s": (-15, "........-.-.x...")}
ROLL = {"taiko": (-10, "x..x..x.xxxxxxxx"), "china": (-15, "............x.x."), "gong_s": (-14, "x...x...x.x.xxxx")}
pluck = lambda prog, bars, low=57: arp(prog, bars, "0.2.1.2.0.2.1.2.", low=low, vel=0.6)  # noqa: E731


def broken(prog, bars, low, order=(0, 1, 2, 3, 4, 3, 2, 1), step=0.5, vel=0.55):
    """a zither's hand going up and down a chord, spread wide: the root, its fifth, its octave, then the chord above"""
    out = []
    for i in range(int(bars * 4 / step)):
        start, n, b, pcs = studio.at_chord(prog, i * step)
        root = low + (b - low) % 12
        v = [root, root + 7] + [m + up for up in (0, 12, 24) for m in studio.voiced(pcs, root + 12)]
        out.append((i * step, max(step, min(step * 2.2, start + n - i * step)), v[order[i % len(order)]], vel + (0.08 if i % len(order) == 0 else 0)))
    return out


# ---------------------------------------------------------------- for a party


@song("goldsnake", "金蛇狂舞", "Dance of the Golden Snake", 132)
def goldsnake(s: Session):
    """Nie Er (1934), out of an old tune played backwards: dragons down the street, drums before and behind them"""
    s.track("suona", [("shanai", 0), ("trumpet", -6)], -17.2, verb=0.2, echo=0.06, cut=300)
    s.track("flute", [("piccolo", 0), ("flute^12", -3)], -18, pan=0.18, verb=0.24, cut=400)
    s.track("strings", [("fiddle", 0), ("violin", -2), ("strings", -4)], -18, pan=-0.12, verb=0.24, cut=220, width=1.3)
    s.track("pipa", [("shamisen", 0), ("koto", -3), ("dulcimer^12", -5)], -18.6, pan=-0.2, verb=0.18, cut=180, width=1.3)
    s.track("brass", [("brass", 0), ("trombone", -4)], -20.5, verb=0.22, cut=160)
    s.track("bass", [("fingerbass", 0), ("cello", -6)], -17, duck=0.3)
    one = "A4/ D5/ D5/ A4/ C5/ B4/ A4/ G4// A4// | C5/ C5/ E4/ G4/ A4/ A4// C5// A4// G4// E4// G4// | D4/ E4/ E4/ D4/ "
    a = tune(one + one.replace("|", "|"), 5)
    b = tune("D5/ D5/ C5/ C5/ D5/ D5/ A4 | A4/ D5/ C5/ E4/ G4/ A4. | C5/ A4/ A4/ C5/ D5/ D5/ E5 | G5/ E5/ G5/ G5/ E5/ D5. | D5/ E5/ D5/ C5/ A4-", 5)
    pa = changes("D . Am . | C . Am . | D . D . | Am . C . | Am . D .")
    pb = changes("D C D . | D C G Am | Am . D C | G . C D | D C Am .")
    kit = {"kick": (-3, "x...x...x...x..."), "taiko": (-12, "x..x..x.x..x.xx."), "gong_s": (-17, "..x...x...x...x."), "wood_hi": (-20, "x.xxx.xxx.xxx.xx"), "china": (-20, "....x.......x...")}
    # the drums come round the corner
    x = sec(s, 2, {"taiko_lo": (-8, "x...x...x.x.x..."), "taiko": (-12, "..x...x...xxxxxx"), "gong_s": (-15, "x...x...x...x.x."), "china": (-17, "x.......x......."), "wood_hi": (-19, "x.xxx.xxx.xxx.xx")}, last=ROLL)
    s.hit("cym_orch", x, -14)
    # the plucked strings have it, the flute goes over them
    y = sec(s, 5, {**kit, "kick": (-4, "x.......x.......")})
    s.put("pipa", a, y)
    s.put("flute", moved(a, 12), y, 0.7)
    s.put("bass", bassline(pa, 5, "r...r...r...r...", low=33), y)
    z = sec(s, 5, kit, last=ROLL)
    s.put("strings", b, z)
    s.put("suona", b, z, 0.8)
    s.put("pipa", comp(pb, 5, "x.xxx.xxx.xxx.xx", low=57, gate=0.6), z, 0.7)
    s.put("bass", bassline(pb, 5, "r.r.r.r.r.r.r.r.", low=33), z)
    # question and answer, each shorter than the last, till they are on top of each other
    q = sec(s, 4, {"taiko": (-10, "x..xx..xx..xx..x"), "wood_hi": (-18, "x.x.x.x.x.x.x.x."), "gong_s": (-16, "....x.......x...")}, last=ROLL)
    ask = tune("A4/ D5/ D5/ A4/ r- | C5/ D5/ C5/ A4/ r- | D5/ D5/ r C5/ C5/ r | A4// A4// r/ C5// C5// r/ D5// D5// r/ E5// E5// r/", 4)
    say = tune("r- D5/ G5/ G5/ D5/ | r- G5/ A5/ G5/ E5/ | r G5/ G5/ r E5/ E5/ | r/ D5// D5// r/ E5// E5// r/ G5// G5// r/ A5// A5//", 4)
    s.put("suona", ask, q)
    s.put("strings", ask, q, 0.8)
    s.put("flute", moved(say, 12), q)
    s.put("pipa", say, q, 0.9)
    s.put("bass", bassline(changes("D | C | G C | Am C D G"), 4, "r...r...r...r...", low=33), q)
    # all of it
    for k in range(2):
        d = sec(s, 5, {**kit, "claps": (-13, "....x.......x..."), "ohat": (-19, "..x...x...x...x.")}, last=ROLL if k else None)
        s.land(d, -1)
        t, p = (a, pa) if not k else (b, pb)
        for name, up, gain in (("suona", 0, 1), ("strings", 12, 0.8), ("flute", 12, 0.8), ("pipa", 0, 0.8)):
            s.put(name, moved(t, up), d, gain)
        s.put("brass", comp(p, 5, "x--x--x-x--x--x-", low=57), d)
        s.put("bass", bassline(p, 5, "r.r.r.r.r.r.r.ro", low=33), d)
    f = sec(s, 5, {**kit, "claps": (-13, "....x.......x..."), "ride": (-22, "x.x.x.x.x.x.x.x.")}, last=ROLL)
    s.land(f, -2)
    for name, up, gain in (("suona", 0, 1), ("strings", 12, 0.85), ("flute", 12, 0.9), ("pipa", 0, 0.9)):
        s.put(name, moved(a, up), f, gain)
    s.put("brass", comp(pa, 5, "x--x--x-x--x--x-", low=57), f)
    s.put("bass", bassline(pa, 5, "r.r.r.r.r.r.r.ro", low=33), f)
    end(s, [("suona", ring("D5", 1.6), 1), ("strings", ring("A4+D5+D6", 1.6), 1), ("flute", ring("D6", 1.6), 1), ("pipa", ring("D4+A4+D5", 1.2), 1), ("brass", ring("D4+F#4+A4", 1.2), 1), ("bass", ring("D2", 1.6), 1)], 1, [("cym_orch", -10), ("taiko_lo", -8), ("china", -12), ("gong_s", -12)])


@song("thunder", "旱天雷", "Thunder in a Dry Season", 138)
def thunder(s: Session):
    """Cantonese, written down in 1921: rain at last, and everybody runs out into it"""
    s.track("yangqin", [("dulcimer", 0), ("koto", -4)], -17, pan=-0.12, verb=0.2, cut=200, width=1.4)
    s.track("gaohu", [("fiddle", 0), ("violin", -2)], -17.2, pan=0.1, verb=0.26, cut=280)
    s.track("flute", [("flute", 0), ("piccolo", -8)], -18.4, pan=0.2, verb=0.28, cut=300)
    s.track("ruan", [("nylon", 0), ("shamisen", -5)], -20, pan=-0.25, verb=0.14, cut=130)
    s.track("bass", [("fingerbass", 0), ("cello", -5)], -17.4)
    one = tune("""G4 G5 G4/ r/ A5// G5// E5// G5// | D5 G4 D5/ r/ r | G5. A5/ B4/. D5// B4/ A4/ | G4 G4/. A4// G4/ G5 A5/ | B4/. D6// B5// D6// B5// A5// G5/ C6/ E5/ G5/ | A5 A5/. B5// A5/ A5 G5/ |
        C5 C5/. A4// C5/ D5/ A5// G5// E5// G5// | D5/ r/ D5/ r/ D5/ r/ r | r/ C5/ r/ C5/ r/ C5/ r/ C5/ | r/ D5/ D5/. E5// D5/ D5 E5/ | G5 C6/ A5/ G5/. A5// G5/ E5/ | D5/ r/ r r-""", 12)
    two = tune("""A4/. C5// D5// G5// E5// D5// B4/. D5// A4/ C5/ | G4-- r/ A5/ | G5/. A5// C6/. B5// A5// C6// A5// G5// F5/ E5/ | G5. A5/ G5/. A5// C6/ B5/ |
        A5/ r// C6// A5// C6// A5// G5// E5// D5// E5// G5// A5// G5// A5// C6// | G5. A5/ G5/ G5 C6/ | A5-- r/ E5// G5// | D5/. E5// C5/. A4// D5/. E5// A5// C6// A5// G5// | E5-- G5/. E5// |
        D5/. E5// D5// E5// D5// B4// A4/ E5/ G4/ A4/ | C5/ A4/ C5 C5 G5// D5// E5// B4// | A4/ G4 G5/ E5/ r// F5// E5// F5// E5// D5// | C5. G5/ G4// G5// G5// G5// G4// G5// G5// G5// | A4/. C5// D5// G5// E5// D5// B4/. D5// A4// G4// A4// C5// | G4---""", 15)
    p1 = changes("G . C . | G . . . | C . G . | G . . . | G . C . | Am . . . | C . . . | Dm . . . | C . . . | Dm . . . | C . . . | G . . .")
    p2 = changes("Dm . G . | G . . . | C . F . | G . C . | Am . . . | G . . . | Am . . . | Dm . Am . | C . . . | Dm . Am . | C . . . | Am . F . | C . G . | Dm . G . | G . . .")
    kit = {"bd_soft": (-6, "x...x...x...x..."), "wood_hi": (-18, "x.xx.xx.x.xx.xx."), "wood_lo": (-20, "..x...x...x...x."), "shaker": (-23, "-.o.-.o.-.o.-.o.")}
    a = sec(s, 1, {"taiko": (-10, "x.xxx.xxx.xxxxxx"), "china": (-16, "x...........x...")})
    s.hit("cym_orch", a, -15)
    b = sec(s, 12, {**kit, "gong_s": (-19, "............x...")}, last={**kit, **ANSWER})
    s.put("yangqin", one, b)
    s.put("gaohu", one, b, 0.75)
    s.put("ruan", comp(p1, 12, "..x...x...x...x.", low=55, gate=0.5), b)
    s.put("bass", bassline(p1, 12, "r...5...r...5...", low=31), b)
    c = sec(s, 15, {**kit, "taiko": (-14, "x..x......x....."), "tamb": (-21, "..x...x...x...x.")}, last=ROLL)
    s.hit("cym_orch", c, -16)
    s.put("gaohu", two, c)
    s.put("flute", moved(two, 0), c, 0.8)
    s.put("yangqin", two, c, 0.8)
    s.put("ruan", comp(p2, 15, "..x...x...x...x.", low=55, gate=0.5), c)
    s.put("bass", bassline(p2, 15, "r...5...r...5...", low=31), c)
    d = sec(s, 6, {**kit, "taiko": (-12, "x..x..x.x..x..x."), "claps": (-15, "....x.......x..."), "china": (-20, "....x.......x...")}, last=ROLL)
    s.land(d, -3)
    head = [n for n in one if n[0] < 24]
    for name, up, gain in (("gaohu", 0, 1), ("flute", 12, 0.75), ("yangqin", 0, 1)):
        s.put(name, moved(head, up), d, gain)
    s.put("ruan", comp(p1, 6, "x.xxx.xxx.xxx.xx", low=55, gate=0.5), d, 0.9)
    s.put("bass", bassline(p1, 6, "r.r.5.r.r.r.5.r.", low=31), d)
    end(s, [("gaohu", ring("G5", 1.6), 1), ("yangqin", ring("G4+D5+G5", 1.6), 1), ("flute", ring("G6", 1.4), 0.8), ("ruan", ring("G3+D4+G4", 1), 1), ("bass", ring("G1", 1.6), 1)], 1, [("cym_orch", -12), ("taiko_lo", -9), ("gong_s", -13)])


@song("fengyang", "凤阳花鼓", "The Flower Drum of Fengyang", 122)
def fengyang(s: Session):
    """Anhui, from the days when a drum and a gong could feed a family on the road: the last lines are the drum's own words"""
    s.track("voice", [("flute", 0), ("panflute", -4)], -17.6, pan=0.1, verb=0.28, cut=260)
    s.track("erhu", [("fiddle", 0), ("violin", -3)], -17.4, pan=-0.12, verb=0.28, cut=220)
    s.track("suona", [("shanai", 0)], -18.6, pan=0.2, verb=0.22, cut=300)
    s.track("pipa", [("shamisen", 0), ("koto", -2)], -19.4, pan=-0.22, verb=0.16, cut=180, width=1.2)
    s.track("bass", [("fingerbass", 0), ("cello", -6)], -17.4)
    s.track("bells", [("glock", 0), ("celesta", -4)], -23, verb=0.3, cut=400)
    t = tune("""Bb4/ G4/ F4/ G4/ Bb4- | G4/ Bb4/ C5/ Eb5/ Bb4- | Bb4/ Bb4 Eb5/ C5 Bb4/ G4/ | F4/ Bb4/ G4/ F4/ Eb4- | Eb4/ Eb4 C4/ Bb4 Bb4/ G4/ | F4/ F4/ F4/ G4/ Bb4- | Bb4/ Bb4 Eb5/ C5 Bb4/ G4/ | F4/ Bb4/ G4/ F4/ Eb4- |
        Bb4 Bb4// G4// F4/ Eb4/ F4/ G4/ Bb4/ | F4/ Eb4/ C4/ F4/ Eb4- | Bb4 G4/ F4/ Eb4/ C4/ Eb4 | Bb4 G4/ F4/ Eb4/ C4/ Eb4 | Bb4 G4/ r/ Bb4 G4/ r/ | Bb4/ Eb4/ Bb4/ Eb4/ Eb4/ C4/ Eb4 | Eb4/ Eb4/ Eb4/ C4/ Eb4-""", 15)
    p = changes("Eb . Bb . | Cm . Eb . | Eb . Cm . | Bb . Eb . | Cm . Eb . | Bb . . . | Eb . Cm . | Bb . Eb . | Eb . Bb . | Bb . Eb . | Eb . Cm . | Eb . Cm . | Eb . . . | Eb . Cm . | Cm . Eb .")
    drum_ = {"taiko": (-12, "x..x..x.x..x..x."), "wood_hi": (-19, "x.x.x.x.x.x.x.x."), "bd_soft": (-8, "x.......x.......")}
    words = {"taiko_lo": (-9, "x.....x.x.....x."), "gong_s": (-14, "......x.......x."), "china": (-19, "......x.......x."), "wood_hi": (-18, "x.x.x.x.x.x.x.x.")}  # 得儿铃当飘一飘
    a = sec(s, 2, {"taiko": (-11, "x..x..x.x.xxx.x."), "gong_s": (-15, "....x.......x..."), "wood_hi": (-19, "x.x.x.x.x.x.x.x.")})
    s.put("pipa", pluck(changes("Eb . Cm . | Eb . Bb ."), 2, 58), a)
    for k, (lead, second) in enumerate((("voice", None), ("erhu", "voice"))):
        b = sec(s, 8, drum_ if not k else {**drum_, "tamb": (-20, "..x...x...x...x."), "claps": (-16, "....x.......x...")}, last={**drum_, **ANSWER})
        c = sec(s, 7, words, last=ROLL if k else {**words, **ANSWER})
        if k:
            s.hit("cym_orch", b, -16)
        s.put(lead, moved(t, 12), b)
        if second:
            s.put(second, moved(under(t, p), 12), b, 0.6)
            s.put("bells", [(x[0], x[1], x[2] + 24, x[3]) for x in t if abs(x[0] % 2) < 0.01], b)
        s.put("suona", [(x[0] - 32, x[1], x[2] + 12, x[3]) for x in t if x[0] >= (40 if k else 48)], c, 0.8)
        s.put("pipa", pluck(p, 15, 58), b)
        s.put("bass", bassline(p, 15, "r...5...r...5...", low=34), b)
    end(s, [("voice", ring("Eb6", 1.8), 0.8), ("erhu", ring("Bb5", 1.8), 0.9), ("suona", ring("Eb5", 1.4), 0.9), ("pipa", ring("Eb4+Bb4+Eb5", 1.2), 1), ("bass", ring("Eb2", 1.8), 1), ("bells", ring("Eb6+Bb6", 1.6), 1)], 1, [("taiko_lo", -8), ("china", -13), ("gong_s", -12)])


@song("bride", "迎亲", "The Bride Comes by", 112)
def bride(s: Session):
    """a wedding march, taken down in Shanghai in 1884: a red chair on eight shoulders, and the whole street behind it"""
    s.track("suona", [("shanai", 0), ("oboe", -5)], -17, verb=0.22, cut=300)
    s.track("flute", [("piccolo", 0), ("flute^12", -2)], -18.6, pan=0.2, verb=0.26, cut=400)
    s.track("sheng", [("accordion", 0), ("harmonica", -6)], -21.5, pan=-0.2, verb=0.2, cut=200, width=1.2)
    s.track("pipa", [("shamisen", 0), ("dulcimer", -3)], -19.6, pan=-0.12, verb=0.16, cut=180, width=1.3)
    s.track("bass", [("fingerbass", 0), ("tuba", -6)], -17.4)
    t = tune("D5 E5/ D5/ C5 A4/ G4// A4// | C5 D5/ E5 E5// D5// C5// D5// G5/ | r/ E5// D5// C5/ D5/ A4 A4/ D5/ | C5/. A4// G4 A4// C5// D5/ E5// D5// C5/ | D5/ G5/ E5// D5// C5/ A4/ D5/ E5/ A4/ | C5 E5/ G5/ E5// D5// C5/ A4// C5// D5/ | G5/ D5/ E5 E5/ D5// E5// G5 | A5// G5// E5/ D5/ E5/ D5-", 8)
    p = changes("G . C . | C . C . | C . Am . | C . C . | G C Am Am | C . C . | G C C G | Am . G .")
    kit = {"taiko": (-12, "x..xx..xx..xx.x."), "gong_s": (-15, "....x.......x..."), "china": (-19, "....x.......x..."), "wood_hi": (-20, "x.xxx.xxx.xxx.xx"), "bd_soft": (-7, "x...x...x...x...")}
    a = sec(s, 2, {"taiko_lo": (-9, "x...x...x...x..."), "gong_s": (-14, "..x...x...x...x."), "china": (-17, "x...x...x...x.x."), "wood_hi": (-19, "x.xxx.xxx.xxx.xx")})
    s.put("sheng", comp(changes("G . C . | Am . G ."), 2, "x---x---x---x---", low=57), a, 0.7)
    for k in range(3):
        b = sec(s, 8, kit if k != 1 else {"wood_hi": (-18, "x.xxx.xxx.xxx.xx"), "bd_soft": (-9, "x.......x......."), "gong_s": (-19, "............x...")}, last=ROLL)
        if k != 1:
            s.hit("cym_orch", b, -15)
            s.put("suona", t, b)
        if k:
            s.put("flute", moved(t, 12), b, 1 if k == 1 else 0.8)
        s.put("pipa", t if k == 1 else comp(p, 8, "x.xxx.xxx.xxx.xx", low=57, gate=0.6), b, 0.9 if k == 1 else 0.7)
        s.put("sheng", comp(p, 8, "x---x---x---x---", low=57), b, 0.8 if k != 1 else 0.55)
        s.put("bass", bassline(p, 8, "r...5...r...5...", low=31), b)
        if k == 2:
            s.put("suona", under(t, p), b, 0.5)
    end(s, [("suona", ring("D5", 1.8), 1), ("flute", ring("D6", 1.8), 0.9), ("sheng", ring("G3+D4+G4", 1.8), 1), ("pipa", ring("G4+D5", 1.2), 1), ("bass", ring("G1", 1.8), 1)], 1, [("cym_orch", -11), ("taiko_lo", -9), ("gong_s", -12)])


@song("visit", "拜年", "A New Year's Visit", 100, swing=0.12)
def visit(s: Session):
    """a folk song about going from door to door on the first morning: tangerines in both hands"""
    s.track("flute", [("flute", 0), ("piccolo", -9)], -17.4, pan=0.1, verb=0.28, cut=260)
    s.track("pipa", [("koto", 0), ("shamisen", -3)], -18, pan=-0.15, verb=0.2, cut=180, width=1.3)
    s.track("erhu", [("fiddle", 0), ("violin", -3)], -18.4, pan=0.18, verb=0.28, cut=220)
    s.track("mar", [("marimba", 0), ("dulcimer", -5)], -20, pan=-0.28, verb=0.16, cut=180)
    s.track("bass", [("upright", 0), ("fingerbass", -4)], -17.4)
    t = tune("""F4/. D4// F4// D4// F4/ D4// Eb4// D4// C4// Bb4/. G4// | C4/ D4// A4// G4// A4// G4// F4// D4- | F4/ F4// D4// F4/ F4// F4// D4//. F4/// D4// C4// Bb3/ Bb3// G4// | D4/ D4// A4// G4// A4// G4// F4// D4- |
        F4// F4// F4// G4// Bb4 D4/ D4// F4// D4 | C4/ C4// D4// F4// G4// Eb4// D4// C4. C4// D4// | D4// F4// F4// D4// F4/ F4// F4// D4// F4// D4// C4// Bb3 | C4// D4// D4// F4// C4// D4// A4// G4// F4/. G4// Bb4// G4// Bb4// C4// | F4---""", 9)
    p = changes("Bb . . . | F . Bb . | Bb . . . | Gm . Bb . | Bb . . . | F . . . | Bb . . . | F . Bb . | F . . .")
    kit = {"bd_soft": (-6, "x.....x.x.....x."), "wood_hi": (-17, "x..x..x.x..x..x."), "wood_lo": (-19, "..x..x....x..x.."), "shaker": (-22, "-o-o-o-o-o-o-o-o"), "claps": (-19, "....x.......x...")}
    a = sec(s, 2, {"wood_hi": (-17, "x..x..x.x..x..x."), "wood_lo": (-19, "..x..x....x..x.."), "gong_s": (-19, "............x...")})
    s.put("mar", pluck(changes("Bb . Gm . | F . . ."), 2, 58), a)
    b = sec(s, 9, kit, last={**kit, **ANSWER})
    s.put("pipa", moved(t, 12), b)
    s.put("mar", pluck(p, 9, 58), b)
    s.put("bass", bassline(p, 9, "r.....5.r.....5.", low=34), b)
    c = sec(s, 9, {**kit, "tamb": (-20, "..x...x...x...x."), "taiko": (-15, "x..x......x.....")}, last={**kit, **ANSWER})
    s.hit("cym_orch", c, -19)
    s.put("flute", moved(t, 24), c)
    s.put("erhu", moved(under(t, p), 12), c, 0.7)
    s.put("pipa", moved(t, 12), c, 0.6)
    s.put("mar", pluck(p, 9, 58), c)
    s.put("bass", bassline(p, 9, "r.....5.r.....5.", low=34), c)
    end(s, [("flute", ring("F6", 2), 0.8), ("pipa", ring("F4+C5+F5", 1.6), 1), ("erhu", ring("A5", 2), 0.7), ("mar", ring("F4+A4+C5", 1.6), 1), ("bass", ring("F1", 2), 1)], 1, [("gong_s", -15), ("wood_hi", -14)])


# ---------------------------------------------------------------- for a morning, or late at night


@song("babeats", "老八板", "Eight Beats", 84, calm=True)
def babeats(s: Session):
    """the tune hundreds of others are made of, as it was printed in 1899: a zither, then a flute from the other bank"""
    s.track("zheng", [("koto", 0), ("nylon", -6)], -17.8, pan=-0.12, verb=0.36, cut=90, width=1.3, long=2.4)
    s.track("flute", [("panflute", 0), ("flute", -3)], -18.4, pan=0.14, verb=0.42, cut=240, long=2.6)
    s.track("strings", "strings2", -23, verb=0.46, cut=180, width=1.5, long=2.8)
    s.track("cello", "cello", -21, verb=0.32, cut=70, long=2.4)
    t = tune("A4 A4 D4 G4 | F4- C4 D4 | F4- D4 F4 | F4 A4 G4- | A4 A4 D4 G4 | F4- C4 D4 | F4- A4 G4 | F4 D4 C4- | C5 C5 A4 A4 | C5 D5 C5 A4 | G4- A4 G4 | F4- D4 F4 | G4- A4 G4 | G4 A4 C5- | C5 D5 F5- | D5 F5 F5 D5 | C5- C5 D5 | C5 A4 G4- | G4 C5 C5 G4 | A4 C5 A4 G4 | F4---", 21)
    p = changes("Dm . . . | F . . . | F . Dm . | F . C . | Dm . . . | F . . . | F . . . | Dm . C . | F . . . | F . . . | C . . . | F . Dm . | C . . . | C . F . | F . . . | Dm . . . | F . . . | F . C . | C . . . | F . C . | F . . .")
    left = broken(p, 21, 41)
    a = sec(s, 1)
    s.put("zheng", broken(changes("F"), 1, 41), a)
    b = sec(s, 10)
    s.put("zheng", [n for n in t if n[0] < 40], b)
    s.put("zheng", [n for n in left if n[0] < 40], b, 0.8)
    s.put("strings", [n for n in comp(p, 21, "x-------x-------", low=57) if n[0] < 40], b, 0.45)
    c = sec(s, 11, {"wood_lo": (-29, "x.......x.......")})
    late = lambda notes: [(x[0] - 40, *x[1:]) for x in notes if x[0] >= 40]  # noqa: E731
    s.put("flute", moved(late(t), 0), c)
    s.put("zheng", late(left), c)
    s.put("zheng", moved(late(t), 12), c, 0.5)
    s.put("strings", late(comp(p, 21, "x-------x-------", low=57)), c, 0.8)
    s.put("cello", late(bassline(p, 21, "r-------------..", low=36)), c, 0.6)
    end(s, [("zheng", broken(changes("F"), 1, 41, order=(0, 2, 3, 4, 5, 6, 7, 8))[:7], 1), ("strings", ring("F3+C4+A4", 3.4), 0.7), ("flute", ring("C5", 3), 0.5)], 1, [("chime", -28)])


@song("bamboo", "紫竹调", "Purple Bamboo", 74, calm=True)
def bamboo(s: Session):
    """south of the river: somebody is making a flute for a child"""
    s.track("flute", [("flute", 0), ("panflute", -4)], -17.6, pan=0.12, verb=0.4, cut=240, long=2.4)
    s.track("zheng", [("koto", 0), ("harp", -4)], -18.8, pan=-0.14, verb=0.36, cut=100, width=1.3, long=2.2)
    s.track("erhu", [("fiddle", 0), ("violin", -2)], -19, pan=-0.05, verb=0.38, cut=200, long=2.4)
    s.track("strings", "strings2", -23, verb=0.46, cut=180, width=1.5, long=2.8)
    s.track("bass", [("cello", 0), ("upright", -4)], -20, verb=0.24, cut=60, long=2.0)
    t = tune("""G4/. A4// C5/ D5/ A4/ G4/ E4 | G4/ D4/ E4/ G4/ G4/ C4. | E4/ G4/ E4/ G4/ D4// E4// D4// C4// C4 | C4/ G3. D5/ D5// C5// A4// G4// E4/ | G4- E4//. G4/// E4// G4// A4// G4// A4// C5// | G4- G4/. A4// C5/ D5/ |
        A4/ G4/ G4// E4// D4/ G4/ D4/ E4/ G4/ | G4/ C4. C4/. A3// G4/ G4// E4// | D4// E4// D4// C4// D4 E4/ E4// G4// G4/ A3/ | C4/. D4// B3// A3// G3/ A3- | C4/. A3// G4/ G4// E4// D4// E4// D4// C4// D4 | A4/ C5/ A4// C5/. D5 C5/ C5// G4// | A4/ D5/ D5// C5// A4/ G4-""", 13)
    p = changes("C . . . | G . C . | C . Am . | C . Am . | C . . . | C . . . | C . G . | C . Am . | Dm . C . | Am . . . | C . Dm . | Am . . . | Dm . G .")
    a = sec(s, 1)
    s.put("zheng", broken(changes("C . G ."), 1, 43), a)
    b = sec(s, 13, {"wood_lo": (-28, "x.......x..."[:8] * 2)})
    s.put("flute", moved(t, 12), b)
    s.put("zheng", broken(p, 13, 43), b)
    s.put("strings", comp(p, 13, "x-------x-------", low=57), b, 0.5)
    s.put("erhu", [n for n in moved(under(t, p), 0) if n[0] >= 16], b, 0.55)
    s.put("bass", bassline(p, 13, "r-------r-------", low=36), b, 0.8)
    c = sec(s, 4)
    s.put("erhu", moved([n for n in t if n[0] < 16], 12), c, 0.9)
    s.put("zheng", broken(p, 4, 43), c)
    s.put("strings", comp(p, 4, "x-------x-------", low=57), c, 0.7)
    s.put("bass", bassline(p, 4, "r-------r-------", low=36), c, 0.8)
    end(s, [("flute", tune("r G5/ A5/ G5-", None), 0.6), ("zheng", broken(changes("C"), 1, 48, order=(0, 2, 3, 4, 5, 6, 7, 8))[:7], 1), ("strings", ring("C4+G4+E5", 3.4), 0.6), ("bass", ring("C2+G2", 3), 0.7)], 1, [("chime", -28)])


@song("jasmineslow", "茉莉花（慢）", "Jasmine Flower, slowly", 70, calm=True)
def jasmineslow(s: Session):
    """the oldest one the rest of the world knows (in print in London since 1804), on two strings and a harp"""
    s.track("erhu", [("fiddle", 0), ("violin", -1)], -17.4, pan=0.08, verb=0.4, cut=200, long=2.6)
    s.track("harp", [("harp", 0), ("koto", -5)], -19, pan=-0.16, verb=0.38, cut=100, width=1.2, long=2.4)
    s.track("strings", [("strings", 0), ("strings2", -2)], -21.5, verb=0.48, cut=160, width=1.5, long=2.8)
    s.track("cello", "cello", -20.5, verb=0.32, cut=70, long=2.4)
    s.track("cel", "celesta", -23, pan=0.2, verb=0.42, cut=300, long=2.4)
    t = tune("A4 A4/ C5/ D5/ F5/ F5/ D5/ | C5 C5/ D5/ C5- | A4 A4/ C5/ D5/ F5/ F5/ D5/ | C5 C5/ D5/ C5- | C5 C5 C5 A4/ C5/ | D5 D5 C5- | A4 G4/ A4/ C5 A4/ G4/ | F4 F4/ G4/ F4- | A4/ G4/ F4/ A4/ G4. A4/ | C5 D5/ F5/ C5- | G4 A4/ C5/ G4/ A4/ F4/ D4/ | C4- D4 F4 | G4. A4/ F4/ G4/ F4/ D4/ | C4--- ", 14)
    p = changes("F . Bb . | F . . . | F . Bb . | F . . . | F . . . | Bb . F . | F . Am . | Bb . F . | Dm . Gm . | F . . . | C . Dm . | C . Dm . | Gm . Dm . | C . . .")
    a = sec(s, 1)
    s.put("harp", broken(changes("F"), 1, 41), a)
    b = sec(s, 14)
    s.put("erhu", t, b)
    s.put("harp", broken(p, 14, 41), b)
    s.put("strings", comp(p, 14, "x-------x-------", low=57), b, 0.55)
    s.put("cello", bassline(p, 14, "r-------r-------", low=36), b, 0.6)
    s.put("cel", [n for n in moved(t, 12) if 16 <= n[0] < 32], b, 0.6)
    s.put("strings", moved([n for n in t if n[0] >= 32], 12), b, 0.5)
    c = sec(s, 2)
    s.put("cel", tune("A5 A5/ C6/ D6/ F6/ F6/ D6/ | C6 C6/ D6/ C6-", 2), c, 0.8)
    s.put("harp", broken(changes("F . Bb . | F"), 2, 41), c)
    s.put("strings", comp(changes("F . Bb . | F"), 2, "x-------x-------", low=57), c, 0.7)
    end(s, [("erhu", ring("F5", 3), 0.6), ("harp", broken(changes("F"), 1, 41, order=(0, 2, 3, 4, 5, 6, 7, 8))[:7], 1), ("strings", ring("F3+C4+A4", 3.4), 0.7), ("cello", ring("F2", 3.4), 0.6)], 1, [("chime", -28)])


@song("musicbox", "新年好（八音盒）", "Happy New Year, on a music box", 92, calm=True)
def musicbox(s: Session):
    """every child's New Year song (the tune is Clementine's, 1884), before anybody else in the house is up. In threes"""
    s.track("box", [("musicbox", 0), ("celesta", -4)], -17.6, verb=0.42, cut=300, long=2.4)
    s.track("harp", [("harp", 0), ("nylon", -5)], -20.5, pan=-0.16, verb=0.34, cut=110, long=2.2)
    s.track("strings", "strings2", -23.5, verb=0.46, cut=180, width=1.5, long=2.8)
    s.track("flute", "flute", -20.5, pan=0.16, verb=0.4, cut=240, long=2.4)
    s.track("cello", "cello", -22, verb=0.32, cut=70, long=2.4)
    t = tune("C5t/ C5t/ C5t G4t E5t/ E5t/ E5t C5t | C5t/ E5t/ G5t G5t F5t/ E5t/ D5-t | D5t/ E5t/ F5t F5t E5t/ D5t/ E5t C5t | C5t/ E5t/ D5t G4t B4t/ D5t/ C5-t", 4)
    p = changes("C . C . | C . G . | G . C . | G . C .")
    three = lambda prog, bars, low: [(i * 2 + k * 2 / 3, 0.9, studio.voiced(studio.at_chord(prog, i * 2)[3], low)[(0, 1, 2)[k]] - (12 if not k else 0), 0.6 if not k else 0.48) for i in range(int(bars * 2)) for k in range(3)]  # noqa: E731
    a = sec(s, 1)
    s.put("box", tune("G5t C6t E6t G5t C6t E6t", None), a, 0.6)
    for k in range(4):
        b = sec(s, 4)
        s.put("box", moved(t, 12), b, 0.95 if k != 1 else 0.6)
        s.put("harp", three(p, 4, 60), b)
        if k:
            s.put("strings", comp(p, 4, "x-------x-------", low=57), b, 0.5 + 0.12 * k)
            s.put("cello", bassline(p, 4, "r-------r-------", low=36), b, 0.6)
        if k in (1, 3):
            s.put("flute", moved(t, 0) if k == 1 else moved(under(t, p), 12), b, 0.9 if k == 1 else 0.6)
    end(s, [("box", tune("E6t G6t C7-", None), 0.7), ("harp", ring("C3+G3+E4+C5", 3), 0.9), ("strings", ring("C4+G4+E5", 3.2), 0.6), ("cello", ring("C2+G2", 3.2), 0.6)], 1, [("chime", -28)])
