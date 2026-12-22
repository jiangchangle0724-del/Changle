"""The big screen's private room: draw it and put it in site/public/art/v1/tv (docs/ART.md, tv).

    python tv.py city room gel        the view over Vancouver, the room round the table, the room's light strips
    python tv.py steps lantern        the winners' steps (gold, silver, bronze, their light); the lanterns over the room
    python tv.py pack                 make the page's files from what has been drawn
    python tv.py --draft city room    half the size and quick

The city takes about twenty-five minutes on two cores, the room and its lights five each. The big PNGs
stay in scripts/art/out (not in git)."""
import base64, io, os, re, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
from PIL import Image

OUT, ART = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/v1/tv")
WIDE, HIGH, CITY_H = 2160, 1220, 640


def rgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def sky(w, h):
    """the night over the city: ink overhead, a violet haze where the lights reach it, stars"""
    stops = [(0, "#0a0824"), (.24, "#130e3e"), (.44, "#2a1a63"), (.60, "#58308a"), (.74, "#9a4a9c"), (1, "#c8648f")]
    y = np.linspace(0, 1, h)[:, None]; out = np.zeros((h, 3))
    for (a, c), (b, d) in zip(stops, stops[1:]):
        m = (y[:, 0] >= a) & (y[:, 0] <= b); t = (y[m] - a) / (b - a); out[m] = rgb(c) * (1 - t) + rgb(d) * t
    im = np.repeat(out[:, None, :], w, 1); r = np.random.default_rng(1886); k = w / WIDE
    for _ in range(330):
        x, yy, a, big = int(r.random() * w), int(r.random() ** 1.4 * h * .40), r.random() ** 2, r.random() < .06
        s = max(1, round((2.6 if big else 1.4) * k)); im[yy:yy + s, x:x + s] += (255 - im[yy:yy + s, x:x + s]) * (0.25 + 0.75 * a)
    # (a grain finer than the eye sees, so the long fade never shows its steps)
    im += r.normal(0, 1.1, im.shape)
    return Image.fromarray(im.clip(0, 255).astype("uint8"))


def city_with_sky():
    top = Image.open(f"{OUT}/tv-city.png").convert("RGBA"); im = sky(*top.size).convert("RGBA"); im.alpha_composite(top); return im.convert("RGB")


def stencil(png, size, name, q, power=1.0, shade=None):
    """how bright each spot is, as see-through: the page fills it with the game's colour. `shade`: a round
    falling off of the light (middle x, y and reach, as shares of the picture)"""
    g = np.asarray(Image.open(png).convert("RGBA")).astype(np.float32) / 255; lum = g[..., :3].max(-1) * g[..., 3]
    if shade:
        h, w = lum.shape; y, x = np.mgrid[0:h, 0:w]; d = np.hypot((x / w - shade[0]) / shade[2], (y / h - shade[1]) * h / w / shade[2]); lum = lum * (1 - 0.62 * np.clip(d, 0, 1) ** 2.2)
    a = Image.fromarray((lum ** power * 255).clip(0, 255).astype("uint8")).resize(size, Image.LANCZOS)
    Image.merge("RGBA", (*(Image.new("L", a.size, 255),) * 3, a)).save(f"{ART}/{name}.webp", "WEBP", quality=q, alpha_quality=82, method=6)


def out_of_focus(im, r):
    """a lens's blur: every light opens into a disc"""
    a = (np.asarray(im).astype(np.float64) / 255) ** 2.2; a = a + 1.6 * a * np.clip(a.max(-1, keepdims=True) - 0.42, 0, 1)
    y, x = np.mgrid[-r:r + 1, -r:r + 1]; d = np.sqrt(x * x + y * y); k = np.clip(r + 0.5 - d, 0, 1) * (0.82 + 0.18 * d / r); k /= k.sum()
    p = np.pad(a, ((r, r), (r, r), (0, 0)), "edge"); h, w = p.shape[:2]; K = np.fft.rfft2(k, (h, w))
    out = np.stack([np.fft.irfft2(np.fft.rfft2(p[..., c]) * K, (h, w)) for c in range(3)], -1)[2 * r:, 2 * r:]
    return Image.fromarray((out.clip(0, 1) ** (1 / 2.2) * 255).astype("uint8"))


