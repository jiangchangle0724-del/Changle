"""新年歌: what the site's radio plays from December 30 to January 20 (src/lib/feasts.ts), arranged here: the song the whole
world sings at midnight, what Vienna plays on New Year's morning, a toast, a few that dance.

Every tune is old enough to be anybody's: the youngest is from 1902, and nobody who wrote one has been alive since 1917.
Each has a beginning and an end (the last bar rings out), so one can follow another. `calm`: for mornings and late
nights. What they are played on: band.py.
"""
from band import *  # noqa: F401, F403
from band import book, end, ring, sec, slow_bass, tied, trip, under, waltz, waltz_bass, walking

SONGS, song = book()


# ---------------------------------------------------------------- for a party


V = "F4. F4/ F4 A4 | G4. F4/ G4 A4 | F4. F4/ A4 C5 | D5-- D5 | C5. A4/ A4 F4 | G4. F4/ G4 A4 | F4. D4/ D4 C4 | F4-- D5"
C = "C5. A4/ A4 F4 | G4. F4/ G4 D5 | C5. A4/ A4 C5 | D5-- F5 | C5. A4/ A4 F4 | G4. F4/ G4 A4 | F4. D4/ D4 C4 | F4---"


@song("auld", "友谊地久天长", "Auld Lang Syne", 118)
def auld(s: Session):
    """Scottish, words by Burns (1788): twelve strokes of a clock, then everybody holds hands and jumps"""
    s.track("horns", [("trumpet", 0), ("horn", -1), ("trombone", -4)], -16.6, verb=0.28, cut=160)
    s.track("bells", [("glock", 0), ("tubular", -7)], -20, verb=0.36, cut=300)
    s.track("strings", [("strings", 0), ("strings2", -2)], -18.8, verb=0.34, cut=200, width=1.4)
    s.track("choir", [("aahs", 0), ("oohs", -6)], -19, verb=0.42, cut=220, width=1.4)
    s.track("piano", "bright", -20, verb=0.2, duck=0.3, cut=160, width=1.2)
    s.track("bass", [("fingerbass", 0), ("cello", -7)], -17, duck=0.35)
    s.track("clock", [("tubular", 0)], -21, verb=0.5, cut=120, long=2.4)
    s.track("harp", "harp", -21, pan=-0.25, verb=0.34, cut=200)
    v, c = tune(V, 8), tune(C, 8)
    pv = changes("F . Dm . | C7 . . . | F . F7 . | Bb . . . | F . Dm . | C7 . . F | Bb . C7 . | F . . .")
    pc = changes("F . Dm . | C7 . . . | F . F7 . | Bb . Gm . | F . Dm . | C7 . . F | Bb . C7 . | F . . .")
    lead = changes("F . Dm . | C7 . . . | F . F7 . | Bb . Gm . | F . Dm . | C7 . . F | Bb . C7 . | F . . D7")  # (into the last time round, a step higher)
    hymn = "x-------x---x---"
    four = {"kick": (-2, "x...x...x...x..."), "claps": (-10, "....x.......x..."), "ohat": (-19, "..x...x...x...x."), "tamb": (-18, "x.o.x.o.x.o.x.o."), "shaker": (-23, "-.o.-.o.-.o.-.o.")}
    up = {"kick": (-2, "x...x...x......."), "snare_ac": (-11, "....x...o.o.xxxx"), "tamb": (-16, "x.x.x.x.xxxxxxxx")}
    # in: the clock, the last strokes of the old year
    a = sec(s, 2, {"tamb": (-24, "x...x...x...x...")})
    s.put("clock", [(i * 2.0, 2.4, 53, 0.8) for i in range(4)], a)
    s.put("harp", arp(changes("F . Dm . | Bb . C7 ."), 2, "0123456789876543", low=53, vel=0.6), a)
    s.put("strings", comp(changes("F . Dm . | Bb . C7 ."), 2, "x-------x-------", low=57), a, 0.6)
    s.rise(a + 2, 4, -17)
    s.put("horns", tune("C4", None), a + 1.75, 0.9)
    # those who remember
    b = sec(s, 8, {"kick": (-2, "x.......x......."), "snare_ac": (-15, "....x..o....x..."), "tamb": (-19, "..x...x...x...x.")}, last=up)
    s.hit("timp", b, -13)
    s.put("horns", v, b, 0.92)
    s.put("strings", comp(pv, 8, hymn, low=60), b, 0.8)
    s.put("piano", comp(pv, 8, "x..x..x.x...x.x.", low=57), b, 0.8)
    s.put("bass", bassline(pv, 8, "r---5---r---5---", low=33), b)
    s.put("harp", arp(pv, 8, "0.2.4.2.0.2.4.2.", low=65, vel=0.55), b, 0.8)
    # everybody, twice, the second time a step higher
    for k, step in ((0, 0), (1, 2)):
        d = sec(s, 8, four if not k else {**four, "ride": (-22, "x.x.x.x.x.x.x.x.")}, last=up if not k else None)
        s.land(d)
        s.hit("timp", d, -13)
        t, p = moved(c, step), [[x[0], x[1], (x[2] + step) % 12, [(m + step) % 12 for m in x[3]]] for x in (pc if k else lead)]
        if not k:
            t = t[:-1] + [(28.0, 3.0, 65, 0.82), (31.0, 1.0, 76, 0.86)]  # (up into the next one)
        s.put("horns", t, d)
        s.put("choir", t if k else comp(p, 8, hymn, low=60), d)
        s.put("strings", moved(t, 12), d, 0.85)
        s.put("bells", moved(t, 12), d)
        s.put("piano", comp(p, 8, "..x..x....x..x..", low=57), d)
        s.put("bass", bassline(p, 8, "..r...r...r...rr", low=33), d)
        if k:
            s.put("horns", moved(under(c, pc), step), d, 0.55)
            s.put("harp", arp(p, 8, "0.2.4.2.0.2.4.2.", low=67, vel=0.6), d)
    end(s, [("horns", ring("G4+B4+D5+G5", 3.4), 1), ("strings", ring("G3+D4+B4+G5", 3.4), 1), ("choir", ring("G4+B4+D5", 3.4), 1), ("bass", ring("G1+G2", 3.4), 1), ("bells", ring("G5+D6+G6", 3), 1), ("clock", ring("G3+G4", 3.4), 1)], 2, [("cym_orch", -11), ("timp", -11), ("boom", -14), ("chime", -18)])


