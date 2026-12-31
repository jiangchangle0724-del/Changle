"""打碟 · DJ Booth, an iPhone as the TV (Steve on Dec 24, his mirrored to one: "为什么放一会会自动停下来"), in a browser.

An iPhone gives its sound to one page at a time, YouTube's inside ours too. Here that phone stands in: a song's
video that starts stops our own sound, and any sound of ours started again takes it back from the video, which
stops. So nothing on the page may start one while a song plays: not a tap, not the window's focus coming back, not
somebody sitting down. And when something outside does take it (a call, another app), the song goes on by itself, the
room never paused; someone's own pause on the video stays one.

Needs the two local servers (site/README.md). YouTube's player stands in (dj_night.py).
usage: python3 scripts/dj_iphone_sound_check.py [zh|en]
"""
import os, sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from dj_night import L, ask, deck, fails, new_tv, ok, open_tv, right_place, said, shot, sit, until, yt  # noqa: E402

ONE_SOUND = """(() => {
  const all = new Set(), R = AudioContext.prototype.resume, S = AudioContext.prototype.suspend, AC = window.AudioContext;
  const P = (window.__phone = { taken: [], lost: 0 });
  const song = () => window.__yt && window.__yt.state === 1 && !window.__yt.muted;
  const take = (who) => { if (!song()) return; P.taken.push([Math.round(performance.now()), who, (new Error().stack || '').split('\\n').slice(2, 6).map((x) => x.trim().replace(/https?:[^ )]*\\/src\\//, '').slice(0, 90))]); setTimeout(() => song() && window.__yt.userPause(), 60); };
  window.AudioContext = new Proxy(AC, { construct(T, a) { const c = new T(...a); all.add(c); take('a new sound'); return c; } });
  AC.prototype.resume = function () { take('a sound started again'); return R.call(this); };
  // the video starts: ours stops
  setInterval(() => { if (song()) for (const c of all) if (c.state === 'running') { P.lost++; S.call(c); } }, 200);
})();"""
IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1"

