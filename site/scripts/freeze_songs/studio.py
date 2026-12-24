"""The studio 木头人蹦迪's songs are made in: a small notation, instruments, drums, mixing, mastering.

Everything is worked out ahead of time into one loop per song (make.py). The instruments are Surge XT
(an open-source synthesizer, played through its Python binding), the FluidR3 orchestra (MIT) through
FluidSynth, and drums made here from sines and noise. Nothing recorded, nobody's samples.
"""
import functools, glob, os, re, sys

import numpy as np
import pedalboard as pb
import pyloudnorm
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

SR = 44100
HOME = os.environ.get("FREEZE_STUDIO", "/home/claude/work/music")
sys.path.insert(0, os.path.join(HOME, "sbuild/src/surge-python"))
import surgepy  # noqa: E402

PATCHES = os.path.join(HOME, "surge/resources/data")
SF2 = os.environ.get("FREEZE_SF2", "/usr/share/sounds/sf2/FluidR3_GM.sf2")

# ---------------------------------------------------------------- notation

NAMES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(name: str) -> int:
    m = re.fullmatch(r"([A-G])([#b]?)(-?\d)", name)
    if not m:
        raise ValueError(f"not a note: {name}")
    return NAMES[m[1]] + {"#": 1, "b": -1, "": 0}[m[2]] + 12 * (int(m[3]) + 1)


def tune(text: str, bars: float | None = None, up: int = 0, vel: float = 0.82):
    """"E4 F4/ G4. r C5--" to [(beat, beats, midi, velocity)]. No mark is one beat, each "/" halves it, "."
    makes it half as long again, each "-" adds a beat, "t" makes it a triplet; "!" louder, "," softer,
    "'" short. A+C sounds together, "|" is only for the eye. `bars`: how long it has to be."""
    out, at = [], 0.0
    for tok in text.replace("|", " ").split():
        m = re.fullmatch(r"(r|(?:[A-G][#b]?-?\d\+?)+)([/.\-t]*)([!,']*)", tok)
        if not m:
            raise ValueError(f"can't read {tok!r}")
        n = 1.0
        for c in m[2]:
            n = n / 2 if c == "/" else n * 1.5 if c == "." else n + 1 if c == "-" else n * 2 / 3
        if m[1] != "r":
            v = vel + 0.14 * m[3].count("!") - 0.2 * m[3].count(",")
            for p in m[1].split("+"):
                out.append((at, n * (0.5 if "'" in m[3] else 1), midi(p) + up, min(1, v)))
        at += n
    if bars is not None and abs(at - bars * 4) > 1e-6:
        raise ValueError(f"{at / 4:g} bars, not {bars}: {text[:60]}")
    return out


def later(notes, beats):
    return [(a + beats, n, m, v) for a, n, m, v in notes]


def moved(notes, semis):
    return [(a, n, m + semis, v) for a, n, m, v in notes]


QUALITY = {"": (0, 4, 7), "m": (0, 3, 7), "7": (0, 4, 7, 10), "m7": (0, 3, 7, 10), "maj7": (0, 4, 7, 11), "dim": (0, 3, 6), "sus4": (0, 5, 7), "sus2": (0, 2, 7), "5": (0, 7), "6": (0, 4, 7, 9), "add9": (0, 4, 7, 14), "m9": (0, 3, 7, 14)}


def chord(name: str):
    """"F#m7/A" to (bass pitch class, [pitch classes])"""
    m = re.fullmatch(r"([A-G][#b]?)(maj7|m7|m9|add9|sus4|sus2|dim|m|7|6|5|)(?:/([A-G][#b]?))?", name)
    if not m:
        raise ValueError(f"not a chord: {name}")
    root = midi(m[1] + "0") % 12
    return (midi(m[3] + "0") % 12 if m[3] else root), [(root + i) % 12 for i in QUALITY[m[2]]]


def changes(text: str):
    """"Am . F G | C - - -": one a beat-group; a bar's worth between bars shares it evenly, "." holds the last."""
    out, at, last = [], 0.0, None
    for bar in [b for b in text.split("|") if b.strip()]:
        toks = bar.split()
        for t in toks:
            if t != ".":
                last = chord(t)
                out.append([at, 4 / len(toks), *last])
            else:
                out[-1][1] += 4 / len(toks)
            at += 4 / len(toks)
    return out


def voiced(pcs, low: int):
    """a chord's notes from `low` up, close together"""
    return sorted(low + (p - low) % 12 for p in pcs)


def at_chord(prog, beat):
    for c in prog:
        if c[0] - 1e-9 <= beat < c[0] + c[1] - 1e-9:
            return c
    return prog[-1]


def comp(prog, bars, pattern: str, low=55, gate=0.9, vel=0.8, top=None):
    """Chords on a 16-step pattern a bar long (or several bars): "x" full, "o" softer, "-" hold on."""
    steps = pattern.replace(" ", "").replace("|", "")
    out, n = [], len(steps)
    for i in range(int(bars * 16)):
        c = steps[i % n]
        if c not in "xo":
            continue
        k = 1
        while (i + k) % n and steps[(i + k) % n] == "-":
            k += 1
        _, _, _, pcs = at_chord(prog, i / 4)
        notes = voiced(pcs, low)
        if top:
            notes = [x for x in notes if x < top]
        out += [(i / 4, k / 4 * gate, m, vel * (1 if c == "x" else 0.7)) for m in notes]
    return out


def bassline(prog, bars, pattern: str, low=33, gate=0.9, vel=0.85):
    """Steps a sixteenth long: r root, o its octave, 5 the fifth, 3 the third, 7 the seventh below, "-" held."""
    steps = pattern.replace(" ", "").replace("|", "")
    out, n = [], len(steps)
    for i in range(int(bars * 16)):
        c = steps[i % n]
        if c in ".-":
            continue
        k = 1
        while (i + k) % n and steps[(i + k) % n] == "-":
            k += 1
        _, _, b, pcs = at_chord(prog, i / 4)
        root = low + (b - low) % 12
        third = root + (pcs[1] - pcs[0]) % 12 if len(pcs) > 1 else root
        m = {"r": root, "R": root, "o": root + 12, "5": root + 7, "3": third, "7": root - 2, "4": root - 5}[c]
        out.append((i / 4, k / 4 * gate, m, vel + (0.1 if c == "R" else 0)))
    return out


