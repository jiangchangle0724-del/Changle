#!/usr/bin/env python3
"""
关卡台子的贴图（3.0）：茶布、木板、青花瓷、钢板、冰、雪、青砖、舱壁、竹编，每张 512 × 512，盖住游戏里 256 像素见方，四边接得上。
全是这里的代码画的（cairo 画形、numpy / OpenCV 做底色的深浅），跑一次出一样的图。

  pip install cairocffi numpy opencv-python-headless pillow
  python3 scripts/textures.py [名字…]        # 不写名字就全部画，存 art/tex/<名字>.webp

配着的颜色（侧面、描边）在 src/render/art.ts 的 MATERIALS，改了这里的主色那边也要改。
"""
import math, os, sys
import cairocffi as cairo
import cv2
import numpy as np
from PIL import Image

N = 512
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'art/tex')


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def noise(seed, cells, stretch=(1, 1)):
    """四边接得上的软噪声，0 到 1。cells：横竖各几个起伏；stretch 拉长（木纹、拉丝）。"""
    r = np.random.default_rng(seed)
    cx, cy = max(2, int(cells / stretch[0])), max(2, int(cells / stretch[1]))
    g = r.random((cy, cx), dtype=np.float32)
    g = np.pad(g, 3, mode='wrap')
    w, h = int(round(N / cx * (cx + 6))), int(round(N / cy * (cy + 6)))
    big = cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC)
    x, y = int(round(N / cx * 3)), int(round(N / cy * 3))
    big = big[y:y + N, x:x + N]
    lo, hi = float(big.min()), float(big.max())
    return (big - lo) / (hi - lo + 1e-6)


def fbm(seed, cells, octaves=3, stretch=(1, 1)):
    out, amp, tot = np.zeros((N, N), np.float32), 1.0, 0.0
    for k in range(octaves):
        out += noise(seed + k * 17, cells * 2 ** k, stretch) * amp
        tot += amp
        amp *= 0.5
    return out / tot


def ramp(t, stops):
    """0 到 1 的数按几个颜色上色。"""
    t = np.clip(t, 0, 1)
    xs = [s[0] for s in stops]
    cols = np.array([rgb(s[1]) for s in stops], np.float32)
    return np.stack([np.interp(t, xs, cols[:, k]) for k in range(3)], -1).astype(np.float32)


class Layer:
    """一层 cairo 画的形状，画九遍（上下左右错一整张），边上接得上。"""

    def __init__(self):
        self.s = cairo.ImageSurface(cairo.FORMAT_ARGB32, N, N)
        self.c = cairo.Context(self.s)
        self.c.set_line_cap(cairo.LINE_CAP_ROUND)
        self.c.set_line_join(cairo.LINE_JOIN_ROUND)

    def wrap(self, draw, reach=140, at=None):
        for dx in (0, -N, N):
            for dy in (0, -N, N):
                if at and not (-reach < at[0] + dx < N + reach and -reach < at[1] + dy < N + reach):
                    continue
                self.c.save()
                self.c.translate(dx, dy)
                draw(self.c)
                self.c.restore()

    def over(self, img, alpha=1.0, blur=0):
        a = np.frombuffer(self.s.get_data(), np.uint8).reshape(N, N, 4).astype(np.float32) / 255
        if blur:
            k = int(blur * 4) | 1
            p = np.pad(a, ((k, k), (k, k), (0, 0)), mode='wrap')
            a = cv2.GaussianBlur(p, (k, k), blur)[k:-k, k:-k]
        col, al = a[..., 2::-1], a[..., 3:4]
        return img * (1 - al * alpha) + col * alpha


def ink(c, col, a=1.0):
    c.set_source_rgba(*rgb(col), a)


def grain(img, seed, amount=0.02, stretch=(1, 1)):
    n = noise(seed, 170, stretch) - 0.5
    return img * (1 + n[..., None] * amount * 2)


# ---------------------------------------------------------------- 茶布：翡翠绿的织锦，菱格暗花，金线小花

