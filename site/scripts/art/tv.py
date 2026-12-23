"""The big screen's private room: draw it and put it in site/public/art/v1/tv (docs/ART.md, tv).

    python tv.py city room gel        the view over Vancouver by night, the room round the table, the room's light strips
    python tv.py city-dusk city-day room-dusk room-day      the same view and room at dusk (and dawn), and by day
    python tv.py front mist clouds    for the weather: what stands before the mountains, how far away things are, clouds
    python tv.py plane                the seaplane that comes in by day
    python tv.py steps lantern        the winners' steps (gold, silver, bronze, their light); the lanterns over the room
    python tv.py window               make the page's files of the window and the room from what has been drawn
    python tv.py pack                 ...and of the rest (the night with its sky in it, the strips, the lanterns, the steps)
    python tv.py --draft city room    half the size and quick

A city takes four to twenty-five minutes on two cores, the room and its lights five each. The big PNGs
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


# the page's own skies over a clear dusk and a clear day (site/src/tv/daylight.ts): what the floor has in it, and the room out of focus
CLEAR = dict(dusk=("#23308e", "#6a45ab", "#dd6fa0", "#ffb06c"), day=("#1f66c0", "#2e77c9", "#73b1ea", "#cfe9fa"))


def city_with_sky(hour="night"):
    if hour == "night": top = Image.open(f"{OUT}/tv-city.png").convert("RGBA"); im = sky(*top.size).convert("RGBA")
    else:
        top = Image.open(f"{OUT}/tv-city-{hour}.png").convert("RGBA"); w, h = top.size; y = np.linspace(0, 1, h); c = [rgb(k) for k in CLEAR[hour]]
        im = Image.fromarray(np.repeat(np.stack([np.interp(y, (.16, .33, .47, .60), [k[i] for k in c]) for i in range(3)], -1)[:, None, :], w, 1).astype("uint8")).convert("RGBA")
    im.alpha_composite(top); return im.convert("RGB")


def stencil(png, size, name, q, power=1.0, shade=None, fine=82):
    """how bright each spot is, as see-through: the page fills it with the game's colour. `shade`: a round
    falling off of the light (middle x, y and reach, as shares of the picture)"""
    g = np.asarray(Image.open(png).convert("RGBA")).astype(np.float32) / 255; lum = g[..., :3].max(-1) * g[..., 3]
    if shade:
        h, w = lum.shape; y, x = np.mgrid[0:h, 0:w]; d = np.hypot((x / w - shade[0]) / shade[2], (y / h - shade[1]) * h / w / shade[2]); lum = lum * (1 - 0.62 * np.clip(d, 0, 1) ** 2.2)
    a = Image.fromarray((lum ** power * 255).clip(0, 255).astype("uint8")).resize(size, Image.LANCZOS)
    Image.merge("RGBA", (*(Image.new("L", a.size, 255),) * 3, a)).save(f"{ART}/{name}.webp", "WEBP", quality=q, alpha_quality=fine, method=6)


def out_of_focus(im, r):
    """a lens's blur: every light opens into a disc"""
    a = (np.asarray(im).astype(np.float64) / 255) ** 2.2; a = a + 1.6 * a * np.clip(a.max(-1, keepdims=True) - 0.42, 0, 1)
    y, x = np.mgrid[-r:r + 1, -r:r + 1]; d = np.sqrt(x * x + y * y); k = np.clip(r + 0.5 - d, 0, 1) * (0.82 + 0.18 * d / r); k /= k.sum()
    p = np.pad(a, ((r, r), (r, r), (0, 0)), "edge"); h, w = p.shape[:2]; K = np.fft.rfft2(k, (h, w))
    out = np.stack([np.fft.irfft2(np.fft.rfft2(p[..., c]) * K, (h, w)) for c in range(3)], -1)[2 * r:, 2 * r:]
    return Image.fromarray((out.clip(0, 1) ** (1 / 2.2) * 255).astype("uint8"))


def clay(png, size, dark, light):
    """clouds drawn in plain light, in an hour's two colours"""
    a = np.asarray(Image.open(png).convert("RGBA").resize(size, Image.LANCZOS)).astype(float); lum = np.clip((a[..., :3].mean(-1) / 255 - 0.40) / 0.48, 0, 1)[..., None] ** 1.15
    return Image.fromarray(np.dstack([rgb(dark) * (1 - lum) + rgb(light) * lum, a[..., 3]]).astype("uint8"))


def stars():
    """the ones in sky(), by themselves"""
    im = np.zeros((300, WIDE, 4), "uint8"); im[..., :3] = 255; r = np.random.default_rng(1886)
    for _ in range(330):
        x, y, a, big = int(r.random() * WIDE), int(r.random() ** 1.4 * CITY_H * .40), r.random() ** 2, r.random() < .06
        s = 3 if big else 1; im[y:y + s, x:x + s, 3] = round(255 * (0.25 + 0.75 * a))
    return Image.fromarray(im)