def arp(prog, bars, pattern: str, low=69, gate=0.8, vel=0.7):
    """An arpeggio: each step a digit (which note of the chord, from the bottom; past the top, an octave up)."""
    steps = pattern.replace(" ", "").replace("|", "")
    out, n = [], len(steps)
    for i in range(int(bars * 16)):
        c = steps[i % n]
        if not c.isdigit():
            continue
        _, _, _, pcs = at_chord(prog, i / 4)
        v = voiced(pcs, low)
        d = int(c)
        out.append((i / 4, 0.25 * gate, v[d % len(v)] + 12 * (d // len(v)), vel))
    return out


# ---------------------------------------------------------------- filters and small helpers


def db(x):
    return 10 ** (x / 20)


@functools.lru_cache(None)
def sos(kind, f, order=2):
    return butter(order, np.asarray(f) / (SR / 2), kind, output="sos") if not isinstance(f, tuple) else butter(order, [f[0] / (SR / 2), f[1] / (SR / 2)], kind, output="sos")


def hp(x, f, order=2):
    return sosfilt(sos("highpass", f, order), x, axis=-1).astype(np.float32)


def lp(x, f, order=2):
    return sosfilt(sos("lowpass", f, order), x, axis=-1).astype(np.float32)


def bp(x, lo, hi, order=2):
    return sosfilt(sos("bandpass", (lo, hi), order), x, axis=-1).astype(np.float32)


def stereo(x):
    return np.stack([x, x]) if x.ndim == 1 else x


def pan(x, p):
    x = stereo(x)
    a = (p + 1) * np.pi / 4
    return np.stack([x[0] * np.cos(a), x[1] * np.sin(a)]) * np.sqrt(2)


def wide(x, k):
    m, s = (x[0] + x[1]) / 2, (x[0] - x[1]) / 2
    return np.stack([m + s * k, m - s * k])


def mono_below(x, f):
    """the lowest part in the middle, where a club (and a phone) wants it"""
    m, s = (x[0] + x[1]) / 2, (x[0] - x[1]) / 2
    s = hp(s, f)
    return np.stack([m + s, m - s])


# ---------------------------------------------------------------- Surge XT


def patch_path(name):
    for g in (f"{PATCHES}/patches_factory/{name}.fxp", f"{PATCHES}/patches_3rdparty/{name}.fxp"):
        if os.path.exists(g):
            return g
    raise KeyError(name)


def lg(s):
    return float(np.clip(np.log2(max(s, 0.004)), -8, 5))


def hz(f):
    return float(12 * np.log2(f / 440))


def program(s, oscs, filt=None, amp=(0.002, 0.3, 0.8, 0.1), fenv=None, noise=None, mono=False, glide=0.0, drive=None, lfo=None, velsense=-9, fm=None):
    """Set a bare patch up: `oscs` a list of dicts, `filt` (type, cutoff Hz, resonance[, key tracking]), `amp`
    attack, decay, sustain, release; `fenv` (semitones, attack, decay, sustain, release)."""
    sc = s.getPatch()["scene"][0]
    put = lambda p, v: s.setParamVal(p, float(v))  # noqa: E731
    for i in range(3):
        o = sc["osc"][i]
        put(sc[f"mute_o{i + 1}"], 0 if i < len(oscs) else 1)
        if i >= len(oscs):
            continue
        d = oscs[i]
        put(o["type"], d.get("type", 0))
        put(o["octave"], d.get("oct", 0))
        put(o["pitch"], d.get("pitch", 0))
        put(o["retrigger"], d.get("retrig", 0))
        put(sc[f"level_o{i + 1}"], d.get("lvl", 1))
        t = d.get("type", 0)
        if t == 0:
            for k, v in ((0, d.get("shape", 0)), (1, d.get("width", 0.5)), (2, d.get("width2", 0.5)), (3, d.get("sub", 0)), (4, d.get("sync", 0)), (5, d.get("det", 0.1)), (6, d.get("uni", 1))):
                put(o["p"][k], v)
        elif t == 1:
            for k, v in ((0, d.get("shape", 0)), (5, d.get("det", 0.1)), (6, d.get("uni", 1))):
                put(o["p"][k], v)
        elif t == 6:  # FM2
            for k, v in ((0, d.get("m1", 0)), (1, d.get("r1", 1)), (2, d.get("m2", 0)), (3, d.get("r2", 1))):
                put(o["p"][k], v)
    put(sc["mute_noise"], 0 if noise else 1)
    if noise:
        put(sc["level_noise"], noise)
    if fm:
        put(sc["fm_switch"], fm[0])
        put(sc["fm_depth"], fm[1])
    f = sc["filterunit"][0]
    if filt:
        put(f["type"], filt[0])
        put(f["cutoff"], hz(filt[1]))
        put(f["resonance"], filt[2])
        put(f["keytrack"], filt[3] if len(filt) > 3 else 0.4)
        if fenv:
            put(f["envmod"], fenv[0])
            e = sc["adsr"][1]
            for k, v in zip("adsr", (lg(fenv[1]), lg(fenv[2]), fenv[3], lg(fenv[4]))):
                put(e[k], v)
    e = sc["adsr"][0]
    for k, v in zip("adsr", (lg(amp[0]), lg(amp[1]), amp[2], lg(amp[3]))):
        put(e[k], v)
    put(sc["vca_velsense"], velsense)
    if mono:
        put(sc["polymode"], 1)
        put(sc["portamento"], lg(glide) if glide else -8)
    if drive:
        put(sc["wsunit"]["type"], drive[0])
        put(sc["wsunit"]["drive"], drive[1])


def surge(notes, dur, patch="Templates/Init Saw", up=0, **prog):
    """`notes` in seconds. A block is 32 samples (0.7 ms): what's lost in the start of a note is put back after."""
    s = surgepy.createSurge(SR)
    s.loadPatch(patch_path(patch))
    if prog:
        program(s, **prog)
    bs = s.getBlockSize()
    warm = 24  # (blocks for the patch to settle)
    n = int(np.ceil(dur * SR / bs)) + warm
    buf = s.createMultiBlock(n)
    ev = []
    for a, l, m, v in notes:
        b = int(round(a * SR / bs)) + warm
        e = max(b + 2, int(round((a + l) * SR / bs)) + warm)
        ev += [(b, 1, int(m + up), int(np.clip(v * 127, 1, 127))), (e, 0, int(m + up), 0)]
    # (a note let go before the same one is struck again)
    ev.sort(key=lambda e: (e[0], e[1]))
    at = 0
    for b, on, m, v in ev:
        b = min(b, n)
        if b > at:
            s.processMultiBlock(buf, at, b - at)
            at = b
        s.playNote(0, m, v, 0) if on else s.releaseNote(0, m, 64)
    if at < n:
        s.processMultiBlock(buf, at, n - at)
    x = np.asarray(buf, dtype=np.float32)[:, warm * bs :]
    return x[:, : int(dur * SR)]


# ---------------------------------------------------------------- the orchestra

_fluid = None


def fluid(notes, dur, prog, bank=0, up=0):
    global _fluid
    import fluidsynth

    if _fluid is None:
        fs = fluidsynth.Synth(gain=0.5, samplerate=float(SR))
        fs.setting("synth.reverb.active", 0)
        fs.setting("synth.chorus.active", 0)
        fs.setting("synth.polyphony", 512)
        _fluid = (fs, fs.sfload(SF2))
    fs, sf = _fluid
    fs.system_reset()
    ch = 9 if bank == 128 else 0
    fs.program_select(ch, sf, bank, prog)
    ev = []
    for a, l, m, v in notes:
        b = int(round(a * SR))
        ev += [(b, 1, int(m + up), int(np.clip(v * 127, 1, 127))), (b + max(400, int(l * SR)), 0, int(m + up), 0)]
    ev.sort(key=lambda e: (e[0], e[1]))
    out, at, n = [], 0, int(dur * SR)
    for b, on, m, v in ev:
        b = min(b, n)
        if b > at:
            out.append(fs.get_samples(b - at))
            at = b
        fs.noteon(ch, m, v) if on else fs.noteoff(ch, m)
    if at < n:
        out.append(fs.get_samples(n - at))
    x = np.concatenate(out).astype(np.float32).reshape(-1, 2).T / 32768
    fs.all_sounds_off(ch)
    fs.get_samples(2048)
    return x[:, :n]


# ---------------------------------------------------------------- 8-bit


def chip(notes, dur, duty=0.25, vib=0.0, decay=0.0, tri=False):
    """A pulse wave as an old console made it (or its stepped triangle), one voice."""
    n = int(dur * SR)
    over = 4
    y = np.zeros(n * over, dtype=np.float32)
    for a, l, m, v in notes:
        i, k = int(a * SR) * over, int(l * SR) * over
        k = min(k, len(y) - i)
        if k <= 0:
            continue
        t = np.arange(k) / (SR * over)
        f = 440 * 2 ** ((m - 69) / 12)
        ph = f * t + (vib * np.sin(2 * np.pi * 6 * np.maximum(0, t - 0.12)) * f * 0.006 / (2 * np.pi * 6) * 40 if vib else 0)
        p = ph % 1
        w = (np.round((np.abs(p * 2 - 1) * 2 - 1) * 7.5) / 7.5) if tri else np.where(p < duty, 1.0, -1.0) + (1 - 2 * duty)
        e = np.exp(-t / decay) if decay else np.ones(k)
        edge = np.minimum(1, np.minimum(np.arange(k), np.arange(k)[::-1]) / (0.0015 * SR * over))
        y[i : i + k] += (w * e * edge * v).astype(np.float32)
    return stereo(resample_poly(y, 1, over).astype(np.float32)[:n])


def bellcow(notes, dur, long=0.22):
    """an 808's cowbell, played as a tune"""
    n = int(dur * SR)
    y = np.zeros(n + SR, dtype=np.float32)
    for a, l, m, v in notes:
        f = 440 * 2 ** ((m - 69) / 12)
        t = _t(min(1.0, long * 5))
        x = np.sign(np.sin(2 * np.pi * f * t)) * 0.55 + np.sign(np.sin(2 * np.pi * f * 1.503 * t)) * 0.5
        x = bp(x, f * 0.8, min(f * 7, 9000), 1) * (0.6 * np.exp(-t / 0.02) + 0.6 * np.exp(-t / long))
        i = int(a * SR)
        e = min(len(x), len(y) - i)
        y[i : i + e] += (x[:e] * v).astype(np.float32)
    return stereo(np.tanh(y * 1.6)[:n].astype(np.float32))


def bass808(notes, dur, slide=0.06, long=0.7, hard=3.0):
    """an 808 with a tune, each note sliding in from the last"""
    n = int(dur * SR)
    y = np.zeros(n, dtype=np.float32)
    notes = sorted(notes)
    for k, (a, l, m, v) in enumerate(notes):
        i, e = int(a * SR), int(min(n / SR, a + l) * SR)
        if e <= i:
            continue
        t = np.arange(e - i) / SR
        f = 440 * 2 ** ((m - 69) / 12)
        was = 440 * 2 ** ((notes[k - 1][2] - 69) / 12) if k and notes[k - 1][0] + notes[k - 1][1] > a - 0.02 else f * 2.6
        g = f + (was - f) * np.exp(-t / (slide if was != f * 2.6 else 0.018))
        x = np.sin(2 * np.pi * np.cumsum(g) / SR) * np.exp(-t / long) * np.minimum(1, (len(t) - np.arange(len(t))) / (0.012 * SR))
        y[i:e] += (np.tanh(x * hard) / np.tanh(hard) * v).astype(np.float32)
    return stereo(y)


# ---------------------------------------------------------------- instruments

SAW, SINE, FM2 = 0, 1, 6
LP12, LP24, LADDER, DIODE, OBX = 1, 2, 10, 15, 12

INSTRUMENTS = {
    # leads
    "super": lambda n, d: surge(n, d, oscs=[dict(uni=7, det=0.16), dict(uni=7, det=0.24, oct=1, lvl=0.42), dict(shape=-1, oct=-1, lvl=0.3)], filt=(LP12, 6500, 0.08), amp=(0.004, 0.5, 0.78, 0.14), fenv=(14, 0.002, 0.25, 0.3, 0.2)),
    "pluck": lambda n, d: surge(n, d, oscs=[dict(uni=5, det=0.12), dict(shape=-1, uni=3, det=0.1, oct=1, lvl=0.35)], filt=(LP24, 420, 0.2, 0.7), amp=(0.002, 0.5, 0.3, 0.18), fenv=(56, 0.001, 0.2, 0.12, 0.18)),
    "edge": lambda n, d: surge(n, d, oscs=[dict(uni=3, det=0.08), dict(shape=-1, width=0.3, uni=2, det=0.06), dict(uni=2, det=0.1, oct=1, lvl=0.3)], filt=(OBX, 2600, 0.25, 0.6), amp=(0.002, 0.3, 0.85, 0.06), fenv=(24, 0.001, 0.16, 0.4, 0.1), mono=True, glide=0.02),
    "whistle": lambda n, d: surge(n, d, oscs=[dict(type=SINE), dict(type=SINE, oct=1, lvl=0.18)], amp=(0.012, 0.3, 0.9, 0.08), mono=True, glide=0.05),
    "hollow": lambda n, d: surge(n, d, oscs=[dict(shape=-1, uni=2, det=0.08), dict(shape=-1, oct=1, lvl=0.25)], filt=(LP12, 3200, 0.1, 0.6), amp=(0.003, 0.4, 0.75, 0.08), fenv=(12, 0.001, 0.15, 0.3, 0.1)),
    "suona": lambda n, d: surge(n, d, patch="Leads/Shanai"),
    # chords
    "stab": lambda n, d: surge(n, d, oscs=[dict(uni=5, det=0.18), dict(shape=-1, uni=3, det=0.12, lvl=0.6)], filt=(LP24, 700, 0.15, 0.4), amp=(0.002, 0.26, 0.0, 0.12), fenv=(40, 0.001, 0.13, 0.0, 0.1)),
    "saws": lambda n, d: surge(n, d, oscs=[dict(uni=7, det=0.2), dict(uni=5, det=0.26, oct=1, lvl=0.35)], filt=(LP12, 4200, 0.05, 0.3), amp=(0.006, 0.6, 0.85, 0.2)),
    "pad": lambda n, d: surge(n, d, oscs=[dict(uni=5, det=0.2), dict(shape=-1, width=0.35, uni=3, det=0.15, lvl=0.5)], filt=(LP12, 1500, 0.05, 0.3), amp=(0.25, 0.8, 0.85, 0.6)),
    "organ": lambda n, d: surge(n, d, oscs=[dict(type=FM2, m1=0.22, r1=2, m2=0.1, r2=3), dict(type=SINE, oct=1, lvl=0.35)], amp=(0.002, 0.22, 0.45, 0.06)),
    "ep": lambda n, d: surge(n, d, patch="Keys/EP 1"),
    # basses
    "bass": lambda n, d: surge(n, d, oscs=[dict(uni=1), dict(shape=-1, lvl=0.7), dict(type=SINE, lvl=0.9)], filt=(LP24, 260, 0.18, 0.5), amp=(0.002, 0.35, 0.75, 0.05), fenv=(34, 0.001, 0.14, 0.2, 0.08), mono=True, drive=(1, 4)),
    "sub": lambda n, d: surge(n, d, oscs=[dict(type=SINE), dict(type=SINE, oct=1, lvl=0.16)], amp=(0.003, 0.4, 0.9, 0.05), mono=True, drive=(1, 5)),
    "reese": lambda n, d: surge(n, d, oscs=[dict(uni=3, det=0.34), dict(uni=2, det=0.22, lvl=0.8), dict(type=SINE, lvl=1)], filt=(LP24, 900, 0.1, 0.4), amp=(0.004, 0.4, 0.95, 0.07), mono=True, glide=0.03, drive=(1, 6)),
    "acid": lambda n, d: surge(n, d, oscs=[dict(uni=1), dict(type=SINE, lvl=0.5)], filt=(DIODE, 260, 0.72, 0.3), amp=(0.002, 0.3, 0.6, 0.04), fenv=(46, 0.001, 0.17, 0.05, 0.05), mono=True, glide=0.03, drive=(1, 6)),
    "rave": lambda n, d: surge(n, d, oscs=[dict(uni=3, det=0.14), dict(shape=-1, lvl=0.8), dict(type=SINE, lvl=0.9)], filt=(LADDER, 700, 0.35, 0.5), amp=(0.002, 0.2, 0.35, 0.04), fenv=(38, 0.001, 0.12, 0.05, 0.05), mono=True, drive=(2, 7)),
    "808": lambda n, d: bass808(n, d),
    "cowbells": lambda n, d: bellcow(n, d),
    # 8-bit
    "chip25": lambda n, d: chip(n, d, 0.25, vib=1),
    "chip50": lambda n, d: chip(n, d, 0.5),
    "chip12": lambda n, d: chip(n, d, 0.125, decay=0.12),
    "chiptri": lambda n, d: chip(n, d, tri=True),
}
# Surge's own sounds, the ones that sat best over a full mix (each heard as the lead of two songs, all at
# one loudness), with the octaves that bring them to the pitch written down
PATCH = {
    "poly": ("Polysynths/Embarrass", 12),
    "mega": ("Polysynths/Megasynth 2", 12),
    "boss": ("Polysynths/Boss", 24),
    "ring": ("Polysynths/Ring Sweep", 12),
    "gentle": ("Polysynths/Gentle", 0),
    "skatt": ("Polysynths/Skatteverket", 0),
    "ahhs": ("Polysynths/Poly Ahhs", 0),
    "unison": ("Polysynths/Japanese Unison", 0),
    "havoc": ("Polysynths/Havoc", 12),
    "fmpoly": ("Polysynths/FM Poly", 12),
    "ppg": ("Polysynths/PPG Dreams", 12),
    "screamy": ("Leads/Screamy Verby", 12),
    "octaves": ("Leads/Saw Octaves", 24),
    "kurasu": ("Leads/Kurasu", 0),
    "keen": ("Leads/Not Nearly As Harsh", 12),
    "lego": ("Leads/Legoland", 24),
    "owl": ("Leads/Owl", 12),
    "light": ("Leads/Light", 12),
    "blekinge": ("Plucks/Blekinge", 0),
    "nice": ("Plucks/Nice Pluck 5", 12),
    "nice2": ("Plucks/Nice Pluck 2", 0),
    "halffm": ("Plucks/Half FM", 12),
    "remains": ("Plucks/Piano Remains 2", -12),
    "light2": ("Plucks/Light 2", 0),
    "soift": ("Plucks/Soift", 0),
    "pie": ("Plucks/Pie", 12),
    "mol": ("Plucks/Mol", 12),
    "pops": ("Plucks/Delay Pops 5", 12),
    "breath": ("Winds/Flute 1", 12),
    "dxep": ("Keys/DX EP", 0),
    "horgan": ("Keys/House Organ", 24),
}
for _k, (_n, _up) in PATCH.items():
    INSTRUMENTS[_k] = functools.partial(lambda n, d, name, up: surge(n, d, patch=name, up=up), name=_n, up=_up)
GM = dict(piano=0, bright=1, clav=7, celesta=8, glock=9, musicbox=10, vibes=11, marimba=12, xylo=13, tubular=14, dulcimer=15, accordion=21, harmonica=22, nylon=24, steel=25, jazzgtr=26, muted=28, overdrive=29, distortion=30, upright=32, fingerbass=33, pickbass=34, slap=36, violin=40, cello=42, tremolo=44, pizz=45, harp=46, timpani=47, strings=48, strings2=49, aahs=52, oohs=53, hit=55, trumpet=56, trombone=57, tuba=58, muttrumpet=59, horn=60, brass=61, sax=64, tenor=66, oboe=68, bassoon=70, clarinet=71, piccolo=72, flute=73, panflute=75, bottle=76, ocarina=79, sitar=104, banjo=105, shamisen=106, koto=107, kalimba=108, bagpipe=109, fiddle=110, shanai=111, steeldrum=114, taiko=116)
for _k, _v in GM.items():
    INSTRUMENTS.setdefault(_k, functools.partial(lambda n, d, p: fluid(n, d, p), p=_v))


def play(name, notes, dur):
    """`notes` in seconds; "piano^12" an octave up"""
    name, _, up = name.partition("^")
    if up:
        notes = moved(notes, int(up))
    return INSTRUMENTS[name](notes, dur)


# ---------------------------------------------------------------- drums, from sines and noise


def _t(d):
    return np.arange(int(d * SR)) / SR


def _noise(n, seed):
    return np.random.default_rng(seed).standard_normal(n).astype(np.float32)


def _drive(x, k):
    return np.tanh(x * k) / np.tanh(k)


def d_kick(f1=50.0, f0=210.0, fall=0.03, long=0.3, click=0.5, hard=1.5, dur=0.6):
    t = _t(dur)
    f = f1 + (f0 - f1) * np.exp(-t / fall) + 1500 * click * np.exp(-t / 0.0028)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR + 0.4) * np.exp(-((t / long) ** 1.25)) * (1 - np.exp(-t / 0.0006))
    x = _drive(x, hard)
    n = hp(_noise(len(t), 3), 2500) * np.exp(-t / 0.004) * 0.16 * click
    return (x + n) * np.minimum(1, (dur - t) / 0.03)


def d_808(f1=46.0, long=0.9, dur=1.4, hard=2.2):
    return d_kick(f1, 150, 0.035, long, 0.3, hard, dur)


def d_snare(f=185.0, long=0.16, snap=1.0, seed=5, bright=5200, dur=0.4):
    t = _t(dur)
    body = np.sin(2 * np.pi * np.cumsum(f * (1 + 0.9 * np.exp(-t / 0.012))) / SR) * np.exp(-t / 0.075) + 0.45 * np.sin(2 * np.pi * np.cumsum(f * 1.78 * (1 + 0.5 * np.exp(-t / 0.01))) / SR) * np.exp(-t / 0.05)
    L, R = (bp(_noise(len(t), seed + i), 900, 9500) * np.exp(-t / long) for i in (0, 1))
    tick = hp(_noise(len(t), seed + 7), bright) * np.exp(-t / 0.006)
    x = np.stack([0.7 * body + snap * 0.42 * L + 0.3 * tick, 0.7 * body + snap * 0.42 * R + 0.3 * tick])
    return _drive(x, 1.3)


def d_clap(seed=11, long=0.13, dur=0.45):
    t = _t(dur)
    e = sum(np.where(t >= s, np.exp(-(t - s) / 0.007), 0) for s in (0, 0.0105, 0.0215)) + np.where(t >= 0.031, np.exp(-(t - 0.031) / long), 0) * 0.85
    out = [bp(_noise(len(t), seed + i), 850, 3400) * 1.3 + hp(_noise(len(t), seed + 5 + i), 5000) * 0.22 for i in (0, 1)]
    m = (out[0] + out[1]) / 2
    return _drive(np.stack([0.6 * m + 0.5 * out[0], 0.6 * m + 0.5 * out[1]]) * e * 0.55, 1.5)


def _metal(t, base=1.0):
    return sum(np.sign(np.sin(2 * np.pi * f * base * t + i)) for i, f in enumerate((263.0, 400.0, 421.0, 474.0, 587.0, 845.0))) / 6


def d_hat(long=0.035, seed=21, base=2.1, cut=7200, dur=None, air=0.8):
    t = _t(dur or min(1.2, long * 7 + 0.03))
    L, R = (hp(0.55 * _metal(t, base + 0.013 * i) + air * _noise(len(t), seed + i) * 0.5, cut, 4) * np.exp(-t / long) for i in (0, 1))
    return np.stack([L, R]) * (1 - np.exp(-t / 0.0004))


def d_crash(long=0.95, seed=31, dur=2.8):
    t = _t(dur)
    out = [(hp(_noise(len(t), seed + i), 3200) * 0.6 + hp(_metal(t, 3.1 + 0.05 * i), 4200) * 0.35) * (0.65 * np.exp(-t / long) + 0.5 * np.exp(-t / 0.09)) for i in (0, 1)]
    return np.stack(out) * (1 - np.exp(-t / 0.0012)) * np.minimum(1, (dur - t) / 0.4)


def d_shaker(seed=41, dur=0.09):
    t = _t(dur)
    e = np.minimum(t / 0.018, 1) * np.exp(-np.maximum(0, t - 0.018) / 0.022)
    return stereo(bp(_noise(len(t), seed), 5200, 12500) * e)


def d_cowbell(f=1.0, long=0.12, dur=0.4):
    t = _t(dur)
    x = np.sign(np.sin(2 * np.pi * 562 * f * t)) * 0.6 + np.sign(np.sin(2 * np.pi * 845 * f * t)) * 0.5
    return stereo(bp(x, 500 * f, 4200, 1) * (0.7 * np.exp(-t / 0.018) + 0.5 * np.exp(-t / long)))


def d_tom(f=110.0, long=0.2, dur=0.6, seed=51):
    t = _t(dur)
    x = np.sin(2 * np.pi * np.cumsum(f * (1 + 0.7 * np.exp(-t / 0.03))) / SR) * np.exp(-t / long)
    return stereo(_drive(x + bp(_noise(len(t), seed), 300, 3000) * 0.18 * np.exp(-t / 0.03), 1.4))


def d_rim(dur=0.12):
    t = _t(dur)
    return stereo((np.sin(2 * np.pi * 1720 * t) + 0.6 * np.sin(2 * np.pi * 470 * t)) * np.exp(-t / 0.011))


def d_stomp(seed=61, dur=0.5):
    """a room full of feet"""
    t = _t(dur)
    r = np.random.default_rng(seed)
    out = np.zeros((2, len(t)))
    for i in range(9):
        s, p = r.uniform(0, 0.018), r.uniform(0.2, 0.8)
        tt = np.maximum(0, t - s)
        x = (np.sin(2 * np.pi * np.cumsum(r.uniform(58, 95) * (1 + np.exp(-tt / 0.02))) / SR) * np.exp(-tt / 0.07) + bp(_noise(len(t), seed + i), 120, 1400) * 0.4 * np.exp(-tt / 0.02)) * (t >= s)
        out += np.stack([x * p, x * (1 - p)])
    return _drive(out * 0.4, 1.6)


def d_claps(seed=71, dur=0.5):
    """and their hands"""
    t = _t(dur)
    r = np.random.default_rng(seed)
    out = np.zeros((2, len(t)))
    for i in range(14):
        s, p, f = r.uniform(0, 0.022), r.uniform(0.1, 0.9), r.uniform(0.8, 1.35)
        tt = np.maximum(0, t - s)
        x = bp(_noise(len(t), seed + i), 750 * f, 3600 * f) * np.exp(-tt / r.uniform(0.008, 0.02)) * (t >= s)
        out += np.stack([x * p, x * (1 - p)])
    return _drive(out * 0.5, 1.4)


def d_gm(key, bank_prog=0, dur=1.2, vel=0.95):
    """one of the orchestra's own drums (FluidR3's kits)"""
    return fluid([(0.0, 0.4, key, vel)], dur, bank_prog, bank=128)


@functools.lru_cache(None)
def drum(name):
    """one hit, its peak at 1"""
    x = {
        "kick": lambda: d_kick(55),
        "kick_deep": lambda: d_kick(47, 180, 0.035, 0.36, 0.35, 1.3, 0.7),
        "kick_hard": lambda: d_kick(56, 300, 0.028, 0.3, 0.9, 4.2, 0.55),
        "kick_dnb": lambda: d_kick(58, 260, 0.02, 0.15, 0.9, 1.8, 0.35),
        "kick_808": lambda: d_808(),
        "snare": lambda: d_snare(),
        "snare_dnb": lambda: d_snare(205, 0.12, 1.1, 6),
        "snare_trap": lambda: d_snare(230, 0.1, 1.2, 8, 7000) * 0.8 + np.pad(d_clap(), ((0, 0), (0, 0)))[:, : int(0.4 * SR)] * 0.6,
        "clap": lambda: d_clap(),
        "hat": lambda: d_hat(),
        "hat_tight": lambda: d_hat(0.02, 23, 2.4, 8200),
        "ohat": lambda: d_hat(0.19, 25, 2.0, 6800, 0.6),
        "crash": lambda: d_crash(),
        "shaker": lambda: d_shaker(),
        "cowbell": lambda: d_cowbell(),
        "tom1": lambda: d_tom(150),
        "tom2": lambda: d_tom(112),
        "tom3": lambda: d_tom(82, 0.26),
        "rim": lambda: d_rim(),
        "stomp": lambda: d_stomp(),
        "claps": lambda: d_claps(),
        "tamb": lambda: d_gm(54),
        "ride": lambda: d_gm(51),
        "ridebell": lambda: d_gm(53),
        "china": lambda: d_gm(52),
        "conga_hi": lambda: d_gm(62),
        "conga_op": lambda: d_gm(63),
        "conga_lo": lambda: d_gm(64),
        "agogo_hi": lambda: d_gm(67),
        "agogo_lo": lambda: d_gm(68),
        "guiro": lambda: d_gm(73),
        "whistle_s": lambda: d_gm(71),
        "whistle_l": lambda: d_gm(72),
        "wood_hi": lambda: d_gm(76),
        "wood_lo": lambda: d_gm(77),
        "triangle": lambda: d_gm(81),
        "cuica": lambda: d_gm(79),
        "surdo": lambda: d_tom(66, 0.32, 0.8),
        "sleigh": lambda: d_sleigh(),
        "taiko": lambda: fluid([(0.0, 0.5, 48, 1.0)], 1.4, GM["taiko"]),
        "taiko_lo": lambda: fluid([(0.0, 0.5, 40, 1.0)], 1.6, GM["taiko"]),
        "dhol_lo": lambda: d_tom(74, 0.2, 0.5) + 0.25 * d_tom(148, 0.1, 0.5),
        "dhol_hi": lambda: d_rim(0.5) * 0.45 + d_tom(330, 0.045, 0.5) * 0.8,
        "gong_s": lambda: d_gong(),
        "snare_ac": lambda: d_gm(38, 0),
        "roll": lambda: d_gm(38, 0) * 0.8,
        "snare_mar": lambda: d_gm(40, 0),
        "bd_orch": lambda: d_gm(36, 48),
        "cym_orch": lambda: d_gm(59, 48, 2.5),
    }[name]()
    x = stereo(np.asarray(x, dtype=np.float32))
    return (x / np.abs(x).max()).astype(np.float32)


def d_sleigh(dur=0.32, seed=81):
    t = _t(dur)
    r = np.random.default_rng(seed)
    L, R = (sum(np.sin(2 * np.pi * f * t + r.uniform(0, 6)) * np.exp(-np.maximum(0, t - s) / 0.05) * (t >= s) for f, s in zip(r.uniform(4200, 9800, 22), r.uniform(0, 0.05, 22))) for _ in range(2))
    return np.stack([L, R])


def d_gong(dur=0.9):
    """小锣: a small opera gong, its pitch bending up as it rings"""
    t = _t(dur)
    f = 620 * (1 + 0.16 * (1 - np.exp(-t / 0.09)))
    x = sum(a * np.sin(2 * np.pi * np.cumsum(f * m) / SR) * np.exp(-t / l) for m, a, l in ((1, 1, 0.28), (1.52, 0.6, 0.2), (2.31, 0.5, 0.15), (3.07, 0.35, 0.1), (4.4, 0.25, 0.06)))
    return stereo(x + bp(_noise(len(t), 91), 2000, 7000) * 0.12 * np.exp(-t / 0.03))


VEL = {"X": 1.0, "x": 0.86, "o": 0.6, "-": 0.36, ".": 0}


def beat(kit, bars, bpm, swing=0.0, seed=1, total=None):
    """`kit`: name -> (level dB, pattern, pan). A pattern is sixteenths, as many bars as it has, over and over;
    "3:" in front makes it triplets (12 a bar). Hits vary a little, as hands do."""
    r = np.random.default_rng(seed)
    n = int((total or bars * 240 / bpm) * SR)
    out = np.zeros((2, n + 3 * SR), dtype=np.float32)
    for name, part in kit.items():
        level, pattern = part[0], part[1]
        p = part[2] if len(part) > 2 else 0.0
        per = 16
        if pattern.startswith("3:"):
            per, pattern = 12, pattern[2:]
        steps = pattern.replace(" ", "").replace("|", "")
        hit = pan(drum(name.split("@")[0]), p) * db(level)
        for i in range(int(bars * per)):
            c = steps[i % len(steps)]
            v = VEL[c]
            if not v:
                continue
            sw = swing * 0.25 if per == 16 and i % 2 else 0
            a = int(((i * 4 / per + sw) * 60 / bpm) * SR)
            v *= 1 + r.uniform(-0.06, 0.03) if v < 1 else 1
            e = min(hit.shape[1], out.shape[1] - a)
            out[:, a : a + e] += hit[:, :e] * v
    return out


# ---------------------------------------------------------------- effects


def riser(beats, bpm, seed=3, lo=300, hi=9000):
    """noise climbing for `beats`, to the bar line"""
    n = int(beats * 60 / bpm * SR)
    t = np.linspace(0, 1, n)
    x = np.stack([_noise(n, seed), _noise(n, seed + 1)])
    out = np.zeros_like(x)
    # (a filter opening, in sixteen steps that fade into each other)
    k = 16
    edges = np.linspace(0, n, k + 1).astype(int)
    w = n // k
    for i in range(k):
        f = lo * (hi / lo) ** (i / (k - 1))
        a, b = max(0, edges[i] - w // 2), min(n, edges[i + 1] + w // 2)
        seg = bp(x[:, a:b], f * 0.7, min(f * 1.6, 19000))
        m = np.ones(b - a)
        r = min(w, (b - a) // 2)
        if i:
            m[:r] = np.linspace(0, 1, r)
        if i < k - 1:
            m[-r:] = np.linspace(1, 0, r)
        out[:, a:b] += seg * m
    return (out * t**1.8 * 0.5).astype(np.float32)


def boom(dur=1.6):
    """something heavy landing under a new part"""
    t = _t(dur)
    x = np.sin(2 * np.pi * np.cumsum(38 + 50 * np.exp(-t / 0.09)) / SR) * np.exp(-t / 0.45)
    return stereo((_drive(x, 1.6) + lp(_noise(len(t), 77), 900) * 0.5 * np.exp(-t / 0.12)).astype(np.float32))


@functools.lru_cache(None)
def room(long=1.5, bright=0.5, pre=0.014, seed=9):
    """a room to put things in: noise dying away, the top of it first"""
    n = int((long * 1.25 + pre) * SR)
    t = np.arange(n) / SR
    out = []
    for ch in range(2):
        x = np.zeros(n)
        for i, (lo, hi, k) in enumerate(((180, 700, 1.1), (700, 2400, 1.0), (2400, 6500, 0.55 + 0.4 * bright), (6500, 15000, 0.25 + 0.35 * bright))):
            x += bp(_noise(n, seed + 10 * ch + i), lo, hi) * np.exp(-6.9 * t / (long * k)) * (1.0, 0.9, 0.8, 0.6)[i]
        x = np.concatenate([np.zeros(int(pre * SR)), x])[:n]
        out.append(x)
    ir = np.stack(out)
    return (ir / np.sqrt((ir**2).sum(1, keepdims=True))).astype(np.float32)


def reverb(x, long=1.5, bright=0.5):
    ir = room(long, bright)
    y = np.stack([fftconvolve(x[c], ir[c])[: x.shape[1]] for c in (0, 1)])
    return hp(y, 220).astype(np.float32)


def echo(x, beats, bpm, feed=0.42, n=6):
    """left, right, left, each darker"""
    d = int(beats * 60 / bpm * SR)
    m = lp(hp((x[0] + x[1]) / 2, 350), 5200)
    out = np.zeros_like(x)
    for k in range(1, n + 1):
        if d * k >= x.shape[1]:
            break
        out[(k + 1) % 2, d * k :] += m[: x.shape[1] - d * k] * feed ** (k - 1)
        m = lp(m, 4200)
    return out * 0.7


def duck(n, kicks, bpm, depth=0.6, beats=0.85):
    """the room breathing with the kick: down at once, back up before the next"""
    g = np.ones(n, dtype=np.float32)
    k = int(beats * 60 / bpm * SR)
    t = np.linspace(0, 1, k)
    dip = 1 - depth * (1 - (3 * t**2 - 2 * t**3)) ** 1.4
    a = int(0.004 * SR)
    for s in kicks:
        i = int(s * SR)
        e = min(k, n - i)
        if e > 0:
            g[i : i + e] = np.minimum(g[i : i + e], dip[:e])
        if i > a:
            g[i - a : i] = np.minimum(g[i - a : i], np.linspace(1, 1 - depth, a))
    return g


_meter = pyloudnorm.Meter(SR)


def loud(x):
    """how loud it is while it plays (LUFS; silence left out)"""
    if np.abs(x).max() < 1e-6:
        return -99.0
    if x.shape[1] < SR:
        x = np.pad(x, ((0, 0), (0, SR - x.shape[1])))
    v = _meter.integrated_loudness(x.T.astype(np.float64))
    return v if np.isfinite(v) else -99.0


def level(x, lufs):
    v = loud(x)
    return x * db(lufs - v) if v > -90 else x


def peak_true(x):
    """the peaks between the samples too"""
    k = 4
    return max(float(np.abs(resample_poly(x[c], k, 1)).max()) for c in (0, 1))


# how a dance record's energy is spread, bottom to top (dB of the whole), a little lighter at the very
# bottom: most of these play on a phone
BANDS = [20, 60, 120, 250, 500, 1000, 2000, 4000, 8000, 16000]
CURVE = [-10.0, -4.5, -7.0, -10.0, -11.5, -13.5, -16.0, -19.5, -23.0]


def spread(x):
    m = x.mean(0)
    F = np.abs(np.fft.rfft(m * np.hanning(len(m)))) ** 2
    f = np.fft.rfftfreq(len(m), 1 / SR)
    e = [F[(f >= a) & (f < b)].sum() for a, b in zip(BANDS, BANDS[1:])]
    return 10 * np.log10(np.asarray(e) / sum(e) + 1e-9)


def balance(x, most=5.0, how=0.75):
    """nudge a mix towards that spread: no more than `most` dB anywhere, and not all the way"""
    for _ in range(2):
        off = np.clip((np.asarray(CURVE) - spread(x)) * how, -most, most)
        mid = [np.sqrt(a * b) for a, b in zip(BANDS, BANDS[1:])]
        f = np.linspace(0, SR / 2, 2049)
        g = np.interp(np.log2(np.maximum(f, 20)), np.log2([20, *mid, 20000]), [off[0], *off, off[-1]])
        h = np.fft.irfft(db(g))
        h = np.roll(h, 2048) * np.hanning(4096)
        x = np.stack([fftconvolve(c, h)[2048 : 2048 + x.shape[1]] for c in x]).astype(np.float32)
        most /= 2
    return x


def master(x, target=-13.0, ceiling=-1.2):
    """glue and a little warmth. (Not as loud as it could be: the page has a compressor and a limiter of its own.)"""
    x = balance(mono_below(hp(x, 30), 130))
    x = level(x, -16)
    chain = pb.Pedalboard([
        pb.Compressor(threshold_db=-17, ratio=1.9, attack_ms=22, release_ms=140),
    ])
    x = chain(x.astype(np.float32), SR)
    g = db(target - loud(x))
    lim = pb.Pedalboard([pb.Limiter(threshold_db=ceiling - 0.4, release_ms=70)])
    for _ in range(4):
        y = np.tanh(x * g * 0.92) / 0.92  # (the tallest peaks bent over, before the limiter sees them)
        y = lim(y.astype(np.float32), SR)
        off = target - loud(y)
        if abs(off) < 0.15:
            break
        g *= db(off * 0.9)
    p = peak_true(y)
    return y * min(1, db(ceiling) / p)
