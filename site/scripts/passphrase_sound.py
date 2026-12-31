#!/usr/bin/env python3
"""接头暗号's sound: makes public/sounds/passphrase/{town,motel}-{think,go,close}.<hash>.mp3, fx.<hash>.mp3, rain.<hash>.mp3
and src/party/passphrase/clips.ts.

The band: a small spy-jazz combo written for this game (nobody's tune), in three layers of the same bars that play together
and are faded in and out: `think` (bass, snaps, vibraphone), `go` (drums, guitar, muted trumpet), `close` (tremolo strings, a
heartbeat, a clock). 午夜场 has a slower one of its own. The instruments are the FluidR3 orchestra (MIT) through FluidSynth;
knocks, blinds, the power going and the rain are made here from sines and noise. Nothing recorded, nobody's samples.

Only needed to change something. Python 3.12, once: pip install numpy scipy soundfile pedalboard pyloudnorm pyfluidsynth, and
FluidSynth with /usr/share/sounds/sf2/FluidR3_GM.sf2, and ffmpeg. Then: python scripts/passphrase_sound.py [music|fx|rain]
"""
import glob, hashlib, os, re, subprocess, sys, tempfile

import fluidsynth
import numpy as np
import pedalboard as pb
import pyloudnorm
import soundfile as sf
from scipy.signal import butter, sosfilt

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "public/sounds/passphrase")
TS = os.path.join(HERE, "src/party/passphrase/clips.ts")
SF2 = os.environ.get("FREEZE_SF2", "/usr/share/sounds/sf2/FluidR3_GM.sf2")
SR = 44100
R = np.random.default_rng(7)

# ---------------------------------------------------------------- the orchestra


def orchestra(program, notes, seconds, bank=0, gain=0.6):
    """notes: (start, length, midi, velocity 0..1), in seconds. Stereo."""
    fs = fluidsynth.Synth(samplerate=SR, gain=float(gain))
    fs.setting("synth.reverb.active", 0)
    fs.setting("synth.chorus.active", 0)
    sfid = fs.sfload(SF2)
    ch = 9 if bank == 128 else 0
    fs.program_select(ch, sfid, bank, program)
    ev = []
    for t, d, m, v in notes:
        ev.append((max(0, t), 1, m, int(max(1, min(127, v * 127)))))
        ev.append((max(0, t) + d, 0, m, 0))
    ev.sort(key=lambda e: (e[0], e[1]))
    out, at = [], 0
    for t, on, m, v in ev:
        k = int(t * SR)
        if k > at:
            out.append(np.array(fs.get_samples(k - at), dtype=np.float32).reshape(-1, 2) / 32768)
            at = k
        if on:
            fs.noteon(ch, int(m), v)
        else:
            fs.noteoff(ch, int(m))
    n = int(seconds * SR)
    if at < n:
        out.append(np.array(fs.get_samples(n - at), dtype=np.float32).reshape(-1, 2) / 32768)
    fs.delete()
    return np.concatenate(out)[:n]


def fit(x, n):
    return np.pad(x, ((0, max(0, n - len(x))), (0, 0)))[:n]


def pan(x, p):
    a = (p + 1) * np.pi / 4
    return x * np.array([np.cos(a), np.sin(a)], dtype=np.float32) * 1.414


def band(x, lo=None, hi=None, order=2):
    if lo and hi:
        s = butter(order, [lo, hi], "band", fs=SR, output="sos")
    elif lo:
        s = butter(order, lo, "high", fs=SR, output="sos")
    else:
        s = butter(order, hi, "low", fs=SR, output="sos")
    return sosfilt(s, x, axis=0)


def room(x, size=0.5, wet=0.2, damp=0.5, width=1.0):
    return pb.Pedalboard([pb.Reverb(room_size=size, wet_level=wet, dry_level=1 - wet * 0.5, damping=damp, width=width)])(x.astype(np.float32).T, SR).T


def st(x):
    return np.stack([x, x], 1) if x.ndim == 1 else x


# ---------------------------------------------------------------- things that make a noise


def t_(sec):
    return np.arange(int(sec * SR)) / SR


def noise(sec):
    return R.standard_normal(int(sec * SR))


def snap(v=1.0):
    n = t_(0.22)
    x = band(noise(0.22), 1500, 3300) * (np.exp(-n / 0.008) + 0.5 * np.exp(-np.maximum(0, n - 0.011) / 0.02) * (n > 0.011))
    return x / np.abs(x).max() * v


def tick(f=2300, v=1.0, d=0.012):
    n = t_(0.06)
    x = np.sin(2 * np.pi * f * n) * np.exp(-n / d) + 0.4 * band(noise(0.06), 3000) * np.exp(-n / 0.002)
    return x / np.abs(x).max() * v


def put(buf, x, at, v=1.0):
    k = int(at * SR)
    x = st(x) * v
    e = min(len(buf), k + len(x))
    if e > k:
        buf[k:e] += x[: e - k]


# ---------------------------------------------------------------- the tune

NAMES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(name):
    m = re.fullmatch(r"([A-G])([#b]?)(-?\d)", name)
    return NAMES[m[1]] + {"#": 1, "b": -1, "": 0}[m[2]] + 12 * (int(m[3]) + 1)


