"""打碟 · DJ Booth: KTV 模式 on the phone's 点歌 page (Dec 25), a TV and two phones, YouTube standing in. On, every song asked
for is its KTV version, theirs to sing; one that has none says so and plays the original; one whose KTV version YouTube keeps
to its own site plays the next one; a search is for KTV versions too; the day's searches used up; a song shared from another app; the switch kept for the night, on that phone only.

Needs the two local servers (site/README.md).
usage: python3 scripts/dj_ktv_check.py [zh|en] [--axe]
"""
import json, os, re, sys
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from dj_night import BASE, L, LANG, OUT, deck, fails, new_tv, ok, open_tv, said, shot, sit, tell, until, vid, waits  # noqa: E402

AXE = "--axe" in sys.argv
asked, mode = [], {"none": set(), "more": set(), "quota": False}


def yt(route):
    """YouTube as it answers a search with KTV in it: something else first, and one to sing to, unless there's none"""
    u = urlparse(route.request.url)
    q = parse_qs(u.query).get("q", [""])[0]
    if "/yt/search" not in route.request.url:
        return route.fulfill(status=200, body="{}", headers={"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"})
    asked.append(q)
    song = re.sub(r"\s*(KTV|karaoke)$", "", q)
    sings = song != q
    hits = [{"id": vid("mv" + song), "t": f"{song} 官方MV", "a": "Official", "s": 240}, {"id": vid("mix" + song), "t": f"{song} KTV 必点串烧 Karaoke mix", "a": "Hits", "s": 5400}]
    if sings and not any(n in song for n in mode["none"]):
        hits += [{"id": vid(n + song), "t": f"{song}【KTV 伴奏】Karaoke", "a": "KTV", "s": 250} for n in (["ktv", "ktv2", "ktv3"] if song in mode["more"] else ["ktv"])]
    elif sings:
        hits = hits[:1]
    body = {"quota": True} if mode["quota"] else {"hits": hits}
    route.fulfill(status=200, body=json.dumps(body), headers={"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"})


def axe(pg, name):
    if not AXE:
        return
    pg.add_script_tag(path=os.path.join(os.path.dirname(__file__), "..", "node_modules", "axe-core", "axe.min.js"))
    pg.wait_for_timeout(500)
    bad = pg.evaluate("async () => (await axe.run({ exclude: ['.table-btn'] }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map((v) => v.id + ': ' + v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', '))")
    ok(not bad, f"axe on {name}: {bad or 'nothing'}")