def cloth():
    t = fbm(3, 3, 3)
    img = ramp(t, [(0.15, '#2f7a5f'), (0.5, '#3b8c6b'), (0.9, '#4b9d78')])
    # 菱格：一格一格深浅错开
    yy, xx = np.mgrid[0:N, 0:N]
    u, v = (xx + yy) % 256, (xx - yy) % 256
    chk = ((u // 128).astype(int) ^ (v // 128).astype(int)) & 1
    img = img * (1 + (chk[..., None] - 0.5) * 0.085)
    a = Layer()
    c = a.c
    for k in range(-4, 9):
        for off in (0,):
            c.move_to(k * 128 + off, 0); c.line_to(k * 128 + off + N, N)
            c.move_to(k * 128 + off, 0); c.line_to(k * 128 + off - N, N)
    ink(c, '#1f5f49', 0.55); c.set_line_width(7); c.stroke_preserve()
    ink(c, '#79c79c', 0.75); c.set_line_width(2.6); c.stroke()
    # 菱格中间一朵祥云：三个鼓包，里头各卷一圈，尾巴往一边飘
    def cloud(cx, cy, flip):
        lobes = ((-19, 3, 13), (18, 4, 12), (-1, -8, 18))
        def d(c):
            c.translate(cx, cy); c.scale(flip, 1)
            ink(c, '#a9e2c1', 1)
            for (x, y, r) in lobes:
                c.new_sub_path(); c.arc(x, y, r + 3, 0, 7); c.fill()
            c.rectangle(-19, 4, 37, 15); c.fill()
            c.set_line_width(5.6); c.move_to(16, 17); c.curve_to(32, 19, 38, 12, 47, 13); c.stroke()
            ink(c, '#2f7d60', 1)
            for (x, y, r) in lobes:
                c.new_sub_path(); c.arc(x, y, r, 0, 7); c.fill()
            c.rectangle(-19, 4, 37, 12); c.fill()
            ink(c, '#a9e2c1', 1); c.set_line_width(3)
            for (x, y, r) in lobes:
                s = -1 if x > 5 else 1
                n = 30
                for k in range(n + 1):
                    ang = s * (k / n) * math.pi * 2.3 + (math.pi * 0.5 if s > 0 else math.pi * 0.5)
                    rr = (r - 4) * (1 - k / n * 0.8)
                    px, py = x + math.cos(ang) * rr, y + math.sin(ang) * rr
                    c.move_to(px, py) if k == 0 else c.line_to(px, py)
                c.stroke()
        return d
    b = Layer()
    for i in range(4):
        for j in range(4):
            if (i + j) % 2 == 0:
                x, y = i * 128, j * 128 + 62
                b.wrap(cloud(x, y, 0.92 if j % 2 else -0.92), at=(x, y))
    img = a.over(img, 0.9)
    img = b.over(img, 0.62)
    # 格子交叉的地方一朵金线小花
    f = Layer()
    for i in range(5):
        for j in range(5):
            if (i + j) % 2 == 0:
                x, y = i * 128, j * 128
                def d(c, x=x, y=y):
                    for k in range(8):
                        ang = k * math.pi / 4
                        c.save(); c.translate(x + math.cos(ang) * 10, y + math.sin(ang) * 10); c.rotate(ang); c.scale(7, 4.2); c.arc(0, 0, 1, 0, 7); c.restore(); c.fill()
                ink(f.c, '#e8c46a', 0.95); f.wrap(d, at=(x, y))
                ink(f.c, '#a97a24', 1); f.wrap(lambda c, x=x, y=y: (c.arc(x, y, 4.4, 0, 7), c.fill()), at=(x, y))
    img = f.over(img)
    # 织线：横一道竖一道，细得只剩一点毛
    weave = (np.sin(xx * math.pi / 2) * 0.5 + np.sin(yy * math.pi / 2) * 0.5)[..., None]
    img = img * (1 + weave * 0.028)
    return grain(img, 9, 0.05)


# ---------------------------------------------------------------- 木板：横着铺的宽板，木纹绕着节走

def wood(tones=('#c28347', '#cd9051', '#b97a41', '#c7894c'), dark='#7a4a22', light='#eec189', seed=21):
    img = np.zeros((N, N, 3), np.float32)
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    r = np.random.default_rng(seed)
    H = 128
    lines = np.zeros((N, N), np.float32)
    knots = []
    for p in range(4):
        y0 = p * H
        base = np.array(rgb(tones[p]), np.float32)
        sl = slice(y0, y0 + H)
        shade = fbm(seed + p, 4, 3, (3.2, 0.5))[sl]
        img[sl] = base * (0.9 + shade[..., None] * 0.2)
        # 每块板一两个节，木纹绕着它走
        for k in range(1 if p % 2 else 2):
            knots.append((p, r.uniform(40, N - 40) if k == 0 else r.uniform(0, N), y0 + r.uniform(38, 90), r.uniform(9, 15)))
    warp = (fbm(seed + 40, 3, 2, (3, 1)) - 0.5) * 34
    field = yy + warp
    for (p, kx, ky, kr) in knots:
        dx = (xx - kx + N / 2) % N - N / 2
        dy = yy - ky
        d2 = (dx / 3.1) ** 2 + dy ** 2
        field += np.sign(dy) * kr * 1.7 * np.exp(-d2 / (2 * (kr * 1.5) ** 2))
    g = np.abs(((field / 11.5) % 1) - 0.5) * 2
    wob = fbm(seed + 60, 5, 2, (4, 1))
    lines = np.clip((g - 0.72) / 0.28, 0, 1) * (0.35 + wob * 0.65)
    fine = np.abs(((field / 4.1) % 1) - 0.5) * 2
    lines += np.clip((fine - 0.8) / 0.2, 0, 1) * 0.26
    img = img * (1 - lines[..., None] * 0.62) + np.array(rgb(dark), np.float32) * lines[..., None] * 0.62
    a = Layer()
    for (p, kx, ky, kr) in knots:
        def d(c, kx=kx, ky=ky, kr=kr):
            for (s, col, al) in ((1.0, dark, 0.55), (0.66, '#5d3416', 0.75), (0.34, '#3f220f', 0.85)):
                c.save(); c.translate(kx, ky); c.scale(kr * 1.45 * s, kr * s); c.arc(0, 0, 1, 0, 7); c.restore(); ink(c, col, al); c.fill()
            c.save(); c.translate(kx, ky); c.scale(kr * 1.9, kr * 1.35); c.arc(0, 0, 1, 3.5, 5.6); c.restore(); ink(c, light, 0.4); c.set_line_width(2.4); c.stroke()
        a.wrap(d, at=(kx, ky))
    img = a.over(img)
    # 板缝：一道深的，下面挨着一道亮边；竖缝错开，两边各钉两颗钉
    s = Layer(); c = s.c
    for p in range(4):
        y = p * H
        for yy2 in (y, y + N if p == 0 else y):
            ink(c, '#54300f', 0.92); c.set_line_width(6); c.move_to(-10, yy2); c.line_to(N + 10, yy2); c.stroke()
            ink(c, light, 0.72); c.set_line_width(3.4); c.move_to(-10, yy2 + 5.2); c.line_to(N + 10, yy2 + 5.2); c.stroke()
            ink(c, '#54300f', 0.24); c.set_line_width(9); c.move_to(-10, yy2 - 8); c.line_to(N + 10, yy2 - 8); c.stroke()
        x = (110, 366, 238, 482)[p]
        ink(c, '#54300f', 0.9); c.set_line_width(5); c.move_to(x, y + 3); c.line_to(x, y + H - 3); c.stroke()
        ink(c, light, 0.55); c.set_line_width(2.6); c.move_to(x + 4.2, y + 9); c.line_to(x + 4.2, y + H - 6); c.stroke()
        for sx in (-17, 17):
            for sy in (28, 100):
                ink(c, '#4a2a12', 0.95); c.arc((x + sx) % N, y + sy, 5, 0, 7); c.fill()
                ink(c, '#e9d2ae', 0.75); c.arc((x + sx) % N - 1.4, y + sy - 1.6, 1.7, 0, 7); c.fill()
    img = s.over(img)
    return grain(img, seed + 80, 0.045, (6, 1))


# ---------------------------------------------------------------- 青花瓷：奶白釉，稀稀的缠枝花

def ceramic():
    t = fbm(51, 2, 3)
    img = ramp(t, [(0, '#e9dfca'), (0.5, '#f4eddf'), (1, '#fdf9f0')])
    a = Layer()
    BLUE, SOFT = '#3a5db0', '#7f9bd6'

    def leaf(c, x, y, ang, s):
        c.save(); c.translate(x, y); c.rotate(ang)
        c.move_to(0, 0); c.curve_to(6 * s, -9 * s, 18 * s, -9 * s, 25 * s, 0); c.curve_to(18 * s, 6 * s, 6 * s, 6 * s, 0, 0)
        ink(c, SOFT, 0.7); c.fill_preserve(); ink(c, BLUE, 0.85); c.set_line_width(2.2); c.stroke()
        c.move_to(3 * s, -0.5 * s); c.line_to(20 * s, -0.8 * s); ink(c, BLUE, 0.6); c.set_line_width(1.5); c.stroke()
        c.restore()

    def vine(x, y, s, flip):
        def d(c):
            c.save(); c.translate(x, y); c.scale(flip * s, s)
            pts = []
            for i in range(41):
                u = i / 40
                ang = -0.4 + u * 5.1
                r = 74 * (1 - u) + 11 * u
                pts.append((math.cos(ang) * r, math.sin(ang) * r * 0.86))
            c.move_to(*pts[0])
            for q in pts[1:]:
                c.line_to(*q)
            ink(c, BLUE, 0.9); c.set_line_width(4); c.stroke()
            for i in (4, 10, 16, 22, 28):
                (px, py), (qx, qy) = pts[i], pts[i + 1]
                ang = math.atan2(qy - py, qx - px)
                leaf(c, px, py, ang - 1.05 if i % 4 else ang + 1.0, 0.92 - i * 0.012)
            # 枝头反着卷出去一小枝，顶上一朵花苞
            c.move_to(*pts[0]); c.curve_to(pts[0][0] + 4, pts[0][1] - 22, pts[0][0] - 20, pts[0][1] - 40, pts[0][0] - 40, pts[0][1] - 30)
            ink(c, BLUE, 0.9); c.set_line_width(3.4); c.stroke()
            leaf(c, pts[0][0] - 3, pts[0][1] - 20, -0.35, 0.8)
            bx, by = pts[0][0] - 46, pts[0][1] - 27
            for (an, sz) in ((2.4, 13), (3.1, 15), (3.8, 13)):
                c.save(); c.translate(bx, by); c.rotate(an); c.move_to(0, 0); c.curve_to(sz * 0.3, -sz * 0.5, sz * 0.9, -sz * 0.4, sz * 1.1, 0); c.curve_to(sz * 0.9, sz * 0.4, sz * 0.3, sz * 0.5, 0, 0); c.restore()
                ink(c, SOFT, 0.95); c.fill_preserve(); ink(c, BLUE, 0.9); c.set_line_width(1.8); c.stroke()
            # 花：两圈瓣，中间一点
            for (n, rr, sz, col, al) in ((8, 17, 11, SOFT, 0.95), (8, 9, 8, BLUE, 0.85)):
                for k in range(n):
                    an = k * 2 * math.pi / n + (0.4 if col == BLUE else 0)
                    c.save(); c.translate(pts[-1][0] + math.cos(an) * rr, pts[-1][1] + math.sin(an) * rr); c.rotate(an); c.scale(sz, sz * 0.62); c.arc(0, 0, 1, 0, 7); c.restore()
                    ink(c, col, al); c.fill_preserve(); ink(c, BLUE, 0.9); c.set_line_width(1.6); c.stroke()
            ink(c, '#fbf6ea', 1); c.arc(pts[-1][0], pts[-1][1], 5, 0, 7); c.fill()
            c.restore()
        return d
    for (x, y, s, f) in ((128, 128, 1.5, 1), (384, 384, 1.5, -1), (396, 112, 0.95, -1), (116, 396, 0.95, 1)):
        a.wrap(vine(x, y, s, f), at=(x, y))
    img = a.over(img, 0.78)
    # 开片：釉面上淡淡的细裂纹
    r = np.random.default_rng(5)
    k = Layer()
    for _ in range(16):
        x, y, an = r.uniform(0, N), r.uniform(0, N), r.uniform(0, 7)
        pts = [(x, y)]
        for _ in range(6):
            an += r.uniform(-0.8, 0.8); x += math.cos(an) * 26; y += math.sin(an) * 26; pts.append((x, y))
        def d(c, pts=pts):
            c.move_to(*pts[0]); [c.line_to(*q) for q in pts[1:]]
        k.wrap(d, 200, pts[0])
    ink(k.c, '#b9a988', 0.4); k.c.set_line_width(1.2); k.c.stroke()
    img = k.over(img)
    return grain(img, 57, 0.018)


# ---------------------------------------------------------------- 钢板：一块块拼的，拉丝、铆钉、几道反光

def metal():
    t = fbm(71, 3, 2)
    brush = noise(73, 150, (26, 1)) * 0.6 + noise(74, 300, (40, 1)) * 0.4
    img = ramp(t * 0.4 + brush * 0.6, [(0, '#74839a'), (0.5, '#8fa0b4'), (1, '#b2c1d2')])
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    band = (np.sin((xx + yy * 0.62 * (N / (N * 0.62)) ) * 2 * math.pi / N * 1.0) * 0.5 + 0.5) ** 3
    img = img * (1 + band[..., None] * 0.13)
    s = Layer(); c = s.c
    def seam(x0, y0, x1, y1):
        ink(c, '#38445a', 0.95); c.set_line_width(6); c.move_to(x0, y0); c.line_to(x1, y1); c.stroke()
        nx, ny = (0, 1) if y0 == y1 else (1, 0)
        ink(c, '#e4edf6', 0.75); c.set_line_width(3); c.move_to(x0 + nx * 5, y0 + ny * 5); c.line_to(x1 + nx * 5, y1 + ny * 5); c.stroke()
        ink(c, '#38445a', 0.25); c.set_line_width(8); c.move_to(x0 - nx * 7, y0 - ny * 7); c.line_to(x1 - nx * 7, y1 - ny * 7); c.stroke()
    for y in (0, 256, N):
        seam(-10, y, N + 10, y)
    for (x, y) in ((0, 0), (N, 0), (256, 256)):
        seam(x, y, x, y + 256)
    seam(256, -10, 256, -10)
    def rivet(x, y):
        def d(c):
            ink(c, '#2f3a4d', 0.55); c.arc(x + 1.5, y + 3, 9.5, 0, 7); c.fill()
            ink(c, '#7b8a9f', 1); c.arc(x, y, 8.6, 0, 7); c.fill()
            ink(c, '#aebccd', 1); c.arc(x - 1, y - 1.4, 6.2, 0, 7); c.fill()
            ink(c, '#f3f8fd', 0.95); c.arc(x - 2.6, y - 3.2, 2.3, 0, 7); c.fill()
        s.wrap(d, 20, (x, y))
    for (x0, y0) in ((0, 0), (256, 256), (-256, 256)):
        w = 512 if y0 == 0 else 512
        for x in (x0 + 26, x0 + 128 + 26 * 0, x0 + w - 26):
            pass
    for y in (26, 230):
        for x in (28, 142, 256, 370, 484):
            rivet(x, y)
    for y in (282, 486):
        for x in (28, 142, 228, 284, 370, 484):
            rivet(x, y)
    img = s.over(img)
    r = np.random.default_rng(7)
    k = Layer()
    for _ in range(13):
        x, y, L, an = r.uniform(0, N), r.uniform(0, N), r.uniform(18, 62), r.uniform(-0.5, 0.1)
        k.wrap(lambda c, x=x, y=y, L=L, an=an: (c.move_to(x, y), c.line_to(x + math.cos(an) * L, y + math.sin(an) * L)), 90, (x, y))
    ink(k.c, '#eaf2fa', 0.5); k.c.set_line_width(1.8); k.c.stroke()
    img = k.over(img)
    return grain(img, 79, 0.02, (4, 1))


# ---------------------------------------------------------------- 冰：一块块切面，里头有裂纹和气泡

def ice():
    r = np.random.default_rng(91)
    # 点和点隔开一点，不然挨得近的两块中间会糊成一片
    pts = []
    while len(pts) < 20:
        q = r.uniform(0, N, 2)
        if all(math.hypot((q[0] - p[0] + N / 2) % N - N / 2, (q[1] - p[1] + N / 2) % N - N / 2) > 78 for p in pts):
            pts.append(q)
    pts = np.array(pts, np.float32)
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    d1 = np.full((N, N), 1e9, np.float32); d2 = d1.copy(); who = np.zeros((N, N), int)
    for i, (px, py) in enumerate(pts):
        dx = (xx - px + N / 2) % N - N / 2
        dy = (yy - py + N / 2) % N - N / 2
        d = np.hypot(dx, dy * 1.25)
        near = d < d1
        d2 = np.where(near, d1, np.minimum(d2, d)); who = np.where(near, i, who); d1 = np.where(near, d, d1)
    tone = r.random(20).astype(np.float32)[who]
    img = ramp(tone * 0.62 + fbm(93, 3, 3) * 0.38, [(0, '#83c4e4'), (0.45, '#a9dbf1'), (1, '#dff6ff')])
    edge = np.clip(1 - (d2 - d1) / 7, 0, 1)
    img = img * (1 - edge[..., None] * 0.55) + edge[..., None] * 0.55
    low = np.clip(1 - np.abs((d2 - d1) - 10) / 6, 0, 1)
    img = img * (1 - low[..., None] * 0.12)
    a = Layer()
    for _ in range(9):
        x, y, L = r.uniform(0, N), r.uniform(0, N), r.uniform(30, 90)
        a.wrap(lambda c, x=x, y=y, L=L: (c.move_to(x, y), c.line_to(x + L * 0.72, y - L)), 130, (x, y))
    ink(a.c, '#ffffff', 0.5); a.c.set_line_width(7); a.c.stroke()
    img = a.over(img, 0.8, 1.2)
    b = Layer()
    for _ in range(34):
        x, y, rr = r.uniform(0, N), r.uniform(0, N), r.uniform(2, 7)
        b.wrap(lambda c, x=x, y=y, rr=rr: (ink(c, '#ffffff', 0.34), c.arc(x, y, rr, 0, 7), c.fill(), ink(c, '#ffffff', 0.9), c.arc(x - rr * 0.3, y - rr * 0.35, rr * 0.3, 0, 7), c.fill()), 12, (x, y))
    return b.over(img)


# ---------------------------------------------------------------- 雪：压实的，一团团软软的蓝影子

def snow():
    t = fbm(111, 4, 3)
    img = ramp(t, [(0.05, '#c9daef'), (0.45, '#e6effa'), (0.85, '#ffffff')])
    r = np.random.default_rng(113)
    a = Layer()
    for _ in range(24):
        x, y, w = r.uniform(0, N), r.uniform(0, N), r.uniform(26, 72)
        def d(c, x=x, y=y, w=w):
            c.save(); c.translate(x, y); c.scale(w, w * 0.5); c.new_sub_path(); c.arc(0, 0, 1, 0.25, math.pi - 0.25); c.restore()
        a.wrap(d, 90, (x, y))
    ink(a.c, '#9dbbe0', 0.75); a.c.set_line_width(12); a.c.stroke()
    img = a.over(img, 0.85, 6)
    b = Layer()
    for _ in range(46):
        x, y, s = r.uniform(0, N), r.uniform(0, N), r.uniform(2.4, 6)
        def d(c, x=x, y=y, s=s):
            for an in (0, math.pi / 2):
                c.move_to(x + math.cos(an) * s, y + math.sin(an) * s); c.line_to(x - math.cos(an) * s, y - math.sin(an) * s)
        b.wrap(d, 12, (x, y))
    ink(b.c, '#ffffff', 1); b.c.set_line_width(2.2); b.c.stroke()
    return b.over(img)


# ---------------------------------------------------------------- 青砖：错缝砌，每块深浅不一，缝里一点苔

def brick():
    r = np.random.default_rng(131)
    img = ramp(fbm(133, 8, 2), [(0, '#4d5367'), (1, '#666d82')])
    BW, BH = 128, 64
    s = Layer()
    tones = ['#7b849b', '#868fa6', '#727a92', '#8d97ae', '#7f8399', '#788aa0']
    for row in range(N // BH):
        off = BW // 2 if row % 2 else 0
        for k in range(N // BW):
            x, y = k * BW + off, row * BH
            col = tones[int(r.integers(len(tones)))]
            j = [r.uniform(-1.6, 1.6) for _ in range(8)]
            def d(c, x=x, y=y, col=col, j=j):
                g = 5
                x0, y0, x1, y1, q = x + g, y + g, x + BW - g, y + BH - g, 7
                def path(o=0):
                    c.move_to(x0 + q + j[0], y0 + o); c.line_to(x1 - q + j[1], y0 + o); c.curve_to(x1, y0 + o, x1, y0 + o, x1 - o, y0 + q + j[2])
                    c.line_to(x1 - o, y1 - q + j[3]); c.curve_to(x1 - o, y1 - o, x1 - o, y1 - o, x1 - q + j[4], y1 - o); c.line_to(x0 + q + j[5], y1 - o)
                    c.curve_to(x0 + o, y1 - o, x0 + o, y1 - o, x0 + o, y1 - q + j[6]); c.line_to(x0 + o, y0 + q + j[7]); c.curve_to(x0 + o, y0 + o, x0 + o, y0 + o, x0 + q + j[0], y0 + o); c.close_path()
                path(); ink(c, '#3a4054', 1); c.fill()
                c.save(); c.translate(0, -2.4); path(1.4); ink(c, col, 1); c.fill(); c.restore()
                ink(c, '#c3ccdc', 0.6); c.set_line_width(3); c.move_to(x0 + 9, y0 + 2.2); c.line_to(x1 - 12, y0 + 2.2); c.stroke()
                ink(c, '#c3ccdc', 0.3); c.move_to(x0 + 3.4, y0 + 9); c.line_to(x0 + 3.4, y1 - 14); c.stroke()
            s.wrap(d, 160, (x, y))
    img = s.over(img)
    # 砖面的麻点和深浅
    img = img * (0.93 + fbm(137, 9, 3)[..., None] * 0.15)
    k = Layer()
    for _ in range(120):
        x, y = r.uniform(0, N), r.uniform(0, N)
        k.wrap(lambda c, x=x, y=y, rr=r.uniform(0.8, 2.3): (c.arc(x, y, rr, 0, 7), c.fill()) if False else (c.new_sub_path(), c.arc(x, y, rr, 0, 7)), 6, (x, y))
    ink(k.c, '#454c61', 0.42); k.c.fill()
    m = Layer()
    for (x, y, n) in ((60, 190, 16), (330, 446, 20), (440, 66, 12)):
        for _ in range(n):
            px, py = x + r.normal(0, 26), y + r.normal(0, 7)
            m.wrap(lambda c, px=px, py=py, rr=r.uniform(3, 8), a=r.uniform(0.35, 0.75): (ink(c, '#5f8a5a', a), c.arc(px, py, rr, 0, 7), c.fill()), 40, (px, py))
    img = k.over(img)
    img = m.over(img, 0.7, 1.4)
    return grain(img, 139, 0.05)


# ---------------------------------------------------------------- 舱壁：大小不一的白面板，检修盖、散热口、一道橙标

def hull():
    t = fbm(151, 3, 2)
    img = ramp(t, [(0, '#cbd3e4'), (0.5, '#dde4f0'), (1, '#eef2f9')])
    s = Layer(); c = s.c
    def panel(x, y, w, h, tint=None, a=1.0):
        def d(c):
            g, q = 4, 14
            def path(o):
                x0, y0, x1, y1 = x + g + o, y + g + o, x + w - g - o, y + h - g - o
                c.new_sub_path()
                for (cx, cy, st) in ((x1 - q, y0 + q, -math.pi / 2), (x1 - q, y1 - q, 0), (x0 + q, y1 - q, math.pi / 2), (x0 + q, y0 + q, math.pi)):
                    c.arc(cx, cy, q, st, st + math.pi / 2)
                c.close_path()
            path(-3); ink(c, '#76819b', 0.95); c.fill()
            path(0); ink(c, tint or '#e3e9f4', 0.92 * a); c.fill()
            path(3.4); ink(c, '#ffffff', 0.85); c.set_line_width(2.6); c.stroke()
            ink(c, '#8f9ab3', 0.5); c.set_line_width(3); c.move_to(x + 22, y + h - 8); c.line_to(x + w - 22, y + h - 8); c.stroke()
        s.wrap(d, 300, (x + w / 2, y + h / 2))
    def screw(x, y):
        s.wrap(lambda c: (ink(c, '#7d88a1', 1), c.arc(x, y, 5.4, 0, 7), c.fill(), ink(c, '#c9d1e0', 1), c.arc(x - 0.6, y - 0.8, 4, 0, 7), c.fill(), ink(c, '#5b657d', 1), c.set_line_width(1.8), c.move_to(x - 2.6, y + 1.8), c.line_to(x + 2.6, y - 1.8), c.stroke()), 10, (x, y))
    boxes = [(0, 0, 256, 192, None), (256, 0, 256, 128, '#d6deec'), (256, 128, 128, 192, None), (384, 128, 128, 192, '#edf1f8'), (0, 192, 256, 128, '#d9e0ee'), (0, 320, 192, 192, '#eaeff7'), (192, 320, 320, 192, None)]
    for b in boxes:
        panel(*b)
        x, y, w, h = b[:4]
        for sx in (18, w - 18):
            for sy in (18, h - 18):
                screw(x + sx, y + sy)
    # 橙标：一道粗一道细
    ink(c, '#f2893a', 0.95); c.rectangle(44, 140, 124, 13); c.fill(); ink(c, '#f2893a', 0.6); c.rectangle(180, 140, 32, 13); c.fill()
    # 散热口
    for k in range(5):
        y = 238 + k * 13
        ink(c, '#5d6884', 0.95); c.set_line_width(6); c.move_to(62, y); c.line_to(194, y); c.stroke()
        ink(c, '#ffffff', 0.7); c.set_line_width(2); c.move_to(62, y + 4.4); c.line_to(194, y + 4.4); c.stroke()
    # 检修盖：圆的，一圈螺丝，中间一根把手
    x, y = 96, 416
    for (rr, col, a) in ((60, '#7c87a2', 0.95), (55, '#dfe6f2', 1), (40, '#c3ccde', 1), (36, '#eaf0f8', 1)):
        ink(c, col, a); c.arc(x, y, rr, 0, 7); c.fill()
    for k in range(8):
        a = k * math.pi / 4 + 0.39
        ink(c, '#7884a0', 1); c.arc(x + math.cos(a) * 47.5, y + math.sin(a) * 47.5, 3.4, 0, 7); c.fill()
    ink(c, '#5d6884', 1); c.set_line_width(11); c.move_to(x - 18, y); c.line_to(x + 18, y); c.stroke()
    ink(c, '#f2893a', 1); c.set_line_width(5); c.move_to(x - 17, y - 1); c.line_to(x + 17, y - 1); c.stroke()
    # 斜纹警示一小块
    c.save(); c.rectangle(300, 34, 168, 22); c.clip()
    ink(c, '#f3c14b', 0.95); c.rectangle(300, 34, 168, 22); c.fill()
    ink(c, '#3d465c', 0.9); c.set_line_width(12)
    for k in range(-2, 12):
        c.move_to(300 + k * 26, 62); c.line_to(300 + k * 26 + 30, 28)
    c.stroke(); c.restore()
    img = s.over(img)
    return grain(img, 157, 0.015)


# ---------------------------------------------------------------- 竹编：一上一下，编出来的

def bamboo():
    img = ramp(fbm(171, 6, 2), [(0, '#7d5c28'), (1, '#94703a')])
    s = Layer()
    r = np.random.default_rng(173)
    W = 64
    tones = ['#dcb974', '#e6c98a', '#d2ab63', '#e0c07e']
    for j in range(N // W):
        for i in range(N // W):
            flat = (i + j) % 2 == 0
            x, y = i * W, j * W
            col = tones[int(r.integers(4))]
            def d(c, x=x, y=y, flat=flat, col=col):
                c.save(); c.translate(x + W / 2, y + W / 2)
                if not flat:
                    c.rotate(math.pi / 2)
                hw, hh = W / 2 + 7, W / 2 - 4
                c.new_sub_path(); q = 9
                for (cx, cy, st) in ((hw - q, -hh + q, -math.pi / 2), (hw - q, hh - q, 0), (-hw + q, hh - q, math.pi / 2), (-hw + q, -hh + q, math.pi)):
                    c.arc(cx, cy, q, st, st + math.pi / 2)
                c.close_path(); ink(c, col, 1); c.fill_preserve(); ink(c, '#7c5a26', 0.9); c.set_line_width(3.4); c.stroke()
                for (yy, a) in ((-hh * 0.5, 0.5), (0, 0.35), (hh * 0.5, 0.45)):
                    ink(c, '#a9803d', a); c.set_line_width(2); c.move_to(-hw + 6, yy); c.line_to(hw - 6, yy); c.stroke()
                ink(c, '#fbe9bd', 0.8); c.set_line_width(3); c.move_to(-hw + 10, -hh + 4.4); c.line_to(hw - 10, -hh + 4.4); c.stroke()
                for sx in (-1, 1):
                    ink(c, '#5e4317', 0.22); c.rectangle(sx * hw - (9 if sx > 0 else 0), -hh + 2, 9, 2 * hh - 4); c.fill()
                c.restore()
            s.wrap(d, 60, (x + W / 2, y + W / 2))
    img = s.over(img)
    return grain(img, 179, 0.04)


ALL = {'cloth': cloth, 'wood': wood, 'ceramic': ceramic, 'metal': metal, 'ice': ice, 'snow': snow, 'brick': brick, 'hull': hull, 'bamboo': bamboo}

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name in sys.argv[1:] or ALL:
        img = np.clip(ALL[name](), 0, 1)
        im = Image.fromarray((img * 255 + 0.5).astype(np.uint8), 'RGB')
        p = os.path.join(OUT, f'{name}.webp')
        im.save(p, quality=86, method=6)
        print(name, im.size, os.path.getsize(p) // 1024, 'KB')
