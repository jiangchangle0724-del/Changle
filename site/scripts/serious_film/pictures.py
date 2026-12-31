"""Seven pictures (3:4, 1242 x 1656): cover, solo, blank, talk, caught, night, answer (README.md).

usage: python3 scripts/serious_film/pictures.py [names]
       CARD=gn-touqing python3 scripts/serious_film/pictures.py    (the post before the Lunar New Year: POSTS)
"""
import os
import sys

from stage import CARD, OUT, page
from camera import Kit

W, H, S = 480, 640, 1242 / 480
TOP = 112
GOLD = "<em>%s</em>"
CSS = """
.cap{top:24px!important;animation:none!important}.cap b{font-size:46px!important}.cap small{margin-top:3px!important}
.capshade{height:122px!important}
.sf{--lect-rest:470px!important;--peek-rest:%dpx!important}
"""


def screen(k, state, big, small, css="", rest=372, wait=2300):
    """one moment of the real game, our title where its top bar was"""
    g = page(k, state, clock=False, css=CSS % rest + css, w=W, h=H, scale=S, head=TOP)
    g.evaluate("(h) => window.__cap(h)", f"<b>{big}</b><small>{small}</small>")
    g.wait_for_timeout(wait)
    return g


# what is said about the word of each post. `solo`: another word, for whoever plays alone, and the number that deals who says what about it
POSTS = {
    "pineapple-express": {
        "ask": "住温哥华的，<em>请答题</em>", "word": "菠萝快车", "sub": "Pineapple Express",
        "answers": ["开去西雅图的火车", "一款本地精酿啤酒", "一家水果货运公司", "连下几天的暴雨"],
        "bluff": "一款本地精酿，喝着有点酸", "means": "从夏威夷一路吹过来的暴雨", "solo": ("vc-vancouver-special", 58), "css": "",
    },
    "gn-touqing": {
        "ask": "过年的词，<em>先答题</em>", "word": "偷青", "sub": "tōu qīng",
        "answers": ["天没亮去山里挖竹笋", "偷偷把白头发染黑", "考试偷看同桌的卷子", "元宵夜偷菜，盼着挨骂"],
        "bluff": "天没亮上山挖竹笋，嫩得很", "means": "被骂得越凶，这一年越走运", "solo": ("gn-laoshu", 58),
        "css": ".quiz{background:radial-gradient(80% 60% at 50% 62%,rgba(255,132,66,.6),transparent 72%),linear-gradient(#a3121f,#3a0614 82%)}.quiz li i{background:#c8302f}",
    },
}
POST = POSTS[CARD]
COVER = """
.quiz{position:fixed;inset:0;z-index:130;color:#f7f3ff;background:radial-gradient(80%% 60%% at 50%% 62%%,rgba(150,110,255,.62),transparent 72%%),linear-gradient(#1d0f4d,#0d0b20 80%%)}
.quiz>*{position:absolute;margin:0}
.quiz h1{left:0;right:0;top:32px;text-align:center;font:900 48px/1.12 "Changle Song",serif;letter-spacing:.02em;text-shadow:0 2px 0 rgba(12,6,40,.5)}.quiz h1 em{font-style:normal;color:#ffd479}
.quiz .slip{left:26px;right:26px;top:116px;height:372px;padding:22px 26px 0 42px;border-radius:18px;color:#2b2140;background:url(/art/v1/prop/dict-page.webp) 0 0/100% 100% #fdf3dc;background-blend-mode:multiply;box-shadow:0 22px 50px rgba(5,2,20,.62);transform:rotate(-1.3deg)}
.quiz .slip::before{content:"";position:absolute;left:27px;top:0;bottom:0;border-left:2px solid rgba(200,70,80,.42)}
.quiz .slip b{display:block;font:900 74px/1.1 "Changle Song",serif;letter-spacing:.01em}
.quiz .slip small{display:block;margin:2px 0 12px;font:italic 500 21px/1.3 Georgia,"Liberation Serif",serif;color:#6b5f80}
.quiz ul{list-style:none;margin:0;padding:13px 0 0;border-top:2px solid rgba(31,24,56,.18);display:grid;gap:8px}
.quiz li{display:flex;align-items:center;gap:14px;font:900 28px/1.2 "Figtree Variable","Noto Sans CJK SC"}
.quiz li i{flex:none;display:grid;place-items:center;width:38px;height:38px;border-radius:50%%;background:#6d4be0;color:#fff;font:900 21px/1 "Unbounded Variable",sans-serif}
.quiz .mate{background:center/contain no-repeat;filter:drop-shadow(0 12px 24px rgba(5,2,20,.5))}
.quiz .a{left:20px;top:432px;width:204px;height:204px;background-image:url(/art/v1/prop/part-honest-big.webp)}
.quiz .b{left:146px;top:446px;width:196px;height:196px;background-image:url(/art/v1/prop/part-judge.webp)}
.quiz .c{right:12px;top:428px;width:212px;height:212px;background-image:url(/art/v1/prop/part-bluffer-big.webp)}
""".replace("%%", "%")


