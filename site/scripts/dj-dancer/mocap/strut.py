"""The runway (Jan 1; Steve: "可以让人物前进后退类似的"): she walks at you, stops a step away and dances there, walks back and turns. For the clothes made to be seen
moving. Rocketbox's own clips (MIT) one after another (act.py), a hand on her hip, one through her hair, set to her steps; filmed by a camera that stands
still, so she's bigger when she's nearer. usage: python3 strut.py -> FILM_WORK/dance/own-strut.bin.gz"""
import sys
from act import act, save
from gest import *
BEAT = .55; I = 'f_idle_neutral_09'; D = 'rb-f_dancing_affective'
SPEC = [dict(clip=I, to=2.3), dict(clip='f_walk_start', fade=.15), dict(clip='f_walk_stop', fade=.12), dict(clip=D, **{'from': 21.35}, to=30.2, rate=1.045, fade=.5),
        dict(clip='f_turn_left_180_to_walk', fade=.4, turns=180), dict(clip='f_walk_stop', to=1.35, fade=.15), dict(clip='f_turn_right_180', fade=.3, turns=-180), dict(clip=D, **{'from': 9.9}, to=15.5, rate=1.045, fade=.45)]
if __name__ == '__main__':
    h, r, A, at = act(SPEC); save('strut', h, r, A); print('they begin at', at, 'of', round(len(A)/30, 2)); o = Onto(Dancer('strut'), 'party', (0, 0)); g = Gest(o, 0.); t0 = at[1]-BEAT; b = lambda x: t0+x*BEAT; n = 32
    # a hand on her hip before she goes, and on both of them as she walks away
    for x, s in (('Left', 1), ('Right', -1)):
        T = (at[4]+.9, at[4]+1.6, at[6]+.1, at[6]+.9); g.hand(x, [(T[1], 'Hips', [s*.186, .085, -.040], [-s*.30, -.16, .94], [-s*.95, -.06, -.31])], T, (1., .05, -.6)); g.fingers(x, [(T[1], 'hip')], T)
    T = (at[1]-3., at[1]-2., b(.6), b(1.9)); g.hand('Left', [(T[1], 'Hips', [.186, .085, -.040], [-.30, -.16, .94], [-.95, -.06, -.31])], T, (1., .05, -.6)); g.fingers('Left', [(T[1], 'hip')], T)
    print('beats: dances from', round((at[3]-t0)/BEAT, 1), 'turns', round((at[4]-t0)/BEAT, 1), 'stops', round((at[5]-t0)/BEAT, 1), 'turns', round((at[6]-t0)/BEAT, 1), 'dances', round((at[7]-t0)/BEAT, 1), 'ends', round((len(A)/30-t0)/BEAT, 1)); o.write('own-strut', t0, 60/BEAT, n, lead=3, tail=2, still=True, soft=1.)