def pack_window():
    """the city three times over with nothing behind it, the room in each light, and the weather"""
    for hour in ("night", "dusk", "day"):
        end = "" if hour == "night" else f"-{hour}"
        Image.open(f"{OUT}/tv-city{end}.png").convert("RGBA").resize((WIDE, CITY_H), Image.LANCZOS).save(f"{ART}/city-{hour}.webp", "WEBP", quality=78, alpha_quality=90, method=6)
        room = Image.open(f"{OUT}/tv-room{end}.png").convert("RGBA").resize((WIDE, HIGH), Image.LANCZOS); r, g, b, a = room.split()
        lift = [round(255 * min(1, (v / 255) ** 0.80 * (1.16 - 0.16 * v / 255))) for v in range(256)]; room = Image.merge("RGBA", (r.point(lift), g.point(lift), b.point(lift), a))
        room.save(f"{ART}/room{end}.webp", "WEBP", quality=84, alpha_quality=90, method=6)
        # until it is here: the same, out of focus, and tiny for the page itself (src/tv/roomArt.ts)
        both = Image.new("RGB", (WIDE, HIGH), "#07040a"); both.paste(city_with_sky(hour).resize((WIDE, CITY_H), Image.LANCZOS), (0, 0)); both = both.convert("RGBA"); both.alpha_composite(room)
        soft = out_of_focus(both.convert("RGB").resize((1080, 610), Image.LANCZOS), 15); tiny = io.BytesIO(); soft.resize((96, 54), Image.LANCZOS).save(tiny, "WEBP", quality=70, method=6)
        if hour != "night": soft.save(f"{ART}/soft-{hour}.webp", "WEBP", quality=72, method=6)
        names = os.path.join(HERE, "../../src/tv/roomArt.ts"); text = open(names).read(); new = re.sub(rf'({hour}: )"data:image/webp;base64,[^"]*"', lambda m: m[1] + '"data:image/webp;base64,' + base64.b64encode(tiny.getvalue()).decode() + '"', text); open(names, "w").write(new)
        dark, light = dict(night=("#1a1c4c", "#555698"), dusk=("#6b4a98", "#ffc2a6"), day=("#86a4da", "#ffffff"))[hour]; clay(f"{OUT}/tv-puffs.png", (1500, 275), dark, light).save(f"{ART}/clouds-{hour}.webp", "WEBP", quality=76, alpha_quality=80, method=6)
        dark, light = dict(night=("#15163a", "#3d3f77"), dusk=("#453d6e", "#b98d9e"), day=("#74869f", "#ccd6e2"))[hour]; clay(f"{OUT}/tv-bank.png", (1440, 213), dark, light).save(f"{ART}/bank-{hour}.webp", "WEBP", quality=72, alpha_quality=70, method=6)
    a = Image.open(f"{OUT}/tv-front.png").split()[3].resize((WIDE, CITY_H), Image.LANCZOS); Image.merge("RGBA", (*(Image.new("L", a.size, 255),) * 3, a)).save(f"{ART}/front.webp", "WEBP", quality=1, alpha_quality=90, method=6)
    stencil(f"{OUT}/tv-mist.png", (WIDE, CITY_H), "mist", 1, fine=60)
    Image.open(f"{OUT}/tv-plane.png").convert("RGBA").resize((300, 160), Image.LANCZOS).save(f"{ART}/plane.webp", "WEBP", quality=84, alpha_quality=88, method=6)
    stars().save(f"{ART}/stars.webp", "WEBP", lossless=True, method=6)
    # a grain finer than the eye sees, so the sky's long fade never shows its steps
    r = np.random.default_rng(7); g = np.zeros((96, 96, 4), "uint8"); v = r.normal(0, 1, (96, 96)); g[..., :3] = np.where(v > 0, 255, 0)[..., None]; g[..., 3] = np.clip(np.abs(v) * 2.2, 0, 7).astype("uint8"); Image.fromarray(g).save(f"{ART}/grain.webp", "WEBP", lossless=True, exact=True, method=6)
    for f in sorted(os.listdir(ART)): print(f, os.path.getsize(f"{ART}/{f}") // 1024, "KB")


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
        if name in ("pack", "window"): (pack if name == "pack" else pack_window)(); continue
        what, _, hour = name.partition("-")
        if what == "city":
            from tv_city import draw_city; draw_city(f"{OUT}/tv-{name}.png", 1080 if draft else WIDE, 20 if draft else 30, hour or "night")
        elif name in ("front", "mist"):
            import tv_masks; getattr(tv_masks, name)(f"{OUT}/tv-{name}.png", 1080 if draft else WIDE)
        elif name == "plane":
            from tv_plane import seaplane; seaplane(f"{OUT}/tv-plane.png", samples=20 if draft else 64)
        elif name == "clouds":
            import tv_clouds; tv_clouds.puffs(f"{OUT}/tv-puffs.png", 750 if draft else 1500, 24); tv_clouds.bank(f"{OUT}/tv-bank.png", 720 if draft else 1440, 24)
        elif name == "steps":
            from tv_props import step
            for k in ("gold", "silver", "bronze", "light"): step(k, f"{OUT}/tv-step-{k}.png", samples=20 if draft else 72)
        elif name == "lantern":
            from tv_props import lantern
            for k in ("body", "glow"): lantern(k, f"{OUT}/tv-lantern-{k}.png", samples=20 if draft else 72)
        else:
            import tv_room
            seen = f"{OUT}/tv-seen.png"; city_with_sky(hour or "night").save(seen); at = (f"{OUT}/tv-{name}.png", seen, 1080 if draft else WIDE, 24 if draft else 56)
            tv_room.draw_gel(*at) if name == "gel" else tv_room.draw_room(*at, hour or "night")
        print("drew", name, round(time.time() - t), "s", flush=True)