@song("radetzky", "拉德茨基进行曲", "Radetzky March", 110)
def radetzky(s: Session):
    """Johann Strauss the father (1848): the last thing Vienna plays on New Year's morning, and the whole hall claps. Two of its bars to one of ours"""
    s.track("lead", [("piccolo", 0), ("glock", -9), ("clarinet^12", -5)], -17.6, verb=0.22, cut=300)
    s.track("fiddles", [("strings", 0), ("violin", -3)], -17.4, verb=0.26, cut=200, width=1.3)
    s.track("horns", [("trumpet", 0), ("brass", -2)], -17.6, verb=0.24, cut=180)
    s.track("chords", [("horn", 0), ("pizz", -3)], -20.5, verb=0.22, cut=150, width=1.2)
    s.track("bass", [("tuba", 0), ("upright", -3)], -18, verb=0.08)
    a1 = "F#4/ F#4// E#4// F#4/ F#4// E4// F#4// r// E4// r// D4// r// F#4// E#4// | F#4/ F#4// E#4// F#4/ F#4// E4// F#4// r// B4// r// A4// r// A4// F#4// | "
    one = tune(a1 + "G4// r// B4// r// A4// r// A4// E4// F#4// r// B4// r// A4// r// A4// F#4// | E4// r// C#5/ D4// r// B4/ A4// r// A4// G#4// A4// B4// A4// G4//", 4)
    two = tune(a1 + "G#4// r// F#5// r// E5 F#4// r// E5// r// D5 | C#5/. B4// A4// G4// F#4// E4// D4/ D4/ D4/ D5// C#5//", 4)
    mid = tune("D5// r// D5// C#5// D5// r// D5// C#5// D5// r// G5// r// B4// r// D5// C#5// | D5// r// D5// C#5// D5// r// D5// C#5// D5// r// F#5// r// A4// r// A4// r// | A4 G4// r// B4// r// B4 A4// r// D5// r// | C#5// r// C#5// B4// A4// r// G4// r// B4// r// B4// A4// G4// r// F#4// r// | A4 G4// r// B4// r// B4 A4// r// D5// r// | C#5// r// C#5// A#4// B4// r// D5// r// C#5// r// C#5// A#4// B4// r// D5// r// | D5/ D5// D5// D5/ D5// D5// D5/ F#4// F#4// F#4/ F#4// F#4// | F#4/ F#4// E#4// F#4/ F#4// E4// F#4// r// F#4// E#4// F#4// E#4// F#4// E#4//", 8)
    p1, p2 = changes("D . . . | D . . . | A7 . D . | A E7 A ."), changes("D . . . | D . . . | E7 . D . | A7 . D .")
    pm = changes("G . . . | D . . . | A7 . D . | A7 . D . | A7 . D . | A7 Bm D Bm | D . . . | D . . .")
    march = {"bd_soft": (-6, "x...x...x...x..."), "snare_ac": (-15, "x.xoxoxox.xoxoxo"), "cym_orch": (-30, "x...............")}
    clap = {**march, "claps": (-9, "x...x...x...x...")}
    soft = {"bd_soft": (-9, "x...x...x...x..."), "snare_ac": (-20, "..x...x...x...xo"), "triangle": (-25, "x...x...x...x...")}
    oom = lambda prog, bars: [(i * 0.5, 0.4, m, 0.72) for i in range(int(bars * 8)) if i % 2 for m in studio.voiced(studio.at_chord(prog, i * 0.5)[3], 57)]  # noqa: E731
    pah = lambda prog, bars: bassline(prog, bars, "r...5...r...5...", low=33)  # noqa: E731
    # in: the drums, and the band calls the hall to order
    a = sec(s, 2, march)
    s.hit("timp", a, -12)
    call = tune("D5// D5// D5// r// D5// D5// D5// r// F#5/ E5/ D5/. C#5// | B4// A#4// B4// C#5// D5/ E5/ A4/ r r/", 2)
    s.put("horns", call, a)
    s.put("fiddles", call, a)
    s.put("chords", oom(changes("D . . . | E7 . A ."), 2), a)
    s.put("bass", pah(changes("D . . . | E7 . A ."), 2), a)
    s.put("fiddles", tune("F#4// E#4//", None), a + 1.875)

    def strain(kit, tunes, loud, last=False):
        for t, p in tunes:
            t = t[:-2] if last and t is two else t  # (nothing left to lead into)
            b = sec(s, 4, kit)
            s.put("fiddles", t, b, loud)
            s.put("lead", moved(t, 12), b, loud)
            if loud > 0.95:
                s.put("horns", t, b, 0.85)
                s.hit("cym_orch", b, -18)
            s.put("chords", oom(p, 4), b, loud)
            s.put("bass", pah(p, 4), b, loud)

    strain(clap, ((one, p1), (two, p2)), 1.0)
    # the middle, softly, nobody claps
    m = sec(s, 8, soft, last={"bd_soft": (-6, "x...x...x...x..."), "snare_ac": (-14, "xoxoxoxoxxxxxxxx")})
    s.put("lead", moved(mid, 12), m, 0.72)
    s.put("fiddles", mid, m, 0.7)
    s.put("chords", oom(pm, 8), m, 0.7)
    s.put("bass", pah(pm, 8), m, 0.75)
    strain({**clap, "tamb": (-20, "..x...x...x...x.")}, ((one, p1), (two, p2)), 1.05, last=True)
    end(s, [("horns", ring("D5+F#5+A5", 0.7), 1), ("fiddles", ring("D4+A4+F#5", 0.7), 1), ("lead", ring("D6+F#6", 0.7), 1), ("bass", ring("D1+D2", 0.8), 1), ("chords", ring("F#3+A3+D4", 0.7), 1)], 1, [("cym_orch", -11), ("timp", -11), ("claps", -8)])