with sync_playwright() as p:
    phones_in = p.chromium.launch()
    tv_in = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    tv = new_tv(tv_in)
    code = open_tv(tv)
    amy, ben = sit(phones_in, code, "Amy"), sit(phones_in, code, "Ben")
    for x in (amy, ben, tv):
        x.route("http://127.0.0.1:8787/api/yt/**", yt)
    until(lambda: deck(tv).get("song") or tv.locator(".tvx-start").count(), 15000)
    if tv.locator(".tvx-start").count():
        tv.locator(".tvx-start").click()
    # (no songs of the DJ's own choosing)
    tell(ben, "autonext", on=False)
    tell(ben, "next")
    line = lambda: [r for r in [deck(amy).get("up"), *(deck(amy).get("reqs") or [])] if r and not r.get("auto")]
    on = lambda: deck(amy).get("song") or {}
    heard = lambda name: next((r for r in [*line(), *(deck(amy).get("heard") or [])] if r.get("text") == name), {})
    switch = amy.locator(".djr-ktv")
    rows = amy.locator(".djr-songs.is-shelf .djr-song")
    name = lambda i: (rows.nth(i).locator(".djr-song-t").inner_text(), rows.nth(i).locator(".djr-song-a").first.inner_text())
    card = lambda: said(amy, ".djr-asked-text")

    print("== off: as it was")
    ok(switch.count() == 1 and switch.get_attribute("aria-checked") == "false", f"the switch is under the search box, off ({switch.inner_text()!r})")
    box = switch.bounding_box()
    ok(box["y"] > amy.locator(".djr-search").bounding_box()["y"] and box["y"] + box["height"] < amy.locator(".djr-moods").bounding_box()["y"] and box["height"] >= 48, "between the search box and the kinds, big enough for a thumb")
    shot(amy, "ktv-0-off")
    t, a = name(0)
    n = len(asked)
    rows.nth(0).click()
    ok(until(lambda: heard(t), 6000) and not heard(t).get("sing") and len(asked) == n, f"{t}: the original, nothing searched")

    print("== on")
    amy.wait_for_timeout(1200)
    switch.click()
    ok(switch.get_attribute("aria-checked") == "true" and until(lambda: amy.locator(".djr-song .lucide-mic").count() > 3, 3000), "on: every + is a mic")
    ok(amy.locator(".djr-mood[aria-pressed=true]").inner_text().strip() == L("必唱", "Sing along") and (amy.locator(".djr-mood[aria-pressed=true]").bounding_box() or {}).get("x", 999) < 250, "the songs people sing are listed, their button in sight")
    ok(ben.locator(".djr-ktv").get_attribute("aria-checked") == "false", "on this phone only")
    amy.wait_for_timeout(500)
    shot(amy, "ktv-1-on")
    axe(amy, "点歌 in KTV 模式")
    # (the first on the list was just asked for, the original: it can still be sung)
    first = t
    again = amy.locator(".djr-songs.is-shelf .djr-song", has=amy.locator(".djr-song-t", has_text=first)).first
    if again.count():
        again.click()
        ok(until(lambda: any(r.get("text") == first and r.get("sing") for r in [*line(), *(deck(amy).get("heard") or [])]), 8000), f"{first} again, to sing this time: its KTV version")
        amy.wait_for_timeout(1200)
    k = next(i for i in range(1, 6) if name(i)[0] != first)
    t, a = name(k)
    n = len(asked)
    rows.nth(k).click()
    ok(until(lambda: heard(t), 8000), f"{t}, {a}: asked for")
    r = heard(t)
    words = asked[n] if len(asked) > n else ""
    ok(len(asked) == n + 1 and re.search(r"(KTV|karaoke)$", words) and t.split(" (")[0] in words, f"one search, for a version to sing to ({words!r})")
    ok(r.get("yt") == vid("ktv" + re.sub(r"\s*(KTV|karaoke)$", "", words)) and r.get("sing"), "that version, not the mix or the MV above it; Amy's to sing")
    ok(until(lambda: L("KTV 版", "Karaoke") in card(), 4000), f"the card says so ({card()})")
    ok(until(lambda: rows.nth(k).locator(".djr-song-in").count() == 1, 4000), "and its row is in the line")
    shot(amy, "ktv-2-found")
    axe(amy, "a KTV version asked for")

    print("== one that has none")
    amy.wait_for_timeout(1200)
    t, a = name(k + 1)
    mode["none"].add(t.split(" (")[0])
    rows.nth(k + 1).click()
    ok(until(lambda: heard(t), 8000) and heard(t).get("sing") and heard(t).get("yt") not in (None, vid("mv" + t)), f"{t}: the original, sung over")
    ok(until(lambda: L("没找到 KTV 版，只有原版", "No karaoke version") in card(), 4000), f"and it's said ({card()})")
    shot(amy, "ktv-3-none")
    axe(amy, "none found")

    print("== typed: YouTube looked through for versions to sing to")
    amy.wait_for_timeout(1200)
    box = amy.locator(".djr-search input")
    n = len(asked)
    box.fill("没人听过的歌甲")
    ok(until(lambda: amy.locator(".djr-found .djr-song").count() == 1, 9000), f"only the one to sing to, not the MV, nor an hour and a half of a mix ({amy.locator('.djr-found .djr-song').all_inner_texts()})")
    ok(amy.locator(".djr-found .djr-song-t").inner_text() == "没人听过的歌甲", "by the song's name")
    ok(len(asked) == n + 1 and asked[-1].endswith("KTV"), f"one search ({asked[-1]})")
    shot(amy, "ktv-4-typed")
    amy.locator(".djr-found .djr-song").last.click()
    ok(until(lambda: any(r.get("yt") == vid("ktv没人听过的歌甲") and r.get("sing") for r in line()), 6000) and len(asked) == n + 1, "tapped: that one, nothing more searched")
    mode["none"].add("没人听过的歌乙")
    box.fill("没人听过的歌乙")
    ok(until(lambda: L("没找到 KTV 版，只有原版", "No karaoke version") in said(amy, ".djr-found .djr-note"), 9000), f"none: said over the originals ({said(amy, '.djr-found .djr-note')})")
    shot(amy, "ktv-5-typed-none")
    n = len(asked)
    amy.wait_for_timeout(1200)
    amy.locator(".djr-found .djr-song").first.click()
    ok(until(lambda: any(r.get("yt") == vid("mv没人听过的歌乙") and r.get("sing") for r in line()), 6000) and len(asked) == n, "tapped: the original, nothing more searched")
    ok(until(lambda: L("没找到 KTV 版", "No karaoke") in card(), 4000), "the card says it too")
    mode["none"].add("没人听过的歌丙")
    ben.locator(".djr-search input").fill("没人听过的歌丙")
    ok(until(lambda: ben.locator(".djr-found .djr-song").count() > 0, 9000), "(Ben, not in KTV 模式, asks for one that has none either)")
    ben.locator(".djr-found .djr-song").first.click()
    ok(until(lambda: ben.locator(".djr-asked .djr-act").count() == 3, 6000), "his card's up")
    ben.locator(".djr-asked .djr-act").first.click()
    ok(until(lambda: L("没找到 KTV 版，只有原版", "No karaoke version") in said(ben, ".djr-asked-text"), 6000), f"我来唱 there: the same is said ({said(ben, '.djr-asked-text')})")

    print("== a song shared from another app")
    amy.wait_for_timeout(1200)
    n = len(asked)
    box.fill("分享周深的单曲《大鱼》https://y.music.163.com/m/song?id=413812448 (@网易云音乐)")
    ok(until(lambda: heard("大鱼").get("sing"), 9000) and heard("大鱼").get("yt") == vid("ktv大鱼 周深"), f"asked for by itself, its KTV version ({asked[n:]})")
    ok(len(asked) == n + 1, "one search")
    amy.locator(".djr-search .djr-search-btn").click()

    print("== the day's searches used up")
    amy.wait_for_timeout(1500)
    mode["quota"] = True
    t, a = name(k + 3)
    rows.nth(k + 3).click()
    ok(until(lambda: heard(t).get("sing"), 8000), f"{t}: the original all the same")
    ok(until(lambda: L("搜索用完了", "used up") in card(), 4000), f"and why ({card()})")
    mode["quota"] = False

    print("== on the TV")
    want = next(r for r in line() if r.get("yt", "") == vid("ktv没人听过的歌甲"))
    for _ in range(12):
        if on().get("id") == want["id"]:
            break
        was = on().get("id")
        amy.evaluate("() => window.__ws.send(JSON.stringify({ t: 'act', a: { a: 'g', g: { x: 'next' } } }))")
        until(lambda: on().get("id") not in (None, was), 8000)
    ok(on().get("id") == want["id"] and on().get("sing"), "its turn: a song to sing")
    ok(until(lambda: tv.locator(".dj-tube.is-full").count() == 1, 8000) and "Amy" in said(tv, ".tvx"), "over the whole TV, Amy's name on it")
    tv.wait_for_timeout(2500)
    shot(tv, "ktv-6-tv")

    print("== YouTube keeps its KTV version to its own site: the next one")
    song = "没人听过的歌丁"
    mode["more"].add(song)
    tv.evaluate("(ids) => ids.forEach((i) => { window.__ytConf.bad[i] = 150; })", [vid("ktv" + song), vid("ktv2" + song)])
    box.fill(song)
    ok(until(lambda: amy.locator(".djr-found .djr-song").count() == 3, 9000), "three versions found")
    n = len(asked)
    amy.locator(".djr-found .djr-song").first.click()
    ok(until(lambda: any(r.get("yt") == vid("ktv" + song) for r in line()), 6000), "the first asked for")
    for _ in range(12):
        # (it comes on, or is up next: never the YouTube page)
        if on().get("yt") == vid("ktv3" + song):
            break
        was = on().get("id")
        if (deck(amy).get("up") or {}).get("find") or deck(amy).get("drop"):
            until(lambda: on().get("id") not in (None, was) or on().get("yt") == vid("ktv3" + song), 9000)
            continue
        amy.evaluate("() => window.__ws.send(JSON.stringify({ t: 'act', a: { a: 'g', g: { x: 'next' } } }))")
        until(lambda: on().get("id") not in (None, was) or (deck(amy).get("up") or {}).get("find"), 9000)
    ok(on().get("yt") == vid("ktv3" + song) and on().get("sing") and not on().get("out"), f"on: the third, still to sing, not opened on YouTube ({on().get('text')}, {len(asked) - n} searches)")
    ok(until(lambda: (tv.evaluate("() => window.__yt && { video: window.__yt.video, state: window.__yt.state }") or {}).get("video") == vid("ktv3" + song), 8000), "and playing on the TV")
    amy.locator(".djr-search .djr-search-btn").click()

    print("== kept for the night")
    amy.reload(wait_until="networkidle")
    ok(until(lambda: amy.locator(".djr-ktv").count() == 1 and amy.locator(".djr-ktv").get_attribute("aria-checked") == "true", 15000), "the page loaded again: still on")
    amy.locator(".djr-ktv").click()
    amy.wait_for_timeout(600)
    t, a = name(k + 6)
    n = len(asked)
    rows.nth(k + 6).click()
    ok(until(lambda: heard(t), 6000) and not heard(t).get("sing") and len(asked) == n, "off again: the original, nothing searched")
    mine = [e for x in (amy, ben, tv) for e in getattr(x, "_errs", []) if "127.0.0.1:9" not in e]
    ok(not mine, f"no errors {mine[:4]}")

print(f"\n{len(fails)} failed: {fails}" if fails else "\nall passed")
sys.exit(1 if fails else 0)
