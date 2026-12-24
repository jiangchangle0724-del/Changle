"""The song in 一人一首's film, played by us: Two Tigers (两只老虎, Frère Jacques: nobody's property), 30 s of music box over a
bouncing bass; and the same without its tune, as if from the next room, for while the phone goes round.

usage: python3 scripts/tune_film/ours_song.py        writes tiger.mp3 and bed.wav beside the takes
"""
import subprocess, wave
import numpy as np
from scipy.signal import butter, sosfilt
from tape import OUT
R, BPM, LEN = 44100, 116, 30.0; Q = 60 / BPM
N = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
hz = lambda n: 440 * 2 ** ((N[n[0]] + 12 * (int(n[1]) + 1) - 69) / 12)
# a note a beat; "-" two beats, "/" half a one
TUNE = [(n[:2], 2 if n[-1] == "-" else 0.5 if n[-1] == "/" else 1) for n in "C5 D5 E5 C5 C5 D5 E5 C5 E5 F5 G5- E5 F5 G5- G5/ A5/ G5/ F5/ E5 C5 G5/ A5/ G5/ F5/ E5 C5 C5 G4 C5- C5 G4 C5-".split()]
CHORDS = [{"C": "CEG", "F": "FAC", "G": "GBD", "Am": "ACE"}[c] for c in "C C Am Am C C Am Am F F F F C G C G".split()]
rng = np.random.default_rng(4)
secs = lambda d: np.arange(int(d * R)) / R


def soft(s, n):
    s[:n] *= np.linspace(0, 1, n); return s


bell = lambda f, d=1.7: (lambda t: soft(np.sin(2 * np.pi * f * t) * np.exp(-t * 3) + .32 * np.sin(2 * np.pi * f * 3.01 * t) * np.exp(-t * 7) + .15 * np.sin(2 * np.pi * f * 5.43 * t) * np.exp(-t * 14), 60))(secs(d))
pluck = lambda f, d=.5: (lambda t: soft(sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (6 + 3 * k)) / k ** 1.4 for k in range(1, 6)), 80))(secs(d))
bass = lambda f, d=.4: (lambda t: soft(np.sin(2 * np.pi * f * t) * np.exp(-t * 5) + .28 * np.sin(4 * np.pi * f * t) * np.exp(-t * 8), 120))(secs(d))
kick = lambda: (lambda t: np.sin(2 * np.pi * (50 * t + 9 * (1 - np.exp(-t * 34)))) * np.exp(-t * 15))(secs(.24))


def hiss(d, fall, wide):
    t = secs(d); n = rng.standard_normal(len(t)); return (n - np.convolve(n, np.ones(wide) / wide, "same")) * np.exp(-t * fall)


def play(tune):
    out = np.zeros((int(LEN * R) + 3 * R, 2))
    def put(sig, at, pan=0.0, g=1.0):
        i = int(at * R)
        if i < len(out): sig = sig[:len(out) - i] * g; out[i:i + len(sig), 0] += sig * (1 - max(0, pan)); out[i:i + len(sig), 1] += sig * (1 + min(0, pan))
    if tune:
        b = 0.0
        for n, d in TUNE * 2: put(bell(hz(n)), b * Q + .02, .12, .5); put(bell(hz(n) * 2, .9), b * Q + .02 + (Q / 2 if d == 2 else 0), -.3, .1); b += d
        b = 40.0                                       # the second time round somebody else comes in two bars later, as it's sung
        for n, d in TUNE: put(pluck(hz(n), .7), b * Q + .02, -.5, .34); b += d
    for i in range(int(LEN / Q / 2) + 1):              # half a bar at a time
        c = CHORDS[i % len(CHORDS)]; at = i * 2 * Q + .02
        for note, when, d, g in ((c[0] + "2", 0, .4, .7), (c[0] + "3", .5, .22, .3), (c[2] + "2", 1, .3, .5), (c[0] + "3", 1.5, .22, .3)): put(bass(hz(note), d), at + when * Q, 0, g)
        for q in (.5, 1.5):
            for j, n in enumerate(c): put(pluck(hz(n + "4")), at + q * Q, (-.45, 0, .45)[j], .16)
        put(kick(), at, 0, .85); put(kick(), at + Q, 0, .85)
        if tune: put(hiss(.16, 30, 24), at + Q, .05, .2)
        for q in range(4): put(hiss(.05, 75, 5), at + q * Q / 2, .35 if q % 2 else -.35, .13 if q % 2 else .06)
    wet = np.zeros_like(out)                           # a small room
    for ms, g in ((31, .2), (47, .16), (71, .12), (103, .08), (149, .05)): i = int(ms * R / 1000); wet[i:, 0] += out[:-i, 1] * g; wet[i:, 1] += out[:-i, 0] * g
    x = out + wet
    if not tune: x = sosfilt(butter(2, 900, "low", fs=R, output="sos"), x, axis=0)
    x = x[:int(LEN * R)]; x[-int(1.2 * R):] *= np.linspace(1, 0, int(1.2 * R))[:, None]; x = np.tanh(x * 1.1); return x * .86 / np.abs(x).max()


for name, tune in (("tiger", True), ("bed", False)):
    with wave.open(f"{OUT}/{name}.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((play(tune) * 32767).astype("<i2").tobytes())
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{OUT}/tiger.wav", "-c:a", "libmp3lame", "-b:a", "192k", f"{OUT}/tiger.mp3"], check=True); print(OUT)
