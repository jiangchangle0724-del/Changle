"""What no recording has, laid over one on her (onto.py): a lean towards whoever watches, a finger that says come here, a kiss blown. Her hand goes to
places on her own head or chest, or in front of her, and back to where the recording has it; what it leaves alone goes on underneath."""
import gzip, json, struct
import numpy as np
from quat import *
from onto import BONES, REST, UP, SIDES, FINGERS, SITE, Onto, Dancer
_b = gzip.open(SITE/'public/models/dancer/fig/person.fig.gz').read(); CURL = {k: np.array(v) for k, v in json.loads(_b[8:8+struct.unpack('<I', _b[4:8])[0]])['curls'].items()}
# (how far each joint of a finger is bent, degrees, from its root on; thumb, index, middle, ring, little; how far it goes off to its side)
HANDS = {'easy': ([12, 14, 10], [14, 22, 12], [18, 26, 14], [22, 30, 16], [24, 32, 18]), 'flat': ([4, 4, 2], [2, 4, 2], [2, 4, 2], [3, 5, 2], [4, 6, 3]), 'open': ([-4, 0, 0], [-6, 2, 0], [-4, 4, 2], [-2, 8, 4], [-4, 10, 5]),
         'give': ([-2, 2, 0], [-4, 2, 0], [0, 5, 2], [3, 9, 4], [2, 13, 6]), 'point': ([30, 34, 26], [2, 4, 2], [62, 84, 48], [66, 86, 50], [66, 84, 48]), 'hook': ([30, 34, 26], [34, 66, 42], [62, 84, 48], [66, 86, 50], [66, 84, 48]), 'pinch': ([22, 20, 14], [30, 34, 14], [34, 36, 16], [40, 42, 20], [44, 46, 22]), 'hip': ([-8, 6, 4], [10, 14, 8], [13, 16, 8], [15, 18, 8], [17, 20, 10]),
         'hair': ([6, 12, 8], [22, 30, 16], [24, 32, 18], [26, 34, 18], [24, 32, 18]), 'bye': ([4, 8, 4], [52, 30, 14], [56, 32, 14], [60, 34, 16], [60, 34, 16]), 'shh': ([24, 26, 16], [4, 6, 3], [58, 76, 40], [64, 82, 46], [64, 82, 46])}
def turn(ax, deg): a = np.radians(np.asarray(deg, float))/2; ax = unit(ax); return np.concatenate([np.sin(a)[..., None]*ax, np.cos(a)[..., None]], -1)
def ease(x): x = np.clip(x, 0, 1); return x*x*x*(x*(6*x-15)+10)
def track(keys, t):
    """keys: [(when, value)], eased from one to the next and standing at the ends; a value: a number or a few"""
    T = np.array([k[0] for k in keys], float); V = np.array([k[1] for k in keys], float); i = np.clip(np.searchsorted(T, t, side='right')-1, 0, len(T)-2); u = ease((t-T[i])/np.maximum(T[i+1]-T[i], 1e-9)); return V[i]+(V[i+1]-V[i])*(u if V.ndim == 1 else u[:, None])
