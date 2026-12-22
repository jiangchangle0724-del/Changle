"""How long each song's video is, asked of YouTube's own player as the big screen uses it (no key, no
quota): a list once had a ten-hour mix for 春节序曲 and a twelve-minute film for 可惜没如果 (Dec 22).

    python3 scripts/dj_songs/lengths.py            every song (324 take about ten minutes)
    python3 scripts/dj_songs/lengths.py 晴天 童话   only those, by title, singer or video id

Run it after adding songs. It prints the ones under 80 seconds or over 7 minutes, and any it knows
nothing about. From a server YouTube often won't play a video (error 150: it takes us for a robot);
its length and title come all the same, so that isn't counted against a song."""
import json
import os
import re
import sys

from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
SONGS = [json.loads(m) for m in re.findall(r'^ {2}(\[".*"\]),$', open(os.path.join(HERE, "../../src/data/djSongs.ts"), encoding="utf-8").read(), re.M)]
PAGE = """<!doctype html><meta charset="utf-8"><div id="p"></div><script src="https://www.youtube.com/iframe_api"></script><script>
let P;
function onYouTubeIframeAPIReady() {
  P = new YT.Player('p', { width: 480, height: 270, playerVars: { autoplay: 1, controls: 0, mute: 1, origin: 'https://changle.ca' }, events: { onReady: () => { window.ready = true; } } });
}
window.look = (id) => new Promise((done) => {
  P.loadVideoById(id);
  const from = performance.now();
  const t = setInterval(() => {
    const v = P.getVideoData() || {}, s = P.getDuration();
    if ((v.video_id === id && s > 0) || performance.now() - from > 20000) { clearInterval(t); P.stopVideo(); done(v.video_id === id && s > 0 ? { s: Math.round(s), t: v.title, a: v.author } : null); }
  }, 150);
});
</script>"""

want = [w.lower() for w in sys.argv[1:]]
songs = [s for s in SONGS if not want or any(w in f"{s[0]} {s[1]} {s[2]}".lower() for w in want)]
odd = 0
with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    pg = None
    for i, (yt, t, a, *_) in enumerate(songs):
        if i % 40 == 0:  # (a fresh player now and then: an old one gets slow)
            if pg:
                pg.close()
            pg = b.new_page()
            pg.route("https://changle.ca/lengths", lambda r: r.fulfill(status=200, content_type="text/html", body=PAGE))
            pg.goto("https://changle.ca/lengths")
            pg.wait_for_function("() => window.ready", timeout=30000)
        r = pg.evaluate("(id) => window.look(id)", yt)
        if not r or not 80 <= r["s"] <= 420:
            odd += 1
            print("!", t, "/", a, yt, f'{r["s"] // 60}:{r["s"] % 60:02d}  {r["t"]} @{r["a"]}' if r else "no answer", flush=True)
        elif want:
            print(" ", t, "/", a, yt, f'{r["s"] // 60}:{r["s"] % 60:02d}  {r["t"]} @{r["a"]}', flush=True)
    b.close()
print(f"{len(songs)} looked at, {odd} odd")
