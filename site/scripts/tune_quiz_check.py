"""
Name That Tune on the record player (the screens of 2026-12-22), played long with the sound on.

`solo`       one alone: the four titles from the start, a miss drops a price; real songs, then the music
             box, ROUNDS each, one phone's memory sampled after every song (390x844): the JS heap after a
             forced GC, DOM nodes, decoded previews and Web Audio nodes still alive, GSAP tweens, and the
             tab's process memory (also five times a second, for the peaks). The tab's memory must hold
             steady too, not just the JS heap: the old stage's lights once grew it by 150 MB a song, with
             the heap flat all along.
`people`     how many, and who: one tap for the count, the same dumplings all the way from the home page's
             list to the pads, and the site's own sheet for names and hats comes up where it can be touched.
`race`       one phone, everyone's buzzer: two hands at once, a wrong answer sits the song out, time runs
             out, a reload carries on, the record turned by hand; the phone on its side, the screen kept on,
             the last screen and another game from there.
`iphone`     what an iPhone feels: each tap that should tick flips its hidden switch, however long the finger rests;
             the pads when they're people to guess from (一人一首), and each phone's own at a table.
`reach`      every button of the shelf, of a song playing and of the four titles, pressed in fifteen places: does the
             finger come down on it, or on something nobody sees? Four sizes of phone, and a computer.
`online`     a table of three phones where everyone picks, songs then the music box, memory sampled.
`buzz`       the same table in a race: who's first, a miss is out and everyone else's buzzer stays live.
`stress`     a phone locks mid-song and wakes up, a player walks off and another sits down, answers and
             "next" get double taps.
`levels`     hard titles: no singer under any of the four, on one phone and at a table.
`snap`       one second: what each phone plays (from where, for how long) on one phone (tap for more) and
             at a table (every phone the same spot, the one the host's phone found), and a big screen.
`specials`   the singers' sheet, a game of one singer's titles, a table and the big screen.
`challenge`  a game sent on as a link and played on a friend's phone: the same songs and four titles;
             then the same from an online table.
`daily`      today's record: the same five songs for everyone, once a day.
`tongues`    a phone in English, alone and at a table with Chinese ones: whose songs it opens at, and whether
             its owner can read every title that comes up.
`own`        the host's own music: the table buzzes, the host judges.
`ours`       一人一首: on one phone, passed round, everyone sneaks a song in (by its first letters, or from
             Apple's search, answered here), then who knows it, then whose it was; a reload in the middle.
             And a table of three with a TV: no phone is told more than it should be.
`offline`    the connection dies mid-game and comes back; and a song that is on its way and never comes.

Apple's previews are AAC, which the open-source Chromium can't decode, so each one is fetched
and turned into MP3 on the fly (ffmpeg): the phone loads, decodes, analyses and plays it like a
real one. Today's charts are left out, so every song is in src/data/songs.ts and the script
knows the right title. Works against the dev server (a table's state is read from window.__room);
`solo`, `race`, `iphone` and `daily` work against a production build too (`vite preview`, or changle.ca).

  python3 scripts/tune_quiz_check.py [base_url] [solo|people|race|iphone|reach|online|buzz|stress|levels|snap|specials|challenge|daily|tongues|own|ours|offline ...]
  (both local servers running; needs ffmpeg and pip's playwright, psutil and requests; ROUNDS=8
  for a shorter run; SHOTS=dir for screenshots and the audio cache; HTTPS_PROXY is passed to the
  browser when set)
"""
import hashlib, json, os, random, re, subprocess, sys, threading, time, uuid

import psutil
import requests
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5183/").rstrip("/") + "/"
ONLY = [a for a in sys.argv[1:] if not a.startswith("http")] or ["solo", "race", "online"]
ROUNDS = int(os.environ.get("ROUNDS", "20"))
# ENGINE=webkit runs the phones in WebKit, the engine of every browser on an iPhone (Playwright's own
# build: `npx playwright install webkit` once). No JS heap figure and no forced collection there.
ENGINE = os.environ.get("ENGINE", "chromium")
OUT = os.environ.get("SHOTS", os.path.join(os.environ.get("TMPDIR", "/tmp"), "tune-quiz"))
CACHE = os.path.join(OUT, "audio")
os.makedirs(CACHE, exist_ok=True)
PRE = "https://audio-ssl.itunes.apple.com/itunes-assets/"
SUF = ".plus.aac.p.m4a"
MARK = "--tune-quiz-run=" + uuid.uuid4().hex[:10]
PLAYERS = [{"id": f"p{i}", "name": n} for i, n in enumerate(["Steve", "Mia", "Jay"])]
rng = random.Random(7)

fails: list[str] = []


def ok(cond, msg):
    print(("ok   " if cond else "FAIL ") + msg, flush=True)
    if not cond:
        fails.append(msg)


def until(fn, timeout=8000, step=100):
    end = time.time() + timeout / 1000
    while time.time() < end:
        try:
            v = fn()
            if v:
                return v
        except Exception:
            pass
        time.sleep(step / 1000)
    return None


# ------------------------------------------------------------------ the song list, and its audio

ROWS = []
for line in open(os.path.join(HERE, "..", "src", "data", "songs.ts"), encoding="utf-8"):
    line = line.strip()
    if line.startswith("[") and line.endswith("],"):
        ROWS.append(json.loads(line[:-1]))
BY_PATH = {(r[6][len(PRE):-len(SUF)] if r[6].startswith(PRE) else r[6]): r for r in ROWS}
TUNE_NOTES = re.findall(r'^\s*tune\("([^"]*)", "([^"]*)", \d+, "([^"]*)"', open(os.path.join(HERE, "..", "src", "data", "tunes.ts"), encoding="utf-8").read(), re.M)
requested: list[str] = []  # preview paths the phones asked for, in order


def path_of(url: str) -> str:
    return url[len(PRE):-len(SUF)] if url.startswith(PRE) and url.endswith(SUF) else url


def mp3_for(url: str) -> bytes | None:
    key = hashlib.sha1(url.encode()).hexdigest()[:16]
    out = os.path.join(CACHE, key + ".mp3")
    if not os.path.exists(out):
        src = os.path.join(CACHE, key + ".m4a")
        try:
            r = requests.get(url, timeout=30)
            if r.status_code != 200 or len(r.content) < 1000:
                return None
            open(src, "wb").write(r.content)
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-c:a", "libmp3lame", "-b:a", "96k", out], check=True, timeout=60)
        except Exception as e:  # noqa: BLE001
            print("  (audio)", url[-40:], e, flush=True)
            return None
    return open(out, "rb").read()


def serve_preview(route):
    url = route.request.url
    requested.append(path_of(url))
    body = mp3_for(url)
    if body is None:
        route.fulfill(status=404, body="", headers={"access-control-allow-origin": "*"})
        return
    route.fulfill(status=200, body=body, headers={"content-type": "audio/mpeg", "access-control-allow-origin": "*", "cache-control": "no-store"})


# ------------------------------------------------------------------ phones

COUNT_BUFFERS = """
(() => {
  const reg = new FinalizationRegistry(() => { window.__tq.alive--; });
  window.__tq = { alive: 0, decoded: 0, nodes: 0, made: 0 };
  const orig = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function (data, ok, bad) {
    const seen = (buf) => { window.__tq.alive++; window.__tq.decoded++; reg.register(buf, 0); if (ok) ok(buf); };
    return orig.call(this, data, seen, bad);
  };
  // is the screen asked to stay on? (a browser with no screen says no, so this one says yes)
  window.__tq.lit = 0;
  const give = async () => {
    window.__tq.lit++;
    const l = new EventTarget();
    l.release = async () => { if (!l.gone) { l.gone = true; window.__tq.lit--; l.dispatchEvent(new Event("release")); } };
    return l;
  };
  if (window.WakeLock) WakeLock.prototype.request = give;
  else Object.defineProperty(navigator, "wakeLock", { value: { request: give } });
  // Web Audio nodes still alive (made, not yet collected)
  const nodes = new FinalizationRegistry(() => { window.__tq.nodes--; });
  for (const m of ["createGain", "createBufferSource", "createOscillator", "createBiquadFilter", "createStereoPanner", "createDynamicsCompressor", "createConvolver", "createDelay", "createWaveShaper"]) {
    const make = BaseAudioContext.prototype[m];
    if (!make) continue;
    BaseAudioContext.prototype[m] = function (...args) {
      const n = make.apply(this, args);
      window.__tq.nodes++;
      window.__tq.made++;
      nodes.register(n, 0);
      return n;
    };
  }
})();
"""

SAMPLE = """async () => {
  const tick = () => new Promise((r) => setTimeout(r, 40));
  for (let i = 0; i < 3; i++) { if (window.gc) window.gc(); await tick(); }
  return {
    heap: performance.memory ? performance.memory.usedJSHeapSize : 0,
    nodes: document.getElementsByTagName('*').length,
    alive: window.__tq ? window.__tq.alive : -1,
    decoded: window.__tq ? window.__tq.decoded : -1,
    audioNodes: window.__tq ? window.__tq.nodes : -1,
    audioMade: window.__tq ? window.__tq.made : -1,
    tweens: window.gsap ? window.gsap.globalTimeline.getChildren(true, true, false).length : -1,
  };
}"""


def browser_of(p):
    if ENGINE == "webkit":
        proxy = os.environ.get("HTTPS_PROXY")
        return p.webkit.launch(proxy={"server": proxy, "bypass": "127.0.0.1,localhost"} if proxy else None)
    b = p.chromium.launch(args=[
        MARK,
        "--autoplay-policy=no-user-gesture-required",
        "--js-flags=--expose-gc",
        "--enable-precise-memory-info",
        *(["--proxy-server=" + os.environ["HTTPS_PROXY"], "--proxy-bypass-list=127.0.0.1;localhost"] if os.environ.get("HTTPS_PROXY") else []),
    ])
    return b


def renderers_mb():
    """Memory (USS) of this run's page processes, in MB."""
    total = 0
    if ENGINE == "webkit":
        # (WebKit takes no marker: every WebKit page process on this machine counts)
        for pr in psutil.process_iter(["cmdline"]):
            try:
                if any(a.endswith(("WPEWebProcess", "WebKitWebProcess")) for a in (pr.info["cmdline"] or [])[:1]):
                    total += pr.memory_full_info().uss
            except psutil.Error:
                pass
        return round(total / 2**20)
    for pr in psutil.process_iter(["cmdline"]):
        cmd = pr.info["cmdline"] or []
        if MARK not in cmd:
            continue
        for ch in pr.children(recursive=True):
            try:
                if any(a == "--type=renderer" for a in ch.cmdline()) and not any("extension" in a for a in ch.cmdline()):
                    total += ch.memory_full_info().uss
            except psutil.Error:
                pass
    return round(total / 2**20)


def phone(browser, name, players=None, lang="zh", **more):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True, is_mobile=True, locale="zh-CN" if lang == "zh" else "en-CA", **more)
    # (visitor numbers count people, not this: AGENTS.md)
    ctx.route(re.compile(r"/cdn-cgi/rum|beacon\.min\.js"), lambda r: r.abort())
    ctx.route(re.compile(r"/api/(ev|oops)$"), lambda r: r.fulfill(status=204, body="", headers={"access-control-allow-origin": "*"}))
    ctx.route("https://audio-ssl.itunes.apple.com/**", serve_preview)
    # no charts today: every song is in songs.ts
    ctx.route("https://itunes.apple.com/**", lambda r: r.fulfill(status=200, body='{"feed": {}}', headers={"content-type": "application/json", "access-control-allow-origin": "*"}))
    pg = ctx.new_page()
    settings = {"lang": lang, "sound": True, "music": False, "customPenalty": "", "players": players or []}
    pg.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s);" % json.dumps(json.dumps(settings)))
    pg.add_init_script(COUNT_BUFFERS)
    errs: list[str] = []
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
    pg.on("crash", lambda *_: errs.append("CRASH: the tab died"))
    pg._errs = errs
    pg._name = name
    return pg


def errors_of(pages):
    # (nor Chrome's notice about a phone asked to buzz before its first touch, nor, on changle.ca, Cloudflare's own bot
    # check, which the site's policy refuses)
    return [(g._name, e) for g in pages for e in g._errs if not any(x in e for x in ("favicon", "WebSocket", "navigator.vibrate", "Executing inline script violates"))]


def shot(pg, tag):
    try:
        pg.screenshot(path=os.path.join(OUT, f"{tag}-{pg._name}.png"))
    except Exception:
        pass


def clear_stamps(pages):
    for _ in range(12):
        busy = False
        for g in pages:
            if g.locator(".stamp-layer").count() == 0:
                continue
            busy = True
            btn = g.locator(".stamp-layer .stamp-done").first
            later = g.locator(".stamp-layer button", has_text=re.compile("等会|稍后|Later"))
            try:
                (btn if btn.count() else later.first).click(timeout=1200)
            except Exception:
                pass
        if not busy:
            return
        time.sleep(0.4)


