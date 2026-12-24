"""A page of the site filmed one picture at a time, with its own sound (README.md). The page's clock, its animations and
its audio go forward together: for its AudioContext the page is given an OfflineAudioContext, which plays exactly one
picture's worth and waits. So nothing stutters however slow the computer, and every note is where the page put it."""
import base64, json, os, subprocess, time, wave
HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get("BASE", "http://127.0.0.1:5173")
OUT = os.environ.get("OUT", os.path.normpath(os.path.join(HERE, "..", "..", "local-shots", "tune-film"))); os.makedirs(OUT, exist_ok=True)
W, H, S, FPS, RATE = 414, 736, 1080 / 414, int(os.environ.get("FPS", "60")), 48000
# every CSS transition and animation on the page is held, and moved on by us (as in ../undercover_film/camera.py)
STEP="""
(() => {
  // every CSS transition and animation on the page is held, and moved on by us
  const seen = new WeakMap();
  window.__step = (dt) => {
    for (const a of document.getAnimations()) {
      let s = seen.get(a);
      if (!s) {
        const eff = a.effect?.getComputedTiming?.() ?? {};
        a.pause();
        const at = Number(a.currentTime) || 0;
        // one that began since the last frame starts at nought; one that was running goes on from where it was
        s = { t: at < 400 && window.__fresh ? 0 : at, end: Number(eff.endTime ?? Infinity) };
        seen.set(a, s);
      } else if (s.done) continue;
      else s.t += dt * (a.playbackRate || 1);
      if (Number.isFinite(s.end) && s.t >= s.end) { s.done = true; try { a.finish(); } catch { a.currentTime = s.end; } }
      else a.currentTime = s.t;
    }
    window.__fresh = true;
  };
  window.__finger = (x, y, on) => {
    let f = document.getElementById("finger");
    if (!f) { f = document.createElement("i"); f.id = "finger"; document.body.append(f); }
    f.style.left = x + "px"; f.style.top = y + "px"; f.dataset.on = on ? "1" : "";
  };
})();
"""
TAPE = """(() => {
  const rate = %d, off = new OfflineAudioContext(2, Math.ceil(%f * rate), rate);
  const suspend = off.suspend.bind(off), resume = off.resume.bind(off);
  Object.defineProperty(off, 'state', { get: () => 'running' });
  off.resume = async () => {}; off.suspend = async () => {}; off.close = async () => {};
  window.AudioContext = window.webkitAudioContext = function () { return off; };
  const stops = []; let n = 0, done = null;
  window.__tape = {
    // the end of every picture, in seconds
    ready(times) { for (const t of times) stops.push(suspend(t)); done = off.startRendering(); return stops[0].then(() => 1); },
    next() { n++; const p = stops[n]; if (n <= stops.length) void resume(); return p ? p.then(() => 1) : 1; },
    async cut() {
      const b = await done, L = b.getChannelData(0), R = b.getChannelData(1), o = new Int16Array(L.length * 2); let top = 0;
      for (let i = 0; i < L.length; i++) { top = Math.max(top, Math.abs(L[i]), Math.abs(R[i])); o[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; o[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
      const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
      return { pcm: btoa(s), top };
    },
  };
})();"""
CSS = """
.ui-game-header{visibility:hidden!important;height:112px!important;min-height:112px!important;padding:0!important}.ui-game-header *{display:none!important}
.app,.game-screen{--bar-h:112px!important}
.cap{position:fixed;left:0;right:0;top:0;z-index:150;pointer-events:none;text-align:center;color:#fff}
.cap b{position:absolute;left:0;right:0;top:26px;font:900 33px/1.15 "Unbounded Variable","Noto Sans CJK SC";text-shadow:0 2px 0 rgba(12,6,40,.55),0 0 30px rgba(12,6,40,.9);animation:cap-in 420ms cubic-bezier(.2,1.5,.4,1) both}
.cap small{position:absolute;left:0;right:0;top:72px;font:700 17px/1.4 "Figtree Variable","Noto Sans CJK SC";color:#d9cff5;text-shadow:0 0 14px rgba(12,6,40,.95);animation:cap-in 420ms 90ms cubic-bezier(.2,1.2,.4,1) both}
@keyframes cap-in{from{opacity:0;transform:translateY(14px) scale(.92)}}
#finger{position:fixed;z-index:200;width:62px;height:62px;margin:-31px 0 0 -31px;border-radius:50%;pointer-events:none;background:rgba(255,255,255,.3);border:2.5px solid rgba(255,255,255,.85);box-shadow:0 4px 22px rgba(5,2,20,.45);opacity:0;transform:scale(1.5);transition:opacity 130ms ease-out,transform 170ms cubic-bezier(.2,.9,.3,1)}
#finger[data-on="1"]{opacity:1;transform:scale(1)}
.stamp-layer{display:none!important}
"""
PEOPLE = [{"id": "a", "name": "小美", "c": 2, "h": "bow"}, {"id": "b", "name": "阿强", "c": 0, "h": "party"}, {"id": "c", "name": "Kevin", "c": 4, "h": "phones"}, {"id": "d", "name": "老王", "c": 3, "h": "bunny"}]

