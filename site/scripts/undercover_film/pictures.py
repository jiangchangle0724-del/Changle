"""Six pictures (3:4, 1242 x 1656) of 谁是卧底 with 温哥华的词: cover, list, deal, talk, catch, own (README.md).

usage: python3 scripts/undercover_film/pictures.py [names]
"""
import sys
from camera import *

W2, H2, S2 = 480, 640, 1242 / 480
GOLD = '<span style="color:#ffcf6b">%s</span>'
HEAD = ".screen header{height:96px!important;min-height:0!important;padding:0!important}.screen header *{visibility:hidden!important}.uc-fill::after,.uc-fill::before{display:none!important}"
# what the cover and the film's own scenes have on: colour and hat by number and by the stage's names
P = [("a", "小美", 2, None), ("b", "阿强", 4, "santa"), ("c", "Kevin", 8, "phones"), ("d", "老王", 0, "hat"), ("e", "Lily", 12, "bunny"), ("f", "大鹏", 3, "sprout"), ("g", "思思", 5, "santa")]
cast = lambda ids: [{"id": i, "name": n, "color": c, "hat": h} for i, n, c, h in P if i in ids]


def seats(uc="a"):
    return [{"player": dict(q), "role": "undercover" if q["id"] == uc else "civilian", "alive": True} for q in PEOPLE]


def hold(g, sel, ms):
    b = g.locator(sel).first.bounding_box()
    g.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    g.mouse.down()
    g.wait_for_timeout(ms)


def title(big, small):
    shade = '<i style="position:absolute;inset:0 0 auto 0;height:210px;background:linear-gradient(rgba(16,6,46,.94) 45%,rgba(16,6,46,.6) 72%,transparent)"></i>'
    return f'{shade}<div class="t" style="top:26px;font-size:50px">{big}</div><div class="s" style="top:94px;font-size:19px">{small}</div>'


def screen(k, name, state, big, small):
    """one moment of the real game, our title where its top bar was"""
    g = k.game(state, w=W2, h=H2, s=S2, path="/g/undercover/play" if state else "/g/undercover/play?words=own")
    k.over(g, title(big, small), HEAD, hide=False)
    g.wait_for_timeout(2300)
    return g


def cover(k):
    looks = {"a": {"role": "uc", "face": "sly"}, **{i: {"face": f} for i, f in dict(b="shock", c="think", e="shock", g="shock").items()}}
    # everybody bright: the game keeps those out of the light darker
    css = ".uc-p-name{display:none!important}.uc-cone{opacity:.36!important}.uc-p-skin img.uc-body + img.uc-body{opacity:.14!important}.uc-p[data-role=uc] .uc-p-skin img.uc-body + img.uc-body{opacity:0!important}.uc-p[data-dim] :is(.uc-hat,.uc-arm){filter:none!important}"
    html = f"""
<i style="position:absolute;inset:0 0 auto 0;height:230px;background:linear-gradient(rgba(16,6,46,.92) 40%,rgba(16,6,46,.62) 70%,transparent)"></i>
<div class="t" style="top:27px;font-size:61px">只有温哥华人</div><div class="t" style="top:97px;font-size:52px">{GOLD % "才懂的"}谁是卧底</div>
<div class="paper" style="position:absolute;left:14px;bottom:20px;width:186px;height:94px;transform:rotate(-4deg)"><small>平民的词</small><span style="font-size:30px;line-height:1.25">去美国加油</span></div>
<div class="paper uc" style="position:absolute;right:12px;bottom:16px;width:196px;height:94px;transform:rotate(3.5deg)"><small>卧底的词</small><span style="font-size:28px;line-height:1.25">去美国拿包裹</span></div>"""
    return scene(k, {"cast": cast("abceg"), "looks": looks, "shot": {"kind": "close", "id": "a"}, "free": {"top": 150, "bottom": 120}}, html, css)


ROWS = [("早上九点才天亮", "晚上十点才天黑"), ("车被拖走", "车窗被砸"), ("说 sorry", "说 no worries"), ("雨季", "花粉季"), ("大统华", "H Mart"), ("退税", "补税"), ("郊狼", "臭鼬"), ("下车谢司机", "给小费")]


def bank():
    """every pair of 温哥华的词, to be sure that what a picture says is really in the game"""
    src = open(os.path.join(HERE, "..", "..", "src", "data", "undercover.ts"), encoding="utf-8").read()
    src = src[src.index("export const VAN_PAIRS") :]
    return re.findall(r'^\s+p\("([^"]+)", "[^"]*", "([^"]+)"', src[: src.index("\n];")], re.M)


def puppet(k, who, look):
    """one of them alone, cut out"""
    clear = "html,body,#root,.screen,.uc-stage{background:transparent!important}.uc-back,.uc-wall,.uc-set,.uc-dusk,.uc-lamp,.uc-siren,.uc-p-shadow,.uc-p-name,.uc-bulbs{display:none!important}.uc-p-idle{animation:none!important}"
    g = scene(k, {"cast": cast(who), "looks": {who: look}, "shot": {"kind": "close", "id": who}, "free": {"top": 120, "bottom": 40}}, "", clear, w=420, h=520, wait=900)
    im = Image.open(io.BytesIO(g.screenshot(omit_background=True)))
    g.context.close()
    out = io.BytesIO()
    im.crop(im.getbbox()).save(out, "PNG")
    return "data:image/png;base64," + base64.b64encode(out.getvalue()).decode()


