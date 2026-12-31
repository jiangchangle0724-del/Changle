"""Which of the tempos heard is a song's: python3 choose.py heard.json … [--all]. Its strongest one, a whole number where it's that near one (songs made on a
computer are), felt at half of it when that one is its eighths, or at twice it; `fixes.txt` for the few an ear knows better. Writes src/shared/dj/tempos.ts; prints what's doubtful."""
import json, os, re, sys
from apple import songs, HERE
OUT = HERE+'/../../../src/shared/dj/tempos.ts'; A = {}; [A.update(json.load(open(f))) for f in sys.argv[1:] if not f.startswith('--')]
FIX = {l.split()[0]: float(l.split()[1]) for l in open(HERE+'/fixes.txt', encoding='utf8') if l.strip() and l[0] != '#'} if os.path.exists(HERE+'/fixes.txt') else {}
near = lambda b: round(b) if abs(b-round(b)) <= .12 else round(b*2)/2 if abs(b*2-round(b*2)) <= .12 else round(b, 1)
def shares(h, t):
    """how much of its onsets keep time t, and halves of it (from the tempos that stood out)"""
    for b, s, k in h['top']:
        for m in (1, 2, 4):
            if abs(b*m/t-1) < .004: return (k[m-1], k[2*m-1]) if m < 4 else (k[3], None)
            if m > 1 and abs(b/m/t-1) < .004: return None, k[0]
    return None, None
def felt(h, slow, party):
    t = h['top'][0][0]; a, b = shares(h, t); r = b/a if a and b else 1
    if t > 176 or slow and t >= 118: return t/2, r
    if t >= 128: return (t if r >= (1.15 if party else 1.3) else t/2), r
    if slow and t >= 95: return (t/2 if r < 1.2 else t), r
    if t < 88: a, b = shares(h, 2*t); q = b/a if a and b else 0; return (2*t if q >= (3 if slow else 1.3) and 2*t <= 176 else t), q
    return t, r
def one(y, m):
    H = [h for h in (A.get(y) or {}).get('heard') or [] if h['match'][1]+h['match'][2] >= 4 and h['top'] and h['top'][0][1] >= 2.2]
    if y in FIX: return FIX[y], 'fixed', H
    if not H: return None, 'none', H
    t, r = felt(H[0], 'slow' in m.split(), bool({'party', 'hot', 'dance'} & set(m.split()))); w = '' if len(H) < 2 or any(abs(H[1]['top'][0][0]*q/H[0]['top'][0][0]-1) < .01 for q in (.5, 1, 2)) else 'other version'
    return near(t), w or ('weak' if H[0]['top'][0][1] < 3.2 else ''), H
def look(t, m):
    """how she's dressed and dances to it, where its tempo alone would say it wrong: a slow song counted fast (s), a cheerful one that goes slowly or an old one that goes fast (p), a party's (c)"""
    s = set(m.split()); gay = s & {'party', 'kpop'} or 'en' in s and not s & {'ktv', 'old'}
    return 's' if 'slow' in s or t < 90 and not s & {'party', 'kpop', 'kids', 'bday', 'cny', 'xmas', 'nye'} else 'p' if t < 115 or s & {'kids', 'bday', 'cny', 'xmas', 'old'} or not gay else 'c'
if __name__ == '__main__':
    R = [(y, t, a, m, *one(y, m)) for y, t, a, m in songs()]; have = [r for r in R if r[4]]; print(len(have), 'of', len(R))
    for y, t, a, m, b, w, H in R:
        s = 'slow' in m.split(); q = w if w and w != 'fixed' else 'slow yet fast' if s and b and b >= 95 else 'low' if not s and b and b < 76 else 'high' if b and b > 160 else ''
        if q or '--all' in sys.argv: print(f"{y} {str(b):6} {q:14}| {t[:18]} | {a[:14]} | {m} |", ' '.join(f"{h['top'][0][0]}:{h['top'][0][1]}{h['top'][0][2]}({h['name'][:12]},{h['by'][:10]})" for h in H))
    body = ' '.join(f'{y}{b:g}{look(b, m)}' for y, t, a, m, b, w, H in have); print({k: sum(look(r[4], r[3]) == k for r in have) for k in 'spc'})
    open(OUT, 'w', encoding='utf8').write('''/**
 * 打碟: how fast each song on our list goes (beats a minute, as it's felt), so the TV's dancer, its lights and the phones go with it. (Dec 31: Deezer's
 * catalogue, where they were looked up, knew a quarter of them, and she danced to the rest at 120 whatever they were.) Made by scripts/dj_songs/tempo
 * (README there) from the thirty seconds Apple's shop lets anyone hear: a video's id, its number, and what it is to dance to (`s` slow, `p` cheerful,
 * `c` for a club), which its tempo alone doesn't always say: 青花瓷 is counted at 108.
 */
import type { Look } from "../../party/dj/dancer/dances";
const LIST =
  "'''+body+'''";
export type SongTempo = { bpm: number; look: Look };
const LOOK: Record<string, Look> = { s: "sweet", p: "party", c: "club" };
let map: Map<string, SongTempo> | null = null;
/** One of our songs' tempo, by its video; null for one that isn't ours (or whose beat isn't clear). */
export function tempoOf(video: string): SongTempo | null {
  map ??= new Map(LIST.split(" ").map((x) => [x.slice(0, 11), { bpm: Number(x.slice(11, -1)), look: LOOK[x.slice(-1)] }]));
  return map.get(video) ?? null;
}
''')
