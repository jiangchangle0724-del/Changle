"""戏精大赏, the house: roses, tomatoes and lines sent from the phones fly at the stage, on the big
screen and on the phones' little stages; the actors see what they caught. Against the local dev
servers (site/README.md).

usage: python3 scripts/drama_toss_check.py [base_url] [zh|en]
Screenshots go to $SHOTS (default: /tmp/drama-toss).
"""
import os, re, sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from party_test import until, ok, fails, phone, room, view, me, clear_stamps  # noqa: E402

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173/")
LANG = next((a for a in sys.argv[1:] if a in ("zh", "en")), "zh")
OUT = os.environ.get("SHOTS", "/tmp/drama-toss")
os.makedirs(OUT, exist_ok=True)
L = {
    "curtain": {"zh": "开演", "en": "Curtain up"},
    "now": {"zh": "直接开演", "en": "Start now"},
    "line": {"zh": "飘一句弹幕", "en": "Send a line across the stage"},
    "own": {"zh": "演得太像了吧", "en": "Too real"},
}


def tv_page(browser):
    import json as js
    ctx = browser.new_context(viewport={"width": 1600, "height": 900}, device_scale_factor=1)
    pg = ctx.new_page()
    settings = {"lang": LANG, "sound": True, "music": False, "customPenalty": "", "players": []}
    pg.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s);" % js.dumps(js.dumps(settings)))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
    pg._errs = errs
    pg._name = "tv"
    return pg


def join(browser, code, name):
    g = phone(browser, name, LANG)
    g.goto(BASE + f"#/r/{code}", wait_until="networkidle")
    g.wait_for_timeout(250)
    g.locator(".join-card input").fill(name)
    g.locator(".join-card button[type=submit]").click()
    until(lambda: room(g))
    return g


