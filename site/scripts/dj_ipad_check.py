"""打碟 · DJ Booth, an iPad as the TV (Steve on Dec 26: "刚扫码进去的时候，会这样黑屏幕，点了电视那一端也不行"; "视频点了暂停过一会
却会自动播放，正常播放的情况下过一会又会暂停"), in a browser made to act like one.

Its Safari plays no video with sound till a finger has been on it; a finger on YouTube's player inside the page isn't told to
the page (no `blur`); a video it stopped may go on by itself later. So: the night's first song waits under its own cover with
a play button, not as a black picture; a finger that pauses the video pauses the room, and it stays so, whatever the iPad does
and whether or not its page is loaded again meanwhile; a song nobody stopped plays on. (What a real one does: on Apple's
simulator, the label `ios-ipad` on a pull request, scripts/ios_dj/ipad/.)

Needs the two local servers (site/README.md). YouTube's player stands in (dj_night.py).
usage: python3 scripts/dj_ipad_check.py [zh|en]
"""
import os, random, sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from dj_night import L, ask, deck, fails, new_tv, ok, open_tv, place, right_place, said, shot, sit, tell, until, vid, yt  # noqa: E402

IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15"
# (its window says nothing of a finger on the video; the stand-in player wants that finger before it plays with sound, and its
# words come a moment late, as the real one's do)
SAFARI = """(() => {
  Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 });
  Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' });
  addEventListener('blur', (e) => e.target === window && e.stopImmediatePropagation(), true);
  window.__ytConf = { length: 240, sound: false, wordMs: 140 };
})();"""


