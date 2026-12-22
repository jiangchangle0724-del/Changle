"""Mirroring a phone to the TV, from the lobby: a guest makes their own phone the TV, the host makes
another guest's phone the TV from its face, either comes back to playing, and in a game the phone
that is the TV shows the big screen's view. Three phones on the local servers.

usage: python3 scripts/cast_check.py [base_url]
Needs the rooms server and the site running (HANDOFF.md, "Run the site locally"). Screenshots go to
$SHOTS (default: cast in the system's temp folder).
"""
import os, sys, tempfile, time
from playwright.sync_api import sync_playwright
import party_test as T

OUT = os.environ.get("SHOTS", os.path.join(tempfile.gettempdir(), "cast"))
os.makedirs(OUT, exist_ok=True)
ok, until, room, me, view = T.ok, T.until, T.room, T.me, T.view


def shot(pg, tag):
    pg.screenshot(path=os.path.join(OUT, f"{tag}-{pg._name}.png"))


def watching(pg, name):
    return bool(next((s for s in room(pg)["seats"] if s["name"] == name), {}).get("watch"))


with sync_playwright() as p:
    browser = p.chromium.launch()
    host, guests, code = T.seat_table(browser, ["Amy", "Ben", "Cat"])
    ben, cat = guests
    everyone = [host, ben, cat]
    CAST = "投到电视"

    def open_tv(pg):
        pg.get_by_role("button", name=CAST).first.click()
        pg.wait_for_selector(".cast")
        pg.wait_for_timeout(500)

    def shut(pg):
        pg.keyboard.press("Escape")
        pg.wait_for_timeout(500)

    def phone_of(pg, name):
        return pg.locator(".cast-phone", has_text=name)

    ok(all(g.locator(".topbar").get_by_role("button", name=CAST).count() == 1 for g in everyone), "every phone's lobby has the TV button at the top")
    shot(ben, "lobby-button")
    # Ben makes his phone the TV
    open_tv(ben)
    ok(ben.locator(".cast-phone").count() == 1, "a guest can only pick their own phone")
    phone_of(ben, "我的手机").click()
    ok(until(lambda: watching(host, "Ben")), "Ben's seat only watches now")
    ok(until(lambda: ben.locator(".cast-how").count() == 1), "...and he is told how to mirror it")
    shot(ben, "cast-sheet")
    shut(ben)
    ok(until(lambda: ben.locator(".lobby-cast.is-on").count() == 1), "his lobby says this phone is the TV")
    ok(ben.get_by_role("button", name="回来玩").count() == 1, "...with the way back to playing")
    shot(ben, "casting")
    # the host makes Cat's phone the TV
    open_tv(host)
    ok(host.locator(".cast-phone").count() == 3 and phone_of(host, "Ben").get_attribute("aria-pressed") == "true", "the host sees everyone's phone, Ben's on the TV")
    phone_of(host, "Cat").click()
    ok(until(lambda: watching(host, "Cat")), "Cat's seat only watches now")
    shot(host, "host-picks")
    shut(host)
    ok(until(lambda: cat.locator(".lobby-cast.is-on").count() == 1), "her lobby says so")
    # Ben comes back to playing
    ben.get_by_role("button", name="回来玩").click()
    ok(until(lambda: not watching(host, "Ben")), "Ben plays again")
    # a game: Cat's phone, the TV, shows the big screen's view; Amy and Ben play
    T.start_game(host, everyone, "prompts")
    ok(until(lambda: cat.locator(".watch .watch-canvas").count() == 1, 8000), "in the game, the phone that is the TV shows the big screen's view")
    ok(ben.locator(".watch").count() == 0 and host.locator(".watch").count() == 0, "the players' phones show the game")
    shot(cat, "tv-in-game")
    T.errors(everyone)
    browser.close()

print(f"screenshots: {OUT}")
print("FAILED:\n  " + "\n  ".join(T.fails) if T.fails else "cast check passed")
sys.exit(1 if T.fails else 0)
