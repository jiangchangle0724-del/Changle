"""打碟 · DJ Booth: the DJ at rest under a whole song (Jan 1, Steve after New Year's Eve, his iPad as the TV: "声音一卡一卡的"). Its music used to go on being
made with its sound at nothing, half a processor all night, next to the song's own video. While a song is heard nothing of it is made or played; the moment
none is, it's back, from where it was, and the room hears where its bars fall now.

Needs the two local servers (site/README.md). YouTube's player stands in (dj_night.py).
usage: python3 scripts/dj_rest_check.py
"""
import os, sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from dj_night import BASE, ask, deck, fails, new_tv, ok, open_tv, said, sit, tell, until, vid, yt  # noqa: E402

DJ = """() => { const d = window.__fakeDj, s = d.speaker; return { rest: s.atRest, renders: d.renders, sent: s.sentFrames, at: s.heardFrame(), beat: d.beat(), fade: s.talkFade.gain.value, level: s.level(), state: s.stats().state, stopped: !!window.__djSound?.stopped() } }"""

with sync_playwright() as p:
    phones_in, tv_in = p.chromium.launch(), p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    tv = new_tv(tv_in)
    dj = lambda: tv.evaluate(DJ)
    playing = lambda: (yt(tv) or {}).get("state") == 1
    code = open_tv(tv)
    ben = sit(phones_in, code, "Ben")
    ok(until(lambda: deck(tv).get("grid"), 30000), "the night's on")
    tell(ben, "autonext", on=False)

    def over_a_song(name):
        ask(ben, name)
        ok(until(lambda: (yt(tv) or {}).get("video") == vid(name) and playing(), 20000), f"{name} plays")
        ok(until(lambda: dj()["rest"], 8000), "and the DJ under it goes to rest")
        # (the recording it was at is finished)
        tv.wait_for_timeout(4000)
        a = dj()
        tv.wait_for_timeout(5000)
        b = dj()
        ok((a["renders"], a["sent"], a["at"]) == (b["renders"], b["sent"], b["at"]) and b["fade"] == 0, f"five seconds on nothing more of it is made, and it stands where it was ({a['renders']} recordings, {b['renders']})")
        ok(b["state"] == "playing" and not b["stopped"] and not tv.locator(".dj-buffer").count(), f"nobody's told that anything is the matter with it ({b['state']})")
        return b

    for name in ("告白气球", "晴天"):
        print(f"== {name}, and nothing after it")
        b = over_a_song(name)
        was = deck(tv).get("grid")
        tell(ben, "next")
        ok(until(lambda: not deck(tv).get("song"), 8000), "it's over, none next")
        ok(until(lambda: dj()["level"] > 0.01 and dj()["fade"] > 0.3, 4000, 100), f"the DJ's heard again ({dj()['level']:.3f}, {dj()['fade']:.2f})")
        c = dj()
        ok(0 < c["beat"] - b["beat"] < 16, f"from where it was ({b['beat']:.1f} beats, now {c['beat']:.1f})")
        ok(until(lambda: deck(tv).get("grid") != was, 8000), "and the room has its bars anew")
        tv.wait_for_timeout(2500)

    # (at rest it says nothing of its own bars: a screen that says nothing for half a minute was taken for one that had left, and the next one opened played too)
    print("== 江南, and a second screen half a minute into it")
    over_a_song("江南")
    tell(ben, "phase", phase="peak")
    ok(until(lambda: tv.locator(".dj-stage.is-peak").count() == 1, 5000), "the night's stretch changed under a song: the stage is in it at once")
    tv.wait_for_timeout(32000)
    tv2 = new_tv(tv_in)
    tv2.goto(BASE + f"tv/{code}", wait_until="domcontentloaded")
    until(lambda: deck(tv2).get("song"), 20000)
    tv2.wait_for_timeout(8000)
    ok("另一块" in said(tv2, ".tvx-idle h1") and not yt(tv2) and playing(), f"it says where the music is, and plays nothing itself ({said(tv2, '.tvx-idle h1')})")
    tv2.context.close()
    tell(ben, "next")
    ok(until(lambda: not deck(tv).get("song") and not dj()["rest"], 8000), "over, and the DJ's back")
    tv.wait_for_timeout(2500)

    print("== 暂停 in the middle of the DJ's own music, and 播放")
    tell(ben, "pause")
    ok(until(lambda: dj()["rest"], 8000), "at rest")
    tell(ben, "play")
    ok(until(lambda: not dj()["rest"] and dj()["level"] > 0.01, 5000, 100), "and back")
    ok(not tv._errs, f"no errors ({tv._errs[:3]})")
    tv_in.close()
    phones_in.close()
print("\nall passed" if not fails else f"\n{len(fails)} failed:\n  " + "\n  ".join(fails))
sys.exit(1 if fails else 0)