class Take:
    """before: seconds of page that run with their sound but aren't filmed; seconds: filmed; after: sound only"""
    def __init__(self, browser, name, before, seconds, after=0.0, people=PEOPLE, store=None, css="", now=None):
        self.name, self.before, self.seconds, self.after = name, before, seconds, after
        self.total = before + seconds + after
        c = self.c = browser.new_context(viewport={"width": W, "height": H}, device_scale_factor=S, has_touch=True, is_mobile=True, locale="zh-CN", service_workers="block")
        c.route("**/api/ev", lambda r: r.abort()); c.route("https://itunes.apple.com/**", lambda r: r.fulfill(status=200, body='{"feed": {}}', headers={"content-type": "application/json", "access-control-allow-origin": "*"}))
        g = self.g = c.new_page(); g.on("pageerror", lambda e: print("  page error", str(e)[:200]))
        g.clock.install(time=now or time.time())
        put = {"lazysusan.settings.v1": {"lang": "zh", "sound": True, "music": False, "customPenalty": "", "players": people}, **(store or {})}
        g.add_init_script("".join(f"localStorage.setItem({json.dumps(k)}, {json.dumps(json.dumps(v, ensure_ascii=False))});" for k, v in put.items()) + "sessionStorage.setItem('lazysusan.entered','1');")
        g.add_init_script(TAPE % (RATE, self.total + 1.0)); self.css = css; self.k = 0
    def open(self, path, ready):
        g = self.g; g.goto(BASE + path, wait_until="domcontentloaded"); g.wait_for_selector(ready, timeout=60000); g.evaluate("document.fonts.ready.then(() => 1)")
        g.add_style_tag(content=CSS + self.css); g.wait_for_timeout(1200)
        g.clock.pause_at(g.evaluate("Date.now()") / 1000 + 0.05); g.evaluate(STEP)
        self.cdp = self.c.new_cdp_session(g); self.done = 0
        n = round(self.total * FPS); self.ends = [(i + 1) / FPS for i in range(n)]
        self.first = True
        self.ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "10", "-pix_fmt", "yuv420p", f"{OUT}/{self.name}.mkv"], stdin=subprocess.PIPE)
    @property
    def t(self): return self.k / FPS - self.before          # film time: nought is the first picture kept
    def one(self):
        g = self.g; want = round((self.k + 1) * 1000 / FPS); dt = want - self.done; self.done = want
        g.clock.run_for(dt); g.evaluate("(dt) => window.__step(dt)", dt)
        if 0 <= self.t < self.seconds - 1e-6:
            r = self.cdp.send("Page.captureScreenshot", {"format": "jpeg", "quality": 93, "optimizeForSpeed": True, "clip": {"x": 0, "y": 0, "width": W, "height": H, "scale": S}})
            self.ff.stdin.write(base64.b64decode(r["data"]))
        if self.first: g.evaluate("t => __tape.ready(t)", self.ends[:-1]); self.first = False
        else: g.evaluate("__tape.next()")
        self.k += 1
    def to(self, t):
        while self.t < t - 0.5 / FPS: self.one()
    def cap(self, big, small=""):
        self.g.evaluate("([b, s]) => { document.querySelector('.cap')?.remove(); const d = document.createElement('div'); d.className = 'cap'; d.innerHTML = `<b>${b}</b><small>${s}</small>`; document.body.append(d); }", [big, small])
    def at(self, sel, i=0): return self.g.evaluate("([s, i]) => { const r = document.querySelectorAll(s)[i].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.6] }", [sel, i])
    def finger(self, sel, i=0, on=True, xy=None):
        x, y = xy or self.at(sel, i); self.g.evaluate("([x, y, on]) => __finger(x, y, on)", [x, y, on])
    def slap(self, sel, i=0, down="pointerdown"):
        """the finger comes down, presses, lifts"""
        self.finger(sel, i, False); self.one(); self.finger(sel, i, True); T = self.t + 0.13; self.to(T)
        self.g.evaluate("([s, i, d]) => { const e = document.querySelectorAll(s)[i]; if (d === 'click') e.click(); else e.dispatchEvent(new PointerEvent(d, { bubbles: true, cancelable: true, pointerType: 'touch' })) }", [sel, i, down])
        self.lift = self.t + 0.22
    def close(self):
        self.to(self.seconds + self.after - 0.5 / FPS); self.ff.stdin.close(); self.ff.wait()
        while self.k < len(self.ends) + 1: self.g.evaluate("__tape.next()"); self.k += 1
        r = self.g.evaluate("__tape.cut()"); w = wave.open(f"{OUT}/{self.name}.wav", "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(base64.b64decode(r["pcm"])); w.close()
        print(self.name, "filmed", self.seconds, "s, loudest", round(r["top"], 3), flush=True); self.c.close()