class Gest:
    def __init__(s, o, t0=0.): s.o, s.n, s.t = o, o.m.n, np.arange(o.m.n)/o.m.fps-t0
    def lean(s, keys, back=.085, down=.05, hips=.45, neck=.85):
        """her trunk bent forward (degrees over time): part of it at her hips, which go back and down a little as they would, the rest up her spine; her neck brings her face up again"""
        o = s.o; a = track(keys, s.t); side = np.array([1., 0, 0]); parts = {'Hips': hips, 'Spine': .2, 'Spine1': .2, 'Spine2': .15}; whole = np.zeros(s.n); k = a/30; way = qrot(o.W['Hips'], [0, 0, 1.])*[1, 0, 1]; way = unit(way); ax = np.cross([0, 1., 0], way)
        for b in ('Hips', 'Spine', 'Spine1', 'Spine2'): whole = whole+a*parts[b]; o.W[b] = qmul(turn(ax, whole), o.W[b])
        for x in SIDES:
            for b in BONES:
                if b in o.W and b.startswith(x) and not any(q in b for q in ('UpLeg', 'Leg', 'Foot', 'Toe')): o.W[b] = qmul(turn(ax, whole), o.W[b])
        for b, u in (('Neck', .5), ('Head', neck)): o.W[b] = qmul(turn(ax, whole*(1-u)), o.W[b])
        o.hips += -way*(back*k)[:, None]-np.array([0, 1., 0])*(down*np.abs(k))[:, None]; o.reach()
    def look(s, keys):
        """over her shoulder (degrees over time, her left more): a little of it in her back, her arms with that, the rest in her neck"""
        o = s.o; a = track(keys, s.t); up = [0, 1., 0]; whole = np.zeros(s.n)
        for b, k in (('Spine1', .10), ('Spine2', .14)): whole = whole+a*k; o.W[b] = qmul(turn(up, whole), o.W[b])
        for x in SIDES:
            for b in BONES:
                if b in o.W and b.startswith(x) and not any(q in b for q in ('UpLeg', 'Leg', 'Foot', 'Toe')): o.W[b] = qmul(turn(up, whole), o.W[b])
        for b, k in (('Neck', .30), ('Head', .76)): o.W[b] = qmul(turn(up, whole+a*k), o.W[b])
    def sway(s, keys):
        """her hips to one side (metres, her left more), her shoulders left where they were and the line of her hips tipped with it"""
        o = s.o; d = track(keys, s.t); way = unit(qrot(o.W['Hips'], [0, 0, 1.])*[1, 0, 1]); left = np.cross([0, 1., 0], way); o.hips += left*d[:, None]-np.array([0, 1., 0])*(np.abs(d)*.12)[:, None]; tip = d*130
        o.W['Hips'] = qmul(turn(way, tip), o.W['Hips'])
        for b, u in (('Spine', .5), ('Spine1', 0.), ('Spine2', -.35)): o.W[b] = qmul(turn(way, tip*u), o.W[b])
        o.reach()
    def spot(s, where, at):
        """a place on her (metres from a bone, the way she stood at rest) through the whole recording"""
        P = s.o.places(); return P[where]+qrot(s.o.W[where], np.asarray(at, float))
    def hand(s, x, keys, when, elbow=(.5, -1., -.25)):
        """her hand over `when` (start, there, back, done): keys [(when, bone, [place from that bone, as at rest], [the way her fingers point], [the way her palm looks])], ways as she'd say them: her left, up, forward; `elbow`: where that goes (one for all of it, or one for each key)"""
        o = s.o; a, f, h = x+'Arm', x+'ForeArm', x+'Hand'; sg = 1. if x == 'Left' else -1.; P = o.places(); w = track([(when[0], 0.), (when[1], 1.), (when[2], 1.), (when[3], 0.)], s.t); on = w > 1e-4; was = P[h]
        W0 = {b: o.W[b].copy() for b in (a, f, h)}; spots = [s.spot(k[1], k[2]) for k in keys]; T = np.array([k[0] for k in keys], float); i = np.clip(np.searchsorted(T, s.t, side='right')-1, 0, max(0, len(T)-2)); j = np.minimum(i+1, len(T)-1); u = ease((s.t-T[i])/np.maximum(T[j]-T[i], 1e-9)); u = np.where(j == i, 0, u)
        S = np.stack(spots); r = np.arange(s.n); to = S[i, r]*(1-u[:, None])+S[j, r]*u[:, None]; base = lambda b: qmul(o.W[b], [0, 0, 0, 1.]); ways = []
        for k in keys:
            fr = k[1] if k[1] in ('Head', 'Hips') else 'Spine2'; q = o.W[fr]; ways.append((qrot(q, unit(k[3])), qrot(q, unit(k[4]))))
        F = np.stack([q[0] for q in ways]); G = np.stack([q[1] for q in ways]); fd = unit(F[i, r]*(1-u[:, None])+F[j, r]*u[:, None]); pd = unit(G[i, r]*(1-u[:, None])+G[j, r]*u[:, None])
        to = was*(1-w[:, None])+to*w[:, None]; A = P[a]; up, low = REST[f]-REST[a], REST[h]-REST[f]; la, lb = np.linalg.norm(up), np.linalg.norm(low); d = to-A; c = np.clip(np.linalg.norm(d, axis=1), abs(la-lb)+.02, (la+lb)*.995); d = unit(d); ax = unit(np.cross(low, [0, 0, 1.]))
        # (where her elbow was, going over to where it's wanted)
        e0 = P[f]-A; e0 = unit(e0-(e0*d).sum(1, keepdims=True)*d); el = np.broadcast_to(np.asarray(elbow, float), (len(keys), 3)) if np.ndim(elbow) == 1 else np.asarray(elbow, float); el = el[i]*(1-u[:, None])+el[j]*u[:, None]; e1 = qrot(o.W['Spine2'], unit(el*[sg, 1, 1])); e1 = unit(e1-(e1*d).sum(1, keepdims=True)*d); e = unit(e0*(1-w[:, None])+e1*w[:, None]); al = (la*la-lb*lb+c*c)/(2*c); E = A+d*al[:, None]+e*np.sqrt(np.maximum(0, la*la-al*al))[:, None]; H = A+d*c[:, None]; hin = unit(np.cross(E-A, H-E)); flip = (hin*qrot(o.W[a], ax)).sum(1) < 0; hin0 = qrot(W0[a], ax); hin = unit(hin*w[:, None]+hin0*(1-w[:, None])*np.where((hin*hin0).sum(1) < 0, 0., 1.)[:, None]+1e-9)
        Wa, Wf = mat2q(frame(E-A, hin)@frame(up, ax).T), mat2q(frame(H-E, hin)@frame(low, ax).T)
        across = unit(np.cross(pd, fd))*sg; palm = frame(REST[x+'HandMiddle1']-REST[h], REST[x+'HandIndex1']-REST[x+'HandPinky1']); Wh = mat2q(frame(fd, across)@palm.T); new = {a: Wa, f: Wf, h: Wh}
        for b in (a, f, h):
            q = qslerp(W0[b], new[b], ease(np.clip(w*1.6, 0, 1))) if b != h else qslerp(W0[h], new[h], w)
            for g in (BONES if b == h else []):
                if g.startswith(h) and g != h and g in o.W: o.W[g] = qmul(q, qmul(qinv(W0[h]), o.W[g]))
            o.W[b] = np.where(on[:, None], q, W0[b])
    def fingers(s, x, keys, when, close=0.):
        """how her fingers are held over `when`: keys [(when, name of HANDS)]"""
        o = s.o; h = x+'Hand'; w = track([(when[0], 0.), (when[1], 1.), (when[2], 1.), (when[3], 0.)], s.t)
        for q, g in enumerate(FINGERS):
            up = o.W[h]; was = {j: o.W[f'{h}{g}{j}'].copy() for j in (1, 2, 3)}; old = o.W[h]
            for j in (1, 2, 3):
                b = f'{h}{g}{j}'; deg = track([(t, HANDS[n][q][j-1]) for t, n in keys] if len(keys) > 1 else [(keys[0][0], HANDS[keys[0][1]][q][j-1])]*2, s.t); loc0 = qmul(qinv(old), was[j]); old = was[j]; loc1 = turn(CURL[b], deg); up = qmul(up, qslerp(loc0, loc1, w)); o.W[b] = up
