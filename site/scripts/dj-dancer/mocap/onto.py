"""A real dancer's motion on her, whole: hips, back, head, collarbones, arms, every finger, and her feet where theirs stood.
(Dec 31; Steve: "感觉她的舞步不够真实，可以学一些kpop 或者其他舞蹈的真实舞步，目前看起来还有点像ai". The dances before had no fingers, a head
kept to the camera, their accents smoothed away, and were seconds long.) Nothing here is evened out: a hit stays a hit.

Each limb points where the dancer's points; her elbows and knees bend about their own hinges (found from the dancer's motion, since
a rest pose with straight arms doesn't tell); a collarbone goes only as far from hanging easy as the dancer's; her feet are where the
dancer's stood, in her legs' length to theirs, her shoes on the floor and never in it, her hips low enough to reach. Where the dance
wanders over the stage (slowly) is taken out by shifting each step where it comes down, so no standing foot slides.

usage: python3 onto.py '{"dancer": "<name>", "id": "own-idol", "from": 29.6843, "bpm": 140, "take": 128, "shoe": "club", ...}'
(from: the first filmed beat, seconds of the dancer's; take: how many are filmed; and lead 4 / tail 2 beats of it before and after, hands: whose
fingers if they're a file of their own, home [.8, 1.]: how much of the wandering comes out, to the side and to and fro, soft: how much of the
dancer's fingers) MOTION: where read.ts wrote the dancers' numbers. -> FILM_WORK/dance/<id>.bin.gz, for ../film/take.py. It never goes on the site."""
import gzip, json, os, struct, sys
from pathlib import Path
import numpy as np
from quat import *
HERE = Path(__file__).resolve().parent; SITE = HERE.parents[2]; WORK = Path(os.environ.get('FILM_WORK') or Path.home()/'dj-film'); MOTION = Path(os.environ.get('MOTION') or WORK/'motion')
SIDES = ('Left', 'Right'); FINGERS = ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')
def her():
    b = gzip.open(SITE/'public/models/dancer/fig/party.fig.gz').read(); f = json.loads(b[8:8+struct.unpack('<I', b[4:8])[0]]); return f['bones'], {k: np.array(v) for k, v in f['rest'].items()}, f['parent']
BONES, REST, UP = her()     # (her bones' rest turns are none; their places are how she stands)
def named(first):
    """what the dancers' files call her bones: Unity-Chan's, and a Biped's (Rocketbox)"""
    m = {b: f'Character1_{b}' for b in ('Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head')}
    if first.startswith('Bip01'): m = {'Hips': 'Bip01_Pelvis', **{b: f'Bip01_{b}' for b in m if b != 'Hips'}}
    for s in SIDES:
        c = s[0]
        for n, r in (('Shoulder', 'Clavicle'), ('Arm', 'UpperArm'), ('ForeArm', 'Forearm'), ('Hand', 'Hand'), ('UpLeg', 'Thigh'), ('Leg', 'Calf'), ('Foot', 'Foot'), ('ToeBase', 'Toe0')): m[s+n] = f'Bip01_{c}_{r}' if first.startswith('Bip01') else f'Character1_{s}{n}'
        for k, f in enumerate(FINGERS):
            for i in range(1, 5): m[f'{s}Hand{f}{i}'] = f"Bip01_{c}_Finger{k}{'' if i == 1 else i-1}" if first.startswith('Bip01') else f'Character1_{s}Hand{f}{i}'
    return m
class Dancer:
    def __init__(s, name):
        h = json.load(open(MOTION/f'{name}.json')); s.name, s.fps, s.n = name, h['fps'], h['frames']; a = np.fromfile(MOTION/f'{name}.f32', np.float32).reshape(s.n+1, len(h['bones']), 7); s.rest, s.a = a[0], a[1:]; at = {b: i for i, b in enumerate(h['bones'])}; s.ix = {k: at[v] for k, v in named(h['bones'][0]).items() if v in at}
    def p(s, b): return s.a[:, s.ix[b], :3]*.01
    def rp(s, b): return s.rest[s.ix[b], :3]*.01
    def turn(s, b): return qmul(s.a[:, s.ix[b], 3:], qinv(s.rest[s.ix[b], 3:]))     # (how far a bone has turned from its rest, in the world)
def hinge(m, a, b, c):
    """the way a joint's hinge lies as the dancer stood at rest: from every frame it's well bent in"""
    u, v = unit(m.p(b)-m.p(a)), unit(m.p(c)-m.p(b)); n = np.cross(u, v); k = np.linalg.norm(n, axis=1) > .35; return unit(qrot(qinv(m.turn(a)[k]), n[k]).sum(0))
