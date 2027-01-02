"""When a dancer's own beats fall, from the dance alone (Dec 31; Steve: "感觉她的舞步不够真实"). A real dancer isn't a metronome: one lingers on a turn,
hurries a step, and dances cut from a recording with no music had been taken to keep even time, one of them at the wrong tempo. The page puts each of
her own beats on one of the song's (site/src/party/dj/film/beats.ts: what this prints goes in there).

How: on a beat her hips are at their lowest, a foot has just landed, the whole of her comes to a stop (in a sway: her hips are furthest over, every
other beat). How far from the beat each of those is was measured on a dancer whose music is known and who's exactly on it (the stage show's third,
003_NOT01: hips lowest 3 ms before, feet landing 78 before, the stop 19 after); the beats are the path through all of them that keeps nearest one tempo.
On her this finds the music's own beats within 20 ms (`--check`); on 001_SAK01, whose motion runs ahead of the music in its file, 133 ms early: LATE.

usage: MOTION=… python3 beats.py                       the dances of `FILMED`, as beats.ts wants them
       MOTION=… python3 beats.py --check music.mp3      against the stage show's own music (needs ffmpeg)"""
import subprocess, sys, numpy as np
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter1d as soft
from scipy.signal import butter, sosfiltfilt, stft
from onto import Dancer
# the dance: whose recording, the second its film begins, the tempo it was filed at, how many of those beats were filmed, its real tempo (about), its bounce (from, to a minute), how much the stops count against the bounce
FILMED = {'sway': ('rb-f_dancing_affective', 8.0, 100.0, 32, 112, None, 0), 'silly': ('rb-f_dancing_silly', 7.495, 104.4, 32, 107.5, (85, 135), .5), 'cool': ('rb-f_dancing_cool', 4.041, 147.5, 32, 147, (120, 175), .5),
          'fierce': ('rb-f_dancing_aggressive', 3.515, 153.5, 40, 154, (125, 185), .5), 'calm': ('rb-f_dancing_neutral', 3.953, 67.0, 16, 67.4, (50, 95), 0), 'tender': ('rb-m_dancing_sexy', 3.391, 68.6, 16, 68, (52, 90), .5),
          'melt': ('rb-m_dancing_sexy', 3.391, 68.6, 24, 68, (52, 90), .5)}
AFTER = dict(hips=-.003, feet=-.078, stop=.019); NEAR = .045
BODY = ['Hips', 'Spine2', 'Head', *(s+b for s in ('Left', 'Right') for b in ('Arm', 'ForeArm', 'Hand', 'Leg', 'Foot', 'ToeBase'))]
def does(m, a, z):
    """what she does between `a` and `z` seconds that comes on a beat: when, how much of it, and which it is"""
    s = slice(int(max(0, a)*m.fps), int(min(z, m.n/m.fps)*m.fps)); P = np.stack([m.p(b)[s] for b in BODY], 1); t = s.start/m.fps+np.arange(len(P))/m.fps; u = np.arange(t[0], t[-1], 1/240); X = CubicSpline(t, P, axis=0)(u); V = np.linalg.norm(np.gradient(X, axis=0), axis=2)*240; out = []
    least = lambda x, w: [i for i in range(w, len(x)-w) if x[i] == x[i-w:i+w+1].min()]
    v = soft(V.sum(1), 9.6); k = least(v, 12); d = np.array([min(v[max(0, i-60):i].max(), v[i:i+60].max())-v[i] for i in k]); on = d > .15*v.mean(); out.append(('stop', u[k][on], d[on], .7))
    h = soft(X[:, 0, 1], 4.8); k = least(h, 24); d = np.array([h[max(0, i-60):i+60].max()-h[i] for i in k]); on = d > .012; out.append(('hips', u[k][on], d[on], 1.))
    land = []
    for f in ('LeftToeBase', 'RightToeBase'):
        j = BODY.index(f); y = X[:, j, 1]; q = soft(V[:, j], 2.9); low = np.percentile(y, 20)+.03; land += [u[i] for i in range(30, len(q)-30) if q[i] < .35 <= q[i-1] and y[i] < low and q[i-30:i].max() > 1 and q[i:i+12].max() < .5]
    out.append(('feet', np.array(land), np.ones(len(land)), .7)); return [(x-AFTER[n], min(1.5, w/np.median(d))*k) for n, t_, d, k in out for x, w in zip(t_, d)]
def path(E, a, z, per):
    """the beats that go through most of it and keep nearest one tempo"""
    u = np.arange(a, z, .005); s = sum((w*np.exp(-(u-t)**2/(2*NEAR**2)) for t, w in E), np.zeros(len(u))); D = np.arange(int(per*.82/.005), int(per*1.2/.005)+1); c = -60*np.log(D*.005/per)**2; S = s.copy(); B = np.full(len(u), -1)
    for i in range(len(u)):
        j = i-D; k = j >= 0
        if k.any() and ((q := (S[j[k]]+c[k])).max() > 0 or i*.005 > per*1.3): S[i] += q.max(); B[i] = j[k][q.argmax()]
    i = len(u)-1-int(per/.005); i += S[i:].argmax(); o = []
    while i >= 0: o.append(u[i]); i = B[i]
    return np.array(o[::-1])
