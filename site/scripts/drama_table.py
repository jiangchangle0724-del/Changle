"""戏精大赏's checks share this: one phone, or a table with a TV, and the steps of a night.

It goes by what's on the screen: the poster, the card, the one big button at the bottom. Used by
drama_check.py (every way to play), drama_toss_check.py, drama_lights_check.py, drama_replay_check.py,
drama_finale_check.py and drama_solo_finale_check.py; nothing runs from here. They need the local dev
servers (site/README.md). 现编一出 also needs DEV_FAKE_SCENE=1 and any ANTHROPIC_API_KEY in
site/worker/.dev.vars: a scene from the library then stands in for the AI's.
"""
import json, os, sys, time

sys.path.insert(0, os.path.dirname(__file__))
from party_test import until, ok, fails, phone, room, view, me, clear_stamps, errors  # noqa: E402,F401

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173/")
LANG = next((a for a in sys.argv[1:] if a in ("zh", "en")), "zh")
# a button that has just come up takes no tap for a moment (a double tap's second one)
SETTLE = 750
# the posters, left to right
SHOWS = ["show", "own", "pk", "classic", "read"]
NAMES = ["小美", "阿强", "老王", "Mia", "Jay", "小林", "Amy", "大伟"]
MAIN = ".game-actions .btn-primary:visible, .dm-dock .btn-primary:visible"
PICKS = "button.dm-suspect:not([disabled]), button.dm-secret:not([disabled])"


def shot(pg, out, tag):
    os.makedirs(out, exist_ok=True)
    pg.screenshot(path=os.path.join(out, f"{tag}-{pg._name}.png"))


def member(pg):
    """This phone is a member's, and may ask the AI to write (the members' only, since Dec 22)."""
    pg.route("**/ai/status*", lambda r: r.fulfill(json={"on": True, "left": 2}, headers={"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"}))


def phase(pg):
    return (view(pg) or {}).get("phase")


def press(pg, wait=SETTLE):
    """The big button at the bottom."""
    pg.wait_for_timeout(wait)
    clear_stamps([pg], wait=False)
    pg.locator(MAIN).last.click(timeout=6000)


def pick_show(pg, show):
    pg.locator(".dm-bills-tabs button").nth(SHOWS.index(show)).click()
    pg.wait_for_timeout(700)


# ------------------------------------------------------------------ one phone

def one_phone(browser, n=4, lang=LANG, w=390, h=664, name="solo", **ctx):
    """The game on one phone, at its posters, with `n` names."""
    pg = phone(browser, name, lang, players=[{"id": f"p{i}", "name": x} for i, x in enumerate(NAMES[:n])], w=w, h=h)
    if ctx.get("calm"):
        pg.emulate_media(reduced_motion="reduce")
    pg.goto(BASE + "g/drama-queens/play", wait_until="networkidle")
    pg.wait_for_selector(".dm-bills")
    pg.wait_for_timeout(900)
    return pg


def past_lots(pg):
    """抽签 (when nobody volunteered), over: the story, or a card."""
    return until(lambda: pg.locator(".dm-casting").count() == 0 and pg.locator(".dm-story, .dm-card, .dm-readcard").count() > 0, 12000)


def turn_card(pg):
    """A card, turned over: what its front says."""
    # (last act's forfeit may still be up on this phone)
    clear_stamps([pg], wait=False)
    pg.locator(".dm-card-back").click()
    pg.wait_for_timeout(1000)
    words = pg.locator(".dm-card-front").inner_text()
    # (on one phone the paper has another side: how to play it)
    if pg.locator(".dm-card-front.is-side0").count():
        press(pg, 200)
        until(lambda: pg.locator(".dm-card-front.is-side1").count() == 1, 3000)
        pg.wait_for_timeout(900)
        words += "\n" + pg.locator(".dm-card-front").inner_text()
    return words


def hold(pg, ms=1700):
    """A thumb on 按住, until the mask is off."""
    box = pg.locator(".dm-hold").bounding_box()
    pg.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    pg.mouse.down()
    pg.wait_for_timeout(ms)
    pg.mouse.up()


def room_points(pg, pick=0, star=4):
    """One phone's vote: three, two, one, everyone points; then the stars, and the mask comes off."""
    press(pg)
    until(lambda: pg.locator(".dm-count3").count() == 0, 8000)
    if pg.locator(PICKS).count():
        pg.locator(PICKS).nth(pick).click()
        press(pg)
        pg.wait_for_timeout(500)
    if pg.locator(".dm-ballot .dm-stars").count():
        pg.locator(".dm-stars").first.locator(".dm-star").nth(star - 1).click()
        pg.wait_for_timeout(200)
        hold(pg) if pg.locator(".dm-hold").count() else press(pg)
    return until(lambda: pg.locator(".dm-reveal").count() == 1, 5000)