def shot(pg, tag):
    pg.screenshot(path=os.path.join(OUT, f"{tag}-{pg._name}.png"))


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        tv = tv_page(browser)
        tv.goto(BASE + "#/tv?g=drama", wait_until="networkidle")
        tv.wait_for_selector(".tv-code", timeout=8000)
        tv.wait_for_timeout(600)
        code = tv.locator(".tv-code").inner_text().strip()
        tv.mouse.click(800, 450)  # the click that lets the TV play sound
        names = ["Steve", "Mia", "小林", "Jay"]
        phones = [join(browser, code, n) for n in names]
        host = phones[0]
        ok(until(lambda: tv.locator(".tv-lobby .rt-seat:not(.rt-stool)").count() == len(names)), "four phones at the TV's table")
        host.locator(".lobby-actions .btn-primary").click()
        ok(until(lambda: (view(tv) or {}).get("id") == "drama"), "戏精大赏 opens on the TV")
        host.wait_for_timeout(800)
        host.get_by_role("button", name=L["curtain"][LANG], exact=True).click()
        ok(until(lambda: (view(host) or {}).get("phase") == "brief"), "the cards are dealt")
        # (a button that has just come up takes no tap for a moment: a double tap's second)
        host.wait_for_timeout(800)
        host.get_by_role("button", name=L["now"][LANG]).click()
        ok(until(lambda: (view(tv) or {}).get("phase") == "act"), "the scene plays")
        tv.wait_for_timeout(1800)  # the curtain opens, the slate claps

        cast = [c["pid"] for c in view(host)["cast"]]
        house = [g for g in phones if me(g) not in cast]
        actors = [g for g in phones if me(g) in cast]
        ok(len(cast) >= 2 and len(house) >= 1, f"{len(cast)} on stage, {len(house)} watching")
        fan = house[0]
        ok(fan.locator(".dm-toss-pad").count() == 1 and actors[0].locator(".dm-toss-pad").count() == 0, "the pad is for those watching, not the actors")
        ok(tv.locator(".dm-actor[data-pid]").count() == len(cast), "the TV's actors can be aimed at")

        # a rose: it flies on the TV, bursts, and lies at the actor's feet
        fan.locator(".dm-toss-btn.is-rose").click()
        ok(until(lambda: tv.locator(".dm-toss .dm-fly").count() >= 1, 2000, 40), "a rose flies on the TV")
        tv.wait_for_timeout(280)
        shot(tv, "01-rose-flying")
        ok(until(lambda: tv.locator(".dm-toss .dm-petal").count() > 0, 2000, 40), "it bursts into petals")
        shot(tv, "02-rose-petals")
        tv.wait_for_timeout(1600)
        ok(tv.locator(".dm-toss .dm-petal").count() == 0 and tv.locator(".dm-toss .dm-fly.is-rose").count() == 1, "the petals are gone, the rose lies at the actor's feet")
        shot(tv, "03-rose-landed")
        ok(until(lambda: fan.locator(".dm-toss-tally").count() >= 1), "the fan's phone counts it")

        # a second screen that wants no motion: nothing flies there, the rose is simply at the feet
        calm = browser.new_context(viewport={"width": 1600, "height": 900}, reduced_motion="reduce").new_page()
        calm._name, calm._errs = "calm", []
        calm.on("pageerror", lambda e: calm._errs.append(str(e)))
        calm.goto(BASE.rstrip("/") + f"/tv/{code}", wait_until="networkidle")
        ok(until(lambda: calm.locator(".dm-actor[data-pid]").count() == len(cast), 8000), "a second big screen, with reduced motion")
        fan.wait_for_timeout(500)
        fan.locator(".dm-toss-btn.is-rose").click()
        ok(until(lambda: calm.locator(".dm-toss .dm-fly.is-rose").count() == 1, 2000, 40), "with reduced motion the rose is at the feet")
        calm.wait_for_timeout(200)
        ok(calm.locator(".dm-toss .dm-petal").count() == 0, "and no petals fly")

        # a tomato at the second actor: a splat that drips, then fades; the other fan sees it on their little stage
        other = house[1] if len(house) > 1 else fan
        other.evaluate("() => window.scrollTo(0, 0)")
        fan.locator(".dm-toss-chip").nth(1).click()
        fan.wait_for_timeout(500)
        fan.locator(".dm-toss-btn.is-tomato").click()
        ok(until(lambda: tv.locator(".dm-toss .dm-splat").count() == 1, 2000, 40), "a tomato splats on the TV")
        tv.wait_for_timeout(900)
        shot(tv, "04-splat")
        shot(other, "04-splat-phone")
        ok(until(lambda: tv.locator(".dm-toss .dm-splat").count() == 0, 7000), "the splat runs and fades")

        # a shower of roses from everyone watching: the pile at one actor's feet stays small
        for _ in range(12):
            for g in house:
                g.locator(".dm-toss-btn.is-rose").click()
            house[0].wait_for_timeout(480)
        tv.wait_for_timeout(1600)
        ok(tv.locator(".dm-toss .dm-fly.is-rose").count() <= 2 * 10, "at most ten roses lie at each actor's feet")
        shot(tv, "05-rose-pile")

        # a line: a ready one, then one's own words
        fan.get_by_role("button", name=L["line"][LANG]).click()
        fan.locator(".dm-say-chip").nth(1).click()
        ok(until(lambda: tv.locator(".dm-says .dm-say").count() >= 1, 3000, 60), "a ready line flies across the TV's stage")
        tv.wait_for_timeout(1500)
        shot(tv, "06-line")
        fan.wait_for_timeout(2700)
        fan.locator(".dm-say-own input").fill(L["own"][LANG])
        fan.locator(".dm-say-own button[type=submit]").click()
        ok(until(lambda: L["own"][LANG] in tv.locator(".dm-says").inner_text(), 3000, 60), "a line of one's own, with the sender's name")
        tv.wait_for_timeout(1800)
        shot(tv, "07-own-line")
        shot(fan, "08-pad")
        ok(until(lambda: actors[0].locator(".dm-cheer-pill").count() == 1 or actors[1].locator(".dm-cheer-pill").count() == 1), "an actor's phone shows what they caught")
        for g in actors:
            shot(g, "09-actor")
        ok(fan.locator(".dm-backdrop .dm-toss").count() == 1, "the fan's little stage has the throws too")

        for pg in [tv, calm, *phones]:
            errs = [e for e in pg._errs if "favicon" not in e]
            ok(not errs, f"no errors on {pg._name}: {errs[:2]}")
        browser.close()
    print(f"\n{len(fails)} failed" if fails else "\nall passed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
