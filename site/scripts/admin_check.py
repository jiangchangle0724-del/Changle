"""
The owner's back office, staying signed in, the monthly AI avatar, and the table's back button.
Runs against the local site and worker (worker/.dev.vars: DEV_SHOW_CODES=1, DEV_FAKE_DRAW=1,
MASTER_EMAIL=master@example.test, ADMIN_EMAILS=master@example.test).

  - the owner and a player sign up; the owner's profile links to the back office
  - the owner opens a table, the player sits down, a game starts; the host's back button takes
    the table to the lobby (nobody leaves); the back office shows the player online, at that table
  - kick the player (signed out on their phone, off the table); ban them (their phone shows the
    blocked sign, their email can't sign in); unban
  - pause the site: a guest's table closes, a visitor sees the closed sign, the owner still gets
    in and sees the strip; reopen
  - the monthly AI avatar: six drawings, then no more; choosing one ends the month; the owner draws freely
  - redrawing from the figure you chose (the phone sends no picture)
  - a phone whose storage was wiped is still signed in (the cookie)
  - a code typed on a composing keyboard keeps one letter per letter

  python3 scripts/admin_check.py [base_url] [api_url] [out_dir]
"""
import base64
import io
import json
import os
import random
import string
import sys
import urllib.error
import urllib.request

from PIL import Image
from playwright.sync_api import sync_playwright

from sign_up import ME, code_in, edit, enter, online_sheet, sign_up

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5173/").rstrip("/") + "/"
API = (sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:8787").rstrip("/") + "/api"
OUT = sys.argv[3] if len(sys.argv) > 3 else "/tmp/admin-shots"
ORIGIN = BASE.rstrip("/")
os.makedirs(OUT, exist_ok=True)
MASTER = os.environ.get("MASTER", "master@example.test")

fails: list[str] = []
errors: list[str] = []


def check(ok: bool, what: str):
    print(("PASS " if ok else "FAIL ") + what)
    if not ok:
        fails.append(what)


def call(method: str, path: str, token: str = "", body=None):
    """The API as a phone calls it: JSON in and out, the session as a bearer token."""
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, method=method)
    req.add_header("Origin", ORIGIN)
    if data is not None:
        req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read() or b"{}")
        except Exception:
            return e.code, {}


def jpeg(color=(200, 120, 160)) -> str:
    im = Image.new("RGB", (300, 400), color)
    b = io.BytesIO()
    im.save(b, "JPEG", quality=80)
    return base64.b64encode(b.getvalue()).decode()


def shot(page, name):
    page.screenshot(path=f"{OUT}/{name}.png")


def phone(browser):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, color_scheme="dark", locale="zh-CN")
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(f"pageerror {e}"))
    return ctx, page


def signup(page, email, name):
    sign_up(page, BASE, email, name, 1)


def signin(page, email):
    code_in(page, BASE, email)
    page.wait_for_selector(ME, timeout=15000)


def token_of(page) -> str:
    return page.evaluate("localStorage.getItem('changle.session') || ''")


def guest_socket(page, code, name, create):
    """A guest at a table straight over the room socket (window.__ws), as a phone would sit down."""
    ws_base = API.replace("http", "ws").rsplit("/api", 1)[0]
    page.evaluate(
        """([url, code, name, create]) => new Promise((ok) => {
            const ws = new WebSocket(url + '/room/' + code + '/ws');
            window.__ws = ws; window.__closed = null; window.__msgs = [];
            ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', pid: 'g' + Math.random().toString(36).slice(2, 10), name, create }));
            ws.onmessage = (e) => { window.__msgs.push(e.data); if (String(e.data).includes('"room"')) ok(true); };
            ws.onclose = (e) => { window.__closed = e.code; ok(false); };
        })""",
        [ws_base, code, name, create],
    )


