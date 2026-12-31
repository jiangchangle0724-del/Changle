"""一本正经 · In All Seriousness on one phone: whole rounds at phone size, a screenshot of every step, and the
rules the screen must keep.

usage: python3 scripts/straightface_check.py [base_url] [out_dir]
The site must be running (npm run dev -- --port 5173); the rooms server is not needed.

Chinese at 393x852 with five people, English at 375x667, sideways with four, and nine people. Each time:
a dictionary opens only while the button is held and everyone waits the same before passing the phone on;
the meaning is nowhere else before the books have opened; the judge drags the question mark onto a face
and cannot pick that one; the gavel, the show, the drinks, the bluffer's pick; whoever pointed right taps
their face; the next round is dealt at once; the end is tonight's dictionary and its picture. Then: a game
left halfway comes back where it was; a table with its own penalty never reads about drinking; the card's
numbers; flagging a card. No page is wider than the phone, nothing to press is smaller than 44, no errors.
"""
import base64, json, os, re, sys, time
from playwright.sync_api import sync_playwright

BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:5173"
OUT = sys.argv[2] if len(sys.argv) > 2 else "local-shots/straightface"
os.makedirs(OUT, exist_ok=True)
NAMES = ["Steve", "小雨", "Kevin", "阿强", "Amy", "老王", "Ben", "小林", "Dan"]
HERE = os.path.dirname(os.path.abspath(__file__))
BANK = open(os.path.join(HERE, "..", "src", "data", "straightface.ts"), encoding="utf-8").read()
CARD_IDS = re.findall(r'^    id: "([^"]+)"', BANK, re.M)
MEANINGS = {m[0]: (json.loads(m[1]), json.loads(m[2])) for m in re.findall(r'^    id: "([^"]+)".*?^    definition: \{\s*zh: ("(?:[^"\\]|\\.)*"),\s*en: ("(?:[^"\\]|\\.)*"),?\s*\}', BANK, re.M | re.S)}
fails = []

MEASURE = """() => { const small = [];
  for (const e of document.querySelectorAll('.game-screen button, .game-screen a')) { const r = e.getBoundingClientRect(); if (r.width && r.height && getComputedStyle(e).visibility !== 'hidden' && (r.width < 43.5 || r.height < 43.5)) small.push((e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 20) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
  return { wide: Math.max(document.documentElement.scrollWidth, window.innerWidth) - document.documentElement.clientWidth, small }; }"""


def check(cond, msg):
    if not cond:
        fails.append(msg)
    print(("ok   " if cond else "FAIL ") + msg, flush=True)


