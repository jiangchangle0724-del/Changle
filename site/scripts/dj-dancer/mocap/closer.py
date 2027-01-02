"""She comes up to whoever watches, and goes back (Jan 1; Steve: "感觉人物像是能走出屏幕撩你的感觉"): from where she dances up to the glass in four steps, a hand
through her hair; leans in and calls you nearer with one finger, a wink; straightens and blows a kiss, and waves with her fingers; turns, and walks back
into the light she came out of. Thirty-two beats, her steps on them. usage: python3 closer.py [shoe]   -> FILM_WORK/dance/own-closer.bin.gz (MIT motion: it may be passed on)"""
import sys
from act import act, save, MOTION
from tease import mirrored
from gest import *
BEAT = .55; I = 'f_idle_neutral_09'
SPEC = [dict(clip=I, to=2.6), dict(clip='f_walk_start', fade=.15, turn=4.5), dict(clip='f_walk_extremefemale', to=1.0, rate=.94, fade=.1), dict(clip='f_walk_stop', fade=.1), dict(clip='f_idle_touch_hair_01', rate=1.3, fade=.3, turn=-4.5),
        dict(clip='f_idle_neutral_02', to=6.35, fade=.5), dict(clip='f_turn_right_180_to_walk', fade=.35, turns=-180), dict(clip='f_walk_extremefemale', rate=.94, fade=.1), dict(clip='f_walk_extremefemale', to=.45, rate=.94, fade=.1), dict(clip='m_walk_stop', fade=.12), dict(clip='f_idle_neutral_02', to=3., fade=.5)]
if __name__ == '__main__':
    mirrored('f_walk_stop', 'm_walk_stop')     # (she stops on the other foot)
    h, r, A, at = act(SPEC); save('closer', h, r, A); print('they begin at', at, 'of', round(len(A)/30, 2)); o = Onto(Dancer('closer'), sys.argv[1] if len(sys.argv) > 1 else 'party', (0, 0)); t0 = at[1]-BEAT; g = Gest(o, 0.); near = at[5]; print('near from', at[4], 'her hands free from', near)
    # leaning in, her weight on one leg; one finger: come here
    L = near+.15; g.sway([(at[4], 0), (at[4]+.7, .045), (L+.2, .05), (L+.9, -.035), (L+4.0, -.03), (at[6], 0)]); g.lean([(L, 0), (L+.75, 27), (L+2.05, 29), (L+2.85, 3), (L+4.2, 0)])
    C = (L+.05, L+.62, L+1.95, L+2.42); g.hand('Right', [(L+.3, 'Spine2', [-.150, .075, .245], [.16, .93, .20], [.18, .18, -.96]), (L+1.9, 'Spine2', [-.140, .090, .265], [.16, .92, .26], [.16, .22, -.96])], C, (.85, -.9, .05)); g.fingers('Right', [(C[1]-.05, 'point'), (C[1]+.20, 'hook'), (C[1]+.48, 'point'), (C[1]+.74, 'hook'), (C[1]+1.05, 'point')], C)
    g.hand('Left', [(L+.3, 'Hips', [.186, .085, -.040], [-.30, -.16, .94], [-.95, -.06, -.31])], (L+.15, L+.8, L+2.1, L+2.8), (1., .05, -.60)); g.fingers('Left', [(L, 'hip')], (L+.15, L+.8, L+2.1, L+2.8))
    # a kiss: two fingers to her lips, and off them to you on her open hand, low enough to leave her face to be seen
    K = L+2.40; g.hand('Right', [(K+.38, 'Head', [-.083, -.122, .134], [.46, .87, -.16], [.42, .08, -.90]), (K+.62, 'Head', [-.083, -.122, .136], [.46, .87, -.16], [.42, .08, -.90]), (K+1.02, 'Spine2', [-.235, .010, .315], [-.72, .58, .38], [.30, .42, .86]), (K+1.45, 'Spine2', [-.262, -.010, .315], [-.80, .50, .34], [.28, .46, .84]), (K+1.95, 'Spine2', [-.225, .085, .255], [-.16, .97, .18], [.12, -.16, .98]), (K+2.95, 'Spine2', [-.215, .095, .250], [-.10, .98, .16], [.10, -.14, .98])], (K, K+.36, K+2.95, K+3.55), (.9, -.8, -.1))
    g.fingers('Right', [(K+.35, 'flat'), (K+.64, 'flat'), (K+1.0, 'give'), (K+1.5, 'give'), (K+1.9, 'open'), (K+2.12, 'bye'), (K+2.34, 'open'), (K+2.56, 'bye'), (K+2.80, 'open')], (K, K+.36, K+2.95, K+3.55))
    # home, and one more look over her shoulder
    H = at[8]; g.look([(H+.15, 0), (H+1.05, 104), (H+3., 104)])
    n = 32; o.write('own-closer', t0, 60/BEAT, n, lead=3, tail=2, still=True, soft=1.); print('beats: near at', round((at[4]-t0)/BEAT, 1), 'leans', round((L-t0)/BEAT, 1), 'kiss', round((K-t0)/BEAT, 1), 'turns', round((at[6]-t0)/BEAT, 1), 'ends', round((len(A)/30-t0)/BEAT, 1))