class Tune:
    def __init__(self, bpm, bars, swing=0.64):
        self.beat, self.bars, self.swing = 60 / bpm, bars, swing
        self.long = bars * 4 * self.beat

    def at(self, bar, beat):
        """bar from 0, beat from 1; the off-beats swing."""
        b = beat - 1
        w = int(np.floor(b))
        f = b - w
        f = f * 2 * self.swing if f <= 0.5 else self.swing + (f - 0.5) * 2 * (1 - self.swing)
        return (bar * 4 + w + f) * self.beat

    def notes(self, text, vel=0.7, up=0, human=0.006):
        """ "3:2.5 A4 .5" : bar 3 (from 1), beat 2.5, the note(s), how many beats. "!" louder, "," softer."""
        out = []
        for tok in text.replace("\n", "|").split("|"):
            p = tok.split()
            if not p:
                continue
            bar, beat = p[0].split(":")
            v = vel + 0.14 * tok.count("!") - 0.16 * tok.count(",")
            t = self.at(int(bar) - 1, float(beat)) + R.normal(0, human)
            for k, n in enumerate(p[1].strip("!,").split("+")):
                out.append((t + k * 0.008, float(p[2].strip("!,")) * self.beat, midi(n) + up, np.clip(v + R.normal(0, 0.03), 0.1, 1)))
        return out

    def loop(self, layers, tail=3.0):
        """Everything twice round, with its room, and the second time kept: what rings over the end is at the start."""
        n = int(round(self.long * SR))
        mix = np.zeros((n * 2 + int(tail * SR), 2), np.float32)
        for x in layers:
            x = fit(x, n + int(tail * SR))
            mix[: len(x)] += x
            mix[n : n + len(x)] += x
        return mix, n


def bass_line(t, prog, low, vel=0.78):
    """An upright in two: the root, a ghost, the fifth, and a step towards whatever comes next."""
    out = []
    for b, (root, fifth) in enumerate(prog):
        nxt = prog[(b + 1) % len(prog)][0]
        r, f = low + root, low + fifth
        out += [(t.at(b, 1), 0.92 * t.beat, r, vel), (t.at(b, 2.5), 0.22 * t.beat, r, vel * 0.55), (t.at(b, 3), 0.86 * t.beat, f, vel * 0.9)]
        step = low + nxt + (1 if b % 2 else -1)
        out += [(t.at(b, 4), 0.42 * t.beat, f - (2 if b % 3 == 0 else 0), vel * 0.6), (t.at(b, 4.5), 0.36 * t.beat, step, vel * 0.8)]
    return [(a + R.normal(0, 0.004), d, m, np.clip(v + R.normal(0, 0.03), 0, 1)) for a, d, m, v in out]


def level(x, lufs):
    m = pyloudnorm.Meter(SR)
    x = x * 10 ** ((lufs - m.integrated_loudness(x)) / 20)
    top = np.abs(x).max()
    if top > 0.92:
        x = pb.Pedalboard([pb.Limiter(threshold_db=-1.2, release_ms=80)])(x.astype(np.float32).T, SR).T
    return x


def finish(t, layers, lufs, size=0.42, wet=0.16):
    mix, n = t.loop(layers)
    mix = room(mix, size, wet)
    return level(mix[n : 2 * n], lufs)