class Game:
    """One phone, and what a table does with it."""

    def __init__(self, browser, tag, lang, n, size, **settings):
        self.tag, self.zh, self.n, self.k = tag, lang == "zh", n, 0
        ctx = browser.new_context(viewport={"width": size[0], "height": size[1]}, device_scale_factor=2, has_touch=True, is_mobile=True, locale="zh-CN" if self.zh else "en-CA")
        self.pg = pg = ctx.new_page()
        s = {"lang": lang, "sound": False, "music": False, "customPenalty": "", "players": [{"id": f"p{i}", "name": x} for i, x in enumerate(NAMES[:n])]}
        s.update(settings)
        pg.add_init_script("if (!localStorage.getItem('lazysusan.settings.v1')) localStorage.setItem('lazysusan.settings.v1', %s); sessionStorage.setItem('lazysusan.entered', '1');" % json.dumps(json.dumps(s)))
        self.errs, self.sent = [], []
        pg.on("pageerror", lambda e: self.errs.append(str(e)))
        pg.on("console", lambda m: self.errs.append(m.text) if m.type == "error" else None)

        # what the game tells the server (a round's outcome, a flagged card) is answered here, and every card has numbers
        def server(route):
            r = route.request
            if r.method == "POST":
                self.sent.append((r.url.split("/api")[-1], json.loads(r.post_data or "{}")))
                body = {"ok": True}
            else:
                body = {"cards": {c: [20, 7] for c in CARD_IDS}}
            route.fulfill(status=200, content_type="application/json", body=json.dumps(body), headers={"access-control-allow-origin": "*"})

        pg.route(re.compile(r".*/api/sf/(stats|round|report)"), server)
        pg.goto(BASE + "/g/in-all-seriousness/play", wait_until="networkidle")
        pg.wait_for_selector(".game-toy", timeout=15000)
        pg.wait_for_timeout(900)

    def snap(self, name, wait=0):
        pg = self.pg
        pg.wait_for_timeout(wait)
        self.k += 1
        pg.screenshot(path=os.path.join(OUT, f"{self.tag}-{self.k:02d}-{name}.png"))
        m = pg.evaluate(MEASURE)
        if m["wide"] > 0 or m["small"]:
            check(False, f"[{self.tag}] {name}: as wide as the phone, nothing smaller than a thumb ({m})")

    def text(self):
        # (without the marks that say where a line of Chinese may end: Words.tsx)
        return self.pg.evaluate("() => document.body.innerText.replace(/[\\u200b\\u2060]/g, '')")

    def main(self):
        """The main button, as soon as it can be pressed."""
        b = self.pg.locator(".game-actions .btn-primary:not(.peek-grip)").last
        b.wait_for(state="visible", timeout=20000)
        for _ in range(150):
            if b.is_enabled():
                break
            self.pg.wait_for_timeout(100)
        b.click()

    def phase(self):
        return self.pg.locator(".sf-phase").last.get_attribute("data-phase")

    def until(self, phase, ms=20000):
        end = time.time() + ms / 1000
        while time.time() < end:
            if self.phase() == phase:
                return True
            self.pg.wait_for_timeout(80)
        return False

    def look(self, i, shots):
        """One dictionary: held open, read, let go. Says whether it was the honest one's, and what it said."""
        pg = self.pg
        b = pg.locator(".peek-grip").bounding_box()
        pg.mouse.move(b["x"] + b["width"] * 0.7, b["y"] + b["height"] / 2)
        pg.mouse.down()
        pg.wait_for_selector(".part", timeout=4000)
        pg.wait_for_timeout(700)
        part, said = pg.locator(".part").get_attribute("data-part"), re.sub("[\u200b\u2060]", "", pg.locator(".part").inner_text())
        cut = pg.evaluate("() => { const e = document.querySelector('.part'); return e.scrollHeight - e.clientHeight; }")
        if shots:
            self.snap(f"held-{part}")
        pg.mouse.up()
        pg.wait_for_timeout(450)
        gone = pg.locator(".part").count() == 0
        check(gone and cut <= 1, f"[{self.tag}] dictionary {i + 1}: all of the page to read ({cut}), gone on letting go")
        return part, said

    def round(self, shots=True, tag=True, gavel=None, first=False):
        """A round from the word going up to what it meant. `gavel`: 'right' or 'wrong', or whoever is first."""
        pg, at = self.pg, f"[{self.tag}]"
        check(self.until("word"), f"{at} the word goes up")
        self.snap("word", 1300) if shots else None
        self.main()
        self.until("peek")
        self.snap("shut", 700) if shots else pg.wait_for_timeout(650)
        parts, waits = [], []
        for i in range(self.n - 1):
            # (the plate says "Steve’s" in English)
            book = pg.locator(".dict-title b").last.inner_text().removesuffix("’s")
            t0 = time.time()
            part, said = self.look(i, shots and part_new(parts, "?"))
            parts.append((book, part, said))
            for _ in range(150):
                if pg.locator(".game-actions .btn-primary:not([disabled])").count():
                    break
                pg.wait_for_timeout(60)
            waits.append(time.time() - t0)
            self.main()
            pg.wait_for_timeout(560)
        honest = [p for p in parts if p[1] == "honest"]
        check(len(honest) == 1 and len({p[0] for p in parts}) == self.n - 1, f"{at} everyone but the judge had their own dictionary, one of them printed ({[p[:2] for p in parts]})")
        check(max(waits) - min(waits) < 1.6, f"{at} everyone waited about as long before passing it on, so nobody could tell ({[round(w, 1) for w in waits]})")
        who = honest[0][0]
        self.meaning = next((m[0 if self.zh else 1] for m in MEANINGS.values() if m[0 if self.zh else 1] in honest[0][2]), None)
        check(self.meaning is not None, f"{at} the printed one says what the card says")
        check(self.until("back"), f"{at} back to the judge")
        self.snap("back", 500) if shots else None
        self.main()
        self.until("talk")
        self.snap("talk", 800) if shots else pg.wait_for_timeout(600)
        order = [e.inner_text() for e in pg.locator(".speakers-name").all()]
        tagged = None
        if tag and len(order) > 2:
            # the question mark, dragged onto somebody who isn't the honest one
            tagged = next(i for i, x in enumerate(order) if x != who)
            a, f = pg.locator(".tag-tool").bounding_box(), pg.locator(".speakers [data-who]").nth(tagged).bounding_box()
            x, y, tx, ty = a["x"] + a["width"] / 2, a["y"] + a["height"] / 2, f["x"] + f["width"] / 2, f["y"] + 26
            pg.mouse.move(x, y)
            pg.mouse.down()
            for k in range(1, 13):
                pg.mouse.move(x + (tx - x) * k / 12, y + (ty - y) * k / 12)
                pg.wait_for_timeout(16)
            pg.mouse.up()
            pg.wait_for_timeout(450)
            check(pg.locator(".speakers li.is-tagged").count() == 1 and pg.locator(".speakers li").nth(tagged).get_attribute("class").count("is-tagged"), f"{at} the question mark is on {order[tagged]}")
            self.snap("tagged") if shots else None
        q = pg.locator(".ask-card span").last.inner_text()
        pg.locator(".ask-card").last.click()
        pg.wait_for_timeout(400)
        check(pg.locator(".ask-card span").last.inner_text() != q, f"{at} another question for the judge")
        for _ in order:
            check(self.meaning not in self.text(), f"{at} the meaning is on no screen while they talk") if _ == order[0] else None
            self.main()
            pg.wait_for_timeout(420)
        if len(order) > 2:
            check(pg.locator(".countin").count() == 1, f"{at} three, two, one: everyone points")
            self.snap("count") if shots else None
            pg.wait_for_selector(".countin.is-go", timeout=6000)
            self.snap("point", 550) if shots else None
            pg.locator(".countin").click()
        check(self.until("accuse"), f"{at} the judge decides")
        if tagged is not None:
            check(pg.locator(".who").nth(tagged).is_disabled(), f"{at} not the one with the question mark on")
        wrong = next((x for i, x in enumerate(order) if x != who and i != tagged), None)
        target = who if gavel == "right" or not wrong else wrong
        pg.locator(".who", has=pg.locator(".who-name", has_text=re.compile("^" + re.escape(target) + "$"))).click()
        self.snap("decide", 300) if shots else None
        self.main()
        pg.wait_for_selector(".gavel", timeout=3000)
        self.snap("gavel", 430) if shots else None
        check(self.until("show"), f"{at} the gavel comes down, the books come out")
        # (asked in one go: with three at the table the show may be over by the last picture)
        early = "(m) => (document.querySelector('.sf-phase')?.dataset.phase ?? '').startsWith('show') && document.body.innerText.replace(/[\\u200b\\u2060]/g, '').includes(m)"
        told = pg.evaluate(early, self.meaning)
        if shots:
            # the book the judge named fills the screen, all of it on the screen, the line over it (in one go: it moves on)
            pg.wait_for_selector(".show-book.is-up", timeout=9000)
            pg.wait_for_timeout(650)
            hero = pg.evaluate("""() => { const b = document.querySelector('.show-book.is-up .show-hold')?.getBoundingClientRect(), l = document.querySelector('.show-line').getBoundingClientRect(); return b && { share: Math.round(100 * b.height / innerHeight), in: b.top >= l.bottom - 12 && b.bottom <= innerHeight + 4 && b.left >= -2 && b.right <= innerWidth + 2 }; }""")
            check(hero and hero["in"] and hero["share"] >= 44, f"{at} the book the judge named fills the stage ({hero})")
        for k in range(4 if shots else 0):
            self.snap(f"show-{k + 1}", 1150)
            told = told or pg.evaluate(early, self.meaning)
        check(not told, f"{at} the books open before anyone reads what it means")
        # the drinks, one after another, and the bluffer who fooled the judge picks somebody
        drinks, picked = [], False
        end = time.time() + 30
        while time.time() < end and self.phase() != "result":
            if pg.locator(".stamp-layer").count():
                pg.wait_for_timeout(700)
                drinks.append(pg.locator(".stamp-layer").inner_text())
                check(pg.locator(".sf-stamp-art").count() == 1, f"{at} the stamp shows who takes it")
                self.snap("stamp") if shots else None
                pg.locator(".stamp-layer button").last.click()
                pg.wait_for_timeout(350)
            elif self.phase() == "pick":
                picked = True
                self.snap("pick", 500) if shots else None
                pg.locator(".who").first.click()
            pg.wait_for_timeout(120)
        fooled = target != who
        check(self.phase() == "result" and picked == fooled, f"{at} {'the judge was fooled, and the bluffer picked somebody' if fooled else 'the judge was right'} ({len(drinks)} penalties)")
        self.snap("result", 1900) if shots else pg.wait_for_timeout(400)
        check(self.meaning in self.text(), f"{at} and now what it means")
        rows = pg.locator(".standings li").count()
        check(rows == self.n and pg.locator(".is-honest .worn-on").count() == 1 and pg.locator(".is-judge .worn-on").count() == 1, f"{at} everyone's score, in what they had on")
        self.drinks = drinks
        return {"honest": who, "order": order, "tagged": tagged}

    def done(self):
        real = [e for e in self.errs if "favicon" not in e and "ResizeObserver" not in e]
        check(not real, f"[{self.tag}] no errors ({real[:2]})")
        self.pg.context.close()


