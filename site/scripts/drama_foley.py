"""戏精大赏 · 现场声: makes the sounds of every story (Dec 23) from their originals.

    python scripts/drama_foley.py <folder of originals> [place] [fx] [tune] [--only name,name]

* the places' loops (`public/sounds/drama/place/*.mp3`), the effects (`…/fx/*.mp3`) and the music (`…/tune/*.mp3`)
* `src/data/dramaFoley.ts`: where each loop goes round, how long each effect is, which pieces a mood has

data/dramaStaging.ts says which story uses which. A new sound: put its original in the folder, a line here, and its name
in a story's line; tests/drama-stage.test.ts finds what's missing.

The originals aren't kept in the repository. They are:
* `cc0/<number>.ogg`: Freesound's clip of that number, every one CC0 (from the FSD50K set, which keeps each one's
  licence; LICENSES.md has who recorded them). What has no number here is made below, by adding waves up.
* `km/<file>.mp3`: Kevin MacLeod's music, incompetech.com/music/royalty-free/mp3-royaltyfree/<file>.mp3 (CC BY 4.0: his
  name is in the game's rules and in LICENSES.md).

Needs numpy, scipy, soundfile and ffmpeg.
"""
import hashlib
import os
import re
import subprocess
import sys

import numpy as np
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, fftconvolve, lfilter, sosfilt, sosfiltfilt

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
OUT = os.path.join(SITE, "public", "sounds", "drama")
TABLE = os.path.join(SITE, "src", "data", "dramaFoley.ts")
SR = 44100
RNG = np.random.default_rng(20261223)

# ------------------------------------------------------------------ hearing and cutting


def load(path, sr=SR, ch=1):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", str(ch), "-ar", str(sr), "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64)
    return x if ch == 1 else x.reshape(-1, ch)


def weighted(x, sr):
    """BS.1770's ear: a shelf and a high pass, worked out for this rate."""
    vh = 10 ** (3.999843853973347 / 20)
    vb = vh**0.4996667741545416
    k, q = np.tan(np.pi * 1681.974450955533 / sr), 0.7071752369554196
    a0 = 1 + k / q + k * k
    y = lfilter([(vh + vb * k / q + k * k) / a0, 2 * (k * k - vh) / a0, (vh - vb * k / q + k * k) / a0], [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0], x, axis=0)
    k, q = np.tan(np.pi * 38.13547087602444 / sr), 0.5003270373238773
    a0 = 1 + k / q + k * k
    return lfilter([1, -2, 1], [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0], y, axis=0)


def moments(x, sr, win=0.4, hop=0.1):
    """How loud each moment is, LUFS (one channel counts as two: it comes out of both sides)."""
    y = weighted(x if x.ndim > 1 else np.stack([x, x], 1), sr)
    w, h = int(win * sr), int(hop * sr)
    if len(y) < w:
        y = np.vstack([y, np.zeros((w - len(y), 2))])
    p = np.cumsum(np.vstack([np.zeros((1, 2)), y**2]), 0)
    i = np.arange(0, len(y) - w + 1, h)
    return -0.691 + 10 * np.log10(((p[i + w] - p[i]) / w).sum(1) + 1e-12)


def loudness(x, sr):
    m = moments(x, sr)
    mean = lambda z: -0.691 + 10 * np.log10(np.mean(10 ** ((z + 0.691) / 10)))  # noqa: E731
    m = m[m > -70]
    m = m[m > mean(m) - 10]
    return float(mean(m))


def limit(x, top=0.84, sr=SR):
    e = np.abs(x) if x.ndim == 1 else np.abs(x).max(1)
    w = int(0.005 * sr)
    g = uniform_filter1d(np.minimum(1, top / np.maximum(maximum_filter1d(e, 2 * w + 1), 1e-6)), 2 * w + 1)
    return np.clip(x * (g if x.ndim == 1 else g[:, None]), -0.98, 0.98)


def high(x, f, sr=SR):
    return sosfilt(butter(2, f, "highpass", fs=sr, output="sos"), x)


def low(x, f, sr=SR, order=2):
    return sosfilt(butter(order, f, "lowpass", fs=sr, output="sos"), x)


