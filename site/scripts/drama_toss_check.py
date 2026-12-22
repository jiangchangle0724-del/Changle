"""戏精大赏, the house: roses, tomatoes and lines sent from the phones fly at the stage, on the big screen
and on the phones' little stages; the actors see what they caught. Against the local dev servers
(site/README.md).

usage: python3 scripts/drama_toss_check.py [base_url] [zh|en]
Screenshots go to $SHOTS (default: /tmp/drama-toss).
"""
import os, sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from drama_table import BASE, LANG, finish, ok, phase, press, read_cards, shot, sides, table, until  # noqa: E402

OUT = os.environ.get("SHOTS", "/tmp/drama-toss")
OWN = {"zh": "演得太像了吧", "en": "Too real"}[LANG]
# the round window of whoever is on the TV's stage: what a throw is aimed at
ON_TV = ".tvd-theatre .dm-actor[data-pid]"


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        tv, phones = table(browser, 5)
        host = phones[0]
        for g in phones[1:3]:
            g.locator(".dm-who-me button").first.click()
        press(host)
        ok(until(lambda: phase(host) == "brief"), "the cards are dealt")
        actors, house = sides(phones)
        ok(read_cards(actors, host), "the scene plays")
        tv.wait_for_timeout(2600)  # the curtain opens, the slate claps
        ok(len(actors) >= 2 and len(house) >= 2, f"{len(actors)} on stage, {len(house)} watching")
        fan, other = house[0], house[1]
        ok(fan.locator(".dm-toss-row").count() == 1 and actors[0].locator(".dm-toss-row").count() == 0, "roses and tomatoes for those watching, not the actors")
        ok(tv.locator(ON_TV).count() == len(actors), "the TV's actors can be aimed at")

        # a rose: it flies on the TV, bursts, and lies at the actor's feet
        fan.locator(".dm-toss-btn.is-rose").click()
        ok(until(lambda: tv.locator(".dm-toss .dm-fly").count() >= 1, 2000, 40), "a rose flies on the TV")
        tv.wait_for_timeout(280)
        shot(tv, OUT, "01-rose-flying")
        ok(until(lambda: tv.locator(".dm-toss .dm-petal").count() > 0, 2000, 40), "it bursts into petals")
        shot(tv, OUT, "02-rose-petals")
        tv.wait_for_timeout(1600)
        ok(tv.locator(".dm-toss .dm-petal").count() == 0 and tv.locator(".dm-toss .dm-fly.is-rose").count() == 1, "the petals are gone, the rose lies at the actor's feet")
        shot(tv, OUT, "03-rose-landed")

        # a second screen that wants no motion: nothing flies there, the rose is simply at the feet
        calm = browser.new_context(viewport={"width": 1600, "height": 900}, reduced_motion="reduce").new_page()
        calm._name, calm._errs = "calm", []
        calm.on("pageerror", lambda e: calm._errs.append(str(e)))
        calm.goto(BASE.rstrip("/") + f"/tv/{tv._code}", wait_until="networkidle")
        ok(until(lambda: calm.locator(ON_TV).count() == len(actors), 8000), "a second big screen, with reduced motion")
        fan.wait_for_timeout(500)
        fan.locator(".dm-toss-btn.is-rose").click()
        ok(until(lambda: calm.locator(".dm-toss .dm-fly.is-rose").count() == 1, 2000, 40), "with reduced motion the rose is at the feet")
        calm.wait_for_timeout(200)
        ok(calm.locator(".dm-toss .dm-petal").count() == 0, "and no petals fly")

        # a tap on someone else on the stage throws at them, and what's thrown next goes there too;
        # a tomato: a splat that drips, then fades, on the other fan's little stage too
        fan.wait_for_timeout(500)  # (one throw every 450 ms)
        away = fan.locator(".dm-stagebox .dm-actor:not(.is-aimed) .dm-actor-pick").first
        to = away.get_attribute("aria-label")
        away.click()
        ok(until(lambda: fan.locator(".dm-stagebox .dm-actor.is-aimed .dm-actor-pick").get_attribute("aria-label") == to, 2000, 40), "a tap on the other actor aims at them")
        ok(until(lambda: tv.locator(".dm-toss .dm-fly.is-rose").count() == 3, 2000, 40), "and throws them a rose")
        fan.wait_for_timeout(500)
        fan.locator(".dm-toss-btn.is-tomato").click()
        ok(until(lambda: tv.locator(".dm-toss .dm-splat").count() >= 1, 2000, 40), "a tomato splats on the TV")
        tv.wait_for_timeout(900)
        shot(tv, OUT, "04-splat")
        shot(other, OUT, "04-splat-phone")
        ok(until(lambda: tv.locator(".dm-toss .dm-splat").count() == 0, 7000), "the splat runs and fades")

        # a shower of roses from everyone watching: the pile at one actor's feet stays small
        for _ in range(12):
            for g in house:
                g.locator(".dm-toss-btn.is-rose").click()
            house[0].wait_for_timeout(480)
        tv.wait_for_timeout(1600)
        ok(tv.locator(".dm-toss .dm-fly.is-rose").count() <= len(actors) * 10, "at most ten roses lie at each actor's feet")
        shot(tv, OUT, "05-rose-pile")

        # a line: a ready one, then one's own words
        fan.locator(".dm-say-chip:not(.is-own)").first.click()
        ok(until(lambda: tv.locator(".dm-says .dm-say").count() >= 1, 3000, 60), "a ready line flies across the TV's stage")
        tv.wait_for_timeout(1500)
        shot(tv, OUT, "06-line")
        fan.wait_for_timeout(2700)
        fan.locator(".dm-say-chip.is-own").click()
        fan.locator("input.dm-say-own, .dm-say-own input").fill(OWN)
        fan.locator(".dm-say-send").click()
        ok(until(lambda: OWN in tv.locator(".dm-says").inner_text(), 3000, 60), "a line of one's own, with the sender's name")
        tv.wait_for_timeout(1800)
        shot(tv, OUT, "07-own-line")
        shot(fan, OUT, "08-house")
        ok(until(lambda: any(g.locator(".dm-cheer-pill").count() for g in actors)), "an actor's phone shows what they caught")
        for g in actors:
            shot(g, OUT, "09-actor")
        ok(fan.locator(".dm-backdrop .dm-toss").count() == 1, "the fan's little stage has the throws too")
        finish(browser, [tv, calm, *phones])


if __name__ == "__main__":
    main()