def to_and_fro(m, x, lo, hi, a, z, sign=0):
    """when a movement kept to its own time (`lo` to `hi` a minute) is furthest: one way (`sign`), or both"""
    y = sosfiltfilt(butter(3, [lo/60/(m.fps/2), hi/60/(m.fps/2)], 'band', output='sos'), x); u = np.arange(0, (m.n-1)/m.fps, 1/480); Y = CubicSpline(np.arange(m.n)/m.fps, y)(u); d = np.diff(Y); k = [i+1 for i in range(len(d)-1) if d[i]*d[i+1] <= 0 and (not sign or d[i]*sign > 0)]; return np.array([u[i] for i in k if a <= u[i] <= z])
def even(b, w):
    """without the jitter of measuring them: each gap a little nearer its neighbours'"""
    r = np.concatenate([[0], np.cumsum(soft(np.diff(b), w, mode='nearest'))]); return r+(b-r).mean()
near = lambda a, b: b[np.abs(b[:, None]-a[None]).argmin(0)]
def beats(name):
    who, at, bpm, take, real, bounce, k = FILMED[name]; m = Dancer(who); long = take*60/bpm; per = 60/real; a, z = at-.8, min(at+long+.8, m.n/m.fps-.05)
    if not bounce:
        # a sway: her sides, one every two beats (one of them takes three: she lets a beat go by and changes over). Where her hips are furthest over, most tilted, and stand still
        feet = (m.p('LeftFoot')+m.p('RightFoot'))/2; side = m.p('Hips')[:, 0]-feet[:, 0]; tilt = (m.p('LeftUpLeg')-m.p('RightUpLeg'))[:, 1]; A, B = (to_and_fro(m, x, 16, 50, at-1, z+1.3) for x in (side, tilt)); u = np.arange(at-.7, z+.9, 1/240); v = soft(np.abs(CubicSpline(np.arange(m.n)/m.fps, side)(u, 1)), 12); q = np.array([u[i] for i in range(12, len(v)-12) if v[i] == v[i-12:i+13].min() and v[i] < .12])
        A = A[A > at-.1]; far = [A[0]]
        for x in A[1:]:
            if x-far[-1] > .7*2*per: far.append(x)
        far = np.array(far); s = (near(far, A)+near(far, B)+near(far, q))/3-AFTER['stop']; n = np.concatenate([[0], np.cumsum(np.clip(np.round(np.diff(s)/per), 2, 3))]); b = even(np.interp(np.arange(0, n[-1]+1), n, s), 1.1)
    else:
        low = to_and_fro(m, m.p('Hips')[:, 1], *bounce, a, z, -1)-AFTER['hips']; nod = to_and_fro(m, (m.p('Head')-m.p('Hips'))[:, 1], *bounce, a, z, -1)-AFTER['hips']; b = low
        if k: q = near(b, path(does(m, a-2, z+2), a, z, per)); b = np.where(np.abs(q-b) < .25*per, b*(1-k)+q*k, b)
        q = near(b, nod); b = even(np.where(np.abs(q-b) < .2*per, b*.75+q*.25, b), .9)
    b = b-at; i = np.abs(b).argmin(); i += b[i] < -.12; b = b[i:]; b = b[b <= long+.2]; n = min(take, (len(b)-1)//8*8); return np.maximum(0, b[:n+1])
def check(music):
    w = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', music, '-ac', '1', '-ar', '22050', '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32); _, t, Z = stft(w, 22050, nperseg=1024, noverlap=914, boundary=None, padded=False); M = np.log1p(50*np.abs(Z)); e = np.maximum(np.diff(M, axis=1), 0).sum(0); e = np.maximum(soft(e, 1)-soft(e, 40), 0); k = [i for i in range(9, len(e)-9) if e[i] == e[i-9:i+10].max() and e[i] > 1.5*e.std()]; per = 60/140; h, x = np.histogram(t[1:][k] % per, 40, (0, per), weights=e[k]); first = x[h.argmax()]+per/80; print(f'the music: its first beat {first:.3f} s in (it begins 2.017 s into the dance)')
    for who in ('003_NOT01', '002_SIM01', '001_SAK01'):
        m = Dancer(f'C86unitychan_{who}_Final')
        for a in (30, 80, 130, 180): b = path(does(m, a-2, a+29), a, a+27, per); z = np.exp(2j*np.pi*(b-2.0167-first)/per); d = np.angle(z.mean())/(2*np.pi); r = np.angle(z*np.exp(-2j*np.pi*d))/(2*np.pi); print(f'  {who} from {a} s: {d*per*1000:+.0f} ms, ±{r.std()*per*1000:.0f} ({len(b)} beats)')
if __name__ == '__main__':
    if '--check' in sys.argv: check(sys.argv[-1]); sys.exit()
    for name in FILMED:
        b = beats(name); g = np.diff(b); print(f"  // {60/g.mean():.1f} a minute; a beat of hers is {g.min()/g.mean():.2f} to {g.max()/g.mean():.2f} of that\n  {name}: [{', '.join(str(int(round(x*100))) for x in b)}],")
