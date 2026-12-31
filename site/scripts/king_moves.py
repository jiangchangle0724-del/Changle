"""King's Game's moves for the browser checks (src/party/king/), the buttons' way, in either language."""
import re
import time

PULL = re.compile("帮我拔一支|Pull one for me")
HOLD = re.compile("按住看签|按住再看一眼|Hold to look")
GOT = re.compile("记住了|Got it")
DRUM = re.compile("敲！|Drum!")
SEAL = re.compile("盖章下旨|Seal it")
REFUSED = re.compile("有人不做|Refused|refused")
NEXT = re.compile("下一轮|Next round")


def pull(pg, timeout=40000):
    """Pull a slip, hold to look at it, let go. It stays in the hand until got(pg)."""
    b = pg.get_by_role("button", name=PULL)
    # (a new hand may not have reached this phone yet)
    end = time.time() + 10
    while time.time() < end and not b.count():
        pg.wait_for_timeout(100)
        if pg.get_by_role("button", name=HOLD).count():
            pg.wait_for_timeout(500)
            break
    if b.count():
        b.first.click()
    hold = pg.locator(".kg-dock .btn").first
    hold.wait_for()
    pg.wait_for_timeout(200)
    r = hold.bounding_box()
    pg.mouse.move(r["x"] + r["width"] / 2, r["y"] + r["height"] / 2)
    pg.mouse.down()
    pg.get_by_role("button", name=GOT).wait_for(timeout=timeout)
    pg.mouse.up()


def got(pg):
    pg.get_by_role("button", name=GOT).click()


def drum(pg, n=8):
    r = pg.locator(".kg-window").bounding_box()
    for i in range(n):
        pg.mouse.click(r["x"] + r["width"] * (0.3 + 0.04 * i), r["y"] + r["height"] * 0.55)
        pg.wait_for_timeout(90)


def paid(pages):
    """Whoever has to drink has drunk: every stamp put away, on every phone (they don't all come at once)."""
    quiet = 0
    while quiet < 5:
        up = [b for b in (g.locator(".stamp-layer button") for g in pages) if b.count()]
        for b in up:
            try:
                b.first.dispatch_event("click", timeout=1500)
            except Exception:
                pass  # (it had just gone by itself)
        quiet = 0 if up else quiet + 1
        time.sleep(0.3)


def order(king, two=True, timeout=60000):
    """The king picks one of the three (one for two people, if there is one; never one left to the reels,
    which takes its time to say what it is), calls numbers, seals it. How many were called."""
    king.wait_for_selector(".kg-offers", timeout=timeout)
    king.wait_for_timeout(900)
    offers = king.locator(".kg-offer")
    plain = [i for i in range(offers.count()) if not offers.nth(i).locator(".is-fate, .is-dance").count()] or [0]
    pick = next((i for i in plain if offers.nth(i).locator(".kg-coin").count() == 2), plain[0]) if two else plain[0]
    offers.nth(pick).click()
    king.wait_for_selector(".kg-numbers")
    # (someone may be in the order twice: as many as it takes, not as many as there are blanks)
    seal = king.get_by_role("button", name=SEAL)
    want = 0
    while seal.is_disabled() and want < 3:
        king.locator(".kg-numbers button").nth(want).click()
        want += 1
    seal.click()
    return want