class Memory:
    def __init__(self, label, tabs=1):
        self.label = label
        self.tabs = tabs
        self.rows = []
        # the tab's memory five times a second, for the peaks between songs (decoding, analysing)
        self.peak = 0
        self.samples = []
        self.running = True

        def watch():
            while self.running:
                mb = renderers_mb()
                self.samples.append(mb)
                self.peak = max(self.peak, mb)
                time.sleep(0.2)

        threading.Thread(target=watch, daemon=True).start()

    def take(self, pg, n):
        s = pg.evaluate(SAMPLE)
        s["rss"] = renderers_mb()
        s["n"] = n
        self.rows.append(s)
        print(f"  [{self.label}] song {n:2d}: heap {s['heap'] / 2**20:5.1f} MB, nodes {s['nodes']}, previews alive {s['alive']} of {s['decoded']}, audio nodes alive {s['audioNodes']} of {s['audioMade']}, tweens {s['tweens']}, tabs {s['rss']} MB", flush=True)

    def report(self):
        self.running = False
        if self.samples:
            avg = sum(self.samples) / len(self.samples)
            print(f"  [{self.label}] tabs' memory: peak {self.peak} MB, average {avg:.0f} MB; previews decoded {self.rows[-1]['decoded'] if self.rows else '?'} for {len(self.rows)} songs", flush=True)
        if len(self.rows) < 6:
            return
        first, last = self.rows[2], self.rows[-1]  # from song 3 on: everything is warm by then
        grow = (last["heap"] - first["heap"]) / 2**20
        ok(grow < 8, f"[{self.label}] the JS heap holds steady over {len(self.rows)} songs ({first['heap'] / 2**20:.1f} -> {last['heap'] / 2**20:.1f} MB)")
        # (WebKit can't be told to collect now, so buffers no longer used may still be counted there)
        if ENGINE != "webkit":
            ok(max(r["alive"] for r in self.rows[2:]) <= 3, f"[{self.label}] at most three decoded previews alive at once ({[r['alive'] for r in self.rows]})")
        if last["decoded"] > 0:
            # each song fetched and decoded once (the next one is loaded early; a dev server's
            # StrictMode starts the first song's loading twice)
            ok(last["decoded"] <= len(self.rows) + 4, f"[{self.label}] each song decoded once ({last['decoded']} decodes for {len(self.rows)} songs)")
        ok(last["nodes"] - first["nodes"] < 150, f"[{self.label}] the page doesn't pile up elements ({first['nodes']} -> {last['nodes']})")
        ok(last["tweens"] < 200, f"[{self.label}] tweens don't pile up ({first['tweens']} -> {last['tweens']})")
        # the page's own memory, outside the JS heap (styles, paint): from song 3 on it may wobble, not climb.
        # Judged a phone at a time: three phones on main (2026-11-20) climb 16 to 29 MB a song together,
        # most of it the covers; the leak #278 fixed was 150 MB a song on one phone.
        per = (last["rss"] - first["rss"]) / max(1, len(self.rows) - 3)
        ok(per / self.tabs < 20, f"[{self.label}] the tabs' memory holds steady from song 3 on ({first['rss']} -> {last['rss']} MB, {per:+.0f} MB a song over {self.tabs} tab{'s' if self.tabs > 1 else ''})")


# ------------------------------------------------------------------ one phone

CREW = [{"id": f"p{i}", "name": n} for i, n in enumerate(["Steve", "Mia", "Jay", "Lin"])]


def at_step(pg):
    return pg.locator(".tb").first.get_attribute("data-step") if pg.locator(".tb").count() else None


def step(pg, name, timeout=20000):
    return until(lambda: at_step(pg) == name, timeout)


def kept(pg):
    """The game as this phone keeps it: its songs, and which one is on."""
    k = json.loads(pg.evaluate("() => localStorage.getItem('changle.game.tune') || 'null'") or "null")
    return k["data"] if k else None


def right_at(pg):
    d = kept(pg)
    t = d["tracks"][d["table"]["round"]]
    return [c["id"] for c in t["four"]].index(t["id"])


def main_button(pg):
    return pg.locator(".tb-acts .btn-primary")


def open_shelf(browser, name, players=None, record=None, level="easy", total=5, lang="zh", script=None):
    pg = phone(browser, name, players=players, lang=lang)
    if script:
        pg.add_init_script(script)
    pg.add_init_script("localStorage.setItem('changle.tune.how', %s);" % json.dumps(json.dumps({"level": level, "total": total})))
    pg.goto(BASE + "g/name-that-tune/play", wait_until="networkidle")
    until(lambda: pg.locator(".shf").count() > 0, 10000)
    if record:
        pg.locator(".crate-all").click()
        until(lambda: pg.locator(".crate-grid button").count() > 5, 4000)
        pg.locator(".crate-grid button", has_text=record).first.click()
        pg.wait_for_timeout(1200)
    return pg


ALONE = [{"id": "me", "name": "Steve"}]


def solo(browser, box):
    tag = "solo box" if box else "solo"
    total = ROUNDS if ROUNDS in (5, 8, 12, 20) else 20
    pg = open_shelf(browser, "solo-box" if box else "solo", players=ALONE, record="八音盒" if box else "KTV", total=total)
    shot(pg, tag.replace(" ", "-") + "-shelf")
    main_button(pg).click()
    mem = Memory(tag)
    most = 0
    for n in range(1, total + 1):
        if not step(pg, "play", 25000):
            shot(pg, f"{tag}-stuck-{n}")
            ok(False, f"[{tag}] song {n} plays")
            break
        four = pg.locator(".fo-one:not([disabled])")
        ok(until(lambda: four.count() == 4, 4000) is not None, f"[{tag}] song {n}: four titles to pick")
        pg.wait_for_timeout(rng.choice([300, 900, 2200]))
        i = right_at(pg)
        misses = rng.choice([0, 0, 0, 1, 2, 3])
        for k in range(misses):
            pg.locator(".fo-one").nth((i + 1 + k) % 4).click()
            pg.wait_for_timeout(260)
        if misses < 3:
            pg.locator(".fo-one").nth(i).click()
        ok(step(pg, "reveal", 6000) is not None and until(lambda: pg.locator(".bl-title strong").inner_text().strip() != "", 3000) is not None, f"[{tag}] song {n}: the title is out")
        line = pg.locator(".tb-line").inner_text().replace("\n", " ")
        if misses >= 3:
            ok("没猜到" in line, f"[{tag}] song {n}: three misses and it's over ({line})")
        else:
            got = int(re.search(r"\+(\d)", line).group(1))
            ok(got <= 3 - misses, f"[{tag}] song {n}: {misses} missed first, {got} at most {3 - misses}")
            most += got
        if n == 3:
            shot(pg, f"{tag.replace(' ', '-')}-reveal")
        pg.wait_for_timeout(rng.choice([300, 1200]))
        mem.take(pg, n)
        if pg.locator("text=这里出了点问题").count():
            ok(False, f"[{tag}] the screen broke after song {n}")
            break
        pg.locator(".tb-next").click()
        pg.wait_for_timeout(250)
    ok(until(lambda: pg.locator(".fin-disc strong").count() > 0 and pg.locator(".fin-disc strong").inner_text() == str(most), 8000) is not None, f"[{tag}] the end: {most} of {total * 3}, pressed into a record")
    ok(pg.locator(".fin-songs li").count() == total, f"[{tag}] and every song that played, listed")
    shot(pg, tag.replace(" ", "-") + "-end")
    mem.report()
    errs = errors_of([pg])
    ok(not errs, f"[{tag}] no console or page errors {errs[:4]}")
    pg.context.close()


def dressed(pg, of):
    """Who stands there: each one's body and hat, by the pictures they're made of."""
    return pg.evaluate("""s => [...document.querySelectorAll(s + ' .guest')].map(g => [...g.querySelectorAll('img')].map(i => i.src.split('/').pop().replace(/\\.\\w+$/, '')).filter(x => /^(body|hat)/.test(x)).join('+'))""", of)


def people(browser):
    """From the count to the names to the pads: the same people."""
    pg = open_shelf(browser, "people", players=CREW, total=5)
    crowd = dressed(pg, ".shf-crowd")
    ok(len(crowd) == 4 and len(set(crowd)) == 4 and all("hat" in c for c in crowd), f"[people] the four on this phone's list, each their own ({crowd})")
    pg.locator(".shf-crowd").click()
    pg.wait_for_timeout(600)
    grid = dressed(pg, ".wh-grid")
    ok(len(grid) == 15 and grid[:4] == crowd, "[people] the same four in front, eleven more behind them")
    for n in (9, 2, 5):
        pg.locator(".wh-one").nth(n - 1).click()
        pg.wait_for_timeout(250)
        there = pg.evaluate("JSON.parse(localStorage.getItem('lazysusan.settings.v1')).players.map((p) => p.name)")
        ok(len(there) == n and pg.locator(".wh-one.is-in").count() == n and dressed(pg, ".wh-grid") == grid, f"[people] {n}: one tap, and nobody turns into someone else ({there})")
    pg.get_by_role("button", name="写上名字").click()
    seats = pg.locator(".wr-seat:not(.is-gone)")
    ok(until(lambda: pg.locator("dialog[open]").count() == 0 and seats.count() == 5, 4000) is not None, "[people] names: 谁来了 comes up once this sheet has gone")
    pg.wait_for_timeout(700)
    pg.locator(".who-field input").fill("小雨")
    pg.locator(".who-field button[type=submit]").click(timeout=3000)
    pg.locator(".who-done").click(timeout=3000)
    pg.wait_for_timeout(700)
    ok("小雨" in pg.locator(".shf-crowd").inner_text(), "[people] and it can be written on and closed")
    now = dressed(pg, ".shf-crowd")
    main_button(pg).click()
    ok(step(pg, "play", 25000) is not None and dressed(pg, ".bz") == now, "[people] on the pads as they were on the shelf")
    shot(pg, "people-pads")
    errs = errors_of([pg])
    ok(not errs, f"[people] no console or page errors {errs[:4]}")
    pg.context.close()


def table_on_its_side(pages, tag):
    """Online, a phone on its side with Safari's bar out: every title inside its pad, everyone's points on the screen, and no button over the line."""
    was = [g.viewport_size for g in pages]
    for w, h in ((844, 340), (667, 331)):
        for g in pages:
            g.set_viewport_size({"width": w, "height": h})
        pages[0].wait_for_timeout(450)
        for g in pages:
            bad = g.evaluate("""() => { const box = (e) => e.getBoundingClientRect(), out = [];
              for (const p of document.querySelectorAll('.fo-one')) { const t = p.querySelector('.fo-words'); if (t && (box(t).top < box(p).top || box(t).bottom > box(p).bottom)) out.push('title out of its pad: ' + t.innerText.replace(/\\n/g, ' ')) }
              const low = Math.max(...[...document.querySelectorAll('.nt-one b')].map((e) => box(e).bottom)); if (low > innerHeight) out.push(`points at ${Math.round(low)} of ${innerHeight}`);
              const says = document.createRange(); says.selectNodeContents(document.querySelector('.tb-line')); const s = box(says), b = document.querySelector('.nt-next, .nt-skip');
              if (b) { const x = box(b); if (s.right > x.left && s.left < x.right && s.bottom > x.top && s.top < x.bottom) out.push('a button over the line'); if (x.bottom > innerHeight) out.push('the button is off the screen') }
              return out }""")
            ok(not bad, f"[{tag}] {w}×{h} on its side, {g._name}: everything in its place {bad[:4]}")
    for g, size in zip(pages, was):
        g.set_viewport_size(size)
    pages[0].wait_for_timeout(300)


def record_whole(pg, tag):
    """On its side, and on a computer: nothing of the screen lies over the record player (its lower third was under the buttons' ground until 2026-12-22)."""
    was = pg.viewport_size
    for w, h in ((844, 390), (667, 331), (1280, 800)):
        pg.set_viewport_size({"width": w, "height": h})
        pg.wait_for_timeout(500)
        over = pg.evaluate("""() => { const d = document.querySelector('.tb-deck'), b = d.getBoundingClientRect(), out = [];
          for (const y of [0.3, 0.6, 0.8, 0.95]) for (const x of [0.35, 0.5, 0.65]) { const p = [b.left + b.width * x, Math.min(innerHeight - 3, b.top + b.height * y)]; const el = document.elementsFromPoint(...p).find((e) => e.closest('.game-foot, .game-body > .tb')); if (el && !d.contains(el)) out.push(el.className); } return out }""")
        ok(not over, f"[{tag}] {w}×{h}: the whole record is in sight {over[:3]}")
    pg.set_viewport_size(was)
    pg.wait_for_timeout(400)


def on_its_side(pg, tag):
    """The end on a phone lying on its side: who won, whole, between the bar and the buttons, and it stays while the songs go by."""
    was = pg.viewport_size
    for w, h in ((844, 390), (667, 331)):
        pg.set_viewport_size({"width": w, "height": h})
        pg.wait_for_timeout(500)
        look = """() => { const r = (s) => { const b = [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()); return [Math.min(...b.map((x) => x.top)), Math.max(...b.map((x) => x.bottom))].map(Math.round) };
          const act = r('.tb-acts .btn, .nt-acts .btn'), names = r('.fin-step > span'), line = r('.fin-line'), step = r('.fin-step');
          const under = document.elementFromPoint(innerWidth * 0.75, innerHeight - 2); return { act, names, line, step, songs: r('.fin-songs')[0], under: !!under?.closest('.fin') } }"""
        pg.evaluate("document.querySelectorAll('.game-body, .net-body').forEach((e) => (e.scrollTop = 0))")
        pg.wait_for_timeout(200)
        first = pg.evaluate(look)
        pg.evaluate("document.querySelectorAll('.game-body, .net-body').forEach((e) => (e.scrollTop = e.scrollHeight))")
        pg.wait_for_timeout(500)
        last = pg.evaluate(look)
        shot(pg, f"{tag}-end-side-{w}")
        ok(all(x["line"][0] >= 40 and x["names"][1] <= x["step"][1] and x["step"][1] <= x["act"][0] and x["act"][1] <= h and not x["under"] for x in (first, last)), f"[{tag}] {w}×{h} on its side: who won is whole above the buttons, before and after the songs go by ({first}, {last})")
        ok(last["songs"] < first["songs"], f"[{tag}] {w}×{h}: and the songs do go by")
    pg.set_viewport_size(was)
    pg.wait_for_timeout(500)