class Onto:
    def __init__(s, m, shoe, home=(.8, 1.), hands=None):
        s.m, s.hands, s.T = m, hands or m, {b: m.turn(b) for b in m.ix}; s.W = {b: s.T[b] for b in ('Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head')}; s.legs_ = {}
        size = lambda P: sum(np.linalg.norm(P(x+b)-P(x+a)) for x in SIDES for a, b in (('UpLeg', 'Leg'), ('Leg', 'Foot')))
        s.k = size(REST.get)/size(m.rp); s.hips = REST['Hips']+(m.p('Hips')-m.rp('Hips'))*s.k     # (she's in heels: her hips stand higher than her legs are long)
        for x in SIDES: s.collar(x); s.arm(x); s.leg(x)
        s.feet(json.load(open(HERE/'shoes.json'))[shoe], home)
    def collar(s, x):
        b, S = x+'Shoulder', qinv(s.T['Spine2']); r = qmul(S, s.T[b]); y = qrot(S, unit(s.m.p(x+'ForeArm')-s.m.p(x+'Arm')))[:, 1]; q = r[y < np.sort(y)[max(20, s.m.n//40)]]; q = np.where((q@q[0])[:, None] < 0, -q, q)     # (how it is when the arm hangs lowest)
        s.W[b] = qmul(s.T['Spine2'], qmul(r, qinv(unit(q.mean(0)))))
    def arm(s, x):
        m, T, (a, f, h) = s.m, s.T, (x+'Arm', x+'ForeArm', x+'Hand'); up, low = REST[f]-REST[a], REST[h]-REST[f]; ax = unit(np.cross(low, [0, 0, 1.]))
        s.W[a] = qmul(T[a], mat2q(frame(m.rp(f)-m.rp(a), hinge(m, a, f, h))@frame(up, ax).T)); s.W[f] = mat2q(frame(m.p(h)-m.p(f), qrot(s.W[a], ax))@frame(low, ax).T)
        palm = lambda P: frame(P(x+'HandMiddle1')-P(h), P(x+'HandIndex1')-P(x+'HandPinky1')); al = mat2q(palm(m.rp)@palm(REST.get).T); s.W[h] = qmul(T[h], al)
        g = s.hands; on = (lambda b: T[b]) if g is m else (lambda b: qmul(T[h], qmul(qinv(g.turn(h)), g.turn(b))[:m.n]))
        for q in FINGERS:
            for j in (1, 2, 3):
                b, nx, pv = (f'{x}Hand{q}{i}' for i in (j, j+1, j-1)); hers = REST[nx]-REST[b] if nx in REST else REST[b]-REST[pv]; theirs = m.rp(nx)-m.rp(b) if nx in m.ix else m.rp(b)-m.rp(pv); s.W[b] = qmul(on(b), qmul(qfromto(qrot(al, hers), theirs), al))
    def leg(s, x):
        m, T, (u, l, f, t) = s.m, s.T, (x+'UpLeg', x+'Leg', x+'Foot', x+'ToeBase'); d1, d2 = REST[l]-REST[u], REST[f]-REST[l]; ax = np.array([1., 0, 0]); ax = unit(ax-(ax@unit(d1))*unit(d1)); W1 = qmul(T[u], mat2q(frame(m.rp(l)-m.rp(u), hinge(m, u, l, f))@frame(d1, ax).T)); W2 = mat2q(frame(m.p(f)-m.p(l), qrot(W1, ax))@frame(d2, ax).T)
        flat = lambda v: v*[1, 0, 1]; s.W[f] = qmul(T[f], qfromto(flat(REST[t]-REST[f]), flat(m.rp(t)-m.rp(f)))); s.legs_[x] = W1, W2, ax     # (flat on the floor is flat on the floor: only which way it points is lined up)
    def stands(s, x):
        """how much a foot stands (0 to 1): its ball near its lowest, and hardly going anywhere"""
        p = s.m.p(x+'ToeBase'); y = p[:, 1]-np.percentile(p[:, 1], 2); v = lowpass(np.linalg.norm(np.gradient(p, axis=0), axis=1)[:, None]*s.m.fps, .08, s.m.fps)[:, 0]; return lowpass((np.clip((.035-y)/.0175, 0, 1)*np.clip((.35-v)/.175, 0, 1))[:, None], .07, s.m.fps)[:, 0]
    def feet(s, shoe, home):
        m, k, n, fps = s.m, s.k, s.m.n, s.m.fps; s.hips[:, [0, 2]] = m.p('Hips')[:, [0, 2]]*k; s.stand = {x: s.stands(x) for x in SIDES}; goal, off = {}, []; around = lambda v, r: np.array([v[max(0, i-r):i+r+1].max() for i in range(n)]); top = lambda x: s.hips+qrot(s.W['Hips'], REST[x+'UpLeg']-REST['Hips'])
        for x in SIDES:
            u, l, f, t = (x+b for b in ('UpLeg', 'Leg', 'Foot', 'ToeBase')); W1, W2, _ = s.legs_[x]; ball = m.p(t)*k; ball[:, 1] = REST[t][1]+(m.p(t)-m.rp(t))[:, 1]*k; goal[x] = ball+qrot(s.W[f], REST[f]-REST[t]); off.append(goal[x]-(top(x)+qrot(W1, REST[l]-REST[u])+qrot(W2, REST[f]-REST[l])))
        # (her hips over her feet as the dancer's were: hers are wider, her foot shorter)
        w = np.stack([s.stand[x] for x in SIDES], 1)+.05; o = (np.stack(off, 1)*w[..., None]).sum(1)/w.sum(1, keepdims=True); o[:, 1] = 0; s.hips += lowpass(o, .7, fps)
        for x in SIDES:
            low = np.stack([qrot(s.W[x+'Foot'], np.broadcast_to(q, (n, 3)))[:, 1] for q in np.array(shoe[x])-REST[x+'Foot']], 1).min(1)+goal[x][:, 1]; goal[x][:, 1] += lowpass(around(np.maximum(0, -low), 2)[:, None], .09, fps)[:, 0]-np.maximum(0, low)*lowpass((s.stand[x] > .6).astype(float)[:, None], .12, fps)[:, 0]
        # where it wanders, taken out: her hips by it as it goes, each foot by what it was when the foot came down
        D = lowpass(s.hips[:, [0, 2]], 2., fps)*np.array(home); s.hips[:, [0, 2]] -= D; t = np.arange(n, dtype=float)
        for x in SIDES:
            e = np.flatnonzero(np.diff(np.r_[0, (s.stand[x] > .5).astype(int), 0])); at, d = [], []
            for p, q in zip(e[::2], e[1::2]):
                if q-p >= 2: at += [p, q-1]; d += [D[p:q].mean(0)]*2
            at, d = np.array(at, float), np.array(d); i = np.clip(np.searchsorted(at, t, side='right')-1, 0, len(at)-2); v = np.clip((t-at[i])/np.maximum(at[i+1]-at[i], 1e-6), 0, 1); v = v*v*(3-2*v); goal[x][:, [0, 2]] -= d[i]*(1-v[:, None])+d[i+1]*v[:, None]
        # her hips low enough for the feet that stand
        need = np.zeros(n); long = {x: (np.linalg.norm(REST[x+'Leg']-REST[x+'UpLeg']), np.linalg.norm(REST[x+'Foot']-REST[x+'Leg'])) for x in SIDES}
        for x in SIDES: d = goal[x]-top(x); need = np.maximum(need, (s.stand[x] > .3)*np.maximum(0, -d[:, 1]-np.sqrt(np.maximum(0, (sum(long[x])*.988)**2-(d[:, [0, 2]]**2).sum(1)))))
        s.hips[:, 1] -= lowpass(around(need, int(.12*fps))[:, None], .2, fps)[:, 0]
        s.goal, s.long = goal, long; s.reach()
    def reach(s):
        """her legs from her hips, wherever those are, to where her feet are to be"""
        for x in SIDES:
            u, l, f = (x+b for b in ('UpLeg', 'Leg', 'Foot')); W1, _, ax = s.legs_[x]; (a, b), h = s.long[x], s.hips+qrot(s.W['Hips'], REST[x+'UpLeg']-REST['Hips']); to = s.goal[x]-h; c = np.linalg.norm(to, axis=1); d = unit(to); L = a+b; r = .985*L; c = np.maximum(np.where(c > r, r+(.9975*L-r)*(1-np.exp(-(c-r)/(.9975*L-r))), c), abs(a-b)+1e-3)     # (a knee never snaps straight)
            hw = qrot(W1, ax); hw = unit(hw-(hw*d).sum(1, keepdims=True)*d); al = (a*a-b*b+c*c)/(2*c); kn = h+d*al[:, None]+np.cross(d, hw)*np.sqrt(np.maximum(0, a*a-al*al))[:, None]; s.W[u] = mat2q(frame(kn-h, hw)@frame(REST[l]-REST[u], ax).T); s.W[l] = mat2q(frame(h+d*c[:, None]-kn, hw)@frame(REST[f]-REST[l], ax).T)
    def places(s):
        P = {'Hips': s.hips}
        for b in BONES:
            if UP[b] in P and UP[b] in s.W: P[b] = P[UP[b]]+qrot(s.W[UP[b]], REST[b]-REST[UP[b]])
        return P
    def write(s, id, t0, bpm, take, lead=4, tail=2, soft=.8, wide=.86, fps=30, still=False):
        """a stretch of it as a dance file for her page, and where the film's camera is, frame by frame: with her, a little towards the side she reaches to, so nothing of her leaves the picture (`wide` metres from its middle)"""
        per = 60/bpm; B = lead+take+tail; N = round(B*per*fps); t = (t0-lead*per+np.arange(N)/N*B*per)*s.m.fps; assert 0 <= t[0] and t[-1] < s.m.n-1, ('no room', t[0]/s.m.fps, t[-1]/s.m.fps, s.m.n/s.m.fps); f = np.floor(t).astype(int); u = t-f; names = [b for b in BONES if b in s.W]; Q = np.zeros((N, len(names), 4)); at = lambda x: x[f]*(1-u[:, None])+x[f+1]*u[:, None]
        for k, b in enumerate(names):
            l = s.W[b] if UP[b] is None else qmul(qinv(s.W[UP[b]]), s.W[b]); q = qslerp(l[f], l[f+1], u); q = qslerp(np.broadcast_to([0, 0, 0, 1.], q.shape), q, np.full(N, soft)) if 'Hand' in b and not b.endswith('Hand') else q; Q[:, k] = np.where(q[:, 3:] < 0, -q, q)
        P = s.places(); tips = [P[b]+qrot(s.W[b], REST[b]-REST[b[:-1]+'2']) for b in (f'{x}Hand{g}3' for x in SIDES for g in FINGERS)]; hips = at(P['Hips']); X = np.stack([at(p)[:, 0] for p in [*P.values(), *tips]], 1); lo, hi = X.min(1), X.max(1); cam = lowpass((hips[:, 0]+((lo+hi)/2-hips[:, 0])*.35)[:, None], .6, fps)[:, 0]
        for _ in range(40):
            push = np.maximum(0, hi-cam-wide)-np.maximum(0, cam-lo-wide)
            if np.abs(push).max() < .004: break
            cam += lowpass(np.array([(w := push[max(0, j-6):j+7])[np.abs(w).argmax()] for j in range(N)])[:, None], .35, fps)[:, 0]
        if still: cam[:] = 0     # (she goes somewhere on purpose: the film's picture follows her, ../film/take.py)
        head = dict(id=id, fps=fps, frames=N, beats=B, beat=round(per, 5), bpm=round(bpm, 1), energy=0, bones=names, mm=.2, own=True, lead=lead, take=take, cam=[round(float(c), 4) for c in cam]); j = json.dumps(head, separators=(',', ':')).encode(); j += b' '*(-(4+len(j)) % 4); out = WORK/'dance'/f'{id}.bin.gz'; out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(gzip.compress(struct.pack('<I', len(j))+j+np.round(Q*32767).astype(np.int16).tobytes()+np.round((hips-REST['Hips'])*5000).astype(np.int16).tobytes(), 6)); a, z = int(lead/B*N), int((lead+take)/B*N); print(out, f'{take} beats at {bpm:.1f}, {take*per:.1f} s; her hips go {hips[a:z, 0].min():.2f} to {hips[a:z, 0].max():.2f} m across, {hips[a:z, 2].min():.2f} to {hips[a:z, 2].max():.2f} to and fro; she reaches {(cam-lo)[a:z].max():.2f} and {(hi-cam)[a:z].max():.2f} from the camera')
if __name__ == '__main__':
    o = json.loads(sys.argv[1]); d = Onto(Dancer(o['dancer']), o['shoe'], o.get('home', (.8, 1.)), Dancer(o['hands']) if o.get('hands') else None); d.write(o['id'], o['from'], o['bpm'], o['take'], **{k: o[k] for k in ('lead', 'tail', 'soft', 'wide', 'still') if k in o})
