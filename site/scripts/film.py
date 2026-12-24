"""
A page of the site as a smooth film, for a post or a story: 1080 x 1920, thirty pictures a second, however long this
computer takes over each. The page's clock and its animations go one picture at a time (playwright's clock for timers,
requestAnimationFrame and performance.now; every animation paused and moved by hand), so nothing stutters, WebGL
included. Without sound, for one that goes on in the app it is posted with; or with the page's own (`sound=True`),
every note of it at its moment of the film. Needs `npm run dev` and ffmpeg.

  python3 scripts/film.py wish.mp4 [http://127.0.0.1:5173] [words] [--sound]   # 许愿罐: sixteen seconds of it, a wish in these words
  python3 scripts/film_truth.py xmas truth.mp4                    # 真心话大冒险: a round and a half, with its sound

For another page: Film, a plan of what a finger does and when (`tap`, `type`, `finger`), what it says over it (`say`),
and `run`. What the page asks a server for is answered here (`answer`), with nothing made up in it that a viewer
would take for real: no votes, no names, no messages.
"""
import base64
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.request

from playwright.sync_api import sync_playwright

GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
FPS = 30
# (FILM_DRAFT=6: a sixth of the pictures and the rest as it is, to see whether a plan works out before waiting for all of it)
DRAFT = int(os.environ.get("FILM_DRAFT", 1))
HAND = """(() => {
  let seed = %d; Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  const real = Element.prototype.animate;
  Element.prototype.animate = function (...a) { const x = real.apply(this, a); x.pause(); x.currentTime = 0; x.mine = true; return x; };
  window.filmStep = (ms) => {
    for (const a of document.getAnimations()) {
      if (a.playState === "finished") continue;
      if (!a.mine) { a.mine = true; a.pause(); a.currentTime = 0; continue; } // (one of the stylesheet's, just begun)
      const end = a.effect.getComputedTiming().endTime, t = (a.currentTime ?? 0) + ms;
      if (t >= end && end !== Infinity) a.finish(); else a.currentTime = t;
    }
  };
  window.filmTap = (x, y) => {
    const d = document.createElement("div");
    d.style.cssText = `position:fixed;z-index:9999;left:${x - 24}px;top:${y - 24}px;width:48px;height:48px;border-radius:50%%;background:rgba(255,255,255,.38);box-shadow:0 0 0 1.5px rgba(255,255,255,.65);pointer-events:none`;
    document.body.append(d);
    d.animate([{ transform: "scale(1.5)", opacity: 0 }, { transform: "none", opacity: 1, offset: 0.3 }, { transform: "scale(.86)", opacity: 1, offset: 0.55 }, { transform: "scale(1.35)", opacity: 0 }], { duration: 620, easing: "ease-out", fill: "both" }).onfinish = () => d.remove();
  };
  // a finger that stays down and moves: a dot under it, and to the page a touch at the film's own time
  let dot, on;
  window.filmFinger = (type, x, y) => {
    if (type === "pointerdown") {
      on = document.elementFromPoint(x, y);
      dot = document.createElement("div");
      dot.style.cssText = "position:fixed;z-index:9999;left:-26px;top:-26px;width:52px;height:52px;border-radius:50%%;background:rgba(255,255,255,.42);box-shadow:0 0 0 1.5px rgba(255,255,255,.7);pointer-events:none";
      document.body.append(dot);
    }
    dot.style.transform = `translate(${x}px,${y}px)`;
    const e = new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 71, pointerType: "touch", isPrimary: true, clientX: x, clientY: y, button: type === "pointermove" ? -1 : 0, buttons: type === "pointerup" ? 0 : 1 });
    Object.defineProperty(e, "timeStamp", { value: performance.now() });
    on.dispatchEvent(e);
    if (type === "pointerup") {
      const gone = dot;
      gone.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "both" }).onfinish = () => gone.remove();
    }
  };
  // a line of large words over the page, in place of the one before it
  window.filmSay = (html, style) => {
    for (const was of document.querySelectorAll(".film-say")) {
      was.classList.remove("film-say");
      was.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(-8px)" }], { duration: 200, easing: "ease-in", fill: "both" }).onfinish = () => was.remove();
    }
    if (!html) return;
    const d = document.createElement("div");
    d.className = "film-say";
    d.innerHTML = html;
    d.style.cssText = "position:fixed;z-index:9000;left:14px;right:14px;top:16px;text-align:center;color:#fff;font:900 31px/1.28 var(--font-text);text-wrap:balance;text-shadow:0 2px 14px rgba(8,6,28,.9),0 0 3px rgba(8,6,28,.8);pointer-events:none;" + (style ?? "");
    document.body.append(d);
    d.animate([{ opacity: 0, transform: "translateY(10px) scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 340, easing: "cubic-bezier(.2,1.2,.4,1)", fill: "both" });
  };
})()"""
# The page's own sound: every AudioContext it makes is an offline one that goes by the page's clock, so whatever it plays
# is laid down at the moment of the film it belongs to, and the whole track is worked out once the pictures are done
# (music that began while the page was being set up plays on: the film takes the track from where the camera rolled).
EAR = """(() => {
  const RATE = 48000, made = [];
  let rolled = 0;
  window.filmRolls = () => { rolled = performance.now() / 1000; };
  class Kept extends OfflineAudioContext {
    constructor() { super(2, RATE * %d, RATE); made.push(this); }
    get currentTime() { return performance.now() / 1000; }
    get state() { return "running"; }
    get baseLatency() { return 0; }
    get outputLatency() { return 0; }
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
    close() { return Promise.resolve(); }
  }
  window.AudioContext = window.webkitAudioContext = Kept;
  let track;
  window.filmTrack = async (seconds) => {
    const n = Math.round(seconds * RATE), skip = Math.round(rolled * RATE), all = [new Float32Array(n), new Float32Array(n)];
    for (const c of made) {
      const b = await c.startRendering();
      if (b.length < skip + n) throw new Error(`the page was open for ${rolled} s before the film: too long for its sound, say longest`);
      for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) all[k][i] += d[skip + i]; }
    }
    track = new Int16Array(n * 2);
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) track[2 * i + k] = Math.max(-1, Math.min(1, all[k][i])) * 32767;
    return track.byteLength;
  };
  window.filmTrackPart = (at, size) => { let s = ""; for (const x of new Uint8Array(track.buffer, at, Math.min(size, track.byteLength - at))) s += String.fromCharCode(x); return btoa(s); };
})()"""