def race(browser):
    """One phone in the middle of the table, everyone's own 团子 their buzzer."""
    pg = open_shelf(browser, "race", players=CREW, total=5)
    lit = lambda: pg.evaluate("window.__tq.lit")
    dark = lit()
    main_button(pg).click()
    step(pg, "play")
    pg.wait_for_timeout(600)
    ok(dark == 0 and lit() == 1, f"[race] nobody may touch the phone for a whole song: the screen stays on ({dark}, then {lit()})")
    line = lambda: pg.locator(".tb-line").inner_text().replace("\n", " ")
    pg.evaluate("""() => { const [a, b] = document.querySelectorAll('.bz-pad'); const ev = () => new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' }); a.dispatchEvent(ev()); b.dispatchEvent(ev()); }""")
    pg.wait_for_timeout(150)
    ok(at_step(pg) == "answer" and line().startswith("Steve"), f"[race] two hands at once: the first one has it ({line()})")
    pg.locator(".fo-one").nth(0).dispatch_event("click")
    ok(at_step(pg) == "answer", "[race] a hand still on its way down picks nothing")
    # turned while the arm stands still: what the song is worth stays on the needle
    was = pg.viewport_size
    pg.set_viewport_size({"width": 844, "height": 390})
    pg.wait_for_timeout(350)
    off = pg.evaluate("() => { const a = document.querySelector('.tt-tag b').getBoundingClientRect(), d = document.querySelector('.tb-deck').getBoundingClientRect(); return [(a.left + a.width / 2 - d.left) / d.width, (a.top - d.top) / d.height].map((x) => Math.round(x * 100)) }")
    ok(60 < off[0] < 100 and 40 < off[1] < 100, f"[race] the phone turned mid-question: the price is still on the needle ({off}% of the player)")
    pg.set_viewport_size(was)
    pg.wait_for_timeout(700)
    pg.locator(".fo-one").nth((right_at(pg) + 1) % 4).click()
    ok(until(lambda: pg.locator(".stamp-foot button").count() > 0, 5000) is not None, "[race] wrong: a sip")
    pg.locator(".stamp-foot button").first.click()
    ok(step(pg, "play", 5000) is not None and pg.locator(".bz-pad").nth(0).is_disabled(), "[race] the song picks up where it stopped, and they sit it out")
    pg.locator(".bz-pad").nth(1).dispatch_event("pointerdown")
    ok(step(pg, "answer", 2000) is not None, "[race] the next hand")
    pg.wait_for_timeout(10400)
    ok(until(lambda: pg.locator(".stamp-foot button").count() > 0, 4000) is not None, "[race] ten seconds with no answer is wrong too")
    pg.locator(".stamp-foot button").first.click()
    step(pg, "play", 5000)
    was = kept(pg)
    pg.reload(wait_until="networkidle")
    pg.wait_for_timeout(500)
    ok(pg.locator(".game-resume").count() == 1, "[race] reloaded: the game is still there")
    pg.get_by_role("button", name="继续这局").click()
    pg.wait_for_timeout(1200)
    now = kept(pg)
    ok(was["tracks"][was["table"]["round"]]["id"] == now["tracks"][now["table"]["round"]]["id"] and now["table"]["out"] == was["table"]["out"], "[race] the same song, the same two sitting it out")
    pg.get_by_role("button", name="继续放").click()
    ok(step(pg, "play", 8000) is not None, "[race] and it plays on")
    pg.wait_for_timeout(500)
    pg.locator(".bz-pad").nth(2).dispatch_event("pointerdown")
    pg.wait_for_timeout(700)
    pg.locator(".fo-one").nth(right_at(pg)).click()
    ok(step(pg, "reveal", 5000) is not None and "Jay" in line() and "+" in line(), f"[race] right: the points are theirs ({line()})")
    shot(pg, "race-reveal")
    record_whole(pg, "race")
    ok(step(pg, "play", 14000) is not None and kept(pg)["table"]["round"] == was["table"]["round"] + 1, "[race] the next song comes by itself")
    h = pg.locator(".tb-hold")
    h.dispatch_event("pointerdown")
    pg.wait_for_timeout(200)
    h.dispatch_event("pointerup")
    pg.wait_for_timeout(600)
    ok(at_step(pg) == "play", "[race] a stray tap on 按住看答案 does nothing")
    h.dispatch_event("pointerdown")
    pg.wait_for_timeout(900)
    ok(at_step(pg) == "reveal" and "没人" in line(), f"[race] held down, it shows the answer ({line()})")
    for who in (0, 1, 1):
        pg.locator(".tb-next").click()
        step(pg, "play")
        pg.wait_for_timeout(400)
        pg.locator(".bz-pad").nth(who).dispatch_event("pointerdown")
        pg.wait_for_timeout(700)
        pg.locator(".fo-one").nth(right_at(pg)).click()
        step(pg, "reveal", 5000)
    pg.wait_for_timeout(500)
    pg.locator(".tb-next").click()
    ok(until(lambda: pg.locator(".fin-podium li").count() == 4, 8000) is not None and "Mia" in pg.locator(".fin-line").inner_text(), f"[race] the end: {pg.locator('.fin-line').inner_text()}")
    shot(pg, "race-end")
    ok(until(lambda: pg.locator(".stamp-layer").count() > 0, 8000) is not None, "[race] then last place's two sips")
    clear_stamps([pg])
    on_its_side(pg, "race")
    names = lambda: [x["name"] for x in json.loads(pg.evaluate("localStorage.getItem('lazysusan.settings.v1')"))["players"]]
    ok(lit() == 1, f"[race] and while everyone looks at who won ({lit()})")
    crew, dishes = names(), pg.locator(".fin-foot .next-up-dish")
    ok(dishes.count() == 4, f"[race] under it: three more games and all of them ({dishes.all_inner_texts()})")
    dishes.first.click()
    ok(until(lambda: "/g/name-that-tune" not in pg.url and pg.url.endswith("/play"), 8000) is not None and names() == crew, f"[race] a tap goes straight on to it, with the same people ({path_of(pg.url)})")
    errs = errors_of([pg])
    ok(not errs, f"[race] no console or page errors {errs[:4]}")
    pg.context.close()


IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1"


FEEL = """Object.defineProperty(navigator, 'userAgent', { get: () => '%s' });
  if (!('switch' in HTMLInputElement.prototype)) Object.defineProperty(HTMLInputElement.prototype, 'switch', { value: false, configurable: true });
  window.__ticks = []; document.addEventListener('click', (e) => { if (e.target.matches?.('input[switch]')) __ticks.push(e.target.closest('button')?.classList[0] || '?') }, true);
  // (Safari's own rule, which nothing but an iPhone has: whatever can be pressed and wasn't to be seen when the finger
  // came down makes it a look around, and no click comes. WebKit's ContentChangeObserver.cpp)
  window.__new = [];
  { const seen = () => [...document.querySelectorAll('button, a[href], label')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
    const press = (e) => (e.tagName === 'LABEL' ? e.control && !e.control.disabled : !e.disabled);
    let was = new Set();
    addEventListener('pointerdown', () => (was = new Set(seen())), true);
    addEventListener('pointerup', () => __new.push(...seen().filter((e) => press(e) && !was.has(e)).map((e) => e.className || e.parentElement?.className || e.tagName))); }""" % IPHONE


FOREIGN = re.compile(r"[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]")


def in_front(pg):
    return pg.locator(".crate-pick[aria-checked=true]").first.get_attribute("aria-label")


def four_on(pg):
    return pg.locator("button.fo-one strong").all_inner_texts()


def tongues(browser):
    """Whose songs they are (Dec 30): a phone in English opens at songs its owner knows, and can read any title that comes up."""
    pg = open_shelf(browser, "Sam", players=ALONE, lang="en")
    ok(in_front(pg) == "Everybody Knows", f"[tongues] a phone in English opens at {in_front(pg)}")
    shot(pg, "tongues-1-shelf")
    pg.locator(".crate-all").click()
    until(lambda: pg.locator(".crate-grid button").count() > 5, 4000)
    names = [n.strip().split("\n")[0] for n in pg.locator(".crate-grid button").all_inner_texts()]
    ours = [i for i, n in enumerate(names) if re.search("C-Pop|Mandopop|Cantopop|Chin", n)]
    ok(len(set(names)) == len(names) and ours and min(ours) > 14, f"[tongues] {len(names)} records, the Chinese ones at the back: {', '.join(names)}")
    pg.wait_for_timeout(500)
    shot(pg, "tongues-2-all")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(600)
    other = pg.locator("button:visible", has_text=re.compile("^\\s*中\\s*EN\\s*$")).first
    other.click()
    ok(until(lambda: in_front(pg) == "人人会唱", 4000) is not None, f"[tongues] the page turned to Chinese has {in_front(pg)} in front")
    other.click()
    ok(until(lambda: in_front(pg) == "Everybody Knows", 4000) is not None, "[tongues] and turned back, its English one")
    pg.context.close()
    for rec, song in (("Everybody Knows", False), ("Common Ground", False), ("New Year", False), ("J-Pop", True), ("C-Pop Hits", True), ("Cantopop", True)):
        pg = open_shelf(browser, "Sam", players=ALONE, record=rec, lang="en")
        main_button(pg).click() if main_button(pg).count() else pg.locator(".nt-acts .btn-primary").click()
        ok(step(pg, "play", 25000) is not None, f"[tongues] {rec} plays")
        titles = [t for tr in kept(pg)["tracks"] for t in [c["t"] for c in tr["four"]]]
        written = sum(bool(FOREIGN.search(t.split(" · ")[-1])) for t in titles)
        until(lambda: len(four_on(pg)) == 4, 5000)
        pg.wait_for_timeout(700)
        seen = four_on(pg)
        ok(len(seen) == 4 and not any(FOREIGN.search(t) for t in seen), f"[tongues] {rec}: four titles anyone can read: {' | '.join(seen)}")
        ok((written > 0) == song, f"[tongues] {rec}: {written} of {len(titles)} titles in its game are written in Chinese or Japanese")
        shot(pg, f"tongues-3-{rec.split()[0].lower()}")
        pg.context.close()

    # at a table: what it opens at goes by who's there
    for langs, want in ((["en", "en"], ["Everybody Knows"] * 2), (["zh", "zh"], ["人人会唱"] * 2), (["zh", "en"], ["中外都会", "Common Ground"]), (["en", "zh"], ["Common Ground", "中外都会"])):
        host, guests = seat_table(browser, ["Hao", "Sam"], langs=langs)
        pages = [host, *guests]
        start_tune(host, pages)
        ok(until(lambda: [in_front(g) for g in pages] == want, 6000) is not None, f"[tongues] {' and '.join(langs)}: the table opens at {[in_front(g) for g in pages]}")
        shot(host, f"tongues-4-{'-'.join(langs)}")
        if langs == ["zh", "en"]:
            pick_record(host, "人人会唱")
            ok(until(lambda: in_front(guests[0]) == "C-Pop Hits", 5000) is not None, f"[tongues] the host turns to 人人会唱: the other phone calls it {in_front(guests[0])}")
            pill = host.locator(".shf-sub button", has_text="中外都会")
            ok(until(lambda: pill.count() == 1, 4000) is not None, "[tongues] and the host is told somebody here won't follow")
            shot(host, "tongues-5-told")
            shot(guests[0], "tongues-5-guest")
            pill.click()
            ok(until(lambda: in_front(guests[0]) == "Common Ground" and in_front(host) == "中外都会", 5000) is not None, "[tongues] one tap, and it's the one both know")
            pick_record(host, "KTV")
            host.wait_for_timeout(600)
            put_on(host)
            ok(titles_up(pages) is not None, "[tongues] a Chinese record all the same")
            until(lambda: not any(FOREIGN.search(t) for t in four_on(guests[0])), 5000)
            ok(not any(FOREIGN.search(t) for t in four_on(guests[0])), f"[tongues] the phone in English can say its titles: {' | '.join(four_on(guests[0]))}  ({' | '.join(four_on(host))})")
            shot(guests[0], "tongues-6-ktv")
        if langs == ["en", "zh"]:
            pick_record(host, "Pop Hits")
            pill = host.locator(".shf-sub button", has_text="Common Ground")
            ok(until(lambda: pill.count() == 1, 4000) is not None and in_front(guests[0]) == "欧美大热", "[tongues] a host in English is told too")
            shot(host, "tongues-7-told")
            pill.click()
            ok(until(lambda: in_front(host) == "Common Ground", 4000) is not None, "[tongues] and it's one tap away")
        ok(not errors_of(pages), f"[tongues] no errors {errors_of(pages)[:3]}")
        for g in pages:
            g.context.close()


def rest(pg, el, ms):
    """A finger that comes down and doesn't lift at once."""
    box = el.bounding_box()
    pg.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    pg.mouse.down()
    pg.wait_for_timeout(ms)
    pg.mouse.up()


def iphone(browser):
    """What an iPhone feels, as far as it shows without one: every tap that should tick flips a hidden switch
    (lib/tick.tsx), once the finger is up, and the game goes on just as it does elsewhere."""
    pg = phone(browser, "iphone", players=CREW, user_agent=IPHONE)
    pg.add_init_script("localStorage.setItem('changle.tune.how', JSON.stringify({ level: 'easy', total: 5 }));")
    pg.add_init_script(FEEL)
    pg.goto(BASE + "g/name-that-tune/play", wait_until="networkidle")
    until(lambda: pg.locator(".shf").count() > 0, 10000)
    pg.wait_for_timeout(700)
    ticks = lambda: pg.evaluate("__ticks.splice(0)")
    pg.locator(".shf-crowd").tap()
    pg.wait_for_timeout(700)
    ticks()
    pg.locator(".wh-one").nth(3).tap()
    pg.wait_for_timeout(200)
    ok(ticks() == ["wh-one"], "[iphone] a seat ticks")
    pg.locator(".wh-foot button").last.tap()
    pg.wait_for_timeout(700)
    main_button(pg).tap()
    step(pg, "play")
    pg.wait_for_timeout(600)
    for n in range(2):
        ticks()
        pg.locator(".bz-pad").nth(n).tap()
        ok(at_step(pg) == "answer" and pg.locator(".fo-one").count() == 4, "[iphone] slapped: the song stops, the four titles are there")
        ok(pg.evaluate("__new.splice(0)") == [], "[iphone] nothing new to press under the finger: Safari sends the click, and the pad ticks")
        pg.wait_for_timeout(700)
        ok(ticks() == ["bz-pad"] and pg.locator(".bz-pad").count() == 0, "[iphone] the pad ticked as the finger lifted, then made room for the titles")
        pg.locator(".fo-one").nth(right_at(pg)).tap()
        ok(until(lambda: at_step(pg) in ("right", "reveal"), 2000) is not None and ticks() == ["fo-one"], "[iphone] a title ticks, and is the answer")
        step(pg, "reveal", 5000)
        pg.wait_for_timeout(700)
        pg.locator(".tb-next").tap()
        ok(step(pg, "play", 8000) is not None and ticks()[:1] == ["btn"], "[iphone] 下一首 ticks, and the next song is on")
        pg.wait_for_timeout(500)
    pg.evaluate("__new.splice(0)")
    rest(pg, pg.locator(".bz-pad").nth(2), 800)
    ok(pg.evaluate("__new.splice(0)") == [], "[iphone] a finger that rests on the pad: nothing new to press till it lifts")
    pg.wait_for_timeout(120)
    ok(ticks() == ["bz-pad"] and pg.locator("button.fo-one:not([disabled])").count() == 4 and pg.locator(".bz-pad").count() == 0, "[iphone] then a tick, and the titles")
    errs = errors_of([pg])
    ok(not errs, f"[iphone] no console or page errors {errs[:4]}")
    pg.context.close()


