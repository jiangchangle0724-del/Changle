"""
许愿罐 on a phone, start to finish. Runs against the local site and rooms server, with the stand-in mailbox:

  worker/.dev.vars: DEV_SHOW_CODES=1, MASTER_EMAIL=master@example.test, ADMIN_EMAILS=master@example.test,
                    DEV_MAIL_URL=http://127.0.0.1:8791/emails
  node scripts/fake_mail.mjs

  - a tap brings a star out, its paper opens, the address becomes that wish's own; lit, put back,
    carried off by a finger (it comes back) and thrown into the jar
  - writing one: what the site has already, what someone wished before, no contact details, then the
    paper folds itself up and lands in the jar
  - 做好了告诉我, signed out: signing in puts this phone's wishes on the account and asks for the mail
  - the owner lets a held one out, marks it being built, says what it became: the wisher's phone shows
    the news with the reward, one mail goes out, and once closed the news doesn't come again
  - a link to one wish; one that's gone; taking your own back out; signing in later
  - with reduced motion, without WebGL, in English, with the network gone

  python3 scripts/wish_check.py [base_url] [api_url] [out_dir]
"""
import json
import os
import random
import string
import sys
import urllib.error
import urllib.request

from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5173").rstrip("/")
API = (sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:8787").rstrip("/") + "/api"
OUT = sys.argv[3] if len(sys.argv) > 3 else "/tmp/wish-shots"
MAILS = "http://127.0.0.1:8791"
MASTER = "master@example.test"
# (a computer without a graphics chip can still draw the jar)
GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
os.makedirs(OUT, exist_ok=True)

fails: list[str] = []
errors: list[str] = []
passed = 0


def check(ok, what):
    global passed
    print(("PASS " if ok else "FAIL ") + what)
    if ok:
        passed += 1
    else:
        fails.append(what)
    return ok


def call(method, path, token="", body=None, device="", base=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request((base or API) + path, data=data, method=method)
    req.add_header("Origin", BASE)
    if data is not None:
        req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    if device:
        req.add_header("X-Device", device)
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read() or b"{}")
        except Exception:
            return e.code, {}


def account(email, name):
    """An account's session, over the API (made on the spot if there is none). Kept for the next run: only so many codes go out in an hour."""
    kept = f"{OUT}/session-{email}.txt"
    if os.path.exists(kept):
        tok = open(kept).read()
        if call("GET", "/me", tok)[0] == 200:
            return tok
    _, d = call("POST", "/auth/code", body={"email": email, "lang": "zh", "v": 2})
    _, r = call("POST", "/auth/verify", body={"email": email, "code": d.get("dev"), "ask": d.get("ask")})
    if r.get("ticket"):
        _, r = call("POST", "/auth/signup", body={"ticket": r["ticket"], "name": name, "phone": f"+1 604 555 01{random.randint(10, 99)}", "city": "Vancouver", "gender": "private", "bio": "", "ac": 2, "adult": True})
    assert r.get("token"), f"no session for {email}: {d} {r}"
    open(kept, "w").write(r["token"])
    return r["token"]


def phone(browser, token="", locale="zh-CN", reduced=False, height=664):
    """A phone's browser (its visits aren't counted), signed in if it has a session."""
    ctx = browser.new_context(viewport={"width": 390, "height": height}, device_scale_factor=2, is_mobile=True, has_touch=True, color_scheme="dark", locale=locale, reduced_motion="reduce" if reduced else "no-preference")
    ctx.route("**/{cdn-cgi/rum,beacon.min.js}*", lambda r: r.abort())
    if token:
        ctx.add_init_script(f"try {{ localStorage.getItem('changle.session') ?? localStorage.setItem('changle.session', {json.dumps(token)}) }} catch {{}}")
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(f"pageerror {e}"))
    page.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and errors.append(f"console {m.text[:300]}"))
    return ctx, page


def shot(page, name):
    page.screenshot(path=f"{OUT}/{name}.png")


def open_jar(page, path="/wish"):
    page.goto(BASE + path)
    page.wait_for_selector(".wish-row:not(.is-blank)", timeout=15000)
    page.wait_for_timeout(2600)


