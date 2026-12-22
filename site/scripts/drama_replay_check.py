"""戏精大赏, 名场面录像回放: the big screen's camera (a fake one here) films each scene; a call from the
house and a storm of roses are marked; the scene's best moment plays back while the house votes, and the
night's best moments at the curtain call. Everything stays in the page. Three short acts, then the
ceremony. Against the local dev servers (site/README.md).

usage: python3 scripts/drama_replay_check.py [base_url] [zh|en]
Screenshots go to $SHOTS (default: /tmp/drama-replay).
"""
import json, os, sys, time
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from party_test import until, ok, fails, phone, room, view, me, clear_stamps  # noqa: E402

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173/")
LANG = next((a for a in sys.argv[1:] if a in ("zh", "en")), "zh")
OUT = os.environ.get("SHOTS", "/tmp/drama-replay")
os.makedirs(OUT, exist_ok=True)
L = {
    "curtain": {"zh": "开演", "en": "Curtain up"},
    "now": {"zh": "直接开演", "en": "Start now"},
    "cut": {"zh": "演完了，开始投票", "en": "That's a wrap: vote"},
    "next": {"zh": "下一幕", "en": "Next act"},
    "awards": {"zh": "颁奖", "en": "On to the awards"},
    "camera": {"zh": "打开摄像头", "en": "Turn the camera on"},
    "again": {"zh": "换个说法！", "en": "New choice!"},
}


def join(browser, code, name):
    g = phone(browser, name, LANG)
    g.goto(BASE + f"#/r/{code}", wait_until="networkidle")
    g.wait_for_timeout(250)
    g.locator(".join-card input").fill(name)
    g.locator(".join-card button[type=submit]").click()
    until(lambda: room(g))
    return g


def phase(pg):
    return (view(pg) or {}).get("phase")


def press(g, name, exact=False, tries=8):
    for _ in range(tries):
        clear_stamps([g], wait=False)
        g.wait_for_timeout(700)
        try:
            g.get_by_role("button", name=name, exact=exact).first.click(timeout=2000)
            return True
        except Exception:
            pass
    return False


def shot(pg, tag):
    pg.screenshot(path=os.path.join(OUT, f"{tag}-{pg._name}.png"))


def play_act(tv, phones, host, n, last):
    ok(until(lambda: phase(host) == "brief", 10000), f"act {n + 1}: the cards are dealt")
    press(host, L["now"][LANG])
    ok(until(lambda: phase(tv) == "act", 8000), "the scene plays")
    if n == 0:
        ok(until(lambda: tv.locator(".tvd-rec").count() == 1, 3000), "a red light while the scene is filmed")
        tv.wait_for_timeout(1500)
        shot(tv, "02-filming")
    cast = [c["pid"] for c in view(host)["cast"]]
    house = [g for g in phones if me(g) not in cast]
    tv.wait_for_timeout(5000)
    house[0].get_by_role("button", name=L["again"][LANG]).click()
    tv.wait_for_timeout(3000)
    # a storm of roses: four in a couple of seconds
    for _ in range(5):
        house[0].locator(".dm-toss-btn.is-rose").click()
        house[0].wait_for_timeout(480)
    tv.wait_for_timeout(6000)
    press(host, L["cut"][LANG])
    ok(until(lambda: phase(host) == "vote", 8000), "the vote")
    if n == 0:
        ok(until(lambda: tv.locator(".tvd-replay video.is-front").count() == 1, 8000), "the scene's best moment plays back while the house votes")
        playing = until(lambda: tv.evaluate("() => { const v = document.querySelector('.tvd-replay video.is-front'); return v && v.currentTime > 0.3 && !v.paused; }"), 6000)
        ok(playing, "and it really plays")
        tv.wait_for_timeout(600)
        shot(tv, "03-replay")
        ok(until(lambda: tv.locator(".tvd-replay").count() == 0, 15000), "then it's over")
    for g in house:
        clear_stamps([g], wait=False)
        g.locator(".dm-suspect").first.click()
        groups = g.locator(".dm-stars")
        for i in range(groups.count()):
            groups.nth(i).locator(".dm-star").nth(3).click()
        g.locator(".dm-ballot .btn-primary.btn-lg").click()
    ok(until(lambda: phase(host) == "reveal", 8000), "the reveal")
    host.wait_for_timeout(8600)
    clear_stamps(phones)
    press(host, L["awards" if last else "next"][LANG], exact=True)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"])
        ctx = browser.new_context(viewport={"width": 1600, "height": 900}, device_scale_factor=1, permissions=["camera", "microphone"])
        tv = ctx.new_page()
        settings = {"lang": LANG, "sound": True, "music": False, "customPenalty": "", "players": []}
        tv.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s);" % json.dumps(json.dumps(settings)))
        tv._errs, tv._name = [], "tv"
        tv.on("pageerror", lambda e: tv._errs.append(str(e)))
        tv.goto(BASE + "#/tv?g=drama", wait_until="networkidle")
        tv.wait_for_selector(".tv-code", timeout=8000)
        tv.wait_for_timeout(600)
        code = tv.locator(".tv-code").inner_text().strip()
        tv.mouse.click(800, 450)
        phones = [join(browser, code, n) for n in ["Steve", "Mia", "小林", "Jay"]]
        host = phones[0]
        ok(until(lambda: tv.locator(".tv-lobby .rt-seat:not(.rt-stool)").count() == 4), "four phones at the TV's table")
        host.locator(".lobby-actions .btn-primary").click()
        ok(until(lambda: (view(tv) or {}).get("id") == "drama"), "戏精大赏 opens on the TV")
        ok(until(lambda: tv.locator(".tvd-cam").count() == 1, 5000), "the camera's switch on the TV's playbill")
        tv.get_by_role("button", name=L["camera"][LANG]).click()
        ok(until(lambda: tv.evaluate("() => { const v = document.querySelector('.tvd-cam-preview'); return v && v.readyState >= 2; }"), 8000), "the camera on: what it sees, in a little mirror")
        shot(tv, "01-camera-on")
        host.wait_for_timeout(700)
        host.locator(".dm-setup .seg button", has_text="3").first.click()
        press(host, L["curtain"][LANG], exact=True)
        for n in range(3):
            play_act(tv, phones, host, n, n == 2)
        ok(until(lambda: phase(tv) == "end", 10000), "the curtain call")
        ok(until(lambda: tv.locator(".tvd-montage").count() == 1, 120000, 500), "the night's best moments in the ceremony")
        ok(until(lambda: tv.evaluate("() => { const v = document.querySelector('.tvd-montage video.is-front'); return v && v.currentTime > 0.3; }"), 8000), "and they play")
        tv.wait_for_timeout(500)
        shot(tv, "04-montage")
        ok(until(lambda: tv.locator(".tvd-cer.is-credits").count() == 1, 70000, 500), "then the credits")
        errs = [e for e in tv._errs if "favicon" not in e]
        ok(not errs, f"no errors on the TV: {errs[:2]}")
        browser.close()
    print(f"\n{len(fails)} failed" if fails else "\nall passed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