# ------------------------------------------------------------------ online

# Fifteen places on every button, six times over (a record turns): how much of it something else takes, and what. The
# corners of a picture count, though nobody sees them: turning, they swept over the sleeve beside the record, and three
# taps in four meant for that one started the one in the middle (2026-12-25).
REACH = """async () => {
  const name = (x) => (x ? x.tagName.toLowerCase() + '.' + (x.getAttribute('class') ?? '').trim().split(/\\s+/).slice(0, 2).join('.') : 'nothing');
  const all = new Map();
  for (let n = 0; n < 6; n++) {
    for (const e of document.querySelectorAll('button:not(:disabled), a[href], input, .bz-pad')) {
      const r = e.getBoundingClientRect(), of = getComputedStyle(e), row = e.closest('.crate-row')?.getBoundingClientRect();
      if (of.visibility === 'hidden' || of.opacity === '0') continue;
      // (what is to be seen of it)
      const [l, t, w, h] = [Math.max(0, r.left, row?.left ?? 0), Math.max(0, r.top), Math.min(innerWidth, r.right, row?.right ?? 1e9), Math.min(innerHeight, r.bottom)];
      if (w - l < 8 || h - t < 8) continue;
      const mine = all.get(e) ?? { what: name(e) + ' ' + (e.getAttribute('aria-label') || e.innerText || '').trim().replace(/\\s+/g, ' ').slice(0, 14), of: 0, lost: 0, to: {} };
      all.set(e, mine);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
        const at = document.elementFromPoint(l + (w - l) * (0.1 + 0.2 * i), t + (h - t) * (0.15 + 0.35 * j));
        mine.of++;
        if (at && (e.contains(at) || at.contains(e))) continue;
        mine.lost++;
        mine.to[name(at)] = (mine.to[name(at)] ?? 0) + 1;
      }
    }
    await new Promise((go) => setTimeout(go, 430));
  }
  return [...all.values()].filter((x) => x.lost / x.of > 0.3).map((x) => `${x.what}: ${x.lost} of ${x.of} to ${Object.keys(x.to).join(', ')}`);
}"""


def reach(browser):
    for w, h in ((402, 702), (375, 553), (320, 568), (844, 390), (1280, 720)):
        pg = phone(browser, "reach", players=CREW)
        pg.set_viewport_size({"width": w, "height": h})
        pg.goto(BASE + "g/name-that-tune/play", wait_until="networkidle")
        until(lambda: pg.locator(".crate-pick").count() > 0, 15000)
        pg.wait_for_timeout(1200)
        lost = pg.evaluate(REACH)
        ok(not lost, f"[reach] {w}x{h}, the shelf: a finger comes down on what it aims at {lost}")
        main_button(pg).click()
        step(pg, "play", 25000)
        pg.wait_for_timeout(900)
        lost = pg.evaluate(REACH)
        ok(not lost, f"[reach] {w}x{h}, a song playing {lost}")
        pg.locator(".bz-pad").first.tap()
        pg.wait_for_timeout(900)
        lost = pg.evaluate(REACH)
        ok(not lost, f"[reach] {w}x{h}, the four titles {lost}")
        pg.context.close()


def view(pg):
    return pg.evaluate("() => window.__room && window.__room.game")


def room(pg):
    return pg.evaluate("() => window.__room")


def me(pg):
    return pg.evaluate("() => window.__room && window.__room.you")


def seat_table(browser, names, script=None, langs=()):
    """`langs`: the language of each phone (all Chinese, unless it says)."""
    host = phone(browser, names[0], lang=langs[0] if langs else "zh")
    if script:
        host.add_init_script(script)
    host.goto(BASE + "g/name-that-tune", wait_until="networkidle")
    host.wait_for_timeout(400)
    host.locator(".way.is-own").first.click()
    host.wait_for_timeout(400)
    host.evaluate("n => localStorage.setItem('lazysusan.name', n)", names[0])
    host.locator(".join-open").click()
    host.wait_for_url(re.compile(r"/t/[A-Z0-9]{4}"), timeout=8000)
    code = re.search(r"/t/([A-Z0-9]{4})", host.url).group(1)
    until(lambda: room(host))
    guests = []
    for i, n in enumerate(names[1:], 1):
        g = phone(browser, n, lang=langs[i] if langs else "zh")
        if script:
            g.add_init_script(script)
        g.goto(BASE + f"t/{code}", wait_until="networkidle")
        g.wait_for_timeout(300)
        g.locator(".join-card input:not([switch])").fill(n)
        g.locator(".join-card button[type=submit]").click()
        guests.append(g)
    ok(until(lambda: len(room(host)["seats"]) == len(names)) is not None, f"[online] {len(names)} seated at {code}")
    return host, guests


def start_tune(host, everyone):
    if (view(host) or {}).get("id") != "tune":
        host.locator(".lobby .ui-tile", has_text=re.compile("猜歌名|Name That Tune")).first.click()
        host.locator(".dish-do .btn-primary").click()
        # (up already, the button on its card starts it; if not, that button turns the table to it first)
        if not until(lambda: host.locator(".shf").count(), 3000):
            until(lambda: host.locator(".lobby-pick:not(.is-turning) .pick-name", has_text=re.compile("猜歌名|Name That Tune")).count(), 8000)
            host.locator(".lobby-actions .btn-primary:not([disabled])").click()
    ok(all(until(lambda g=g: (view(g) or {}).get("id") == "tune") for g in everyone), "[table] every phone is in Name That Tune")
    ok(until(lambda: all(g.locator(".shf").count() for g in everyone), 8000) is not None, "[table] and sees the host's crate")
    host.wait_for_timeout(500)


def right_choice(v):
    if v["mode"] == "songs":
        r = BY_PATH.get(path_of(v["audio"] or ""))
        return r[0] if r else None
    notes = [x[2] for x in TUNE_NOTES]
    return notes.index(v["clip"]["notes"]) if v.get("clip") and v["clip"]["notes"] in notes else None


def ids_of(v):
    return [c["id"] for c in v["choices"]] if v["mode"] == "songs" else v["options"]


def set_how(host, *words):
    """The line above the button: how it's played, how many."""
    host.locator(".game-setup").first.click()
    until(lambda: host.locator(".game-setup-body").count() > 0, 3000)
    for w in words:
        host.locator(".game-setup-body").get_by_role("button", name=re.compile(w)).first.click()
        host.wait_for_timeout(120)
    host.get_by_role("button", name=re.compile("^(好了|Done)$")).click()
    host.wait_for_timeout(450)


def pick_record(host, words):
    host.locator(".crate-all").click()
    until(lambda: host.locator(".crate-grid button").count() > 5, 4000)
    host.locator(".crate-grid button", has_text=words).first.click()
    host.wait_for_timeout(1300)


def put_on(host):
    host.locator(".nt-acts .btn-primary").click()


def titles_up(pages, timeout=15000):
    return until(lambda: all(g.locator("button.fo-one:not([disabled])").count() == 4 for g in pages), timeout)


def go_on(host):
    try:
        host.locator(".nt-next").click(timeout=5000)
    except Exception:  # (it may have gone on by itself)
        pass


def pick_title(g, right_share=0.7):
    v = view(g)
    if v["phase"] != "listen" or v["mine"] is not None:
        return
    right, ids = right_choice(v), ids_of(v)
    want = right if right is not None and rng.random() < right_share else rng.choice(ids)
    try:
        g.locator(".fo-one").nth(ids.index(want)).click(timeout=3000)
    except Exception as e:  # noqa: BLE001
        print("  (pick)", g._name, str(e)[:120], flush=True)


def broken(pages, tag):
    if any(g.locator("text=这里出了点问题").count() for g in pages):
        ok(False, f"{tag} a screen broke")
        for g in pages:
            shot(g, "broken")
        return True
    return False


def online(browser):
    host, guests = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_tune(host, everyone)
    ok(view(guests[0])["quiz"] and view(guests[0])["pool"] == "#hits", "[online] a new table: 人人会唱, and everyone picks")
    total = ROUNDS if ROUNDS in (5, 8, 12, 20) else 20
    for mode in ("songs", "melody"):
        if mode == "melody":
            pick_record(host, "八音盒")
            ok(until(lambda: view(guests[0])["mode"] == "melody" and "八音盒" in guests[0].locator(".sl.is-now").inner_text(), 5000) is not None, "[online] the host turns to the music box: a guest's crate turns to it too")
        set_how(host, f"^{total}$")
        ok(until(lambda: view(guests[0])["total"] == total), f"[online {mode}] {total} songs, on every phone")
        put_on(host)
        mem = Memory(f"online {mode}", tabs=len(everyone))
        n = 0
        while True:
            ok(until(lambda: view(host)["phase"] in ("listen", "end") and view(host)["round"] > n, 15000) is not None, f"[online {mode}] song {n + 1} starts")
            v = view(host)
            if v["phase"] == "end":
                break
            n = v["round"]
            titles_up(everyone)
            if n == 2:
                table_on_its_side([host, guests[0]], f"online {mode}, the song")
            host.wait_for_timeout(rng.choice([200, 800, 2500, 5000]))
            for g in everyone:
                pick_title(g)
                g.wait_for_timeout(rng.choice([50, 400, 1200]))
            ok(until(lambda: view(host)["phase"] == "reveal", 25000) is not None, f"[online {mode}] song {n}: the reveal")
            ok(all(g.locator(".stamp-layer").count() == 0 for g in everyone), f"[online {mode}] song {n}: nothing over it, on any phone")
            host.wait_for_timeout(rng.choice([1800, 2600]))
            if n == 3:
                shot(guests[0], f"online-{mode}-reveal")
            if n == 2:
                table_on_its_side([host, guests[0]], f"online {mode}, the answer")
            v = view(guests[0])
            tags = [t.strip() for t in guests[0].locator(".nt-tag").all_inner_texts()]
            ok(sum(t.startswith("+") for t in tags) == len(v["right"]) and sum(t == "喝" for t in tags) == len(everyone) - len(v["right"]), f"[online {mode}] song {n}: points for who got it, a sip for the rest ({tags})")
            mem.take(guests[0], n)
            if broken(everyone, f"[online {mode}]"):
                break
            go_on(host)
            if n >= total:
                break
        ok(until(lambda: view(host)["phase"] == "end", 15000) is not None and until(lambda: guests[0].locator(".fin-podium li").count() == 3, 5000) is not None, f"[online {mode}] the podium")
        ok(guests[0].locator(".fin-songs li").count() == (total if mode == "songs" else 0), f"[online {mode}] and what played")
        host.wait_for_timeout(4200)
        clear_stamps(everyone)
        shot(guests[0], f"online-{mode}-end")
        ok(host.locator(".fin-foot .next-dish").count() == 1 and guests[0].locator(".fin-foot").count() == 0, f"[online {mode}] the host has the way on to another game")
        if mode == "songs":
            on_its_side(host, "online-host")
            on_its_side(guests[0], "online-guest")
        mem.report()
        if mode == "songs":
            put_on_again = host.locator(".nt-acts .btn-primary")
            put_on_again.click()
            ok(until(lambda: view(host)["phase"] == "ready" and host.locator(".shf").count() > 0), "[online] another record: back at the crate")
    errs = errors_of(everyone)
    ok(not errs, f"[online] no console or page errors {errs[:4]}")
    for g in everyone:
        g.context.close()


def buzz(browser):
    """A race at a table: a miss is out for the song, and nothing ever covers the others' buzzers."""
    host, guests = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_tune(host, everyone)
    set_how(host, "^抢答", "^5$")
    ok(until(lambda: not view(guests[0])["quiz"], 3000) is not None, "[buzz] a race, on every phone")
    put_on(host)
    ok(until(lambda: all(g.locator(".bz.is-live .bz-pad").count() == 1 for g in everyone), 15000) is not None, "[buzz] every phone is one big buzzer")
    shot(guests[0], "buzz-listen")
    box = guests[0].locator(".bz-pad").bounding_box()
    for _ in range(2):
        guests[0].touchscreen.tap(box["x"] + box["width"] * 0.3, box["y"] + box["height"] * 0.3)
        guests[0].wait_for_timeout(200)
    ok(until(lambda: view(host)["phase"] == "answer" and view(host)["buzzer"] == me(guests[0]), 3000) is not None, "[buzz] Mia has it")
    ok(titles_up([guests[0]], 4000) is not None and host.locator("button.fo-one:not([disabled])").count() == 0, "[buzz] the four titles: hers to pick, the others only see them")
    guests[0].wait_for_timeout(500)
    ok(view(host)["phase"] == "answer" and not view(host)["locked"], "[buzz] she slapped twice, to be sure: the second one picked nothing")
    v = view(guests[0])
    ids = ids_of(v)
    guests[0].locator(".fo-one").nth((ids.index(right_choice(v)) + 1) % 4).click()
    ok(until(lambda: view(host)["phase"] == "listen", 3000) is not None, "[buzz] wrong: the song picks up")
    host.wait_for_timeout(300)
    ok("Mia" in host.locator(".tb-line").inner_text() and "喝一口" in host.locator(".tb-line").inner_text(), "[buzz] everyone is told, in the game's own line")
    ok(all(g.locator(".stamp-layer").count() == 0 for g in everyone) and guests[0].locator(".bz-pad").is_disabled(), "[buzz] no stamp over anyone's buzzer; hers sleeps")
    guests[1].locator(".bz-pad").dispatch_event("pointerdown")
    ok(until(lambda: view(host)["phase"] == "answer" and view(host)["buzzer"] == me(guests[1]), 3000) is not None, "[buzz] and Jay is in a moment later")
    titles_up([guests[1]], 4000)
    guests[1].wait_for_timeout(500)
    v = view(guests[1])
    guests[1].locator(".fo-one").nth(ids_of(v).index(right_choice(v))).click()
    ok(until(lambda: view(host)["phase"] == "reveal" and view(host)["scores"].get(me(guests[1]), 0) > 0, 4000) is not None, "[buzz] right: the points are his")
    host.wait_for_timeout(1400)
    shot(host, "buzz-reveal")
    errs = errors_of(everyone)
    ok(not errs, f"[buzz] no console or page errors {errs[:4]}")
    for g in everyone:
        g.context.close()


