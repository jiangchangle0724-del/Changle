"""Where she stands for each dance beside the video (films.ts STAND; Jan 1).

    python3 stand.py [dance-outfit ...]      e.g. tender-silk idol; none: every dance a song has

Her arms go further out than her part of the stage is wide: on her left is the screen's edge, on her right the video, which stands in front of her. A
hand behind the video is a hand behind a screen; fingers cut off by the TV's edge look like a mistake. For every 4 pixels to the right it counts how
much of the time something of her is off the screen and how much of her is behind the video, and takes the place where the two together are least. One
place for a whole dance (all its films): she'd slide on her feet otherwise. Needs only Pillow and numpy.
"""
import io, json, re, struct, sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image

SITE = Path(__file__).resolve().parents[3]; FILMS = SITE/'public/models/dancer/film'
# the big screen's stage is 1600 wide; her place on it and her canvas (dj.css .dj-coach, .is-film), the video's left edge (dj-tv.css --led-x), draw.ts HIGH_M
LEFT, WIDE, HIGH, MORE, VIDEO, HIGH_M = 8, 372, 760, 107, 340, 2.453
STEPS = np.arange(0, 65, 4)
OFF = .3        # one percent of the time with something of her off the screen is as bad as this many percent of her behind the video
EDGE = 6        # as near the edge as she may come

def reach(path):
    """For each picture (every third) and each step: how much of her is behind the video, and whether any of her is off the screen."""
    b = path.read_bytes(); n = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4+n]); o = 4+n; W, H = h['w'], h['h']; k = 2*HIGH/H
    cols = np.arange(W//2)*k+LEFT-MORE+(WIDE+2*MORE-HIGH*W/H)/2; walk = h.get('travel') or [0]*(h['frames']+1); rows = []
    for i, s in enumerate(h['sizes'][:h['frames']]):
        if i % 3 == 0:
            a = np.asarray(Image.open(io.BytesIO(b[o:o+s])).convert('L').crop((W//2, H, W, H+H//2)), float)/255       # how solid she is, half as big
            x = cols+walk[i]*HIGH/HIGH_M; c = a.sum(0); on = (a > .35).sum(0) >= 2
            rows.append([(c[x+d > VIDEO].sum()/c.sum(), float((x+d < EDGE)[on].any())) for d in STEPS])
        o += s
    return np.array(rows)

def main():
    ts = (SITE/'src/party/dj/film/films.ts').read_text(); dances = {}
    for f, dance, wears in re.findall(r'^\s*\{ id: "([\w-]+)", dance: "(\w+)", wears: "([\w-]+)"', ts, re.M): dances.setdefault((re.sub(r'-\d$', '', f), dance, wears), []).append(FILMS/f'{f}.film')
    want = sys.argv[1:]
    with Pool() as p:
        for (name, dance, wears), fs in dances.items():
            if want and name not in want: continue
            behind, off = (np.concatenate(p.map(reach, fs)).mean(0)*100).T; j = int((OFF*off+behind).argmin()); j *= j > 1       # (one step isn't worth a line)
            print(f'{name:14} off the screen {off[0]:3.0f}% of the time' + (f', {STEPS[j]:2} px to the right {off[j]:2.0f}% (behind the video {behind[0]:.1f}% of her, then {behind[j]:.1f}%)   "{dance} {wears}": {STEPS[j]*HIGH_M/HIGH:.2f},' if j else ''), flush=True)

if __name__ == '__main__': main()