class Film:
    def __init__(self, browser, seed=7, lang="zh-CN", answer=None, sound=False, longest=150):
        # (405 x 720 is an iPhone's width at nine by sixteen)
        self.context = browser.new_context(viewport={"width": 405, "height": 720}, device_scale_factor=1080 / 405, is_mobile=True, has_touch=True, locale=lang, timezone_id="America/Vancouver", service_workers="block")
        self.context.route("**/api/ev", lambda r: r.abort())
        self.page, self.now, self.later = self.context.new_page(), 0.0, []
        self.held, self.holding, self.sound = [], True, sound
        if answer:
            # (the first answer waits for the camera: what it sets off is in the film)
            self.context.route("**/api/**", lambda r: self.held.append(r) if self.holding and r.request.method == "GET" and answer(r, True) else answer(r, False))
        self.answer = answer
        self.page.on("pageerror", lambda e: print("page error:", str(e)[:200]))
        self.page.clock.install(time=time.time())
        self.page.add_init_script(HAND % seed)
        if sound:
            self.page.add_init_script(EAR % longest)

    def open(self, url, ready, before=None):
        """`before`: what is set up on the page once it is there, before the camera rolls (the page is this film's `page`)."""
        self.page.goto(url)
        if before:
            before(self.page)
        self.page.wait_for_selector(ready, timeout=60_000)
        self.page.evaluate("document.fonts.ready.then(() => 1)")
        for _ in range(30):
            self.page.evaluate("filmStep(120)")
            time.sleep(0.08)
        self.page.clock.pause_at(self.page.evaluate("Date.now()") / 1000 + 0.06)
        self.holding = False
        for r in self.held:
            self.answer(r, False)
        time.sleep(0.8)

    def tap(self, selector, which=0):
        x, y = self.page.evaluate("([s, i]) => { const r = document.querySelectorAll(s)[i].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }", [selector, which])
        self.page.evaluate("([x, y]) => filmTap(x, y)", [x, y])
        self.later.append((self.now + 0.24, lambda: self.page.evaluate("([s, i]) => document.querySelectorAll(s)[i].click()", [selector, which])))

    def at(self, selector, which=0, x=0.5, y=0.5):
        """Where something is, in the page's pixels: its middle, or so far across and down it."""
        return self.page.evaluate("([s, i, x, y]) => { const r = document.querySelectorAll(s)[i].getBoundingClientRect(); return [r.left + r.width * x, r.top + r.height * y]; }", [selector, which, x, y])

    def finger(self, way, seconds):
        """A finger put down at the first of these points, moved along the rest and lifted at the last, as fast all the way."""
        far = [0.0]
        for a, b in zip(way, way[1:]):
            far.append(far[-1] + ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** 0.5)
        steps = max(2, round(seconds * FPS))

        def point(k):
            d = far[-1] * k / steps
            i = next(i for i in range(1, len(far)) if d <= far[i] + 1e-6)
            t = (d - far[i - 1]) / ((far[i] - far[i - 1]) or 1)
            return [way[i - 1][0] + (way[i][0] - way[i - 1][0]) * t, way[i - 1][1] + (way[i][1] - way[i - 1][1]) * t]

        put = lambda kind, k: self.page.evaluate("([t, x, y]) => filmFinger(t, x, y)", [kind, *point(k)])
        put("pointerdown", 0)
        for k in range(1, steps + 1):
            self.later.append((self.now + k / FPS, lambda k=k: put("pointermove", k)))
        self.later.append((self.now + (steps + 0.5) / FPS, lambda: put("pointerup", steps)))

    def say(self, html, style=""):
        """Large words over the page, until the next ones (none: they go)."""
        self.page.evaluate("([h, s]) => filmSay(h, s)", [html, style])

    def type(self, selector, words, each=0.13):
        put = "([s, w]) => { const e = document.querySelector(s); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set.call(e, w); e.dispatchEvent(new Event('input', { bubbles: true })); }"
        for k in range(1, len(words) + 1):
            self.later.append((self.now + each * k, lambda k=k: self.page.evaluate(put, [selector, words[:k]])))

    def run(self, plan, seconds, out):
        """`plan`: (second, what to do) pairs."""
        self.later += plan
        if self.sound:
            self.page.evaluate("filmRolls()")
        with tempfile.TemporaryDirectory() as at:
            for n in range(round(seconds * FPS)):
                self.now = n / FPS
                for x in [x for x in self.later if x[0] <= self.now]:
                    self.later.remove(x)
                    x[1]()
                self.page.clock.run_for(round(1000 * (n + 1) / FPS) - round(1000 * n / FPS))
                self.page.evaluate("ms => filmStep(ms)", 1000 / FPS)
                if n % DRAFT == 0:
                    self.page.screenshot(path=os.path.join(at, f"{n // DRAFT:05d}.jpg"), type="jpeg", quality=93)
                if n % 60 == 59:
                    print(f"{(n + 1) // FPS} s", flush=True)
            heard = []
            if self.sound:
                size, part, pcm = self.page.evaluate("s => filmTrack(s)", seconds), 3 * 2**18, os.path.join(at, "sound.pcm")
                with open(pcm, "wb") as f:
                    for k in range(0, size, part):
                        f.write(base64.b64decode(self.page.evaluate("([a, n]) => filmTrackPart(a, n)", [k, part])))
                heard = ["-f", "s16le", "-ar", "48000", "-ac", "2", "-i", pcm]
            # (as loud as what people post, fading out at the end)
            mix = ["-af", f"loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st={seconds - 0.8:.2f}:d=0.8", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest"] if heard else []
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-framerate", f"{FPS}/{DRAFT}", "-i", os.path.join(at, "%05d.jpg"), *heard, "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", *mix, "-movflags", "+faststart", out], check=True)
        print(out)


def wish(browser, base, out, words="过年能跟爸妈一起玩的", loud=False):
    """The jar as it is on changle.ca today (its wishes and their votes, in what it wears this week), a star shaken out and lit, a wish of one's own. Nothing is sent anywhere."""
    ask = urllib.request.Request("https://rooms.changle.ca/api/wishes", headers={"User-Agent": "changle-film", "Origin": "https://changle.ca"})
    wishes = json.loads(urllib.request.urlopen(ask, timeout=20).read())["wishes"]

    def answer(r, only_asking):
        url, body = r.request.url, r.request.post_data
        if only_asking:
            return url.endswith("/wishes")
        if "/wishes" not in url:
            return r.fulfill(status=401, json={"error": "signed-out"})
        if not body:
            return r.fulfill(json={"wishes": wishes})
        d = json.loads(body)
        if "up" in d:
            w = next(w for w in wishes if f"/{w['id']}/" in url)
            return r.fulfill(json={"votes": w["votes"] + d["up"], "voted": d["up"]})
        r.fulfill(json={"wish": {**wishes[0], "id": 990, "text": d["text"], "zh": None, "en": None, "paper": d["paper"], "house": False, "name": "", "votes": 1, "voted": True, "mine": True, "status": "new"}})

    f = Film(browser, seed=11, answer=answer, sound=loud, longest=60)
    f.open(f"{base}/wish", ".jar canvas")
    f.run([(3.0, lambda: f.tap(".jar-glass")), (5.8, lambda: f.tap(".slip .want")), (7.3, lambda: f.tap(".pick-start")), (8.3, lambda: f.type("#wish-text", words)), (10.0, lambda: f.tap(".write-papers button", 2)), (10.9, lambda: f.tap(".write-send button"))], 15.8, out)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    with sync_playwright() as p:
        b = p.chromium.launch(args=GL)
        said = [a for a in sys.argv[1:] if a != "--sound"]
        wish(b, said[1] if len(said) > 1 else "http://127.0.0.1:5173", said[0], *said[2:3], loud="--sound" in sys.argv)
        b.close()