def cover(k):
    g = page(k, {"phase": "peek"}, clock=False, css=COVER + POST["css"], w=W, h=H, scale=S)
    rows = "".join(f"<li><i>{x}</i>{t}</li>" for x, t in zip("ABCD", POST["answers"]))
    g.evaluate("(h) => { const d = document.createElement('div'); d.className = 'quiz'; d.innerHTML = h; document.body.append(d); }", f'<h1>{POST["ask"]}</h1><div class="slip"><b>{POST["word"]}</b><small>{POST["sub"]}</small><ul>{rows}</ul></div><i class="mate b"></i><i class="mate a"></i><i class="mate c"></i>')
    g.wait_for_timeout(1500)
    return g


def solo(k):
    """what whoever follows the link comes to: another word, and no answer to it here"""
    g = page(k, solo=POST["solo"], clock=False, css=CSS % 372 + ".solo{--fig:66px}.solo-word{gap:20px!important;padding-top:18px}.solo-stand{gap:10px!important}.solo-says{font-size:21px!important;padding:13px 20px 14px!important}.game-foot{display:none!important}", w=W, h=H, scale=S, head=TOP)
    g.evaluate("(h) => window.__cap(h)", f"<b>一个人：{GOLD % '你当裁判'}</b><small>三个人都说知道，只有一个没瞎编</small>")
    g.wait_for_selector(".solo-stand.is-heard", timeout=30000)
    g.wait_for_timeout(900)
    return g


def talk(k):
    g = screen(k, {"phase": "explain", "speaker": 2, "seen": True}, f"轮流{GOLD % '上台'}瞎编", "脸不红，心不跳，裁判随便问", ".sf-talk{transform:translateY(8px)}.sf-talk .wordline,.speakers-hint{visibility:hidden}")
    g.evaluate("(said) => { const r = document.querySelector('.lect-up').getBoundingClientRect(); window.__bub(said, r.top - 12, r.left + r.width / 2); }", POST["bluff"])
    g.wait_for_timeout(700)
    return g


def blank(k):
    g = screen(k, {"phase": "peek", "seen": True}, f"人多：{GOLD % '每人一本词典'}", "只有一本印了释义，别的只好瞎编")
    b = g.locator(".peek-grip").bounding_box()
    g.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    g.mouse.down()
    g.wait_for_timeout(1500)
    return g


def caught(k):
    g = screen(k, {"phase": "accuse", "seen": True}, f"{GOLD % '信错'}人了", "翻开词典，空白的就是在瞎编", ".show{--hero:290px!important}", wait=1200)
    g.locator('.who:has-text("小美")').click()
    g.wait_for_timeout(400)
    g.locator(".game-actions .btn-primary").click()
    g.wait_for_selector('.show-line[data-line="wrong"]', timeout=9000)
    g.wait_for_timeout(700)
    return g


def night(k):
    g = screen(k, {"phase": "reveal", "seen": True, "evening": True}, f"玩完有一本{GOLD % '今晚词典'}", "谁最能编，写得清清楚楚", ".sf-night-next{visibility:hidden}", wait=900)
    g.locator(".game-actions .btn-primary").click()
    g.wait_for_selector(".sf-night")
    g.wait_for_timeout(5200)
    return g


def answer(k):
    return screen(k, {"phase": "reveal", "seen": True}, f"答案是 {GOLD % 'D'}", POST["means"], ".sf-result .sf-note,.standings small{display:none!important}")


ALL = {"cover": cover, "solo": solo, "blank": blank, "talk": talk, "caught": caught, "night": night, "answer": answer}
if __name__ == "__main__":
    with Kit() as k:
        k.b.close()
        k.b = k.pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        for n, (name, make) in enumerate(ALL.items(), 1):
            if len(sys.argv) > 1 and name not in sys.argv[1:]:
                continue
            g = make(k)
            out = os.path.join(OUT, f"{n}-{name}.png")
            g.screenshot(path=out)
            print(out)
            g.context.close()
