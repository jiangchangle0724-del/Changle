"""python3 stills.py out.jpg folder:frame [folder:frame ...]: drawn frames (WORK/<film>-<high>/) side by side as they'd be on the TV, in a dark room with its
violet and blue lights: to look at an outfit, a light or a face before a whole film is drawn of it."""
import sys, numpy as np
from PIL import Image
from develop import develop
from where import *
def room(her, add, a):
    x = np.linspace(0, 1, a.shape[1])[None, :, None]; lamp = np.array([.69, .45, 1.])*(1-x)+np.array([.42, .6, 1.])*x; bg = np.linspace(.10, .035, a.shape[0])[:, None, None]*np.array([.75, .6, 1.15]); return np.clip(her+add*lamp*(1-her)+(1-a)*bg, 0, 1)
if __name__ == '__main__':
    L = []
    for q in sys.argv[2:]: d, t = q.split(':'); L.append(Image.fromarray((room(*develop(str(WORK/d/f'{int(t):03d}'), {}))*255+.5).astype(np.uint8)))
    h = max(i.height for i in L); s = Image.new('RGB', (sum(i.width for i in L), h)); x = 0
    for i in L: s.paste(i, (x, 0)); x += i.width
    s.save(sys.argv[1], quality=92); print(sys.argv[1], s.size)
