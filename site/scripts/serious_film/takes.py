"""The film's takes: hook, table, means, book, blank, end (README.md).

usage: python3 scripts/serious_film/takes.py 60 [names]   (12 instead of 60 for a rough one)
"""
import sys
import time

from stage import OUT, Film, page
from camera import Kit

# Three, two, one: the game counts a finger every 760 ms. That is two beats, so every cut and tap is on one.
BEAT = 0.38
Q = '<i style="font-style:normal;margin-right:-.42em">？</i>'
MAIN = ".game-actions .btn-primary"


def cap(g, big="", small=""):
    g.evaluate("(h) => window.__cap(h)", f"<b>{big}</b><small>{small}</small>" if big else "")


def hear(g, kind, name, *args):
    """a sound of ours, written down like the game's"""
    g.evaluate("([k, n, a]) => window.__log.push([performance.now(), k, n, a])", [kind, name, list(args)])


def mid(g, sel):
    b = g.locator(sel).first.bounding_box()
    return b["x"] + b["width"] / 2, b["y"] + b["height"] / 2


def down(g, sel):
    x, y = mid(g, sel)
    g.mouse.move(x, y)
    g.evaluate("([x, y]) => window.__finger(x, y, true)", [x, y])
    g.mouse.down()


def up(g):
    g.mouse.up()
    g.evaluate("() => { const f = document.getElementById('finger'); if (f) f.dataset.on = ''; }")


def tap(f, g, sel):
    """a finger's tap: 0.1 s"""
    down(g, sel)
    f.roll(0.1)
    up(g)


def begin(f, g, name, rest=1800):
    """once everything is in its place, the page's clock is ours"""
    g.wait_for_timeout(rest)
    g.clock.pause_at((g.evaluate("Date.now()") + 200) / 1000)
    g.evaluate("() => { window.__log.length = 0; }")
    f.open(name)
    f.take(g)


def hook(f, k):
    """the word goes up"""
    g = page(k, {"phase": "peek"}, css=".entry{animation:near 3.2s linear both!important}@keyframes near{from{transform:none}to{transform:scale(1.035)}}")
    cap(g, f"<em>这是什么{Q}</em>", "温哥华一到冬天就会碰上它")
    begin(f, g, "hook", 2600)
    f.to(6 * BEAT + 0.1)
    f.close()


LINES = [("从温哥华开去西雅图的火车", 6), ("一款本地精酿，喝着有点酸", 6), ("夏威夷吹过来的「大气河」，\n一来就下好几天暴雨", 8)]


def table(f, k):
    """three say what it is; three, two, one, point; the gavel; the books open"""
    g = page(k, {"phase": "explain", "speaker": 1, "seen": True}, css=".sf-talk{transform:translateY(30px)}.sf-talk .wordline,.speakers-hint,.countin-point:nth-child(4){visibility:hidden}")
    cap(g, f"菠萝快车<em>是什么{Q}</em>", "三个人都说知道，只有一个没瞎编")
    begin(f, g, "table", 1500)
    at = 0
    for i, (line, beats) in enumerate(LINES):
        if i:
            g.evaluate("() => window.__bub('')")
            tap(f, g, MAIN)
            f.roll(0.36)
        else:
            f.roll(0.12)
        g.evaluate("([t]) => window.__bub(t, document.querySelector('.lect-up').getBoundingClientRect().top - 12)", [line])
        hear(g, "sfx", "pop")
        at += beats
        f.to(at * BEAT)
    g.evaluate("() => window.__bub('')")
    cap(g, f"你信谁{Q}", "三，二，一，一起指")
    tap(f, g, MAIN)
    f.to(30 * BEAT)
    tap(f, g, ".countin")
    f.to(31.5 * BEAT)
    tap(f, g, '.who:has-text("小美")')
    f.to(33 * BEAT)
    tap(f, g, MAIN)
    f.roll(1.2, until=lambda: any(s[2] == "gavel" for s in g.evaluate("window.__log")))
    hit = f.t
    print("the gavel lands at", round(hit, 2))
    f.roll(0.25)
    cap(g, "翻开词典看看", "空白的，就是在瞎编")
    f.to(hit + 3.48 + 0.3)
    cap(g, "被骗了！", "小美那本是空白的，全是现编")
    f.to(hit + 5.93 + 0.35)
    cap(g, "没瞎编的<em>是老王</em>", "他那本，印了释义")
    f.to(hit + 8.1)
    f.close()


