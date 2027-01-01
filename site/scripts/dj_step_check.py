"""打碟 · 教她踩拍子 (Dec 31), in browsers: a TV with her film, a phone that taps along with a song, and a second table that plays it later.

A song at 104 a minute whose first beat is 300 ms into the video: without anyone's taps she dances at its speed, off its beat. The pad on the phone,
from the player's sheet and from the 气氛 page: tapped by an uneven hand, eight times: the phone says she has it, she's on the beat a few seconds
later without a jump, the pad pulses on it. All over the place, stopped halfway, paused: said so, nothing learnt. The other table, another browser, has
it from the rooms server: on the beat from the start.

Needs the two local servers (site/README.md).
usage: python3 scripts/dj_step_check.py [zh|en]
"""
import json, os, random, re, sys, tempfile, time
from playwright.sync_api import sync_playwright

LANG = sys.argv[1] if len(sys.argv) > 1 else "zh"
sys.path.insert(0, os.path.dirname(__file__))
sys.argv = [sys.argv[0], LANG]
from party_test import until, ok, fails  # noqa: E402
from dj_tube import deck  # noqa: E402
from dj_night import ask, new_tv, no_picks, open_tv, said, sit, tell, vid  # noqa: E402

OUT = os.environ.get("SHOTS", os.path.join(tempfile.gettempdir(), "dj-step"))
os.makedirs(OUT, exist_ok=True)
BPM, FIRST = 104, 300
# she's drawn this much ahead of the beat, for the screen (TvDj.tsx, SHOWN_MS)
SHOWN = 50
BEAT = 60_000 / BPM
SONG = f"A Step Song {random.randrange(10**6)}"
zh = LANG == "zh"
random.seed(4)

# when the video on this TV began, on the machine's own clock: the earliest of a dozen looks (the stand-in says where it is every twentieth of a second, on a busy page later)
BEGAN = """async () => { let first = null; for (let k = 0; k < 12; k++) { const y = window.__yt; if (!y || y.state !== 1 || !(y.t > 0)) return null;
  const at = performance.timeOrigin + performance.now() - y.t * 1000; first = first === null ? at : Math.min(first, at); await new Promise((r) => setTimeout(r, 37)); } return first; }"""
# where she is: the beat of the song she's at (one of hers is on each: tests/dancer-film.test.ts), and when that was
HERS = "() => { const f = window.__film; return f && f.is === 'on' && f.song >= 0 && f.bpm ? { beat: f.song, t: performance.timeOrigin + f.t, film: f.film, next: f.next, bpm: f.bpm } : null; }"


def ahead(phone, tv):
    """how much further ahead the phone thinks the server's clock is than the TV does (ms): one machine here, so all of it is their guesses' error, and it goes into what a tap is told as"""
    return phone.evaluate("() => window.__offset || 0") - tv.evaluate("() => window.__offset || 0")