with sync_playwright() as p:
    phones_in = p.chromium.launch()
    tv_in = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    tv = new_tv(tv_in, tv_in.new_context(viewport={"width": 852, "height": 393}, user_agent=IPHONE, has_touch=True, is_mobile=True, device_scale_factor=2))
    tv.add_init_script(ONE_SOUND)
    code = open_tv(tv)
    ben = sit(phones_in, code, "Ben")
    ok(until(lambda: deck(tv).get("grid"), 30000), "the night's on")
    ask(ben, "晴天")
    ok(until(lambda: deck(tv).get("song") and (yt(tv) or {}).get("state") == 1, 25000), "a song comes on")
    right_place(tv, "a song on")
    taken = lambda: tv.evaluate("() => window.__phone.taken")
    tv.wait_for_timeout(7000)
    n = len(taken())
    ok(tv.evaluate("() => window.__phone.lost") > 0, "(the phone gave its sound to the video: ours stopped)")
    ok(yt(tv)["state"] == 1 and not deck(ben).get("paused"), "seven seconds on, it plays")
    ok(not said(tv, ".dj-wake"), f"the TV doesn't say its sound stopped ({said(tv, '.dj-wake')})")
    ok(not said(ben, ".djr-nudge.is-warn"), f"nor do the phones ask for a tap ({said(ben, '.djr-nudge.is-warn')})")
    shot(tv, "iphone-song")

    print("== things that happen to that phone")
    plays = lambda tag: ok(yt(tv)["state"] == 1 and not deck(ben).get("paused") and len(taken()) == n, f"{tag}: the song plays on, and nothing took its sound ({taken()[n:]})")
    tv.touchscreen.tap(430, 30)
    tv.wait_for_timeout(1500)
    plays("a tap on the page")
    tv.evaluate("() => { document.querySelector('.fake-yt').focus(); window.dispatchEvent(new Event('blur')); }")
    tv.wait_for_timeout(300)
    tv.evaluate("() => window.dispatchEvent(new Event('focus'))")
    tv.wait_for_timeout(2500)
    plays("the window's focus gone into the video and back")
    amy = sit(phones_in, code, "Amy")
    tv.wait_for_timeout(2500)
    plays("someone sits down")
    amy.evaluate("() => window.__ws.send(JSON.stringify({ t: 'act', a: { a: 'g', g: { x: 'sfx', i: 0 } } }))")
    tv.wait_for_timeout(2000)
    plays("a sound from somebody's phone")

    print("== a call, another app: the sound taken from outside")
    tv.evaluate("() => { window.__was = window.__yt.log.length; window.__yt.userPause(); }")
    ok(until(lambda: yt(tv)["state"] == 1, 5000), "the song goes on by itself")
    ok(not deck(ben).get("paused"), "and the room was never paused")
    tv.wait_for_timeout(1500)
    right_place(tv, "and in its place")

    # (a finger on the video is seen here, dj_ipad_check.py; a headset's key isn't: twice it's taken for the phone's own doing)
    print("== a headset's key pauses it: three times, so they mean it")
    tv.wait_for_timeout(6500)
    for k in (1, 2):
        tv.evaluate("() => window.__yt.userPause()")
        ok(until(lambda: yt(tv)["state"] == 1, 5000), f"({k}: it goes on)")
        tv.wait_for_timeout(800)
    tv.evaluate("() => window.__yt.userPause()")
    ok(until(lambda: deck(ben).get("paused"), 5000), "again at once: the room's paused")
    ben.locator(".djr-mini .djr-key.is-main").click()
    ok(until(lambda: yt(tv)["state"] == 1 and not deck(ben).get("paused"), 6000), "播放 on a phone: it plays")

    print("== one song after another, nothing in between (Steve on Dec 24: \"不需要停顿\")")
    ended = """() => { const y = window.__yt; window.__from = { heard: y.heard.length, taken: window.__phone.taken.length, at: performance.now() }; y.end(); }"""
    heard = """() => { const y = window.__yt, f = window.__from, h = y.heard.slice(f.heard)[0]; return h && { video: h.video, ms: Math.round(h.at - f.at), t: y.t, muted: y.muted, state: y.state, taken: window.__phone.taken.slice(f.taken) }; }"""
    ask(ben, "夜曲")
    ask(amy, "稻香")
    ok(until(lambda: deck(tv).get("up") and deck(tv)["reqs"], 8000), "two more on the 歌单")
    second = deck(tv)["up"]["yt"]
    tv.evaluate(ended)
    until(lambda: tv.evaluate(heard), 6000)
    h = tv.evaluate(heard) or {}
    ok(h.get("video") == second and h.get("ms", 9999) < 1500, f"the first one ends: the next is heard as soon as YouTube has it ({h})")
    ok(not h.get("taken"), "none of our own sound in between")
    ok(until(lambda: (deck(ben).get("song") or {}).get("yt") == second, 3000) and not deck(ben).get("paused"), "the phones have it on too")
    tv.wait_for_timeout(1500)
    right_place(tv, "the next one on")
    ok(not said(tv, ".dj-wake") and not said(ben, ".djr-nudge.is-warn"), "nobody's asked for a tap")
    tv.evaluate("() => { window.__from = { heard: window.__yt.heard.length, taken: window.__phone.taken.length, at: performance.now() }; }")
    third = deck(tv)["up"]["yt"]
    ben.locator(".djr-mini .djr-key").last.click()
    until(lambda: tv.evaluate(heard), 6000)
    h = tv.evaluate(heard) or {}
    ok(h.get("video") == third and h.get("ms", 9999) < 2000 and not h.get("taken"), f"切歌 on a phone: the next, as fast ({h})")
    tv.wait_for_timeout(1500)
    right_place(tv, "after 切歌")
    # an ad before the next: not heard, and the song from its start after it
    ask(ben, "七里香")
    ok(until(lambda: deck(tv).get("up"), 8000), "one more")
    fourth = deck(tv)["up"]["yt"]
    tv.evaluate("(id) => { window.__yt.adLeft[id] = 3000; }", fourth)
    tv.evaluate(ended)
    tv.wait_for_timeout(2600)
    ok(tv.evaluate("() => window.__yt.muted") and yt(tv)["video"] == fourth, "an ad first: out of earshot")
    ok(until(lambda: not tv.evaluate("() => window.__yt.muted") and yt(tv)["state"] == 1, 6000), "then the song, heard")
    tv.wait_for_timeout(1200)
    ok(yt(tv)["t"] < 4, f"from its start ({yt(tv)['t']:.1f} s in)")
    right_place(tv, "after the ad")

    print("== the last song over: the DJ's own sound is back")
    tv.evaluate("() => window.__yt.end()")
    ok(until(lambda: not deck(tv).get("song") or (yt(tv) or {}).get("state") == 1, 15000), "the night goes on")
    ok(not tv._errs, f"no errors ({tv._errs[:3]})")
    tv_in.close()
    phones_in.close()
print("\nall passed" if not fails else f"\n{len(fails)} failed:\n  " + "\n  ".join(fails))
sys.exit(1 if fails else 0)