def means(f, k):
    """the bars run off the meaning"""
    g = page(k, {"phase": "reveal", "seen": True}, css=".sf-result .sf-note,.standings small{display:none!important}")
    g.evaluate("() => { const e = document.querySelector('.entry'); e.classList.remove('is-shown'); e.classList.add('is-barred'); }")
    cap(g, "原来<em>不是火车</em>", "是从夏威夷一路吹过来的暴雨")
    begin(f, g, "means")
    f.roll(0.2)
    g.evaluate("() => { const e = document.querySelector('.entry'); e.classList.remove('is-barred'); e.classList.add('is-wiping'); }")
    hear(g, "cue", "wipe")
    f.to(12 * BEAT + 0.1)
    f.close()


def dictionary(f, k, name, looked, big, small, beats):
    """somebody holds their dictionary open"""
    g = page(k, {"phase": "peek", "seen": True, "looked": looked})
    cap(g, big, small)
    begin(f, g, name, 2200)
    f.roll(0.12)
    down(g, ".peek-grip")
    f.to(beats * BEAT + 0.1)
    f.close()


def book(f, k):
    dictionary(f, k, "book", 2, "每人一本词典", "只有一本印了释义", 6)


def blank(f, k):
    dictionary(f, k, "blank", 0, "别的都漏印了", "拿到的人，就一本正经地瞎编", 6)


END = """
.end{position:fixed;inset:0;z-index:130;color:#f7f3ff;text-align:center;background:radial-gradient(75%% 46%% at 50%% 58%%,rgba(150,110,255,.5),transparent 70%%),linear-gradient(#170b3d,#0d0b20 72%%)}
.end>*{position:absolute;left:0;right:0;margin:0}
.end h1{top:122px;font:900 90px/1.1 "Changle Song",serif;letter-spacing:.03em;text-indent:.03em}
.end .say{top:236px;font:700 25px/1.4 "Figtree Variable","Noto Sans CJK SC";color:#ffd479}
.end .foot{top:606px;font:800 23px/1.6 "Figtree Variable","Noto Sans CJK SC"}.end .foot small{display:block;font-weight:600;font-size:19px;color:#cbbff0}
.end i{left:50%%;right:auto;display:block;background:center/contain no-repeat}
.end .b{width:216px;height:216px;margin-left:-104px;top:304px;background-image:url(/art/v1/prop/part-judge.webp)}
.end .a{width:234px;height:234px;margin-left:-208px;top:366px;background-image:url(/art/v1/prop/part-honest-big.webp)}
.end .c{width:244px;height:244px;margin-left:-26px;top:366px;background-image:url(/art/v1/prop/part-bluffer-big.webp)}
@keyframes rise{from{opacity:0;transform:translateY(60px) scale(.7)}to{opacity:1;transform:none}}
@keyframes drop{from{opacity:0;transform:scale(1.35)}to{opacity:1;transform:none}}
.end h1{animation:drop 260ms cubic-bezier(.3,.9,.4,1) both}
.end .say{animation:rise 340ms 240ms cubic-bezier(.2,.9,.3,1.2) both}
.end i{animation:rise 420ms cubic-bezier(.2,.9,.3,1.35) both}.end .b{animation-delay:380ms}.end .a{animation-delay:480ms}.end .c{animation-delay:580ms}
.end .foot{animation:rise 340ms 900ms cubic-bezier(.2,.9,.3,1.1) both}
""".replace("%%", "%")


def end(f, k):
    """what it is called, and what it takes"""
    g = page(k, {"phase": "peek"}, css=END)
    begin(f, g, "end", 1200)
    g.evaluate("""() => { const d = document.createElement('div'); d.className = 'end'; d.innerHTML = '<h1>一本正经</h1><p class="say">瞎编，也要编得像真的</p><i class="b"></i><i class="a"></i><i class="c"></i><p class="foot">一个人当裁判，人多一起编<small>一部手机就能玩，免费，不用下载</small></p>'; document.body.append(d); }""")
    hear(g, "cue", "gavel")
    f.to(8 * BEAT + 1.0)
    f.close()


ALL = {"hook": hook, "table": table, "means": means, "book": book, "blank": blank, "end": end}
if __name__ == "__main__":
    fps = int(sys.argv[1]) if len(sys.argv) > 1 else 60
    with Kit() as k:
        k.b.close()
        k.b = k.pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        f = Film(k, fps, OUT)
        for name in sys.argv[2:] or list(ALL):
            t = time.time()
            ALL[name](f, k)
            print(name, "took", round(time.time() - t), "s", flush=True)
