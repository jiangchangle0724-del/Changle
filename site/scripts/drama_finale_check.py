"""戏精大赏, the curtain call: three acts with roses, tomatoes and votes, then the awards ceremony on
the big screen and the phones (in step, on the room's clock), the podium, the credits rolling, and
the poster of the night to save. Against the local dev servers (site/README.md).

usage: python3 scripts/drama_finale_check.py [base_url] [zh|en]
Screenshots go to $SHOTS (default: /tmp/drama-finale).
"""
import base64, json, os, sys, time
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from party_test import until, ok, fails, phone, room, view, me, clear_stamps  # noqa: E402

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173/")
LANG = next((a for a in sys.argv[1:] if a in ("zh", "en")), "zh")
OUT = os.environ.get("SHOTS", "/tmp/drama-finale")
os.makedirs(OUT, exist_ok=True)
L = {
    "curtain": {"zh": "开演", "en": "Curtain up"},
    "now": {"zh": "直接开演", "en": "Start now"},
    "cut": {"zh": "演完了，开始投票", "en": "That's a wrap: vote"},
    "next": {"zh": "下一幕", "en": "Next act"},
    "awards": {"zh": "颁奖", "en": "On to the awards"},
    "skip": {"zh": "直接看结果", "en": "Skip to the results"},
    "poster": {"zh": "保存今晚的战报", "en": "Save tonight's poster"},
}


def tv_page(browser):
    ctx = browser.new_context(viewport={"width": 1600, "height": 900}, device_scale_factor=1)
    pg = ctx.new_page()
    settings = {"lang": LANG, "sound": True, "music": False, "customPenalty": "", "players": []}
    pg.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s);" % json.dumps(json.dumps(settings)))
    pg._errs = []
    pg.on("pageerror", lambda e: pg._errs.append(str(e)))
    pg.on("console", lambda m: pg._errs.append("console: " + m.text) if m.type == "error" else None)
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


def phase(pg):
    return (view(pg) or {}).get("phase")


def press(g, name, exact=False, tries=8):
    """A tap that waits out a new button's moment and any penalty stamp."""
    for _ in range(tries):
        clear_stamps([g], wait=False)
        g.wait_for_timeout(700)
        try:
            g.get_by_role("button", name=name, exact=exact).first.click(timeout=2000)
            return True
        except Exception:
            pass
    return False


def play_act(tv, phones, host, last):
    ok(until(lambda: phase(host) == "brief", 10000), "the cards are dealt")
    press(host, L["now"][LANG])
    ok(until(lambda: phase(tv) == "act", 8000), "the scene plays")
    cast = [c["pid"] for c in view(host)["cast"]]
    house = [g for g in phones if me(g) not in cast]
    for k, g in enumerate(house):
        g.locator(".dm-toss-btn.is-rose").click()
        g.wait_for_timeout(500)
        if k == 0:
            g.locator(".dm-toss-btn.is-tomato").click()
            g.wait_for_timeout(500)
    tv.wait_for_timeout(1200)
    press(host, L["cut"][LANG])
    ok(until(lambda: phase(host) == "vote", 8000), "the vote")
    for g in house:
        clear_stamps([g], wait=False)
        g.locator(".dm-suspect").first.click()
        groups = g.locator(".dm-stars")
        for i in range(groups.count()):
            groups.nth(i).locator(".dm-star").nth(3 if i == 0 else 1).click()
        g.locator(".dm-ballot .btn-primary.btn-lg").click()
    ok(until(lambda: phase(host) == "reveal", 8000), "the reveal")
    host.wait_for_timeout(8600)  # the stamp lands
    clear_stamps(phones)
    press(host, L["awards" if last else "next"][LANG], exact=True)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        tv = tv_page(browser)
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
        host.wait_for_timeout(700)
        host.locator(".dm-setup .seg button", has_text="3").first.click()
        ok(until(lambda: (view(host) or {}).get("total") == 3), "three acts")
        press(host, L["curtain"][LANG], exact=True)
        for n in range(3):
            play_act(tv, phones, host, n == 2)
        ok(until(lambda: phase(tv) == "end", 10000), "the curtain call")
        v = view(host)
        ok(len(v.get("acts") or []) == 3 and v.get("endsAt", 0) > 0, "the night's three acts, for the awards and the credits")

        seen = set()
        fan = phones[1]
        end = time.time() + 150
        while time.time() < end and "done" not in seen:
            cls = tv.locator(".tvd-cer").get_attribute("class") or ""
            k = next((x[3:] for x in cls.split() if x.startswith("is-")), "")
            if k == "award":
                k = "award-open" if tv.locator(".tvd-award.is-open").count() else "award"
            if k and k not in seen:
                seen.add(k)
                tv.wait_for_timeout(1300 if k != "credits" else 5000)
                shot(tv, f"10-{k}")
                if k in ("award", "award-open"):
                    shot(fan, f"11-{k}")
            tv.wait_for_timeout(200)
        ok({"intro", "award", "award-open", "podium", "credits", "done"} <= seen, f"the ceremony: {sorted(seen)}")
        ok(until(lambda: tv.locator(".tvd-poster-img").count() == 1, 8000), "the poster on the big screen")
        shot(tv, "12-poster")

        # a phone: the results, every award, the poster to save
        ok(fan.locator(".dm-awards .dm-award").count() >= 1, "every award on the phone, once the ceremony is over")
        shot(fan, "13-results")
        fan.get_by_role("button", name=L["poster"][LANG]).click()
        ok(until(lambda: fan.locator(".dm-poster-img").count() == 1, 10000), "the poster is drawn on the phone")
        fan.wait_for_timeout(400)
        shot(fan, "14-poster-sheet")
        data = fan.evaluate("""async () => {
            const img = document.querySelector('.dm-poster-img');
            const b = await (await fetch(img.src)).blob();
            return await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); });
        }""")
        with open(os.path.join(OUT, "poster.png"), "wb") as f:
            f.write(base64.b64decode(data.split(",", 1)[1]))
        for pg in [tv, *phones]:
            errs = [e for e in pg._errs if "favicon" not in e]
            ok(not errs, f"no errors on {pg._name}: {errs[:2]}")
        browser.close()
    print(f"\n{len(fails)} failed" if fails else "\nall passed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
