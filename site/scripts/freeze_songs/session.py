"""One song: parts put down bar by bar, then mixed into a loop that comes round without a seam."""
import numpy as np

from studio import SR, beat, boom, db, drum, duck, echo, hp, level, loud, lp, master, pan, play, reverb, riser, stereo, wide

PRE = 6.0  # seconds of the end run in again before the start, so tails and the limiter are already going


class Track:
    def __init__(self, sounds, lufs, pan=0.0, verb=0.0, echo=0.0, duck=0.0, cut=0.0, top=0.0, width=1.0, long=1.5, beats=0.75):
        # sounds: "super" or [("super", 0), ("piano^12", -6)]: several played together, dB against each other
        self.sounds = [(sounds, 0.0)] if isinstance(sounds, str) else sounds
        self.lufs, self.pan, self.verb, self.echo, self.duck, self.cut, self.top, self.width, self.long, self.beats = lufs, pan, verb, echo, duck, cut, top, width, long, beats
        self.notes = []


class Session:
    def __init__(self, bpm, swing=0.0, seed=1):
        self.bpm, self.swing, self.seed = bpm, swing, seed
        self.bars, self.starts = 0, []
        self.tracks: dict[str, Track] = {}
        self.kits, self.hits, self.risers = [], [], []
        self.wets = {}  # (each track's own echo and room, once mixed)

    # ---- putting it down

    def section(self, bars, start=True):
        """the next `bars` bars; a round may begin at the top of them"""
        at = self.bars
        self.bars += bars
        if start:
            self.starts.append(at)
        return at

    def track(self, name, sounds, lufs, **k):
        self.tracks[name] = Track(sounds, lufs, **k)

    def put(self, name, notes, bar=0.0, gain=1.0):
        self.tracks[name].notes += [(a + bar * 4, n, m, min(1, v * gain)) for a, n, m, v in notes]

    def drums(self, kit, bar, bars, kick=None):
        """`kick`: which of them the rest breathes with"""
        self.kits.append((kit, bar, bars, kick or next((k for k in kit if k.startswith("kick")), None)))

    def hit(self, name, bar, gain=-6.0, pan=0.0):
        self.hits.append((name, bar, gain, pan))

    def rise(self, to, beats=4, gain=-15.0):
        """noise climbing to the top of bar `to`"""
        self.risers.append((to, beats, gain))

    def land(self, bar, gain=0.0):
        """a new part: a cymbal and something heavy"""
        self.hit("crash", bar, -13 + gain)
        self.hit("boom", bar, -12 + gain)

    # ---- the mix

    @property
    def seconds(self):
        return self.bars * 240 / self.bpm

    def _sec(self, beats):
        """a beat's time, the off sixteenths a little late if it swings"""
        s = beats * 4
        k = round(s)
        late = self.swing * 0.25 if self.swing and abs(s - k) < 0.01 and k % 2 else 0
        return (beats + late) * 60 / self.bpm

    def _wrap(self, x, n):
        out = np.zeros((2, n), dtype=np.float32)
        for i in range(0, x.shape[1], n):
            p = x[:, i : i + n]
            out[:, : p.shape[1]] += p
        return out

    def _pre(self, x, k):
        return np.concatenate([x[:, -k:], x], axis=1)

    def stems(self):
        n = int(round(self.seconds * SR))
        k = min(n, int(PRE * SR))
        kicks = []
        d = np.zeros((2, n), dtype=np.float32)
        low = np.zeros((2, n), dtype=np.float32)
        for i, (kit, bar, bars, lead) in enumerate(self.kits):
            for name, part in kit.items():
                x = beat({name: part}, bars, self.bpm, self.swing, self.seed * 100 + i)
                if name.startswith("kick"):
                    x = x * db(-5)
                a = int(round(bar * 240 / self.bpm * SR))
                buf = np.zeros((2, a + x.shape[1]), dtype=np.float32)
                buf[:, a:] = x
                (low if name.startswith(("kick", "surdo", "bd_")) else d)[:] += self._wrap(buf, n)
                if name == lead:
                    per, p = (12, part[1][2:]) if part[1].startswith("3:") else (16, part[1])
                    p = p.replace(" ", "").replace("|", "")
                    kicks += [(bar * 4 + j * 4 / per) * 60 / self.bpm for j in range(int(bars * per)) if p[j % len(p)] in "Xx"]
        for name, bar, gain, p in self.hits:
            x = boom() if name == "boom" else drum(name)
            x = pan(x, p) * db(gain)
            a = int(round(bar * 240 / self.bpm * SR))
            buf = np.zeros((2, a + x.shape[1]), dtype=np.float32)
            buf[:, a:] = x
            d += self._wrap(buf, n)
        for to, beats, gain in self.risers:
            x = riser(beats, self.bpm) * db(gain + 12)
            e = int(round(to * 240 / self.bpm * SR))
            a = e - x.shape[1]
            buf = np.zeros((2, max(e, 1)), dtype=np.float32)
            buf[:, max(0, a) : e] = x[:, max(0, -a) :]
            d += self._wrap(buf, n)
        out = {"kick": low, "drums": d}
        wet = np.zeros((2, n + k), dtype=np.float32)
        g = {q: self._pre(stereo(duck(n, kicks, self.bpm, q)), k) for q in {t.duck for t in self.tracks.values() if t.duck}}
        for name, t in self.tracks.items():
            if not t.notes:
                continue
            notes = [(self._sec(a), max(0.04, self._sec(a + l) - self._sec(a) - 0.004), m, v) for a, l, m, v in t.notes]
            dur = max(self.seconds, max(a + l for a, l, _, _ in notes)) + 2.0
            x = np.zeros((2, int(dur * SR)), dtype=np.float32)
            for sound, gain in t.sounds:
                x += level(play(sound, notes, dur), -20) * db(gain)
            x = self._wrap(x, n)
            if t.cut:
                x = hp(self._pre(x, k), t.cut)[:, k:]
            if t.top:
                x = lp(self._pre(x, k), t.top)[:, k:]
            x = pan(level(wide(x, t.width), t.lufs), t.pan)
            x = self._pre(x, k)
            send = np.zeros_like(x)
            if t.verb:
                send += reverb(x, t.long) * t.verb
            if t.echo:
                e = echo(x, t.beats, self.bpm) * t.echo
                send += e + reverb(e, t.long) * 0.25
            if t.duck:
                x, send = x * g[t.duck], send * g[t.duck]
            wet += send
            out[name] = x[:, k:]
            self.wets[name] = send[:, k:]
        dr = self._pre(d, k)
        wet += reverb(dr, 0.7, 0.7) * 0.09
        out["room"] = wet[:, k:]
        return out

    def mix(self, target=-13.0):
        st = self.stems()
        n = st["kick"].shape[1]
        k = min(n, int(PRE * SR))
        x = sum(st.values())
        y = master(self._pre(x, k), target)[:, k:]
        return y, st


def report(name, y, st):
    """what an ear would say, in numbers"""
    n = y.shape[1]
    m = y.mean(0)
    F = np.abs(np.fft.rfft(m * np.hanning(n))) ** 2
    f = np.fft.rfftfreq(n, 1 / SR)
    bands = [(20, 60), (60, 120), (120, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000), (8000, 16000)]
    e = [10 * np.log10(F[(f >= a) & (f < b)].sum() / F[(f >= 20) & (f < 16000)].sum()) for a, b in bands]
    corr = float(np.corrcoef(y[0], y[1])[0, 1])
    print(f"{name}: {n / SR:.1f} s, {loud(y):.1f} LUFS, crest {20 * np.log10(np.abs(y).max() / np.sqrt((y**2).mean())):.1f} dB, L/R {corr:.2f}, seam {abs(y[:, 0] - y[:, -1]).max():.3f}")
    print("   ", " ".join(f"{a}:{v:.0f}" for (a, _), v in zip(bands, e)))
    print("   ", " ".join(f"{k} {loud(v):.0f}" for k, v in st.items()))