def part_new(parts, _):
    """A screenshot of the first of each part only."""
    return len({p[1] for p in parts}) < 2


def zh(b):
    g = Game(b, "zh", "zh", 5, (393, 852))
    pg = g.pg
    g.snap("start")
    pg.locator(".game-setup").click()
    g.snap("settings", 700)
    pg.locator(".game-setup-done .btn").click()
    pg.wait_for_timeout(450)
    g.main()
    r = g.round(gavel="wrong")
    # whoever pointed at the honest one taps their own face
    face = pg.locator(".standings button").first
    before = face.inner_text()
    face.click()
    pg.wait_for_timeout(300)
    check(face.get_attribute("aria-pressed") == "true" and face.inner_text() != before, "[zh] pointed right: +1 on their own face")
    face.click()
    pg.wait_for_timeout(200)
    check(face.inner_text() == before, "[zh] and back again")
    check("出场 20 次" in g.text(), "[zh] how the card has played here")
    # flag the card
    pg.locator(".sf-report-link").click()
    pg.wait_for_timeout(600)
    pg.locator(".sf-reason").nth(1).click()
    pg.locator(".sf-report textarea").fill("本机检查")
    pg.locator(".sf-report .btn-primary").click()
    pg.wait_for_timeout(500)
    check("收到了" in g.text(), "[zh] the card is flagged, thanks")
    pg.locator(".sf-report .btn-primary").click()
    pg.wait_for_timeout(500)
    rounds = [x for x in g.sent if x[0] == "/sf/round"]
    check(len(rounds) == 1 and rounds[0][1].get("players") == 5 and rounds[0][1].get("fooled") in (True, 1), f"[zh] the round was counted once ({rounds})")
    # the next round is dealt at once; put the phone down in the middle of it and come back
    g.main()
    check(g.until("word"), "[zh] straight on to the next word")
    pg.wait_for_timeout(700)
    g.main()
    g.until("peek")
    pg.wait_for_timeout(700)
    g.look(0, False)
    g.main()
    pg.wait_for_timeout(500)
    book = pg.locator(".dict-title b").last.inner_text()
    pg.reload(wait_until="networkidle")
    pg.wait_for_timeout(900)
    g.snap("came-back")
    pg.get_by_role("button", name="继续这局").click()
    check(g.until("peek", 6000) and pg.locator(".dict-title b").last.inner_text() == book, f"[zh] left halfway, it comes back to the same dictionary ({book})")
    pg.wait_for_timeout(700)
    for i in range(3):
        g.look(i + 1, False)
        g.main()
        pg.wait_for_timeout(560)
    g.until("back")
    g.main()
    for _ in range(4):
        pg.wait_for_timeout(420)
        g.main()
    pg.wait_for_timeout(300)
    pg.locator(".countin").click()
    pg.locator(".countin").click()
    g.until("accuse")
    pg.locator(".who").first.click()
    g.main()
    g.until("show")
    pg.wait_for_timeout(500)
    pg.locator(".show").click()  # a tap shows the rest at once
    for _ in range(40):
        if g.phase() == "result":
            break
        if pg.locator(".stamp-layer button").count():
            pg.wait_for_timeout(500)
            pg.locator(".stamp-layer button").last.click()
        elif g.phase() == "pick":
            pg.locator(".who").first.click()
        pg.wait_for_timeout(300)
    check(g.phase() == "result", "[zh] a tap skips the rest of the show")
    # enough for tonight
    pg.locator(".sf-stop").click()
    check(g.until("night"), "[zh] stopped here: tonight's dictionary")
    g.snap("night", 1500)
    check(pg.locator(".sf-night-deck > li").count() == 7, "[zh] five people and two words in it")
    check(pg.locator(".sf-night-next").is_visible() and pg.locator(".sf-night-next .ui-art").count() == 1, f"[zh] and the way to another game ({pg.locator('.sf-night-next').inner_text()!r})")
    pg.locator(".sf-night-tabs button").nth(1).click()
    g.snap("night-words", 900)
    # (drawn while they were looking: it is there as the sheet comes up, whatever has happened to the signal, or to the site)
    pg.wait_for_timeout(2600)
    pg.route(re.compile("picture"), lambda r: r.abort())
    pg.locator(".game-actions .btn-quiet").click()
    pg.wait_for_timeout(400)
    check(pg.locator(".sf-share-img").count() == 1, "[zh] tonight's picture is there at once")
    pg.wait_for_selector(".sf-share-img", timeout=20000)
    size = pg.evaluate("[document.querySelector('.sf-share-img').naturalWidth, document.querySelector('.sf-share-img').naturalHeight]")
    check(size[0] == 1080 and size[1] >= 1440, f"[zh] the picture ({size})")
    with open(os.path.join(OUT, "zh-picture.jpg"), "wb") as f:
        f.write(base64.b64decode(pg.evaluate("document.querySelector('.sf-share-img').src").split(",", 1)[1]))
    g.snap("picture", 400)
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(500)
    g.main()
    pg.wait_for_selector(".game-toy", timeout=5000)
    check(True, "[zh] play again: back at the start")
    g.done()


