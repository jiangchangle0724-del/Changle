"""一人一首, three takes: a song sneaked in; its title, then whose it was; who won, and the list of songs (README.md).

usage: python3 scripts/tune_film/ours_takes.py [end] [a] [b] [c]        FPS=6 for a rough one; `end` plays a game to its last
song first and keeps it (ours_end.json, where take c begins): only after the game has changed. Needs the rooms server too.
"""
import datetime, sys, zlib
from tape import *
from playwright.sync_api import sync_playwright
KEEP = "changle.game.tune"; END = os.path.join(HERE, "ours_end.json")
WHEN = datetime.datetime(2026, 12, 28, 20, 0).timestamp()
# whose song is whose: only 老王's is heard, and that one we play ourselves (as if Apple's search had found it)
SONGS = {"a": {"id": 535824738, "t": "晴天", "a": "周杰伦", "ae": "Jay Chou", "l": 0, "y": 2003, "known": True},
         "b": {"id": 1596938779, "t": "孤勇者", "a": "陈奕迅", "ae": "Eason Chan", "l": 0, "y": 2021, "known": True},
         "c": {"id": 1773452221, "t": "APT.", "a": "ROSÉ & Bruno Mars", "ae": "ROSÉ & Bruno Mars", "l": 1, "y": 2024, "known": True},
         "d": {"id": 1794039438, "t": "两只老虎", "a": "儿歌", "ae": "Nursery rhyme", "l": 0, "y": 1987, "known": True, "row": [1794039438, "两只老虎", "儿歌", "Nursery rhyme", 0, 1987, "AudioPreview/tigers", "1|Music/tigers.jpg", "ca"]}}
# the caption stands on its own dark: things go up behind it. The dice always fall the same way: songs in the order they went
# in, and four nursery rhymes a child would know
CSS = ".sound-nudge,.bl-title small{display:none!important}.cap::before{content:'';position:absolute;inset:-4px 0 auto;height:142px;background:linear-gradient(#100c26 72%,rgba(16,12,38,0))}"
SURE = "Element.prototype.scrollIntoView = () => {}; Math.random = () => 0.2225"
DOWN = "i => document.querySelectorAll('.bz-pad')[i].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' }))"
STEP_IS = "document.querySelector('.tb')?.dataset.step"


def gathered(put):
    """a game with these people's songs in, as the page keeps it (games/Resume.tsx)"""
    game = {"rec": "ours", "seed": 77, "challenge": None, "day": "", "alone": False, "hard": False, "total": 4, "pool": "", "way": "whole", "ours": {"theme": "year", "each": 1, "put": []}}
    return {"v": 2, "table": "|".join(f"{q['id']}:{q['name']}" for q in PEOPLE), "at": int(WHEN * 1000), "data": {"game": game, "tracks": [], "scores": {}, "gather": {"put": [{"pid": p, "found": SONGS[p]} for p in put], "turn": len(put)}}}


def nobodys(ctx):
    """nothing in the film is anybody else's: our own covers (ours_covers.py), our own song (ours_song.py)"""
    own = {"access-control-allow-origin": "*"}; body = lambda f: open(f"{OUT}/{f}", "rb").read()
    def cover(r):
        u = r.request.url; r.fulfill(status=200, body=body(f"covers/{'tigers' if 'tigers' in u else zlib.crc32(u.split('/v4/')[-1].encode()) % 12}.png"), headers={"content-type": "image/png", **own})
    ctx.route("**/*.mzstatic.com/**", cover); ctx.route("**/api/oops", lambda r: r.abort())
    ctx.route("**/itunes-assets/**", lambda r: r.fulfill(status=200, body=body("tiger.mp3"), headers={"content-type": "audio/mpeg", **own}))


