"""庆祝: the music of the table's celebrations (src/online/fire/music.ts) that no other season had already.

生日快乐's tune is "Good Morning to All" (the Hill sisters, 1893), anybody's by now. The other places have songs the site
recorded before: 干杯 the toast from La Traviata, 恭喜 the Radetzky March, 欢迎你 The Entertainer, 谢谢你 Pachelbel's canon
(public/sounds/newyear), 圣诞快乐 a carol (public/sounds/xmas). Written, played and mixed in the studio of
木头人蹦迪's songs (../freeze_songs), with the drums and the helpers of the carols (../xmas_songs)."""
import importlib.util
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("carols", os.path.join(HERE, "../xmas_songs/songs.py"))
carols = importlib.util.module_from_spec(spec)
spec.loader.exec_module(carols)

from session import Session  # noqa: E402
from studio import changes, comp, moved, tune  # noqa: E402

SONGS = {}


def song(id, bpm, **k):
    def keep(make):
        SONGS[id] = dict(id=id, bpm=bpm, make=make, **k)
        return make

    return keep


@song("birthday", 112)
def birthday(s: Session):
    """in threes, two of its bars to one of ours: a music box, then the whole band, then a step higher with everybody singing"""
    s.track("lead", [("musicbox", 0), ("glock", -5), ("celesta", -3)], -17, verb=0.3, echo=0.05, cut=300, beats=2 / 3)
    s.track("horns", [("trumpet", 0), ("brass", -2), ("trombone^-12", -5)], -16.2, verb=0.22, cut=170)
    s.track("reeds", [("clarinet", 0), ("piccolo^12", -7)], -20, pan=0.25, verb=0.24, cut=260)
    s.track("strings", [("strings", 0), ("strings2", -3)], -20.5, verb=0.32, cut=200, width=1.4)
    s.track("pizz", "pizz", -20, verb=0.22, cut=160, width=1.3)
    s.track("piano", "bright", -21.5, pan=-0.2, verb=0.12, cut=150, width=1.2)
    s.track("bass", [("upright", 0), ("tuba", -3)], -18, verb=0.08)
    s.track("choir", [("aahs", 0), ("oohs", -4)], -20, verb=0.38, cut=240, width=1.4)
    pick = tune("C4/t. C4//t")
    v = tune("D4t C4t F4t E4-t C4/t. C4//t | D4t C4t G4t F4-t C4/t. C4//t | C5t A4t F4t E4t D4t Bb4/t. Bb4//t | A4t F4t G4t F4-t rt", 4)
    p = changes("F C7 | C7 F | F Bb | F C7 F .")
    waltz, waltz_bass, sec = carols.waltz, carols.waltz_bass, carols.sec
    soft = {"triangle": (-23, "3:x.....x....."), "bd_soft": (-9, "3:x.....x....."), "shaker": (-25, "3:..o.o...o.o.")}
    full = {"kick": (-3, "3:x.....x....."), "snare_ac": (-15, "3:..o.o...o.o."), "claps": (-13, "3:..x.x...x.x."), "tamb": (-19, "3:..x.x...x.x."), "shaker": (-23, "3:-o-o-o-o-o-o")}
    roll = {"kick": (-3, "3:x.....x....."), "snare_ac": (-12, "3:x.o.o.xoxxxx"), "claps": (-12, "3:..x.x.xxxxxx")}
    # somebody turns the lights down: the cake comes in
    a = sec(s, 5, soft)
    s.hit("chime", a, -18)
    s.put("pizz", comp(changes("F C7"), 1, "x...x...x...x...", low=55), a, 0.8)
    s.put("lead", moved(pick, 12), a + 5 / 6)
    s.put("lead", moved(v, 12), a + 1)
    s.put("pizz", waltz(p, 4, 55), a + 1)
    s.put("bass", waltz_bass(p, 4), a + 1, 0.7)
    # up they go, and the band with them
    b = sec(s, 4, full, last=roll)
    s.hit("cym_orch", b, -13)
    s.hit("timp", b, -14)
    s.put("horns", pick, b - 1 / 6)
    s.put("horns", v, b)
    s.put("lead", moved(v, 12), b, 0.6)
    s.put("piano", waltz(p, 4, 57), b)
    s.put("strings", comp(p, 4, "x-------x-------", low=60), b, 0.85)
    s.put("bass", waltz_bass(p, 4), b)
    # and once more, a step higher, everybody
    c = sec(s, 4, full, last=roll)
    s.hit("cym_orch", c, -12)
    s.hit("timp", c, -12)
    q = [[x[0], x[1], (x[2] + 2) % 12, [(n + 2) % 12 for n in x[3]]] for x in p]
    s.put("horns", moved(pick, 2), c - 1 / 6)
    s.put("horns", moved(v, 2), c)
    s.put("choir", moved(v, 2), c, 0.9)
    s.put("lead", moved(v, 14), c, 0.7)
    s.put("reeds", moved(v, 14), c, 0.8)
    s.put("piano", waltz(q, 4, 57), c)
    s.put("strings", comp(q, 4, "x-------x-------", low=60), c)
    s.put("bass", waltz_bass(q, 4), c)
    # a last chord, and it rings
    e = s.section(2, start=False)
    s.hit("cym_orch", e, -11)
    s.hit("timp", e, -10)
    s.hit("chime", e, -16)
    s.put("horns", tune("G4+B4+D5+G5--", None), e)
    s.put("choir", tune("G4+B4+D5---", None), e)
    s.put("strings", tune("G3+D4+B4+G5-----", None), e)
    s.put("lead", tune("G5//! A5// B5// D6// G6--", None), e)
    s.put("bass", tune("G2---", None), e)
