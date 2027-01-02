"""Her films as small animated pictures (WebP), for a TV that can't play the films themselves (src/party/dj/DancerLoop.tsx): the browser plays one
by itself, with no WebGL and nothing of the page's. One for each style of song, from the films on the site; her lights are baked in, pale, and
where the dance takes her too (the films' `travel`: without it her feet slide).
usage: python3 loop.py [folder of the films]   (writes <style>.webp into its `loop` folder)"""
import io, json, os, struct, sys
import cv2, numpy as np
from PIL import Image

LOOPS = {'sweet': 'silk-ballet', 'party': 'party-rumba'}  # ('club' was made of club-wave, which is gone: the next one needs another film that goes round)
HIGH = 640  # (her frame's height; on a TV she's 760 of the stage's 900)
LEFT, RIGHT = np.float32([.86, .76, .98]), np.float32([.76, .86, 1.])


def frames(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4 + n]); o = 4 + n
    for s in h['sizes']:
        yield h, np.float32(Image.open(io.BytesIO(b[o:o + s])).convert('RGB')) / 255; o += s


def her(h, im, i):  # (as film/draw.ts puts a frame together, and DancerFilm.tsx where she is)
    H, W = h['h'], h['w']; half = im[H:H + H // 2]; c = im[:H]
    up = lambda x: cv2.resize(x, (W, H), interpolation=cv2.INTER_LINEAR)
    r, w = up(half[:, :W // 2]), up(half[:, W // 2:W])[..., 1:2]; d = 3 / 255
    c, r = np.clip(c - d, 0, 1) / (1 - d), np.clip(r - d, 0, 1) / (1 - d); w = np.clip((w - 2 * d) / (1 - 3 * d), 0, 1)
    x = np.clip((np.linspace(0, 1, W, dtype=np.float32) - .36) / .28, 0, 1)[None, :, None]; x = x * x * (3 - 2 * x)
    c = 1 - (1 - c) * (1 - np.minimum(r * (LEFT + (RIGHT - LEFT) * x), .98)); a = np.maximum(w, c.max(2, keepdims=True))
    M = np.float32([[1, 0, h.get('travel', [0] * (i + 1))[i] * H / 2.453], [0, 1, 0]]); c, a = cv2.warpAffine(c, M, (W, H), flags=cv2.INTER_CUBIC), cv2.warpAffine(a[..., 0], M, (W, H), flags=cv2.INTER_CUBIC)
    s = (round(W * HIGH / H), HIGH); c, a = cv2.resize(c, s, interpolation=cv2.INTER_AREA), cv2.resize(a, s, interpolation=cv2.INTER_AREA)[..., None]
    return Image.fromarray(np.uint8(np.clip(np.dstack([c / np.maximum(a, 1 / 255), a]), 0, 1) * 255 + .5), 'RGBA')


if __name__ == '__main__':
    root = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '../../../public/models/dancer/film'); os.makedirs(f'{root}/loop', exist_ok=True)
    for style, film in LOOPS.items():
        all_ = [her(h, im, i) for i, (h, im) in enumerate(frames(f'{root}/{film}.film'))]; ms = [round((i + 1) * 1000 / 24) - round(i * 1000 / 24) for i in range(len(all_))]
        out = f'{root}/loop/{style}.webp'; all_[0].save(out, save_all=True, append_images=all_[1:], duration=ms, loop=0, quality=78, alpha_quality=80, method=4)
        print(style, film, len(all_), 'frames', all_[0].size, os.path.getsize(out) // 1024, 'KB', flush=True)