class Ours(Take):
    def __init__(self, browser, name, before, seconds, kept, after=0.0):
        super().__init__(browser, name, before, seconds, after, store={KEEP: kept}, css=CSS, now=WHEN); nobodys(self.c)
        self.open("/g/name-that-tune/play", ".game-resume"); g = self.g; g.evaluate(SURE)
        g.get_by_role("button", name="继续这局").click(); g.clock.run_for(400); g.wait_for_timeout(900); g.clock.run_for(400)
    def up(self): self.to(self.lift); self.g.evaluate("() => { document.getElementById('finger').dataset.on = '' }")
    def hold(self, ms):
        """what the page has to fetch comes in its own time; whatever begins to move meanwhile waits for the film"""
        for _ in range(ms // 40): self.g.evaluate("__step(0)"); self.g.wait_for_timeout(40)
    def tap(self, sel, i=0, wait=0, down="click"):
        self.slap(sel, i, down); self.hold(wait); self.up()
    def until(self, step, most):
        while self.g.evaluate(STEP_IS) != step and self.t < most: self.one()


def play_to_the_last(b):
    c = b.new_context(viewport={"width": W, "height": H}, has_touch=True, is_mobile=True, locale="zh-CN", service_workers="block"); nobodys(c); c.route("**/api/ev", lambda r: r.abort()); g = c.new_page()
    put = {"lazysusan.settings.v1": {"lang": "zh", "sound": True, "music": False, "customPenalty": "", "players": PEOPLE}, KEEP: {**gathered("dabc"), "at": int(time.time() * 1000)}, "lazysusan.entered": "1"}
    g.goto(BASE + "/g/name-that-tune"); g.evaluate("([p]) => { for (const [k, v] of Object.entries(p)) localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('lazysusan.entered', '1') }", [put])
    g.goto(BASE + "/g/name-that-tune/play"); g.wait_for_selector(".game-resume", timeout=60000); g.evaluate(SURE); g.get_by_role("button", name="继续这局").click(); g.wait_for_timeout(900); g.locator(".tb-acts .btn-primary").click()
    for n, who in enumerate((0, 2, 0, None)):
        g.wait_for_selector('.tb[data-step="play"]', timeout=30000); g.wait_for_timeout(700); k = json.loads(g.evaluate(f"localStorage.getItem('{KEEP}')")); t = k["data"]["tracks"][n]
        if who is None: break
        g.evaluate(DOWN, who); g.wait_for_timeout(500); g.locator(".fo-one").nth([x["id"] for x in t["four"]].index(t["id"])).click(); g.wait_for_selector('.tb[data-step="reveal"]'); g.wait_for_timeout(2300)
        g.evaluate(DOWN, "abcd".index(t["from"][0])); g.wait_for_timeout(1300); g.locator(".tb-next").click()
    k["data"]["scores"] = {"a": 6, "b": 7, "c": 8, "d": 5}; json.dump(k, open(END, "w", encoding="utf-8"), ensure_ascii=False, indent=1); print(END); c.close()


which = sys.argv[1:] or ["a", "b", "c"]
with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    if "end" in which: play_to_the_last(b)
    if "a" in which:
        t = Ours(b, "a", 0.4, 5.9, gathered("")); g = t.g; t.to(-0.1); t.cap("每人偷偷放一首歌", "别让旁边的人看见"); t.to(1.05)
        t.tap(".tb-acts .btn-primary", wait=2200); g.evaluate(SURE); t.to(1.75); t.cap("打两个字母就找到", "q t，就是《晴天》")
        t.slap(".pk-field input", 0, "click"); g.locator(".pk-field input").focus(); t.up(); t.to(2.2)
        g.keyboard.type("q"); t.hold(500); t.to(2.5); g.keyboard.type("t"); t.hold(600); t.to(3.3)
        t.tap(".pk-row", wait=500); t.to(4.3); t.tap(".tb-acts .btn-primary", wait=300); t.to(4.62); t.cap("放好了，传给下一个", "四个人，每人一首"); t.close()
    if "b" in which:
        t = Ours(b, "b", 0.4, 12.3, gathered("dabc"), 1.0); g = t.g; t.to(-0.1); t.cap("四个人，四首歌", "做成这桌人的唱片"); t.to(0.9)
        t.tap(".tb-acts .btn-primary", wait=2500); t.to(1.6); t.cap("歌一响，抢歌名", "听出来，就拍自己的团子"); t.until("play", 9); T = t.t; t.to(T + 2.3)
        t.tap(".bz-pad", 0, down="pointerdown"); t.to(T + 3.6); titles = g.evaluate("[...document.querySelectorAll('.fo-one strong')].map(x => x.innerText)"); print("  needle down at", round(T, 2), titles)
        t.tap(".fo-one", titles.index("两只老虎")); t.to(T + 4.5); t.cap("谁在循环《两只老虎》？", "猜中是谁放的，再加一分"); t.to(T + 7.2)
        t.tap(".bz-pad", 3, down="pointerdown"); t.to(t.t + 0.35); t.cap("哦，家里有娃的", "要是没猜中，老王加一分"); t.close()
    if "c" in which:
        end = json.load(open(END, encoding="utf-8")); end["at"] = int(WHEN * 1000); k = end["data"]["tracks"][3]; own = "abcd".index(k["from"][0])
        t = Ours(b, "c", 9.0, 5.0, end); g = t.g; g.get_by_role("button", name="继续放").click(); t.until("play", -4); t.to(t.t + 0.4); g.evaluate(DOWN, 1 if own == 0 else 0); t.to(t.t + 0.6)
        g.evaluate("i => document.querySelectorAll('.fo-one')[i].click()", [x["id"] for x in k["four"]].index(k["id"])); t.to(t.t + 2.4); g.evaluate(DOWN, own); t.to(-0.1); g.evaluate("document.querySelector('.tb-next').click()")
        t.to(0.0); t.cap("今晚谁最懂大家？", "3 到 15 个人，一部手机就能玩"); t.to(1.9); T, said = t.t, False
        far = g.evaluate("document.querySelector('.fin-songs').getBoundingClientRect().top - 128")
        while t.t < T + 1.2:                           # a thumb pushes the list up
            u = min(1.0, (t.t - T) / 0.95); g.evaluate("y => { document.querySelector('.fin').style.transform = `translateY(${-y}px)` }", far * (1 - (1 - u) ** 3)); t.finger("", 0, t.t < T + 0.42, (300, 560 - 300 * min(1.0, (t.t - T) / 0.42)))
            if not said and t.t > T + 0.3: t.cap("散场，带走这桌人的歌单", "谁放了哪首，都在上面"); said = True
            t.one()
        t.close()
    b.close()
