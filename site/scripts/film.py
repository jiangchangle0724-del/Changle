"""
A page of the site as a smooth film, for a post or a story: 1080 x 1920, thirty pictures a second, however long this
computer takes over each. The page's clock and its animations go one picture at a time (playwright's clock for timers,
requestAnimationFrame and performance.now; every animation paused and moved by hand), so nothing stutters, WebGL
included. No sound: that goes on in the app it is posted with. Needs `npm run dev` and ffmpeg.

  python3 scripts/film.py wish.mp4 [http://127.0.0.1:5173]        # 许愿罐: fifteen seconds of it

For another page: Film, a plan of what a finger does and when, and `run`. What the page asks a server for is answered
here (`answer`), with nothing made up in it that a viewer would take for real: no votes, no names, no messages.
"""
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
})()"""


class Film:
    def __init__(self, browser, seed=7, lang="zh-CN", answer=None):
        # (405 x 720 is an iPhone's width at nine by sixteen)
        self.context = browser.new_context(viewport={"width": 405, "height": 720}, device_scale_factor=1080 / 405, is_mobile=True, has_touch=True, locale=lang, timezone_id="America/Vancouver", service_workers="block")
        self.context.route("**/api/ev", lambda r: r.abort())
        self.page, self.now, self.later = self.context.new_page(), 0.0, []
        self.held, self.holding = [], True
        if answer:
            # (the first answer waits for the camera: what it sets off is in the film)
            self.context.route("**/api/**", lambda r: self.held.append(r) if self.holding and r.request.method == "GET" and answer(r, True) else answer(r, False))
        self.answer = answer
        self.page.on("pageerror", lambda e: print("page error:", str(e)[:200]))
        self.page.clock.install(time=time.time())
        self.page.add_init_script(HAND % seed)

    def open(self, url, ready):
        self.page.goto(url)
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

    def type(self, selector, words, each=0.13):
        put = "([s, w]) => { const e = document.querySelector(s); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set.call(e, w); e.dispatchEvent(new Event('input', { bubbles: true })); }"
        for k in range(1, len(words) + 1):
            self.later.append((self.now + each * k, lambda k=k: self.page.evaluate(put, [selector, words[:k]])))

    def run(self, plan, seconds, out):
        """`plan`: (second, what to do) pairs."""
        self.later += plan
        with tempfile.TemporaryDirectory() as at:
            for n in range(round(seconds * FPS)):
                self.now = n / FPS
                for x in [x for x in self.later if x[0] <= self.now]:
                    self.later.remove(x)
                    x[1]()
                self.page.clock.run_for(round(1000 * (n + 1) / FPS) - round(1000 * n / FPS))
                self.page.evaluate("ms => filmStep(ms)", 1000 / FPS)
                self.page.screenshot(path=os.path.join(at, f"{n:05d}.jpg"), type="jpeg", quality=93)
                if n % 60 == 59:
                    print(f"{(n + 1) // FPS} s", flush=True)
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-framerate", str(FPS), "-i", os.path.join(at, "%05d.jpg"), "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], check=True)
        print(out)


def wish(browser, base, out):
    """The jar as it is on changle.ca today (its wishes and their votes), a star shaken out and lit, a wish of one's own. Nothing is sent anywhere."""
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

    f = Film(browser, seed=11, answer=answer)
    f.open(f"{base}/wish", ".jar canvas")
    f.run([(2.7, lambda: f.tap(".jar-glass")), (5.5, lambda: f.tap(".slip .want")), (7.0, lambda: f.tap(".pick-start")), (8.0, lambda: f.type("#wish-text", "过年能跟爸妈一起玩的")), (9.7, lambda: f.tap(".write-papers button", 2)), (10.6, lambda: f.tap(".write-send button"))], 15.4, out)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    with sync_playwright() as p:
        b = p.chromium.launch(args=GL)
        wish(b, sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:5173", sys.argv[1])
        b.close()
