"""戏精大赏 on one phone: a whole night, then the curtain call. Three players, three short acts; the ceremony
waits for the night's last stamp, then runs on the phone: the opening, the awards one by one, the podium,
and three more acts for whoever wants them. Against the local dev servers (site/README.md).

usage: python3 scripts/drama_solo_finale_check.py [base_url] [zh|en]
Screenshots go to $SHOTS (default: /tmp/drama-solo).
"""
import os, sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from drama_table import clear_stamps, cut, finish, ok, one_phone, past_lots, press, room_points, shot, turn_card, until  # noqa: E402

OUT = os.environ.get("SHOTS", "/tmp/drama-solo")


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        pg = one_phone(browser, 3)
        press(pg)
        for act in range(3):
            ok(past_lots(pg), f"act {act + 1}: the story")
            press(pg, 1300)
            pg.wait_for_timeout(700)
            while pg.locator(".dm-card-back").count():
                turn_card(pg)
                press(pg, 200)
                pg.wait_for_timeout(600)
            pg.wait_for_timeout(1300)
            cut(pg)
            ok(until(lambda: pg.locator(".dm-ballot").count() == 1, 5000) and room_points(pg), "voted, and revealed")
            until(lambda: pg.locator(".stamp-layer").count() == 1, 11000)
            if act < 2:
                clear_stamps([pg])
                press(pg)
        # the last act's stamp is still up: the ceremony waits for it
        clear_stamps([pg])
        press(pg)
        ok(until(lambda: pg.locator(".dm-cer").count() == 1, 8000), "the curtain call")
        shot(pg, OUT, "1-waiting")
        clear_stamps([pg])
        ok(until(lambda: pg.locator(".dm-cer .dm-award").count() >= 1, 20000), "the awards, one by one")
        shot(pg, OUT, "2-award")
        ok(until(lambda: pg.locator(".dm-cer .dm-awards").count() == 1, 70000, 400), "then all of them, and the podium")
        pg.wait_for_timeout(900)
        shot(pg, OUT, "3-results")
        press(pg)
        ok(until(lambda: pg.locator(".dm-casting, .dm-story").count() > 0, 8000), "three more acts")
        finish(browser, [pg])


if __name__ == "__main__":
    main()