def edges(x, a=0.004, z=0.12, sr=SR):
    x = x.copy()
    n, m = min(len(x) // 3, int(a * sr)), min(len(x) // 2, int(z * sr))
    x[:n] *= np.linspace(0, 1, n)
    x[len(x) - m :] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 1.5
    return x


def hall(x, secs=1.1, wet=0.3, sr=SR, dark=3200):
    """A room round it."""
    n = int(secs * sr)
    ir = low(RNG.standard_normal(n) * np.exp(-np.linspace(0, 7, n)), dark, sr)
    ir /= np.sqrt((ir**2).sum())
    y = np.concatenate([x, np.zeros(n - 1)])
    return y + wet * fftconvolve(x, ir)


def layer(*parts, sr=SR):
    """(seconds in, a sound, how loud): all of them on top of each other."""
    n = max(int(at * sr) + len(x) for at, x, _ in parts)
    y = np.zeros(n)
    for at, x, g in parts:
        i = int(at * sr)
        y[i : i + len(x)] += x * g
    return y


def even(x):
    """At the same height as every other."""
    return x / (np.abs(x).max() + 1e-9) * 0.7


# ------------------------------------------------------------------ what's made here

T = lambda secs: np.arange(int(secs * SR)) / SR  # noqa: E731


def ring(f, secs, parts=((1, 1, 1), (2.76, 0.35, 0.5), (5.4, 0.14, 0.28)), a=0.002):
    """Something struck: each part (how high, how loud, how long it lasts)."""
    t = T(secs)
    y = sum(g * np.sin(2 * np.pi * f * r * t) * np.exp(-t * 5.2 / (secs * d)) for r, g, d in parts)
    return y * np.minimum(1, t / a)


def click(f=2600, ms=9):
    n = int(0.03 * SR)
    return sosfilt(butter(2, [f * 0.6, f * 1.7], "bandpass", fs=SR, output="sos"), RNG.standard_normal(n) * np.exp(-np.arange(n) / (ms / 1000 * SR / 3)))


def ding():
    return hall(layer((0, ring(1318.5, 0.7), 0.8), (0.11, ring(1760, 0.95), 0.9)), 0.6, 0.14)


def dings():
    a = layer((0, ring(1318.5, 0.6), 0.8), (0.1, ring(1760, 0.8), 0.9))
    b = layer((0, ring(1568, 0.5), 0.8), (0.09, ring(2093, 0.7), 0.8))
    return hall(layer((0, a, 1), (0.34, b, 0.8), (0.62, a, 0.9), (0.78, b, 0.7), (1.16, a, 1), (1.34, a, 0.75), (1.62, b, 0.9)), 0.6, 0.12)


def buzz_once(secs=0.42):
    t = T(secs)
    y = np.sign(np.sin(2 * np.pi * 172 * t)) * 0.5 + np.sin(2 * np.pi * 172 * t) + 0.25 * RNG.standard_normal(len(t)) * (np.sin(2 * np.pi * 172 * t) > 0.4)
    return edges(low(high(y, 110), 1900), 0.02, 0.05)


def buzz():
    return layer((0, buzz_once(), 1), (0.72, buzz_once(), 1))


def ringtone():
    m = lambda n: ring(440 * 2 ** ((n - 69) / 12), 0.34, ((1, 1, 1), (3.93, 0.3, 0.32), (9.2, 0.08, 0.16)))  # noqa: E731
    tune = [76, 83, 80, 83, 88, 83, 80, 76]
    once = layer(*[(i * 0.13, m(n), 0.9) for i, n in enumerate(tune)], (0, buzz_once(0.95), 0.1))
    return hall(layer((0, once, 1), (1.3, once, 1)), 0.4, 0.1)


def callin():
    m = lambda n, s=0.7: ring(440 * 2 ** ((n - 69) / 12), s, ((1, 1, 1), (2, 0.4, 0.8), (3, 0.12, 0.5)), 0.02)  # noqa: E731
    return hall(layer((0, m(67), 0.7), (0.15, m(72), 0.8), (0.3, m(76, 1.1), 0.9)), 0.8, 0.22)


def unlock():
    return layer((0, click(3200, 7), 1), (0.075, click(4300, 5), 0.8), (0.08, ring(2637, 0.16), 0.22))


KEYS = {"1": (697, 1209), "2": (697, 1336), "3": (697, 1477), "4": (770, 1209), "5": (770, 1336), "6": (770, 1477), "7": (852, 1209), "8": (852, 1336), "9": (852, 1477), "0": (941, 1336)}


def key(k, secs=0.1):
    t = T(secs)
    return edges(sum(np.sin(2 * np.pi * f * t) for f in KEYS[k]) * 0.5, 0.004, 0.02)


def beeps():
    return layer(*[(i * 0.19, key(k), 1) for i, k in enumerate("2580")])


def dial():
    t = T(1.0)
    tone = edges((np.sin(2 * np.pi * 440 * t) + np.sin(2 * np.pi * 480 * t)) * 0.4, 0.02, 0.06)
    return low(high(layer(*[(i * 0.15, key(k, 0.085), 1) for i, k in enumerate("6045551")], (1.5, tone, 0.8)), 280), 3400)


def hangup():
    t = T(0.34)
    b = edges(np.sin(2 * np.pi * 450 * t), 0.008, 0.02)
    return low(high(layer((0, click(1200, 14), 1.4), (0.22, b, 0.6), (0.9, b, 0.6), (1.58, b, 0.6)), 280), 3400)


def error():
    t = T(0.15)
    b = lambda f: edges(low(np.sign(np.sin(2 * np.pi * f * t)), 1500), 0.004, 0.03)  # noqa: E731
    return layer((0, b(220), 0.7), (0.19, b(165), 0.9))


def buzzer():
    t = T(0.95)
    y = sum(np.sign(np.sin(2 * np.pi * f * t)) for f in (110, 113.4, 164))
    return edges(low(y / 3, 2100), 0.006, 0.06)


def heartbeat():
    def thump(f, secs, g):
        t = T(secs)
        return g * np.sin(2 * np.pi * (f * t + 9 * (1 - np.exp(-t * 26)) / 26)) * np.exp(-t * 17) * np.minimum(1, t / 0.006)

    one = layer((0, thump(54, 0.34, 1), 1), (0.27, thump(66, 0.28, 0.72), 1))
    # (a phone's speaker has no 50 Hz: a little of the knock an octave or two up)
    y = layer(*[(i * 0.86, one, 1) for i in range(4)])
    return y + 0.5 * low(np.tanh(y * 5), 260)


def feedback():
    t = T(1.35)
    f = 2350 + 18 * np.sin(2 * np.pi * 5 * t)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.2 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    up = np.clip(t / 0.85, 0, 1) ** 2.4
    return hall(edges(y * up, 0.01, 0.07), 0.5, 0.18)


def boing():
    t = T(0.95)
    wob = 1 + 0.42 * np.exp(-t * 3.2) * np.sin(2 * np.pi * (13 * t + 7 * t * t))
    ph = 2 * np.pi * np.cumsum(118 * wob) / SR
    y = sum(np.sin(n * ph) / n**0.8 for n in range(1, 13))
    sweep = 500 + 1900 * (0.5 + 0.5 * np.sin(2 * np.pi * (13 * t + 7 * t * t) + 1))
    # a formant that goes with it: what makes a spring say "boing"
    out, z1, z2 = np.zeros_like(y), 0.0, 0.0
    for i in range(len(y)):
        g = 2 * np.sin(np.pi * sweep[i] / SR)
        z1 += g * z2
        z2 += g * (y[i] - z1 - 0.22 * z2)
        out[i] = z2
    return edges(out * np.exp(-t * 3.4), 0.003, 0.2)


def powerdown():
    t = T(1.5)
    f = 46 + 330 * np.exp(-t * 2.9)
    y = low(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.exp(-t * 1.5), 900)
    return hall(layer((0, click(700, 30), 2.6), (0.03, y, 0.8)), 0.8, 0.2)


def powerup():
    t = T(1.05)
    f = 60 + 260 * (1 - np.exp(-t * 4.5))
    y = low(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.sin(np.pi * np.clip(t / 1.05, 0, 1)) ** 0.7, 1100)
    return hall(layer((0, click(1500, 16), 2), (0.05, y, 0.55), (0.13, click(2200, 12), 1.4)), 0.6, 0.16)


def switch():
    return layer((0, click(1900, 8), 1), (0.045, click(3100, 5), 0.7))


SCALE = [0, 2, 4, 7, 9]


def magic():
    parts = [(i * 0.045 + RNG.uniform(0, 0.02), ring(1046.5 * 2 ** ((SCALE[i % 5] + 12 * (i // 5)) / 12), 0.8, ((1, 1, 1), (2.7, 0.2, 0.4))), 0.4 + 0.02 * i) for i in range(17)]
    return hall(layer(*parts), 1.4, 0.45, dark=9000)


def shimmer():
    n = 40
    parts = [(1.5 * (i / n) ** 0.8 + RNG.uniform(0, 0.06), ring(1318.5 * 2 ** ((SCALE[int(RNG.integers(5))] + 12 * int(RNG.integers(0, 2))) / 12), 0.9, ((1, 1, 1), (3.01, 0.14, 0.4)), 0.02), RNG.uniform(0.1, 0.4)) for i in range(n)]
    return hall(layer(*parts), 1.8, 0.6, dark=9000)


def rewind():
    t = T(1.15)
    f = 700 + 2300 * t / 1.15
    chirp = sum(np.sin(2 * np.pi * np.cumsum(f * r) / SR) for r in (1, 1.51, 2.02)) * (0.6 + 0.4 * np.sin(2 * np.pi * 31 * t))
    hiss = sosfilt(butter(2, [900, 5200], "bandpass", fs=SR, output="sos"), RNG.standard_normal(len(t)))
    return layer((0, click(1100, 22), 2), (0.07, edges(chirp * 0.12 + hiss * 0.5, 0.05, 0.03), 1), (1.23, click(900, 28), 2.4))


MADE = {f.__name__: f for f in (ding, dings, buzz, ringtone, callin, unlock, beeps, dial, hangup, error, buzzer, heartbeat, feedback, boing, powerdown, powerup, switch, magic, shimmer, rewind)}


def squeak_horn():
    """A party blower: a thin reed, and the paper unrolling."""
    t = T(0.85)
    f = 392 * (1 + 0.05 * np.minimum(1, t / 0.12) + 0.012 * np.sin(2 * np.pi * 27 * t))
    y = np.tanh(3 * np.sin(2 * np.pi * np.cumsum(f) / SR)) + 0.35 * np.sin(2 * np.pi * np.cumsum(f * 3.01) / SR)
    y = high(low(y, 4200), 320) * np.minimum(1, t / 0.03) * np.where(t > 0.66, np.exp(-(t - 0.66) * 22), 1)
    return edges(y * (1 + 0.25 * RNG.standard_normal(len(t))), 0.004, 0.05)


def pea_whistle():
    t = T(0.8)
    trill = 0.6 + 0.4 * np.sin(2 * np.pi * 43 * t + 2 * np.sin(2 * np.pi * 6 * t))
    y = np.sin(2 * np.pi * np.cumsum(2960 + 90 * np.sin(2 * np.pi * 43 * t)) / SR) + 0.5 * np.sin(2 * np.pi * np.cumsum(3390 + 80 * np.sin(2 * np.pi * 43 * t)) / SR)
    y = y * trill + 0.14 * high(RNG.standard_normal(len(t)), 2400)
    return hall(edges(y * np.minimum(1, t / 0.02), 0.01, 0.05), 0.7, 0.2)


def radio():
    n = lambda secs: high(low(RNG.standard_normal(int(secs * SR)), 3000), 500)  # noqa: E731
    t = T(0.12)
    beep = edges(np.sin(2 * np.pi * 1180 * t), 0.004, 0.02)
    words = n(0.95) * (0.35 + 0.65 * low(np.abs(RNG.standard_normal(int(0.95 * SR))), 9) * 1.6)
    return layer((0, click(1500, 10), 3), (0.02, edges(n(0.16), 0.002, 0.03), 1), (0.2, edges(words, 0.02, 0.04), 0.5), (1.18, edges(n(0.22), 0.002, 0.05), 1), (1.3, beep, 0.5))


def string(f, secs, bright=0.5):
    """A plucked string (Karplus and Strong's)."""
    n = int(secs * SR)
    p = SR / f
    k = int(p)
    buf = RNG.standard_normal(k)
    buf = bright * buf + (1 - bright) * uniform_filter1d(buf, 5)
    y = np.zeros(n)
    y[:k] = buf
    keep = 0.4985 if f < 400 else 0.4965
    frac = p - k
    a, b, c = keep * (1 - frac), keep, keep * frac
    # (a turn of the string at a time: what comes back is the turn before, a little duller)
    for i in range(k, n, k - 2):
        j = min(n, i + k - 2)
        m = np.arange(i, j)
        y[i:j] = a * y[m - k] + b * y[np.maximum(m - k - 1, 0)] + c * y[np.maximum(m - k - 2, 0)]
    return y * np.minimum(1, np.arange(n) / (0.002 * SR))


def guzheng():
    """Down all the strings, and one plucked twice."""
    notes = [146.83 * 2 ** ((SCALE[i % 5] + 12 * (i // 5)) / 12) for i in range(16)]
    parts = [(0.052 * i + 0.0012 * i * i, string(f, 1.6, 0.7), 0.5) for i, f in enumerate(reversed(notes))]
    end = 0.052 * 16 + 0.36
    parts += [(end, string(notes[10], 1.9, 0.6), 0.9), (end + 0.02, string(notes[5], 1.9, 0.5), 0.6)]
    return hall(high(layer(*parts), 110), 1.3, 0.24, dark=5200)


def tile_once(f=2900):
    n = int(0.05 * SR)
    t = np.arange(n) / SR
    y = np.sin(2 * np.pi * f * t) * np.exp(-t * 340) + 0.6 * np.sin(2 * np.pi * f * 1.83 * t) * np.exp(-t * 480) + 0.5 * RNG.standard_normal(n) * np.exp(-t * 900)
    return y + 0.35 * np.sin(2 * np.pi * 240 * t) * np.exp(-t * 120)


def tile():
    return hall(layer((0, tile_once(2700), 1), (0.052, tile_once(3100), 0.3)), 0.25, 0.1)


def tiles():
    parts, at = [], 0.0
    while at < 2.9:
        parts.append((at, tile_once(RNG.uniform(2100, 4200)), RNG.uniform(0.2, 1) * (0.5 + 0.5 * np.sin(2 * np.pi * 1.5 * at) ** 2)))
        at += RNG.exponential(0.021)
    return hall(layer(*parts), 0.4, 0.12)


def loon():
    """A loon's wail: up, held, and down again, over the water."""

    def call(a, b, c, secs, g):
        t = T(secs)
        f = np.interp(t, [0, 0.22 * secs, 0.4 * secs, 0.78 * secs, secs], [a, a * 1.02, b, b, c])
        ph = 2 * np.pi * np.cumsum(f * (1 + 0.004 * np.sin(2 * np.pi * 6 * t))) / SR
        return g * (np.sin(ph) + 0.16 * np.sin(2 * ph) + 0.05 * np.sin(3 * ph)) * np.sin(np.pi * np.clip(t / secs, 0, 1)) ** 0.5

    return hall(layer((0, call(640, 1010, 880, 1.5, 0.9), 1), (1.75, call(650, 1040, 760, 1.7, 0.8), 1)), 2.6, 0.75, dark=2600)


def la(f, secs, wob=0.012, glide=0.0):
    """Somebody sings la."""
    t = T(secs)
    pitch = f * (1 + wob * np.sin(2 * np.pi * 5.4 * t) * np.minimum(1, t / 0.25)) * 2 ** (glide * np.clip(t / secs, 0, 1) / 12)
    ph = np.cumsum(pitch) / SR
    src = 2 * (ph % 1) - 1
    src = low(src, 5200) + 0.02 * RNG.standard_normal(len(t))
    y = np.zeros(len(t))
    for fr, bw, g in ((760, 90, 1), (1180, 110, 0.55), (2650, 170, 0.22), (3400, 240, 0.1)):
        r = np.exp(-np.pi * bw / SR)
        y += g * lfilter([1 - r], [1, -2 * r * np.cos(2 * np.pi * fr / SR), r * r], src)
    # (the l: closed for a moment)
    gate = np.clip((t - 0.02) / 0.07, 0.12, 1) * np.clip((secs - t) / 0.08, 0, 1)
    return y * gate


def offkey():
    """La la la, a little flat, then a lot, and the top note cracks."""
    m = lambda n: 440 * 2 ** ((n - 69) / 12)  # noqa: E731
    return hall(layer((0, la(m(57), 0.42), 1), (0.44, la(m(60.6), 0.4), 1), (0.86, la(m(64.55), 0.5, 0.02, -0.7), 1), (1.38, la(m(68.3), 1.15, 0.03, 1.5), 1.1)), 0.9, 0.26)


def awkward():
    """One cricket, in a very quiet room."""
    t = T(0.42)
    chirp = np.sin(2 * np.pi * 4350 * t) * np.clip(np.sin(2 * np.pi * 22 * t), 0, 1) * np.sin(np.pi * np.clip(t / 0.42, 0, 1)) ** 0.6
    return hall(layer((0.15, chirp, 1), (0.95, chirp, 0.9), (1.75, chirp, 0.95)), 0.8, 0.2)


MADE |= {"partyhorn": squeak_horn, "whistle": pea_whistle, **{f.__name__: f for f in (radio, guzheng, tile, tiles, loon, offkey, awkward)}}


def shovel():
    """A shovel into packed snow, and the snow thrown off it."""
    t = T(0.5)
    scrape = high(low(RNG.standard_normal(len(t)), 5200), 700) * np.sin(np.pi * np.clip(t / 0.5, 0, 1)) ** 0.7 * (0.7 + 0.3 * np.sign(np.sin(2 * np.pi * 61 * t)))
    t2 = T(0.55)
    toss = low(RNG.standard_normal(len(t2)), 1500) * np.exp(-t2 * 8) * np.minimum(1, t2 / 0.03)
    return layer((0, scrape, 0.8), (0.95, toss, 1), (1.7, scrape, 0.75), (2.6, toss, 0.9))


def kiss():
    t = T(0.13)
    air = high(low(RNG.standard_normal(len(t)), 5200), 1600) * (t / 0.13) ** 2.2
    t2 = T(0.07)
    pop = np.sin(2 * np.pi * np.cumsum(520 + 900 * np.exp(-t2 * 60)) / SR) * np.exp(-t2 * 70)
    return hall(layer((0, air, 0.55), (0.125, pop, 1), (0.128, click(2600, 9), 1.4)), 0.3, 0.1)


def guncock():
    clack = lambda f, g: layer((0, click(f, 12), 2.2 * g), (0.002, ring(f * 0.9, 0.13, ((1, 0.5, 1), (1.7, 0.4, 0.8), (2.9, 0.3, 0.5))), 0.35 * g))  # noqa: E731
    t = T(0.12)
    slide = high(RNG.standard_normal(len(t)), 2400) * np.sin(np.pi * t / 0.12) * 0.3
    return hall(layer((0, clack(1700, 0.8), 1), (0.03, slide, 0.6), (0.24, clack(1250, 1), 1), (0.262, clack(2300, 0.7), 1)), 0.4, 0.12)


def electric():
    t = T(1.9)
    arc = high(RNG.standard_normal(len(t)), 900) * np.abs(np.sin(2 * np.pi * 60 * t)) ** 7
    on = uniform_filter1d((np.repeat(RNG.random(38), int(len(t) / 38) + 1)[: len(t)] > 0.42).astype(float), int(0.004 * SR))
    hum = np.tanh(3 * np.sin(2 * np.pi * 120 * t)) * 0.12
    cracks = layer(*[(float(at), click(float(RNG.uniform(1500, 4200)), 6), 2.4) for at in np.sort(RNG.uniform(0, 1.8, 26))])[: len(t)]
    y = arc * on + hum * on
    y[: len(cracks)] += cracks
    return hall(edges(y, 0.004, 0.08), 0.5, 0.15)


def chips():
    parts = [(0.028 * i + float(RNG.uniform(0, 0.01)), tile_once(float(RNG.uniform(2300, 3300))), 0.5 + 0.05 * i) for i in range(11)]
    return hall(layer(*parts, (0.52, tile_once(2100), 1.1), (0.575, tile_once(2500), 0.6)), 0.25, 0.1)


def stomach():
    t = T(1.7)
    f = 92 + 46 * np.sin(2 * np.pi * 1.7 * t) + 34 * np.sin(2 * np.pi * 4.3 * t + 1) + 16 * np.sin(2 * np.pi * 9.1 * t)
    y = np.tanh(2.2 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * (0.5 + 0.5 * np.sin(2 * np.pi * (7 + 5 * t) * t))
    bubbles = layer(*[(float(at), np.sin(2 * np.pi * np.cumsum(180 + 260 * T(0.06) / 0.06) / SR) * np.exp(-T(0.06) * 40), 0.6) for at in RNG.uniform(0.1, 1.5, 13)])
    return edges(layer((0, low(y, 700), 1), (0, bubbles, 1)), 0.05, 0.3)


def stamp():
    t = T(0.12)
    knock = np.sin(2 * np.pi * np.cumsum(90 + 130 * np.exp(-t * 60)) / SR) * np.exp(-t * 32)
    return layer((0, click(900, 14), 1.8), (0.012, knock, 1.3), (0.17, click(2400, 7), 0.6))


def air():
    """An empty room: what's heard when nothing is."""
    n = int(24 * SR)
    y = low(RNG.standard_normal(n), 240) + 0.12 * high(low(RNG.standard_normal(n), 2200), 400)
    slow = low(RNG.standard_normal(n), 0.25, order=1)
    return y * (1 + 0.35 * slow / (np.abs(slow).max() + 1e-9))


def mahjong_table():
    """Four people washing the tiles, then building their walls."""
    parts, at = [], 0.0
    while at < 21:
        wash = 0.5 + 0.5 * np.sin(2 * np.pi * at / 10.5 - 0.6)
        parts.append((at, tile_once(float(RNG.uniform(1900, 4300))), float(RNG.uniform(0.15, 0.9))))
        at += float(RNG.exponential(0.024 + 0.3 * (1 - wash) ** 2.2))
    return hall(layer(*parts), 0.5, 0.16)


MADE |= {f.__name__: f for f in (shovel, kiss, guncock, electric, chips, stomach, stamp, air, mahjong_table)}


def beep():
    """The till, as something goes over it."""
    t = T(0.13)
    return edges(np.sin(2 * np.pi * 1960 * t) + 0.18 * np.sin(2 * np.pi * 3920 * t), 0.004, 0.012)


def monitor():
    """A heart, on the hospital's screen."""
    t = T(0.12)
    one = edges(np.sin(2 * np.pi * 988 * t) + 0.12 * np.sin(2 * np.pi * 2964 * t), 0.008, 0.03)
    return hall(layer(*[(i * 0.86, one, 1) for i in range(4)]), 0.7, 0.14)


def bingbong():
    """An airport, about to say something."""
    m = lambda f: ring(f, 1.7, ((1, 1, 1), (2, 0.22, 0.7), (3, 0.1, 0.45)), 0.012)  # noqa: E731
    return hall(layer((0, m(783.99), 0.8), (0.52, m(659.26), 0.8), (1.04, m(523.25), 0.95)), 2.2, 0.55, dark=5200)


def arcade():
    """A game on somebody's phone: two shots, what they hit, and three notes for it."""
    sq = lambda f, secs, duty=0.5: np.where((np.cumsum(np.broadcast_to(f, T(secs).shape)) / SR) % 1 < duty, 1.0, -1.0)  # noqa: E731
    shot = lambda: edges(sq(240 + 1500 * np.exp(-T(0.17) * 17), 0.17, 0.25), 0.002, 0.04)  # noqa: E731
    bang = np.repeat(RNG.uniform(-1, 1, 420), 34)[: int(0.3 * SR)] * np.exp(-T(0.3) * 11)[: min(420 * 34, int(0.3 * SR))]
    notes = [(0.78 + 0.1 * i, edges(sq(f, 0.09 if i < 2 else 0.24, 0.25), 0.002, 0.03 if i < 2 else 0.14), 0.7) for i, f in enumerate((440, 554.4, 740))]
    return low(layer((0, shot(), 0.8), (0.21, shot(), 0.8), (0.44, bang, 1), *notes), 7000)


def ward():
    """A bed in a hospital at night: its machine, and the one behind the curtain."""
    t = T(0.12)
    one, two = (edges(np.sin(2 * np.pi * f * t), 0.01, 0.04) for f in (988, 740))
    return hall(layer(*[(i * 0.95, one, 1) for i in range(24)], *[(0.31 + i * 1.2, two, 0.3) for i in range(19)]), 0.9, 0.2)[: int(22.8 * SR)]


MADE |= {f.__name__: f for f in (beep, monitor, bingbong, arcade, ward)}


# ------------------------------------------------------------------ every sound


class C:
    """A clip: which, from where, how long; its own height (dB), its speed, what's cut off above and below, a room."""

    def __init__(self, src, at=None, secs=None, db=0.0, rate=1.0, lp=None, hp=None, room=None, tail=0.12):
        self.src, self.at, self.secs, self.db, self.rate, self.lp, self.hp, self.room, self.tail = src, at, secs, db, rate, lp, hp, room, tail


def made(name, db=0.0, **k):
    return C(f"made:{name}", db=db, **k)


def chord(at, secs, tail, *notes):
    """An orchestra's chord: each of its notes (a clip, how many semitones from it, how loud)."""
    return [(at, C(src, on, secs, rate=2 ** (up / 12), room=(1.3, 0.3), tail=tail), g) for src, on, up, g in notes]


# (D minor, short; and again; and B diminished, held)
DUN = (("373916", 0, 1, 1), ("374212", 0.014, -1, 0.9), ("373955", 0.007, -1, 0.8), ("373972", 0.005, 0, 0.7), ("374088", 0.002, -1, 0.75), ("374069", 0.001, 0, 0.55), ("374073", 0.005, 0, 0.45), ("372793", 0.014, 0, 0.7))
DUNN = (("373915", 0, 0, 1), ("374266", 0.033, 1, 0.8), ("374003", 0.006, 1, 0.7), ("374002", 0.005, 0, 0.7), ("374179", 0.007, -1, 0.7), ("374182", 0.009, 0, 0.6), ("374171", 0.009, 3, 0.4), ("372842", 0.034, 0, 0.7), ("374606", 0.063, 1, 0.5), ("374600", 0.104, -1, 0.5))

FX = {
    # ---- what the readings needed (Dec 24)
    "dundun": chord(0, 0.42, 0.2, *DUN) + chord(0.44, 0.42, 0.2, *DUN) + chord(0.88, 2.6, 1.7, *DUNN),
    "badum": C("431813", 0, 3.3, db=-1, tail=0.4),
    "sadtrombone": C("175409", 0.05, 5.1, db=-1, rate=1.12, tail=0.5),
    "choir": C("394226", 0.42, 3.5, db=-1, tail=1.2),
    "boom": C("430977", 0, 4.0, db=3, tail=1.8),
    "sneeze": C("185619", 0.55, 1.6, db=1),
    "fly": C("321868", 4.45, 3.6, db=-3, tail=0.5),
    "goose": C("259190", 0.62, 1.5, tail=0.1),
    "puppy": C("396307", 0.5, 1.9),
    "gallop": C("175356", 1.0, 2.8, db=1, tail=0.7),
    "alarmclock": C("418898", 0, 2.24, db=-2, tail=0.05),
    "toothbrush": C("154405", 1.6, 2.6, db=-2, tail=0.4),
    "flush": C("331897", 0.1, 4.2, db=-2, tail=1.4),
    "kettle": C("218843", 4.4, 3.3, db=-4, lp=9000, tail=0.5),
    "microwave": C("171252", 5.4, 3.0, db=-1, tail=0.4),
    "steam": C("153290", 0.1, 2.6, db=-3, tail=0.7),
    "crisps": C("391128", 0.4, 2.2, db=-1, tail=0.3),
    "bubble": C("113218", 0.14, 0.4, db=1),
    "pop": C("82109", 0, 0.5, db=2),
    "deflate": C("406089", 0.42, 3.2, db=-3, tail=1.2),
    "snap": C("109400", 0, 0.45, db=1),
    "snaps": [(0.46 * i, C("109400", 0, 0.45), g) for i, g in enumerate((1, 0.85, 1))],
    "coin": C("17502", 0.2, 1.9, tail=0.4),
    "drill": C("26344", 0, 1.75, db=-2, tail=0.2),
    "scooter": C("432804", 0, 4.4, db=-2, rate=1.1, tail=1.2),
    "tyres": C("104026", 0, 1.25, db=-2, tail=0.2),
    "airbrakes": C("393663", 0.95, 2.7, db=-3, tail=1.0),
    "siren": C("315758", 1.4, 4.2, db=-3, tail=1.6),
    "helicopter": C("187681", 0.05, 4.6, db=-1, tail=1.6),
    "jet": C("235957", 4.5, 6.4, db=-2, tail=2.2),
    "trainhorn": C("125841", 0.1, 3.5, db=-2, tail=0.8),
    "bingbong": made("bingbong", -2),
    "beep": made("beep", -5),
    "monitor": made("monitor", -5),
    "arcade": made("arcade", -4),
    # ---- people
    "gasp": C("180005", 0.28, 1.0),
    "gasps": [(0, C("333412", 0, 1.5), 1), (0.05, C("232263", 0.35, 0.9), 0.6), (0.1, C("401333", 0.24, 0.8), 0.45), (0.02, C("180005", 0.3, 0.9), 0.4)],
    "laughs": C("381375", 0, 3.3, tail=0.8),
    "laughter": C("138112", 0.2, 3.4, tail=0.6),
    "giggle": C("202340", 0.18, 0.95),
    "childlaugh": C("135387", 0, 2.9, tail=0.4),
    "babylaugh": C("260774", 0.8, 3.2, tail=0.4),
    "laughwoman": C("402395", 0.1, 2.5, tail=0.4),
    "cough": C("204604", 0.72, 1.3),
    "sigh": C("277043", 1.15, 1.4, db=-1),
    "sniff": C("346671", 0.1, 0.8, db=-3),
    "gulp": C("418853", 0.1, 1.9, db=-2),
    "sob": C("368388", 0.35, 3.4, db=-1, tail=0.5),
    "throat": C("343904", 0.08, 1.45),
    "yawn": C("371301", 0.75, 1.3),
    "snore": C("180148", 0.2, 4.2, db=-1, tail=0.5),
    "scream": C("219660", 0, 1.9, db=-1),
    "screamkid": C("382989", 0.15, 1.0),
    "screamfar": C("104033", 0.4, 3.0, db=-5, lp=1900, room=(2.2, 0.8), tail=0.5),
    "slurp": C("336541", 0, 1.7, db=-2),
    "burp": C("232456", 0.05, 0.7),
    "blow": C("273979", 1.6, 1.9, db=-3),
    "witch": C("315932", 0.15, 2.2, room=(1.4, 0.35)),
    "murmur": C("333395", 0.2, 5.0, db=-3, tail=1.4),
    "cheer": C("267249", 0.3, 3.0, tail=0.8),
    "crowdcheer": C("400587", 0, 4.8, tail=1.6),
    "applause": C("277021", 0, 5.6, tail=1.8),
    "boos": C("333391", 0.1, 3.8, db=-1, tail=1.0),
    "clap": C("123805", 0.42, 0.7),
    "slap": C("388274", 0.52, 0.45, db=1),
    "punch": C("210897", 0.28, 0.4, db=1),
    "baby": C("393769", 0.65, 3.4, db=-2, tail=0.6),
    "offkey": [(0, C("183565", 1.0, 0.75, rate=0.94), 1), (0.72, C("183565", 1.8, 0.7, rate=1.1), 1), (1.34, C("183565", 2.5, 0.9, rate=0.87), 1), (2.28, C("183565", 3.4, 1.2, rate=1.13), 1)],
    "kiss": made("kiss"),
    "crunch": C("316926", 0, 1.5),
    "crack": C("134842", 0.25, 1.3),
    "stomach": made("stomach", 1),
    "fart": C("324524", 0.25, 0.9),
    "heartbeat": made("heartbeat", 1),
    "mask": C("256519", 0.05, 4.6, rate=0.8, lp=2600, tail=0.7),
    # ---- feet
    "steps": C("119914", 0, 3.0, db=-2, tail=0.4),
    "heels": C("153282", 0, 3.0, db=-2, tail=0.4),
    "run": C("316922", 0.05, 2.0, tail=0.6),
    "snowsteps": C("379207", 0, 3.6, db=-2, tail=0.5),
    "wetsteps": C("249911", 0.9, 3.4, db=-2, tail=0.5),
    "armor": [(0, C("39473", 0.08, 2.6), 0.9), (0.05, C("390324", 0.15, 2.0), 0.3), (1.1, C("390324", 0.4, 1.7), 0.24)],
    "kneel": C("207824", 0.1, 0.7, db=0),
    "bodyfall": C("346694", 0.46, 0.8, db=1),
    "cane": [(0, C("386226", 0, 0.3, rate=0.78), 1), (0.72, C("386226", 0, 0.3, rate=0.78), 0.85), (1.44, C("386226", 0, 0.3, rate=0.78), 0.95)],
    # ---- doors, boxes, things
    "knock": C("151088", 0.15, 1.0),
    "pound": C("174640", 1.33, 2.4, db=2, tail=0.4),
    "dooropen": C("368094", 0, 2.3, tail=0.3),
    "doorslam": C("209480", 1.32, 1.4, db=3, tail=0.5),
    "slam": C("146977", 0.1, 0.5, db=2),
    "creak": C("214872", 0.15, 2.4, tail=0.3),
    "lock": C("119077", 0.1, 1.4, tail=0.2),
    "keys": C("390324", 0.15, 1.9, tail=0.4),
    "unlock": made("unlock", -5),
    "doorbell": C("182879", 1.3, 2.2, tail=0.6),
    "deskbell": C("96521", 0.1, 2.4, tail=0.8),
    "shopbell": [(0, C("125141", 0, 0.8), 1), (0.27, C("125141", 0, 0.8, rate=1.06), 0.6), (0.55, C("125141", 0, 0.8), 0.35)],
    "windowopen": C("154675", 1.85, 2.0, tail=0.3),
    "drawer": C("260217", 0.72, 1.5, tail=0.3),
    "fridge": C("212956", 1.15, 1.9, db=-1, tail=0.3),
    "chest": [(0, C("214872", 0.15, 2.0, rate=0.8), 0.8), (2.3, C("369988", 0.12, 1.0), 0.9)],
    "boxopen": C("371348", 0.22, 1.9, tail=0.3),
    "paper": C("418859", 0, 1.9, db=-2, tail=0.3),
    "page": C("211246", 0.2, 0.8, db=-3),
    "scroll": C("382654", 5.5, 2.0, db=-2, tail=0.4),
    "envelope": C("317396", 0.16, 1.6, db=-1, tail=0.3),
    "paperrip": C("272028", 0, 1.3),
    "pencil": C("270360", 0.08, 2.4, db=-4, tail=0.3),
    "brush": C("428338", 0.2, 1.6, db=-4, tail=0.3),
    "chalk": C("432642", 0.22, 2.8, db=-2, tail=0.3),
    "stamp": made("stamp", 0),
    "cloth": C("13849", 0.05, 1.6, db=-5, tail=0.4),
    "pocket": [(0, C("13849", 1.1, 1.5), 1), (0.35, C("390324", 0.3, 0.7), 0.16)],
    "zip": C("157289", 1.65, 0.85),
    "rummage": C("365619", 3.2, 2.7, db=-2, tail=0.4),
    "tape": C("332225", 0, 1.9, db=-1, tail=0.2),
    "scissors": C("390167", 0.1, 1.5, tail=0.2),
    "chair": C("188204", 14.7, 1.5, tail=0.3),
    "tap": [(0, C("217388", 0.04, 0.3), 1), (0.23, C("217388", 0.04, 0.3), 0.85)],
    "switch": C("242866", 0.08, 0.2, db=-4),
    "umbrella": C("164476", 0.76, 0.95),
    "spray": C("178751", 0.04, 1.2, db=-3, tail=0.2),
    "typing": C("411014", 0.33, 3.0, db=-3, tail=0.3),
    "mouse": [(0, C("348239", 0, 0.2), 1), (0.16, C("348239", 0, 0.2), 0.8)],
    "typewriter": C("204465", 0.45, 3.0, db=-2, tail=0.3),
    "printer": C("330312", 2.0, 4.2, db=-3, tail=0.8),
    "vacuum": C("50763", 1.0, 3.6, db=-6, tail=0.8),
    "hairdryer": C("31466", 0.66, 3.4, db=-5, tail=0.8),
    "cards": C("327515", 8.7, 1.7),
    "chips": made("chips"),
    "tile": made("tile", 0),
    "tiles": made("tiles", -1),
    "gavel": C("80447", 0.7, 1.5, db=2, tail=0.3),
    "hammer": C("262000", 0.3, 2.2, tail=0.3),
    "shovel": made("shovel", -1),
    "thud": C("345440", 0, 0.44, db=2, rate=0.8, room=(0.6, 0.25)),
    "metal": C("176226", 0, 1.6, tail=0.4),
    "jewel": C("431156", 0.08, 1.2, db=-2, tail=0.4),
    "whoosh": C("263595", 0.02, 1.0),
    "woodbreak": C("183450", 0.08, 1.5),
    "glassbreak": C("346173", 0.28, 1.4, db=1),
    # ---- money
    "coins": C("211447", 0, 2.4, tail=0.5),
    "coinspill": C("184372", 0.48, 3.2, tail=0.6),
    "register": C("351304", 0.05, 2.1, tail=0.5),
    # ---- eating and drinking
    "clink": C("269395", 0.28, 1.3, tail=0.5),
    "pour": C("108429", 0.34, 2.8, tail=0.4),
    "teapour": C("199649", 0, 3.0, db=-2, tail=0.5),
    "spoon": C("366205", 0.9, 2.6, db=-2, tail=0.4),
    "cup": C("272022", 0.05, 0.6),
    "plate": C("418523", 2.12, 0.48),
    "bowl": C("38542", 0.18, 0.7),
    "ceramic": C("214193", 0, 0.5, db=0),
    "dishes": C("322405", 0.62, 1.6, db=-1, tail=0.3),
    "cutlery": C("275585", 0.28, 0.6),
    "knife": C("197866", 0.28, 1.4),
    "chopsticks": [(0, C("368522", 0, 0.2, rate=1.5), 1), (0.13, C("368522", 0, 0.2, rate=1.62), 0.7)],
    "potlid": C("389685", 0.76, 0.9),
    "sizzle": C("239639", 0.5, 3.4, db=-3, tail=1.0),
    "wok": C("206151", 0.03, 2.8, tail=0.4),
    "boil": C("185711", 0.6, 3.2, db=-1, tail=0.8),
    "chop": C("87984", 0.3, 2.2, tail=0.2),
    "whisk": C("239006", 0.4, 2.8, db=-2, tail=0.4),
    "ice": C("119917", 1.35, 1.6, tail=0.3),
    "straw": C("167454", 3.6, 2.8, db=-1, tail=0.3),
    # ---- telephones and machines
    "ding": made("ding", -1),
    "dings": made("dings", -1),
    "phone": [(0, C("178377", 0.07, 1.3), 1), (1.55, C("178377", 0.07, 1.3), 1)],
    "phonefar": C("345805", 0.4, 3.1, db=-7, lp=2100, room=(0.9, 0.5), tail=0.4),
    "deskphone": C("345807", 0.16, 3.2, db=-2, tail=0.4),
    "callin": made("callin", -1),
    "dial": made("dial", -3),
    "hangup": made("hangup", -3),
    "buzz": C("349483", 0.06, 1.8, tail=0.1),
    "beeps": made("beeps", -3),
    "error": made("error", -1),
    "buzzer": made("buzzer", -1),
    "alarm": C("124734", 0, 2.6, db=-3, tail=0.3),
    "radio": made("radio", -2),
    "mictap": C("149034", 0, 1.6, db=1),
    "feedback": made("feedback", -6),
    "powerdown": made("powerdown", 1),
    "powerup": C("262510", 0.5, 2.8, tail=0.8),
    "electric": made("electric", -1),
    "rewind": made("rewind", -2),
    "elevator": C("371013", 0.18, 4.0, tail=0.6),
    "camera": C("406616", 0, 0.4),
    "cameras": [(0, C("406616", 0, 0.4), 1), (0.21, C("275307", 0.1, 0.3), 0.7), (0.37, C("272017", 0, 0.35), 0.8), (0.62, C("406616", 0, 0.4), 0.9), (0.71, C("337225", 0, 0.5), 0.7), (0.98, C("431588", 0.07, 0.4), 0.7), (1.16, C("272017", 0, 0.35), 0.9), (1.34, C("275307", 0.1, 0.3), 0.8), (1.49, C("406616", 0, 0.4), 0.7), (1.86, C("337225", 0, 0.5), 0.6)],
    "tick": C("412751", 0, 4.0, db=-3, tail=0.4),
    "clockchime": C("234268", 4.62, 5.6, db=-1, tail=1.6),
    "schoolbell": C("323238", 0.08, 2.6, db=-2, tail=0.4),
    # ---- on the road, on the water
    "carpass": C("19982", 0, 5.4, db=-3, tail=1.4),
    "carhorn": C("433578", 0, 0.95, db=-1),
    "cardoor": C("32415", 0, 1.2, db=1),
    "carstart": C("257931", 0, 3.4, tail=0.8),
    "engine": C("119774", 0.06, 3.8, db=-1, tail=1.0),
    "cart": C("406883", 3.0, 3.6, db=-2, tail=0.8),
    "bikebell": C("323129", 0, 1.5, tail=0.5),
    "trainchime": C("434085", 0, 2.4, db=-1, tail=0.4),
    "shiphorn": C("346108", 0.42, 3.6, tail=0.6),
    "wave": C("123816", 0.35, 6.0, db=-1, tail=2.0),
    "splash": C("166969", 0, 1.3, tail=0.5),
    "paddle": [(0, C("166960", 0, 1.0, rate=0.8), 1), (1.5, C("166969", 0, 1.0, rate=0.74), 0.8)],
    "drip": C("273331", 0.3, 3.6, db=-1, tail=0.3),
    "waterdrop": C("166318", 0.2, 0.4, db=1, room=(1.6, 0.5)),
    # ---- the weather, and a fire
    "thunder": C("348076", 0.08, 7.0, db=4, tail=2.6),
    "thunderfar": C("341945", 0.1, 7.5, db=-1, lp=900, tail=2.6),
    "gust": C("182907", 0, 4.7, db=-2, tail=1.6),
    "rustle": C("422963", 0.12, 2.8, db=-3, tail=0.8),
    "match": C("164672", 0.1, 2.2, tail=0.7),
    "fuse": C("140715", 0, 2.4, db=-1, tail=0.5),
    # ---- animals
    "dog": C("328729", 0, 2.4),
    "dogfar": C("424593", 0, 4.6, db=-7, lp=1700, room=(1.6, 0.6), tail=0.6),
    "whine": C("118970", 0.18, 2.0),
    "cat": C("262312", 0, 0.6),
    "cathiss": C("146963", 0, 1.45),
    "purr": C("427667", 0.38, 3.2, db=1, tail=0.6),
    "birdcall": C("164483", 1.88, 2.0, db=-3, tail=0.3),
    "gulls": C("166710", 0.6, 4.4, db=-3, tail=1.0),
    "owl": C("415153", 0.42, 4.0, db=-3, tail=0.8),
    "crow": C("138344", 10.85, 2.6, db=-2, tail=0.4),
    "rooster": C("149189", 1.68, 1.9, db=-1),
    "duck": C("11567", 0.06, 0.4),
    "cricket": C("341856", 0.52, 0.9, db=-3),
    "awkward": made("awkward", -8),
    "loon": made("loon", -2),
    "raccoon": C("372535", 0, 1.8, rate=1.65, tail=0.2),
    "horse": C("149024", 0.08, 2.8, tail=0.7),
    "pig": C("233181", 0.22, 2.0),
    "goat": C("188182", 0, 0.85),
    "monkey": C("392509", 0.05, 1.7),
    "elephant": C("350413", 0.15, 2.6, rate=0.85, tail=0.5),
    "lion": C("410343", 0.5, 3.8, db=2, tail=1.0),
    "wolf": C("398430", 0.95, 5.0, db=-1, room=(1.8, 0.35), tail=0.9),
    "flock": C("138029", 0.18, 3.8, tail=1.0),
    # ---- the show
    "drumroll": C("201211", 2.35, 5.0, db=0, tail=1.2),
    "fanfare": C("397353", 0, 1.6),
    "newsjingle": C("km:NewsSting.mp3", 0, 4.6, tail=0.8),
    "gong": C("155461", 0.12, 5.4, db=2, tail=2.4),
    "chimes": C("423492", 0.15, 5.0, db=-4, tail=1.6),
    "bells": C("389524", 0, 5.0, db=-3, tail=2.0),
    "churchbell": C("341866", 2.1, 7.0, db=-1, tail=2.4),
    "jingle": C("127553", 0.12, 2.8, db=-2, tail=0.6),
    "handdrum": C("242591", 0, 5.33, tail=0.2),
    "guzheng": made("guzheng", -1),
    "musicbox": C("km:Melodie Victoria.mp3", 0, 6.4, db=-2, tail=1.2),
    "woodfish": [(i * 0.56, C("368522", 0, 0.35, rate=0.55), 1) for i in range(5)],
    "airhorn": [(0, C("68999", 0.3, 0.17, tail=0.03), 1), (0.24, C("68999", 0.3, 0.17, tail=0.03), 1), (0.48, C("68999", 0.3, 1.15, tail=0.2), 1)],
    "partyhorn": made("partyhorn", -1),
    "whistle": made("whistle", -3),
    "scratch": C("431773", 0.58, 0.7),
    "boing": made("boing", 0),
    "splat": C("360942", 0, 0.6),
    "magic": C("351408", 1.38, 2.6, tail=0.7),
    "shimmer": C("149187", 0.1, 4.2, db=-1, tail=1.2),
    # ---- fights
    "sword": C("351366", 0.4, 0.9),
    "swords": [(0, C("326838", 0, 0.9), 1), (0.34, C("326841", 0, 0.8), 0.8), (0.6, C("326851", 0, 0.8), 0.9), (1.05, C("326838", 0, 0.9, rate=0.93), 1)],
    "swordfall": C("259553", 0.12, 1.4),
    "guncock": made("guncock"),
    "gunshot": C("370304", 0, 2.4, db=3, tail=0.8),
    "explosion": C("165911", 0.6, 4.0, db=4, tail=1.4),
    "explosionfar": C("372086", 0, 3.8, db=-1, lp=700, tail=1.2),
    "firecrackers": C("121557", 0.25, 4.4, db=1, tail=0.8),
    "crackersfar": C("121557", 0.25, 5.2, db=-7, lp=1100, room=(1.6, 0.8), tail=1.2),
    # ---- games
    "puck": C("386226", 0, 0.4, rate=1.12, db=1),
    "bat": C("386226", 0, 0.4, rate=1.36, db=1),
    "glasstap": C("162865", 0.1, 1.0),
}

# the places: what goes round, one recording or some on top of each other
PLACES = {
    "aircon": [(0, C("235609", lp=3000, db=-3), 1), (0, C("made:air"), 0.5)],
    "cabin": C("418385", lp=3500, db=-2),
    "cicadas": [(0, C("321591", lp=8000, db=-4), 1), (0, C("20062", lp=7000), 0.45), (0, C("334520"), 0.3)],
    "ward": [(0, C("made:ward", db=-5), 1), (0, C("235609", lp=1500), 0.7), (0, C("121877", lp=1400), 0.35)],
    "washer": [(0, C("204001", db=-2), 1), (0, C("made:air"), 0.25)],
    "audience": [(0, C("424866"), 1), (0, C("399070"), 0.6)],
    "backstage": [(0, C("64385", lp=2600), 1), (0, C("267251", lp=1500), 0.4)],
    "banquet": [(0, C("266191"), 1), (0, C("32918"), 0.25)],
    "bar": [(0, C("347537", lp=3000), 1), (0, C("32918"), 0.3)],
    "battle": C("184275"),
    "birds": C("334520", db=-2),
    "boiling": C("353111"),
    "building": C("209800"),
    "carpark": [(0, C("241701", lp=900), 1), (0, C("337635", lp=1200), 0.4)],
    "cave": C("392668"),
    "church": [(0, C("266525", lp=2400, db=-3), 0.8), (0, C("121877", lp=1000), 0.6), (0, C("made:air"), 0.4)],
    "clock": C("331370", db=-2),
    "court": [(0, C("235175", lp=6500, db=-3), 1), (0, C("426921", lp=5000), 0.5), (0, C("made:air"), 0.3)],
    "crickets": C("208836", db=-3),
    "dining": [(0, C("414297"), 1), (0, C("32918"), 0.35)],
    "engineroom": C("379379"),
    "fire": C("213887"),
    "fireworks": C("213240", secs=27),
    "frying": C("319017"),
    "garden": [(0, C("180731"), 0.7), (0, C("182503"), 0.6)],
    "gym": [(0, C("250122", lp=2500), 0.8), (0, C("267251", lp=1500), 0.5), (0, C("made:air"), 0.6)],
    "hall": [(0, C("121877"), 1), (0, C("made:air"), 0.5)],
    "kitchen": C("118616"),
    "lake": C("390287"),
    "library": [(0, C("331370", lp=3000, db=-6), 0.8), (0, C("made:air"), 0.5)],
    "lobby": [(0, C("397339"), 1), (0, C("266191", lp=1800), 0.3)],
    "machine": [(0, C("241701"), 1), (0, C("232935"), 0.7)],
    "mahjong": [(0, C("made:mahjong_table"), 1), (0, C("267251"), 0.5)],
    "mall": [(0, C("121877"), 1), (0, C("347537", lp=2500), 0.5)],
    "market": [(0, C("346960"), 1), (0, C("199340", lp=3000), 0.5)],
    "murmuring": C("260122", lp=2600),
    "museum": [(0, C("121877", lp=1400, db=-5), 1), (0, C("made:air"), 0.4)],
    "nightstreet": [(0, C("337635"), 1), (0, C("208836", lp=6000), 0.25)],
    "office": [(0, C("232935"), 0.9), (0, C("223101", lp=3200), 0.35), (0, C("267251", lp=1200), 0.22)],
    "party": [(0, C("222993"), 1), (0, C("267251"), 0.6)],
    "pool": C("399652"),
    "rain": C("119500"),
    "rainwindow": C("369398"),
    "restaurant": [(0, C("266191", lp=2200), 0.7), (0, C("32918"), 0.5)],
    "savanna": C("145360", 2.5),
    "school": C("61503"),
    "sea": C("333923"),
    "stadium": [(0, C("189822"), 1), (0, C("424295"), 0.6)],
    "storm": C("237731"),
    "street": C("380029"),
    "studio": [(0, C("232935"), 1), (0, C("241701"), 0.6)],
    "train": C("187304"),
    "wind": C("182912"),
}

# Kevin MacLeod's pieces: his file, how much silence it begins with, where it goes round (s, from the first sound), how
# much the two ends are the same notes (1: the very same), and whether it has no beat to keep. (The two moments of a piece
# that sound most alike, found by comparing every one with every other.)
MUSIC = {
    "Sneaky Snitch": ("Sneaky Snitch.mp3", 0.007, 9.1, 75.3069, 0.91, False),
    "Umbrella Pants": ("Umbrella Pants.mp3", 0.026, 35.04, 64.4939, 0.58, False),
    "Hidden Agenda": ("Hidden Agenda.mp3", 0.456, 8.78, 66.9706, 0.47, False),
    "Marty Gots a Plan": ("Marty Gots a Plan.mp3", 0.03, 3.16, 58.0175, 0.42, False),
    "Goblin Tinker Soldier Spy": ("Goblin_Tinker_Soldier_Spy.mp3", 0.005, 37.62, 73.98, 0.20, False),
    "Fluffing a Duck": ("Fluffing a Duck.mp3", 0.002, 18.3, 49.7764, 0.45, False),
    "The Builder": ("The Builder.mp3", 0.006, 9.4, 71.839, 0.36, False),
    "Sneaky Adventure": ("Sneaky Adventure.mp3", 0.009, 30.06, 65.6156, 0.98, False),
    "Promising Relationship": ("Promising Relationship.mp3", 4.294, 42.3, 77.0, 0.24, False),
    "Gloom Horizon": ("Gloom Horizon.mp3", 0.519, 39.58, 77.9561, 0.75, False),
    "Dark Times": ("Dark Times.mp3", 4.091, 10.48, 63.9944, 0.36, False),
    "Lost Frontier": ("Lost Frontier.mp3", 1.658, 1.62, 59.9655, 0.52, True),
    "Crypto": ("Crypto.mp3", 0.005, 39.62, 75.62, 0.80, False),
    "Dark Walk": ("Dark Walk.mp3", 0.005, 26.38, 60.54, 0.11, True),
    "Oppressive Gloom": ("Oppressive Gloom.mp3", 0.007, 7.06, 72.16, 0.15, False),
    "Interloper": ("Interloper.mp3", 2.045, 11.82, 58.5581, 0.52, True),
    "Simple Duet": ("Simple Duet.mp3", 0.351, 10.5, 76.7839, 0.61, False),
    "There is Romance": ("There is Romance.mp3", 0.473, 34.68, 73.7497, 0.41, False),
    "Dream Culture": ("Dream Culture.mp3", 0.005, 23.76, 58.0457, 0.72, False),
    "Guzheng City": ("Guzheng City.mp3", 0.319, 13.34, 77.78, 0.17, False),
    "Finding Movement": ("Finding Movement.mp3", 0.002, 34.56, 72.26, 0.21, False),
    "Happy Happy Game Show": ("Happy Happy Game Show.mp3", 0.004, 9.46, 59.5469, 0.85, False),
    "The Show Must Be Go": ("The Show Must Be Go.mp3", 0.005, 15.24, 67.6036, 0.78, False),
    "Look Busy": ("Look Busy.mp3", 0.876, 26.68, 65.0795, 0.26, False),
    "Investigations": ("Investigations.mp3", 0.007, 19.4, 59.8211, 0.93, False),
    "Thinking Music": ("Thinking Music.mp3", 0.026, 8.1, 58.0199, 0.65, False),
    "Professor Umlaut": ("Professor Umlaut.mp3", 0.0, 3.14, 75.14, 0.10, False),
    "Night on the Docks - Sax": ("Night on the Docks - Sax.mp3", 1.044, 13.38, 77.9754, 0.25, True),
    "Covert Affair": ("Covert Affair.mp3", 0.021, 34.34, 76.6942, 0.64, False),
    "Dances and Dames": ("Dances and Dames.mp3", 0.604, 8.32, 58.3204, 0.92, False),
    "I Knew a Guy": ("I Knew a Guy.mp3", 0.005, 21.56, 72.7597, 0.94, False),
    "George Street Shuffle": ("George Street Shuffle.mp3", 0.004, 3.8, 74.0, 0.24, False),
    "Shades of Spring": ("Shades of Spring.mp3", 0.373, 13.82, 58.0292, 0.96, False),
    "Gymnopedie No. 1": ("Gymnopedie No 1.mp3", 0.006, 12.8, 75.92, 0.21, False),
    "Touching Moments Two - Higher": ("Touching Moments Two - Higher.mp3", 0.318, 15.44, 75.3324, 0.85, True),
    "Danse Morialta": ("Danse Morialta.mp3", 0.005, 4.74, 70.2736, 0.42, False),
    "Canon in D Major": ("Canon in D Major.mp3", 0.143, 37.42, 73.4604, 0.62, False),
    "Canon in D for Two Renaissance Harps": ("Canon in D for Two Renaissance Harps.mp3", 0.005, 22.48, 61.0683, 0.32, False),
    "Quirky Dog": ("Quirky Dog.mp3", 0.308, 27.2, 70.5898, 0.60, False),
    "Long Stroll": ("Long Stroll.mp3", 0.624, 11.22, 69.9767, 0.28, False),
    "Cheery Monday": ("Cheery Monday.mp3", 0.109, 34.78, 72.4271, 0.98, False),
    "Five Armies": ("Five Armies.mp3", 0.015, 8.16, 69.22, 0.06, False),
    "Heroic Age": ("Heroic Age.mp3", 0.927, 21.1, 65.4, 0.17, False),
    "Heartbreaking": ("Heartbreaking.mp3", 1.361, 12.08, 67.318, 0.59, False),
    "Sad Trio": ("Sad Trio.mp3", 0.218, 25.44, 62.68, 0.21, True),
    "Bossa Antigua": ("Bossa Antigua.mp3", 0.419, 27.02, 68.1578, 0.44, False),
    "Samba Isobel": ("Samba Isobel.mp3", 0.004, 4.58, 65.22, 0.18, False),
    "Ripples": ("Ripples.mp3", 0.141, 25.26, 77.9861, 0.54, False),
    "Ishikari Lore": ("Ishikari Lore.mp3", 0.005, 6.56, 76.8039, 0.99, False),
    "We Wish you a Merry Christmas": ("We Wish You.mp3", 0.074, 41.66, 77.86, 0.16, False),
    "Jingle Bells": ("Jingle Bells.mp3", 0.672, 31.2, 75.2067, 0.28, False),
    "Deck the Halls B": ("Deck the Halls B.mp3", 0.004, 13.96, 77.9599, 0.74, False),
    "Shenyang": ("Shenyang.mp3", 0.005, 18.16, 77.2369, 0.73, False),
    "Disco con Tutti": ("Disco con Tutti.mp3", 0.002, 7.94, 74.7226, 0.41, False),
    "Stringed Disco": ("Stringed Disco.mp3", 0.009, 5.74, 66.757, 0.99, False),
    "Local Forecast - Elevator": ("Local Forecast - Elevator.mp3", 0.333, 11.26, 58.0892, 0.57, False),
    "Airport Lounge": ("Airport Lounge.mp3", 0.004, 24.88, 75.64, 0.10, False),
    "Eastminster": ("Eastminster.mp3", 0.43, 34.38, 69.0, 0.09, False),
    "Funkorama": ("Funkorama.mp3", 0.005, 37.54, 75.5597, 0.69, False),
    "Protofunk": ("Protofunk.mp3", 0.007, 10.12, 77.9645, 0.99, False),
    "Monkeys Spinning Monkeys": ("Monkeys Spinning Monkeys.mp3", 0.008, 14.62, 62.96, 0.08, False),
    "Daily Beetle": ("Daily Beetle.mp3", 0.006, 29.74, 68.14, 0.47, False),
    "Island Meet and Greet": ("Island Meet and Greet.mp3", 0.306, 15.56, 73.16, 0.50, False),
    "Chee Zee Beach": ("Chee Zee Beach.mp3", 0.004, 20.38, 65.5564, 0.96, False),
    "Not As It Seems": ("Not As It Seems.mp3", 0.016, 35.86, 70.38, 0.04, False),
    "Scheming Weasel (slower version)": ("Scheming Weasel slower.mp3", 0.449, 16.02, 72.9086, 0.99, False),
    "Run Amok": ("Run Amok.mp3", 0.804, 31.96, 77.3654, 0.50, False),
    "Mistake the Getaway": ("Mistake the Getaway.mp3", 0.002, 22.54, 62.76, 0.07, False),
    "Enchanted Valley": ("Enchanted Valley.mp3", 0.48, 21.96, 58.8919, 0.40, False),
    "Dreamy Flashback": ("Dreamy Flashback.mp3", 0.004, 30.18, 65.08, 0.20, False),
    "Vadodora": ("Vadodora.mp3", 0.257, 43.3, 77.9394, 0.57, False),
    "Jalandhar": ("Jalandhar.mp3", 0.004, 6.98, 68.06, 0.07, False),
    "Skye Cuillin": ("Skye Cuillin.mp3", 0.235, 23.0, 58.0662, 0.50, False),
    "Porch Swing Days - slower": ("Porch Swing Days - slower.mp3", 0.002, 26.04, 60.6346, 0.84, False),
    "Carefree": ("Carefree.mp3", 0.004, 26.64, 66.64, 0.82, False),
    "Vivacity": ("Vivacity.mp3", 0.005, 23.86, 77.9445, 0.93, False),
    "Senbazuru": ("Senbazuru.mp3", 0.604, 30.78, 65.9, 0.23, False),
    "Hidden Wonders": ("Hidden Wonders.mp3", 0.337, 11.68, 75.68, 0.32, False),
    "Tabuk": ("Tabuk.mp3", 0.007, 14.68, 72.24, 0.10, False),
    "Deadly Roulette": ("Deadly Roulette.mp3", 0.005, 16.82, 72.2047, 0.95, False),
    "News Theme": ("News Theme.mp3", 0.004, 5.66, 17.28, 0.16, False),
    "Rains Will Fall": ("Rains Will Fall.mp3", 0.003, 25.98, 68.3364, 0.46, False),
    "Frost Waltz": ("Frost Waltz.mp3", 1.251, 16.1, 74.26, 0.19, False),
    "Raving Energy": ("Raving Energy.mp3", 0.004, 20.3, 75.3821, 0.84, False),
    "Rock Hybrid": ("rock hybrid.mp3", 0.004, 25.04, 74.6951, 0.98, False),
    "Cloud Dancer": ("Cloud Dancer.mp3", 0.0, 22.12, 66.9798, 0.65, False),
    "Bushwick Tarantella": ("Bushwick Tarantella.mp3", 1.416, 36.54, 77.4486, 0.26, False),
    "Undaunted": ("Undaunted.mp3", 0.006, 14.58, 65.1034, 0.37, False),
    "Zanzibar": ("Zanzibar.mp3", 0.242, 28.32, 69.4628, 0.85, False),
    "Take a Chance": ("Take a Chance.mp3", 0.016, 12.18, 32.1136, 0.34, False),
    "Funeral March for Brass": ("Funeral March for Brass.mp3", 0.257, 9.46, 76.2342, 0.69, False),
    "Melodie Victoria": ("Melodie Victoria.mp3", 0.306, 15.06, 57.996, 0.87, False),
}

# which pieces a mood has (another one each act)
TUNES = {
    "mischief": ["Sneaky Snitch", "Umbrella Pants", "Hidden Agenda", "Marty Gots a Plan", "Goblin Tinker Soldier Spy", "Fluffing a Duck", "The Builder", "Sneaky Adventure"],
    "melodrama": ["Promising Relationship", "Gloom Horizon", "Dark Times", "Lost Frontier"],
    "suspense": ["Crypto", "Dark Walk", "Oppressive Gloom", "Interloper"],
    "romance": ["Simple Duet", "There is Romance", "Dream Culture"],
    "palace": ["Guzheng City", "Finding Movement", "Shenyang"],
    "showtime": ["Happy Happy Game Show", "The Show Must Be Go", "Look Busy"],
    "whodunit": ["Investigations", "Thinking Music", "Professor Umlaut"],
    "noir": ["Night on the Docks - Sax", "Covert Affair", "Dances and Dames"],
    "jazz": ["I Knew a Guy", "George Street Shuffle", "Shades of Spring"],
    "tender": ["Gymnopedie No. 1", "Touching Moments Two - Higher", "Danse Morialta"],
    "wedding": ["Canon in D Major", "Canon in D for Two Renaissance Harps"],
    "quirky": ["Quirky Dog", "Long Stroll", "Cheery Monday"],
    "epic": ["Five Armies", "Heroic Age"],
    "sad": ["Heartbreaking", "Sad Trio"],
    "bossa": ["Bossa Antigua", "Samba Isobel"],
    "palacenight": ["Ripples", "Ishikari Lore"],
    "christmas": ["We Wish you a Merry Christmas", "Jingle Bells", "Deck the Halls B"],
    "folk": ["Shenyang", "Guzheng City"],
    "club": ["Disco con Tutti", "Stringed Disco"],
    "corporate": ["Local Forecast - Elevator", "Airport Lounge"],
    "erhu": ["Eastminster", "Finding Movement"],
    "funk": ["Funkorama", "Protofunk"],
    "kids": ["Monkeys Spinning Monkeys", "Daily Beetle"],
    "island": ["Island Meet and Greet", "Chee Zee Beach"],
    "spooky": ["Not As It Seems", "Scheming Weasel (slower version)"],
    "action": ["Run Amok", "Mistake the Getaway"],
    "magic": ["Enchanted Valley", "Dreamy Flashback"],
    "india": ["Vadodora", "Jalandhar"],
    "celtic": ["Skye Cuillin"],
    "camping": ["Porch Swing Days - slower", "Carefree"],
    "game": ["Vivacity"],
    "japan": ["Senbazuru"],
    "persia": ["Hidden Wonders", "Tabuk"],
    "festive": ["Shenyang"],
    "heist": ["Deadly Roulette"],
    "news": ["News Theme"],
    "waltz": ["Rains Will Fall", "Frost Waltz"],
    "gym": ["Raving Energy"],
    "sport": ["Rock Hybrid"],
    "europop": ["Cloud Dancer"],
    "italian": ["Bushwick Tarantella"],
    "space": ["Undaunted"],
    "safari": ["Zanzibar"],
    "retro": ["Take a Chance"],
    "elegy": ["Funeral March for Brass"],
    "korea": ["Finding Movement"],
    "lullaby": ["Melodie Victoria"],
}

# ------------------------------------------------------------------ making them

HERE_IS = {}


def original(folder, src):
    if src not in HERE_IS:
        if src.startswith("made:"):
            HERE_IS[src] = even(MADE[src[5:]]())
        elif src.startswith("km:"):
            HERE_IS[src] = load(os.path.join(folder, "km", src[3:]))
        else:
            HERE_IS[src] = load(os.path.join(folder, "cc0", src + ".ogg"))
    return HERE_IS[src]


def cut(folder, c):
    x = original(folder, c.src)
    i = int((c.at or 0) * SR)
    x = x[i : i + int(c.secs * SR)] if c.secs else x[i:]
    if c.rate != 1:
        # (faster and higher, or slower and lower)
        t = np.arange(0, len(x) - 1, c.rate)
        x = np.interp(t, np.arange(len(x)), low(x, min(18000, SR / 2.2 / max(1, c.rate)), order=4))
    x = high(x, c.hp or 45)
    if c.lp:
        x = low(x, c.lp, order=3)
    x = edges(x, 0.003, c.tail)
    return hall(x, *c.room) if c.room else x


def effect(folder, spec):
    if isinstance(spec, C):
        x, db = cut(folder, spec), spec.db
    else:
        x, db = layer(*[(at, even(cut(folder, c)), g) for at, c, g in spec]), max(c.db for _, c, _ in spec)
    # as loud as each other, by ear; a click can't be, and isn't squashed for it
    g = -15 + db - float(moments(x, SR).max())
    g = min(g, 20 * np.log10(0.84 / (np.abs(x).max() + 1e-9)) + 4)
    x = limit(x * 10 ** (g / 20))
    # (nothing after it's over)
    on = np.nonzero(np.abs(x) > 0.0009)[0]
    return x[: min(len(x), on[-1] + int(0.03 * SR))] if len(on) else x


def steady(x, sr, hold=0.55):
    """One bang in a crowd isn't heard again every twenty seconds: the loud moments come down, the quiet ones up a little."""
    n = int(0.05 * sr)
    e = np.sqrt(uniform_filter1d(x**2, int(0.7 * sr)) + 1e-10)
    g = np.clip((np.median(e) / e) ** hold, 0.3, 1.9)
    return x * uniform_filter1d(g, 6 * n)


def around(x, n, over=1.2):
    """As long as asked, from something shorter: again and again, each time coming in under the end of the last."""
    k = int(min(over * SR, len(x) / 3))
    t = np.linspace(0, np.pi / 2, k)
    one = x.copy()
    one[:k] *= np.sin(t)
    one[-k:] *= np.cos(t)
    if len(x) >= n:
        return x[:n]
    y = np.zeros(n + len(x))
    for i in range(0, n, len(x) - k):
        y[i : i + len(x)] += one
    return y[:n]


LOOP_XF, REST = 1.6, 0.5


def place(folder, spec):
    parts = [spec] if isinstance(spec, C) else [c for _, c, _ in spec]
    gains = [1.0] if isinstance(spec, C) else [g for _, _, g in spec]
    # as long as the first of them, up to 24 s; the others go round under it
    long = len(original(folder, parts[0].src)) / SR - (parts[0].at or 0)
    n = int(min(max(long, 16) if len(parts) > 1 else long, parts[0].secs or 24) * SR)
    x = np.zeros(n)
    for c, g in zip(parts, gains):
        y = steady(cut(folder, C(c.src, c.at, c.secs, lp=c.lp, hp=c.hp or 60, tail=0.001)), SR)
        x += around(y, n) / (np.sqrt(np.mean(y**2)) + 1e-9) * g
    xf = int(LOOP_XF * SR)
    b, k = n, np.linspace(0, np.pi / 2, int(LOOP_XF * SR))
    y = x.copy()
    y[b - xf : b] = x[b - xf : b] * np.cos(k) + x[:xf] * np.sin(k)
    y = np.concatenate([y, x[xf : xf + int(REST * SR)]])
    y *= 10 ** ((-24 + (parts[0].db if parts else 0) - loudness(y, SR)) / 20)
    # goes round from just after the ends have met to the same moment at the other end
    return limit(y, 0.7), (round(LOOP_XF + 0.2, 3), round(n / SR + 0.2, 3))


MSR = 32000


def tune(folder, file, lead, a, b, same, calm):
    x = load(os.path.join(folder, "km", file), MSR, 2)[int(lead * MSR) :]
    i, j = int(a * MSR), int(b * MSR)
    xf = min(i - 1, int((0.05 if same > 0.75 else 1.1 if calm else 0.16) * MSR))
    k = np.linspace(0, 1, xf)[:, None]
    fade_in, fade_out = (k, 1 - k) if same > 0.75 else (np.sin(k * np.pi / 2), np.cos(k * np.pi / 2))
    y = np.vstack([x[:j], x[i : i + int(REST * MSR)]])
    y[j - xf : j] = x[j - xf : j] * fade_out + x[i - xf : i] * fade_in
    y = limit(y * 10 ** ((-20 - loudness(y[:j], MSR)) / 20), sr=MSR)
    n = int(0.012 * MSR)
    y[:n] *= np.linspace(0, 1, n)[:, None]
    return y, (round(a + 0.2, 3), round(b + 0.2, 3))


def write(path, x, sr, quality):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    ch = 1 if x.ndim == 1 else x.shape[1]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", str(ch), "-ar", str(sr), "-i", "-", "-c:a", "libmp3lame", "-q:a", str(quality), "-ar", str(sr), "-map_metadata", "-1", "-id3v2_version", "0", path], input=x.astype(np.float32).tobytes(), check=True)


slug = lambda title: re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")  # noqa: E731
mark = lambda path: hashlib.sha1(open(path, "rb").read()).hexdigest()[:6]  # noqa: E731


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    folder = args[0]
    kinds = args[1:] or ["place", "fx", "tune"]
    only = sys.argv[sys.argv.index("--only") + 1].split(",") if "--only" in sys.argv else None
    want = lambda n: not only or n in only  # noqa: E731
    at = lambda kind, n: os.path.join(OUT, kind, f"{n}.mp3")  # noqa: E731
    if "fx" in kinds:
        for n in filter(want, FX):
            write(at("fx", n), effect(folder, FX[n]), SR, 5)
    ends = {}
    for n, spec in PLACES.items():
        if "place" in kinds and want(n):
            y, ends[n] = place(folder, spec)
            write(at("place", n), y, SR, 6)
    for title, spec in MUSIC.items():
        if "tune" in kinds and want(slug(title)):
            y, _ = tune(folder, *spec)
            write(at("tune", slug(title)), y, MSR, 8)
    table(at, ends)


def table(at, ends):
    """data/dramaFoley.ts, from what's here."""
    secs = lambda path: len(load(path)) / SR  # noqa: E731
    # (where a loop goes round is known as it's made: the ones not made this time keep what they had)
    was = re.search(r"PLACES[^{]*\{(.*?)\n\};", open(TABLE).read(), re.S) if os.path.exists(TABLE) else None
    ends = {n: (float(a), float(b)) for n, a, b in re.findall(r"(\w+): \[([\d.]+), ([\d.]+)", was.group(1) if was else "")} | ends
    lines = [
        "/**",
        " * 戏精大赏 · 现场声: where each place's loop goes round, how long each effect is, and which pieces a mood has.",
        " * Made by scripts/drama_foley.py with the recordings themselves (public/sounds/drama/{place,fx,tune}): don't edit.",
        " * The last of each line is the file's mark, so a new recording is fetched anew.",
        " */",
        "/** a place's loop: round from the first to the second, s */",
        "export const PLACES: Readonly<Record<string, readonly [from: number, to: number, mark: string]>> = {",
    ]
    for n in sorted(PLACES):
        if os.path.exists(at("place", n)):
            lines.append(f'  {n}: [{ends[n][0]:g}, {ends[n][1]:g}, "{mark(at("place", n))}"],')
    lines += ["};", "/** an effect: how long, s */", "export const FX: Readonly<Record<string, readonly [secs: number, mark: string]>> = {"]
    for n in sorted(FX):
        if os.path.exists(at("fx", n)):
            lines.append(f'  {n}: [{secs(at("fx", n)):.1f}, "{mark(at("fx", n))}"],')
    lines += ["};", "/** a mood's pieces: the file, round from the first to the second, s */", "export const TUNES: Readonly<Record<string, readonly (readonly [file: string, from: number, to: number, mark: string])[]>> = {"]
    for mood in sorted(TUNES):
        got = [(slug(t), *(round(z + 0.2, 3) for z in MUSIC[t][2:4])) for t in TUNES[mood] if os.path.exists(at("tune", slug(t)))]
        lines.append(f"  {mood}: [" + ", ".join(f'["{f}", {a:g}, {b:g}, "{mark(at("tune", f))}"]' for f, a, b in got) + "],")
    lines += ["};", ""]
    open(TABLE, "w").write("\n".join(lines))
    n = lambda kind: [os.path.getsize(os.path.join(OUT, kind, f)) for f in os.listdir(os.path.join(OUT, kind))] if os.path.isdir(os.path.join(OUT, kind)) else []  # noqa: E731
    print(", ".join(f"{k}: {len(n(k))} files, {sum(n(k)) / 1e6:.1f} MB" for k in ("place", "fx", "tune")))


if __name__ == "__main__":
    main()