def stress(browser):
    """What real phones do mid-game: lock and come back, leave, a new one sits down, double taps."""
    host, guests = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_tune(host, everyone)
    set_how(host, "^8$")
    put_on(host)
    late = None
    for n in range(1, 9):
        ok(until(lambda: view(host)["phase"] in ("listen", "end") and view(host)["round"] >= n, 20000) is not None, f"[stress] song {n} starts")
        if view(host)["phase"] == "end":
            break
        if n == 2:
            # Mia's phone locks for a few seconds mid-song, then wakes up
            cdp = guests[0].context.new_cdp_session(guests[0])
            cdp.send("Page.setWebLifecycleState", {"state": "frozen"})
            host.wait_for_timeout(3500)
            cdp.send("Page.setWebLifecycleState", {"state": "active"})
        if n == 4:
            # Jay walks off mid-song; a newcomer sits down a song later
            guests[1].close()
        titles_up([g for g in everyone if not g.is_closed()])
        if n == 5:
            code = re.search(r"/t/([A-Z0-9]{4})", host.url).group(1)
            late = phone(browser, "Lin")
            late.goto(BASE + f"t/{code}", wait_until="networkidle")
            late.wait_for_timeout(300)
            if late.locator(".join-card input").count():
                late.locator(".join-card input").fill("Lin")
                late.locator(".join-card button[type=submit]").click()
            everyone.append(late)
        for g in [g for g in everyone if not g.is_closed()]:
            opt = g.locator("button.fo-one:not([disabled])")
            if opt.count() == 4:
                try:
                    opt.nth(rng.randrange(4)).dblclick(timeout=3000)  # an excited double tap
                except Exception:
                    pass
        until(lambda: view(host)["phase"] == "reveal", 25000)
        host.wait_for_timeout(1900)
        if n == 6 and late:
            ok(late.locator(".nt-one").count() >= 3, "[stress] the newcomer is on the floor with everyone")
        if broken([g for g in everyone if not g.is_closed()], "[stress]"):
            break
        try:
            host.locator(".nt-next").dblclick(timeout=4000)  # the host taps "next" twice
        except Exception:
            pass
    ok(until(lambda: view(host)["phase"] == "end", 30000) is not None, "[stress] the game reaches the podium")
    errs = errors_of([g for g in everyone])
    ok(not errs, f"[stress] no console or page errors {errs[:4]}")
    for g in everyone:
        if not g.is_closed():
            g.context.close()


def levels(browser):
    """Hard titles: alone, then a table where everyone picks, then a race."""
    for hard in (False, True):
        pg = open_shelf(browser, "levels", players=ALONE, record="KTV", level="hard" if hard else "easy")
        main_button(pg).click()
        step(pg, "play")
        until(lambda: pg.locator("button.fo-one").count() == 4, 4000)
        smalls = pg.locator(".fo-one small").count()
        ok(smalls == (0 if hard else 4), f"[levels] alone, {'hard' if hard else 'easy'}: {'no singer' if hard else 'a singer'} under each title ({smalls})")
        errs = errors_of([pg])
        ok(not errs, f"[levels] alone: no console or page errors {errs[:4]}")
        pg.context.close()
    host, guests = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_tune(host, everyone)
    for quiz in (True, False):
        set_how(host, "^难", "^一起选" if quiz else "^抢答", "^5$")
        ok(until(lambda: view(guests[0])["hard"] and view(guests[0])["quiz"] == quiz), f"[levels] the table: hard, {'everyone picks' if quiz else 'a race'}, on every phone")
        put_on(host)
        for n in (1, 2):
            ok(until(lambda: view(host)["phase"] == "listen" and view(host)["round"] == n, 15000) is not None, f"[levels] song {n} starts")
            if not quiz:
                until(lambda: guests[0].locator(".bz.is-live").count() == 1, 15000)
                guests[0].locator(".bz-pad").dispatch_event("pointerdown")
                until(lambda: view(host)["phase"] == "answer", 4000)
                guests[0].wait_for_timeout(600)  # (lifting.ts)
            ok(titles_up(everyone if quiz else [guests[0]]) is not None, f"[levels] song {n}: four titles")
            v = view(guests[0])
            ok(v["choices"] and all(c["a"] == "" and c["ae"] == "" for c in v["choices"]), f"[levels] song {n}: the table is sent titles only")
            ok(all(g.locator(".fo-one small").count() == 0 for g in everyone), f"[levels] song {n}: no singer under any title, on any phone")
            for g in everyone if quiz else [guests[0]]:
                v = view(g)
                g.locator(".fo-one").nth(ids_of(v).index(right_choice(v))).click()
            ok(until(lambda: view(host)["phase"] == "reveal", 25000) is not None and bool((view(host).get("song") or {}).get("a")), f"[levels] song {n}: the reveal names the singer")
            host.wait_for_timeout(1900)
            go_on(host)
        # the rest of the five: the host shows each answer at once
        for _ in range(40):
            now = view(host)["phase"]
            if now == "end":
                break
            try:
                host.locator(".nt-skip" if now == "listen" else ".nt-next").click(timeout=3000)
            except Exception:
                pass
            host.wait_for_timeout(700)
        ok(until(lambda: view(host)["phase"] == "end", 15000) is not None, "[levels] the podium")
        host.wait_for_timeout(4200)
        clear_stamps(everyone)
        put_on(host)
        ok(until(lambda: view(host)["phase"] == "ready"), "[levels] back at the crate")
    errs = errors_of(everyone)
    ok(not errs, f"[levels] the table: no console or page errors {errs[:4]}")
    for p in everyone:
        p.context.close()


# every preview a page plays: from where (offset, s) and for how long (s), by its own audio clock
WATCH_PLAYS = """
(() => {
  window.__plays = [];
  const start = AudioBufferSourceNode.prototype.start;
  const stop = AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, ...rest) {
    if (this.buffer && this.buffer.duration > 5) {
      this.__play = { when, offset, len: null, at: performance.now() };
      window.__plays.push(this.__play);
    }
    return start.call(this, when, offset, ...rest);
  };
  AudioBufferSourceNode.prototype.stop = function (when = 0) {
    if (this.__play && this.__play.len === null) this.__play.len = Math.max(0, when - this.__play.when);
    return stop.call(this, when);
  };
})();
"""


def plays(pg):
    return pg.evaluate("() => (window.__plays || []).map((p) => ({ offset: p.offset, len: p.len, at: p.at }))")


def snap(browser):
    """One second: one phone taps for more; a table plays the same spot on every phone."""
    pg = open_shelf(browser, "Steve", players=CREW[:3], level="snap", script=WATCH_PLAYS)
    main_button(pg).click()
    ok(until(lambda: len(plays(pg)) >= 1, 20000) is not None, "[snap] one phone: the first snippet plays")
    pg.wait_for_timeout(1700)
    first = plays(pg)[0]
    ok(first["len"] is not None and 0.9 <= first["len"] <= 1.35, f"[snap] one phone: one second of it ({first['len']})")
    more = pg.locator(".tb-acts .btn-primary")
    shot(pg, "snap-one")
    more.click()
    ok(until(lambda: len(plays(pg)) >= 2, 4000) is not None, "[snap] one phone: more")
    pg.wait_for_timeout(3600)
    second = plays(pg)[1]
    ok(second["len"] is not None and 2.8 <= second["len"] <= 3.4 and abs(second["offset"] - first["offset"]) < 0.05, f"[snap] one phone: three seconds, from the same spot ({second['offset']:.2f} s, {second['len']})")
    ok("2" in pg.locator(".tb-line b").first.inner_text(), "[snap] one phone: now worth 2 points")
    more.click()
    ok(until(lambda: len(plays(pg)) >= 3, 4000) is not None, "[snap] one phone: and the rest")
    ok(abs(plays(pg)[2]["offset"] - first["offset"]) < 0.05, "[snap] one phone: the rest, from the same spot")
    pg.wait_for_timeout(500)
    pg.locator(".bz-pad").nth(1).dispatch_event("pointerdown")
    pg.wait_for_timeout(700)
    pg.locator(".fo-one").nth(right_at(pg)).click()
    ok(step(pg, "reveal", 5000) is not None and "+1" in pg.locator(".tb-line").inner_text(), "[snap] one phone: worth 1 point after the whole thing")
    errs = errors_of([pg])
    ok(not errs, f"[snap] one phone: no console or page errors {errs[:4]}")
    pg.context.close()

    host, guests = seat_table(browser, ["Steve", "Mia", "Jay"], script=WATCH_PLAYS)
    everyone = [host] + guests
    # and a big screen, which plays along
    code = re.search(r"/t/([A-Z0-9]{4})", host.url).group(1)
    tv = phone(browser, "TV")
    tv.set_viewport_size({"width": 1280, "height": 720})
    tv.add_init_script(WATCH_PLAYS)
    tv.goto(BASE + f"tv/{code}", wait_until="networkidle")
    ok(until(lambda: room(tv), 10000) is not None, "[snap] the big screen is at the table")
    tv.keyboard.press("Shift")  # a big screen's sound waits for one click or key
    start_tune(host, everyone)
    set_how(host, "^一秒", "^抢答", "^5$")
    ok(until(lambda: view(guests[0])["snap"]), "[snap] one second is on for the table")
    ok(until(lambda: bool(view(host)["pre"]), 5000) is not None, "[snap] the first song is picked at the crate, for every phone to load")
    host.wait_for_timeout(2500)
    hearing = everyone + [tv]
    # (a phone schedules a round's snippets all at once: count what each has played before each round)
    base = [len(plays(g)) for g in hearing]
    put_on(host)
    hooks = []
    for n in (1, 2, 3):
        ok(until(lambda: view(host)["phase"] == "listen" and view(host)["round"] == n, 20000) is not None, f"[snap] song {n} starts")
        until(lambda: all(len(plays(g)) >= b + 2 for g, b in zip(hearing, base)), 14000)
        v = view(host)
        hooks.append(v["hook"])
        if n == 1:
            tv.wait_for_timeout(2500)
            shot(tv, "snap-tv-listen")
        for g, b in zip(hearing, base):
            mine = plays(g)[b:]
            ok(len(mine) >= 2, f"[snap] song {n}: {g._name} played the first two snippets ({len(mine)})")
            if len(mine) >= 2:
                ok(all(abs(x["offset"] - v["hook"] / 1000) < 0.06 for x in mine[:2]), f"[snap] song {n}: {g._name} plays from the table's spot ({[round(x['offset'], 2) for x in mine[:2]]} vs {v['hook'] / 1000})")
                ok(0.9 <= (mine[0]["len"] or 0) <= 1.35 and 2.8 <= (mine[1]["len"] or 0) <= 3.4, f"[snap] song {n}: {g._name}: one second, then three ({mine[0]['len']}, {mine[1]['len']})")
        until(lambda: guests[0].locator(".bz.is-live").count() == 1, 8000)
        guests[0].locator(".bz-pad").dispatch_event("pointerdown")
        if until(lambda: view(host)["phase"] == "answer", 3000):
            guests[0].wait_for_timeout(600)  # (a title touched in the 0.45 s after a buzz doesn't count: lifting.ts)
            titles_up([guests[0]], 4000)
            v = view(guests[0])
            guests[0].locator(".fo-one").nth(ids_of(v).index(right_choice(v))).click()
        ok(until(lambda: view(host)["phase"] == "reveal", 30000) is not None, f"[snap] song {n}: the reveal")
        host.wait_for_timeout(1700)
        base = [len(plays(g)) for g in hearing]
        go_on(host)
    ok(any(h != 1000 for h in hooks[1:]), f"[snap] after the first song, the spot is the one the host's phone found ({hooks})")
    errs = errors_of(hearing)
    ok(not errs, f"[snap] the table: no console or page errors {errs[:4]}")
    for g in hearing:
        g.context.close()