@song("danube", "蓝色多瑙河", "The Blue Danube", 114)
def danube(s: Session):
    """Johann Strauss the son (1867). In threes: two of its bars to one of ours"""
    s.track("low", [("horn", 0), ("cello", -1)], -17, verb=0.32, cut=110, width=1.2)
    s.track("fiddles", [("strings", 0), ("violin", -4)], -17.2, verb=0.32, cut=200, width=1.4)
    s.track("reply", [("flute^12", 0), ("glock", -8), ("clarinet", -4)], -19.5, pan=0.15, verb=0.32, cut=320)
    s.track("pizz", [("pizz", 0), ("strings2", -7)], -20.5, verb=0.26, cut=150, width=1.3)
    s.track("bass", [("upright", 0), ("cello", -5)], -18.5, verb=0.1)
    s.track("harp", "harp", -22, pan=-0.25, verb=0.34, cut=180)
    s.track("strings", [("strings2", 0)], -23, verb=0.4, cut=200, width=1.5)
    t = tied("""D4t F#4t A4t A4-t A5t | A5t rt F#5t F#5t rt D4t | D4t F#4t A4t A4-t A5t | A5t rt G5t G5t rt C#4t |
        C#4t E4t B4t B4-t B5t | B5t rt G5t G5t rt C#4t | C#4t E4t B4t B4-t B5t | B5t rt F#5t F#5t rt D4t |
        D4t F#4t A4t D5-t D6t | D6t rt A5t A5t rt D4t | D4t F#4t A4t D5-t D6t | D6t rt B5t B5t rt E4t |
        E4t G4t B4t B4-_ | B4t G#4t A4t F#5-_ | F#5t D5t F#4t F#4-t E4t | B4-t A4t D4-""", 16)
    p = changes("D | D | D A7 | A7 | A7 | A7 | A7 D | D | D | D | D G | Em | Em A7 | A7 D | D Em | A7 D")
    # (the answers are the flutes', two notes each)
    asks, says = [n for n in t if not (n[0] < 48 and n[2] >= 78)], [n for n in t if n[0] < 48 and n[2] >= 78]
    under = {81: 78, 78: 74, 79: 76, 83: 79, 86: 81}
    says += [(a, n, under[m], v * 0.8) for a, n, m, v in says]
    ball = {"bd_soft": (-9, "3:x.....x....."), "swirl": (-22, "3:..x.x...x.x."), "triangle": (-25, "3:x.....x.....")}
    full = {"bd_soft": (-6, "3:x.....x....."), "snare_ac": (-20, "3:..o.o...o.o."), "tamb": (-22, "3:..x.x...x.x."), "triangle": (-24, "3:x.....x.....")}
    # in: mist on the river
    a = sec(s, 2, {"triangle": (-27, "3:x...........")})
    s.hit("chime", a, -23)
    s.put("strings", comp(changes("D | A7"), 2, "x---------------", low=62), a)
    s.put("harp", trip(changes("D | A7"), 2, (0, 2, 4, 6, 8, 6), 50), a)
    # the horns ask, the flutes answer
    b = sec(s, 16, ball)
    s.put("low", asks, b)
    s.put("reply", says, b, 0.85)
    s.put("pizz", waltz(p, 16, 55), b, 0.8)
    s.put("bass", waltz_bass(p, 16, 33), b, 0.8)
    # the whole ballroom
    c = sec(s, 16, full)
    s.hit("cym_orch", c, -14)
    s.hit("timp", c, -14)
    s.put("fiddles", moved(asks, 12), c)
    s.put("low", asks, c, 0.8)
    s.put("reply", says, c)
    s.put("pizz", waltz(p, 16, 55), c)
    s.put("strings", comp(p, 16, "x-------x-------", low=62), c)
    s.put("bass", waltz_bass(p, 16, 33), c)
    s.put("harp", trip(p, 16, (0, 2, 4, 5, 4, 2), 50), c, 0.8)
    s.hit("cym_orch", c + 13, -17)
    end(s, [("fiddles", ring("D4+A4+F#5+D6", 3), 1), ("low", ring("D3+A3+F#4", 3), 0.9), ("bass", ring("D1+D2", 3), 1), ("reply", ring("F#5+A5", 3), 0.8), ("harp", trip(changes("D"), 1, (0, 2, 4, 6, 8, 9), 50)[:6], 1)], 2, [("cym_orch", -13), ("timp", -13), ("chime", -20)])


@song("brindisi", "饮酒歌", "Libiamo", 138)
def brindisi(s: Session):
    """Verdi, La traviata (1853): glasses up. In threes: two of its bars to one of ours"""
    s.track("tenor", [("trumpet", 0), ("clarinet", -3)], -17, verb=0.26, cut=200)
    s.track("soprano", [("violin", 0), ("flute", -2), ("strings", -4)], -17.4, verb=0.3, cut=240, width=1.2)
    s.track("horns", [("brass", 0), ("horn", -2)], -18.4, verb=0.26, cut=160, width=1.2)
    s.track("choir", [("aahs", 0)], -19.6, verb=0.4, cut=220, width=1.4)
    s.track("pizz", [("pizz", 0), ("strings2", -9)], -20, verb=0.24, cut=150, width=1.3)
    s.track("bass", [("upright", 0), ("tuba", -4)], -18, verb=0.08)
    s.track("glass", [("glock", 0), ("celesta", -3)], -23, pan=0.2, verb=0.4, cut=500)
    turn = lambda a, b, c: f"{a}t {a}t/ {b}t/ {a}t/ {c}t/"  # noqa: E731
    say = f"D5-_ D5t F4t D5t | D5t F4t D5t D5t C#5t D5t | F5-_ F5t Eb5t D5t | {turn('C5', 'B4', 'D5')} {turn('C5', 'B4', 'D5')} | "
    one = tied(say + f"C5-t Bb4t F4-t F4t | {say} Bb4-_ Bb4-t rt", 10)
    love = tied(f"D5-_ D5t F5t Eb5t | {turn('D5', 'C#5', 'Eb5')} {turn('C5', 'B4', 'D5')} | Bb4t D5-t D5t F5t Eb5t | {turn('D5', 'C#5', 'Eb5')} {turn('C5', 'B4', 'D5')}", 4)
    all_ = tied("G4-_ G4t Bb3t G4t | G4t Bb3t G4t G4t F#4t G4t | Bb4-_ Bb4t Ab4t G4t | F4t F4t/ E4t/ F4t/ G4t/ F4t F4t/ E4t/ F4t/ G4t/ | F4-t Eb4t Bb3-t Bb3t | G4-_ G4t Bb3t G4t | G4t Bb3t G4t G4t F#4t G4t | C5-_ C5t Bb4t Ab4t | G4t G4t/ F#4t/ G4t/ Ab4t/ F4t F4t/ E4t/ F4t/ G4t/", 9)
    p1 = changes("Bb | Bb | Bb | F7 | Bb F7 | Bb | Bb | Bb | Cm F7 | Bb")
    p2 = changes("Bb F7 | Bb F7 | Bb F7 | Bb F7")
    p3 = changes("Eb | Eb | Eb | Bb7 | Eb Bb7 | Eb | Eb | Ab | Eb Bb7")
    light = {"bd_soft": (-8, "3:x.....x....."), "snare_ac": (-20, "3:..o.o...o.o."), "tamb": (-21, "3:..x.x...x.x.")}
    full = {"bd_soft": (-5, "3:x.....x....."), "snare_ac": (-15, "3:..o.o...o.o."), "tamb": (-18, "3:..x.x...x.x."), "claps": (-16, "3:x.....x.....")}
    # in: the band strikes up
    a = sec(s, 2, light)
    s.hit("cym_orch", a, -16)
    s.put("pizz", waltz(p1, 2, 53), a)
    s.put("bass", waltz_bass(p1, 2), a)
    s.put("glass", tune("rt F6t D6t rt F6t D6t rt F6t D6t rt", None), a, 0.8)
    s.put("tenor", tune("F4t", None), a + 1 + 5 / 6)
    # he sings it, then she does
    for k, who in enumerate(("tenor", "soprano")):
        b = sec(s, 10, light)
        s.put(who, one if not k else moved(one, 0), b)
        if k:
            s.put("tenor", under(one, p1), b, 0.45)
            s.put("glass", [(x[0], x[1], x[2] + 24, x[3]) for x in one if abs(x[0] % 2) < 0.01], b, 0.6)
        else:
            s.put("soprano", tune("F4t", None), b + 9 + 5 / 6)
        s.put("pizz", waltz(p1, 10, 53), b)
        s.put("bass", waltz_bass(p1, 10), b)
    # to love
    c = sec(s, 4, light)
    s.put("soprano", love, c)
    s.put("tenor", moved(love, -12), c, 0.8)
    s.put("horns", comp(p2, 4, "x-------x-------", low=53), c, 0.7)
    s.put("pizz", waltz(p2, 4, 53), c)
    s.put("bass", waltz_bass(p2, 4), c)
    s.rise(c + 4, 4, -19)
    # and all of them
    d = sec(s, 9, full)
    s.hit("cym_orch", d, -12)
    s.hit("timp", d, -12)
    for name, up, gain in (("tenor", 0, 0.9), ("soprano", 12, 1), ("horns", 0, 0.9), ("choir", 0, 1)):
        s.put(name, moved(all_, up), d, gain)
    s.put("choir", comp(p3, 9, "x-------x-------", low=60), d, 0.7)
    s.put("pizz", waltz(p3, 9, 53), d)
    s.put("bass", waltz_bass(p3, 9), d)
    s.put("glass", [(x[0], x[1], x[2] + 24, x[3]) for x in all_ if abs(x[0] % 2) < 0.01], d)
    end(s, [("tenor", ring("Eb4+G4+Bb4", 2.6), 1), ("soprano", ring("G5+Eb6", 2.6), 1), ("horns", ring("Eb3+Bb3+G4", 2.6), 1), ("choir", ring("G4+Bb4+Eb5", 2.6), 1), ("bass", ring("Eb1+Eb2", 2.6), 1), ("glass", ring("Eb6+G6+Bb6", 2.6), 1)], 2, [("cym_orch", -11), ("timp", -11), ("chime", -19)])


