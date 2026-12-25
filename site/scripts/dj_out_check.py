"""打碟 · DJ Booth, songs only YouTube itself plays (Steve on Dec 25: "我希望这个网站可以放所有的音乐，不需要自己上传的那种"), in browsers:
an iPhone as the TV and two phones.

YouTube shows some videos to signed-in adults alone, and some owners keep theirs off other sites. On a phone: a link of
one says so and goes on the 歌单 all the same; so does another app's link of a song with no video that plays here (looked
for once more, with nothing left out), and one that comes up in a search says what it is. On the TV its turn has a button
in the video's place, a plain link to it on YouTube; the phones say to tap it, and hold nothing they can't. Back too soon,
the button's there again; back after it, the next song is on, the DJ never heard between. That page loaded again
meanwhile, as an iPhone does: 接着放, and on. Nobody taps: the night goes on without it.

Needs the two local servers (site/README.md). YouTube's player stands in (dj_night.py), its own page too.
usage: python3 scripts/dj_out_check.py [zh|en]
"""
import json, os, sys
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from dj_night import BASE, L, OUT, ask, deck, fails, new_tv, ok, open_tv, right_place, said, shot, sit, until, vid, yt  # noqa: E402

IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1"
AGE, KEPT, WILD = "ageageage01", "keptkept_02", "wildwild_03"
HDR = {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"}
searched = []


def yt_more(route):
    """The rooms server's lookups for these songs (the rest: dj_night.py's)."""
    u = urlparse(route.request.url)
    q = {k: x[0] for k, x in parse_qs(u.query).items()}
    say = lambda body, status=200: route.fulfill(status=status, body=json.dumps(body), headers=HDR)
    if u.path.endswith("/yt/info") and q.get("id") == AGE:
        return say({"error": "none", "why": "age", "t": "Loud Band - Not For Kids (Official Video)", "a": "Loud Band"}, 404)
    if u.path.endswith("/yt/search"):
        searched.append((q["q"], "any" in q))
        if "Only There" in q["q"]:  # nothing of it plays here, and the first look doesn't even say so
            return say({"hits": [{"id": vid("else"), "t": "Loud Band - Something Else", "a": "Loud Band"}], "out": [{"id": KEPT, "t": "Loud Band - Only There", "a": "Loud Band", "why": "site"}] if "any" in q else []})
        if q["q"] == "wild night":
            return say({"hits": [{"id": vid("wild1"), "t": "Wild Night (cover)", "a": "Somebody"}], "out": [{"id": WILD, "t": "Loud Band - Wild Night", "a": "Loud Band", "why": "age"}, {"id": vid("gone"), "t": "Wild Night", "a": "x", "why": "gone"}]})
    return route.fallback()


def away(tv, on):
    """this page out of sight (its phone in the YouTube app), or back"""
    tv.evaluate("(on) => { window.__away = on; document.dispatchEvent(new Event('visibilitychange')); }", on)


with sync_playwright() as p:
    phones_in = p.chromium.launch()
    tv_in = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    ctx = tv_in.new_context(viewport={"width": 852, "height": 393}, user_agent=IPHONE, has_touch=True, is_mobile=True, device_scale_factor=2)
    ctx.route("https://www.youtube.com/watch**", lambda r: r.fulfill(status=200, body="<title>YouTube</title><p>YouTube</p>", headers={"Content-Type": "text/html"}))
    tv = new_tv(tv_in, ctx)
    tv.add_init_script("Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (window.__away ? 'hidden' : 'visible') });")
    code = open_tv(tv)
    amy, ben = sit(phones_in, code, "Amy"), sit(phones_in, code, "Ben")
    for g in (amy, ben, tv):
        g.route("http://127.0.0.1:8787/api/yt/**", yt_more)
    tv.locator(".tvx-start").tap()
    ok(until(lambda: deck(tv).get("grid"), 30000), "the night starts")
    on = lambda: deck(tv).get("song") or {}
    waiting = lambda: [r for r in ([deck(amy).get("up")] + (deck(amy).get("reqs") or [])) if r]

    print("== a link of a video for signed-in adults")
    box = amy.locator(".djr-search input")
    box.fill(f"https://youtu.be/{AGE}?si=abc")
    ok(until(lambda: L("照样点", "Add it anyway") in said(amy, ".djr-found .ui-empty"), 8000), f"it says why, and that it plays all the same ({said(amy, '.djr-found')})")
    ok(L("只给登录的成年人看", "signed-in adults") in said(amy, ".djr-found h2") and "Not For Kids" in said(amy, ".djr-found .ui-empty-body"), "(its name, and why)")
    ok(L("找同一首歌", "Find the same song") in said(amy, ".djr-found .djr-more"), "or the same song from another video")
    shot(amy, "out-1-link")
    amy.locator(".djr-found .ui-empty button").click()
    ok(until(lambda: on().get("yt") == AGE and on().get("out"), 25000), "照样点: on the 歌单, and its turn comes")
    ok(until(lambda: tv.locator(".tvx-out").count() == 1, 4000), "the TV has a button for it, in the video's place")
    link = tv.locator(".tvx-out a.tvx-start")
    ok(link.get_attribute("href") == f"https://www.youtube.com/watch?v={AGE}" and link.get_attribute("target") == "_blank", "a plain link to it on YouTube, this page left as it is")
    b = link.bounding_box()
    ok(b["height"] >= 44 and b["width"] >= 120, f"big enough for a finger on that phone ({b['width']:.0f} by {b['height']:.0f})")
    ok("Not For Kids" in said(tv, ".tvx-out h2"), f"its name ({said(tv, '.tvx-out h2')})")
    skip = tv.locator(".tvx-out button")
    ok(skip.bounding_box()["height"] >= 44, "and a way past it")
    ok(until(lambda: L("去电视上点一下", "Tap the TV") in said(ben, ".djr-nudge"), 5000), f"the phones say to tap it ({said(ben, '.djr-nudge')})")
    ok(ben.locator(".djr-mini .djr-key.is-main").is_disabled() and not ben.locator(".djr-mini .djr-key").nth(2).is_disabled(), "暂停 has nothing to hold; 切歌 works")
    ok(L("在 YouTube 里放", "On YouTube") in said(ben, ".djr-now-a"), f"their player says where it plays ({said(ben, '.djr-now-a')})")
    tv.wait_for_timeout(1500)
    shot(tv, "out-2-tv")
    shot(ben, "out-2-phone")
    ask(ben, "晴天")
    ok(until(lambda: (deck(tv).get("up") or {}).get("yt") == vid("晴天"), 8000), "another song waits")

    print("== opened there, back too soon, then after it")
    with ctx.expect_page() as pop:
        link.tap()
    ok(pop.value.url.endswith(AGE), "a tap opens it on YouTube")
    pop.value.close()
    away(tv, True)
    ok(until(lambda: L("在 YouTube 里放着", "It's playing on YouTube") in said(ben, ".djr-nudge"), 5000), f"the phones know ({said(ben, '.djr-nudge')})")
    ok(tv.evaluate("() => window.__djBooth.away?.() ?? true"), "(the DJ gives way)")
    away(tv, False)
    tv.wait_for_timeout(1200)
    ok(on().get("yt") == AGE and L("去 YouTube 放", "Play on YouTube") in said(tv, ".tvx-out"), "back at once: the button's there again")
    ok(until(lambda: L("去电视上点一下", "Tap the TV") in said(ben, ".djr-nudge"), 5000), "and the phones say to tap it")
    with ctx.expect_page() as pop:
        link.tap()
    pop.value.close()
    away(tv, True)
    tv.wait_for_timeout(1500)
    shot(tv, "out-3-tv-there")
    ok(not said(ben, ".djr-tv"), "(no TV gone, on the phones)")
    tv.wait_for_timeout(10500)
    ok(on().get("yt") == AGE, "it plays there as long as it takes")
    away(tv, False)
    ok(until(lambda: on().get("yt") == vid("晴天"), 4000), "back on the page: the next song is on")
    ok(until(lambda: tv.locator(".tvx-out").count() == 0 and (yt(tv) or {}).get("state") == 1, 12000), "and plays")
    right_place(tv, "the next song")
    ok(not said(ben, ".djr-nudge.is-warn"), "the phones have nothing to say")

    print("== another app's link of a song nothing here plays")
    searched.clear()
    box.fill("分享Loud Band的单曲《Only There》https://y.music.163.com/m/song?id=123456 (@网易云音乐)")
    ok(until(lambda: L("照样点", "Add it anyway") in said(amy, ".djr-found .ui-empty"), 12000), f"looked for once more, with nothing left out ({searched}; {said(amy, '.djr-found')})")
    ok([x[1] for x in searched] == [False, True], f"(two looks, no more: {searched})")
    shot(amy, "out-4-named")
    amy.locator(".djr-found .ui-empty button").click()
    ok(until(lambda: any(r.get("yt") == KEPT and r.get("out") for r in waiting()), 8000), "on the 歌单")
    amy.locator(".djr-tabs button").nth(1).click()
    ok(until(lambda: L("在 YouTube 里放", "plays on YouTube") in said(amy, ".djr-q"), 4000), f"its row says where it plays ({said(amy, '.djr-q')})")
    shot(amy, "out-5-queue")
    amy.locator(".djr-tabs button").nth(0).click()

    print("== one that comes up in a search")
    bbox = ben.locator(".djr-search input")
    bbox.fill("wild night")
    bbox.press("Enter")
    ok(until(lambda: L("电视上点一下", "tap the TV") in said(ben, ".djr-found .djr-songs"), 12000), f"it says what it is, under the ones that play here ({said(ben, '.djr-found .djr-songs')})")
    rows = ben.locator(".djr-found .djr-song")
    ok("cover" in rows.nth(rows.count() - 2).inner_text() and L("电视上点一下", "tap the TV") in rows.last.inner_text(), "last, and the one that's gone isn't there")
    shot(ben, "out-6-search")
    rows.last.click()
    ok(until(lambda: any(r.get("yt") == WILD and r.get("out") for r in waiting()), 8000), "asked for in one tap")

    print("== the page loaded again while its phone was away")
    amy.locator(".djr-mini .djr-key").nth(2).click()
    ok(until(lambda: on().get("yt") == KEPT, 20000), f"切歌: the next is one of those ({on().get('yt')})")
    ok(until(lambda: tv.locator(".tvx-out a.tvx-start").count() == 1, 5000), "its button")
    with ctx.expect_page() as pop:
        tv.locator(".tvx-out a.tvx-start").tap()
    pop.value.close()
    tv.wait_for_timeout(11000)
    tv.reload(wait_until="domcontentloaded")
    ok(until(lambda: on().get("yt") == KEPT, 20000), "the page loads again, the same song on")
    tv.locator(".tvx-start").first.tap()
    ok(until(lambda: on().get("yt") == WILD, 15000), f"接着放: straight on with the next ({on().get('yt')})")

    print("== nobody taps")
    ok(until(lambda: tv.locator(".tvx-out").count() == 1, 8000), "its button")
    left = int("".join(c for c in said(tv, ".tvx-out button") if c.isdigit()) or 0)
    ok(40 < left <= 60, f"it says how long it waits ({left} s)")
    ok(until(lambda: on().get("yt") != WILD, 70000, 500), "the night goes on without it")
    ok(not tv._errs, f"no errors on the TV ({tv._errs})")
    tv.close()

print("all fine" if not fails else f"{len(fails)} wrong: {fails}")
sys.exit(1 if fails else 0)