def pack():
    os.makedirs(ART, exist_ok=True)
    for f in ("gold", "silver", "bronze"):
        if os.path.exists(f"{OUT}/tv-step-{f}.png"): Image.open(f"{OUT}/tv-step-{f}.png").save(f"{ART}/step-{f}.webp", "WEBP", quality=80, alpha_quality=88, method=6)
    if os.path.exists(f"{OUT}/tv-lantern-body.png"):
        Image.open(f"{OUT}/tv-lantern-body.png").save(f"{ART}/lantern.webp", "WEBP", quality=80, alpha_quality=88, method=6); stencil(f"{OUT}/tv-lantern-glow.png", (420, 735), "lantern-glow", 60, shade=(0.49, 0.47, 0.46))
    if os.path.exists(f"{OUT}/tv-step-light.png"): stencil(f"{OUT}/tv-step-light.png", (540, 580), "step-light", 60, 0.9)
    town = city_with_sky().resize((WIDE, CITY_H), Image.LANCZOS); town.save(f"{ART}/city.webp", "WEBP", quality=78, method=6)
    # (a TV in a lit room eats the dark tones: the velvet comes up a stop, the lights stay where they are)
    room = Image.open(f"{OUT}/tv-room.png").convert("RGBA").resize((WIDE, HIGH), Image.LANCZOS); r, g, b, a = room.split()
    lift = [round(255 * min(1, (v / 255) ** 0.80 * (1.16 - 0.16 * v / 255))) for v in range(256)]; room = Image.merge("RGBA", (r.point(lift), g.point(lift), b.point(lift), a))
    room.save(f"{ART}/room.webp", "WEBP", quality=84, alpha_quality=90, method=6)
    # the light strips
    stencil(f"{OUT}/tv-gel.png", (WIDE // 2, HIGH // 2), "gel", 60, 0.92)
    # the same room out of focus, for behind a game
    both = Image.new("RGB", (WIDE, HIGH), "#07040a"); both.paste(town, (0, 0)); both = both.convert("RGBA"); both.alpha_composite(room)
    soft = out_of_focus(both.convert("RGB").resize((1080, 610), Image.LANCZOS), 15); soft.save(f"{ART}/soft.webp", "WEBP", quality=72, method=6)
    # and tiny, for the page itself (src/tv/roomArt.ts)
    tiny = io.BytesIO(); soft.resize((96, 54), Image.LANCZOS).save(tiny, "WEBP", quality=70, method=6)
    names = os.path.join(HERE, "../../src/tv/roomArt.ts"); text = open(names).read()
    open(names, "w").write(re.sub(r"data:image/webp;base64,[^\"]*", "data:image/webp;base64," + base64.b64encode(tiny.getvalue()).decode(), text))
    for f in ("city", "room", "gel", "soft"): print(f, os.path.getsize(f"{ART}/{f}.webp") // 1024, "KB")


if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args; names = [a for a in args if not a.startswith("--")]
    os.makedirs(OUT, exist_ok=True)
    for name in names:
        t = time.time()
        if name == "pack": pack(); continue
        if name == "city":
            from tv_city import draw_city; draw_city(f"{OUT}/tv-city.png", 1080 if draft else WIDE, 20 if draft else 30)
        elif name == "steps":
            from tv_props import step
            for k in ("gold", "silver", "bronze", "light"): step(k, f"{OUT}/tv-step-{k}.png", samples=20 if draft else 72)
        elif name == "lantern":
            from tv_props import lantern
            for k in ("body", "glow"): lantern(k, f"{OUT}/tv-lantern-{k}.png", samples=20 if draft else 72)
        else:
            import tv_room
            seen = f"{OUT}/tv-seen.png"; city_with_sky().save(seen)
            (tv_room.draw_room if name == "room" else tv_room.draw_gel)(f"{OUT}/tv-{name}.png", seen, 1080 if draft else WIDE, 24 if draft else 56)
        print("drew", name, round(time.time() - t), "s", flush=True)