@song("tritsch", "闲聊波尔卡", "Tritsch-Tratsch Polka", 146)
def tritsch(s: Session):
    """Johann Strauss the son (1858): a whole town gossiping. Two of its bars to one of ours"""
    s.track("lead", [("piccolo", 0), ("glock", -8), ("flute", -3)], -17.8, verb=0.2, cut=400)
    s.track("fiddles", [("violin", 0), ("strings", -1), ("pizz", -6)], -17.2, verb=0.24, cut=200, width=1.3)
    s.track("horns", [("trumpet", 0), ("brass", -3)], -18.2, verb=0.22, cut=180)
    s.track("chords", [("pizz", 0), ("horn", -5)], -20.5, verb=0.2, cut=150, width=1.3)
    s.track("bass", [("upright", 0), ("tuba", -3)], -18, verb=0.06)
    a1 = "E6/ r/ r/ E5/ E6/ r/ r/ D#6/ | D6/ C#6/ B5/ A5/ G#5/ r/ r/ F#5/ | B5/ r/ r/ F#5/ B5/ r/ r/ G#4// A4// | B4// C#5// D5// E5// F#5// G#5// A5// B5// C#6/ r/ r/ E5/ | "
    a2 = "E6/ r/ r/ E5/ E6/ r/ r/ E6/ | E6/ D#6/ D6/ C#6/ B5/ r/ r/ F#5/ | B5/ r/ r/ F#5/ B5/ r/ r/ D#5// E5// | G#5/ F#5/ D5/ G#4/ A4. "
    one, two = tune(a1 + a2 + "E5/", 8), tune(a1 + a2 + "r/", 8)
    run = "C#5// D5// E5/ C#5// D5// E5/"
    trio = tune(f"D6/ D5/ D6/ D5/ C#6/ r/ B5/ r/ | B5/ r/ A5/ r/ {run} | B5/ r/ A5/ r/ {run} | B5/ r/ A5/ r/ D5// E5// F#5/ D5// E5// F#5/ | D6/ D5/ D6/ D5/ C#6/ r/ B5/ r/ | B5/ r/ A5/ r/ {run} | A4// B4// C#5/ D5/ E5/ F#5/ G5/ A5/ B5/ | D6/ r/ F#6/ r/ D6/ r/ r", 8)
    pa = changes("A . . . | A . E7 . | E7 . . . | E7 . A . | A . . . | A . Bm . | Bm . E7 . | E7 . A .")
    pt = changes("D . . . | A7 . . . | A7 . . . | D . . . | D . . . | A7 . . . | A7 . . . | D . . .")
    kit = {"bd_soft": (-6, "x...x...x...x..."), "snare_ac": (-17, "..x...x...x...x."), "triangle": (-24, "x.x.x.x.x.x.x.x.")}
    big = {"bd_soft": (-4, "x...x...x...x..."), "snare_ac": (-14, "..x...x...x...xo"), "tamb": (-20, "..x...x...x...x."), "wood_hi": (-21, "x.x.x.x.x.x.x.x.")}
    roll = {"bd_soft": (-5, "x...x...x...x..."), "snare_ac": (-13, "o.o.o.o.xxxxxxxx")}
    oom = lambda prog, bars: [(i + 0.5, 0.35, m, 0.72) for i in range(int(bars * 4)) for m in studio.voiced(studio.at_chord(prog, i)[3], 57)]  # noqa: E731
    a = sec(s, 1, {"snare_ac": (-15, "x...x...x.x.xxxx"), "bd_soft": (-6, "x...x...x...x...")})
    s.hit("cym_orch", a, -16)
    s.put("horns", tune("E5/ E5// E5// E5/ E5/ E5 r/ r/", None), a)
    s.put("lead", tune("E5/", None), a + 7 / 8)
    # who has heard
    b = sec(s, 8, kit, last=roll)
    s.put("lead", one, b)
    s.put("fiddles", moved(one, -12), b, 0.9)
    s.put("chords", oom(pa, 8), b)
    s.put("bass", bassline(pa, 8, "r...5...r...5...", low=33), b)
    # across the street
    c = sec(s, 8, big, last=roll)
    s.hit("cym_orch", c, -15)
    s.put("fiddles", trio, c)
    s.put("horns", moved(trio, -12), c, 0.8)
    s.put("chords", oom(pt, 8), c)
    s.put("bass", bassline(pt, 8, "r...5...r...5...", low=33), c)
    s.put("lead", tune("E5/", None), c + 8 - 1 / 8)
    # everybody has heard
    d = sec(s, 8, big)
    s.hit("cym_orch", d, -13)
    s.put("lead", two, d)
    s.put("fiddles", two, d, 0.9)
    s.put("horns", moved(two, -12), d, 0.8)
    s.put("chords", oom(pa, 8), d)
    s.put("bass", bassline(pa, 8, "r...5...r...5...", low=33), d)
    end(s, [("lead", ring("A5+C#6+A6", 0.5), 1), ("fiddles", ring("A4+E5+C#6", 0.5), 1), ("horns", ring("A4+C#5+E5", 0.5), 1), ("bass", ring("A1+A2", 0.6), 1), ("chords", ring("C#4+E4+A4", 0.5), 1)], 1, [("cym_orch", -11), ("timp", -13)])


