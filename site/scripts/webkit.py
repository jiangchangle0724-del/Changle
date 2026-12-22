"""
A page in WebKit, the engine of every iPhone's browsers, on Linux: what only Safari gets wrong (a light cut
off at a box's edge, a layer drawn a frame late, a 3D fold), without waiting for one of GitHub's Macs
(.github/workflows/ios-look.yml has the real thing: Apple's simulator, its safe areas, fonts and keyboard).
WebGL 2 works, drawn by the processor. There's no finger here: a mouse taps, so (hover: hover) is true.

  sudo apt-get install -y --no-install-recommends webkit2gtk-driver xvfb libgl1-mesa-dri libegl1

  python3 scripts/webkit.py http://127.0.0.1:5173/wish /tmp/wish.png [390x844] [zh|en] [seconds]

or, for more than a look:

  from webkit import Phone
  with Phone() as p:                                   # 390 x 844, two pixels to one
      p.go("http://127.0.0.1:5173/wish", lang="en")
      p.tap(".pick-start"); p.type("#wish-text", "Charades")
      for i, picture in enumerate(p.film(2)): picture.save(f"/tmp/{i}.png")

A script that opens changle.ca itself must not be counted as a visitor: AGENTS.md, "Checking the live site"
(a WebDriver browser says so itself: navigator.webdriver, which our own counter looks at).
"""
import base64
import glob
import io
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

from PIL import Image


class Phone:
    def __init__(self, width=390, height=844, dots=2, display=77, port=4455):
        browser = (sorted(glob.glob("/usr/lib/*/webkit2gtk-4.*/MiniBrowser")) or [""])[-1]
        assert browser, "sudo apt-get install -y --no-install-recommends webkit2gtk-driver xvfb libgl1-mesa-dri libegl1"
        # (one display and one port each: two of these at once need their own)
        env = {k: v for k, v in os.environ.items() if not k.lower().endswith("_proxy")}
        env |= {"DISPLAY": f":{display}", "GDK_BACKEND": "x11", "GDK_SCALE": str(dots), "LIBGL_ALWAYS_SOFTWARE": "1", "NO_AT_BRIDGE": "1", "WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS": "1"}
        quiet = {"stdout": subprocess.DEVNULL, "stderr": subprocess.DEVNULL}
        self.running = [subprocess.Popen(["Xvfb", f":{display}", "-screen", "0", f"{max(1024, width) * dots}x{max(1024, height) * dots}x24"], **quiet)]
        time.sleep(1)
        self.running.append(subprocess.Popen(["WebKitWebDriver", f"--port={port}"], env=env, **quiet))
        time.sleep(1)
        self.at = f"http://127.0.0.1:{port}/session"
        self.at += "/" + self.ask("POST", "", {"capabilities": {"alwaysMatch": {"webkitgtk:browserOptions": {"binary": browser, "args": ["--automation", "--full-screen"]}}}})["sessionId"]
        time.sleep(1)
        self.size(width, height)

    def ask(self, method, path, body=None):
        req = urllib.request.Request(self.at + path, method=method, data=None if body is None else json.dumps(body).encode(), headers={"Content-Type": "application/json"})
        try:
            with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=90) as r:
                return json.loads(r.read())["value"]
        except urllib.error.HTTPError as e:
            raise RuntimeError(json.loads(e.read())["value"]["message"]) from None

    def size(self, width, height):
        """The page this wide and high, whatever the window round it takes."""
        self.ask("POST", "/window/rect", {"width": width, "height": height})
        time.sleep(0.4)
        w, h = self.js("return [innerWidth, innerHeight]")
        self.ask("POST", "/window/rect", {"width": 2 * width - w, "height": 2 * height - h})
        time.sleep(0.4)

    def go(self, url, lang="zh", players=()):
        """Open a page of the site, in this language (the first time: its settings are kept from then on)."""
        self.ask("POST", "/url", {"url": url})
        kept = json.dumps({"lang": lang, "players": list(players), "sound": False, "music": False, "customPenalty": ""})
        if self.js("const had = localStorage.getItem('lazysusan.settings.v1') === arguments[0]; localStorage.setItem('lazysusan.settings.v1', arguments[0]); return !had", kept):
            self.ask("POST", "/url", {"url": url})

    def js(self, code, *args):
        """Run this in the page; `return` gives something back."""
        return self.ask("POST", "/execute/sync", {"script": code, "args": list(args)})

    def wait(self, selector, seconds=15):
        end = time.time() + seconds
        while not self.js("return !!document.querySelector(arguments[0])", selector):
            assert time.time() < end, f"not there: {selector}"
            time.sleep(0.1)

    def tap(self, selector):
        self.wait(selector)
        x, y = self.js("const r = document.querySelector(arguments[0]).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]", selector)
        press = [{"type": "pointerMove", "duration": 0, "x": int(x), "y": int(y)}, {"type": "pointerDown", "button": 0}, {"type": "pause", "duration": 60}, {"type": "pointerUp", "button": 0}]
        self.ask("POST", "/actions", {"actions": [{"type": "pointer", "id": "mouse", "parameters": {"pointerType": "mouse"}, "actions": press}]})

    def type(self, selector, words):
        self.wait(selector)
        self.js("const e = document.querySelector(arguments[0]); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set.call(e, arguments[1]); e.dispatchEvent(new Event('input', { bubbles: true }))", selector, words)

    def picture(self) -> Image.Image:
        return Image.open(io.BytesIO(base64.b64decode(self.ask("GET", "/screenshot")))).convert("RGB")

    def film(self, seconds):
        """As many pictures as it manages, about eight a second."""
        end = time.time() + seconds
        pictures = []
        while time.time() < end:
            pictures.append(self.picture())
        return pictures

    def close(self):
        try:
            self.ask("DELETE", "")
        except Exception as e:  # (it may be gone already)
            print("webkit:", e)
        for p in reversed(self.running):
            p.terminate()

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    url, out, *rest = sys.argv[1:]
    width, height = next((map(int, a.split("x")) for a in rest if "x" in a), (390, 844))
    with Phone(width, height) as phone:
        phone.go(url, lang="en" if "en" in rest else "zh")
        time.sleep(next((float(a) for a in rest if a.replace(".", "").isdigit()), 6))
        phone.picture().save(out)
        print(out, phone.js("return `${innerWidth} x ${innerHeight}, the page ${document.documentElement.scrollWidth} wide, ${navigator.userAgent}`"))
