"""额头便利贴 in Safari's own engine, without a Mac: a pad of our own, a turn filmed and kept, the podium.

WebKitGTK is the engine of the iPhone's Safari, for Linux. It has no motion sensors and no iPhone sound,
but it lays a page out, runs it and films (with a made-up camera) the way Safari does. On Ubuntu 24.04:

    apt-get install -y webkit2gtk-driver xvfb gstreamer1.0-plugins-good gstreamer1.0-libav && pip install selenium pillow
    npm run dev -- --host 127.0.0.1        # in site/
    python3 scripts/postit_webkit.py [http://127.0.0.1:5173/]        # pictures go to $SHOTS, or /tmp/webkit

Another page can be looked at the same way: `with Phone(args...) as p: p.open("/g/<slug>"); p.shot("name")`.
"""
import base64, io, json, os, subprocess, sys, time

from PIL import Image
from selenium import webdriver
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.webkitgtk.options import Options
from selenium.webdriver.webkitgtk.service import Service

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173/")
OUT = os.environ.get("SHOTS", "/tmp/webkit")
BROWSER = "/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser"
fails = []


def ok(good, what):
    print("ok  " if good else "FAIL", what, flush=True)
    if not good:
        fails.append(what)


class Phone:
    """A window can't be as narrow as a phone, so the page is in a frame that is: to the page it is the screen."""

    def __init__(self, w=390, h=844, lang="zh", people=("Steve", "Mia"), store=None):
        self.w, self.h = w, h
        self.screen = subprocess.Popen(["Xvfb", ":77", "-screen", "0", f"{max(w, 700) * 2}x{(h + 160) * 2}x24", "-nolisten", "tcp"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(1)
        # (twice the pixels, like a phone; no graphics card; the page is ours, so no sandbox around it)
        env = {**os.environ, "DISPLAY": ":77", "GDK_SCALE": "2", "LIBGL_ALWAYS_SOFTWARE": "1", "WEBKIT_DISABLE_DMABUF_RENDERER": "1", "WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS": "1", "NO_PROXY": "127.0.0.1,localhost", "no_proxy": "127.0.0.1,localhost"}
        o = Options()
        o.binary_location = BROWSER
        for a in ("--automation", "--enable-media-stream=true", "--enable-mock-capture-devices=true"):
            o.add_argument(a)
        self.d = webdriver.WebKitGTK(options=o, service=Service(executable_path="/usr/bin/WebKitWebDriver", env=env))
        self.d.set_script_timeout(90)
        self.d.set_window_size(max(w, 460), h + 40)
        self.d.get(BASE + "robots.txt")
        settings = {"lang": lang, "sound": False, "music": False, "customPenalty": "", "players": [{"id": f"p{i}", "name": n} for i, n in enumerate(people)]}
        self.d.execute_script("localStorage.clear(); for (const k in arguments[0]) localStorage.setItem(k, arguments[0][k])", {"lazysusan.settings.v1": json.dumps(settings), **(store or {})})

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.d.quit()
        self.screen.terminate()
        self.screen.wait()

    def open(self, path):
        self.d.switch_to.default_content()
        self.d.execute_script("""const [w, h, src] = arguments; document.documentElement.innerHTML = '<body style="margin:0"></body>'; const f = document.createElement('iframe'); f.id = 'f'; f.allow = 'camera; microphone'; f.style.cssText = `border:0;display:block;width:${w}px;height:${h}px`; document.body.append(f); f.src = src;
          f.onload = () => { const p = f.contentWindow; p.__errors = []; p.addEventListener('error', (e) => p.__errors.push(e.message)); p.addEventListener('unhandledrejection', (e) => p.__errors.push(String(e.reason))) }""", self.w, self.h, path)
        time.sleep(1.5)
        self.d.switch_to.frame(self.d.find_element(By.ID, "f"))

    def js(self, code, *a):
        return self.d.execute_script(code, *a)

    def all(self, css):
        return self.d.find_elements(By.CSS_SELECTOR, css)

    def until(self, fn, what, s=15):
        end = time.time() + s
        while time.time() < end:
            got = fn()
            if got:
                return got
            time.sleep(0.1)
        raise SystemExit(f"never came: {what}\n{self.js('return document.body.innerText')[:400]}")

    def wait(self, css, s=15):
        return self.until(lambda: self.all(css), css, s)[0]

    def tap(self, name):
        """By what it says: all of it, or its start."""
        find = "const [n] = arguments; const all = [...document.querySelectorAll('button, [role=radio], [role=tab]')].filter((b) => b.offsetParent && !b.disabled).map((b) => [b, (b.getAttribute('aria-label') || b.innerText).trim()]); return (all.find(([, t]) => t === n) ?? all.find(([, t]) => t.startsWith(n)))?.[0] ?? null"
        self.until(lambda: self.js(find, name), name).click()

    def key(self, k):
        ActionChains(self.d, duration=0).send_keys(k).perform()

    def shot(self, name):
        os.makedirs(OUT, exist_ok=True)
        self.d.switch_to.default_content()
        im = Image.open(io.BytesIO(base64.b64decode(self.d.get_screenshot_as_base64()))).convert("RGB")
        self.d.switch_to.frame(self.d.find_element(By.ID, "f"))
        im.crop((0, 0, self.w * 2, self.h * 2)).save(f"{OUT}/{name}.png")
        wide = self.js("return document.documentElement.scrollWidth - innerWidth")
        ok(wide <= 0, f"{name}: as wide as the phone")


def turn(p, keys, name=None):
    p.wait(".heads-start").click()
    p.wait(".heads-stage.is-play")
    time.sleep(1)
    if name:
        p.shot(name)
    for k in keys:
        p.key(k)
        time.sleep(0.8)
    p.key(" ")
    p.tap("这轮到这儿")
    p.wait(".pi-haul")
    time.sleep(2)


def evening():
    with Phone() as p:
        p.open("/g/post-it/play")
        p.wait(".pi-shelf")
        time.sleep(1.5)
        p.shot("1-shelf")
        tall = p.js("return [...document.querySelectorAll('.pi-shelf-pad')].slice(0, 2).map((e) => e.getBoundingClientRect().height)")
        ok(tall[1] < tall[0], f"the next pad stands further back ({tall[1]:.0f} high beside {tall[0]:.0f})")
        p.tap("自己写")
        time.sleep(1.5)
        p.tap("写一本")
        field = p.wait(".pi-own-form input")
        time.sleep(0.8)
        field.send_keys("老王的假发", Keys.ENTER)
        p.js("const d = new DataTransfer(); d.setData('text/plain', arguments[0]); document.querySelector('.pi-own-form input').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }))", "1. 楼下奶茶店=Bubble tea downstairs\n2. 永远修不好的打印机\n3. Karaoke\n4. 去年圣诞节那次唱歌\n5. 公司年会抽奖")
        time.sleep(0.8)
        p.shot("2-own")
        ok(len(p.all(".pi-own-wall li")) == 6, "a pasted list comes apart")
        p.tap("好了")
        time.sleep(1.2)
        p.tap("开始")
        time.sleep(0.8)
        # (the camera is still being opened when the turn starts: it takes it as it opens)
        p.wait(".pi-film-switch button").click()
        time.sleep(0.2)
        p.tap("准备好了")
        time.sleep(1.2)
        p.shot("3-raise")
        turn(p, [Keys.ARROW_DOWN, Keys.ARROW_UP, Keys.ARROW_DOWN], "4-play")
        p.wait("button.pi-film", 10)
        p.shot("5-wall")
        p.wait("button.pi-film").click()
        time.sleep(3)
        p.shot("6-replay")
        at = p.js("const v = document.querySelector('.pi-replay-frame video'); return [v.videoWidth, v.currentTime]")
        ok(at[0] > 0 and at[1] > 1, f"the film plays ({at[0]} wide, {at[1]:.1f}s in)")
        p.tap("关掉")
        time.sleep(0.6)
        p.tap("下一位")
        time.sleep(0.6)
        p.tap("准备好了")
        turn(p, [Keys.ARROW_DOWN])
        p.tap("看谁猜得最多")
        time.sleep(3.6)
        p.shot("7-podium")
        ok(p.js("return window.__errors") == [], "no page errors")


def keep():
    """Five seconds of film with the words written into it (WebKitGTK spoils a film that was paused, so this one isn't)."""
    with Phone() as p:
        p.open("/g/post-it/play")
        p.wait(".pi-shelf")
        got = p.d.execute_async_script("""const done = arguments[0], ms = (n) => new Promise((r) => setTimeout(r, n)); (async () => {
          const at = '/src/party/postit/'; const [{ Reel, whatRecords }, { keepFilm }, { dresser }] = await Promise.all(['film.ts', 'keep.ts', 'overlay.ts'].map((f) => import(at + f)));
          const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true }); const type = await whatRecords(s);
          const reel = new Reel(s, type, 'p0', 'Steve', 60000, performance.now(), 0); reel.script.word({ zh: '奶茶', en: 'Bubble tea' }, 0); await ms(2000); reel.script.answer(true, reel.now()); reel.script.word({ zh: '假发', en: 'Wig' }, reel.now()); await ms(3000);
          const film = await reel.stop(); s.getTracks().forEach((t) => t.stop()); if (!film) return [type, 0, 0];
          const kept = await keepFilm(film, await dresser(film, { zh: true, paper: 'lime', you: false }), () => {}, new AbortController().signal); return [type, film.blob.size, kept.size];
        })().then(done, (e) => done([String(e), 0, 0]))""")
        ok(got[1] > 50_000 and got[2] > 50_000, f"filmed as {got[0]}: {got[1]} bytes, {got[2]} with the words in it")


if __name__ == "__main__":
    evening()
    keep()
    print("\nwebkit:", "ALL PASS" if not fails else f"{len(fails)} FAILED: {fails}")
    sys.exit(1 if fails else 0)