@song("saints", "圣徒进行曲", "When the Saints Go Marching In", 104, swing=0.3)
def saints(s: Session):
    """a street in New Orleans, longer ago than anyone wrote down. Two of its bars to one of ours"""
    s.track("trumpet", [("trumpet", 0)], -16.8, pan=0.08, verb=0.18, cut=200)
    s.track("clar", [("clarinet", 0)], -18.4, pan=-0.22, verb=0.18, cut=220)
    s.track("bone", [("trombone", 0)], -18.4, pan=0.24, verb=0.16, cut=110)
    s.track("banjo", [("banjo", 0)], -21, pan=0.3, verb=0.08, cut=200)
    s.track("piano", "bright", -20.5, pan=-0.2, verb=0.12, cut=140, width=1.2)
    s.track("bass", [("tuba", 0), ("upright", -4)], -17.4, verb=0.05)
    t = tune("C5. r/ r/ F4/ A4/ Bb4/ | C5. r/ r/ F4/ A4/ Bb4/ | C5 A4 F4 A4 | G4. r/ r/ A4/ A4/ G4/ | F4. F4/ A4 C5 | C5/ Bb4. r/ Bb4/ A4/ Bb4/ | C5 A4 F4 G4 | F4. r/ r/ F4/ A4/ Bb4/", 8)
    p = changes("F . . . | F . . . | F . Dm . | C7 . . . | F . F7 . | Bb . Gm . | F D7 Gm C7 | F . C7 .")
    kit = {"bd_soft": (-6, "x...x...x...x..."), "snare_ac": (-16, "..x...x...x..ox."), "ride": (-23, "x..xx..xx..xx..x"), "claps": (-17, "..x...x...x...x.")}
    brk = {"bd_soft": (-6, "x...x...x......."), "snare_ac": (-13, "..x...x.xoxxx.xx"), "cowbell": (-21, "x...x...x...x...")}
    chop = lambda prog, bars: [(i + 0.5, 0.3, m, 0.75) for i in range(int(bars * 4)) for m in studio.voiced(studio.at_chord(prog, i)[3], 55)]  # noqa: E731
    slide = tune("F3 r A3 r | F3 r C4 r | F3 E3 D3 C3 | E3 G3 Bb3 G3 | F3 r A3 r | Bb3 r D4 Bb3 | C4 D4 Bb3 C4 | F3-- r", 8)
    wind = arp(p, 8, "0.123.212.343.21", low=77, vel=0.62)
    a = sec(s, 1, {"snare_ac": (-14, "x.oox.oox.xxx.xx"), "bd_soft": (-6, "x...x...x...x...")})
    s.put("trumpet", tune("r r r/ F4/ A4/ Bb4/", 1), a)
    b = sec(s, 8, kit, last=brk)
    s.put("trumpet", t, b)
    s.put("bone", slide, b, 0.8)
    s.put("banjo", chop(p, 8), b)
    s.put("bass", bassline(p, 8, "r...5...r...5...", low=33), b)
    s.put("piano", chop(p, 8), b, 0.7)
    c = sec(s, 8, kit, last=brk)
    s.put("bone", moved(t, -12), c)
    s.put("clar", wind, c)
    s.put("banjo", chop(p, 8), c)
    s.put("bass", bassline(p, 8, "r...5...r...5...", low=33), c)
    s.put("piano", chop(p, 8), c, 0.8)
    s.put("trumpet", tune("r r r/ F4/ A4/ Bb4/", None), c + 7)
    d = sec(s, 8, {**kit, "tamb": (-20, "..x...x...x...x."), "cowbell": (-23, "x...x...x...x...")}, last=brk)
    s.land(d, -3)
    s.put("trumpet", t[:-3], d)
    s.put("trumpet", under(t[:-3], p), d, 0.5)
    s.put("clar", wind, d, 1.05)
    s.put("bone", slide, d)
    s.put("banjo", chop(p, 8), d)
    s.put("bass", walking(p, 8, 33), d)
    s.put("piano", chop(p, 8), d)
    end(s, [("trumpet", ring("F5", 1.4), 1), ("clar", ring("C6", 1.4), 1), ("bone", ring("A3", 1.4), 1), ("banjo", ring("F4+A4+C5", 1), 1), ("bass", ring("F1+F2", 1.4), 1), ("piano", ring("F3+A3+C4+F4", 1.4), 1)], 1, [("crash", -14), ("kick", -6)])


