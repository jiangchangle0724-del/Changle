"""戏精大赏, the curtain call: three acts with roses, tomatoes and votes, then the awards ceremony on the big
screen and the phones (in step, on the room's clock), everyone in costume; the bows, the credits rolling, and
the poster of the night to save. Against the local dev servers (site/README.md).

usage: python3 scripts/drama_finale_check.py [base_url] [zh|en]
Screenshots go to $SHOTS (default: /tmp/drama-finale).
"""
import base64, os, sys, time
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from drama_table import LANG, clear_stamps, finish, next_act, ok, phase, play_act, press, shot, table, until, view  # noqa: E402

OUT = os.environ.get("SHOTS", "/tmp/drama-finale")
POSTER = {"zh": "保存今晚的战报", "en": "Save tonight's poster"}[LANG]


def cheer(actors, house):
    for k, g in enumerate(house):
        g.locator(".dm-toss-btn.is-rose").click()
        g.wait_for_timeout(500)
        if k == 0:
            g.locator(".dm-toss-btn.is-tomato").click()
            g.wait_for_timeout(500)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        tv, phones = table(browser, 4)
        host = phones[0]
        ok(view(host)["total"] == 3, "three acts, unless the host says otherwise")
        press(host)
        for _ in range(3):
            play_act(tv, phones, cheer)
            ok(next_act(phones), "on we go")
        ok(until(lambda: phase(tv) == "end", 10000), "the curtain call")
        v = view(host)
        ok(len(v.get("acts") or []) == 3 and v.get("endsAt", 0) > 0, "the night's three acts, for the awards and the credits")

        seen = set()
        fan = phones[1]
        asked = shadow = mine = False
        end = time.time() + 150
        while time.time() < end and "done" not in seen:
            cls = tv.locator(".tvd-cer").get_attribute("class") or ""
            k = next((x[3:] for x in cls.split() if x.startswith("is-")), "")
            if k == "award":
                k = "award-open" if tv.locator(".tvd .dm-gala.is-open").count() else "award"
            if k and k not in seen:
                seen.add(k)
                tv.wait_for_timeout(1300 if k != "credits" else 5000)
                shot(tv, OUT, f"10-{k}")
                if k in ("award", "award-open"):
                    shot(fan, OUT, f"11-{k}")
            # while it's on: nobody is asked who's on next, a lone name is only a shadow, and whoever wins hears it's them
            if k.startswith("award"):
                asked = asked or any(g.evaluate("() => !!document.querySelector('.dm-cer.is-live') && !!document.querySelector('.dm-who')") for g in phones)
                names = tv.evaluate("() => [...document.querySelectorAll('.tvd .dm-gala.is-secret:not(.is-open) .dm-plaque strong')].map((x) => x.textContent)")
                shadow = shadow or any(x != "?" for x in names)
                mine = mine or any(g.locator(".dm-gala-say.is-mine").count() for g in phones)
            tv.wait_for_timeout(200)
        ok({"intro", "award", "award-open", "podium", "credits", "done"} <= seen, f"the ceremony: {sorted(seen)}")
        ok(not asked and not shadow and mine, f"nothing else asked meanwhile, no name under a shadow, and the winner's own phone says so ({asked}, {shadow}, {mine})")
        ok(until(lambda: tv.locator(".tvd-poster-img").count() == 1, 8000), "the poster on the big screen")
        shot(tv, OUT, "12-poster")
        ok(until(lambda: tv.evaluate("() => { const i = document.querySelector('.tvd-poster-img'); return i?.complete && i.naturalWidth === 1080 && i.naturalHeight === 1440 && /头版|front page/i.test(document.querySelector('.tvd-poster-say').textContent); }"), 30000), "then the night's front pages, in turn")
        tv.wait_for_timeout(900)
        shot(tv, OUT, "12-front-page")

        # a phone: the results, every award, the poster to save
        # (whoever came last has one more forfeit, once the ceremony is over)
        fan.wait_for_timeout(1500)
        clear_stamps([fan])
        ok(fan.locator(".dm-prizes li").count() >= 1, "every award on the phone, once the ceremony is over")
        ok(until(lambda: fan.locator(".dm-pile li").count() == 3, 6000), "three acts, three front pages")
        shot(fan, OUT, "13-results")
        fan.locator(".dm-pile").scroll_into_view_if_needed()
        shot(fan, OUT, "13-front-pages")
        fan.locator(".dm-pile li button").nth(1).click()
        ok(until(lambda: fan.locator("dialog[open] img.dm-poster-img").count() == 1, 9000), "a tap opens one, to keep")
        fan.wait_for_timeout(400)
        shot(fan, OUT, "13-page")
        fan.locator("dialog[open] button").first.click()
        fan.wait_for_timeout(500)
        fan.get_by_role("button", name=POSTER).click()
        ok(until(lambda: fan.locator("dialog[open] .dm-poster-img").count() == 1, 10000), "the poster is drawn on the phone")
        fan.wait_for_timeout(400)
        shot(fan, OUT, "14-poster-sheet")
        data = fan.evaluate("""async () => {
            const img = document.querySelector('dialog[open] .dm-poster-img');
            const b = await (await fetch(img.src)).blob();
            return await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); });
        }""")
        with open(os.path.join(OUT, "poster.png"), "wb") as f:
            f.write(base64.b64decode(data.split(",", 1)[1]))
        finish(browser, [tv, *phones])


if __name__ == "__main__":
    main()