def list_(k):
    pairs = bank()
    assert all(r in pairs for r in ROWS), "a pair that isn't in the game"
    tilt = [-1.1, 0.9, -0.6, 1.2, -1, 0.7, -1.2, 0.8]
    rows = "".join(f'<div class="row" style="top:{113 + i * 50.5}px"><div class="paper" style="transform:rotate({tilt[i]}deg)"><b>{a}</b></div><div class="paper r" style="transform:rotate({-tilt[(i + 3) % 8]}deg)"><b>{b}</b></div></div>' for i, (a, b) in enumerate(ROWS))
    css = """
.uc-stage{filter:blur(9px) brightness(.62) saturate(1.1);transform:scale(1.12)}.uc-p-name{display:none!important}
.xhs .row{position:absolute;left:22px;right:22px;display:grid;grid-template-columns:1fr 1fr;gap:12px}
.xhs .row .paper{height:43px;border-radius:14px;border-width:2px;box-shadow:0 8px 18px rgba(5,2,20,.5)}
.xhs .row b{font:900 23px/1 "Unbounded Variable","Noto Sans CJK SC";white-space:nowrap}
.xhs .row .r{border-color:#ff5a72;background:linear-gradient(#ffeef0,#f8d5d8)}
.xhs .col{position:absolute;top:87px;font:800 15px/1.4 "Figtree Variable","Noto Sans CJK SC";width:212px;text-align:center}
.xhs .say{position:absolute;left:170px;bottom:28px;width:282px;height:58px;border-radius:29px;background:#f7f3ff;color:#120d26;display:grid;place-items:center;font:900 20px/1 "Unbounded Variable","Noto Sans CJK SC";box-shadow:0 12px 26px rgba(5,2,20,.55)}
.xhs .say::before{content:"";position:absolute;left:-13px;top:19px;width:26px;height:24px;background:#f7f3ff;clip-path:polygon(100% 0,100% 100%,0 62%)}"""
    html = f"""<i style="position:absolute;inset:0;background:linear-gradient(rgba(16,6,46,.72),rgba(16,6,46,.42))"></i>
<div class="t" style="top:20px;font-size:49px">住过的人{GOLD % "一看就笑"}</div>
<div class="col" style="left:22px;color:#ffe3ad">平民拿到</div><div class="col" style="right:22px;color:#ff8c9d">卧底拿到</div>{rows}
<img src="{puppet(k, "a", {"role": "uc", "face": "sly"})}" style="position:absolute;left:16px;bottom:-22px;width:132px;filter:drop-shadow(0 -6px 22px rgba(5,2,20,.55))">
<div class="say">一共 {len(pairs)} 组，还差哪组？</div>"""
    return scene(k, {"cast": cast("abcdefg"), "looks": {}, "shot": {"kind": "ring", "front": "a"}, "free": {"top": 60, "bottom": 60}}, html, css, w=W2, h=H2, s=S2)


def deal(k):
    g = screen(k, "deal", kept(phase="deal", seats=seats(), dealIndex=1), "按住" + GOLD % "看词", "一部手机传一圈，松手词就没了")
    hold(g, ".uc-card", 1500)
    return g


def talk(k):
    return screen(k, "talk", kept(phase="talk", seats=seats(), turn=2), "轮流" + GOLD % "说一句", "说太准会暴露，说太虚会被怀疑")


def catch(k):
    g = screen(k, "catch", kept(phase="vote", seats=seats(), turn=7), "三二一，" + GOLD % "抓卧底", "一起指，被指最多的关灯揭晓")
    g.locator('.uc-p-hit[aria-label^="小美"]').click()
    g.wait_for_timeout(900)
    hold(g, ".uc-hold", 1150)
    g.mouse.up()
    g.wait_for_selector(".uc-stamp", timeout=9000)
    g.wait_for_timeout(1300)
    return g


def own(k):
    g = screen(k, "own", None, "还能" + GOLD % "自己出题", "写两个只有你们才懂的词")
    g.locator('.uc-p-hit[aria-label^="Kevin"]').evaluate("e=>e.click()")
    g.wait_for_timeout(1500)
    g.get_by_role("button", name=re.compile("^去写词")).click()
    g.wait_for_timeout(900)
    two = g.locator(".uc-write textarea")
    two.nth(0).fill("阿强的厨艺")
    two.nth(1).fill("阿强的歌声")
    g.evaluate("document.activeElement.blur()")
    g.wait_for_timeout(1500)
    return g


ALL = {"cover": cover, "list": list_, "deal": deal, "talk": talk, "catch": catch, "own": own}
if __name__ == "__main__":
    with Kit() as k:
        for n, (name, make) in enumerate(ALL.items(), 1):
            if len(sys.argv) > 1 and name not in sys.argv[1:]:
                continue
            g = make(k)
            k.save(g, os.path.join(OUT, f"{n}-{name}.png"))
            g.context.close()
