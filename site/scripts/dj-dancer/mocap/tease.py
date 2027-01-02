"""A dance of our own for the soft outfits (Jan 1; Steve: "和相衬的新舞蹈"): her hips and feet are a real dancer's sway (Rocketbox's f_dancing_affective, MIT, as
in a mirror: nobody has seen it that way round), her arms are set to it beat by beat: a hand down her from collarbone to hip, both up into her hair and
down her sides again, one finger that calls, wrists crossed over her head, a finger on her lips. usage: python3 tease.py -> FILM_WORK/dance/own-tease.bin.gz"""
import json, sys
import numpy as np
from onto import MOTION, Onto, Dancer
from gest import *
SRC, AT, TAKE = 'rb-f_dancing_affective', 8.0, 32; LONG = 406/24; FILED = TAKE*60/LONG     # (406 pictures: two films of sixteen beats)
OWN = np.array([17, 69, 122, 176, 231, 286, 340, 392, 443, 493, 543, 594, 645, 700, 756, 812, 868, 922, 976, 1032, 1087, 1139, 1190, 1238, 1287, 1335, 1384, 1433, 1481, 1530, 1581, 1635, 1690])/100     # (her own beats: film/beats.ts `sway`)
def mirrored(src, name):
    """a recording seen in a mirror: each bone turned from its rest as the other side's was, the other way round"""
    h = json.load(open(MOTION/f'{src}.json')); B = h['bones']; a = np.fromfile(MOTION/f'{src}.f32', np.float32).reshape(-1, len(B), 7).astype(float); side = lambda b: b.replace(' L ', ' # ').replace(' R ', ' L ').replace(' # ', ' R ').replace('_L_', '_#_').replace('_R_', '_L_').replace('_#_', '_R_'); ix = [B.index(side(b)) if side(b) in B else i for i, b in enumerate(B)]; n = sum(i != j for i, j in enumerate(ix))
    rest = a[0]; m = a[:, ix].copy(); m[..., 0] *= -1; t = qmul(m[..., 3:], np.broadcast_to(qinv(rest[ix, 3:]), m[..., 3:].shape)); t[..., 1] *= -1; t[..., 2] *= -1; m[..., 3:] = qmul(t, np.broadcast_to(rest[:, 3:], t.shape)); m[0] = rest; json.dump({**h, 'name': name}, open(MOTION/f'{name}.json', 'w')); m.astype(np.float32).tofile(MOTION/f'{name}.f32'); return n
if __name__ == '__main__':
    print('swapped', mirrored(SRC, 'tease'), 'bones'); o = Onto(Dancer('tease'), 'party'); t = lambda b: float(AT+np.interp(b, np.arange(33), OWN)); g = Gest(o, 0.)
    # a little more in her hips than the recording has, and her trunk after them
    k = [(t(-.0), 0)]+[(t(b), .030*(1 if b % 4 == 1 else -1)) for b in range(1, 32, 2)]+[(t(32), 0)]; g.sway(k)
    g.lean([(t(18.5), 0), (t(20), 20), (t(22.6), 22), (t(24.2), 0)])
    S, H, P = 'Spine2', 'Head', 'Hips'
    # her right hand: collarbone, down her front, her hip, and off it
    g.hand('Right', [(t(1.4), S, [.045, .120, .150], [.62, .55, -.56], [.10, -.62, -.78]), (t(3.0), S, [-.035, -.010, .185], [.72, .10, -.68], [-.10, .05, -1.]), (t(4.6), P, [-.060, .150, .150], [.66, -.30, -.68], [-.02, .05, -1.]), (t(6.0), P, [-.165, .020, .075], [.20, -.90, .30], [.85, .0, -.52]), (t(7.4), P, [-.36, .10, .14], [-.55, -.60, .58], [.35, -.30, -.88])], (t(.1), t(1.3), t(7.3), t(8.6)), (.7, -.8, -.3)); g.fingers('Right', [(t(1.3), 'easy'), (t(3), 'flat'), (t(6), 'flat'), (t(7.3), 'open')], (t(.1), t(1.3), t(7.3), t(8.6)))
    # both up into her hair, held there while she sways, and down her neck, her sides, to her hips
    for x, s in (('Right', -1), ('Left', 1)):
        g.hand(x, [(t(10.0), H, [s*.105, -.085, .060], [-s*.20, .93, -.30], [-s*.92, -.10, -.38]), (t(11.3), H, [s*.125, .060, -.015], [-s*.45, .72, -.52], [-s*.80, -.35, -.50]), (t(13.6), H, [s*.120, .085, -.045], [-s*.50, .62, -.60], [-s*.76, -.35, -.55]), (t(15.0), H, [s*.095, -.130, .050], [-s*.35, .88, -.32], [-s*.88, -.05, -.47]), (t(16.2), S, [s*.155, -.035, .205], [-s*.74, .12, -.66], [-s*.40, -.15, -.90]), (t(17.3), P, [s*.150, .170, .060], [-s*.35, -.55, .75], [-s*.92, -.10, -.35]), (t(18.3), P, [s*.185, .030, .040], [-s*.10, -.92, .36], [-s*.96, .0, -.28])], (t(8.6), t(9.9), t(18.2), t(19.4) if x == 'Right' else t(25.0)) if x == 'Right' else (t(8.6), t(9.9), t(23.4), t(25.2)), [(1., -.15, .10), (1., .25, -.05), (1., .25, -.10), (.8, -.60, .0), (.6, -1., -.20), (.8, -.95, -.35), (1., -.7, -.55)])
        g.fingers(x, [(t(9.9), 'flat'), (t(11.3), 'hair'), (t(13.8), 'hair'), (t(15), 'flat'), (t(18.2), 'flat')], (t(8.6), t(9.9), t(18.2), t(19.4)) if x == 'Right' else (t(8.6), t(9.9), t(23.4), t(25.2)))
    # one finger: come
    C = (t(18.7), t(19.8), t(22.8), t(23.9)); g.hand('Right', [(t(19.8), S, [-.150, .080, .250], [.16, .92, .25], [.18, .22, -.96]), (t(22.8), S, [-.120, .095, .265], [.14, .92, .30], [.14, .26, -.95])], C, (.85, -.9, .05)); g.fingers('Right', [(C[1], 'point'), (t(20.5), 'hook'), (t(21.1), 'point'), (t(21.8), 'hook'), (t(22.6), 'point')], C)
    # wrists crossed over her head, opened out and down, and a finger on her lips
    for x, s in (('Right', -1), ('Left', 1)):
        g.hand(x, [(t(26.0), H, [-s*.030, .300, .030], [-s*.30, .94, .10], [s*.25, .10, .96]), (t(27.4), H, [-s*.040, .310, .020], [-s*.25, .96, .05], [s*.30, .05, .95]), (t(28.8), S, [s*.400, .120, .120], [s*.80, .35, .48], [-s*.10, -.80, .58])], (t(24.6), t(25.9), t(28.7), t(30.0)), (1., .5, .1)); g.fingers(x, [(t(25.9), 'easy'), (t(27.5), 'open'), (t(28.7), 'give')], (t(24.6), t(25.9), t(28.7), t(30.0)))
    L = (t(29.6), t(30.6), t(31.6), t(32.8)); g.hand('Right', [(t(30.6), H, [-.030, -.190, .128], [.12, .98, .10], [.95, -.10, -.28]), (t(31.6), H, [-.034, -.196, .132], [.12, .98, .10], [.95, -.10, -.28])], L, (.8, -.9, .1)); g.fingers('Right', [(L[1], 'shh')], L)
    o.write('own-tease', AT, FILED, TAKE, soft=1.)