def town():
    t = Tune(106, 16)
    D, F, E, G, A, Bb, C, B, Eb = 2, 5, 4, 7, 9, 10, 0, 11, 3
    prog = [(D, A), (D, A), (G - 12 + 12, D), (G, D), (Bb - 12 + 12, F), (A, E), (D, A), (E, A)] + [(D, A), (C, A), (B - 12 + 12, F), (Bb, F), (G, D), (A, E), (D, A), (Eb, Bb)]
    prog = [(r, f if f > r else f + 12) for r, f in prog]
    prog = [((r - 12, f - 12) if r >= 7 else (r, f)) for r, f in prog]
    bass = orchestra(32, bass_line(t, prog, 36), t.long + 2, gain=1.0)
    vib = t.notes("""
1:1.5 F5 .5 | 1:2 E5 .5 | 1:2.5 B4 1 | 1:4 D5 3,
2:4.5 A4 .4,
3:1.5 Bb5 .5 | 3:2 A5 .5 | 3:2.5 F5 1 | 3:4 D5 3,
5:1.5 G5 .5 | 5:2 F5 .5 | 5:2.5 D5 1 | 5:4 Ab4 1.5, | 6:2.5 C#5 .5 | 6:3 E5 .5 | 6:3.5 F5 2
7:2 A4+E5 2, | 7:4.5 B4 .5, | 8:1 G5 1 | 8:2.5 Bb4 .5 | 8:3 C#5 1 | 8:4 E5 1,
9:1.5 F5 .5 | 9:2 E5 .5 | 9:2.5 B4 1 | 9:4 A4 2,
11:1.5 A5 .5 | 11:2 F5 .5 | 11:2.5 D5 1 | 11:4 B4 2,
12:3 E5 .5, | 12:3.5 D5 .5, | 12:4 Ab4 1,
13:1.5 Bb5 .5 | 13:2 A5 .5 | 13:2.5 F5 1.5 | 14:2.5 G5 .5 | 14:3 E5 .5 | 14:3.5 C#5 1.5
15:1 A4+D5+E5 3, | 16:2.5 G4+Db5+F5 .5 | 16:4 F5 1,
""", 0.62)
    vib = orchestra(11, vib, t.long + 3, gain=0.8)
    lfo = 1 - 0.28 * (0.5 + 0.5 * np.sin(2 * np.pi * 4.6 * np.arange(len(vib)) / SR))
    vib = pan(vib * lfo[:, None].astype(np.float32), 0.25)
    snaps = np.zeros((int((t.long + 1) * SR), 2), np.float32)
    for b in range(t.bars):
        for beat in (2, 4):
            put(snaps, room(st(np.pad(snap(), (0, 9000))), 0.3, 0.3), t.at(b, beat) + R.normal(0, 0.003), 0.30 * R.uniform(0.85, 1))
    swirl = [(t.at(b, k), t.beat * 0.9, 40, 0.34) for b in range(t.bars) for k in (1, 3)]
    swirl = orchestra(40, swirl, t.long + 1, bank=128, gain=0.7)
    think = finish(t, [bass * 1.25, vib * 0.9, snaps * 0.8, swirl * 0.5], -19.5)

    kit = []
    for b in range(t.bars):
        for beat, v in ((1, 0.62), (2, 0.74), (2.5, 0.44), (3, 0.62), (4, 0.74), (4.5, 0.46)):
            kit.append((t.at(b, beat), 0.4, 51, v * R.uniform(0.9, 1.05)))
        kit += [(t.at(b, 2), 0.2, 44, 0.6), (t.at(b, 4), 0.2, 44, 0.6), (t.at(b, 1), 0.2, 36, 0.5)]
        for beat, v in {0: ((2.5, 0.3), (4, 0.62)), 1: ((1.5, 0.34), (3.5, 0.5)), 2: ((2.5, 0.3), (4, 0.6)), 3: ((3, 0.4), (3.5, 0.5), (4, 0.66), (4.5, 0.7))}[b % 4]:
            kit.append((t.at(b, beat), 0.2, 38, v))
    kit += [(t.at(0, 1), 2, 49, 0.55), (t.at(8, 1), 2, 57, 0.5)]
    kit = orchestra(32, kit, t.long + 3, bank=128, gain=0.8)
    bong = [(t.at(b, beat) + R.normal(0, 0.004), 0.2, m, v) for b in range(t.bars) for beat, m, v in ((1, 61, 0.5), (1.5, 60, 0.4), (2.5, 60, 0.62), (3, 61, 0.42), (3.5, 60, 0.5), (4.5, 60, 0.66))]
    bong = pan(orchestra(0, bong, t.long + 1, bank=128, gain=0.7), -0.4)
    CH = {"Dm": "F4+B4+E5", "Gm": "F4+Bb4+D5", "Bb": "Ab4+C5+G5", "A7": "G4+Bb4+C#5", "E0": "G4+Bb4+D5", "Dc": "F4+A4+E5", "B0": "F4+A4+D5", "Bb7": "Ab4+D5+E5", "Eb": "G4+Db5+F5"}
    plan = ["Dm", "Dm", "Gm", "Gm", "Bb", "A7", "Dm", "E0", "Dm", "Dc", "B0", "Bb7", "Gm", "A7", "Dm", "Eb"]
    gtr = t.notes("|".join(f"{b + 1}:2.5 {CH[c]} .22 | {b + 1}:4 {CH[c]} .3!" if b % 2 == 0 else f"{b + 1}:1.5 {CH[c]} .22 | {b + 1}:3.5 {CH[c]} .4!" for b, c in enumerate(plan)), 0.6)
    gtr = pan(orchestra(26, gtr, t.long + 2, gain=0.8), -0.3)
    tpt = t.notes("""
2:2.5 A4 .4 | 2:3 C5 .4 | 2:3.5 B4 .4! | 2:4.5 A4 1.6
4:2.5 D5 .4 | 4:3 F5 .4 | 4:3.5 E5 .4! | 4:4.5 D5 1.2
6:1.5 G5 .3! | 6:2 F5 .4 | 6:3 C#5 .4 | 6:3.5 Bb4 1.4
8:2.5 D5 .3 | 8:3 C#5 .3 | 8:3.5 Bb4 .3 | 8:4 G4 .3 | 8:4.5 E4 .3!
10:2.5 A4 .4 | 10:3 C5 .4 | 10:3.5 E5 1.6!
12:1.5 D5 .3 | 12:2 E5 .3 | 12:2.5 F5 .4! | 12:4 D5 1
14:2.5 F5 .3 | 14:3 E5 .3 | 14:3.5 C#5 .3! | 14:4.5 A4 1.6
16:3 F5 .3! | 16:3.5 Eb5 .3 | 16:4 Db5 .3 | 16:4.5 Bb4 .3
""", 0.6)
    tpt = room(pan(orchestra(59, tpt, t.long + 2, gain=0.7), 0.35), 0.5, 0.25)
    go = finish(t, [kit * 0.95, bong * 0.55, gtr * 0.9, tpt * 0.8], -19.5)

    strs = []
    for b in range(0, t.bars, 2):
        lowv = [("D3+A3+Eb4", 0.5), ("D3+Bb3+E4", 0.56), ("Db3+A3+F4", 0.62), ("D3+G#3+Eb4", 0.52)][(b // 2) % 4]
        strs += t.notes(f"{b + 1}:1 {lowv[0]} 7.6", lowv[1])
    strs = orchestra(44, strs, t.long + 3, gain=0.8)
    swell = 0.55 + 0.45 * np.sin(np.pi * ((np.arange(len(strs)) / SR / (8 * t.beat)) % 1)) ** 2
    strs = strs * swell[:, None].astype(np.float32)
    heart = [(t.at(b, k) + o, 0.6, m, v) for b in range(t.bars) for k in (1, 3) for o, m, v in ((0, 38, 0.86), (0.17, 38, 0.6))]
    heart = orchestra(47, heart, t.long + 2, gain=1.0)
    clock = np.zeros((int((t.long + 1) * SR), 2), np.float32)
    for b in range(t.bars):
        for k in range(8):
            put(clock, tick(2500 if k % 2 else 1900), (b * 4 + k / 2) * t.beat, 0.10 if k % 2 else 0.15)
    high = orchestra(48, t.notes("1:1 A6 15,\n5:1 A6 15,\n9:1 Bb6 15,\n13:1 A6 15,", 0.42), t.long + 3, gain=0.6)
    close = finish(t, [strs * 1.0, heart * 1.1, clock * 0.8, high * 0.35], -20.5, 0.6, 0.22)
    return t, {"think": think, "go": go, "close": close}


def motel():
    t = Tune(84, 12, 0.62)
    F, C, Db, Ab, G, Bb, Eb = 5, 0, 1, 8, 7, 10, 3
    prog = [(F, C + 12), (F, C + 12), (Db, Ab), (C, G), (F, C + 12), (Ab - 12, Eb), (Db, Ab), (C, G), (Bb - 12, F), (Bb - 12, F), (Db, Ab), (C, G)]
    bass = orchestra(33, bass_line(t, prog, 36, 0.72), t.long + 2, gain=1.0)
    CH = ["Ab3+Eb4+G4+C5", "Ab3+Eb4+G4+Bb4", "F3+C4+Eb4+Ab4", "E3+Bb3+Eb4+Ab4", "Ab3+Eb4+G4+C5", "Gb3+C4+F4+Bb4", "F3+C4+Eb4+Ab4", "E3+Bb3+Db4+Ab4", "Ab3+Db4+F4+C5", "Ab3+Db4+F4+Bb4", "F3+C4+Eb4+Bb4", "E3+Bb3+Eb4+Ab4"]
    ep = t.notes("|".join(f"{b + 1}:1.5 {c} 1.6 | {b + 1}:3.5 {c} 1.1," for b, c in enumerate(CH)), 0.52)
    ep = orchestra(4, ep, t.long + 3, gain=0.9)
    lfo = np.sin(2 * np.pi * 3.4 * np.arange(len(ep)) / SR).astype(np.float32)
    ep = ep * np.stack([1 + 0.35 * lfo, 1 - 0.35 * lfo], 1)
    brush = [(t.at(b, k), t.beat, m, v) for b in range(t.bars) for k, m, v in ((1, 40, 0.42), (2, 38, 0.5), (3, 40, 0.42), (4, 38, 0.56), (4.5, 38, 0.3))]
    brush = orchestra(40, brush, t.long + 2, bank=128, gain=0.8)
    snaps = np.zeros((int((t.long + 1) * SR), 2), np.float32)
    for b in range(t.bars):
        for beat in (2, 4):
            put(snaps, room(st(np.pad(snap(), (0, 9000))), 0.4, 0.4), t.at(b, beat), 0.2)
    think = finish(t, [bass * 1.2, ep * 0.85, brush * 0.7, snaps * 0.7], -19.5, 0.5, 0.2)
    sax = t.notes("""
1:2.5 C5 .5 | 1:3 Bb4 .5 | 1:3.5 Ab4 .5 | 1:4 G4 2.4! | 2:3.5 Eb4 .5 | 2:4 F4 1
3:2 Ab4 .5 | 3:2.5 C5 .5 | 3:3 Eb5 1.6! | 4:1 D#5 .5 | 4:1.5 Db5 .5 | 4:2 Bb4 .5 | 4:2.5 Ab4 1.4
5:2.5 C5 .5 | 5:3 Eb5 .5 | 5:3.5 F5 2.2! | 6:3 Eb5 .5 | 6:3.5 C5 .5 | 6:4 Bb4 1
7:1.5 Ab4 .5 | 7:2 Bb4 .5 | 7:2.5 C5 2.2 | 8:2 Db5 .5 | 8:2.5 C5 .5 | 8:3 Bb4 .5 | 8:3.5 G4 1.2!
9:2.5 F4 .5 | 9:3 Ab4 .5 | 9:3.5 C5 2,  | 10:3 Db5 .5 | 10:3.5 C5 .5 | 10:4 Ab4 1
11:2 Bb4 .5 | 11:2.5 Ab4 .5 | 11:3 F4 1.6 | 12:1.5 Eb4 .5, | 12:2.5 G4 .5 | 12:3.5 Bb4 .5 | 12:4 Ab4 .9
""", 0.6)
    sax = room(orchestra(66, sax, t.long + 3, gain=0.75), 0.7, 0.3)
    bong = [(t.at(b, beat) + R.normal(0, 0.005), 0.2, m, v) for b in range(t.bars) for beat, m, v in ((1, 61, 0.5), (2, 60, 0.4), (2.5, 60, 0.56), (3.5, 61, 0.5), (4, 60, 0.5), (4.5, 60, 0.6))]
    bong = pan(orchestra(0, bong, t.long + 1, bank=128, gain=0.8), -0.35)
    ride = [(t.at(b, beat), 0.4, 51, v) for b in range(t.bars) for beat, v in ((1, 0.4), (2, 0.5), (2.5, 0.3), (3, 0.4), (4, 0.5), (4.5, 0.3))]
    ride = orchestra(40, ride, t.long + 2, bank=128, gain=0.6)
    go = finish(t, [sax * 0.95, bong * 0.8, ride * 0.7], -19.5, 0.5, 0.18)
    strs = []
    for b in range(0, t.bars, 2):
        strs += t.notes(f"{b + 1}:1 {['F3+C4+Gb4', 'E3+C4+G4', 'F3+B3+Gb4'][(b // 2) % 3]} 7.6", 0.54)
    strs = orchestra(44, strs, t.long + 3, gain=0.8)
    heart = [(t.at(b, k) + o, 0.6, m, v) for b in range(t.bars) for k in (1, 3) for o, m, v in ((0, 41, 0.86), (0.2, 41, 0.6))]
    heart = orchestra(47, heart, t.long + 2, gain=1.0)
    close = finish(t, [strs, heart * 1.1], -20.5, 0.6, 0.22)
    return t, {"think": think, "go": go, "close": close}


# ---------------------------------------------------------------- what happens on the building


def wood(f, d, v, bright=0.5):
    n = t_(0.34)
    x = sum(a * np.sin(2 * np.pi * f * k * n + p) * np.exp(-n / (d / (1 + 0.6 * i))) for i, (k, a, p) in enumerate(((1, 1, 0), (1.62, 0.7, 1), (2.47, 0.45, 2), (3.9, 0.25, 0.5), (5.6, 0.14, 1.4))))
    hit = band(noise(0.34), 700, 5200) * np.exp(-n / 0.0035)
    x = x / np.abs(x).max() + bright * hit / np.abs(hit).max()
    return x / np.abs(x).max() * v


def knock():
    """One knuckle on a wooden door."""
    return room(st(np.pad(wood(172, 0.052, 1), (0, 8000))), 0.24, 0.16)


def step():
    n = t_(0.2)
    x = band(noise(0.2), None, 420) * np.exp(-n / 0.03) + 0.5 * np.sin(2 * np.pi * 88 * n) * np.exp(-n / 0.035)
    x[:200] *= np.linspace(0, 1, 200)
    creak = 0.05 * np.sin(2 * np.pi * (520 + 60 * np.sin(2 * np.pi * 9 * n)) * n) * np.exp(-n / 0.06)
    return room(st(x / np.abs(x).max() + creak), 0.4, 0.2)


def blind():
    """A roller blind let go: the spring whirrs, faster and higher, and the bar goes round at the top."""
    out = np.zeros(int(0.95 * SR))
    at, gap = 0.0, 0.034
    while at < 0.33:
        c = wood(900 + 1500 * at / 0.33 + R.uniform(-60, 60), 0.006, 0.42 + 0.5 * at)[:2600]
        k = int(at * SR)
        out[k : k + len(c)] += c
        at += gap
        gap = max(0.009, gap * 0.9)
    n = t_(0.36)
    whirr = band(noise(0.36), 500, 3800) * np.sin(np.pi * n / 0.36) ** 0.6 * (0.3 + 0.7 * n / 0.36) * 0.4
    out[: len(whirr)] += whirr / np.abs(whirr).max() * 0.34
    for i, a in enumerate((0.335, 0.415, 0.505, 0.61)):
        c = wood(300 + 30 * i, 0.02, 0.95 * 0.6**i, 0.9)[:9000]
        k = int(a * SR)
        out[k : k + len(c)] += c
    return room(st(out), 0.25, 0.14)


def lamp():
    """A switch, and the tube behind it catching."""
    n = t_(0.5)
    x = np.zeros(len(n))
    c = wood(1500, 0.006, 1, 1)[:3000]
    x[: len(c)] += c
    c2 = wood(1100, 0.007, 0.6, 1)[:3000]
    k = int(0.028 * SR)
    x[k : k + len(c2)] += c2
    buzz = sum(np.sin(2 * np.pi * 120 * h * n) / h for h in (1, 2, 3, 5, 7)) * np.exp(-n / 0.16) * (n > 0.05) * np.where((n * 23) % 1 < 0.6, 1, 0.3)
    return room(st(x + 0.09 * buzz), 0.4, 0.2)


def power_down():
    """The hum of a whole building sinking, and the breakers going floor by floor."""
    n = t_(2.3)
    f = 28 + 200 * np.exp(-n / 0.42)
    ph = 2 * np.pi * np.cumsum(f) / SR
    hum = sum(np.sin(ph * h) / h**1.1 for h in (1, 2, 3, 4, 6, 8)) * np.exp(-n / 0.8) * np.minimum(1, n / 0.01)
    whine = 0.3 * np.sin(2 * np.pi * np.cumsum(2400 * np.exp(-n / 0.3) + 80) / SR) * np.exp(-n / 0.4)
    x = 0.55 * hum / np.abs(hum).max() + 0.16 * whine
    for i in range(6):
        c = wood(105 - 6 * i, 0.09, 0.9 - 0.08 * i, 0.9)
        k = int((0.02 + 0.085 * i) * SR)
        x[k : k + len(c)] += c
    return room(st(x), 0.7, 0.26)


def thunder():
    n = t_(3.6)
    x = np.zeros(len(n))
    for at, v, d in ((0.0, 1.0, 0.05), (0.09, 0.8, 0.12), (0.26, 0.9, 0.5), (0.7, 0.6, 0.9), (1.3, 0.4, 1.0)):
        k = int(at * SR)
        m = n[: len(n) - k]
        x[k:] += v * R.standard_normal(len(m)) * np.exp(-m / d)
    crack = band(x, 900, 7000) * np.exp(-n / 0.12)
    roll = band(x, None, 190, 3) * 5 + band(x, 60, 420) * 1.2
    roll *= 0.7 + 0.3 * np.interp(n, np.arange(0, 3.8, 0.12), R.uniform(0, 1, len(np.arange(0, 3.8, 0.12))))
    y = 0.9 * crack / np.abs(crack).max() + roll / np.abs(roll).max()
    return room(st(y), 0.85, 0.3)


def chute():
    """Out of the window, and the silk opens."""
    n = t_(1.0)
    fall = band(noise(1.0), 500, 2600) * np.where(n < 0.3, (n / 0.3) ** 2, 0) * 0.3
    m = np.maximum(0, n - 0.3)
    boom = np.where(n >= 0.3, np.sin(2 * np.pi * (70 + 90 * np.exp(-m / 0.03)) * m) * np.exp(-m / 0.09), 0)
    silk = np.where(n >= 0.3, band(noise(1.0), 300, 3400) * np.exp(-m / 0.16) * (0.6 + 0.4 * np.sin(2 * np.pi * 19 * m)), 0)
    return room(st(fall / 1.0 + 0.9 * boom + 0.5 * silk / np.abs(silk).max()), 0.4, 0.2)


def van():
    """Somebody lands in it, and it toots."""
    x = np.zeros(int(0.8 * SR))
    c = wood(120, 0.05, 0.9, 0.5)
    x[: len(c)] += c
    for at, f, d in ((0.12, 523.25, 0.09), (0.25, 659.26, 0.2)):
        n = t_(d + 0.08)
        h = sum(np.sin(2 * np.pi * f * k * n) / k**0.7 for k in (1, 2, 3, 4, 5, 6)) * np.minimum(1, n / 0.006) * np.where(n < d, 1, np.exp(-(n - d) / 0.02))
        h = band(h, 400, 3200)
        k = int(at * SR)
        x[k : k + len(h)] += 0.5 * h / np.abs(h).max()
    return room(st(x), 0.4, 0.2)


def light():
    """The searchlight: a relay, and a beam that goes by."""
    n = t_(1.5)
    x = np.zeros(len(n))
    c = wood(140, 0.06, 1, 1)
    x[: len(c)] += c
    w = noise(1.5)
    sweep = np.zeros(len(n))
    for f, at in zip(np.geomspace(300, 2600, 14), np.linspace(0.1, 1.2, 14)):
        sweep += band(w, f, f * 1.5) * np.exp(-(((n - at) / 0.16) ** 2))
    hum = np.sin(2 * np.pi * 110 * n) * 0.12 * np.exp(-(((n - 0.6) / 0.4) ** 2))
    y = st(x * 0.6) + st(hum)
    p = np.clip(n / 1.3, 0, 1)
    y += np.stack([sweep * np.cos(p * np.pi / 2), sweep * np.sin(p * np.pi / 2)], 1) / np.abs(sweep).max() * 0.7
    return room(y, 0.5, 0.2)


def key():
    """One letter off the telegraph's printer."""
    return st(wood(1900, 0.004, 0.8, 1.4)[:3400] + 0.4 * wood(420, 0.01, 1, 0.2)[:3400])


def stamp():
    n = t_(0.5)
    x = np.sin(2 * np.pi * (52 + 110 * np.exp(-n / 0.02)) * n) * np.exp(-n / 0.09) + 0.6 * band(noise(0.5), 300, 3000) * np.exp(-n / 0.012)
    return room(st(x), 0.3, 0.18)


def hits(program, notes, sec, gain=0.9, bank=0):
    return orchestra(program, notes, sec, bank=bank, gain=gain)


def found():
    """One of ours: two notes on the vibraphone and the trumpet behind them."""
    v = hits(11, [(0, 1.4, 74, 0.8), (0.1, 1.4, 81, 0.9), (0.1, 1.4, 77, 0.6)], 1.7)
    b = hits(59, [(0.1, 0.34, 69, 0.55), (0.1, 0.34, 74, 0.6)], 1.7, 0.6)
    return room(v + b, 0.5, 0.22)


def nobody():
    """Somebody's neighbour: plucked strings and a bassoon with an opinion."""
    p = hits(45, [(0, 0.3, 62, 0.9), (0.14, 0.3, 61, 0.86), (0.28, 0.3, 57, 0.9)], 1.4, 1.0)
    b = hits(70, [(0.44, 0.16, 45, 0.8), (0.62, 0.42, 40, 0.9)], 1.4, 0.9)
    return room(p + b, 0.4, 0.2)


def theirs():
    """One of theirs: a muted trumpet that has seen it coming."""
    x = hits(59, [(0, 0.24, 67, 0.86), (0.3, 0.24, 66, 0.82), (0.6, 0.7, 65, 0.86)], 1.7, 0.9)
    n = np.arange(len(x)) / SR
    wob = 1 - 0.4 * (n > 0.6) * (0.5 + 0.5 * np.sin(2 * np.pi * 5.4 * n))
    low = hits(43, [(0.6, 0.6, 41, 0.8)], 1.7, 0.9)
    return room(x * wob[:, None].astype(np.float32) + low, 0.45, 0.2)


def killer():
    """The bottom of the piano, and every string in the pit."""
    p = hits(0, [(0, 3, 24, 1), (0, 3, 25, 1), (0.01, 3, 30, 0.9), (0.02, 3, 36, 0.8)], 3.4, 1.2)
    s = hits(44, [(0, 2.6, 50, 0.95), (0, 2.6, 51, 0.95), (0, 2.6, 57, 0.8), (0, 2.6, 62, 0.8), (0, 2.6, 63, 0.8)], 3.4, 1.0)
    n = np.arange(len(s)) / SR
    s *= (np.exp(-n / 1.2) * 0.8 + 0.2 * np.exp(-n / 0.2))[:, None].astype(np.float32)
    t = hits(47, [(0, 1.5, 36, 1), (0.12, 1.5, 36, 0.9)], 3.4, 1.2)
    return room(p + s + t, 0.8, 0.3)


def won():
    """The whole band, once."""
    b = 60 / 132
    ch = [(0, 0.5, (62, 65, 69, 72)), (0.75 * b, 0.3, (62, 65, 69, 72)), (1.5 * b, 0.35, (65, 69, 72, 76)), (2.5 * b, 2.2, (62, 66, 69, 73, 76, 81))]
    br = [(t, d * 0.9, m, 0.9) for t, d, ms in ch for m in ms]
    x = hits(61, br, 4.2, 0.8) + 0.7 * hits(11, [(t, 1.6, m + 12, 0.8) for t, d, ms in ch for m in ms[-2:]], 4.2)
    x += hits(32, [(0, 0.3, 38, 0.95), (0.75 * b, 0.25, 41, 0.9), (1.5 * b, 0.3, 43, 0.95), (2.5 * b, 2, 38, 1)], 4.2, 1.1)
    d = [(0, 0.3, 36, 1), (0, 0.3, 38, 0.9), (0.75 * b, 0.3, 38, 0.8), (1.5 * b, 0.3, 38, 0.95), (2 * b, 0.2, 45, 0.9), (2.25 * b, 0.2, 43, 0.95), (2.5 * b, 2, 49, 1), (2.5 * b, 2, 57, 0.9), (2.5 * b, 0.4, 36, 1)]
    x += hits(32, d, 4.2, 1.1, 128) + 0.5 * hits(47, [(2.5 * b, 1.5, 38, 1)], 4.2)
    return room(x, 0.6, 0.24)


def lost():
    x = hits(59, [(0, 0.34, 65, 0.86), (0.4, 0.34, 64, 0.82), (0.8, 0.34, 63, 0.8), (1.2, 1.5, 62, 0.86)], 3.2, 0.9)
    n = np.arange(len(x)) / SR
    x *= (1 - 0.45 * (n > 1.2) * (0.5 + 0.5 * np.sin(2 * np.pi * 5 * n)))[:, None].astype(np.float32)
    x += hits(58, [(0, 0.3, 41, 0.8), (0.4, 0.3, 40, 0.8), (0.8, 0.3, 39, 0.8), (1.2, 1.4, 38, 0.9)], 3.2, 0.9) + hits(32, [(1.2, 1, 36, 0.9)], 3.2, 1, 128)
    return room(x, 0.6, 0.24)


def foul():
    n = t_(0.5)
    x = sum(np.sign(np.sin(2 * np.pi * f * n)) for f in (147, 155.6)) * np.minimum(1, n / 0.004) * np.where(n < 0.34, 1, np.exp(-(n - 0.34) / 0.03))
    return room(st(band(x, 120, 2600)), 0.3, 0.12)


FX = {
    # name: (what makes it, loudest)
    "knock": (knock, 0.8), "step": (step, 0.42), "blind": (blind, 0.62), "lamp": (lamp, 0.5), "power": (power_down, 0.85), "thunder": (thunder, 0.85), "chute": (chute, 0.6), "van": (van, 0.5), "light": (light, 0.5),
    "key": (key, 0.4), "stamp": (stamp, 0.8), "found": (found, 0.62), "nobody": (nobody, 0.62), "theirs": (theirs, 0.6), "killer": (killer, 0.86), "won": (won, 0.86), "lost": (lost, 0.7), "foul": (foul, 0.42),
}


def rain(sec=9.0):
    """Rain on a window sill, round and round."""
    n = int(sec * SR)
    w = R.standard_normal((n * 2, 2))
    x = band(w, 700, 9000) * 0.5 + band(w, 150, 700) * 0.35
    slow = 0.8 + 0.2 * np.sin(2 * np.pi * np.arange(n * 2) / n)
    x *= slow[:, None]
    for _ in range(210):
        d = t_(0.05)
        f = R.uniform(900, 3600)
        drop = np.sin(2 * np.pi * (f + 900 * d / 0.05) * d) * np.exp(-d / R.uniform(0.003, 0.012)) * R.uniform(0.05, 0.5) ** 1.6
        k = int(R.uniform(0, n - 3000))
        p = R.uniform(0.2, 0.8)
        for at in (k, k + n):
            x[at : at + len(d)] += np.stack([drop * (1 - p), drop * p], 1) * 5
    m = int(1.0 * SR)
    y = x[:n].copy()
    f = np.linspace(0, 1, m)[:, None]
    y[:m] = x[:m] * f + x[n : n + m] * (1 - f)
    return level(y, -30)


# ---------------------------------------------------------------- files


def save(name, x, rate, mono=False):
    wav = os.path.join(tempfile.gettempdir(), f"psp-{name}.wav")
    sf.write(wav, x, SR, subtype="PCM_16")
    tag = hashlib.sha1(open(wav, "rb").read()).hexdigest()[:8]
    for old in glob.glob(os.path.join(OUT, f"{name}.*.mp3")):
        os.remove(old)
    out = os.path.join(OUT, f"{name}.{tag}.mp3")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "libmp3lame", "-b:a", rate, *(["-ac", "1"] if mono else []), "-ar", "44100" if not mono else "32000", out], check=True)
    print(f"{os.path.basename(out)}  {os.path.getsize(out) // 1024} KB  {len(x) / SR:.2f} s", flush=True)
    return f"/sounds/passphrase/{os.path.basename(out)}"