def specials(browser):
    """One singer's record: the sheet of singers, by language or by name; a game of their songs (all four
    titles theirs, no singer on them); a table where the host picks, and every phone and the TV show it."""
    pg = open_shelf(browser, "Steve", players=ALONE, record="歌手专场")
    main_button(pg).click()
    sheet = pg.locator("dialog.ui-sheet[open]")
    ok(until(lambda: sheet.count() > 0, 3000) is not None, "[specials] one phone: no singer yet, so the button opens the sheet of them")
    pg.wait_for_timeout(500)
    ok(sheet.locator(".tn-singers .ui-pill").count() >= 20, f"[specials] one phone: Chinese singers to pick from ({sheet.locator('.tn-singers .ui-pill').count()})")
    sheet.locator("input[type=search]").fill("周杰")
    ok(until(lambda: sheet.locator(".tn-singers .ui-pill").count() == 1, 3000), "[specials] one phone: found by name")
    sheet.locator(".tn-singers .ui-pill").first.click()
    ok(until(lambda: pg.locator("dialog.ui-sheet[open]").count() == 0, 3000) is not None and "周杰伦" in pg.locator(".sl.is-now").inner_text(), "[specials] one phone: the record is 周杰伦's")
    shot(pg, "specials-picked")
    main_button(pg).click()
    jay = {r[1] for r in ROWS if "周杰伦" in r[2]}
    for n in (1, 2):
        ok(step(pg, "play") is not None, f"[specials] one phone: song {n}")
        until(lambda: pg.locator("button.fo-one").count() == 4, 4000)
        titles = [t.strip() for t in pg.locator(".fo-one strong").all_inner_texts()]
        ok(len(titles) == 4 and all(t in jay for t in titles), f"[specials] one phone: song {n}, all four are 周杰伦's ({titles})")
        ok(pg.locator(".fo-one small").count() == 0, f"[specials] one phone: song {n}, no singer under them")
        pg.locator(".fo-one").nth(right_at(pg)).click()
        ok(step(pg, "reveal", 5000) is not None and "周杰伦" in pg.locator(".bl-title").inner_text(), f"[specials] one phone: song {n}, the reveal")
        pg.locator(".tb-next").click()
    errs = errors_of([pg])
    ok(not errs, f"[specials] one phone: no console or page errors {errs[:4]}")
    pg.context.close()

    host, guests = seat_table(browser, ["Steve", "Mia"])
    code = re.search(r"/t/([A-Z0-9]{4})", host.url).group(1)
    tv = phone(browser, "TV")
    tv.set_viewport_size({"width": 1280, "height": 720})
    tv.goto(BASE + f"tv/{code}", wait_until="networkidle")
    everyone = [host] + guests
    start_tune(host, everyone)
    pick_record(host, "歌手专场")
    put_on(host)
    sheet = host.locator("dialog.ui-sheet[open]")
    until(lambda: sheet.count() > 0, 3000)
    sheet.locator(".tn-singer-langs .ui-pill", has_text="粤语").click()
    pick = sheet.locator(".tn-singers .ui-pill").first
    who = pick.inner_text().split("\n")[0].strip()
    pick.click()
    ok(until(lambda: (view(guests[0]) or {}).get("pool", "").startswith("@"), 5000) is not None, f"[specials] the table: the host picks {who}")
    g = guests[0]
    ok(until(lambda: who in g.locator(".sl.is-now").inner_text(), 4000) is not None and g.locator(".crate-all").count() == 0, "[specials] the table: a guest sees whose record it is, and can't change it")
    ok(until(lambda: who in tv.locator(".sl.is-now").inner_text(), 5000) is not None, "[specials] so does the big screen")
    tv.wait_for_timeout(900)
    shot(tv, "specials-tv-ready")
    set_how(host, "^20$")
    put_on(host)
    ok(until(lambda: view(g)["phase"] == "listen", 10000) is not None, "[specials] the table: the first song")
    v = view(g)
    theirs = [r for r in ROWS if v["pool"][1:] in [w.strip().lower() for w in re.split(r"\s*(?:,|，|、|&|＆|feat\.?|ft\.|\s[x×]\s|\swith\s)\s*", r[2])]]
    ok(v["total"] == min(20, len(theirs)), f"[specials] the table: as many songs as they have, up to 20 ({v['total']} of {len(theirs)})")
    ok(until(lambda: view(g)["choices"] and all(c["a"] == "" for c in view(g)["choices"]), 8000) is not None, "[specials] the table: no singer on the four titles")
    errs = errors_of(everyone + [tv])
    ok(not errs, f"[specials] the table: no console or page errors {errs[:4]}")
    for x in everyone + [tv]:
        x.context.close()


# ------------------------------------------------------------------ sent on

# the phone's share sheet, stood in for: what a page shares lands in window.__shared
SHARE_STUB = """
(() => {
  window.__shared = [];
  Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true });
  Object.defineProperty(navigator, "share", { configurable: true, value: async (d) => { window.__shared.push({ text: d.text || "", url: d.url || "", files: (d.files || []).length }); } });
})();
"""


def share_link(pg):
    """The share sheet at the end: its poster, then the link."""
    pg.get_by_role("button", name=re.compile("^分享$")).first.click()
    ok(until(lambda: pg.locator(".shr-pic img").count() > 0, 10000) is not None, "[challenge] the poster is drawn")
    pg.get_by_role("button", name=re.compile("^(发挑战|发链接)$")).click()
    url = until(lambda: pg.evaluate("() => (window.__shared.find((x) => x.url) || {}).url"), 4000)
    text = pg.evaluate("() => (window.__shared.find((x) => x.url) || {}).text") or ""
    # no share menu (WeChat, a computer): the link is copied, and the button itself says so
    pg.evaluate("""() => {
      Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
      Object.defineProperty(navigator, "canShare", { configurable: true, value: undefined });
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { window.__copied = t; } } });
    }""")
    pg.get_by_role("button", name=re.compile("^(发挑战|发链接)$")).click()
    said = pg.locator(".shr-acts button").first
    ok(until(lambda: said.inner_text().strip() == "复制好了", 2000) is not None and url in pg.evaluate("window.__copied"), f"[challenge] with no share menu: copied, and it says so ({said.inner_text().strip()})")
    ok(pg.locator(".shr-pic img").get_attribute("src").startswith("data:image/jpeg"), "[challenge] and the picture can be kept by holding it down in WeChat")
    return url, text


def play_as_told(friend, seen, tag):
    """A friend's phone: the same songs, in the same order, with the same four titles."""
    friend.locator(".tb-acts .btn-primary").click()
    for n, (path, four) in enumerate(seen, 1):
        ok(step(friend, "play", 25000) is not None, f"{tag} the friend: song {n}")
        until(lambda: friend.locator("button.fo-one").count() == 4, 4000)
        mine = [t.strip() for t in friend.locator(".fo-one strong").all_inner_texts()]
        ok(mine == four, f"{tag} the friend: song {n}, the same four titles in the same order ({mine})")
        t = kept(friend)["tracks"][n - 1]
        ok(path_of(t["url"]) == path, f"{tag} the friend: song {n} is their song {n}")
        friend.locator(".fo-one").nth(right_at(friend)).click()
        step(friend, "reveal", 5000)
        friend.wait_for_timeout(300)
        friend.locator(".tb-next").click()


def challenge(browser):
    """A game alone, sent on as a link: a friend's phone plays the same songs and sees who did better."""
    pg = open_shelf(browser, "Steve", players=ALONE, record="KTV", script=SHARE_STUB)
    main_button(pg).click()
    seen = []
    for n in range(1, 6):
        step(pg, "play", 25000)
        until(lambda: pg.locator("button.fo-one").count() == 4, 4000)
        t = kept(pg)["tracks"][n - 1]
        seen.append((path_of(t["url"]), [x.strip() for x in pg.locator(".fo-one strong").all_inner_texts()]))
        i = right_at(pg)
        if n > 3:
            for k in (1, 2, 3):
                pg.locator(".fo-one").nth((i + k) % 4).click()
                pg.wait_for_timeout(260)
        else:
            pg.locator(".fo-one").nth(i).click()
        step(pg, "reveal", 5000)
        pg.wait_for_timeout(300)
        pg.locator(".tb-next").click()
    until(lambda: pg.locator(".fin").count() > 0, 8000)
    pg.wait_for_timeout(900)
    url, text = share_link(pg)
    ok(bool(url) and "/g/name-that-tune/play?c=" in url, f"[challenge] the link ({(url or '')[:70]}...)")
    ok("9" in text, f"[challenge] and a line to go with it ({text})")
    shot(pg, "challenge-share")
    errs = errors_of([pg])
    ok(not errs, f"[challenge] Steve's phone: no console or page errors {errs[:4]}")
    pg.context.close()
    if not url:
        return
    friend = phone(browser, "Lin")
    friend.add_init_script(SHARE_STUB)
    friend.goto(url, wait_until="networkidle")
    ok(until(lambda: friend.locator(".tn-challenge, .shf-ask").count() > 0 and "向你发起挑战" in friend.locator(".game-body").inner_text(), 8000) is not None, "[challenge] a friend with nobody set up: straight to the challenge")
    ok("9" in friend.locator(".game-body").inner_text() and "15" in friend.locator(".game-body").inner_text(), "[challenge] the score to beat: 9 of 15")
    shot(friend, "challenge-intro")
    play_as_told(friend, seen, "[challenge]")
    ok(until(lambda: friend.locator(".fin").count() > 0 and "挑战成功" in friend.locator(".game-body").inner_text(), 8000) is not None, "[challenge] the friend: beaten, 15 to 9")
    shot(friend, "challenge-result")
    # a link whose songs this list doesn't have (made up here): it says so, and offers a record of their own
    gone = friend.evaluate("""async () => {
      const m = await import('/src/party/tune/challenge.ts');
      return m.challengeUrl({ pool: 'zh+en:any', quiz: true, hard: false, snap: false, seed: 7, name: 'Steve', pts: [3, 3], ids: [11, 12] });
    }""")
    friend.goto(gone, wait_until="networkidle")
    ok(until(lambda: "不在" in friend.locator(".game-body").inner_text(), 8000) is not None, "[challenge] a link whose songs are gone says so")
    errs = errors_of([friend])
    ok(not errs, f"[challenge] the friend: no console or page errors {errs[:4]}")
    friend.context.close()


def challenge_online(browser):
    """An online game sent on: a friend's phone gets the same songs, each with the four the table saw."""
    host, guests = seat_table(browser, ["Steve", "Mia"], script=SHARE_STUB)
    mia = guests[0]
    everyone = [host, mia]
    start_tune(host, everyone)
    set_how(host, "^5$")
    until(lambda: view(mia)["total"] == 5, 5000)
    put_on(host)
    seen = []
    n = 0
    while n < 5:
        ok(until(lambda: view(host)["phase"] == "listen" and view(host)["round"] > n, 20000) is not None, f"[challenge online] song {n + 1} starts")
        n = view(host)["round"]
        titles_up(everyone)
        v = view(mia)
        right, ids = right_choice(v), ids_of(v)
        seen.append((path_of(v["audio"] or ""), [c["t"] for c in v["choices"]]))
        # Mia gets the first three, then nobody does
        wrong = next(i for i in ids if i != right)
        for g, pick in ((mia, right if n <= 3 else wrong), (host, wrong)):
            g.locator(".fo-one").nth(ids.index(pick)).click()
        ok(until(lambda: view(host)["phase"] == "reveal", 30000) is not None, f"[challenge online] song {n}: the reveal")
        host.wait_for_timeout(1900)
        go_on(host)
    ok(until(lambda: view(mia)["phase"] == "end", 15000) is not None, "[challenge online] the podium")
    mia.wait_for_timeout(4300)
    clear_stamps(everyone)
    url, text = share_link(mia)
    ok(bool(url) and "9" in text, f"[challenge online] a guest sends it on, with Mia's 9 points ({text})")
    errs = errors_of(everyone)
    ok(not errs, f"[challenge online] no console or page errors {errs[:4]}")
    for g in everyone:
        g.context.close()
    if not url:
        return
    friend = phone(browser, "Lin")
    friend.goto(url, wait_until="networkidle")
    ok(until(lambda: "Mia" in friend.locator(".game-body").inner_text(), 8000) is not None, "[challenge online] the friend's phone: Mia's challenge")
    play_as_told(friend, seen, "[challenge online]")
    ok(until(lambda: friend.locator(".fin").count() > 0 and "Mia" in friend.locator(".fin").inner_text(), 8000) is not None, "[challenge online] the friend: how it went against Mia")
    errs = errors_of([friend])
    ok(not errs, f"[challenge online] the friend: no console or page errors {errs[:4]}")
    friend.context.close()


def daily(browser):
    """Today's record: the same five for everyone in a language, and once a day."""
    songs = []
    for who in ("Steve", "Lin"):
        pg = open_shelf(browser, who, players=ALONE, record="今日唱片")
        main_button(pg).click()
        step(pg, "play", 25000)
        ok(len(kept(pg)["tracks"]) == 5, f"[daily] {who}: five songs")
        songs.append([t["id"] for t in kept(pg)["tracks"]])
        if who == "Lin":
            for _ in range(5):
                step(pg, "play", 25000)
                until(lambda: pg.locator("button.fo-one:not([disabled])").count() == 4, 4000)
                pg.locator(".fo-one").nth(right_at(pg)).click()
                step(pg, "reveal", 5000)
                pg.wait_for_timeout(300)
                pg.locator(".tb-next").click()
            until(lambda: pg.locator(".fin").count() > 0, 8000)
            shot(pg, "daily-end")
            pg.goto(BASE + "g/name-that-tune/play", wait_until="networkidle")
            pg.wait_for_timeout(600)
            pg.locator(".crate-all").click()
            pg.wait_for_timeout(500)
            pg.locator(".crate-grid button", has_text="今日唱片").first.click()
            pg.wait_for_timeout(1200)
            ok("15" in pg.locator(".shf-sub").inner_text(), f"[daily] played: the shelf says how it went ({pg.locator('.shf-sub').inner_text()})")
        errs = errors_of([pg])
        ok(not errs, f"[daily] {who}: no console or page errors {errs[:4]}")
        pg.context.close()
    ok(songs[0] == songs[1], f"[daily] the same five on two phones ({songs[0]})")


def offline(browser):
    """The connection dies in the middle of a game: it says so, keeps the points, and goes on when it's back."""
    pg = open_shelf(browser, "offline", players=CREW[:3])
    down = {"on": False}
    pg.context.unroute("https://audio-ssl.itunes.apple.com/**")
    pg.context.route("https://audio-ssl.itunes.apple.com/**", lambda r: r.abort() if down["on"] else serve_preview(r))

    def round_for(who):
        step(pg, "play")
        pg.wait_for_timeout(500)
        pg.locator(".bz-pad").nth(who).dispatch_event("pointerdown")
        pg.wait_for_timeout(700)
        pg.locator(".fo-one").nth(right_at(pg)).click()
        step(pg, "reveal", 5000)
        pg.wait_for_timeout(500)

    main_button(pg).click()
    round_for(1)
    score = pg.locator(".bz-score").nth(1).inner_text()
    down["on"] = True
    pg.locator(".tb-next").click()
    round_for(0)  # (that one was loaded already)
    pg.locator(".tb-next").click()
    stuck = lambda: until(lambda: pg.locator(".shf-stuck").count() == 1, 15000) is not None
    ok(stuck(), "[offline] the connection dies: it says so")
    shot(pg, "offline")
    pg.get_by_role("button", name="再试一次").click()
    ok(stuck(), "[offline] 再试一次, and still nothing: it says so again")
    down["on"] = False
    pg.get_by_role("button", name="再试一次").click()
    ok(step(pg, "play", 25000) is not None, "[offline] it's back, and the game goes on by itself")
    ok(pg.locator(".bz-score").nth(1).inner_text() == score and not pg.locator(".bz-score").nth(0).inner_text().startswith("0"), "[offline] with everyone's points")
    pg.context.close()