@song("skaters", "溜冰圆舞曲", "The Skaters' Waltz", 108)
def skaters(s: Session):
    """Waldteufel (1882), with the bells he wrote into it. In threes: two of its bars to one of ours"""
    s.track("low", [("horn", 0), ("cello", -2)], -17.2, verb=0.34, cut=110, width=1.2)
    s.track("fiddles", [("strings", 0), ("violin", -5)], -17.6, verb=0.34, cut=200, width=1.4)
    s.track("flutes", [("flute", 0), ("piccolo", -9), ("glock", -9)], -18.6, pan=0.12, verb=0.3, cut=320)
    s.track("pizz", [("pizz", 0), ("strings2", -7)], -20.5, verb=0.26, cut=150, width=1.3)
    s.track("bass", [("upright", 0), ("cello", -6)], -18.6, verb=0.1)
    s.track("harp", "harp", -22, pan=-0.25, verb=0.34, cut=180)
    t = tied("A4- C5-t D5t | D5-_ D5- | Bb4- D5-t E5t | E5-_ E5- | G5- F5-t A4t | C5- Bb4-t A4t | A4- G4- | F4-_ F4-", 8)
    glide = lambda a, b, c: " ".join(f"{x}t/ {c}t/" for x in (a, b, a)) + " " + " ".join(f"{x}t/ {c}t/" for x in (b, a, b))  # noqa: E731
    u = tune(f"{glide('C5', 'D5', 'F5')} | C5t E5t E5t C5t E5t E5t | {glide('C5', 'D5', 'G5')} | C5t F5t F5t C5t F5t F5t | {glide('C5', 'D5', 'F5')} | C5t E5t E5t C5t E5t E5t | E5t/ F5t/ E5t/ F5t/ E5t/ F5t/ E5t/ F5t/ E5t/ F5t/ E5t/ F5t/ | E5t G5t Bb5t C6-", 8)
    p = changes("F | C7 | C7 | C7 | Dm | Bb | F C7 | F")
    q = changes("F | C7 | C7 | F | F | Am | E7 | C7")
    ice = {"sleigh": (-16, "3:x.o.o.x.o.o."), "bd_soft": (-11, "3:x.....x....."), "triangle": (-26, "3:x.....x.....")}
    full = {"sleigh": (-14, "3:x.o.o.x.o.o."), "bd_soft": (-7, "3:x.....x....."), "snare_ac": (-22, "3:..o.o...o.o.")}
    a = sec(s, 2, ice)
    s.hit("chime", a, -23)
    s.put("harp", trip(changes("F | C7"), 2, (0, 2, 4, 6, 8, 6), 53), a)
    s.put("pizz", waltz(changes("F | C7"), 2, 55), a)
    b = sec(s, 8, ice)
    s.put("low", t, b)
    s.put("low", under(t, p), b, 0.6)
    s.put("pizz", waltz(p, 8, 55), b, 0.85)
    s.put("bass", waltz_bass(p, 8, 33), b, 0.85)
    s.put("harp", trip(p, 8, (0, 2, 4, 5, 4, 2), 53), b, 0.7)
    c = sec(s, 8, full)
    s.put("flutes", moved(u, 12), c)
    s.put("fiddles", u, c, 0.6)
    s.put("pizz", waltz(q, 8, 55), c)
    s.put("bass", waltz_bass(q, 8, 33), c)
    d = sec(s, 8, full)
    s.hit("cym_orch", d, -15)
    s.put("fiddles", moved(t, 12), d)
    s.put("fiddles", moved(under(t, p), 12), d, 0.6)
    s.put("low", t, d, 0.8)
    s.put("pizz", waltz(p, 8, 55), d)
    s.put("bass", waltz_bass(p, 8, 33), d)
    s.put("harp", trip(p, 8, (0, 2, 4, 5, 4, 2), 53), d)
    s.put("flutes", [(i * 2 + k * 2 / 3, 0.5, m + 24, 0.5) for i in range(16) for k in (1, 2) for m in studio.voiced(studio.at_chord(p, i * 2)[3], 60)[1:2]], d, 0.8)
    end(s, [("fiddles", ring("F4+C5+A5", 3), 0.9), ("low", ring("F3+C4+A4", 3), 0.9), ("bass", ring("F1+F2", 3), 0.9), ("harp", trip(changes("F"), 1, (0, 2, 4, 6, 8, 9), 53)[:6], 1), ("flutes", ring("C6+F6", 2.6), 0.7)], 1, [("chime", -21), ("cym_orch", -19)])


# ---------------------------------------------------------------- for a morning, or late at night


@song("auldslow", "友谊地久天长（慢）", "Auld Lang Syne, slowly", 68, calm=True)
def auldslow(s: Session):
    """the same song when the guests have gone: a piano, then the few who stayed"""
    s.track("piano", [("piano", 0)], -17.6, pan=-0.08, verb=0.26, cut=70, width=1.2, long=2.2)
    s.track("cello", "cello", -19.5, pan=0.14, verb=0.36, cut=80, long=2.4)
    s.track("strings", [("strings", 0), ("strings2", -3)], -21, verb=0.46, cut=160, width=1.5, long=2.8)
    s.track("cel", [("celesta", 0), ("glock", -9)], -22.5, verb=0.42, cut=300, long=2.4)
    s.track("choir", "oohs", -23, verb=0.52, cut=220, width=1.4, long=2.8)
    v, c = tune(V, 8), tune(C, 8)
    pv = changes("F . Dm . | C7 . . . | F . F7 . | Bb . . . | F . Dm . | C7 . . F | Bb . C7 . | F . . .")
    pc = changes("F . Dm . | C7 . . . | F . F7 . | Bb . Gm . | F . Dm . | C7 . . F | Bb . C7 . | F . . .")
    left = lambda prog, bars: arp(prog, bars, "0...2...3...2...", low=41, vel=0.5)  # noqa: E731
    a = sec(s, 1)
    s.put("piano", left(changes("F . C7 ."), 1), a)
    s.put("piano", tune("C4", None), a + 0.75, 0.85)
    b = sec(s, 8)
    s.put("piano", v, b, 0.95)
    s.put("piano", left(pv, 8), b)
    s.put("cello", slow_bass(pv, 8, 36), b, 0.5)
    s.put("strings", comp(pv, 8, "x-------x---x---", low=57), b, 0.35)
    d = sec(s, 8, {"swirl": (-28, "x...x...x...x...")})
    s.hit("chime", d, -26)
    s.put("strings", moved(c, 0), d, 0.95)
    s.put("strings", under(c, pc), d, 0.6)
    s.put("cel", moved(c, 12), d, 0.7)
    s.put("choir", comp(pc, 8, "x-------x---x---", low=60), d, 0.8)
    s.put("piano", left(pc, 8), d)
    s.put("piano", comp(pc, 8, "x-------x---x---", low=57), d, 0.5)
    s.put("cello", slow_bass(pc, 8, 36), d, 0.7)
    end(s, [("piano", ring("F2+C3+A3+C4+F4", 3.6), 0.8), ("strings", ring("F3+C4+A4", 3.4), 0.7), ("cello", ring("F2", 3.4), 0.7), ("cel", tune("A5/ C6/ F6-", None), 0.7), ("choir", ring("F4+A4+C5", 3.2), 0.6)], 1, [("chime", -26)])