def finger(tv, does):
    """a finger on the middle of the video (`does`: what YouTube's player makes of it)"""
    b = tv.locator(".dj-tube-slot").bounding_box()
    tv.touchscreen.tap(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    tv.evaluate("(does) => { document.querySelector('.fake-yt').focus(); if (does === 'buttons') window.__yt.activated = true; else window.__yt[does](); }", does)


def fingers(tv, waits):
    """quick fingers on the video, each `waits[i]` ms after the last: it stops, or plays; where the last one left it"""
    b = tv.locator(".dj-tube-slot").bounding_box()
    tv.touchscreen.tap(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    return tv.evaluate(
        """async (waits) => {
          let on = false;
          for (const w of waits) {
            await new Promise((r) => setTimeout(r, w));
            on = ![1, 3].includes(window.__yt.state);
            document.querySelector('.fake-yt').focus();
            if (on) window.__yt.userTap(); else window.__yt.userPause();
          }
          return on;
        }""",
        waits,
    )


with sync_playwright() as p:
    phones_in = p.chromium.launch()
    tv_in = p.chromium.launch()
    ctx = tv_in.new_context(viewport={"width": 1194, "height": 790}, user_agent=IPAD, has_touch=True, device_scale_factor=2)
    tv = new_tv(tv_in, ctx)
    tv.add_init_script(SAFARI)
    TAP = L("点一下视频，开始放歌", "Tap the video to start the music")
    state = lambda: (yt(tv) or {}).get("state")
    playing = lambda: state() == 1 and not (yt(tv) or {}).get("muted")

    print("== the night's first song, nobody having touched the iPad")
    code = open_tv(tv)
    ben = sit(phones_in, code, "Ben")
    ok(until(lambda: TAP in said(tv, ".dj-tube-note"), 25000), f"it asks for a tap ({said(tv, '.dj-tube-note')})")
    ok(until(lambda: state() == 5, 3000), f"the song's own cover with its play button, not a stopped picture ({state()})")
    ok(L("马上放", "Coming up") in said(tv, ".tvx-now-side"), f"no clock running over it ({said(tv, '.tvx-now-side')})")
    ok(until(lambda: deck(ben).get("tap"), 5000), "the phones know")
    shot(tv, "ipad-1-waits")
    ask(ben, "告白气球")
    ok(until(lambda: (yt(tv) or {}).get("video") == vid("告白气球") and state() == 5, 8000), "a song asked for meanwhile: its cover, at once")
    ok(TAP in said(tv, ".dj-tube-note"), "still asking")
    n = len([x for x in tv.evaluate("() => window.__yt.log") if x[1] in ("playVideo", "load")])
    tv.wait_for_timeout(4000)
    ok(len([x for x in tv.evaluate("() => window.__yt.log") if x[1] in ("playVideo", "load")]) == n and state() == 5, "and nothing tried over and over behind it")

    print("== a phone's 暂停 and 播放 while it waits (asked to go to where the room's clock is, YouTube's player would play its cover: stopped, black)")
    tell(ben, "pause")
    ok(until(lambda: deck(ben).get("paused"), 4000), "暂停")
    seen = [(tv.wait_for_timeout(150), state())[1] for _ in range(10)]
    ok(set(seen) == {5}, f"still its cover ({''.join(map(str, seen))})")
    tell(ben, "play")
    ok(until(lambda: not deck(ben).get("paused") and TAP in said(tv, ".dj-tube-note"), 5000), "播放: it asks for the tap again")
    seen = [(tv.wait_for_timeout(150), state())[1] for _ in range(20)]
    ok(2 not in seen and 1 not in seen and seen[-1] == 5, f"its cover all along, nothing tried ({' '.join(map(str, seen))})")

    print("== a finger on it, which only brings up YouTube's buttons")
    finger(tv, "buttons")
    ok(until(playing, 5000), "it plays all the same")
    ok(yt(tv)["t"] < 4, f"from its start, however long it waited ({yt(tv)['t']:.1f} s)")
    ok(until(lambda: not said(tv, ".dj-tube-note") and not deck(ben).get("tap"), 5000), "nobody asks for a tap any more")
    right_place(tv, "the first song on")
    shot(tv, "ipad-2-plays")

    print("== a finger pauses the video")
    tv.wait_for_timeout(7000)
    finger(tv, "userPause")
    ok(until(lambda: deck(ben).get("paused"), 4000), "the room's paused with it")
    seen = []
    for _ in range(24):
        tv.wait_for_timeout(500)
        seen.append(state())
    ok(set(seen) == {2} and deck(ben).get("paused"), f"twelve seconds on it still is, and never played meanwhile ({''.join(map(str, seen))})")
    shot(tv, "ipad-3-paused")
    print("   (the iPad plays it on by itself: a call that ended, its sound handed back)")
    tv.evaluate("() => window.__yt.osPlay()")
    ok(until(lambda: state() == 1, 2000) and until(lambda: state() == 2, 3000), "held again at once")
    tv.wait_for_timeout(2500)
    ok(state() == 2 and deck(ben).get("paused"), "and it stays on 暂停")
    tv.wait_for_timeout(5000)
    finger(tv, "userTap")
    ok(until(lambda: not deck(ben).get("paused"), 5000), "a finger presses it on: the room goes on")
    right_place(tv, "pressed on by hand")

    print("== a phone's 暂停, and the iPad's page loaded again meanwhile")
    tv.wait_for_timeout(3000)
    ben.locator(".djr-mini .djr-key.is-main").click()
    ok(until(lambda: deck(ben).get("paused") and state() == 2, 5000), "paused")
    held = place(ben)
    tv.wait_for_timeout(1500)
    tv.reload(wait_until="domcontentloaded")
    ok(until(lambda: deck(tv).get("song"), 20000), "its page again")
    tv.wait_for_timeout(9000)
    ok(deck(ben).get("paused") and not deck(ben).get("still") and state() != 1, f"it's still on 暂停 (paused {bool(deck(ben).get('paused'))}, still {deck(ben).get('still')}, {state()})")
    ok(abs(place(ben) - held) < 0.5, f"where it was ({held:.1f} s, {place(ben):.1f} s)")
    ok(ben.locator(".djr-mini .djr-key.is-main").get_attribute("aria-label") == L("播放", "Play") and ben.locator(".djr-mini .djr-key.is-main").is_enabled(), "the phones' 播放 works")
    ben.locator(".djr-mini .djr-key.is-main").click()
    ok(until(lambda: TAP in said(tv, ".dj-tube-note") and state() == 5, 8000), f"播放: a fresh page wants its one finger again, and shows the cover at once ({said(tv, '.dj-tube-note')}, {state()})")
    ok(not [x for x in tv.evaluate("() => window.__yt.log") if x[1] == "load"], "without a try that would stop (it did today already)")
    finger(tv, "userTap")
    ok(until(playing, 5000), "a finger: it plays")
    tv.wait_for_timeout(2500)
    ok(yt(tv)["t"] > held, f"from where it was ({held:.1f} s, now {yt(tv)['t']:.1f} s)")
    right_place(tv, "after the page came back")

    print("== quick fingers on the video (Dec 31, a simulated iPad: two, and the song played on with the room on 暂停)")
    rnd = random.Random(1231)
    apart = []
    for k in range(14):
        # (now and then the next one comes right behind the room's answer to the last, 0.7 s and a bit after it)
        waits = [0] + [rnd.choice([rnd.randint(90, 600), rnd.randint(780, 1000)]) for _ in range(rnd.randint(1, 4))]
        on = fingers(tv, waits)
        tv.wait_for_timeout(3200)
        plays, paused = playing(), bool(deck(ben).get("paused"))
        if plays != on or paused == on:
            apart.append((waits, "on" if on else "off", state(), "paused" if paused else "plays"))
    ok(not apart, f"after each of fourteen times the video does what the last finger did, and the room with it ({apart[:3]})")
    if not playing():
        fingers(tv, [0])
    ok(until(lambda: playing() and not deck(ben).get("paused"), 5000), "on")
    ok(not [x for x in tv.evaluate("() => window.__yt.log") if x[1] == "load"], "and it was never loaded again for it")
    right_place(tv, "after the fingers")

    print("== the iPad stops the video by itself, twice in a row")
    tv.wait_for_timeout(7000)
    for k in (1, 2):
        tv.evaluate("() => window.__yt.userPause()")
        ok(until(playing, 5000), f"{k}: it plays on")
        tv.wait_for_timeout(1500)
    ok(not deck(ben).get("paused"), "and the room was never paused")
    right_place(tv, "after both")

    print("== the next songs start by themselves")
    ask(ben, "晴天")
    ok(until(lambda: (deck(tv).get("up") or {}).get("yt") == vid("晴天"), 8000), "one more on the 歌单")
    tell(ben, "next")
    ok(until(lambda: (yt(tv) or {}).get("video") == vid("晴天") and playing(), 8000), "切歌: heard, no tap")
    right_place(tv, "the next")
    ok(not said(tv, ".dj-tube-note") and not deck(ben).get("tap"), "nobody's asked for one")

    print("== a busy Wi-Fi, the next song fourteen seconds on its way (Jan 1, Steve after New Year's Eve: 放着放着他会要我再重新点一下屏幕)")
    SLOW = L("网有点慢", "The connection is slow")
    ask(ben, "七里香")
    ok(until(lambda: (deck(tv).get("up") or {}).get("yt") == vid("七里香"), 8000), "one more on the 歌单")
    tv.wait_for_timeout(5000)
    tv.evaluate("() => { window.__ytConf.slowMs = 14000 }")
    tell(ben, "next")
    asked, slow = 0, False
    for _ in range(110):
        note = said(tv, ".dj-tube-note")
        asked += TAP in note or bool(deck(ben).get("tap"))
        slow = slow or SLOW in note
        if slow and playing():
            break
        tv.wait_for_timeout(250)
    ok(not asked, f"nobody's asked for a finger (asked in {asked} looks)")
    ok(slow, "the screen says the line is slow, and that the song's coming")
    shot(tv, "ipad-4-slow")
    ok(until(lambda: (yt(tv) or {}).get("video") == vid("七里香") and playing(), 40000), "it comes, and plays by itself")
    tv.evaluate("() => { window.__ytConf.slowMs = 0 }")
    right_place(tv, "after a slow start")
    ok(not tv._errs, f"no errors ({tv._errs[:3]})")
    tv_in.close()
    phones_in.close()
print("\nall passed" if not fails else f"\n{len(fails)} failed:\n  " + "\n  ".join(fails))
sys.exit(1 if fails else 0)
