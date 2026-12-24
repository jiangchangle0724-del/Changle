"""
Your own 公仔 at an online table and in the games: two players keep the toy that waits on their page, a guest
joins without one. Their pictures are served, they sit round the table as themselves (on the phones and on a
TV), and one of them wins an award on 最佳称号's stage as themselves, on both. Screenshots go to OUT.

  python3 scripts/stage_check.py [base_url] [api_url] [out_dir]
"""
import os
import random
import string
import sys

from playwright.sync_api import sync_playwright

from sign_up import keep_toy, open_table, seated, sign_up, sit_down

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5173/").rstrip("/") + "/"
API = (sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:8787").rstrip("/") + "/api"
OUT = sys.argv[3] if len(sys.argv) > 3 else "/tmp/stage-shots"
os.makedirs(OUT, exist_ok=True)
fails: list[str] = []
errors: list[str] = []


def check(ok, what):
    print(("PASS " if ok else "FAIL ") + what)
    if not ok:
        fails.append(what)


def phone(browser):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, color_scheme="dark", locale="zh-CN")
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(f"pageerror {e}"))
    return ctx, page


def signup_toy(page, email, name):
    sign_up(page, BASE, email, name)
    keep_toy(page, BASE)


def main():
    tag = "".join(random.choice(string.ascii_lowercase) for _ in range(5))
    with sync_playwright() as p:
        browser = p.chromium.launch()
        a, b, c = (phone(browser)[1] for _ in range(3))
        signup_toy(a, f"ann.{tag}@example.com", "Ann")
        signup_toy(b, f"ben.{tag}@example.com", "Ben")
        me = a.evaluate("u => fetch(u + '/me', {headers: {Authorization: 'Bearer ' + localStorage.getItem('changle.session')}}).then(r => r.json())", API)["user"]
        check(me.get("face") == "toy", "the toy she kept is her face")
        for what, name in (("cut", "stands on the games' stages"), ("seat", "sits at a table")):
            r = a.request.get(f"{API}/figure/{me['id']}/{what}?v={me['fg']}")
            check(r.ok and r.headers.get("content-type", "").startswith("image/") and r.headers.get("access-control-allow-origin") == "*", f"the picture that {name} is served ({r.headers.get('content-type')}, {len(r.body())} bytes, open to any page)")

        code = open_table(a, BASE)
        sit_down(b, BASE, code)
        sit_down(c, BASE, code, "Lin")
        seated(a, 3)
        tv = browser.new_context(viewport={"width": 1280, "height": 720}, locale="zh-CN").new_page()
        tv.on("pageerror", lambda e: errors.append(f"tv pageerror {e}"))
        tv.goto(f"{BASE}tv/{code}")
        for page, where in ((a, "on her phone"), (c, "on the guest's"), (tv, "on the TV")):
            page.wait_for_function("document.querySelectorAll('.rt-seat .mini[data-whole]').length === 2", timeout=15000)
            check(page.locator(".rt-seat .guest:not(.mini)").count() == 1, f"{where}: two sit there as their own 公仔, the guest as a 团子")
        a.screenshot(path=f"{OUT}/1-table.png")
        tv.screenshot(path=f"{OUT}/1-table-tv.png")

        # an award for Ben: everyone votes for him, he for her
        a.locator(".board .ui-tile", has_text="最佳称号").first.click()
        a.locator(".dish-do .btn-primary").click()
        a.locator(".lobby-actions .btn-primary").click()
        a.get_by_role("button", name="开始颁奖").click(timeout=20000)
        tv.wait_for_selector(".aw-sign, .aw-cast", timeout=20000)
        tv.wait_for_timeout(1200)
        check(tv.locator(".aw-cast .aw-doll .mini").count() == 2, "the awards night's stage: both as themselves")
        for page, whom in ((a, "Ben"), (c, "Ben"), (b, "Ann")):
            page.locator("button.aw-star", has_text=whom).click(timeout=20000)
        # (whoever's turn it is breaks the seal; the host's phone can do it for them after a while)
        a.locator("button", has_text="拆开").first.click(timeout=40000)
        for page, where in ((tv, "TV"), (b, "phone")):
            page.wait_for_selector(".aw-win-own .fig-img", timeout=20000)
            page.wait_for_timeout(2500)
            box = page.locator(".aw-win-own .fig-img").bounding_box()
            check(bool(box) and box["width"] > 60 and box["height"] > 100, f"the winner stands on the {where}'s podium as himself ({box and [round(box['width']), round(box['height'])]})")
            page.screenshot(path=f"{OUT}/2-award-{where}.png")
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