@song("entertainer", "演艺人", "The Entertainer", 84, calm=True)
def entertainer(s: Session):
    """Scott Joplin (1902), who wrote "not fast" over it: a piano in the corner. Two of its bars to one of ours"""
    s.track("piano", [("bright", 0), ("piano", -2)], -17, verb=0.16, cut=70, width=1.3, long=1.3)
    s.track("bass", "upright", -20, verb=0.06)
    s.track("vibes", [("vibes", 0)], -22.5, pan=0.2, verb=0.3, cut=240, long=1.9)
    a1 = "E5// C6/ E5// C6/ E5// C6//_ C6 r// C6// D6// D#6// | E6// C6// D6// E6/ B5// D6/ "
    a = tied(a1 + "C6 r/ D5// D#5// | E5// C6/ E5// C6/ E5// C6//_ C6. A5// G5// | F#5// A5// C6// E6/ D6// C6// A5// D6. D5// D#5// | " + a1
             + "C6 r/ C6// D6// | E6// C6// D6// E6/ C6// D6// C6// E6// C6// D6// E6/ C6// D6// C6// | E6// C6// D6// E6/ B5// D6/ C6 r", 8)
    b1 = "G4/ A4// G4/ E4// F4// F#4// G4/ A4// G4/ E5// C5// G4// | A4// B4// C5// D5// E5// D5// C5// D5// "
    b = tied(b1 + "G4 r// E4// F4// F#4// | G4/ A4// G4/ E4// F4// F#4// G4/ A4// G4/ G4// A4// A#4// | B4// B4/ B4/ A4// F#4// D4// G4 r// E4// F4// F#4// | " + b1
             + "C5 r// G4// F#4// G4// | C5/ A4// C5/ A4// C5// A4// G4// C5// E5// G5/ E5// C5// G4// | A4/ C5/ E5// D5/ C5//_ C5 r", 8)
    pa = changes("C F | C G7 C . | C . | D7 G7 | C F | C G7 C . | C C7 F Fm | C G7 C .")
    pb = changes("C . | F . C . | C . | D7 G7 | C . | F . C . | F C | D7 G7 C .")
    stride = lambda prog, bars: [x for i in range(int(bars * 8)) for x in _stride(prog, i * 0.5)]  # noqa: E731
    d = sec(s, 2)
    s.put("piano", tune("D6// E6// C6// A5/ B5// G5/ D5// E5// C5// A4/ B4// G4/ | D4// E4// C4// A3/ B3// A3// G#3// G3/ G4+B4+F5/ r/ D5// D#5//", 2), d)
    s.put("piano", moved(tune("D6// E6// C6// A5/ B5// G5/ D5// E5// C5// A4/ B4// G4/ | D4// E4// C4// A3/ B3// A3// G#3// G3/", None), -12), d, 0.7)
    e = sec(s, 8, {"brush": (-25, "..x...x...x...x."), "foot": (-27, "....x.......x...")})
    s.put("piano", a, e)
    s.put("piano", stride(pa, 8), e, 0.72)
    f = sec(s, 8, {"brush": (-24, "..x...x...x...x."), "foot": (-26, "....x.......x..."), "bd_soft": (-19, "x...x...x...x...")})
    s.put("piano", tune("E4// F4// F#4//", None), f - 3 / 16, 0.9)
    s.put("piano", moved(b, 12), f)
    s.put("vibes", b, f, 0.7)
    s.put("piano", stride(pb, 8), f, 0.72)
    s.put("bass", bassline(pb, 8, "r...5...r...5...", low=33), f, 0.8)
    g = sec(s, 4, {"brush": (-24, "..x...x...x...x."), "foot": (-26, "....x.......x..."), "bd_soft": (-19, "x...x...x...x...")})
    last = [(x[0] - 16, *x[1:]) for x in a if x[0] >= 16]
    s.put("piano", tune("D5// D#5//", None), g - 1 / 8, 0.9)
    s.put("piano", last, g)
    s.put("vibes", moved(last, 0), g, 0.6)
    s.put("piano", stride([[x[0] - 16, *x[1:]] for x in pa if x[0] >= 16], 4), g, 0.72)
    s.put("bass", bassline([[x[0] - 16, *x[1:]] for x in pa if x[0] >= 16], 4, "r...5...r...5...", low=33), g, 0.8)
    end(s, [("piano", tune("C3+C4+E4+G4/ r/ G5+C6/ r/ C2+C3", None), 0.9), ("vibes", ring("E5+G5+C6", 2.4), 0.5)], 1)


def _stride(prog, at):
    """a left hand that jumps: a low octave on the beat, its chord off it"""
    _, _, b, pcs = studio.at_chord(prog, at)
    if at % 1 < 0.01:
        m = 36 + (b - 36) % 12
        if at % 2 > 0.9 and studio.at_chord(prog, at - 1)[2] == b:
            m = m + 7 if m < 41 else m - 5
        return [(at, 0.45, m, 0.7), (at, 0.45, m + 12, 0.6)]
    return [(at, 0.4, m, 0.55) for m in studio.voiced(pcs, 52)]


