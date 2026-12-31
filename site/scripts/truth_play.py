"""真心话大冒险's screens, for every check that plays it: on one phone, on each phone of an online
table, and on the big screen (the same table and cards everywhere)."""
import time


def _until(fn, timeout):
    end = time.time() + timeout / 1000
    while time.time() < end:
        try:
            v = fn()
            if v:
                return v
        except Exception:
            pass
        time.sleep(0.12)
    return None


def ready(pg, timeout=20000):
    """The bottle is drawn (in glass, or the older way where a phone can't)."""
    pg.wait_for_selector(".td-glass:not([data-by=wait])", timeout=timeout)
    pg.wait_for_timeout(300)


def angle(pg):
    """Where the bottle rests, in degrees clockwise from the top."""
    a = pg.evaluate("() => document.querySelector('.td-glass')?.dataset.angle ?? null")
    return None if a is None else float(a) % 360


def seats(pg):
    """Everyone round the bottle, clockwise. The first is at the top on one phone and on the big screen;
    online every phone has whoever holds it at the bottom."""
    return pg.evaluate("() => [...document.querySelectorAll('.td-seat-name')].map((e) => e.textContent)")


def seat_angles(pg):
    """Which way everyone is from the bottle, in degrees clockwise from the top, in the order of `seats`."""
    return pg.evaluate("""() => [...document.querySelectorAll('.td-seat')].map((e) =>
        (Math.atan2(+e.style.getPropertyValue('--x'), -e.style.getPropertyValue('--y')) * 180 / Math.PI + 360) % 360)""")


def points_at(pg, n=None):
    """Whose seat the bottle points at (a number, in the order of `seats`)."""
    a = angle(pg)
    at = seat_angles(pg)[:n]
    return None if a is None or not at else min(range(len(at)), key=lambda i: abs((a - at[i] + 180) % 360 - 180))


def dock(pg):
    """The buttons by the thumb: the last one is the main one."""
    return pg.locator(".td-dock .ui-button")


def setup(pg):
    """这局怎么玩: the sheet behind the line over the button."""
    pg.locator(".td-setup").click()
    pg.wait_for_selector(".game-setup-body")
    pg.wait_for_timeout(450)


def close(pg):
    """...and shut again."""
    pg.locator(".game-setup-done button").click()
    pg.wait_for_selector(".game-setup-body", state="detached")
    pg.wait_for_timeout(100)


def heat(pg, h):
    """1 温和, 2 辣, 3 特辣: the keys over the table (the first time on a phone 特辣 asks whether everyone is an adult)"""
    pg.locator(".td-heat button").nth(h - 1).click()
    pg.wait_for_timeout(250)
    if h == 3 and pg.locator(".td-grown-done").count():
        pg.locator(".td-grown-done button").last.click()
        pg.wait_for_selector(".td-grown-done", state="detached")
    pg.wait_for_selector(f'.td-heat[data-heat="{h}"]')
    pg.wait_for_timeout(100)


def more(pg, name):
    """One of the ways on from that sheet: 这桌的人, 加题, 我的底线, 这局小结. It stays open underneath."""
    setup(pg)
    pg.locator(".set-more", has_text=name).click()
    pg.wait_for_timeout(300)


def back(pg):
    """Both sheets shut."""
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(450)
    if pg.locator(".game-setup-done button").count():
        close(pg)


def spin(pg):
    pg.wait_for_timeout(450)  # for 0.4 s after a change taps do nothing (a double tap): a person isn't faster
    dock(pg).last.click()


def up(pg, timeout=20000):
    """Whoever it landed on: their name over the two cards."""
    who = _until(lambda: pg.locator(".td-picks").count() and pg.locator(".td-who-name").inner_text().strip(), timeout)
    pg.wait_for_timeout(500)
    return who


def may_pick(pg):
    """The two cards are this phone's to press."""
    return pg.locator("button.td-pick").count() == 2


def pick(pg, kind):
    """真心话 (truth) or 大冒险 (dare); the card turns over by itself."""
    pg.locator(f"button.td-pick[data-kind={kind}]").click()
    landed(pg)


def landed(pg):
    """The card is over and still."""
    pg.wait_for_selector(".td-cardbox")
    _until(lambda: pg.locator(".td-flip[data-turning]").count() == 0, 6000)
    pg.wait_for_timeout(150)


def words(pg):
    """What the card says (without the marks for where its lines may end)."""
    return pg.locator(".td-face .prompt-text").inner_text().replace("\u200b", "").replace("\u2060", "").strip()


def is_guest(pg):
    """串场: the card is played with a piece of another game, and it hasn't been yet (the main button brings it over)."""
    return pg.locator(".td-cardbox .td-guest, .td-cardbox .td-guest-line").count() > 0 and pg.locator(".td-guest-foot[data-how]").count() == 0


def done(pg):
    """做到了. On a 串场 card that isn't on the button until the piece has been played (tests/visual/guest.spec.ts does
    that): here they did it by themselves, and the card is thrown right."""
    if not is_guest(pg):
        dock(pg).last.click()
        return
    b = pg.locator(".td-drag").bounding_box()
    x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] * 0.3
    pg.mouse.move(x, y)
    pg.mouse.down()
    for i in range(1, 9):
        pg.mouse.move(x + 170 * i / 8, y + i)
        pg.wait_for_timeout(12)
    pg.mouse.up()


def refuse(pg):
    pg.locator(".td-dock .ui-button-danger").click()
