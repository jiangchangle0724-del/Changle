"""The three takes: a tune guessed, the crate flicked through, who won (README.md).

usage: python3 scripts/tune_film/takes.py [a] [b] [c]        FPS=6 for a rough one, a minute; 60 takes ten
"""
import copy, datetime, sys
from tape import *
from playwright.sync_api import sync_playwright
# a game of the music box half way through, as the page keeps it (games/Resume.tsx); its tunes are nobody's property
box = json.load(open(os.path.join(HERE, "box.json"))); KEEP = "changle.game.tune"
def saved(rnd=0, scores=None):
    """song `rnd` + 1 is Auld Lang Syne (12), beside Happy Birthday, Jasmine Flower and Ode to Joy (src/data/tunes.ts)"""
    k = copy.deepcopy(box); k["table"] = "|".join(f"{q['id']}:{q['name']}" for q in PEOPLE); k["at"] = int(time.time() * 1000); d = k["data"]
    blank = lambda i: {"id": i, "t": "", "a": "", "ae": ""}
    d["tracks"][rnd] = {**d["tracks"][0], "id": 12, "t": "友谊地久天长", "four": [blank(3), blank(28), blank(12), blank(0)]}
    d["table"]["round"] = rnd
    if scores: d["scores"] = scores
    return k
which = sys.argv[1:] or ["a", "b", "c"]
with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    if "a" in which:
        t = Take(b, "a", 0.5, 11.4, 4.2, store={KEEP: saved()}); g = t.g; t.open("/g/name-that-tune/play", ".game-resume")
        g.get_by_role("button", name="继续这局").click(); g.clock.run_for(400); g.wait_for_timeout(500); g.clock.run_for(400)
        print("  step", g.evaluate("document.querySelector('.tb')?.dataset.step"), g.evaluate("[...document.querySelectorAll('.tb-acts button')].map(x => x.innerText)"))
        t.cap("这是哪首歌？", "听出来，就拍自己的团子")
        g.get_by_role("button", name="继续放").click(); t.to(2.75)
        t.slap(".tb-acts button", 1, "click"); t.to(t.lift); t.finger(".tb-acts button", 1, False)
        t.to(6.0); t.slap(".bz-pad", 0); t.cap("拍到，歌就停", "10 秒，四个歌名选一个"); t.to(t.lift); t.finger(".fo-one", 1, False)
        t.to(8.6); t.slap(".fo-one", 2, "click"); t.to(t.lift); t.finger(".fo-one", 2, False)
        t.to(9.3); t.cap("越早拍，分越多", "拍错了，喝一口"); t.close()
    if "b" in which:
        t = Take(b, "b", 0.3, 3.5, css=".crate-all{visibility:hidden!important}", now=datetime.datetime(2026, 12, 28, 20, 0).timestamp()); g = t.g; t.open("/g/name-that-tune/play", ".shf .crate-row .sl")
        spots = g.evaluate("(() => { const r = document.querySelector('.crate-row'); return [...r.querySelectorAll('.sl')].map(e => { const p = e.offsetParent === r ? e.offsetLeft : e.getBoundingClientRect().left - r.getBoundingClientRect().left + r.scrollLeft; return [e.innerText.split('\\n')[0], p + e.offsetWidth / 2 - r.clientWidth / 2] }) })()")
        print("  ", [x[0] for x in spots][:14])
        i1 = next(i for i, x in enumerate(spots) if "跨年" in x[0]); i0 = i1 + 8; x0, x1 = spots[i0][1], spots[i1][1]
        put = lambda x: g.evaluate("x => { const r = document.querySelector('.crate-row'); r.style.scrollSnapType = 'none'; r.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' })); r.scrollLeft = x; r.dispatchEvent(new Event('scroll')) }", x)
        for i in range(i1, i0 + 1): put(spots[i][1]); g.clock.run_for(60); g.wait_for_timeout(250)
        g.wait_for_timeout(900); t.to(0.0); t.cap("二十多张唱片", "想听哪张，放哪张"); n = 0
        while t.t < 3.5 - 0.5 / FPS:
            u = min(1.0, max(0.0, (t.t - 0.1) / 2.5)); put(x0 + (x1 - x0) * (1 - (1 - u) ** 2.6))
            f = min(1.0, max(0.0, (t.t - 0.1) / 0.24)); t.finger("", 0, 0.02 < t.t < 0.36, (118 + 214 * f, 268 - 10 * f))
            if n == 0 and t.t > 2.3: t.cap("跨年有专门一张", "从倒数唱到零点以后"); n = 1
            t.one()
        t.close()
    if "c" in which:
        t = Take(b, "c", 4.0, 3.9, store={KEEP: saved(4, {"a": 8, "b": 5, "c": 9, "d": 4})}); g = t.g; t.open("/g/name-that-tune/play", ".game-resume")
        g.get_by_role("button", name="继续这局").click(); g.clock.run_for(400); g.wait_for_timeout(500); g.clock.run_for(400)
        g.get_by_role("button", name="继续放").click(); t.to(-2.9)
        g.evaluate("document.querySelectorAll('.bz-pad')[2].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' }))"); t.to(-2.3)
        g.evaluate("document.querySelectorAll('.fo-one')[2].click()"); t.to(-0.1); print("  step", g.evaluate("[document.querySelector('.tb')?.dataset.step, [...document.querySelectorAll('.tb-acts button')].map(x => x.innerText)]"))
        g.evaluate("[...document.querySelectorAll('.tb-acts button')].pop().click()"); t.to(0.0); t.cap("今晚谁是猜歌王？", "1 到 15 个人，一部手机就能玩"); t.close()
    b.close()
