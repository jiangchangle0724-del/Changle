#!/usr/bin/env python3
"""木头人蹦迪: the phone that judges (camera.ts), with the real outline model and its pictures really drawn.

Drawing in software takes a second a picture, far too slow to judge at the same time, so the camera is run here on a
clock of its own: made-up friends (fixtures/freeze) stand in front of it for a hold, a frame every 33 ms of that
clock, and then the lights, the wood and the photo are drawn once each and looked at.

Needs the dev server (npm run dev) and /party/camera/wasm behind it (docs/briefs/freeze.md, 测试):
  python3 scripts/freeze_mirror_check.py [http://127.0.0.1:5173/]
SHOTS=<folder> keeps the pictures.
"""
import base64, io, os, sys

from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173/")
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "freeze")
OUT = os.environ.get("SHOTS")
fails = []


def ok(cond, msg):
    print(("ok   " if cond else "FAIL ") + msg, flush=True)
    if not cond:
        fails.append(msg)


def data(name):
    return "data:image/jpeg;base64," + base64.b64encode(open(os.path.join(HERE, name + ".jpg"), "rb").read()).decode()


# a FreezeCamera with a drawing in place of its video, stepped by hand
SETUP = """async ([still, moved]) => {
  const { FreezeCamera } = await import('/src/party/freeze/camera.ts');
  const { makeWoodCam } = await import('/src/party/freeze/woodcam.ts');
  const { FilesetResolver, ImageSegmenter } = await import('/node_modules/.vite/deps/@mediapipe_tasks-vision.js').catch(() => import('/node_modules/@mediapipe/tasks-vision/vision_bundle.mjs'));
  const files = await FilesetResolver.forVisionTasks('/party/camera/wasm');
  const lines = await ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: '/models/freeze/selfie_segmenter.tflite', delegate: 'CPU' }, runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false });
  const load = (s) => new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.src = s; });
  const pics = [await load(still), await load(moved)];
  const real = performance.now.bind(performance);
  let sim = 1000;
  // one hold: the cut, 700 ms, then the judging; `moves`: ms into it that the one in the middle lets her arms down (0: never); `sway`: how far the hand shakes, in points of 720
  window.hold = ({ moves, sway, lamps }) => {
    const c = Object.assign(document.createElement('canvas'), { width: 720, height: 960 });
    Object.assign(c, { videoWidth: 720, videoHeight: 960, readyState: 4 });
    const g = c.getContext('2d');
    const cam = new FreezeCamera();
    Object.assign(cam, { video: c, stream: {}, wood: null, lines, status: 'on', facing: 'environment', aimUntil: 0, next() {} });
    performance.now = () => sim;
    const start = (cam.woodAt = cam.cutAt = sim);
    let armed = 0;
    let after = -1;
    cam.onCatch = () => { if (after < 0) after = sim - armed - moves; };
    while (sim - start < 3300) {
      sim += 33;
      if (!armed && sim - start >= 700) { cam.arm(); armed = sim; }
      const s = sim / 1000;
      g.drawImage(pics[moves && armed && sim - armed > moves ? 1 : 0], -20 + sway * Math.sin(s * 2.1), -26 + sway * Math.cos(s * 1.7), 760, 1013);
      if (lamps) { g.globalCompositeOperation = 'multiply'; g.fillStyle = `hsl(${Math.floor(s * 2.5) * 97 % 360} 90% 70%)`; g.fillRect(0, 0, 720, 960); g.globalCompositeOperation = 'source-over'; }
      c.currentTime = s;
      cam.frame();
    }
    performance.now = real;
    window.cam = cam;
    return { caught: cam.judge.caught.map((m) => m.x), after, here: cam.here };
  };
  // the picture as it would be drawn: `lights` (beats into the music), or the photo of the end of the hold
  window.draw = ({ lights, cold }) => {
    const cam = window.cam;
    cam.wood ??= makeWoodCam();
    if (!cam.wood) return null;
    if (lights === undefined) { document.body.append(cam.view); cam.hold(); return cam.shot.toDataURL('image/jpeg', 0.92); }
    cam.wood.draw(cam.video, 720, 960, { lights: { show: 1, beat: lights, pulse: 0.6, cold: cold ?? 0, power: 1, gain: cam.gain }, wood: 0, thaw: 0, size: 0.16, slide: { x: 0, y: 0 }, glow: 0 });
    return cam.wood.canvas.toDataURL('image/jpeg', 0.92);
  };
}"""


def picture(url, name):
    im = Image.open(io.BytesIO(base64.b64decode(url.split(",")[1]))).convert("RGB")
    if OUT:
        os.makedirs(OUT, exist_ok=True)
        im.save(os.path.join(OUT, f"mirror-{name}.jpg"), quality=90)
    return im


def woody(im):
    """how much of a picture is the colour of wood: red over green over blue, neither grey nor bright red"""
    raw = im.resize((90, 120)).tobytes()
    px = [raw[i : i + 3] for i in range(0, len(raw), 3)]
    return sum(1 for r, g, b in px if r > g > b and 8 < r - g < 110 and g - b > 12) / len(px)


with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    pg = b.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE, wait_until="networkidle")
    pg.evaluate(SETUP, [data("friends"), data("friends-moved")])

    r = pg.evaluate("hold({ moves: 0, sway: 0 })")
    ok(r["here"] and not r["caught"], f"three made-up friends hold still: nobody caught {r}")
    r = pg.evaluate("hold({ moves: 0, sway: 9 })")
    ok(not r["caught"], f"nor when the hand shakes {r}")
    r = pg.evaluate("hold({ moves: 0, sway: 4, lamps: true })")
    ok(not r["caught"], f"nor when the lamps change colour {r}")
    r = pg.evaluate("hold({ moves: 1100, sway: 5 })")
    ok(len(r["caught"]) == 1 and 0.5 < r["caught"][0] < 0.72, f"the one in the middle lets her arms down: caught, and nobody else {r}")
    ok(0 <= r["after"] < 400, f"within {round(r['after'])} ms")

    raw = picture(data("friends-moved"), "camera")
    lit = picture(pg.evaluate("draw({ lights: 9.2 })"), "lights")
    a, c = ImageStat.Stat(raw.convert("L")).mean[0], ImageStat.Stat(lit.convert("L")).mean[0]
    ok(c < a * 0.85, f"under the club's lights the room is darker ({a:.0f} to {c:.0f})")
    ok(ImageStat.Stat(lit.convert("HSV")).mean[1] > ImageStat.Stat(raw.convert("HSV")).mean[1] * 1.2, "and full of colour")
    cold = ImageStat.Stat(picture(pg.evaluate("draw({ lights: 9.2, cold: 1 })"), "cold")).mean
    ok(cold[2] > cold[0] * 1.2, "blue in slow motion")
    photo = picture(pg.evaluate("draw({})"), "photo")
    ok(woody(photo) > 0.8, f"the photo is wood ({woody(photo):.0%} of it)")
    x = int(r["caught"][0] * photo.width)
    jeans = photo.crop((x - 26, int(photo.height * 0.64), x + 26, int(photo.height * 0.7)))
    ok(woody(jeans) < 0.35, f"but whoever moved is back in her own colours ({woody(jeans):.0%} wood)")
    ok(not errs, f"no page errors {errs[:2]}")
    b.close()

print("\nfreeze mirror check:", "ALL PASS" if not fails else f"{len(fails)} FAILED: {fails}")
sys.exit(1 if fails else 0)
