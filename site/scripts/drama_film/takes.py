"""戏精大赏's stage, filmed with its own sound: the big screen (16:9) or the host's phone (9:16; the host has the story's
first part, so it's their line, big, lit as they go), the page's clock, its animations and its audio held and moved on one
picture at a time (../tune_film/tape.py). The table is in the page itself (table.js), so no rooms server is asked and any
story can be put on.

    python3 scripts/drama_film/takes.py [tv|phone] [story ...]      # FPS=6 for a rough one; what is on is in STORIES
"""
import json, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "tune_film"))
os.environ.setdefault("OUT", os.path.normpath(os.path.join(HERE, "..", "..", "local-shots", "drama-film")))
import tape
from tape import FPS, OUT, RATE, STEP, TAPE, Take
from playwright.sync_api import sync_playwright

WHERE = next((a for a in sys.argv[1:] if a in ("tv", "phone")), "tv")
tape.W, tape.H, tape.S = (1280, 720, 1.5) if WHERE == "tv" else (414, 736, 1080 / 414)
PEOPLE = [{"id": f"p{i}", "name": n, "c": c, "h": None} for i, (n, c) in enumerate([("大伟", 1), ("小美", 2), ("阿强", 0), ("老王", 3), ("Mia", 5)])]
# a story: how many are on, how long its piece of the film is, and what happens when (seconds of film: "next" is the
# next line; "at": it starts on the line before that step's first one, and "next" brings the step)
STORIES = {
    "show-talent-mute": {"on": 2, "secs": 10.5, "next": []},
    "crime-mansion-wine": {"on": 3, "secs": 10.5, "next": []},
    "love-rainy-umbrella": {"on": 4, "secs": 10.5, "next": []},
    "palace-lantern-masked-dancer": {"on": 3, "secs": 10.5, "at": 2, "next": [0.6]},
    "palace-vault-echo": {"on": 4, "secs": 12, "at": 3, "next": [0.8]},
    "family-new-year-dumplings": {"on": 3, "secs": 13, "at": 2, "next": [0.8]},
}
# (no address and no code in a film for 小红书)
CSS = """
.tv-corner,.tv-gate{visibility:hidden!important}
"""


class Act(Take):
    """One story, from the curtain (or from the step before `at`) on."""
    def __init__(self, browser, story, before=12.0):
        # ("twist:the-story": another piece of the same one)
        self.story, self.do = story.split(":")[-1], STORIES[story]
        self.name, self.before, self.seconds, self.after = f"{WHERE}-{story.replace(':', '-')}", before, self.do["secs"], 0.0
        self.total = self.before + self.seconds + self.after
        tv = WHERE == "tv"
        c = self.c = browser.new_context(viewport={"width": tape.W, "height": tape.H}, device_scale_factor=tape.S, has_touch=not tv, is_mobile=not tv, locale="zh-CN", timezone_id="America/Vancouver", service_workers="block")
        c.route("**/api/ev", lambda r: r.abort())
        g = self.g = c.new_page()
        g.on("pageerror", lambda e: print("  page error", str(e)[:300]))
        g.clock.install(time=time.time())
        put = {"lazysusan.settings.v1": {"lang": "zh", "sound": True, "music": True, "customPenalty": "", "players": []}}
        g.add_init_script("".join(f"localStorage.setItem({json.dumps(k)}, {json.dumps(json.dumps(v, ensure_ascii=False))});" for k, v in put.items()) + "sessionStorage.setItem('lazysusan.entered','1');")
        if not tv:
            g.add_init_script(f"localStorage.setItem('lazysusan.pid', 'p0'); localStorage.setItem('lazysusan.name', {json.dumps(PEOPLE[0]['name'])});")
        g.add_init_script("(() => { let seed = 11; Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296); })();")
        g.add_init_script(TAPE % (RATE, self.total + 1.0))
        g.add_init_script(open(os.path.join(HERE, "table.js"), encoding="utf8").read())
        self.css, self.k = CSS, 0

    def go(self):
        g, do = self.g, self.do
        g.goto(tape.BASE + "/", wait_until="domcontentloaded")
        g.evaluate("async (people) => { await __table.ready; __table.sit(people); }", PEOPLE)
        # (the same page: the table lives in it)
        g.evaluate("(to) => { history.pushState({}, '', to); dispatchEvent(new PopStateEvent('popstate')); }", "/tv/QWEN" if WHERE == "tv" else "/t/QWEN")
        g.wait_for_timeout(1500)
        g.evaluate("document.fonts.ready.then(() => 1)")
        g.add_style_tag(content=self.css)
        g.clock.pause_at(g.evaluate("Date.now()") / 1000 + 0.6)
        g.evaluate(STEP)
        self.start()
        # the story is dealt, its sounds and pictures come (in this computer's own time), and up goes the curtain
        self.to(-self.before + 0.6)
        on = PEOPLE[1 : 1 + do["on"]] if WHERE == "tv" else PEOPLE[: do["on"]]
        # (a community's own story: its two letters, and their stories are in tonight)
        own = {"groups": [self.story[:2]]} if self.story[2] == "-" else {}
        print("  ", g.evaluate("([s, on, c]) => __table.play(s, on, c)", [self.story, [q["id"] for q in on], own]), flush=True)
        if WHERE == "phone":
            g.evaluate("() => { const s = __table.s; s.cast = ['p0', ...s.cast.filter((x) => x !== 'p0')]; s.roles = [...s.roles].sort((a, b) => a - b); }")
        self.to(-self.before + min(5, self.before))
        g.wait_for_timeout(5000)
        print("  ", g.evaluate("__table.action()"), flush=True)
        if do.get("at"):
            # on to the line before the twist
            self.to(-self.before + 6.5)
            for _ in range(do["at"] * do["on"] - 1):
                g.evaluate("__table.next()"); self.one(); self.one()
        for s in do["next"]:
            self.to(s); g.evaluate("__table.next()")
        self.close()

    def start(self):
        import subprocess
        self.cdp, self.done, self.first = self.c.new_cdp_session(self.g), 0, True
        self.ends = [(i + 1) / FPS for i in range(round(self.total * FPS))]
        self.ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", "-pix_fmt", "yuv420p", f"{OUT}/{self.name}.mkv"], stdin=subprocess.PIPE)


if __name__ == "__main__":
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        for story in [a for a in sys.argv[1:] if a in STORIES] or list(STORIES):
            t0 = time.time(); print(WHERE, story, flush=True)
            Act(b, story, before=9.5 if STORIES[story].get("at") else 5.0).go()
            print("  ", round(time.time() - t0), "s to make", flush=True)
        b.close()