def where(page):
    return page.evaluate("location.pathname")


def row(page, words):
    return page.locator(f".wish-row:has-text('{words}')").first


def finger(ctx, page):
    cdp = ctx.new_cdp_session(page)
    return lambda kind, x=0, y=0: cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [] if kind == "touchEnd" else [{"x": x, "y": y}]})


def main():
    tag = "".join(random.choice(string.ascii_lowercase) for _ in range(6))
    call("GET", "/reset", base=MAILS)
    owner_tok = account(MASTER, "Steve")
    with sync_playwright() as p:
        browser = p.chromium.launch(args=GL)

        # ---- a star out of the jar ----
        ctx, v = phone(browser)
        open_jar(v)
        check(v.title().startswith("许愿罐"), "the page has its own name")
        check(v.locator(".jar.is-plain").count() == 0 and v.locator("canvas.jar-stars").count() == 1, "the jar is drawn live")
        v.locator(".jar-glass").tap(position={"x": 60, "y": 60})
        v.wait_for_selector(".slip-flat .slip-face", timeout=5000)
        v.wait_for_timeout(900)
        first = where(v)
        said = v.locator(".slip-flat .slip-text").inner_text()
        check(first.startswith("/wish/") and len(said) > 3, f"a tap brings a star out, and its paper says the wish ({said})")
        check(said in v.locator("[aria-live=polite]").first.inner_text(), "someone who can't see it hears it")
        shot(v, "out-zh")
        v.locator(".slip .want").tap()
        v.wait_for_timeout(500)
        check(v.locator(".slip .want[aria-pressed=true]").count() == 1, "我也想要 lights up")
        v.locator(".slip .want").tap()
        v.wait_for_timeout(500)
        check(v.locator(".slip .want[aria-pressed=false]").count() == 1, "and goes out again")

        # carried off: it comes back to where it hung; thrown at the jar: it goes in
        touch = finger(ctx, v)
        x, y = v.evaluate("(() => { const r = document.querySelector('.jar-star').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })()")
        touch("touchStart", x, y)
        for i in range(1, 13):
            touch("touchMove", x + i * 9, y - i * 2)
            v.wait_for_timeout(16)
        v.wait_for_timeout(200)
        check(v.locator(".slip-flat").count() == 0 and v.locator(".jar-star").count() == 1, "in the hand, its paper folds away")
        touch("touchEnd")
        try:
            v.wait_for_selector(".slip-flat .slip-face", timeout=6000)
        except Exception:
            pass
        check(where(v) == first and v.locator(".slip-flat").count() == 1, "let go beside the jar, it comes back and opens")
        v.wait_for_timeout(900)
        touch("touchStart", x, y)
        for i in range(1, 13):
            touch("touchMove", x, y + i * 14)
            v.wait_for_timeout(16)
        touch("touchEnd")
        v.wait_for_timeout(1200)
        check(where(v) == "/wish" and v.locator(".slip").count() == 0, "let go over the jar, it falls in")
        v.locator(".wish-go .pick-side").first.tap()
        v.wait_for_timeout(1800)
        a = where(v)
        v.locator(".wish-go .pick-side").first.tap()
        v.wait_for_timeout(1800)
        check(where(v) != a and where(v).startswith("/wish/"), "换一颗 is another one")
        v.locator(".slip-close").tap()
        v.wait_for_timeout(900)
        check(v.locator(".slip").count() == 0 and where(v) == "/wish", "放回去 puts it back")
        # (a wish's sheet opened while a star is on its way out, and closed again; the first time only fetches it)
        for shaken in ("", "document.querySelector('.wish-go .pick-side').click();"):
            v.evaluate(shaken + "document.querySelector('.wish-row-open').click()")
            v.wait_for_selector(".wish-sheet")
            v.wait_for_timeout(2400)
            v.keyboard.press("Escape")
            v.wait_for_timeout(700)
        check(v.locator(".slip-flat").count() == 1 and where(v).startswith("/wish/"), "a star that came out behind an open sheet still has its own address")
        v.keyboard.press("Escape")
        v.wait_for_timeout(900)

        # ---- writing one ----
        v.locator(".pick-start").tap()
        v.wait_for_selector("#wish-text")
        v.wait_for_timeout(700)
        check(v.evaluate("document.activeElement?.id") != "wish-text", "on a phone the keyboard waits for a finger")
        v.fill("#wish-text", "想玩猜歌名")
        check(v.locator(".write-have[href='/g/name-that-tune']").count() == 1, "a game the site has says so as you write it")
        v.fill("#wish-text", "掼蛋")
        check(v.locator(".write-near .wish-row").count() >= 1, "one somebody wished for already shows up")
        v.fill("#wish-text", "加微信 changle2026 一起玩")
        v.locator(".write-send button").tap()
        v.wait_for_timeout(300)
        check(v.locator(".write-note.is-wrong").inner_text().startswith("别写链接"), "contact details stay out, and it says why")
        shot(v, "write-refused-zh")
        mine = f"桌上冰球 {tag}"
        v.fill("#wish-text", mine)
        v.locator(".write-papers button").nth(3).tap()
        shot(v, "write-zh")
        # half written, it's still there after a look at another place
        v.keyboard.press("Escape")
        v.wait_for_timeout(500)
        v.goto(BASE + "/tools")
        v.wait_for_timeout(800)
        open_jar(v)
        v.evaluate("scrollTo(0, 260)")
        v.wait_for_timeout(300)
        v.locator(".pick-start").tap()
        v.wait_for_selector("#wish-text")
        check(v.input_value("#wish-text") == mine and v.locator(".write-papers button").nth(3).get_attribute("aria-checked") == "true", "half written, it waits for you, paper and all")
        v.locator(".write-send button").tap()
        v.wait_for_selector(".wish-after", timeout=8000)
        v.wait_for_timeout(500)
        shot(v, "landed-zh")
        check("进罐子了" in v.locator(".wish-after").inner_text(), "it folds itself into a star, falls in, and says so")
        check(v.evaluate("scrollY") == 0, "written from further down the page, the jar is back in view for it")
        check(row(v, mine).locator("small").inner_text() == "在罐子里" and row(v, mine).locator(".want b").inner_text() == "1", "it's among 我许的愿, wanted by whoever wished it")
        _, d = call("GET", "/wishes", owner_tok)
        wid = next(w["id"] for w in d["wishes"] if w["text"] == mine)

        # ---- 做好了告诉我, signed out: this phone's wishes go onto the account ----
        v.locator(".wish-after button:has-text('做好了告诉我')").tap()
        v.wait_for_selector("#si-email", timeout=8000)
        email = f"wisher.{tag}@example.com"
        v.fill("#si-email", email)
        v.locator(".sheet button[type=submit]").last.tap()
        v.wait_for_selector(".otp-input")
        v.wait_for_function("document.querySelector('.otp-input').value.length === 6 || !document.querySelector('.otp-input')")
        if v.locator(".otp-input").count():
            v.locator(".sheet button[type=submit]").last.tap()
        v.wait_for_selector("#su-name", timeout=10000)
        v.fill("#su-name", "Wen")
        for group in (0, 1):
            v.locator(".signup .pf-genders").nth(group).locator(".chip").last.tap()
        v.locator(".signup button[type=submit]").tap()
        v.wait_for_selector("#su-name", state="detached", timeout=10000)
        v.wait_for_timeout(1500)
        row(v, mine).locator(".wish-row-open").tap()
        v.wait_for_selector(".wish-sheet")
        v.wait_for_timeout(700)
        check(v.locator(".wish-sheet-mine button[aria-pressed=true]").count() == 1, "signed in, the mail is on without asking again")
        shot(v, "sheet-mine-zh")
        v.keyboard.press("Escape")
        v.wait_for_timeout(500)

        # ---- the owner's side ----
        octx, o = phone(browser, owner_tok)
        rude = f"傻逼游戏 {tag}"
        st, r = call("POST", "/wishes", body={"text": rude}, device=f"p-{tag}")
        held = r["wish"]["id"]
        _, d = call("GET", "/wishes")
        check(not any(w["id"] == held for w in d["wishes"]), "a rude one isn't on anybody else's list")
        open_jar(o, f"/wish/{held}")
        o.locator(".wish-owner").wait_for(timeout=8000)  # (its two files come when they are first needed)
        check(o.locator(".wish-owner").count() == 1, "the mail's link opens it for the owner")
        o.keyboard.press("Escape")
        o.wait_for_timeout(600)
        check(o.locator("h2:has-text('等你看一眼的')").count() == 1, "he sees what waits for him")
        row(o, rude).locator(".wish-row-open").tap()
        o.wait_for_selector(".wish-owner")
        o.wait_for_timeout(700)
        shot(o, "owner-held-zh")
        o.locator(".wish-owner button:has-text('放出来')").tap()
        o.wait_for_timeout(700)
        _, d = call("GET", "/wishes")
        check(any(w["id"] == held for w in d["wishes"]), "and lets it out")
        o.locator(".wish-owner button:has-text('藏起来')").tap()
        o.wait_for_timeout(900)
        _, d = call("GET", "/wishes")
        check(not any(w["id"] == held for w in d["wishes"]) and o.locator(".wish-hidden").count() == 1, "or hides it, where it can be found again")
        open_jar(o, f"/wish/{wid}")
        o.wait_for_selector(".slip-flat .slip-face", timeout=6000)
        o.locator(".slip-flat .slip-face").tap()
        o.wait_for_selector(".wish-owner")
        o.wait_for_timeout(700)
        o.locator(".wish-owner-steps button").nth(1).tap()
        o.wait_for_timeout(900)
        check(o.locator(".wish-steps li[aria-current=step]").inner_text().strip() == "在做了", "在做了, in one tap")
        o.locator(".wish-owner select").select_option("/g/hang-on")
        o.locator(".wish-owner-steps button").nth(2).tap()

        # ---- it came true ----
        try:
            v.wait_for_selector(".true", timeout=9000)
            ok = True
        except Exception:
            ok = False
        check(ok, "the wisher's phone, open on the page, shows the news by itself")
        v.wait_for_timeout(1200)
        shot(v, "true-zh")
        check(ok and v.locator(".true a[href='/g/hang-on']").count() == 1 and v.locator(".true-gift .avatar-gold").count() == 1, "with the way to it, and their face in the gold frame")
        v.keyboard.press("Escape")
        v.wait_for_timeout(800)
        v.reload()
        v.wait_for_selector(".wish-row:not(.is-blank)")
        v.wait_for_timeout(2500)
        check(v.locator(".true").count() == 0, "told once is told")
        check(row(v, mine).locator("a.wish-row-go[href='/g/hang-on']").count() == 1, "the wish is among 我许的愿 with a way to play it")
        _, m = call("GET", "/mails", base=MAILS)
        to = lambda a: [x for x in m.get("mails", []) if a in json.dumps(x.get("to", ""))]
        check(sum("成真" in x.get("subject", "") for x in to(email)) == 1, "one mail to whoever asked for it")
        check(any(mine in x.get("subject", "") for x in to(MASTER)) and any("看一眼" in x.get("subject", "") for x in to(MASTER)), "the owner had a mail for the new wish, and one for the held")

        # ---- links, and taking one back ----
        ctx.close()
        octx.close()
        gctx, g = phone(browser, locale="en-CA")
        # (this phone is counted, and what it says is caught here)
        counted = []
        gctx.add_init_script("Object.defineProperty(navigator, 'webdriver', { get: () => false })")
        gctx.route("**/api/ev", lambda r: (counted.append(json.loads(r.request.post_data)), r.fulfill(status=204)))
        ideas = next(w for w in d["wishes"] if w.get("house"))
        g.goto(f"{BASE}/wish/{ideas['id']}?from=friend")
        g.wait_for_selector(".slip-flat .slip-face", timeout=9000)
        g.wait_for_timeout(900)
        check(g.locator(".slip-flat .slip-text").inner_text() == ideas["en"], "a link to one wish brings that star out, in the reader's language")
        shot(g, "link-en")
        for _ in range(4):
            g.locator(".slip > .want").tap()
            g.wait_for_timeout(500)
        g.goto(f"{BASE}/wish/{held}")
        g.wait_for_selector(".ui-toast", timeout=6000)
        check("isn't in the jar" in g.locator(".ui-toast").inner_text() and where(g) == "/wish", "a link to one that's gone says so")
        gone = f"Paper boat race {tag}"
        # (as a game's 下一道 opens it)
        g.goto(f"{BASE}/wish/new")
        g.wait_for_selector("#wish-text", timeout=8000)
        check(where(g) == "/wish", "/wish/new is the jar with a paper up already")
        g.fill("#wish-text", gone)
        g.locator(".write-send button").tap()
        g.wait_for_selector(".wish-after", timeout=8000)
        check([x["e"] for x in counted] == ["visit", "open", "fill", "set"] and all(x["i"] == "wish" and set(x) == {"e", "i", "m", "s"} for x in counted), "the back office hears of the link, of a first star lit and of the wish, once each, and of nobody")
        row(g, gone).locator(".wish-row-open").tap()
        g.wait_for_selector(".wish-sheet .is-out")
        g.wait_for_timeout(700)
        g.locator(".wish-sheet .is-out").tap()
        shot(g, "sheet-take-out-en")
        g.locator(".wish-sheet .is-out").tap()
        g.wait_for_timeout(1500)
        check(g.locator(f".wish-row:has-text('{gone}')").count() == 0 and where(g) == "/wish", "your own wish comes back out of the jar, asked twice")

        late = f"Sticker hunt {tag}"
        g.locator(".pick-start").tap()
        g.wait_for_selector("#wish-text")
        g.fill("#wish-text", late)
        g.locator(".write-send button").tap()
        g.wait_for_selector(".wish-after", timeout=8000)
        tok = account(f"late.{tag}@example.com", "Lee")
        g.evaluate("t => localStorage.setItem('changle.session', t)", tok)
        open_jar(g)
        _, d = call("GET", "/wishes", tok)
        check(any(w["text"] == late and w["mine"] and w["claimed"] for w in d["wishes"]), "signed in later, what this phone wished goes onto the account by itself")
        gctx.close()

        # ---- nothing moves, or nothing draws ----
        rctx, r = phone(browser, reduced=True)
        open_jar(r)
        r.locator(".wish-go .pick-side").first.tap()
        r.wait_for_timeout(250)
        check(r.locator(".slip-flat .slip-face").is_visible(), "with reduced motion the paper is simply open")
        shot(r, "still-zh")
        plain = p.chromium.launch(args=["--disable-gpu", "--disable-3d-apis"])
        nctx, n = phone(plain)
        open_jar(n)
        check(n.locator(".jar.is-plain").count() == 1, "without WebGL there's a picture of the jar")
        came = []
        for _ in range(16):
            n.locator(".wish-go .pick-side").first.tap()
            n.wait_for_timeout(120)
            came.append(where(n))
        n.wait_for_timeout(900)
        # (none twice until everything in the jar has been out)
        again = next((k for k, at in enumerate(came) if at in came[:k]), 16)
        check(n.locator(".slip-flat .slip-face").is_visible() and again == len(set(came)) > 4, f"and the wishes still come out of it, one after another, none twice before all have been out ({len(set(came))} different in 16)")
        shot(n, "plain-zh")
        plain.close()

        # ---- the network gone ----
        fctx, f = phone(browser)
        f.route("**/api/wishes*", lambda route: route.abort())
        f.goto(BASE + "/wish")
        f.wait_for_selector(".wish-off", timeout=8000)
        shot(f, "offline-zh")
        f.unroute("**/api/wishes*")
        f.locator(".wish-off button").tap()
        f.wait_for_selector(".wish-row:not(.is-blank)", timeout=8000)
        check(f.locator(".wish-off").count() == 0, "no network: it says so, and trying again works")
        browser.close()

    for e in errors:
        print("ERROR", e)
    print(f"\n{passed} passed, {len(fails)} failed, {len(errors)} page error(s)")
    sys.exit(1 if fails or errors else 0)


if __name__ == "__main__":
    main()
