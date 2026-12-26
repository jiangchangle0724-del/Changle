"""
The wish jar's reward: a player wishes for a game; the owner marks it live while the player's phone is
away; the next time they come, wherever they come in, their phone has the news, once. Their face gets
the gold frame (their own page, their seat at a table), and the limited outfits unlock for them (and
stay locked for others). Needs what wish_check.py needs, and DEV_FAKE_DRAW=1 in worker/.dev.vars.

  python3 scripts/perk_check.py [base_url] [api_url] [out_dir]
"""
import base64
import io
import random
import re
import string
import sys

import wish_check as wc
from PIL import Image
from playwright.sync_api import sync_playwright

check, call, shot = wc.check, wc.call, wc.shot


def jpeg():
    b = io.BytesIO()
    Image.new("RGB", (300, 400), (200, 120, 160)).save(b, "JPEG", quality=80)
    return base64.b64encode(b.getvalue()).decode()


def draw(token, outfit):
    st, r = call("POST", "/avatar/draw", token, {"image": jpeg(), "mime": "image/jpeg", "from": "photo", "choices": {"outfit": outfit}})
    return st, r.get("error")


def main():
    tag = "".join(random.choice(string.ascii_lowercase) for _ in range(6))
    owner = wc.account(wc.MASTER, "Steve")
    wisher = wc.account(f"perk.{tag}@example.com", "Wen")
    st, r = call("POST", "/wishes", wisher, {"text": f"手机投壶 {tag}", "name": "Wen"}, device=f"p-{tag}")
    wid = r.get("wish", {}).get("id")
    check(st == 200 and wid and r["wish"]["claimed"], f"signed in, a wish is on the account from the start ({st})")
    check(draw(wisher, "gala") == (403, "locked"), "before: the limited outfits are locked")
    st, _ = call("PUT", f"/wishes/{wid}", owner, {"status": "done", "made": "/g/hang-on"})
    check(st == 200, "the owner marks it live")
    _, me = call("GET", "/me", wisher)
    check(me["user"].get("frame") == "gold" and "wish" in me["user"].get("perks", []) and me["user"].get("wish", {}).get("id") == wid, "the account has the frame, the reward and the news")
    st, e = draw(wisher, "gala")
    check(st == 200, f"now they can draw in a limited outfit ({st} {e})")
    other = wc.account(f"other.{tag}@example.com", "Oz")
    call("POST", "/admin/members", owner, {"email": f"other.{tag}@example.com", "months": 1})
    check(draw(other, "royal") == (403, "locked"), "for everyone else they stay locked, members too")

    with sync_playwright() as p:
        browser = p.chromium.launch(args=wc.GL)
        ctx, v = wc.phone(browser, wisher)
        v.goto(wc.BASE + "/")
        try:
            v.wait_for_selector(".true", timeout=12000)
            ok = True
        except Exception:
            ok = False
        check(ok, "they come to the home page days later: the news was waiting")
        v.wait_for_timeout(1200)
        shot(v, "perk-news-home")
        v.locator(".true-gift a").tap()
        v.wait_for_timeout(1800)
        check(wc.where(v) == "/me" and v.locator(".avatar.avatar-gold").count() >= 1, "it leads to their own page, their face in the gold frame")
        shot(v, "perk-me")
        v.goto(wc.BASE + "/")
        v.wait_for_timeout(3000)
        check(v.locator(".true").count() == 0, "and it isn't told twice")
        # at a table their seat carries the frame (it goes round their own face: this one is still a 骰子团子)
        v.goto(wc.BASE + "/")
        v.locator(".dock-join").tap()
        v.locator(".way.is-own").tap()
        v.locator(".join-open").tap()
        v.wait_for_url(re.compile(r"/t/[A-Z0-9]{4}"), timeout=10000)
        try:
            v.wait_for_function("window.__room?.seats?.some((s) => s.fr === 'gold')", timeout=15000)
            ok = True
        except Exception:
            ok = False
        check(ok, "at a table their seat has the gold frame too")
        shot(v, "perk-table")
        browser.close()

    for e in wc.errors:
        print("ERROR", e)
    print(f"\n{wc.passed} passed, {len(wc.fails)} failed, {len(wc.errors)} page error(s)")
    sys.exit(1 if wc.fails or wc.errors else 0)


if __name__ == "__main__":
    main()