def stalled(browser):
    """A song on its way that never comes, on a connection that says nothing: another one goes on in its place."""
    pg = open_shelf(browser, "stalled", players=CREW[:3])
    asked, left = [], []

    def quiet(r):
        asked.append(path_of(r.request.url))
        left.append(r) if asked[-1] == asked[0] else serve_preview(r)

    pg.context.unroute("https://audio-ssl.itunes.apple.com/**")
    pg.context.route("https://audio-ssl.itunes.apple.com/**", quiet)
    t0 = time.time()
    main_button(pg).click()
    ok(until(lambda: "歌在路上" in pg.locator(".tb-line").inner_text(), 6000) is not None, "[offline] a song that takes its time: it says so")
    on = step(pg, "play", 25000)
    now = kept(pg)["tracks"][kept(pg)["table"]["round"]]["url"]
    ok(on is not None and path_of(now) != asked[0] and asked.count(asked[0]) == 2, f"[offline] one that never comes is asked for twice, then another is on ({time.time() - t0:.0f} s)")
    for r in left:
        r.abort()
    pg.context.close()


SESSION = "if (!navigator.audioSession) Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } });"


def own_one(browser):
    """One phone, the songs from the players' own app, on this very phone maybe: an iPhone lets them go on under our sounds."""
    pg = open_shelf(browser, "own-one", players=CREW, record="放你自己", script=SESSION)
    kind = lambda: pg.evaluate("navigator.audioSession.type")
    main_button(pg).click()
    ok(until(lambda: pg.locator(".bz.is-live").count() == 1, 8000) is not None, "[own] one phone: a buzzer each")
    pg.locator(".bz-pad").nth(1).click()
    ok(pg.locator(".bz.is-live").count() == 0 and kind() == "ambient", f"[own] a slap is heard over their song, and doesn't stop it ({kind()})")
    main_button(pg).click()
    ok(until(lambda: "+1" in pg.locator(".tb-line").inner_text(), 3000) is not None, "[own] right: a point")
    pg.get_by_role("button", name="结束，看分数").click()
    until(lambda: pg.locator(".fin").count() > 0, 5000)
    pg.wait_for_timeout(400)
    ok(kind() == "playback", f"[own] at the end the phone's sound is ours again ({kind()})")
    errs = errors_of([pg])
    ok(not errs, f"[own] no console or page errors {errs[:4]}")
    pg.context.close()


def own(browser):
    """The host's own music: everyone else buzzes, the host judges (whatever the table's setting)."""
    host, guests = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_tune(host, everyone)
    pick_record(host, "放你自己")
    ok(until(lambda: view(guests[0])["mode"] == "dj", 4000) is not None, "[own] the host's own music")
    put_on(host)
    ok(until(lambda: guests[0].locator(".bz.is-live").count() == 1, 8000) is not None and host.locator(".bz").count() == 0, "[own] a buzzer on every phone but the host's")
    guests[0].locator(".bz-pad").dispatch_event("pointerdown")
    ok(until(lambda: view(host)["phase"] == "answer", 3000) is not None and until(lambda: host.locator(".nt-verdict").count() == 2, 3000) is not None, "[own] Mia is in: the host judges")
    host.locator(".nt-verdict.is-no").click()
    ok(until(lambda: guests[0].locator(".bz-pad").is_disabled() and guests[1].locator(".bz.is-live").count() == 1, 4000) is not None, "[own] wrong: hers sleeps, Jay's is live")
    guests[1].locator(".bz-pad").dispatch_event("pointerdown")
    until(lambda: host.locator(".nt-verdict").count() == 2, 3000)
    host.locator(".nt-verdict.is-yes").click()
    ok(until(lambda: view(host)["phase"] == "reveal" and view(host)["scores"].get(me(guests[1])) == 1, 4000) is not None, "[own] right: a point")
    errs = errors_of(everyone)
    ok(not errs, f"[own] no console or page errors {errs[:4]}")
    for g in everyone:
        g.context.close()


# a song that isn't one of ours, as Apple's search would have it (the sound is one of ours)
MADE_UP = "没有这首歌"


def apple_has_it(ctx):
    asked = []
    row = next(r for r in ROWS if r[4] == 0 and r[9])
    hit = {"trackId": 987654321, "trackName": MADE_UP, "artistName": "谁也不认识", "collectionName": "没有这张", "previewUrl": PRE + row[6] + SUF, "artworkUrl100": "https://is1-ssl.mzstatic.com/image/thumb/Music/v4/aa/bb/cc/none.jpg/100x100bb.jpg", "releaseDate": "2024-01-01T12:00:00Z"}

    def answer(route):
        asked.append(route.request.url)
        route.fulfill(status=200, body=json.dumps({"results": [hit]}), headers={"content-type": "application/json", "access-control-allow-origin": "*"})

    ctx.route("https://itunes.apple.com/search?**", answer)
    ctx.route("https://is1-ssl.mzstatic.com/image/thumb/Music/v4/aa/**", lambda r: r.fulfill(status=404, body=""))
    return asked


def find_and_put(pg, words, foot, first=None):
    """Type it, take the first one there, put it in. What it was."""
    until(lambda: pg.locator(".pk-field input").count() == 1, 6000)
    pg.locator(".pk-field input").fill(words)
    until(lambda: pg.locator(".pk-found .pk-row").count() > 0 and (not first or first in pg.locator(".pk-found .pk-row").first.inner_text()), 9000)
    pg.locator(".pk-found .pk-row:not([disabled])").first.click()
    until(lambda: pg.locator(".pk.is-chosen").count() == 1, 3000)
    title = pg.locator(".pk-one > strong").inner_text()
    pg.wait_for_timeout(300)
    pg.locator(foot + " .btn-primary").click()
    return title


def iphone_ours(browser):
    """一人一首 on an iPhone: the pads are people to guess from, and tick as well."""
    pg = phone(browser, "iphone", players=CREW, user_agent=IPHONE)
    pg.add_init_script(FEEL)
    pg.goto(BASE + "g/name-that-tune/play", wait_until="networkidle")
    until(lambda: pg.locator(".crate-pick").count() > 0, 15000)
    pg.wait_for_timeout(700)
    pg.locator(".crate-pick").first.dispatch_event("click")
    until(lambda: pg.locator(".shf-theme").count() == 1, 4000)
    main_button(pg).click()
    for words in ("晴天", "泡沫", "稻香", "小幸运"):
        until(lambda: pg.locator(".ga").count() == 1, 4000)
        main_button(pg).click()
        find_and_put(pg, words, ".tb-acts", first=words)
    until(lambda: "收齐了" in pg.locator(".ga-ask").inner_text(), 4000)
    main_button(pg).click()
    step(pg, "play", 25000)
    pg.wait_for_timeout(500)
    by = [CREW.index(next(c for c in CREW if c["id"] == p)) for p in kept(pg)["tracks"][kept(pg)["table"]["round"]]["from"]]
    pg.locator(".bz-pad").nth(next(i for i in range(4) if i not in by)).tap()
    step(pg, "answer", 3000)
    pg.wait_for_timeout(700)
    pg.locator(".fo-one").nth(right_at(pg)).tap()
    until(lambda: "谁放的" in pg.locator(".tb-line").inner_text(), 6000)
    pg.wait_for_timeout(500)
    pg.evaluate("__ticks.splice(0), __new.splice(0)")
    rest(pg, pg.locator(".bz-pad").nth(by[0]), 250)
    new = pg.evaluate("__new.splice(0)")
    ok(new == [], f"[iphone] whose was it, a tap on one of them: nothing new to press under the finger {new}")
    ok(until(lambda: pg.locator(".tb-next:not([disabled])").count() == 1, 3000) is not None and pg.evaluate("__ticks.splice(0)") == ["bz-pad"], "[iphone] it ticks, and 下一首 is there once the finger is up")
    errs = [e for e in errors_of([pg]) if "404" not in e[1]]
    ok(not errs, f"[iphone] no console or page errors {errs[:4]}")
    pg.context.close()


def iphone_net(browser):
    """At a table, the pad of one's own phone: the titles are there before the finger has lifted."""
    host, guests = seat_table(browser, ["Steve", "Mia"], script=FEEL)
    everyone = [host] + guests
    start_tune(host, everyone)
    set_how(host, "^抢答", "^5$")
    until(lambda: not view(guests[0])["quiz"], 3000)
    put_on(host)
    until(lambda: all(g.locator(".bz.is-live .bz-pad").count() == 1 for g in everyone), 15000)
    g = guests[0]
    g.evaluate("__ticks.splice(0), __new.splice(0)")
    rest(g, g.locator(".bz-pad"), 500)
    ok(view(host)["phase"] == "answer" and view(host)["buzzer"] == me(g), "[iphone] at a table: the slap counts as the finger comes down")
    ok(g.evaluate("__new.splice(0)") == [], "[iphone] nothing new to press till it lifts, however soon the titles are there")
    ok(until(lambda: g.locator("button.fo-one:not([disabled])").count() == 4 and g.locator(".bz-pad").count() == 0, 1000) is not None and g.evaluate("__ticks.splice(0)") == ["bz-pad"], "[iphone] then a tick, and the titles")
    errs = errors_of(everyone)
    ok(not errs, f"[iphone] no console or page errors {errs[:4]}")
    for g in everyone:
        g.context.close()