def main():
    tag = "".join(random.choice(string.ascii_lowercase) for _ in range(5))
    player_email = f"player.{tag}@example.com"
    with sync_playwright() as p:
        browser = p.chromium.launch()
        octx, owner = phone(browser)
        pctx, player = phone(browser)
        gctx, guest = phone(browser)

        # ---- the owner and a player ----
        # (on a second run the owner's account is already there)
        enter(owner, BASE, MASTER, "Steve")
        signup(player, player_email, "Kai")
        otok, ptok = token_of(owner), token_of(player)
        st, me = call("GET", "/me", otok)
        check(st == 200 and me["user"].get("master") is True, "the owner's account is the master")
        st, me = call("GET", "/me", ptok)
        check(st == 200 and not me["user"].get("master"), "a player's account is not")
        check(call("GET", "/admin/overview", ptok)[0] == 403, "a player can't open the back office")

        owner.goto(BASE + "#/me")
        owner.wait_for_selector(".me-links", timeout=15000)
        check(owner.locator(".me-links a[href='/admin']").count() == 1, "the owner's page links to the back office")
        player.goto(BASE + "#/me")
        player.wait_for_selector(".me-links", timeout=15000)
        check(player.locator(".me-links a[href='/admin']").count() == 0, "the player's page doesn't")

        # ---- a table: the host's back button goes to the lobby ----
        online_sheet(owner, BASE)
        owner.get_by_role("button", name="开一桌", exact=True).click()
        owner.wait_for_selector(".lobby .faces", timeout=10000)
        code = owner.evaluate("location.pathname").split("/")[-1]
        player.goto(BASE + f"#/r/{code}")
        player.wait_for_selector(".join-card, .lobby", timeout=10000)
        if player.locator(".join-card").count():
            player.click(".join-card button[type=submit]")
        player.wait_for_selector(".lobby .faces", timeout=10000)
        owner.wait_for_function("document.querySelectorAll('.lobby .face:not(.face-add)').length === 2", timeout=8000)
        owner.click(".lobby-actions .btn-primary")
        owner.wait_for_selector(".net-screen:not(.lobby-screen)", timeout=8000)
        owner.wait_for_timeout(500)
        owner.click(".topbar .topbar-side .icon-btn")
        owner.wait_for_selector(".sheet :text('回到桌上')", timeout=5000)
        shot(owner, "host-back-sheet")
        owner.click(".sheet button:has-text('回到桌上')")
        try:
            owner.wait_for_selector(".lobby", timeout=6000)
            player.wait_for_selector(".lobby", timeout=6000)
            check(True, "the host's back button ends the game and the whole table is back in the lobby")
        except Exception:
            check(False, "the host's back button ends the game and the whole table is back in the lobby")
        check(owner.evaluate("location.pathname").endswith(code) and player.evaluate("location.pathname").endswith(code), "nobody left the table")

        # ---- the back office: the player is online, at this table ----
        owner.goto(BASE + "#/admin")
        owner.wait_for_selector(".adm-switch", timeout=10000)
        owner.wait_for_timeout(1200)
        st, o = call("GET", "/admin/overview", otok)
        mine = [x for x in o.get("online", []) if x["email"] == player_email]
        check(st == 200 and len(mine) == 1 and mine[0]["where"] and mine[0]["where"]["code"] == code, f"the back office shows the player online at table {code}")
        check(any(r["code"] == code for r in o.get("rooms", [])), "and lists the table")
        shot(owner, "admin")
        # its desks: each has an address of its own, and what waits for him leads to the right one
        owner.get_by_role("tab", name="数据").click()
        owner.wait_for_selector("#admin-events", timeout=8000)
        owner.reload()
        owner.wait_for_selector("#admin-events", timeout=15000)
        check(owner.get_by_role("tab", name="数据").get_attribute("aria-selected") == "true", "a desk keeps its address through a reload")
        owner.get_by_role("tab", name="现在").click()
        lock = owner.locator(".adm-todo button", has_text="上锁")
        lock.wait_for(timeout=8000)
        lock.click()
        check(owner.locator("#adm-lock").count() == 1 and owner.evaluate("location.search") == "?desk=settings", "「后台还没上锁」 goes to the lock")
        owner.get_by_role("tab", name="现在").click()
        owner.locator(".adm-open", has_text=player_email).first.click()
        owner.wait_for_selector("dialog[open] :text('拉黑')", timeout=5000)
        check(owner.locator("dialog[open] :text('踢出')").count() >= 1, "tapping someone opens what can be done about them")
        shot(owner, "admin-person")
        owner.keyboard.press("Escape")
        owner.wait_for_timeout(400)

        # ---- kick: the player's phone is signed out and off the table ----
        uid = mine[0]["id"] if mine else ""
        st, _ = call("POST", "/admin/kick", otok, {"uid": uid})
        check(st == 200, "kick the player")
        try:
            player.wait_for_selector(".notice-screen, .dock", timeout=8000)
            check(True, "the kicked player's phone is signed out (and off the table)")
        except Exception:
            check(False, "the kicked player's phone is signed out (and off the table)")
        check(call("GET", "/me", ptok)[0] == 401, "their old session no longer works")

        # ---- ban, and unban ----
        signin(player, player_email)
        ptok = token_of(player)
        st, _ = call("POST", "/admin/ban", otok, {"uid": uid, "on": True})
        check(st == 200, "ban the player")
        try:
            player.wait_for_selector(".closed-sign", timeout=8000)
            check(True, "the banned player's phone shows the blocked sign")
        except Exception:
            check(False, "the banned player's phone shows the blocked sign")
        shot(player, "banned")
        st, r = call("POST", "/auth/code", "", {"email": player_email})
        check(st == 403 and r.get("error") == "banned", f"a banned email can't get a sign-in code ({st} {r})")
        st, o = call("GET", "/admin/overview", otok)
        check(any(x["id"] == uid for x in o["banned"]["users"]), "the back office lists them as banned")
        call("POST", "/admin/ban", otok, {"uid": uid, "on": False})
        st, o = call("GET", "/admin/overview", otok)
        check(not any(x["id"] == uid for x in o["banned"]["users"]) and not o["banned"]["devices"], "unbanned: off the list, phones too")

        # ---- pause the site ----
        guest.goto(BASE)
        guest.wait_for_selector(".dock", timeout=10000)
        gcode = "".join(random.choice("ABCDEFGHJKMNPQRSTUVWXYZ23456789") for _ in range(4))
        guest_socket(guest, gcode, "Guest", True)
        st, r = call("POST", "/admin/pause", otok, {"on": True})
        check(st == 200 and r.get("paused") is True, "pause the site")
        guest.wait_for_function("window.__closed !== null", timeout=8000)
        check(guest.evaluate("window.__closed") == 4004 and any('"paused"' in m for m in guest.evaluate("window.__msgs")), "a guest's table closes with 'paused'")
        st, r = call("GET", "/wishes", "")
        check(st == 503 and r.get("error") == "paused", "the API answers 'paused' to everyone else")
        check(call("GET", "/me", otok)[0] == 200, "the owner still gets in")
        vctx, visitor = phone(browser)
        visitor.wait_for_timeout(11000)  # (the open/closed answer is cached at the edge for 10 s)
        visitor.goto(BASE)
        try:
            visitor.wait_for_selector(".closed-sign", timeout=10000)
            check(True, "a visitor sees the closed sign")
        except Exception:
            check(False, "a visitor sees the closed sign")
        shot(visitor, "paused-visitor")
        owner.goto(BASE)
        try:
            owner.wait_for_selector(".paused-strip", timeout=10000)
            check(owner.locator(".dock").count() == 1, "the owner sees the site and the paused strip")
        except Exception:
            check(False, "the owner sees the site and the paused strip")
        shot(owner, "paused-owner")
        guest_socket(guest, gcode, "Guest", True)
        check(guest.evaluate("window.__closed") == 4004, "nobody else can sit down while paused")
        st, r = call("POST", "/admin/pause", otok, {"on": False})
        check(st == 200 and r.get("paused") is False, "reopen the site")
        visitor.wait_for_timeout(11000)
        visitor.goto(BASE)
        visitor.wait_for_selector(".dock", timeout=10000)
        check(visitor.locator(".closed-sign").count() == 0, "the visitor is back in")

        # ---- the monthly AI avatar (the player signs in again: the ban ended their sessions) ----
        signin(player, player_email)
        ptok = token_of(player)
        pic = jpeg()
        st, a = call("POST", "/avatar/allowance", ptok, {})
        check(st == 200 and a.get("members") is True and a.get("left") == 0, f"AI avatars are for members ({a})")
        st, r = call("POST", "/avatar/draw", ptok, {"image": pic, "mime": "image/jpeg", "from": "photo", "choices": {}})
        check(st == 403 and r.get("error") == "members", f"someone who isn't one is told so ({st} {r})")
        st, _ = call("POST", "/admin/members", otok, {"email": player_email, "months": 1})
        st, a = call("POST", "/avatar/allowance", ptok, {})
        check(st == 200 and a.get("left") == a.get("per") == 20, f"a member has 20 drawings a month ({a})")
        lefts = []
        for _ in range(20):
            st, r = call("POST", "/avatar/draw", ptok, {"image": pic, "mime": "image/jpeg", "from": "photo", "choices": {}})
            lefts.append(r.get("left") if st == 200 else f"{st}:{r.get('error')}")
        check(lefts == list(range(19, -1, -1)), f"each drawing counts ({lefts})")
        st, r = call("POST", "/avatar/draw", ptok, {"image": pic, "mime": "image/jpeg", "from": "photo", "choices": {}})
        check(st == 429 and r.get("error") == "month", f"the twenty-first is refused ({st} {r})")
        st, a = call("POST", "/avatar/allowance", otok, {})
        check(st == 200 and a.get("left") is None, "the owner draws without a limit")

        # ---- redrawing from the figure you chose: the phone sends no picture ----
        call("PUT", "/me/figure", otok, {"full": pic, "round": pic, "mime": "image/jpeg", "choices": {}})
        st, r = call("POST", "/avatar/draw", otok, {"from": "saved", "choices": {"hair": "bob"}})
        check(st == 200 and len(r.get("image", "")) > 1000, f"redraw from the saved figure ({st} {r.get('error')})")
        st, r = call("POST", "/avatar/draw", ptok, {"from": "saved", "choices": {}})
        check(st == 429 or st == 401, "(someone without a saved figure, or out of drawings, is told so)")

        # the maker on the profile: change the hair and draw (no fetch of the picture)
        edit(owner, BASE)  # (opened again: the figure was saved through the API, behind the page's back)
        owner.get_by_role("button", name="重新画一张", exact=True).click(timeout=8000)
        owner.wait_for_selector(".mk .mk-dock", timeout=6000)
        owner.click(".mk-tab:has-text('发型')")
        owner.click(".mk-panel .chip:has-text('波波头')")
        owner.click(".mk-foot .btn-primary")
        try:
            owner.wait_for_selector(".mk-acts .btn-primary", timeout=15000)
            check(owner.locator(".mk-err").count() == 0, "the maker redraws your figure with new hair (no 'couldn't connect')")
        except Exception:
            check(False, f"the maker redraws your figure with new hair ({owner.locator('.mk-err').all_inner_texts()})")
        shot(owner, "maker-redraw")
        owner.keyboard.press("Escape")

        # ---- staying signed in: a wiped phone gets its session back from the cookie ----
        owner.goto(BASE + "me")
        owner.wait_for_selector(".me-links button:has-text('账号与安全')", timeout=15000)
        owner.evaluate("localStorage.removeItem('changle.session'); localStorage.removeItem('changle.me')")
        owner.reload()
        try:
            owner.wait_for_selector(".me-links button:has-text('账号与安全')", timeout=15000)
            check(token_of(owner) != "", "a phone whose storage was wiped is still signed in")
        except Exception:
            check(False, "a phone whose storage was wiped is still signed in")
        # signing out clears the cookie too
        owner.goto(BASE + "#/me")
        owner.locator(".me-links button", has_text="账号与安全").click(timeout=15000)
        owner.get_by_role("button", name="退出登录", exact=True).click()
        owner.wait_for_timeout(800)
        owner.goto(BASE + "me")
        owner.wait_for_selector(".me-links", timeout=15000)
        owner.wait_for_timeout(1500)
        check(owner.locator(".me-links button:has-text('账号与安全')").count() == 0 and token_of(owner) == "", "after signing out, the cookie doesn't sign the phone back in")

        # ---- a code typed on a composing keyboard ----
        online_sheet(guest, BASE)
        guest.wait_for_selector("#online-code")
        guest.click("#online-code")
        cdp = gctx.new_cdp_session(guest)
        for ch in "qk":
            cdp.send("Input.imeSetComposition", {"text": ch, "selectionStart": 1, "selectionEnd": 1})
            cdp.send("Input.insertText", {"text": ch})
        guest.wait_for_timeout(200)
        val = guest.input_value("#online-code")
        check(val == "QK", f"letters typed through a composing keyboard come out once each ({val!r})")

        browser.close()

    real = [e for e in errors if "favicon" not in e and "ViewTransition" not in e]
    if real:
        print("\npage errors:\n  " + "\n  ".join(real[:10]))
    # an error thrown in a page is a failure, not a footnote (a crash the "something went wrong" screen caught still counts)
    check(not real, f"no error was thrown in any page ({len(real)})")
    print(f"\n{len(fails)} failure(s)" if fails else "\nall passed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
