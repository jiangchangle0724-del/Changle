"""戏精大赏, 名场面录像回放: the big screen's camera (a fake one here) films each scene; a call from the house
and a storm of roses are marked; the scene's best moment plays back while the house votes, and the night's
best moments at the curtain call. Everything stays in the page. Three short acts, then the ceremony.
Against the local dev servers (site/README.md).

usage: python3 scripts/drama_replay_check.py [base_url] [zh|en]
Screenshots go to $SHOTS (default: /tmp/drama-replay).
"""
import os, sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from drama_table import LANG, ballot, cut, finish, next_act, ok, phase, press, read_cards, shot, sides, table, tv_page, until  # noqa: E402

OUT = os.environ.get("SHOTS", "/tmp/drama-replay")
L = {
    "camera": {"zh": "打开摄像头", "en": "Turn the camera on"},
    "again": {"zh": "换个说法！", "en": "New choice!"},
}
PLAYING = "(s) => { const v = document.querySelector(s); return !!v && v.currentTime > 0.3; }"


def play(tv, phones, n):
    host = phones[0]
    ok(until(lambda: phase(host) == "brief", 12000), f"act {n + 1}: the cards are dealt")
    actors, house = sides(phones)
    ok(read_cards(actors, host), "the scene plays")
    if n == 0:
        ok(until(lambda: tv.locator(".tvd-rec").count() == 1, 4000), "a red light while the scene is filmed")
        tv.wait_for_timeout(1500)
        shot(tv, OUT, "02-filming")
    tv.wait_for_timeout(5000)
    house[0].get_by_role("button", name=L["again"][LANG]).click()
    tv.wait_for_timeout(3000)
    # a storm of roses: five in a couple of seconds
    for _ in range(5):
        house[0].locator(".dm-toss-btn.is-rose").click()
        house[0].wait_for_timeout(480)
    tv.wait_for_timeout(6000)
    cut(actors[0])
    ok(until(lambda: phase(host) == "vote", 8000), "the vote")
    if n == 0:
        ok(until(lambda: tv.locator(".tvd-replay video.is-front").count() == 1, 8000), "the scene's best moment plays back while the house votes")
        ok(until(lambda: tv.evaluate(PLAYING, ".tvd-replay video.is-front"), 6000), "and it really plays")
        tv.wait_for_timeout(600)
        shot(tv, OUT, "03-replay")
        ok(until(lambda: tv.locator(".tvd-replay").count() == 0, 15000), "then it's over")
    for k, g in enumerate(house):
        ballot(g, k)
    ok(until(lambda: phase(host) == "reveal", 8000), "the reveal")
    ok(next_act(phones), "on we go")


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"])
        tv, phones = table(browser, 4, tv=tv_page(browser, permissions=["camera", "microphone"]))
        ok(until(lambda: tv.locator(".tvd-cam").count() == 1, 5000), "the camera's switch on the TV's playbill")
        tv.get_by_role("button", name=L["camera"][LANG]).click()
        ok(until(lambda: tv.evaluate("() => { const v = document.querySelector('.tvd-cam-preview'); return !!v && v.readyState >= 2; }"), 8000), "the camera on: what it sees, in a little mirror")
        shot(tv, OUT, "01-camera-on")
        press(phones[0])
        for n in range(3):
            play(tv, phones, n)
        ok(until(lambda: phase(tv) == "end", 10000), "the curtain call")
        ok(until(lambda: tv.locator(".tvd-montage").count() == 1, 120000, 500), "the night's best moments in the ceremony")
        ok(until(lambda: tv.evaluate(PLAYING, ".tvd-montage video.is-front"), 8000), "and they play")
        tv.wait_for_timeout(500)
        shot(tv, OUT, "04-montage")
        ok(until(lambda: tv.locator(".tvd-cer.is-credits").count() == 1, 70000, 500), "then the credits")
        finish(browser, [tv, *phones])


if __name__ == "__main__":
    main()