@song("morning", "清晨", "Morning Mood", 58, calm=True)
def morning(s: Session):
    """Grieg, Peer Gynt (1875): the first morning of the year. Its bars are in six: two of them to one of ours"""
    s.track("flute", "flute", -17.6, pan=0.12, verb=0.4, cut=240, long=2.4)
    s.track("oboe", [("oboe", 0), ("clarinet", -6)], -18.4, pan=-0.12, verb=0.36, cut=200, long=2.2)
    s.track("fiddles", [("strings", 0), ("violin", -5)], -18, verb=0.42, cut=180, width=1.4, long=2.6)
    s.track("strings", [("strings2", 0), ("strings", -4)], -21.5, verb=0.48, cut=150, width=1.5, long=2.8)
    s.track("horn", "horn", -21, pan=0.1, verb=0.42, cut=110, long=2.6)
    s.track("cello", "cello", -21, verb=0.34, cut=70, long=2.4)
    s.track("harp", "harp", -21.5, pan=-0.25, verb=0.4, cut=130, long=2.4)
    e = lambda text: " ".join(f"{x}t/" for x in text.split())  # noqa: E731
    call = f"{e('B5 G#5 F#5 E5 F#5 G#5')} {e('B5 G#5 F#5 E5')} F#5t// G#5t// F#5t// G#5t// | {e('B5 G#5 B5 C#6 G#5 C#6')} {e('B5 G#5 F#5')} E5t rt/"
    t = tune(call, 2)
    sun = tune(f"{e('B5 G#5 F#5 E5 F#5 G#5')} {e('B5 G#5 F#5 E5')} F#5t// G#5t// F#5t// G#5t// | {e('B5 G#5 B5 C#6 G#5 C#6')} {e('C#6 A5 G#5')} F#5t rt/ | {e('C#6 A5 G#5 F#5 G#5 A5')} {e('C#6 A5 G#5 F#5')} G#5t// A5t// G#5t// A5t// | {e('C#6 A5 C#6 D#6 A5 D#6')} {e('D#6 B5 D#6 E6 B5 E6')} | {e('E6 C#6 E6 F#6 C#6 F#6')} G#6-", 5)
    p, q = changes("E . . . | E C#m E ."), changes("E . . . | E C#m F#m . | F#m . . . | F#m B7 G#m E | C#m F#m E .")
    a = sec(s, 1)
    s.put("strings", comp(changes("E"), 1, "x---------------", low=52), a, 0.6)
    s.put("harp", trip(changes("E"), 1, (0, 2, 4, 6, 4, 2), 52), a, 0.6)
    b = sec(s, 2)
    s.put("flute", t, b)
    s.put("strings", comp(p, 2, "x-------x-------", low=52), b, 0.55)
    s.put("cello", slow_bass(p, 2, 40), b, 0.5)
    c = sec(s, 2)
    s.put("oboe", moved(t, -12), c)
    s.put("strings", comp(p, 2, "x-------x-------", low=55), c, 0.7)
    s.put("cello", slow_bass(p, 2, 40), c, 0.6)
    s.put("harp", trip(p, 2, (0, 2, 4, 5, 4, 2), 52), c, 0.6)
    s.rise(c + 2, 4, -27)
    d = sec(s, 5, {"swirl": (-28, "3:x.....x.....")})
    s.hit("cym_orch", d, -20)
    s.put("fiddles", sun, d)
    s.put("fiddles", moved(sun, -12), d, 0.8)
    s.put("flute", sun, d, 0.6)
    s.put("strings", comp(q, 5, "x---x---x---x---", low=57), d)
    s.put("harp", trip(q, 5, (0, 2, 4, 6, 4, 2), 52), d)
    s.put("horn", slow_bass(q, 5, 52), d, 0.8)
    s.put("cello", slow_bass(q, 5, 40), d)
    f = sec(s, 2)
    s.put("horn", moved(t, -24), f, 0.9)
    s.put("flute", tune(f"r r r r | r r {e('B5 G#5 F#5')} E5t rt/", 2), f, 0.8)
    s.put("strings", comp(p, 2, "x-------x-------", low=55), f, 0.7)
    s.put("harp", trip(p, 2, (0, 2, 4, 5, 4, 2), 52), f, 0.7)
    s.put("cello", slow_bass(p, 2, 40), f, 0.7)
    end(s, [("strings", ring("E3+B3+G#4+E5", 3.6), 0.7), ("cello", ring("E2+B2", 3.6), 0.6), ("harp", trip(changes("E"), 1, (0, 2, 4, 6, 8, 9), 52)[:6], 0.8), ("flute", ring("B5", 3), 0.5), ("horn", ring("E3+B3", 3.4), 0.5)], 1, [("chime", -27)])


@song("canon", "卡农", "Canon in D", 62, calm=True)
def canon(s: Session):
    """Pachelbel (about 1690): the same eight chords from beginning to end, a voice more every time round"""
    s.track("one", [("violin", 0), ("strings", -3)], -18.4, pan=-0.3, verb=0.4, cut=190, long=2.4)
    s.track("two", [("violin", 0), ("strings", -3)], -19.4, pan=0.3, verb=0.4, cut=190, long=2.4)
    s.track("harp", [("harp", 0), ("nylon", -5)], -20, verb=0.34, cut=110, width=1.2, long=2.2)
    s.track("strings", "strings2", -23, verb=0.46, cut=180, width=1.5, long=2.8)
    s.track("cello", [("cello", 0), ("upright", -8)], -19, verb=0.26, cut=60, long=2.0)
    s.track("cel", "celesta", -24, verb=0.4, cut=300, long=2.2)
    p = changes("D A Bm F#m | G D G A")
    low = tune("D3 A2 B2 F#2 | G2 D2 G2 A2", 2)
    parts = [tune(x, 2) for x in (
        "F#5 E5 D5 C#5 | B4 A4 B4 C#5",
        "D5 C#5 B4 A4 | G4 F#4 G4 E4",
        "D4/ F#4/ A4/ G4/ F#4/ D4/ F#4/ E4/ | D4/ B3/ D4/ A4/ G4/ B4/ A4/ G4/",
        "F#4/ D4/ A4/ C#5/ D5/ F#5/ A5/ A4/ | B4/ G4/ A4/ F#4/ G4/ D5/ D5/. C#5//",
        "D5// C#5// D5// D4// C#4// A4// E4// F#4// D4// D5// C#5// B4// C#5// F#5// A5// B5// | G5// F#5// E5// G5// F#5// E5// D5// C#5// B4// A4// G4// F#4// E4// G4// F#4// E4//",
        "A5// F#5/// G5/// A5// F#5/// G5/// A5/// A4/// B4/// C#5/// D5/// E5/// F#5/// G5/// F#5// D5/// E5/// F#5// F#4/// G4/// A4/// B4/// A4/// G4/// A4/// F#4/// G4/// A4/// | G4// B4/// A4/// G4// F#4/// E4/// F#4/// E4/// D4/// E4/// F#4/// G4/// A4/// B4/// G4// B4/// A4/// B4// C#5/// D5/// A4/// B4/// C#5/// D5/// E5/// F#5/// G5/// A5///",
    )]
    rounds = [(None, None), (0, None), (1, 0), (3, 1), (4, 3), (5, 0), (0, 5)]
    for k, (x, y) in enumerate(rounds):
        a = sec(s, 2)
        s.put("cello", low, a, 0.8 if k else 0.7)
        s.put("harp", arp(p, 2, "0.2.3.2.0.2.3.2." if k < 3 else "0123432101234321", low=50, vel=0.5), a, 0.9 if k else 1)
        if x is not None:
            s.put("one", parts[x], a)
        if y is not None:
            s.put("two", parts[y], a, 0.85)
        if k > 1:
            s.put("strings", comp(p, 2, "x---x---x---x---", low=57), a, 0.6 + 0.06 * k)
        if k in (3, 5, 6):
            s.put("cel", moved(parts[0], 12), a, 0.6)
    end(s, [("one", ring("F#5+A5", 3.4), 0.8), ("two", ring("D5", 3.4), 0.8), ("strings", ring("D4+F#4+A4", 3.4), 0.8), ("cello", ring("D2+D3", 3.4), 0.8), ("harp", trip(changes("D"), 1, (0, 2, 4, 6, 8, 9), 50)[:6], 0.9), ("cel", ring("D6+A6", 3), 0.6)], 1, [("chime", -27)])