def ours_one(browser):
    pg = open_shelf(browser, "ours", players=CREW[:2])
    ok(pg.locator(".sl", has_text="一人一首").count() == 0, "[ours] two people: nobody to guess about, so it isn't in the crate")
    pg.context.close()
    # (English asks at length: all of it on the narrowest phone, and the word that changes it)
    en = phone(browser, "ours", players=CREW, lang="en")
    en.set_viewport_size({"width": 320, "height": 568})
    en.goto(BASE + "g/name-that-tune/play", wait_until="networkidle")
    until(lambda: en.locator(".crate-pick").count() > 0, 15000)
    en.locator(".crate-pick").first.dispatch_event("click")
    until(lambda: en.locator(".shf-theme").count() == 1, 4000)
    wide = en.evaluate("""async () => {
      const out = [], q = () => document.querySelector(".shf-theme");
      for (let i = 0; i < 24; i++) {
        const r = q().getBoundingClientRect();
        if (r.left < 8 || r.right > innerWidth - 8 || r.height > 56) out.push(q().innerText);
        q().click();
        await new Promise((f) => setTimeout(f, 40));
      }
      return out;
    }""")
    ok(not wide, f"[ours] every question fits a narrow phone in English {wide[:3]}")
    en.context.close()
    # (the first touch of a page just opened: "no sound yet" used to come up under that very finger, and take the tap)
    pg = phone(browser, "ours", players=CREW)
    # (as tall as Safari's bars leave it; and a sound that takes a moment to start, as an iPhone's does)
    pg.set_viewport_size({"width": 390, "height": 664})
    pg.add_init_script("""{ const real = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, "state"), born = new WeakMap();
      Object.defineProperty(BaseAudioContext.prototype, "state", { configurable: true, get() { if (!born.has(this)) born.set(this, performance.now()); const s = real.get.call(this); return s === "running" && performance.now() - born.get(this) < 250 ? "suspended" : s; } }); }""")
    pg.goto(BASE + "g/name-that-tune/play", wait_until="networkidle")
    until(lambda: pg.locator(".crate-pick").count() > 0, 15000)
    pg.wait_for_timeout(700)
    still = """(css) => new Promise((done) => { const at = new Set(), t0 = performance.now(), look = () => { at.add(Math.round(document.querySelector(css)?.getBoundingClientRect().top ?? -1)); performance.now() - t0 < 1100 ? requestAnimationFrame(look) : done([...at]); }; look(); })"""
    pg.evaluate(f"void (window.__still = ({still})('.crate-row'))")
    box = pg.locator(".crate-pick").first.bounding_box()
    # (the middle of what looks out at the edge)
    pg.touchscreen.tap(max(0, box["x"]) / 2 + (box["x"] + box["width"]) / 2, box["y"] + box["height"] / 2)
    ok(len(pg.evaluate("window.__still")) == 1 and "一人一首" in pg.locator(".sl.is-now").inner_text(), "[ours] the very first touch turns the crate, and nothing moves under it")
    # (typing: the question and the field go to the top, and stay there however few songs a letter leaves)
    main_button(pg).click()
    until(lambda: pg.locator(".ga-hand").count() == 1, 5000)
    main_button(pg).click()
    until(lambda: pg.locator(".pk-row").count() > 5, 9000)
    pg.wait_for_timeout(500)
    box = pg.locator(".pk-field input").bounding_box()
    pg.touchscreen.tap(box["x"] + 80, box["y"] + box["height"] / 2)
    pg.wait_for_timeout(1500)
    tops = [round(pg.locator(".pk-field").bounding_box()["y"])]
    for c in "qtxz":
        pg.keyboard.type(c)
        pg.wait_for_timeout(450)
        tops.append(round(pg.locator(".pk-field").bounding_box()["y"]))
    ok(tops[0] < box["y"] and max(tops) - min(tops) <= 1 and pg.locator(".pk-ask").bounding_box()["y"] >= 0, f"[ours] the field goes up once and stays there, letter after letter {tops}")
    # (an iPhone's own Chinese keyboard spells "qt" with a narrow space in it until a word is chosen)
    pg.locator(".pk-field input").fill("q\u2006t")
    ok(until(lambda: pg.locator(".pk-row strong").first.inner_text() == "晴天" and pg.locator(".pk-apple").count() == 0, 4000) is not None, "[ours] q t, as an iPhone's Chinese keyboard writes it, is 晴天 too")
    pg.context.close()
    # (whose song it was is no question about 1号 and 2号)
    pg = open_shelf(browser, "ours", players=[{"id": f"s{i}", "name": f"{i + 1}号"} for i in range(3)])
    pg.locator(".crate-pick").first.dispatch_event("click")
    until(lambda: pg.locator(".shf-theme").count() == 1, 4000)
    main_button(pg).click()
    until(lambda: pg.locator("button.ga-name").count() == 1, 4000)
    pg.locator("button.ga-name").click()
    pg.keyboard.type("小雨")
    pg.keyboard.press("Enter")
    ok(until(lambda: "小雨" in main_button(pg).inner_text(), 2000) is not None, "[ours] a number writes its name as the phone reaches it")
    pg.context.close()
    pg = open_shelf(browser, "ours", players=CREW)
    asked = apple_has_it(pg.context)
    pg.locator(".crate-pick").first.click()
    until(lambda: pg.locator(".shf-theme").count() == 1, 4000)
    ok("一人一首" in pg.locator(".sl.is-now").inner_text(), "[ours] four: it stands on the left of the first record")
    question = pg.locator(".shf-theme > span").inner_text()
    pg.locator(".shf-theme").click()
    ok(until(lambda: pg.locator(".shf-theme > span").inner_text() != question, 2000) is not None, f"[ours] another question than {question}")
    main_button(pg).click()
    ok(until(lambda: "手机交给" in pg.locator(".ga").inner_text(), 4000) is not None, "[ours] the phone goes round")
    songs = []
    for i, words in enumerate(["qt", "泡沫", MADE_UP]):
        main_button(pg).click()
        songs.append(find_and_put(pg, words, ".tb-acts", first=[None, "泡沫", MADE_UP][i]))
        ok(until(lambda: pg.locator(".ga").count() == 1, 4000) is not None and songs[-1] not in pg.locator(".game-body").inner_text(), f"[ours] {songs[-1]} is in, and the next one isn't told")
        if i == 1:
            pg.reload(wait_until="networkidle")
            until(lambda: pg.locator(".resume, .tb-acts, .game-actions").count() > 0, 8000)
            go_on_with = pg.get_by_role("button", name=re.compile("继续|接着"))
            if go_on_with.count():
                go_on_with.first.click()
            ok(until(lambda: CREW[2]["name"] in pg.locator(".ga").inner_text(), 6000) is not None, "[ours] a reload: it's still the third one's turn")
    ok(songs[0] == "晴天" and songs[2] == MADE_UP and len(asked) == 1, f"[ours] qt is 晴天, and Apple was asked once, for the one that isn't ours ({songs}, {len(asked)})")
    main_button(pg).click()
    until(lambda: pg.locator(".pk-field").count() == 1, 4000)
    pg.locator(".tb-acts .btn-ghost").click()
    ok(until(lambda: "收齐了" in pg.locator(".ga-ask").inner_text(), 4000) is not None and pg.locator(".tb-acts .btn").count() == 2, "[ours] the fourth sits it out: three songs, or round again")
    shot(pg, "ours-ready")
    main_button(pg).click()
    seen = []
    for n in range(3):
        step(pg, "play", 25000)
        pg.wait_for_timeout(500)
        t = kept(pg)["tracks"][kept(pg)["table"]["round"]]
        seen.append(t["t"])
        by = [CREW.index(next(c for c in CREW if c["id"] == p)) for p in t["from"]]
        others = [i for i in range(4) if i not in by]
        score = lambda i: int(pg.locator(".bz-score").nth(i).inner_text().split("\n")[0].rstrip("分"))
        if n == 0:
            pg.locator(".bz-pad").nth(by[0]).dispatch_event("pointerdown")
            ok(until(lambda: "就是你放的" in pg.locator(".tb-line").inner_text(), 2000) is not None and pg.locator(".fo-one").count() == 0, "[ours] a slap on one's own song: caught, and nobody sees the titles")
            until(lambda: pg.locator(".stamp-layer").count() == 1, 4000)
            clear_stamps([pg])
            step(pg, "play", 6000)
            pg.wait_for_timeout(400)
        if n == 1:
            pg.locator(".tb-hold").dispatch_event("pointerdown")
            step(pg, "reveal", 4000)
            ok(until(lambda: CREW[by[0]]["name"] in pg.locator(".tb-line").inner_text(), 4000) is not None, "[ours] nobody knows it: whose it was is told at once")
            ok(until(lambda: pg.locator(".stamp-layer").count() == 1 and CREW[by[0]]["name"] in pg.locator(".stamp-layer").inner_text(), 5000) is not None, "[ours] and it's on whoever brought it")
            clear_stamps([pg])
        else:
            pg.locator(".bz-pad").nth(others[0]).dispatch_event("pointerdown")
            step(pg, "answer", 3000)
            pg.wait_for_timeout(600)
            pg.locator(".fo-one").nth(right_at(pg)).click()
            step(pg, "reveal", 4000)
            if n == 0:
                ok(until(lambda: "早就露馅了" in pg.locator(".tb-line").inner_text(), 4000) is not None, "[ours] they gave it away already: nothing left to guess")
            else:
                ok(until(lambda: "谁放的" in pg.locator(".tb-line").inner_text(), 4000) is not None and pg.locator(".bl-peek.is-who").count() == 1, "[ours] right: whose is it? Someone looks out from behind the cover")
                ok(pg.locator(".bz-pad").nth(others[0]).is_disabled(), "[ours] and it isn't theirs")
                was = score(others[0])
                pg.locator(".bz-pad").nth(by[0]).dispatch_event("pointerdown")
                ok(until(lambda: score(others[0]) == was + 1, 3000) is not None and pg.locator(".bl-peek.is-out").count() == 1, "[ours] seen: a point for that, and out they come")
                shot(pg, "ours-told")
        until(lambda: pg.locator(".tb-next:not([disabled])").count() == 1, 6000)
        pg.locator(".tb-next").click()
    ok(sorted(seen) == sorted(songs), f"[ours] everyone's song played, once ({seen})")
    until(lambda: pg.locator(".fin").count() == 1, 8000)
    pg.wait_for_timeout(3600)
    clear_stamps([pg])
    rows = pg.locator(".fin-songs li").all_inner_texts()
    ok(len(rows) == 3 and all(any(c["name"] in r for c in CREW[:3]) for r in rows), f"[ours] the last screen says whose each was ({rows})")
    shot(pg, "ours-end")
    errs = [e for e in errors_of([pg]) if "404" not in e[1]]
    ok(not errs, f"[ours] no console or page errors {errs[:4]}")
    pg.context.close()


def ours_net(browser):
    host, guests = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    for g in everyone:
        apple_has_it(g.context)
    code = room(host)["code"]
    tv = phone(browser, "TV")
    tv.set_viewport_size({"width": 1280, "height": 720})
    tv.goto(BASE + f"tv/{code}", wait_until="networkidle")
    start_tune(host, everyone)
    host.locator(".crate-pick").first.click()
    ok(until(lambda: view(guests[0])["ours"] is not None and "一人一首" in guests[0].locator(".sl.is-now").inner_text(), 5000) is not None, "[ours net] the table sees it come up")
    ok(view(host)["ours"]["each"] == 2, "[ours net] two each, there being three")
    set_how(host, "^1$")
    ok(until(lambda: view(guests[1])["ours"]["each"] == 1, 3000) is not None, "[ours net] one each, the host says")
    host.locator(".nt-acts .btn-primary").click()
    ok(until(lambda: all(g.locator(".pk-field").count() == 1 for g in everyone), 8000) is not None and "单曲循环" in tv.locator(".tvt-gather").inner_text(), "[ours net] everyone finds a song on their own phone, and the TV has the question")
    ids, titles = {}, {}
    for g, words in zip(everyone, ["qt", "泡沫", MADE_UP]):
        titles[g._name] = find_and_put(g, words, ".nt-acts", first=[None, "泡沫", MADE_UP][len(titles)])
        until(lambda: len(view(g)["ours"]["mine"]) == 1, 4000)
        ids[g._name] = view(g)["ours"]["mine"][0]["id"]
        ok(all(str(ids[g._name]) not in json.dumps(view(x)) for x in everyone if x is not g) and g.locator(".ga").count() == 1, f"[ours net] {titles[g._name]}: only {g._name}'s phone knows")
        ok(titles[g._name] not in g.locator(".net-body").inner_text(), "[ours net] and it doesn't lie there for anyone to read")
    # a change of mind
    guests[0].locator(".ga-mine .hw-pill").first.click()
    titles["Mia"] = find_and_put(guests[0], "孤勇者", ".nt-acts", first="孤勇者")
    ok(until(lambda: view(guests[0])["ours"]["mine"][0]["id"] != ids["Mia"] and sum(view(host)["ours"]["count"].values()) == 3, 4000) is not None, "[ours net] another in its place")
    ok(until(lambda: tv.locator(".tvx-say.is-in").count() == 3, 5000) is not None, "[ours net] the TV ticks them off")
    shot(host, "ours-net-in")
    host.locator(".nt-acts .btn-primary").click()
    # (the host's name is one the site made up)
    called = {g._name: next(x["name"] for x in room(host)["seats"] if x["id"] == me(g)) for g in everyone}
    for n in range(3):
        titles_up(everyone)
        v = view(host)
        own = next(g for g in everyone if view(g)["ours"]["isMine"])
        rest = [g for g in everyone if g is not own]
        right = next(i for i in ids_of(v) if [c["t"] for c in v["choices"]][ids_of(v).index(i)] == titles[own._name])
        ok("你放的" in own.locator(".tb-line").inner_text() and all("你放的" not in g.locator(".tb-line").inner_text() for g in rest) and '"by"' not in json.dumps(view(rest[0])["ours"]), f"[ours net] song {n + 1}: only {own._name} is told whose it is")
        was_at = dict(v["scores"])
        if n < 2:
            own.locator(".fo-one").nth(ids_of(v).index(right)).click()
            until(lambda: view(own)["mine"] is not None, 3000)
        for g in rest:
            g.locator(".fo-one").nth(ids_of(v).index(right if n != 1 else next(i for i in ids_of(v) if i != right))).click()
        until(lambda: all(view(g)["phase"] == "reveal" for g in everyone), 5000)
        ok(me(own) not in view(host)["right"] and view(host)["scores"].get(me(own), 0) == was_at.get(me(own), 0), f"[ours net] song {n + 1}: whoever brought it can't win it")
        ok(until(lambda: all(g.locator(".bz.is-plain.is-live .bz-pad").count() == 2 for g in rest) and own.locator(".nt-mum").count() == 1, 6000) is not None, f"[ours net] song {n + 1}: whose was it? On every phone but theirs")
        shown = [g.locator(".nt-one b").all_inner_texts() for g in rest]
        ok(shown[0] == shown[1] and tv.locator(".tvx-say").count() == 0, f"[ours net] and nobody's points give it away ({shown[0]})")
        before = dict(view(host)["scores"])
        names = lambda g: [x["name"] for x in room(g)["seats"] if x["id"] != me(g)]
        owner = called[own._name]
        for k, g in enumerate(rest):
            aim = owner if (n == 0 and k == 0) else next(x for x in names(g) if x != owner)
            g.locator(".bz.is-plain .bz-pad").nth(names(g).index(aim)).dispatch_event("pointerdown")
        ok(until(lambda: all(owner in g.locator(".tb-line").inner_text() for g in rest), 4000) is not None and until(lambda: owner in tv.locator(".tvt-side").inner_text(), 4000) is not None, f"[ours net] song {n + 1}: told, on the phones and the TV")
        gain = me(rest[0]) if n == 0 else me(own)
        ok(view(host)["scores"].get(gain, 0) == before.get(gain, 0) + 1, f"[ours net] song {n + 1}: a point for {'seeing it' if n == 0 else 'hiding it'}")
        ok(until(lambda: host.locator(".tb[data-told]").count() == 1, 5000) is not None and own.locator(".nt-one.is-me .nt-tag").count() == (0 if n == 0 else 1), f"[ours net] song {n + 1}: everyone comes forward with what it brought them")
        shot(own, f"ours-net-told-{n}")
        go_on(host)
    ok(until(lambda: all(g.locator(".fin-songs li").count() == 3 for g in everyone), 9000) is not None, "[ours net] the last screen, on every phone")
    ok(until(lambda: all(n in tv.locator(".tvt-songs").inner_text() for n in ("Mia", "Jay")), 5000) is not None, "[ours net] and on the TV, whose each was")
    until(lambda: host.locator(".stamp-layer").count() > 0, 5000)  # (last place's stamp comes 3.6 s after the game's end; a draw has none)
    clear_stamps(everyone)
    first = view(host)["ours"]["theme"]
    host.locator(".nt-acts .btn-primary").click()
    ok(until(lambda: view(host)["phase"] == "ready" and view(host)["ours"]["theme"] != first, 5000) is not None, "[ours net] again: another question by itself")
    errs = [e for e in errors_of(everyone + [tv]) if "404" not in e[1]]
    ok(not errs, f"[ours net] no console or page errors {errs[:4]}")
    for g in everyone + [tv]:
        g.context.close()


ALL = {
    "solo": [lambda b: solo(b, False), lambda b: solo(b, True)],
    "people": [people],
    "race": [race],
    "reach": [reach],
    "iphone": [iphone, iphone_ours, iphone_net],
    "online": [online],
    "buzz": [buzz],
    "stress": [stress],
    "levels": [levels],
    "snap": [snap],
    "specials": [specials],
    "challenge": [challenge, challenge_online],
    "daily": [daily],
    "tongues": [tongues],
    "own": [own_one, own],
    "ours": [ours_one, ours_net],
    "offline": [offline, stalled],
}


def main():
    print(f"{BASE}  rounds {ROUNDS}  out {OUT}", flush=True)
    with sync_playwright() as p:
        for name, parts in ALL.items():
            if name not in ONLY:
                continue
            for part in parts:
                b = browser_of(p)
                part(b)
                b.close()
    print(f"\n{len(fails)} failure(s)" if fails else "\nall passed", flush=True)
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