def round_and_round(x, before=0.25, after=0.6):
    """The end of it in front and the start of it behind: whatever a decoder cuts off or adds, the loop between is whole."""
    return np.concatenate([x[-int(before * SR) :], x, x[: int(after * SR)]])


def main():
    what = sys.argv[1:] or ["music", "fx", "rain"]
    os.makedirs(OUT, exist_ok=True)
    was = open(TS, encoding="utf-8").read() if os.path.exists(TS) else ""
    part = {k: (re.search(r"export const %s = (.*?) as const;\n" % k.upper(), was, re.S) or [None, None])[1] for k in ("music", "fx", "rain")}
    if "music" in what:
        rows = []
        for name, make in (("town", town), ("motel", motel)):
            t, stems = make()
            files = {k: save(f"{name}-{k}", round_and_round(x), "96k" if k != "close" else "64k", k == "close") for k, x in stems.items()}
            rows.append(f"  {name}: {{ beat: {t.beat:.6f}, loop: {round(t.long * SR) / SR:.6f}, " + ", ".join(f'{k}: "{f}"' for k, f in files.items()) + " },")
        part["music"] = "{\n" + "\n".join(rows) + "\n}"
    if "fx" in what:
        parts, at, table = [np.zeros((int(0.1 * SR), 2))], 0.1, []
        for name, (make, top) in FX.items():
            x = make()
            on = np.where(np.abs(x).max(1) > 0.004 * np.abs(x).max())[0]
            x = x[on[0] : on[-1] + 1]
            x = x / np.abs(x).max() * top
            f = min(len(x), int(0.03 * SR))
            x[-f:] *= np.linspace(1, 0, f)[:, None]
            table.append(f"    {name}: [{at:.3f}, {len(x) / SR:.3f}],")
            gap = np.zeros((int(0.12 * SR), 2))
            parts += [x, gap]
            at += (len(x) + len(gap)) / SR
        f = save("fx", np.concatenate(parts), "96k")
        part["fx"] = '{\n  file: "%s",\n  at: {\n%s\n  },\n}' % (f, "\n".join(table))
    if "rain" in what:
        x = rain()
        part["rain"] = '{ file: "%s", loop: %.6f }' % (save("rain", round_and_round(x), "48k", True), len(x) / SR)
    with open(TS, "w", encoding="utf-8") as f:
        f.write("/** 接头暗号: its band, its noises and its rain (scripts/passphrase_sound.py writes this). Loops start a quarter of a second into their file. */\n")
        f.write("".join(f"export const {k.upper()} = {part[k]} as const;\n" for k in ("music", "fx", "rain")))


if __name__ == "__main__":
    main()