def off(tv):
    """how far she is from the song's own beat (ms; + ahead), and from its "one" (beats of four); the middle of a few looks"""
    each, began = [], tv.evaluate(BEGAN)
    for _ in range(9):
        h = tv.evaluate(HERS)
        if h and began and not h["next"]:
            d = (h["beat"] - (h["t"] + SHOWN - began - FIRST) / BEAT + 2) % 4 - 2
            each.append((((d + 0.5) % 1 - 0.5) * BEAT, d))
        tv.wait_for_timeout(130)
    each.sort()
    return each[len(each) // 2] if each else (None, None)


# taps on the pad at these times (the machine's clock), each when its time comes
TAPS = """async (at) => {
  const pad = document.querySelector('.dst-pad'); const late = [];
  for (const t of at) {
    const here = () => performance.timeOrigin + performance.now();
    while (t - here() > 30) await new Promise((r) => setTimeout(r, t - here() - 25));
    while (here() < t) await new Promise((r) => setTimeout(r, 0));
    late.push(Math.round(here() - t));
    pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'touch', isPrimary: true }));
  }
  return late;
}"""


def beats(tv, n, hand=22, every=1.0):
    """the next `n` beats of the song from a "one", as a hand taps them"""
    began = tv.evaluate(BEGAN)
    k = int((time.time() * 1000 + 700 - began - FIRST) / BEAT / 4 + 1) * 4
    return [began + FIRST + (k + i * every) * BEAT + random.gauss(0, hand) for i in range(n)]


with sync_playwright() as p:
    br = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])

    def table():
        tv = new_tv(br, br.new_context(viewport={"width": 1280, "height": 720}))
        tv.add_init_script("window.__djAnyGl = true")
        return tv, open_tv(tv)

    print("== nobody has taught her")
    tv, code = table()
    amy = sit(br, code, "Amy")
    no_picks(amy)
    ask(amy, SONG)
    ok(until(lambda: (deck(tv).get("song") or {}).get("yt") == vid(SONG) and tv.evaluate(BEGAN), 60000), "the song plays")
    ok(until(lambda: (tv.evaluate(HERS) or {}).get("bpm") == BPM, 60000), f"she dances to it, at its {BPM} ({tv.evaluate(HERS)})")
    tv.wait_for_timeout(6000)
    ms, _ = off(tv)
    ok(ms is not None and abs(abs(ms) - (BEAT - FIRST)) < 60, f"at its speed and off its beat ({ms:.0f} ms)")
    ok(not (deck(tv).get("song") or {}).get("step"), "nobody has tapped it")

    print("== the way in")
    amy.locator("#djr-tab-vibe").click()
    ok(until(lambda: amy.locator(".dst-card").count() == 1, 5000), "on the 气氛 page: a line")
    amy.wait_for_timeout(400)
    amy.locator(".dst-card").scroll_into_view_if_needed()
    amy.screenshot(path=os.path.join(OUT, f"{LANG}-0-vibe.png"))
    amy.locator(".djr-now").click()
    amy.wait_for_timeout(600)
    b = amy.locator(".djr-wide.is-step")
    ok(b.count() == 1 and b.bounding_box()["height"] >= 48, f"in the player: a button ({b.inner_text() if b.count() else None})")
    amy.screenshot(path=os.path.join(OUT, f"{LANG}-1-player.png"))
    b.click()
    ok(until(lambda: amy.locator(".dst-pad").count() == 1 and amy.locator("dialog[open]").count() == 1, 5000), "the pad comes up in its place")
    amy.wait_for_timeout(700)
    amy.screenshot(path=os.path.join(OUT, f"{LANG}-2-pad.png"))
    pb = amy.locator(".dst-pad").bounding_box()
    ok(pb["width"] >= 200 and pb["x"] >= 0 and pb["x"] + pb["width"] <= 390, f"a big one ({pb})")

    print("== a hand that isn't on it")
    began = tv.evaluate(BEGAN)
    t0 = time.time() * 1000 + 500
    amy.evaluate(TAPS, [t0 + x for x in (0, 420, 1200, 1500, 2350, 2500, 3400, 3600)])
    ok(until(lambda: ("乱" if zh else "uneven") in said(amy, ".dst-says"), 3000), f"all over the place: once more ({said(amy, '.dst-says')})")
    amy.screenshot(path=os.path.join(OUT, f"{LANG}-3-uneven.png"))
    amy.evaluate(TAPS, beats(tv, 4))
    n4 = said(amy, ".dst-face")
    ok(n4 == "4", f"four taps: four to go ({n4})")
    amy.screenshot(path=os.path.join(OUT, f"{LANG}-4-count.png"))
    amy.wait_for_timeout(2000)
    ok(said(amy, ".dst-face") == "" and not (deck(tv).get("song") or {}).get("step"), "stopped halfway: from the start again, nothing learnt")

    print("== eight taps")
    tv.evaluate("""() => { const w = window.__run = []; const go = () => { const f = window.__film; if (f && f.is === 'on' && !f.next) w.push([f.t, f.song, f.film]); window.__runId = requestAnimationFrame(go); }; go(); }""")
    late = amy.evaluate(TAPS, beats(tv, 8))
    ok(until(lambda: ("学会了" if zh else "Got it") in said(amy, ".dst-says"), 6000), f"she has it, the phone says so ({said(amy, '.dst-says')}; the taps up to {max(late)} ms late)")
    # (what this machine adds to a tap: the two clocks, and how late it got round to each)
    step, out = deck(tv)["song"]["step"], ahead(amy, tv) + sum(late) / len(late)
    ok(step["bpm"] == BPM and abs((step["first"] - out - FIRST + 2 * BEAT) % (4 * BEAT) - 2 * BEAT) < 45 and step["n"] == 1, f"the song's own beat, and its \"one\" ({step}; {out:.0f} ms of it this machine's)")
    amy.screenshot(path=os.path.join(OUT, f"{LANG}-5-done.png"))
    tv.wait_for_timeout(9000)
    ms, one = off(tv)
    ok(ms is not None and abs(ms + out) < 55 and abs(one + out / BEAT) < 0.12, f"and she's on it ({ms:.0f} ms from the beat, {one:.2f} beats from the \"one\")")
    run = tv.evaluate("() => { cancelAnimationFrame(window.__runId); return window.__run; }")
    # (between two pictures of the same film: how much further she got than the song did, ms)
    jumps = [abs((b1 - b0) * BEAT - (t1 - t0)) for (t0, b0, f0), (t1, b1, f1) in zip(run, run[1:]) if f0 == f1 and t1 - t0 < 400]
    ok(jumps and max(jumps) < 60, f"without a jump (at most {max(jumps or [0]):.0f} ms between two of {len(run)} pictures)")
    pulse = amy.evaluate("""() => { const r = document.querySelector('.dst-pad.is-known .dst-ring'); const a = r && r.getAnimations().find((x) => x.animationName === 'dst-beat'); if (!a) return null; const t = a.effect.getComputedTiming(); return { at: performance.timeOrigin + document.timeline.currentTime, into: t.progress * t.duration, every: t.duration }; }""")
    began = tv.evaluate(BEGAN)
    d = ((pulse["at"] - pulse["into"] - began - FIRST - out + ahead(amy, tv)) + BEAT / 2) % BEAT - BEAT / 2 if pulse else 999
    ok(pulse and abs(d) < 60, f"the pad pulses on it too ({d:.0f} ms off; {pulse})")

    print("== paused")
    tell(amy, "pause")
    ok(until(lambda: amy.locator(".dst-pad[disabled]").count() == 1, 5000), f"nothing to tap to: the pad's off ({said(amy, '.dst-says')})")
    tell(amy, "play")
    ok(until(lambda: amy.locator(".dst-pad:not([disabled])").count() == 1, 5000), "播放: on again")
    tv.wait_for_timeout(9000)
    ms, one = off(tv)
    ok(ms is not None and abs(ms + out) < 55, f"and she's still on the beat ({ms:.0f} ms)")
    ok(not amy._errs and not tv._errs, f"no errors ({(amy._errs + tv._errs)[:3]})")
    amy.context.close()
    tv.context.close()

    print("== another table, later")
    tv, code = table()
    ben = sit(br, code, "Ben")
    no_picks(ben)
    ask(ben, SONG)
    ok(until(lambda: (deck(tv).get("song") or {}).get("yt") == vid(SONG) and tv.evaluate(BEGAN), 60000), "the same song there")
    ok(until(lambda: ((deck(tv).get("song") or {}).get("step") or {}).get("n") == 0, 8000), f"its beat came with it ({(deck(tv).get('song') or {}).get('step')})")
    until(lambda: (tv.evaluate(HERS) or {}).get("bpm") == BPM, 60000)
    tv.wait_for_timeout(6000)
    ms, one = off(tv)
    ok(ms is not None and abs(ms + out) < 60 and abs(one + out / BEAT) < 0.15, f"she's on it, nobody tapped ({ms:.0f} ms, {one:.2f} beats)")
    ben.locator("#djr-tab-vibe").click()
    ben.wait_for_timeout(500)
    ok(ben.locator(".dst-card").count() == 0, "no line on the 气氛 page: she knows this one")
    ok(not ben._errs and not tv._errs, f"no errors ({(ben._errs + tv._errs)[:3]})")
    br.close()

print("\nall passed" if not fails else f"\n{len(fails)} failed: {fails}")
sys.exit(1 if fails else 0)