def others(b):
    g = Game(b, "en", "en", 5, (375, 667))
    g.snap("start")
    g.main()
    g.round(gavel="right")
    g.pg.locator(".sf-stop").click()
    g.until("night")
    g.snap("night", 1500)
    g.done()

    g = Game(b, "side", "zh", 4, (852, 393), customPenalty="做十个深蹲")
    g.snap("start")
    g.main()
    g.round(gavel="wrong")
    # (the round's own word may well be about drinking: 酒泉)
    said = " ".join(g.drinks) + g.pg.evaluate("() => { const all = document.querySelector('.app').cloneNode(true); all.querySelectorAll('.entry, .wordline').forEach((x) => x.remove()); return all.textContent; }")
    slip = re.search(r".{0,8}[喝酒].{0,8}", said)
    check(g.drinks and all("深蹲" in d for d in g.drinks) and not slip, f"[side] the table's own penalty, nothing about drinking ({len(g.drinks)}, {slip and slip.group(0)})")
    g.done()

    g = Game(b, "nine", "zh", 9, (393, 852))
    g.snap("start")
    check("5 轮" in g.text(), "[nine] a big table starts on five rounds")
    g.main()
    g.round(gavel="wrong")
    g.done()

    g = Game(b, "three", "en", 3, (393, 852))
    g.main()
    g.round(gavel="right", tag=False)
    check(g.pg.locator(".standings button").count() == 0, "[three] nobody points at a table of three")
    g.done()


def main():
    with sync_playwright() as p:
        b = p.chromium.launch()
        zh(b)
        others(b)
        b.close()
    print("\nall good" if not fails else f"\n{len(fails)} failure(s): " + "; ".join(fails[:6]))
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