def cut(pg):
    """收场 on the stage, or out of a reading."""
    pg.wait_for_timeout(SETTLE)
    bill = pg.locator(".dm-stage-bill.is-cut")
    (bill if bill.count() else pg.locator(".dm-act-link").first).click()


# ------------------------------------------------------------------ a table with a TV

def tv_page(browser, lang=LANG, init=None, **ctx):
    c = browser.new_context(viewport={"width": 1600, "height": 900}, device_scale_factor=1, **ctx)
    pg = c.new_page()
    settings = {"lang": lang, "sound": True, "music": False, "customPenalty": "", "players": []}
    pg.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s);" % json.dumps(json.dumps(settings)))
    if init:
        pg.add_init_script(init)
    pg._errs, pg._name = [], "tv"
    pg.on("pageerror", lambda e: pg._errs.append(str(e)))
    return pg


def join(browser, code, name, lang=LANG, init=None, w=390, h=844):
    g = phone(browser, name, lang, w=w, h=h)
    if init:
        g.add_init_script(init)
    g.goto(BASE + f"#/r/{code}", wait_until="networkidle")
    until(lambda: g.locator(".join-card input").count() or room(g))  # the door, or a seat kept from before
    if g.locator(".join-card input").count():
        g.locator(".join-card input").fill(name)
        g.locator(".join-card button[type=submit]").click()
    until(lambda: room(g))
    return g


def table(browser, n=4, lang=LANG, init=None, tv=None):
    """A TV and `n` phones, the game open at its posters: (tv, phones). The first phone is the host's."""
    tv = tv or tv_page(browser, lang, init)
    tv.goto(BASE + "#/tv?g=drama", wait_until="networkidle")
    tv.wait_for_selector(".tv-code", timeout=10000)
    tv.wait_for_timeout(600)
    tv._code = tv.locator(".tv-code").inner_text().strip()
    tv.mouse.click(800, 450)  # the click that lets a TV play sound
    phones = [join(browser, tv._code, x, lang, init) for x in NAMES[:n]]
    ok(until(lambda: len(room(phones[0])["seats"]) >= n), f"{n} phones at the TV's table")
    phones[0].wait_for_timeout(400)
    phones[0].locator(".lobby-actions .btn-primary").click()
    ok(until(lambda: (view(tv) or {}).get("id") == "drama"), "戏精大赏 opens on the TV")
    tv.wait_for_timeout(1000)
    return tv, phones


def sides(phones):
    """(whoever is on stage, in the cast's order; whoever is watching)"""
    cast = [c["pid"] for c in view(phones[0])["cast"]]
    by = {me(g): g for g in phones}
    return [by[p] for p in cast if p in by], [g for g in phones if me(g) not in cast]


def read_cards(actors, host):
    """Every actor turns their card over and says they're ready: the curtain goes up."""
    past_lots(actors[0])
    for g in actors:
        if g.locator(".dm-card-back").count():
            turn_card(g)
        press(g, 300)
        g.wait_for_timeout(250)
    return until(lambda: phase(host) == "act", 6000)


def ballot(g, k=0, star=4):
    """One phone's ballot: a suspect (or a secret), a few stars, sent."""
    clear_stamps([g], wait=False)
    g.wait_for_selector(".dm-ballot", timeout=6000)
    n = g.locator(PICKS).count()
    if n:
        g.locator(PICKS).nth(k % n).click()
    rows = g.locator(".dm-stars")
    for r in range(rows.count()):
        rows.nth(r).locator(".dm-star").nth(star - 1 if r == 0 else (r + k) % 5).click()
    press(g, 300)


def play_act(tv, phones, during=None):
    """A whole act, quickly: the cards, `during(actors, house)` while it plays, 收场, the votes, the reveal."""
    host = phones[0]
    ok(until(lambda: phase(host) == "brief", 12000), "an act is dealt")
    actors, house = sides(phones)
    ok(read_cards(actors, host), "every card read: action")
    tv.wait_for_timeout(1200)
    if during:
        during(actors, house)
    cut(actors[0])
    ok(until(lambda: phase(host) == "vote", 6000), "the vote")
    for k, g in enumerate(house or actors):
        ballot(g, k)
    ok(until(lambda: phase(host) == "reveal", 6000), "every ballot in: the reveal")
    return actors, house


def next_act(phones, tv=None):
    """Once the reveal has had its say (and the forfeit its stamp): on to the next act, or the awards."""
    host = phones[0]
    until(lambda: any(g.locator(".stamp-layer").count() for g in phones), 11000)
    clear_stamps(phones)
    for _ in range(8):
        try:
            press(host)
        except Exception:
            pass
        if until(lambda: phase(host) != "reveal", 1500):
            return True
        clear_stamps(phones, wait=False)
    return False


def finish(browser, pages):
    errors(pages)
    browser.close()
    print(f"\n{len(fails)} failed: {fails}" if fails else "\nall passed")
    sys.exit(1 if fails else 0)
