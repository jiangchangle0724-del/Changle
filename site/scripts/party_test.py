"""The seven newer games, one phone and online, against the local dev servers.

usage: python3 scripts/party_test.py [base_url] [game ...]
games: superlatives punchline postit freeze limbo limbo-variants tune euchre
Screenshots go to $SHOTS (default: scratchpad/party).
"""
import base64, json, math, os, re, sys, time
from playwright.sync_api import sync_playwright

import slow

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173/")
ONLY = [a for a in sys.argv[1:] if not a.startswith("http")]
OUT = os.environ.get("SHOTS", "/tmp/claude-0/-home-claude/9e141460-a70a-5df4-ae5a-70d27259d966/scratchpad/party")
os.makedirs(OUT, exist_ok=True)
# the lobby's games in order (ONLINE_GAMES in shared/protocol.ts): a game's index is its tile
ORDER = ["truth", "rogue", "trip", "superlatives", "king", "drama", "postit", "limbo", "prompts", "euchre", "dice", "freeze", "wheel", "undercover", "tune", "punchline", "draw", "dj", "hide", "lastcard", "straightface", "dance", "hangon", "passphrase", "spill", "crack", "topoff", "saynext", "shot", "strike"]
GAME_INDEX = {g: i for i, g in enumerate(ORDER)}
PLAYERS = [{"id": f"p{i}", "name": n} for i, n in enumerate(["Steve", "Mia", "Jay", "Kev"])]

fails = []


def ok(cond, msg):
    print(("ok   " if cond else "FAIL ") + msg, flush=True)
    if not cond:
        fails.append(msg)


def phone(browser, name, lang="zh", players=None, w=390, h=844, sound=False):
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True)
    pg = ctx.new_page()
    slow.ease(pg)
    settings = {"lang": lang, "sound": sound, "music": sound, "customPenalty": "", "players": players or []}
    pg.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s);" % json.dumps(json.dumps(settings)))
    errs = []
    # (not the browser's own note that two pages didn't fade into one another: here the styles that ask for it come late)
    pg.on("pageerror", lambda e: errs.append(str(e)) if "ViewTransition" not in str(e) else None)
    # (the home page's table buzzes as it turns by itself, before anybody has tapped: the browser says it won't)
    pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" and "navigator.vibrate" not in m.text else None)
    pg._errs = errs
    pg._name = name
    return pg


def shot(pg, tag):
    pg.screenshot(path=os.path.join(OUT, f"{tag}-{pg._name}.png"))


def view(pg):
    return pg.evaluate("() => window.__room && window.__room.game")


def room(pg):
    return pg.evaluate("() => window.__room")


def me(pg):
    return pg.evaluate("() => window.__room && window.__room.you")


def until(fn, timeout=8000, step=120):
    end = time.time() + timeout / 1000
    while time.time() < end:
        try:
            v = fn()
            if v:
                return v
        except Exception:
            pass
        time.sleep(step / 1000)
    return None


def clear_stamps(pages, wait=True):
    if wait:
        time.sleep(0.4)
    for _ in range(14):
        busy = False
        for g in pages:
            if g.locator(".stamp-layer").count() == 0:
                continue
            busy = True
            for label in ("我喝了", "做完了", "继续", "I drank", "Done it", "Continue"):
                b = g.locator(".stamp-layer button", has_text=label)
                if b.count():
                    try:
                        b.first.click(timeout=1500)
                    except Exception:
                        pass
                    break
        if not busy:
            return
        time.sleep(0.5)


def seat_table(browser, names, lang="zh", loud=False):
    host = phone(browser, names[0], lang, sound=loud)
    host.goto(BASE, wait_until="networkidle")
    host.wait_for_timeout(400)
    # (the bar's 入座, a table of your own; the phone's own name goes with it, so it's there before the sheet looks for one)
    host.evaluate("n => localStorage.setItem('lazysusan.name', n)", names[0])
    host.locator(".dock-join").click()
    host.locator(".way.is-own").click()
    host.wait_for_timeout(400)
    host.locator(".join-open").click()
    host.wait_for_url(re.compile(r"/t/[A-Z0-9]{4}"), timeout=5000)
    code = re.search(r"/t/([A-Z0-9]{4})", host.url).group(1)
    until(lambda: room(host))
    guests = []
    for n in names[1:]:
        g = phone(browser, n, lang, sound=loud)
        g.goto(BASE + f"t/{code}", wait_until="networkidle")
        g.wait_for_timeout(250)
        g.locator(".join-card input").fill(n)
        g.locator(".join-card button[type=submit]").click()
        guests.append(g)
    for g in guests:
        until(lambda: room(g))
    ok(until(lambda: len(room(host)["seats"]) == len(names)), f"{len(names)} seated at {code}")
    host.wait_for_timeout(400)
    return host, guests, code


def settled(host, still=1.6):
    """Back from a finished game the table turns itself to the next one after a moment (下一道, Lobby.tsx), and a tap on
    its button while it turns is no tap: wait until it has shown the same game for this many seconds."""
    seen, since = None, time.time()
    while time.time() - since < still:
        now = (room(host)["front"], host.locator(".lobby-pick.is-turning").count())
        if now != seen:
            seen, since = now, time.time()
        time.sleep(0.1)


def start_game(host, everyone, gid):
    if room(host).get("night"):
        settled(host)
    if room(host)["front"] != GAME_INDEX[gid]:
        host.locator(f'.lobby [data-tile="{GAME_INDEX[gid]}"]').click()
        host.locator(".dish-do .btn-primary").click()  # 就玩这个, on its card
        until(lambda: room(host)["front"] == GAME_INDEX[gid])
        host.wait_for_timeout(300)
    # (.is-short: 还差 1 人，叫人来, while the table turns past a game that needs more people)
    host.locator(".lobby-actions .btn-primary:not(.is-short)").click()
    ok(all(until(lambda g=g: (view(g) or {}).get("id") == gid) for g in everyone), f"[{gid}] every phone is in the game")
    host.wait_for_timeout(600)


def by_pid(pages, pid):
    for g in pages:
        if me(g) == pid:
            return g
    return None


def errors(pages):
    # (Chrome's note that a phone nobody has touched yet can't buzz isn't an error of ours)
    errs = [(g._name, e) for g in pages for e in g._errs if "favicon" not in e and "WebSocket" not in e and "navigator.vibrate" not in e]
    ok(not errs, f"no page errors {errs[:3]}")


def tap_point(pg, target):
    """Where a finger taps `target`: brought to the middle of the screen, clear of anything on top of it."""
    target.evaluate("(el) => el.scrollIntoView({ block: 'center' })")
    pg.wait_for_timeout(300)
    box = target.bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    clear = pg.evaluate("([x, y, el]) => { const h = document.elementFromPoint(x, y); return !!h && el.contains(h); }", [x, y, target.element_handle()])
    ok(clear, f"(the finger can reach {(target.text_content() or '').strip()[:12]})")
    return x, y


def double_tap(pg, target, gap=220):
    """Two quick taps where `target` is now: the second lands on whatever the first brought there."""
    x, y = tap_point(pg, target)
    pg.touchscreen.tap(x, y)
    pg.wait_for_timeout(gap)
    pg.touchscreen.tap(x, y)
    return x, y


# ------------------------------------------------------------------ superlatives

def sup_mode(pg, label):
    """Another way to choose, from the sheet behind the setup line (one phone's, or the host's)."""
    pg.locator(".game-setup").click()
    pg.wait_for_timeout(600)
    pg.locator(".seg button", has_text=label).first.click()
    pg.wait_for_timeout(200)
    pg.locator("button", has_text="好了").last.click()
    ok(until(lambda: label in pg.locator(".game-setup-says").inner_text(), 3000), f"{pg._name}: the setup line says {label}")
    pg.wait_for_timeout(500)


def sup_btn(pg, label):
    """The button at the foot of the stage (Playwright waits out the third of a second a new one ignores)."""
    return pg.locator(".game-foot .btn", has_text=label)


def sup_title(pg):
    # (each word of a title is its own run of text, so that a line never breaks inside one)
    return re.sub(r"\s+", "", pg.locator(".aw-sign-main").inner_text())


def sup_pull(pg, on_the_way=None):
    """Pull the card out of the envelope with a finger, stopping half way."""
    pg.wait_for_selector(".aw-env-body")
    pg.wait_for_timeout(1000)
    box = pg.locator(".aw-env-body").bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] * 0.5
    pg.mouse.move(x, y)
    pg.mouse.down()
    for d in range(1, 15):
        pg.mouse.move(x, y - d * 9)
        pg.wait_for_timeout(30)
    pg.wait_for_timeout(350)
    if on_the_way:
        on_the_way()
    for d in range(15, 40):
        pg.mouse.move(x, y - d * 9)
        pg.wait_for_timeout(16)
    pg.mouse.up()


def sup_out(pg):
    """How far the card is out of the envelope on this screen, 0 to 1."""
    return pg.evaluate("() => Number(document.querySelector('.aw-slip')?.style.getPropertyValue('--out') || 0)")


def sup_throw(pg, sel, times=3):
    for _ in range(times):
        pg.locator(sel).first.dispatch_event("pointerdown")
        pg.wait_for_timeout(90)


def on_screen(pg, sel):
    """Each of these is whole on the screen, over the foot: [cut off, smallest side in px]."""
    return pg.evaluate("""(sel) => {
      const foot = document.querySelector('.game-foot').getBoundingClientRect().top;
      const all = [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect());
      return [all.filter((r) => r.top < 0 || r.left < 0 || r.right > innerWidth + 0.5 || r.bottom > foot + 0.5).length, Math.min(...all.map((r) => Math.min(r.width, r.height)))];
    }""", sel)


def poster_check(pg, tag, names):
    """The night's photo, everyone's and one person's own card: drawn on this phone, with a way to hand it over."""
    sup_btn(pg, "存合照").click()
    ok(until(lambda: pg.locator(".sup-poster img").count() == 1, 12000), f"{tag}: the photo is drawn")
    size = "() => { const i = document.querySelector('.sup-poster img'); return [i.naturalWidth, i.naturalHeight, i.src.startsWith('data:image/png')]; }"
    until(lambda: pg.evaluate(size)[0] > 0, 4000)
    ok(pg.evaluate(size) == [1080, 1440, True], f"{tag}: a 1080 by 1440 PNG {pg.evaluate(size)}")
    ok(pg.locator(".ui-sheet button", has_text=re.compile("发给朋友|保存图片")).count() == 1, f"{tag}: a share or save button")
    chips = pg.locator(".sup-poster-who .chip").all_inner_texts()
    ok(chips == ["大合照"] + names, f"{tag}: everyone's, and one for each {chips}")
    shot(pg, f"sup-poster-{tag}")
    first = pg.locator(".sup-poster img").get_attribute("src")
    pg.locator(".sup-poster-who .chip").nth(1).click()
    ok(until(lambda: pg.locator(".sup-poster img").count() == 1 and pg.locator(".sup-poster img").get_attribute("src") != first, 12000), f"{tag}: {names[0]}'s own card is another picture")
    pg.wait_for_timeout(300)
    shot(pg, f"sup-card-{tag}")
    pg.locator(".ui-sheet").get_by_role("button", name=re.compile("^(关闭|Close)$")).last.click()
    ok(until(lambda: not pg.locator(".sup-poster img").is_visible(), 3000), f"{tag}: the sheet closes")
    pg.wait_for_timeout(300)


def t_superlatives_single(browser):
    """一起指: the title comes down, three beats, everyone points, tap whoever got the most."""
    pg = phone(browser, "solo", players=PLAYERS[:4])
    pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
    pg.wait_for_selector(".aw-wait")
    pg.wait_for_timeout(800)
    shot(pg, "sup-setup")
    ok(pg.locator(".game-setup-says").inner_text().startswith("一起指 · 5 个奖"), "one phone: pointing, five awards, unless told otherwise")
    # a quick double tap on Start: the second tap lands where "3, 2, 1" now is, and must not set it off
    double_tap(pg, pg.get_by_role("button", name="开始颁奖"), gap=200)
    pg.wait_for_timeout(500)
    ok(pg.locator(".aw-count").count() == 0 and pg.locator(".aw-sign-main").count() == 1, "one phone: a double tap on Start stops at the first title")
    pg.wait_for_timeout(1200)
    shot(pg, "sup-title")
    before = sup_title(pg)
    pg.locator(".aw-tags").get_by_role("button", name="换一个").click()
    ok(until(lambda: sup_title(pg) != before, 1500), "one phone: another title")
    pg.locator(".aw-tags").get_by_role("button", name="自己出").click()
    pg.locator(".aw-write input").fill("今晚最会点歌")
    pg.get_by_role("button", name="用这个").click()
    ok(until(lambda: sup_title(pg) == "今晚最会点歌", 1500) and pg.locator(".aw-sign-second").count() == 0, "one phone: a title of the table's own, in one language")
    pg.wait_for_timeout(300)
    shot(pg, "sup-written")

    def point():
        sup_btn(pg, "三、二、一，指！").click()
        ok(until(lambda: pg.locator(".aw-count").count() == 1, 1500), "one phone: the count is on the whole screen")
        ok(until(lambda: pg.locator(".aw-ask").count() == 1 and pg.locator(".aw-count").count() == 0, 6000), "one phone: then who got the most fingers")

    point()
    pg.wait_for_timeout(400)
    shot(pg, "sup-pick")
    pg.locator(".aw-star", has_text="Mia").click()
    pg.wait_for_selector(".aw-winner")
    ok(pg.locator(".aw-win-name").inner_text() == "Mia" and "今晚最会点歌" in pg.locator(".aw-ribbon").inner_text(), "one phone: Mia on the podium with the award")
    pg.wait_for_timeout(1500)
    fans = pg.locator(".aw-fan .aw-back-name").all_inner_texts()
    ok(fans == ["Steve", "Jay", "Kev"], f"one phone: the others in the front row {fans}")
    # (they come up from under the edge of the screen: that isn't a stage short of room)
    ok(pg.locator(".aw-winner[data-tight]").count() == 0 and pg.locator(".aw-house-hint").is_visible(), "one phone: room to spare, so the hint is there")
    sup_throw(pg, ".aw-fan", 4)
    ok(pg.locator(".aw-back-n").first.inner_text() == "4" and pg.locator(".aw-thrown").count() > 0, "one phone: Steve throws four things at the stage")
    shot(pg, "sup-win")
    pg.wait_for_timeout(900)
    sup_btn(pg, "Mia 喝一口").click()
    ok(until(lambda: pg.locator(".stamp-layer").count() == 1, 3000) and "Mia" in pg.locator(".stamp-layer").inner_text(), "one phone: Mia's sip")
    ok(pg.locator(".stamp-layer img[src*='/hat-']").count() == 1, "one phone: she keeps her hat on while she drinks")
    clear_stamps([pg])
    ok(until(lambda: "第 2 / 5" in pg.locator(".ui-game-header").inner_text() and pg.locator(".aw-tags").count() == 1, 3000), "one phone: straight on to the second award")
    # a tie: everyone who got as many stands there
    pg.wait_for_timeout(500)
    point()
    sup_btn(pg, "平手").click()
    pg.wait_for_timeout(400)
    ok(sup_btn(pg, "一起上台").is_disabled(), "one phone: a tie takes two")
    for n in ("Jay", "Kev"):
        pg.locator(".aw-star", has_text=n).click()
    pg.wait_for_timeout(200)
    shot(pg, "sup-tie")
    sup_btn(pg, "一起上台").click()
    ok(until(lambda: pg.locator(".aw-win-one").count() == 2, 3000) and pg.locator(".aw-win-name").inner_text() == "Jay、Kev", "one phone: both on the podium")
    # put away in the middle and picked up again: the same award, the same winners
    pg.wait_for_timeout(600)
    pg.reload(wait_until="networkidle")
    pg.wait_for_timeout(700)
    back = pg.get_by_role("button", name="继续这局")
    ok(until(lambda: back.count() == 1, 4000), "one phone: a reload offers to go on")
    back.click()
    ok(until(lambda: pg.locator(".aw-win-one").count() == 2 and "第 2 / 5" in pg.locator(".ui-game-header").inner_text(), 4000), "one phone: back at the second award's winners")
    for r in range(2, 6):
        if r > 2:
            pg.wait_for_timeout(500)
            point()
            pg.locator(".aw-star", has_text="Mia" if r % 2 else "Jay").click()
        pg.wait_for_selector(".aw-winner")
        pg.wait_for_timeout(900)
        pg.locator(".game-foot .btn-primary").click()
        clear_stamps([pg])
    ok(until(lambda: pg.locator(".aw-finale").count() == 1, 5000), "one phone: after the last award, the group photo")
    hats = pg.evaluate("() => [...document.querySelectorAll('.aw-finale .aw-hat')].map((i) => i.src)")
    ok(len(hats) == pg.locator(".aw-last").count() and len(set(hats)) == len(hats), "one phone: everybody dressed up, no two alike")
    pg.wait_for_timeout(3000)
    ok(pg.locator(".stamp-layer").count() == 0, "one phone: nothing lands on the photo by itself")
    shot(pg, "sup-finale")
    titles = pg.locator(".aw-last-title").all_inner_texts()
    ok(len(titles) == 4 and all(t.strip() for t in titles) and len(set(titles)) == 4, f"one phone: everyone goes home with a title {titles}")
    ok("Steve" in pg.locator(".aw-last:not(.is-won)").first.inner_text(), "one phone: Steve too, who won nothing")
    poster_check(pg, "solo", ["Steve", "Mia", "Jay", "Kev"])
    sup_btn(pg, "全场干杯").click()
    ok(until(lambda: pg.locator(".stamp-layer").count() == 1, 3000) and "全场" in pg.locator(".stamp-layer").inner_text(), "one phone: the toast is for everyone")
    clear_stamps([pg])
    sup_btn(pg, "再来几个奖").click()
    pg.locator(".ui-sheet").get_by_role("button", name="再来 5 个奖").click()
    ok(until(lambda: "第 6 / 10" in pg.locator(".ui-game-header").inner_text() and pg.locator(".aw-tags").count() == 1, 4000), "one phone: five more awards")
    errors([pg])
    pg.context.close()


def t_superlatives_secret(browser):
    """悄悄投: the phone goes round once, five awards each in one go; then the envelopes, one after the other."""
    pg = phone(browser, "secret", players=PLAYERS[:4])
    pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
    pg.wait_for_selector(".aw-wait")
    pg.wait_for_timeout(600)
    sup_mode(pg, "悄悄投")
    # the second tap of a quick double tap lands where "I'm Steve" now is, and must not open his ballot
    double_tap(pg, pg.get_by_role("button", name="开始颁奖"), gap=200)
    pg.wait_for_timeout(500)
    ok(pg.locator(".aw-pass").count() == 1 and pg.locator(".aw-star").count() == 0, "secret: a double tap on Start stops at the hand-over")
    # who each of them votes for, award by award: Mia takes the first with three votes, Jay the second...
    plan = {"Steve": ["Mia", "Jay", "Kev", "Mia", "Mia"], "Mia": ["Jay", "Jay", "Kev", "Steve", "Jay"], "Jay": ["Mia", "Kev", "Kev", "Steve", "Mia"], "Kev": ["Mia", "Jay", "Jay", "Mia", "Mia"]}
    steps = lambda: pg.locator(".aw-steps > li.is-lit").count()
    clear = lambda: pg.locator(".aw-star[aria-pressed=true]").count() == 0
    asks = lambda: pg.locator(".aw-ask").inner_text()
    for i, p in enumerate(PLAYERS[:4]):
        who = p["name"]
        pg.wait_for_selector(".aw-pass")
        if i == 1:
            pg.wait_for_timeout(500)
            shot(pg, "sup-pass")
        pg.locator(".game-foot .btn", has_text=f"我是 {who}").click()
        ok(until(lambda: pg.locator(".aw-steps").count() == 1 and who in asks(), 3000), f"secret: {who}'s ballot")
        ok(pg.locator(".aw-tags").count() == (1 if i == 0 else 0), f"secret: {'the first voter can still change the title' if i == 0 else 'the titles are set once somebody has voted'}")
        ok(pg.locator(".aw-star", has_text=who).is_disabled(), f"secret: {who} can't vote for themselves")
        for n, to in enumerate(plan[who]):
            until(lambda: steps() == n and clear(), 3000)  # (the last pick stays lit for a moment before the next award)
            if i == 0 and n == 0:
                pg.wait_for_timeout(500)
                shot(pg, "sup-ballot")
            if i == 0 and n == 1:
                # a slip of the thumb: Kev; back one, and it's Jay after all
                pg.locator(".aw-star", has_text="Kev").click()
                until(lambda: steps() == 2 and clear(), 3000)
                sup_btn(pg, "改上一个").click()
                ok(until(lambda: pg.locator(".aw-star[aria-pressed=true]", has_text="Kev").count() == 1, 2000), "secret: one back, with the vote that was cast there")
            pg.locator(".aw-star", has_text=to).click()
            pg.wait_for_timeout(120)
        ok(until(lambda: steps() == 5, 2000), f"secret: {who}'s five are in")
        sup_btn(pg, f"投完了，交给 {PLAYERS[i + 1]['name']}" if i < 3 else "投完了").click()
    ok(until(lambda: "投票结束" in pg.locator(".aw-pass").inner_text(), 3000), "secret: the votes are in: the phone goes back to the middle")
    shot(pg, "sup-doors")
    sup_btn(pg, "拉开大幕").click()
    pg.wait_for_selector(".aw-env")
    # a tease: a little way up and let go, and it slides back
    pg.wait_for_timeout(1000)
    box = pg.locator(".aw-env-body").bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] * 0.5
    pg.mouse.move(x, y)
    pg.mouse.down()
    for d in range(1, 9):
        pg.mouse.move(x, y - d * 8)
        pg.wait_for_timeout(40)
    pg.wait_for_timeout(200)
    up = sup_out(pg)
    pg.mouse.up()
    ok(0.05 < up < 0.5 and until(lambda: sup_out(pg) < 0.02, 2500) and pg.locator(".aw-winner").count() == 0, f"secret: a card let go too early slides back ({up:.2f})")
    award = sup_title(pg)
    sup_pull(pg, lambda: shot(pg, "sup-pull"))
    ok(until(lambda: pg.locator(".aw-env.is-read").count() == 1, 2000) and pg.locator(".aw-winner").count() == 0, "secret: the card is held up to be read")
    ok(re.sub(r"\s+", "", pg.locator(".aw-slip-award").inner_text()) == award, f"secret: it says what the award is ({award})")
    pg.wait_for_timeout(500)
    shot(pg, "sup-read")
    ok(until(lambda: pg.locator(".aw-winner").count() == 1, 5000) and pg.locator(".aw-win-name").inner_text() == "Mia", "secret: out they come: Mia")
    pg.wait_for_timeout(1300)
    ok("3 票" in pg.locator(".aw-said").inner_text() and "全票通过" in pg.locator(".aw-said").inner_text(), "secret: three votes, everybody's but her own")
    won = ["Mia", "Jay", "Kev", "Mia、Steve", "Mia"]
    for r in range(5):
        if r:
            pg.wait_for_selector(".aw-env")
            pg.wait_for_timeout(1000)
            if r == 1:
                # its seal broken, let go of: the button is gone, a tap on the envelope still opens it
                pg.mouse.move(x, y)
                pg.mouse.down()
                for d in range(1, 6):
                    pg.mouse.move(x, y - d * 8)
                    pg.wait_for_timeout(30)
                pg.wait_for_timeout(120)
                pg.mouse.up()
                until(lambda: sup_out(pg) < 0.02, 2500)
                pg.wait_for_timeout(300)
                ok(sup_btn(pg, "拆开").count() == 0 and pg.locator(".aw-winner").count() == 0, "secret: teased and let go, with no button to open it")
                pg.mouse.click(x, y)
            else:
                sup_btn(pg, "拆开").click()
            ok(until(lambda: pg.locator(".aw-winner").count() == 1, 9000), f"secret: envelope {r + 1} opens at a tap")
            got = pg.locator(".aw-win-name").inner_text()
            ok(sorted(got.split("、")) == sorted(won[r].split("、")), f"secret: award {r + 1} goes to {got}")
            pg.wait_for_timeout(900)
        pg.locator(".game-foot .btn-primary").click()
        clear_stamps([pg])
    ok(until(lambda: pg.locator(".aw-finale").count() == 1, 5000), "secret: the group photo")
    pg.wait_for_timeout(2800)
    shot(pg, "sup-secret-finale")
    ok(pg.locator(".aw-last.is-best .aw-last-name").all_inner_texts() == ["Mia"], "secret: Mia, with three, has the best of the night")
    errors([pg])
    pg.context.close()


def t_superlatives_quiet(browser):
    """偷偷问 on one phone: one reads and names, the one named drinks to see it, or passes."""
    pg = phone(browser, "whisper", players=PLAYERS[:3])
    pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
    pg.wait_for_selector(".aw-wait")
    pg.wait_for_timeout(600)
    sup_mode(pg, "偷偷问")
    pg.get_by_role("button", name="开始颁奖").click()
    shown = lambda: pg.evaluate("() => document.querySelector('.aw').innerText")
    asker = "Steve"
    for r in range(1, 6):
        ok(until(lambda: pg.locator(".aw-pass").count() == 1 and asker in pg.locator(".aw-pass").inner_text(), 4000), f"whisper: round {r}, the phone goes to {asker}")
        sup_btn(pg, f"我是 {asker}").click()
        pg.wait_for_selector(".aw-star")
        pg.wait_for_timeout(400)
        title = sup_title(pg)
        named = "Mia" if asker != "Mia" else "Jay"
        pg.locator(".aw-star", has_text=named).click()
        sup_btn(pg, f"说出来了：{named}！").click()
        ok(until(lambda: pg.locator(".aw-named").count() == 1 and title not in re.sub(r"\s+", "", shown()) and "？？？" in shown(), 3000), f"whisper: {named} is named, the title stays hidden")
        if r % 2:
            sup_btn(pg, "喝一口看题").click()
            ok(until(lambda: pg.locator(".stamp-layer").count() == 1, 3000), f"whisper: {named} drinks to see it")
            clear_stamps([pg])
            sup_btn(pg, f"我是 {named}").click()
            sup_pull(pg)
            ok(until(lambda: title in re.sub(r"\s+", "", pg.locator(".aw-slip").inner_text()), 3000), f"whisper: {named} pulls the title out")
            if r == 1:
                pg.wait_for_timeout(700)
                shot(pg, "sup-quiet-peek")
        else:
            sup_btn(pg, "不看").click()
            ok(until(lambda: "不想知道也行" in shown(), 3000) and title not in re.sub(r"\s+", "", shown()), f"whisper: {named} passes, and nobody finds out")
        pg.wait_for_timeout(400)
        pg.locator(".game-foot .btn-primary").click()
        asker = named
    ok(until(lambda: pg.locator(".aw-finale").count() == 1, 5000), "whisper: the group photo, where every title comes out")
    pg.wait_for_timeout(2600)
    ok(pg.locator(".aw-last").count() == 3 and "？？？" not in shown(), "whisper: no title left hidden")
    errors([pg])
    pg.context.close()


HOST_WELCOME = ("欢迎来到颁奖夜！", "欢迎来到年度颁奖夜！")
HOST_NEXT = ("下一个奖！", "接下来这个奖！", "坐稳了，下一个奖！", "重头戏来了！")
HOST_GOES = ("得奖的是……", "这个奖，颁给……", "信封里的名字是……")
HOST_WON = ("恭喜！实至名归！", "掌声在哪里？", "来，说两句！", "不意外，一点都不意外！", "这个奖，没人跟你抢！", "众望所归！")


def host_said(pg):
    """What the host has said out loud on this device so far (party/superlatives/host.ts writes it down in dev)."""
    return [re.sub(r"\s+", "", x["line"]) for x in pg.evaluate("() => window.__hostSaid || []")]


def t_superlatives_voice(browser):
    """The host reads the titles out: one voice in the room, saying what is on the stage and nothing older."""
    pg = phone(browser, "solo-voice", players=PLAYERS[:3], sound=True)
    pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
    pg.wait_for_selector(".aw-wait")
    pg.wait_for_timeout(600)
    ok(host_said(pg) == [], "voice: nothing is said before anybody has started")
    pg.get_by_role("button", name="开始颁奖").click()
    ok(until(lambda: len(host_said(pg)) == 2, 12000), f"voice: two lines as the first sign comes down {host_said(pg)}")
    said = host_said(pg)
    ok(said[0] in HOST_WELCOME and said[1] == sup_title(pg), f"voice: a welcome, then the title on the sign {said}")
    before = sup_title(pg)
    pg.locator(".aw-tags").get_by_role("button", name="换一个").click()
    ok(until(lambda: sup_title(pg) != before, 2500) and until(lambda: len(host_said(pg)) == 3, 6000) and host_said(pg)[2] == sup_title(pg), f"voice: another title is only read {host_said(pg)[2:]}")
    pg.locator(".aw-tags").get_by_role("button", name="自己出").click()
    pg.locator(".aw-write input").fill("今晚最会点歌")
    pg.get_by_role("button", name="用这个").click()
    ok(until(lambda: sup_title(pg) == "今晚最会点歌", 2500), "voice: a title of the table's own")
    pg.wait_for_timeout(2200)
    ok(len(host_said(pg)) == 3, "voice: ...is theirs to read")
    sup_btn(pg, "三、二、一，指！").click()
    ok(until(lambda: pg.locator(".aw-ask").count() == 1 and pg.locator(".aw-count").count() == 0, 9000), "voice: the count")
    ok(host_said(pg)[3:] == ["三！", "二！", "一！", "指！"], f"voice: three, two, one, point {host_said(pg)[3:]}")
    pg.locator(".aw-star", has_text="Mia").click()
    ok(until(lambda: len(host_said(pg)) == 8, 6000) and host_said(pg)[7] in HOST_WON, f"voice: a word for the winner {host_said(pg)[7:]}")
    sup_btn(pg, "Mia 喝一口").click()
    clear_stamps([pg])
    ok(until(lambda: "第 2 / 5" in pg.locator(".ui-game-header").inner_text(), 4000) and until(lambda: len(host_said(pg)) == 10, 8000), f"voice: on to the second award {host_said(pg)[8:]}")
    said = host_said(pg)[8:]
    ok(said[0] in HOST_NEXT and said[1] == sup_title(pg), f"voice: the next award, by name {said}")
    errors([pg])
    pg.context.close()

    # told not to, the host keeps quiet the next time too; the sign still comes down
    pg = phone(browser, "solo-quiet-voice", players=PLAYERS[:3], sound=True)
    pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
    pg.wait_for_selector(".aw-wait")
    for again in (False, True):
        if not again:
            pg.locator(".game-setup").click()
            pg.wait_for_timeout(600)
            pg.locator(".ui-sheet, .sheet").get_by_text("主持人念称号").first.click()
            pg.wait_for_timeout(200)
            pg.locator("button", has_text="好了").last.click()
        else:
            pg.goto(BASE, wait_until="networkidle")
            pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
            pg.get_by_role("button", name="重新开始").click()  # (the show before this one was left half way)
            pg.wait_for_selector(".aw-wait")
        pg.wait_for_timeout(600)
        pg.get_by_role("button", name="开始颁奖").click()
        ok(until(lambda: pg.locator(".aw-sign-main").count() == 1, 4000), "voice off: the show starts")
        pg.wait_for_timeout(3000)
        ok(host_said(pg) == [], f"voice off: nothing is said{' the next time either' if again else ''}")
    errors([pg])
    pg.context.close()

    # at a table: everyone's phone makes its sounds, the host's alone speaks
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"], loud=True)
    everyone = [host] + guests
    start_game(host, everyone, "superlatives")
    host.wait_for_timeout(500)
    host.get_by_role("button", name="开始颁奖").click()
    ok(all(until(lambda g=g: (view(g) or {}).get("phase") == "vote") for g in everyone), "voice, a table: the first ballot")
    ok(until(lambda: len(host_said(host)) == 2, 12000) and host_said(host)[0] in HOST_WELCOME and host_said(host)[1] == sup_title(host), f"voice, a table: the host's phone reads the title {host_said(host)}")
    for g in everyone:
        g.locator(".aw-star", has_text="Jay" if g._name != "Jay" else "Mia").click()
    ok(all(until(lambda g=g: (view(g) or {}).get("phase") == "open") for g in everyone), "voice, a table: the envelope")
    n = len(host_said(host))
    opener = by_pid(everyone, view(host)["opener"])
    sup_pull(opener)
    ok(until(lambda: (view(host) or {}).get("phase") == "reveal", 6000), "voice, a table: the card is out")
    ok(until(lambda: len(host_said(host)) >= n + 2, 8000), "voice, a table: a line for the seal, and one for the winner")
    said = host_said(host)[n:]
    ok(said[0] in HOST_GOES and said[-1] in HOST_WON, f"voice, a table: {said}")
    ok(all(host_said(g) == [] for g in guests), "voice, a table: nobody else's phone says a word")
    errors(everyone)
    for g in everyone:
        g.context.close()


def sup_packs(pg):
    """The packs the title on this sign belongs to (data/superlatives.ts, asked in the page)."""
    return pg.evaluate("""async (title) => { const d = await import('/src/data/superlatives.ts'); return d.TITLES.flatMap((t, i) => (t.zh.replace(/\\s+/g, '') === title ? [d.TITLE_PACK[i]] : [])); }""", sup_title(pg))


def sup_only(pg, packs, sheet=".ui-sheet[open]"):
    """In the open sheet: these packs and no others."""
    chips = pg.locator(f"{sheet} .picker .chip")
    for want in (True, False):
        for i in range(chips.count()):
            c = chips.nth(i)
            # (from the start: 特辣 has 辣 in it)
            if any(c.inner_text().startswith(p) for p in packs) == want and (c.get_attribute("aria-pressed") == "true") != want:
                c.click()
    pg.wait_for_timeout(150)


def sup_done(pg, label="好了"):
    pg.locator(".ui-sheet[open]").get_by_role("button", name=label, exact=True).click()
    until(lambda: pg.locator("dialog.ui-sheet[open]").count() == 0, 3000)


def t_superlatives_switch(browser):
    """Other packs, or another way to play, in the middle of the night and at its end (Steve: 没有办法在中途或者结束后换题型)."""
    pg = phone(browser, "solo-switch", players=PLAYERS[:4])
    pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
    pg.wait_for_selector(".aw-wait")
    pg.wait_for_timeout(500)
    pg.get_by_role("button", name="开始颁奖").click()
    pg.wait_for_selector(".aw-tags")
    pg.wait_for_timeout(1200)
    before = sup_title(pg)
    pg.locator(".aw-tags").get_by_role("button", name="换题库").click()
    ok(until(lambda: pg.locator("dialog.ui-sheet[open]").count() == 1, 2000) and "马上生效" in pg.locator(".ui-sheet[open]").inner_text(), "switch: a chip under the sign, and it says it takes over at once")
    pg.wait_for_timeout(500)
    shot(pg, "sup-switch")
    sup_only(pg, ["辣 18+"])
    ok(sup_title(pg) == before, "switch: nothing changes behind the sheet while it is picked")
    sup_done(pg)
    ok(until(lambda: sup_title(pg) != before, 3000) and sup_packs(pg) == ["spicy"], f"switch: the sign brings down one of the pack just picked ({sup_title(pg)})")
    ok("第 1 / 5" in pg.locator(".ui-game-header").inner_text(), "switch: ...for the same award")

    def award(who):
        sup_btn(pg, "三、二、一，指！").click()
        until(lambda: pg.locator(".aw-ask").count() == 1 and pg.locator(".aw-count").count() == 0, 9000)
        pg.locator(".aw-star", has_text=who).click()
        pg.wait_for_selector(".aw-winner")
        pg.wait_for_timeout(700)

    def behind_dots():
        pg.locator(".ui-game-menu-trigger").click()
        pg.wait_for_timeout(250)
        pg.locator(".ui-game-menu button", has_text="题库和玩法").click()
        until(lambda: pg.locator("dialog.ui-sheet[open]").count() == 1, 2000)
        pg.wait_for_timeout(500)

    # with a winner on the stage: from the next award
    award("Mia")
    behind_dots()
    ok("从下一个奖" in pg.locator(".ui-sheet[open]").inner_text(), "switch: behind the dots too, for the next award")
    sup_only(pg, ["职场"])
    sup_done(pg)
    ok(pg.locator(".aw-win-name").inner_text() == "Mia", "switch: the winner stays on the stage")
    pg.locator(".game-foot .btn-primary").click()
    clear_stamps([pg])
    ok(until(lambda: "第 2 / 5" in pg.locator(".ui-game-header").inner_text() and pg.locator(".aw-tags").count() == 1, 4000) and until(lambda: sup_packs(pg) == ["work"], 3000), f"switch: the next award is from the new pack ({sup_title(pg)})")
    # another way to play, picked with nobody pointed at yet: the curtain goes across and opens on it, same award
    pg.locator(".aw-tags").get_by_role("button", name="换题库").click()
    pg.wait_for_timeout(700)
    pg.locator(".ui-sheet[open] .seg button", has_text="悄悄投").click()
    sup_done(pg)
    ok(until(lambda: pg.locator(".aw-pass").count() == 1 and "4 个奖" in pg.locator(".aw-pass").inner_text(), 4000) and "第 2 / 5" in pg.locator(".ui-game-header").inner_text(), "switch: the phone goes round for the four that are left")
    # (nobody has voted: the set can still become another)
    pg.locator(".game-foot .btn-primary").click()
    pg.wait_for_selector(".aw-steps")
    pg.wait_for_timeout(900)
    pg.locator(".aw-tags").get_by_role("button", name="换题库").click()
    pg.wait_for_timeout(700)
    sup_only(pg, ["温村"])
    sup_done(pg)
    ok(until(lambda: sup_packs(pg) == ["vancouver"], 3000), f"switch: the set is dealt again from the new pack ({sup_title(pg)})")
    seen = set()
    for i in range(4):
        if i:
            pg.locator(".game-foot .btn-primary").click()
            pg.wait_for_selector(".aw-steps")
        for k in range(4):
            until(lambda: pg.locator(".aw-steps > li.is-lit").count() == k and pg.locator(".aw-star[aria-pressed=true]").count() == 0)
            if i == 0:
                pg.wait_for_timeout(500)
                seen.add((sup_title(pg), *sup_packs(pg)))
            pg.locator(".aw-star:not([disabled])").first.click()
            pg.wait_for_timeout(60)
            if i == 0 and k == 0:
                ok(pg.locator(".aw-tags").count() == 1, "switch: (still the first voter)")
        pg.wait_for_timeout(420)
        pg.locator(".game-foot .btn-primary").click()
        pg.wait_for_timeout(500)
    ok(len(seen) == 4 and {s[1] for s in seen} == {"vancouver"}, f"switch: all four of them {sorted(s[0] for s in seen)}")
    # voted on: whatever is picked now waits until the set is through
    behind_dots()
    ok("颁完再换" in pg.locator(".ui-sheet[open]").inner_text(), "switch: a set that has been voted on is given first")
    pg.locator(".ui-sheet[open] .seg button", has_text="偷偷问").click()
    sup_done(pg)
    ok(until(lambda: "投票结束" in pg.locator(".aw-pass").inner_text(), 2000), "switch: ...and nothing on the stage has moved")
    sup_btn(pg, "拉开大幕").click()
    for r in range(4):
        pg.wait_for_selector(".aw-env")
        pg.wait_for_timeout(700)
        sup_btn(pg, "拆开").click()
        pg.wait_for_selector(".aw-winner", timeout=12000)
        pg.wait_for_timeout(700)
        pg.locator(".game-foot .btn-primary").click()
        clear_stamps([pg])
    ok(until(lambda: pg.locator(".aw-finale").count() == 1, 6000), "switch: the photograph after five, all four envelopes opened")
    pg.wait_for_timeout(1500)
    sup_btn(pg, "全场干杯").click()
    clear_stamps([pg])
    # at the end: how many more, of what, and played how
    sup_btn(pg, "再来几个奖").click()
    until(lambda: pg.locator("dialog.ui-sheet[open]").count() == 1, 2000)
    pg.wait_for_timeout(500)
    ok(pg.locator(".ui-sheet[open] .seg button[aria-pressed=true]", has_text="偷偷问").count() == 1, "switch: what was picked on the way is picked here")
    pg.locator(".ui-sheet[open] .seg button", has_text="8").click()
    sup_only(pg, ["饭桌", "过年全家"])
    shot(pg, "sup-more")
    sup_done(pg, "再来 8 个奖")
    ok(until(lambda: "第 6 / 13" in pg.locator(".ui-game-header").inner_text() and "只给你一个人看" in pg.locator(".aw-pass").inner_text(), 5000), "switch: eight more, one of them reading alone")
    pg.locator(".game-foot .btn-primary").click()
    pg.wait_for_selector(".aw-tags")
    ok(until(lambda: sup_packs(pg) and sup_packs(pg)[0] in ("table", "family"), 3000), f"switch: from the packs picked for them ({sup_title(pg)})")
    # put away and picked up again, it is still that
    pg.reload(wait_until="networkidle")
    back = pg.get_by_role("button", name="继续这局")
    ok(until(lambda: back.count() == 1, 5000), "switch: a reload offers to go on")
    back.click()
    ok(until(lambda: "第 6 / 13" in pg.locator(".ui-game-header").inner_text(), 4000), "switch: at the same award")
    errors([pg])
    pg.context.close()

    # at a table: the host's phone, and nobody else's
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_game(host, everyone, "superlatives")
    host.wait_for_timeout(400)
    host.get_by_role("button", name="开始颁奖").click()
    ok(all(until(lambda g=g: (view(g) or {}).get("phase") == "vote") for g in everyone), "switch, a table: the first ballot")
    host.wait_for_timeout(1200)
    ok(guests[0].locator(".aw-tags").count() == 0 and host.locator(".aw-tags").get_by_role("button", name="换题库").count() == 1, "switch, a table: the host's phone has the chip")
    host.locator(".aw-tags").get_by_role("button", name="换题库").click()
    host.wait_for_timeout(700)
    sup_only(host, ["辣 18+"])
    sup_done(host)
    ok(until(lambda: view(guests[0])["packs"] == ["spicy"], 3000) and until(lambda: sup_packs(guests[0]) == ["spicy"], 3000), f"switch, a table: a new title on every phone ({sup_title(guests[0])})")
    # somebody has voted: from the next award (a ballot that has only just come up takes no tap)
    guests[0].wait_for_timeout(600)
    guests[0].locator(".aw-star", has_text="Jay").click()
    ok(until(lambda: len(view(host)["voted"]) == 1), "switch, a table: a vote")
    kept = sup_title(host)
    host.locator(".aw-tags").get_by_role("button", name="换题库").click()
    host.wait_for_timeout(700)
    ok("从下一个奖" in host.locator(".ui-sheet[open]").inner_text(), "switch, a table: with a vote in, from the next award")
    host.locator(".ui-sheet[open] .seg button", has_text="偷偷问").click()
    sup_done(host)
    host.wait_for_timeout(500)
    ok(sup_title(host) == kept and view(host)["phase"] == "vote", "switch, a table: this one stays")
    host.locator(".aw-star", has_text="Jay").click()
    guests[1].locator(".aw-star", has_text="Mia").click()
    ok(until(lambda: view(host)["phase"] == "open"), "switch, a table: the envelope")
    sup_btn(by_pid(everyone, view(host)["opener"]), "拆开").click()
    ok(until(lambda: view(host)["phase"] == "reveal", 6000), "switch, a table: the winner")
    host.wait_for_timeout(600)
    host.locator(".game-foot .btn-primary").click()
    clear_stamps(everyone)
    ok(until(lambda: host.locator(".aw-step-back").count() == 1, 4000), "switch, a table: between two awards the host has it beside the button")
    host.locator(".game-foot .btn-primary").click()
    ok(all(until(lambda g=g: view(g)["phase"] == "ask" and view(g)["round"] == 2, 4000) for g in everyone), "switch, a table: the next one is read by one of them alone")
    errors(everyone)
    for g in everyone:
        g.context.close()


def t_superlatives_wrap(browser):
    """收场: the group photo before the last award, from the stamp, the sheet, the way out, and the foot."""
    pg = phone(browser, "solo-wrap", players=PLAYERS[:4])
    pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
    pg.wait_for_selector(".aw-wait")
    pg.wait_for_timeout(500)
    pg.get_by_role("button", name="开始颁奖").click()
    pg.wait_for_selector(".aw-tags")
    pg.wait_for_timeout(700)
    head = lambda: pg.locator(".ui-game-header").inner_text()
    # everyone's trophies on the photograph, by name
    cups = lambda: pg.evaluate("() => Object.fromEntries([...document.querySelectorAll('.aw-last')].map((e) => [e.querySelector('.aw-last-name').textContent, e.querySelectorAll('.aw-last-cups > img').length]))")
    photo = lambda: until(lambda: pg.locator(".aw-finale").count() == 1, 5000)

    def sheet():
        pg.locator(".aw-tags").get_by_role("button", name="换题库").click()
        until(lambda: pg.locator("dialog.ui-sheet[open]").count() == 1, 2000)
        pg.wait_for_timeout(500)

    def stamp(who):
        sup_btn(pg, "三、二、一，指！").click()
        until(lambda: pg.locator(".aw-ask").count() == 1 and pg.locator(".aw-count").count() == 0, 9000)
        pg.locator(".aw-star", has_text=who).click()
        pg.wait_for_selector(".aw-winner")
        pg.wait_for_timeout(700)
        pg.locator(".game-foot .btn-primary").click()
        pg.wait_for_selector(".stamp-layer")
        pg.wait_for_timeout(900)

    def go_on():
        """The toast, then five more."""
        pg.wait_for_timeout(500)
        sup_btn(pg, "全场干杯").click()
        clear_stamps([pg])
        sup_btn(pg, "再来几个奖").click()
        pg.wait_for_timeout(500)
        sup_done(pg, "再来 5 个奖")
        pg.wait_for_selector(".aw-tags")
        pg.wait_for_timeout(700)

    on_stamp = lambda label: pg.locator(".stamp-layer .btn", has_text=label)
    sheet()
    ok(pg.locator(".aw-wrap-row").count() == 0, "wrap: no photo to take before anybody has an award")
    sup_done(pg)
    stamp("Mia")
    ok(on_stamp("收场").count() == 1 and on_stamp("继续").count() == 1, "wrap: beside the button that goes on, on the winner's stamp")
    on_stamp("收场").click()
    ok(until(lambda: on_stamp("拍大合照").count() == 1, 1500) and pg.locator(".stamp-layer").count() == 1 and pg.locator(".aw-finale").count() == 0, "wrap: one tap only asks")
    shot(pg, "sup-wrap")
    pg.wait_for_timeout(450)
    on_stamp("继续").click()
    ok(until(lambda: "第 2 / 5" in head() and pg.locator(".aw-tags").count() == 1, 3000), "wrap: a slip of the thumb: on with the second award")
    pg.wait_for_timeout(600)
    stamp("Jay")
    on_stamp("收场").click()
    pg.wait_for_timeout(500)
    on_stamp("拍大合照").click()
    ok(photo() and "第 2 / 2" in head() and pg.locator(".stamp-layer").count() == 0, "wrap: then the photograph, two of two")
    ok(cups() == {"Steve": 0, "Mia": 1, "Jay": 1, "Kev": 0} and all(t.strip() for t in pg.locator(".aw-last-title").all_inner_texts()), f"wrap: with the two awards given, and a title for everyone {cups()}")
    go_on()
    ok("第 3 / 7" in head(), "wrap: and the night can still go on from there")
    # on the way out, with a title on the sign that is nobody's yet
    pg.locator(".ui-hall").click()
    ok(until(lambda: pg.locator(".aw-parting").count() == 1, 2000) and "颁了 2 个奖，还有 5 个没颁" in pg.locator(".aw-parting").inner_text(), "wrap: leaving in the middle, the photo nobody has taken yet")
    pg.wait_for_timeout(500)
    ok(pg.evaluate("() => { const c = document.querySelector('.aw-parting').getBoundingClientRect(), l = document.querySelector('.game-tally-top').getBoundingClientRect(); return c.top >= 0 && c.bottom <= l.top; }"), "wrap: over who drank how much, however long that is")
    shot(pg, "sup-wrap-leave")
    pg.locator(".aw-parting").get_by_role("button", name="拍了再走").click()
    ok(photo() and pg.locator("dialog.ui-sheet[open]").count() == 0 and "第 2 / 2" in head() and sum(cups().values()) == 2, "wrap: taken, and the title on the sign goes")
    go_on()
    sheet()
    pg.locator(".aw-wrap-row").get_by_role("button", name="收场，拍大合照").click()
    ok(photo() and "第 2 / 2" in head(), "wrap: and from the sheet with the packs")
    errors([pg])
    pg.context.close()

    # 悄悄投: everybody has voted on the whole set, so what is still sealed is opened for the photograph
    pg = phone(browser, "secret-wrap", players=PLAYERS[:4])
    pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
    pg.wait_for_selector(".aw-wait")
    pg.wait_for_timeout(600)
    sup_mode(pg, "悄悄投")
    pg.get_by_role("button", name="开始颁奖").click()
    plan = {"Steve": ["Mia", "Jay", "Kev", "Mia", "Mia"], "Mia": ["Jay", "Jay", "Kev", "Steve", "Jay"], "Jay": ["Mia", "Kev", "Kev", "Steve", "Mia"], "Kev": ["Mia", "Jay", "Jay", "Mia", "Mia"]}
    for p in PLAYERS[:4]:
        pg.wait_for_selector(".aw-pass")
        pg.wait_for_timeout(450)
        pg.locator(".game-foot .btn", has_text=f"我是 {p['name']}").click()
        pg.wait_for_selector(".aw-steps")
        for n, to in enumerate(plan[p["name"]]):
            until(lambda: pg.locator(".aw-steps > li.is-lit").count() == n and pg.locator(".aw-star[aria-pressed=true]").count() == 0, 3000)
            pg.locator(".aw-star", has_text=to).click()
            pg.wait_for_timeout(60)
        pg.wait_for_timeout(420)
        pg.locator(".game-foot .btn-primary").click()
    sup_btn(pg, "拉开大幕").click()
    for r in range(2):
        pg.wait_for_selector(".aw-env")
        pg.wait_for_timeout(700)
        sup_btn(pg, "拆开").click()
        pg.wait_for_selector(".aw-winner", timeout=12000)
        pg.wait_for_timeout(700)
        pg.locator(".game-foot .btn-primary").click()
        pg.wait_for_selector(".stamp-layer")
        pg.wait_for_timeout(700)
        if r == 0:
            clear_stamps([pg])
    on_stamp("收场").click()
    pg.wait_for_timeout(500)
    on_stamp("全拆了").click()
    ok(photo() and "第 5 / 5" in head() and cups() == {"Steve": 1, "Mia": 3, "Jay": 1, "Kev": 1}, f"wrap, secret: two opened, the other three with it: nobody's vote is lost {cups()}")
    ok(pg.locator(".aw-last.is-best .aw-last-name").all_inner_texts() == ["Mia"], "wrap, secret: the best of the night is who it would have been")
    errors([pg])
    pg.context.close()

    # 偷偷问: from the foot, between two titles
    pg = phone(browser, "whisper-wrap", players=PLAYERS[:3])
    pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
    pg.wait_for_selector(".aw-wait")
    pg.wait_for_timeout(600)
    sup_mode(pg, "偷偷问")
    pg.get_by_role("button", name="开始颁奖").click()
    sup_btn(pg, "我是 Steve").click()
    pg.wait_for_selector(".aw-star")
    pg.wait_for_timeout(400)
    title = sup_title(pg)
    pg.locator(".aw-star", has_text="Mia").click()
    sup_btn(pg, "说出来了：Mia！").click()
    sup_btn(pg, "不看").click()
    sup_btn(pg, "收场").click()
    pg.wait_for_timeout(450)
    sup_btn(pg, "拍大合照").click()
    ok(photo() and "第 1 / 1" in head() and title in re.sub(r"\s+", "", pg.locator(".aw-last", has_text="Mia").inner_text()), "wrap, paranoia: and the title nobody paid for comes out")
    errors([pg])
    pg.context.close()

    # at a table: the host's phone, and every screen goes with it
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_game(host, everyone, "superlatives")
    host.wait_for_timeout(400)
    host.get_by_role("button", name="开始颁奖").click()
    until(lambda: view(host)["phase"] == "vote")
    host.wait_for_timeout(800)
    for g, to in ((host, "Mia"), (guests[0], "Jay"), (guests[1], "Mia")):
        g.locator(".aw-star", has_text=to).click()
    until(lambda: view(host)["phase"] == "open")
    opener = by_pid(everyone, view(host)["opener"])
    opener.wait_for_timeout(600)
    sup_btn(opener, "拆开").click()
    ok(until(lambda: view(host)["phase"] == "reveal", 6000), "wrap, a table: a winner")
    host.wait_for_timeout(700)
    ok(host.locator(".aw-wrap").count() == 0, "wrap, a table: their sip first")
    host.locator(".game-foot .btn-primary").click()
    clear_stamps(everyone)
    ok(until(lambda: host.locator(".aw-foot .aw-wrap").count() == 1, 4000) and all(g.locator(".aw-wrap").count() == 0 for g in guests), "wrap, a table: between two awards, on the host's phone alone")
    host.wait_for_timeout(450)
    host.locator(".aw-foot .aw-wrap").click()
    ok(until(lambda: sup_btn(host, "拍大合照").count() == 1, 1500) and view(guests[0])["phase"] == "reveal", "wrap, a table: one tap only asks")
    host.wait_for_timeout(450)
    sup_btn(host, "接着玩").click()
    ok(until(lambda: all(view(g)["phase"] == "vote" and view(g)["round"] == 2 for g in everyone), 4000), "wrap, a table: on with the second")
    # in the middle of a vote, on the host's way out
    guests[0].wait_for_timeout(700)
    guests[0].locator(".aw-star", has_text="Jay").click()
    host.locator(".topbar .ui-hall").click()
    host.wait_for_timeout(700)
    ok("颁了 1 个奖，还有 4 个没颁" in host.locator(".aw-parting").inner_text(), "wrap, a table: the photo nobody has taken yet, before the host leaves")
    host.locator(".aw-parting").get_by_role("button", name="拍了再走").click()
    ok(until(lambda: all(view(g)["phase"] == "ceremony" and view(g)["round"] == view(g)["total"] == 1 for g in everyone), 4000) and until(lambda: all(g.locator(".aw-finale").count() == 1 for g in everyone), 4000), "wrap, a table: the photograph on every phone")
    ok(until(lambda: host.locator(".aw-parting").count() == 0, 2000), "wrap, a table: and nothing over it on the host's")
    errors(everyone)
    for g in everyone:
        g.context.close()


def sup_who(pg, tap=None):
    """谁来了, from behind the dots (or from `tap`)."""
    if tap is None:
        pg.locator(".ui-game-menu-trigger").click()
        pg.wait_for_timeout(250)
        tap = pg.locator(".ui-game-menu button", has_text="谁来了")
    tap.click()
    ok(until(lambda: pg.locator(".sheet .wr-seat").count() > 0, 6000), "people: who's here")
    pg.wait_for_timeout(600)


def sup_seats(pg, label, times=1):
    """In that sheet: one more, or one fewer."""
    for _ in range(times):
        pg.locator(".sheet").get_by_role("button", name=label).click()
        pg.wait_for_timeout(250)


def sup_write(pg, names):
    """In that sheet: one name, or several at once."""
    pg.locator(".sheet .who-field input").fill(names)
    pg.locator(".sheet .who-field button[type=submit]").click()
    pg.wait_for_timeout(300)


def sup_left(pg, who):
    """In that sheet: this one has gone home."""
    pg.locator(f'.sheet .wr-seat[aria-label^="{who}，"]').click()
    pg.wait_for_timeout(300)
    pg.locator(".sheet").get_by_role("button", name="先走了").click()
    pg.wait_for_timeout(400)


def sup_who_done(pg):
    pg.locator(".sheet .who-done").click()
    until(lambda: pg.locator(".sheet").count() == 0, 3000)
    pg.wait_for_timeout(150)


def t_superlatives_people(browser):
    """What a real table runs into: no names yet, a tap on the wrong one, somebody late, somebody who goes home, and a second game the same evening."""
    seats = lambda n: [{"id": f"p{i}", "name": f"{i + 1}号"} for i in range(n)]
    head = lambda: pg.locator(".ui-game-header").inner_text()
    stage = lambda: pg.locator(".aw-star").all_inner_texts()
    cups = lambda: pg.evaluate("() => Object.fromEntries([...document.querySelectorAll('.aw-last')].map((e) => [e.querySelector('.aw-last-name').textContent, e.querySelectorAll('.aw-last-cups > img').length]))")
    photo = lambda: until(lambda: pg.locator(".aw-finale").count() == 1, 5000)

    # (is the screen asked to stay on? a browser with no screen would say no, so this one says yes)
    lit = """(() => {
      window.__lit = 0;
      const give = async () => { window.__lit++; const l = new EventTarget(); l.release = async () => { if (!l.gone) { l.gone = true; window.__lit--; } }; return l; };
      if (window.WakeLock) WakeLock.prototype.request = give; else Object.defineProperty(navigator, "wakeLock", { value: { request: give } });
    })();"""

    def open_game(players, met=None):
        g = phone(browser, "solo-people", players=players)
        g.add_init_script(lit)
        if met is not None:
            g.add_init_script("localStorage.setItem('changle.superlatives.met', %s);" % json.dumps(json.dumps(met)))
        g.goto(BASE + "#/g/superlatives", wait_until="networkidle")
        g.wait_for_selector(".aw-front")
        g.wait_for_timeout(600)
        return g

    def count():
        until(lambda: pg.locator(".aw-count").count() == 1, 2000)
        ok(until(lambda: pg.locator(".aw-ask").count() == 1 and pg.locator(".aw-count").count() == 0, 9000), "people: ...three beats, and who got the most fingers")
        pg.wait_for_timeout(450)

    def crown(who):
        pg.locator(".aw-star", has_text=who).click()
        pg.wait_for_selector(".aw-winner")
        pg.wait_for_timeout(600)

    # nobody has a name, and one of them isn't staying
    pg = open_game(seats(3))
    ok(pg.locator(".aw-front .aw-back-name").all_inner_texts() == ["1号", "2号", "3号"] and "写上名字" in pg.locator(".aw-front").inner_text(), "people: the front row waits for the curtain, with a way to write their names")
    sup_who(pg, pg.locator(".aw-front"))
    sup_seats(pg, "少一个人")
    sup_who_done(pg)
    ok(sup_btn(pg, "开始颁奖").count() == 0, "people: two are too few to choose between")
    sup_who(pg, sup_btn(pg, "还差 1 个人"))
    sup_seats(pg, "多一个人", 2)
    sup_who_done(pg)
    ok(pg.locator(".aw-front .aw-back-name").count() == 4 and sup_btn(pg, "开始颁奖").count() == 1, "people: four, and the show can start")
    shot(pg, "sup-front")
    ok(pg.evaluate("() => window.__lit") == 0, "people: before the show the phone may sleep")
    sup_btn(pg, "开始颁奖").click()
    pg.wait_for_selector(".aw-tags")
    pg.wait_for_timeout(1000)
    ok(pg.evaluate("() => window.__lit") == 1, "people: from then on it stays lit, in the middle of the table")
    first = sup_title(pg)
    sup_btn(pg, "三、二、一，指！").click()
    count()
    # a thumb on the wrong one
    crown("2号")
    sup_btn(pg, "点错了").click()
    ok(until(lambda: pg.locator(".aw-winner").count() == 0 and stage() == ["1号", "2号", "3号", "4号"], 2000) and sup_title(pg) == first and "第 1 / 5" in head(), "people: the wrong one: back to who it was, for the same award")
    pg.wait_for_timeout(450)
    sup_btn(pg, "再数一次").click()
    count()
    crown("3号")
    sup_btn(pg, "3号 喝一口").click()
    pg.wait_for_selector(".stamp-layer")
    ok("3号" in pg.locator(".stamp-layer").inner_text(), "people: 3号's sip")
    clear_stamps([pg])
    ok(until(lambda: "第 2 / 5" in head() and pg.locator(".aw-tags").count() == 1, 3000), "people: on with the second award")
    ok(sup_btn(pg, "点错了").count() == 0, "people: a sip that has been drunk isn't taken back")
    # their names, and somebody late
    pg.wait_for_timeout(500)
    second = sup_title(pg)
    sup_who(pg)
    sup_write(pg, "Steve Mia Jay Kev Lily")
    sup_who_done(pg)
    ok(until(lambda: stage() == ["Steve", "Mia", "Jay", "Kev", "Lily"], 2000) and sup_title(pg) == second and "第 2 / 5" in head(), "people: named in the middle of it, with one more, and nothing else has moved")
    sup_btn(pg, "三、二、一，指！").click()
    count()
    crown("Lily")
    sup_btn(pg, "Lily 喝一口").click()
    clear_stamps([pg])
    until(lambda: "第 3 / 5" in head() and pg.locator(".aw-tags").count() == 1, 3000)
    pg.wait_for_timeout(500)
    # and she goes home with her trophy
    sup_who(pg)
    sup_left(pg, "Lily")
    sup_who_done(pg)
    ok(until(lambda: stage() == ["Steve", "Mia", "Jay", "Kev"], 2000), "people: Lily has gone home")
    pg.locator(".aw-tags").get_by_role("button", name="换题库").click()
    until(lambda: pg.locator("dialog.ui-sheet[open]").count() == 1, 2000)
    pg.wait_for_timeout(500)
    pg.locator(".aw-wrap-row").get_by_role("button", name="收场，拍大合照").click()
    ok(photo() and cups() == {"Steve": 0, "Mia": 0, "Jay": 1, "Kev": 0, "Lily": 1}, f"people: she is still in the photograph; 3号's trophy is Jay's, 2号's was nobody's {cups()}")
    pg.wait_for_timeout(1500)
    shot(pg, "sup-gone")
    poster_check(pg, "people", ["Steve", "Mia", "Jay", "Kev", "Lily"])
    met = pg.evaluate("() => JSON.parse(localStorage.getItem('changle.superlatives.met'))")
    ok(len(met) == 3 and [re.sub(r"\s+", "", t) for t in met[:2]] == [first, second], f"people: the phone knows the three titles it has met {met}")
    # who drank how much goes by who they are, not by what they were called then
    pg.locator(".ui-hall").click()
    ok(until(lambda: pg.locator(".game-tally-list").count() == 1, 3000), "people: the way out, with who drank how much")
    drank = [re.sub(r"\s+", "", t) for t in pg.locator(".game-tally-list li").all_inner_texts()]
    ok(any(t.endswith("Jay1次") for t in drank) and not any("号" in t for t in drank), f"people: 3号's sip is Jay's now {drank}")
    pg.wait_for_timeout(400)
    pg.locator(".ui-sheet[open]").get_by_role("button", name="回大厅").click()
    ok(until(lambda: pg.locator(".aw").count() == 0, 5000) and until(lambda: pg.evaluate("() => window.__lit") == 0, 3000), "people: and the screen is let go")
    errors([pg])
    pg.context.close()

    # the photograph, with numbers for names
    pg = open_game(seats(3))
    sup_btn(pg, "开始颁奖").click()
    pg.wait_for_selector(".aw-tags")
    pg.wait_for_timeout(1000)
    sup_btn(pg, "三、二、一，指！").click()
    count()
    crown("2号")
    sup_btn(pg, "2号 喝一口").click()
    pg.wait_for_selector(".stamp-layer")
    pg.wait_for_timeout(900)
    pg.locator(".stamp-layer .btn", has_text="收场").click()
    pg.wait_for_timeout(500)
    pg.locator(".stamp-layer .btn", has_text="拍大合照").click()
    photo()
    pg.wait_for_timeout(1200)
    sup_btn(pg, "存合照").click()
    ok(until(lambda: "3 个人还没写名字" in pg.locator(".ui-sheet[open]").inner_text(), 3000), "people: before it is kept: three of them have no name yet")
    pg.wait_for_timeout(500)
    shot(pg, "sup-nameless")
    sup_who(pg, pg.locator("button.sup-poster-names"))
    ok(pg.locator("dialog.ui-sheet[open]").count() == 0, "people: ...one sheet at a time")
    sup_write(pg, "Steve Mia Jay")
    sup_who_done(pg)
    ok(until(lambda: pg.locator(".ui-sheet[open] .sup-poster").count() == 1 or "存" in pg.locator(".ui-sheet[open]").inner_text(), 5000) and pg.locator(".sup-poster-names").count() == 0, "people: and back at the picture")
    ok(cups() == {"Steve": 0, "Mia": 1, "Jay": 0}, f"people: with their names under it {cups()}")
    errors([pg])
    pg.context.close()

    # a second game the same evening: whatever this phone has met comes after everything else
    pg = open_game(PLAYERS[:3], met=[])
    kinds = pg.evaluate("async () => { const d = await import('/src/data/superlatives.ts'); return d.deckFor(['vancouver']).map((i) => d.TITLES[i].zh); }")
    pg.context.close()
    pg = open_game(PLAYERS[:3], met=kinds[4:])
    pg.locator(".game-setup").click()
    pg.wait_for_timeout(600)
    sup_only(pg, ["温村"], ".sheet")
    pg.locator("button", has_text="好了").last.click()
    until(lambda: "1 个题库" in pg.locator(".game-setup-says").inner_text(), 3000)
    pg.wait_for_timeout(500)
    sup_btn(pg, "开始颁奖").click()
    pg.wait_for_selector(".aw-tags")
    pg.wait_for_timeout(1000)
    dealt = [sup_title(pg)]
    for _ in range(4):
        pg.locator(".aw-tags").get_by_role("button", name="换一个").click()
        pg.wait_for_timeout(500)
        dealt.append(sup_title(pg))
    plain = [re.sub(r"\s+", "", t) for t in kinds]
    ok(sorted(dealt[:4]) == sorted(plain[:4]) and dealt[4] == plain[4], f"people: the four it hasn't met come first, then the one it met longest ago {dealt}")
    errors([pg])
    pg.context.close()

    # 悄悄投, the phone going round: the one who has it goes home, and somebody comes late
    pg = open_game(PLAYERS[:4])
    sup_mode(pg, "悄悄投")
    sup_btn(pg, "开始颁奖").click()

    def votes(who, for_whom, then):
        ok(until(lambda: sup_btn(pg, f"我是 {who}").count() == 1, 3000), f"people, secret: the phone is {who}'s")
        pg.wait_for_timeout(450)
        sup_btn(pg, f"我是 {who}").click()
        pg.wait_for_selector(".aw-steps")
        for n in range(5):
            until(lambda: pg.locator(".aw-steps > li.is-lit").count() == n and pg.locator(".aw-star[aria-pressed=true]").count() == 0, 3000)
            pg.locator(".aw-star", has_text=for_whom).click()
            pg.wait_for_timeout(60)
        pg.wait_for_timeout(420)
        ok(sup_btn(pg, then).count() == 1, f"people, secret: {who} has voted: {then}")

    votes("Steve", "Jay", "投完了，交给 Mia")
    sup_btn(pg, "投完了，交给 Mia").click()
    votes("Mia", "Jay", "投完了，交给 Jay")
    sup_btn(pg, "投完了，交给 Jay").click()
    pg.wait_for_timeout(500)
    sup_btn(pg, "我是 Jay").click()
    pg.wait_for_selector(".aw-steps")
    pg.wait_for_timeout(500)
    pg.locator(".aw-star", has_text="Kev").click()
    pg.wait_for_timeout(600)
    sup_who(pg)
    sup_left(pg, "Jay")
    sup_who_done(pg)
    votes("Kev", "Mia", "投完了")
    # (while Kev still has it)
    sup_who(pg)
    sup_seats(pg, "多一个人")
    sup_write(pg, "Lily")
    sup_who_done(pg)
    sup_btn(pg, "投完了，交给 Lily").click()
    votes("Lily", "Kev", "投完了")
    sup_btn(pg, "投完了").click()
    ok(until(lambda: "投票结束" in pg.locator(".aw-pass").inner_text(), 3000), "people, secret: whoever came late voted last")
    sup_btn(pg, "拉开大幕").click()
    pg.wait_for_selector(".aw-env")
    pg.wait_for_timeout(700)
    sup_btn(pg, "拆开").click()
    pg.wait_for_selector(".aw-winner", timeout=12000)
    ok(pg.locator(".aw-win-name").inner_text() == "Kev", f"people, secret: Jay has as many votes, but it goes to somebody who is here ({pg.locator('.aw-win-name').inner_text()})")
    ok(sup_btn(pg, "点错了").count() == 0, "people, secret: what the votes say isn't a slip of the thumb")
    errors([pg])
    pg.context.close()

    # 偷偷问: the one who reads goes home, then the one who was named
    pg = open_game(PLAYERS[:4])
    sup_mode(pg, "偷偷问")
    sup_btn(pg, "开始颁奖").click()
    sup_btn(pg, "我是 Steve").click()
    pg.wait_for_selector(".aw-star")
    pg.wait_for_timeout(500)
    sup_who(pg)
    sup_left(pg, "Steve")
    sup_who_done(pg)
    ok(until(lambda: sup_btn(pg, "我是 Mia").count() == 1, 3000) and pg.locator(".aw-star").count() == 0, "people, paranoia: the title goes behind the curtain, for the next one")
    pg.wait_for_timeout(450)
    sup_btn(pg, "我是 Mia").click()
    pg.wait_for_selector(".aw-star")
    pg.wait_for_timeout(500)
    pg.locator(".aw-star", has_text="Kev").click()
    sup_btn(pg, "说出来了：Kev！").click()
    ok(until(lambda: sup_btn(pg, "不看").count() == 1, 2000), "people, paranoia: Kev's to take or leave")
    pg.wait_for_timeout(500)
    sup_who(pg)
    sup_left(pg, "Kev")
    sup_who_done(pg)
    ok(until(lambda: sup_btn(pg, "不看").count() == 0 and "最后大合照时揭晓" in pg.locator(".aw").inner_text(), 3000), "people, paranoia: gone without looking: it comes out with the photograph")
    pg.wait_for_timeout(450)
    pg.locator(".game-foot .btn-primary").click()
    ok(until(lambda: sup_btn(pg, "我是 Mia").count() == 1 and "第 2 / 5" in head(), 3000), "people, paranoia: and somebody who is here asks next")
    errors([pg])
    pg.context.close()


def t_superlatives_hot(browser):
    """辣 and 特辣 (Steve: 还是不够狂野): they take the stage alone, the room goes red, the host says them out loud (or is bleeped, where there is no recording), and the photo goes out pixelated."""
    pg = phone(browser, "solo-hot", players=PLAYERS[:4], sound=True)
    pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
    pg.wait_for_selector(".aw-front")
    pg.wait_for_timeout(600)
    says = lambda: pg.locator(".game-setup-says").inner_text()
    on = lambda sheet=".sheet": pg.locator(f'{sheet} .picker .chip[aria-pressed="true"]').all_inner_texts()
    chip = lambda name: pg.locator(".sheet .picker").get_by_role("button", name=name, exact=True)
    usual = says()
    pg.locator(".game-setup").click()
    pg.wait_for_timeout(600)
    were = on()
    ok(len(were) == 3 and not any("18+" in t for t in were), f"hot: nobody starts with them {were}")
    chip("特辣 18+").click()
    pg.wait_for_timeout(200)
    ok(on() == ["特辣 18+"] and "都满 18 岁" in pg.locator(".sheet").inner_text(), "hot: 特辣 puts the others away, and says who it is for")
    chip("特辣 18+").click()
    pg.wait_for_timeout(200)
    ok(on() == were, "hot: off again, and they are back")
    chip("辣 18+").click()
    chip("日常").click()
    pg.wait_for_timeout(200)
    ok(on() == ["日常", "辣 18+"], f"hot: any of them can come back beside it {on()}")
    chip("日常").click()
    chip("特辣 18+").click()
    chip("辣 18+").click()
    pg.locator("button", has_text="好了").last.click()
    pg.wait_for_timeout(600)
    ok(says().endswith("特辣 18+") and says() != usual, f"hot: the line says so by name ({says()})")
    ok(pg.locator(".aw[data-heat='3'] .aw-heat").count() == 1, "hot: the room is red")
    sup_btn(pg, "开始颁奖").click()
    pg.wait_for_selector(".aw-tags")
    pg.wait_for_timeout(1200)
    # (a recording MiniMax wouldn't make, or nobody has made yet, is a bleep: unread.ts)
    how = pg.evaluate("async (zh) => { const { TITLES } = await import('/src/data/superlatives.ts'); const { saidHow } = await import('/src/party/superlatives/lines.ts'); return saidHow(TITLES.find((t) => t.zh.replace(/\\s+/g, '') === zh), 'zh'); }", sup_title(pg))
    heard = lambda: pg.evaluate("() => window.__hostSaid || []")
    ok(until(lambda: len(heard()) == 2, 9000) and re.sub(r"\s+", "", heard()[1]["line"]) == sup_title(pg) and bool(heard()[1].get("bleep")) == (how == "bleep"), f"hot: the host says it out loud, or is bleeped ({how}, {heard()[1:]})")
    seen = []
    for k in range(6):
        seen += sup_packs(pg)
        if k < 5:
            before = sup_title(pg)
            pg.locator(".aw-tags").get_by_role("button", name="换一个").click()
            until(lambda: sup_title(pg) != before, 2500)
            pg.wait_for_timeout(350)
    ok(set(seen) == {"extreme"}, f"hot: nothing tame among them {seen}")
    title = sup_title(pg)
    sup_btn(pg, "三、二、一，指！").click()
    until(lambda: pg.locator(".aw-ask").count() == 1 and pg.locator(".aw-count").count() == 0, 9000)
    pg.wait_for_timeout(400)
    pg.locator(".aw-star", has_text="Mia").click()
    pg.wait_for_selector(".aw-winner")
    pg.wait_for_timeout(1500)
    shot(pg, "sup-hot-win")
    # (too shy to prove it: two sips. Proving it is t_superlatives_real's)
    sup_btn(pg, "不敢").click()
    pg.wait_for_selector(".stamp-layer")
    pg.wait_for_timeout(900)
    pg.locator(".stamp-layer .btn", has_text="收场").click()
    pg.wait_for_timeout(500)
    pg.locator(".stamp-layer .btn", has_text="拍大合照").click()
    ok(until(lambda: pg.locator(".aw-finale").count() == 1, 5000) and title in re.sub(r"\s+", "", pg.locator(".aw-finale").inner_text()), "hot: on the stage, among themselves, it is there to read")
    pg.wait_for_timeout(1200)
    sup_btn(pg, "存合照").click()
    pic = lambda: pg.locator(".sup-poster-frame img").get_attribute("src", timeout=500) if pg.locator(".sup-poster-frame img").count() else None
    ok(until(lambda: pic(), 9000) and pg.locator(".ui-sheet[open] .ui-switch").get_attribute("aria-pressed") == "true", "hot: the picture to send is covered up to begin with")
    covered = pic()
    shot(pg, "sup-hot-photo")
    pg.locator(".ui-sheet[open] .ui-switch").click()
    ok(until(lambda: pic() and pic() != covered, 9000), "hot: and shows all when the table says so")
    errors([pg])
    pg.context.close()

    # a night without them has nothing to cover
    pg = phone(browser, "solo-tame", players=PLAYERS[:3])
    pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
    pg.wait_for_selector(".aw-front")
    ok(pg.locator(".aw[data-heat]").count() == 0 and pg.locator(".aw-heat").count() == 0, "hot: any other night is lit as ever")
    errors([pg])
    pg.context.close()


def sup_real(pg, sheet):
    """Only 特辣, from the setup's sheet."""
    pg.locator(".game-setup").click()
    pg.wait_for_timeout(600)
    pg.locator(f"{sheet} .picker").get_by_role("button", name="特辣 18+", exact=True).click()
    pg.wait_for_timeout(200)
    pg.locator("button", has_text="好了").last.click()
    ok(until(lambda: "特辣 18+" in pg.locator(".game-setup-says").inner_text(), 3000), f"{pg._name}: 特辣 alone")
    pg.wait_for_timeout(600)


def t_superlatives_real(browser):
    """来真的: whoever wins a 特辣 title proves it on the spot, or has two sips."""
    pg = phone(browser, "solo-real", players=PLAYERS[:4])
    pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
    pg.wait_for_selector(".aw-front")
    pg.wait_for_timeout(600)
    sup_real(pg, ".sheet")
    sup_btn(pg, "开始颁奖").click()
    pg.wait_for_selector(".aw-tags")
    pg.wait_for_timeout(900)
    head = lambda: pg.locator(".ui-game-header").inner_text()
    dare = lambda: pg.evaluate("""async (title) => { const d = await import('/src/data/superlatives.ts'); const t = d.TITLES.find((x) => x.zh.replace(/\\s+/g, '') === title); return t && d.proveOf(t); }""", title)

    def point(who):
        sup_btn(pg, "三、二、一，指！").click()
        until(lambda: pg.locator(".aw-ask").count() == 1 and pg.locator(".aw-count").count() == 0, 9000)
        pg.wait_for_timeout(450)
        pg.locator(".aw-star", has_text=who).click()
        pg.wait_for_selector(".aw-winner")
        pg.wait_for_timeout(1300)

    # (one with a clock in it, for the clock)
    for _ in range(40):
        title = sup_title(pg)
        if re.search(r"\d+ 秒", (dare() or {}).get("zh", "")):
            break
        pg.locator(".aw-tags").get_by_role("button", name="换一个").click()
        until(lambda: sup_title(pg) != title, 2500)
        pg.wait_for_timeout(300)
    what = dare()["zh"]
    point("Mia")
    ok(what in pg.locator(".aw-prove-offer").inner_text().replace("\u00a0", " ") and pg.locator(".game-foot .btn").count() == 3, f"real: under the ribbon, what it would take ({what})")
    shot(pg, "sup-real-asked")
    # the wrong one can still be taken back
    pg.locator(".game-foot .btn").first.click()
    ok(until(lambda: pg.locator(".aw-winner").count() == 0 and pg.locator(".aw-star").count() == 4, 2500), "real: ...or it was the wrong one after all")
    pg.wait_for_timeout(500)
    pg.locator(".aw-star", has_text="Mia").click()
    pg.wait_for_selector(".aw-winner")
    pg.wait_for_timeout(900)
    # a double tap says yes once: it doesn't judge them too
    double_tap(pg, sup_btn(pg, "来真的"), gap=160)
    ok(until(lambda: pg.locator(".aw-prove").count() == 1, 2000) and pg.locator(".stamp-layer").count() == 0, "real: she's at it")
    ok(pg.locator(".aw-prove-do").inner_text().replace("\u00a0", " ") == what and "Mia" in pg.locator(".aw-prove-name").inner_text() and pg.locator(".aw-prove-clock").count() == 1, "real: the dare for all to read, with its clock")
    pg.wait_for_timeout(700)
    ok(on_screen(pg, ".aw-prove-card")[0] == 0 and on_screen(pg, ".aw-fan")[0] == 0, "real: all of it over the buttons, and the house in front")
    sup_throw(pg, ".aw-fan", 2)
    shot(pg, "sup-real-on")
    sup_btn(pg, "做到了").click()
    ok(until(lambda: pg.locator(".stamp-layer").count() == 1, 3000) and all(n in pg.locator(".stamp-names").inner_text() for n in ("Steve", "Jay", "Kev")) and "Mia" not in pg.locator(".stamp-names").inner_text(), "real: she did it: the other three drink")
    ok("Mia 来真的了" in pg.locator(".stamp-note").inner_text(), "real: and it says why")
    shot(pg, "sup-real-done")
    clear_stamps([pg])
    ok(until(lambda: "第 2 / 5" in head() and pg.locator(".aw-tags").count() == 1, 4000), "real: on to the second award")
    # too shy
    pg.wait_for_timeout(500)
    title = sup_title(pg)
    point("Jay")
    sup_btn(pg, "不敢，喝两口").click()
    ok(until(lambda: pg.locator(".stamp-layer").count() == 1, 3000) and "Jay" in pg.locator(".stamp-names").inner_text() and "两口" in pg.locator(".stamp-seal").inner_text(), "real: too shy: two sips for Jay")
    pg.wait_for_timeout(900)
    pg.locator(".stamp-layer .btn", has_text="收场").click()
    pg.wait_for_timeout(500)
    pg.locator(".stamp-layer .btn", has_text="拍大合照").click()
    ok(until(lambda: pg.locator(".aw-finale").count() == 1, 5000) and "当场证明过" in pg.locator(".aw-last", has_text="Mia").inner_text() and "当场证明过" not in pg.locator(".aw-last", has_text="Jay").inner_text(), "real: the photograph knows who proved it")
    errors([pg])
    pg.context.close()

    # at a table: it is asked on the winner's phone, and shown on every screen
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_game(host, everyone, "superlatives")
    host.wait_for_timeout(500)
    sup_real(host, ".ui-sheet")
    ok("特辣 18+" in guests[0].locator(".aw-foot").inner_text(), "real, a table: everybody is told before it starts")
    host.get_by_role("button", name="开始颁奖").click()
    until(lambda: view(host)["phase"] == "vote")
    host.wait_for_timeout(900)

    def round_for_mia():
        for g in everyone:
            g.locator(".aw-star", has_text="Mia" if g is not guests[0] else "Jay").click()
        until(lambda: view(host)["phase"] == "open")
        opener = by_pid(everyone, view(host)["opener"])
        opener.wait_for_timeout(700)
        sup_btn(opener, "拆开").click()
        ok(until(lambda: view(host)["phase"] == "reveal" and view(host)["real"] == "asked", 9000), "real, a table: Mia is asked")
        host.wait_for_timeout(700)

    round_for_mia()
    mia, jay = guests
    ok(sup_btn(mia, "来真的").count() == 1 and sup_btn(mia, "不敢，喝两口").count() == 1 and "敢不敢来真的" in jay.locator(".aw-foot").inner_text() and sup_btn(host, "TA 来真的").count() == 1, "real, a table: on her phone, and on the host's for her")
    ok(all(g.locator(".aw-prove-offer").count() == 1 for g in everyone), "real, a table: and everybody reads what it would take")
    sup_btn(mia, "来真的").click()
    ok(all(until(lambda g=g: g.locator(".aw-prove").count() == 1, 3000) for g in everyone), "real, a table: she's at it, on every phone")
    mia.wait_for_timeout(600)
    shot(mia, "sup-net-real")
    sup_btn(host, "做到了").click()
    ok(until(lambda: view(host)["real"] == "done", 3000) and until(lambda: host.locator(".stamp-layer").count() == 1 and jay.locator(".stamp-layer").count() == 1, 5000) and mia.locator(".stamp-layer .stamp-actions").count() == 0, "real, a table: the other two drink")
    clear_stamps(everyone)
    ok(until(lambda: host.locator(".aw-foot .aw-wrap").count() == 1, 5000), "real, a table: and the host goes on")
    errors(everyone)
    for g in everyone:
        g.context.close()

    # eight people and a small phone: seven names would push the stamp's buttons off it, so it says who doesn't drink
    eight = PLAYERS[:4] + [{"id": f"p{i}", "name": n} for i, n in enumerate(["Lily", "Christopher", "Ann", "欧阳小明"], start=4)]
    pg = phone(browser, "small-real", players=eight, w=320, h=568)
    pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
    pg.wait_for_selector(".aw-front")
    pg.wait_for_timeout(600)
    sup_real(pg, ".sheet")
    sup_btn(pg, "开始颁奖").click()
    pg.wait_for_selector(".aw-tags")
    pg.wait_for_timeout(900)
    point("Mia")
    sup_btn(pg, "来真的").click()
    pg.wait_for_selector(".aw-prove")
    pg.wait_for_timeout(700)
    sup_btn(pg, "做到了").click()
    pg.wait_for_selector(".stamp-layer")
    pg.wait_for_timeout(1300)
    ok(pg.locator(".stamp-names").inner_text() == "除了 Mia，所有人" and pg.evaluate("() => [...document.querySelectorAll('.stamp-layer .btn')].every((b) => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })"), "real, eight people: everyone but Mia, and the buttons are there to tap")
    shot(pg, "sup-real-eight")
    dots = pg.evaluate("() => JSON.parse(localStorage.getItem('changle.game.superlatives')).dots")
    ok(dots == {p["name"]: 1 for p in eight if p["name"] != "Mia"}, f"real, eight people: and the tally has the seven by name {dots}")
    errors([pg])
    pg.context.close()


SUP_MADE = [("五分钟后到的传说", "Legend of the Five-Minute Lie"), ("KTV 前两句歌神", "God of the First Two Lines"), ("点菜按钮保管员", "Keeper of the Usual Order"), ("外卖备注诗人", "Poet of Delivery Notes"), ("停车位雷达", "Human Parking Radar"), ("再见专业户，一小时起", "One Goodbye, Sixty Minutes"), ("表情包批发商", "Wholesale Stickers"), ("群里的潜水艇", "Submarine of the Group Chat")]


def sup_ai(pg, left, said=None):
    """The rooms server's AI, made up here: `left` as /ai/status has it (None: a member; 0: nobody's member). `off`: why it writes nothing this time. `said`: what it wrote, as the owner's phone alone is told."""
    ai = {"asked": [], "flagged": [], "off": None}
    head = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}

    def answer(route, body):
        if route.request.method == "OPTIONS":
            route.fulfill(status=204, headers=head)
        else:
            route.fulfill(status=200, headers=head, json=body)

    def awards(route):
        if route.request.method == "POST":
            ai["asked"].append(route.request.post_data_json)
        letters = [p["who"] for p in ai["asked"][-1]["people"]] if ai["asked"] else ["A"]
        wrote = {"off": ai["off"]} if ai["off"] else {"titles": [{"who": letters[i % len(letters)], "zh": zh, "en": en} for i, (zh, en) in enumerate(SUP_MADE)], "left": left}
        answer(route, {**wrote, "said": {"awards": said}} if said else wrote)

    def flag(route):
        if route.request.method == "POST":
            ai["flagged"].append(route.request.post_data_json)
        answer(route, {"ok": True})

    pg.route("**/api/ai/status", lambda route: answer(route, {"on": True, "left": left}))
    pg.route("**/api/ai/awards", awards)
    pg.route("**/api/ai/flag", flag)
    return ai


def sup_about(ai, title, crew):
    """Whose title it is, as sup_ai hands them out (`crew`: who was spoken of, in seat order)."""
    k = [re.sub(r"\s+", "", zh) for zh, _ in SUP_MADE].index(re.sub(r"\s+", "", title))
    return crew[k % len(ai["asked"][-1]["people"])]


def t_superlatives_ours(browser):
    """AI 写你们的奖: a line about each of them, titles about exactly that; who one was about comes out after the winner."""
    crew = ["Steve", "Mia", "Jay", "Kev"]
    pg = phone(browser, "ours", players=PLAYERS)
    ai = sup_ai(pg, None)
    pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
    pg.wait_for_selector(".aw-front")
    pill = pg.locator(".ours-pill")
    ok(until(lambda: pill.count() == 1, 4000) and "AI 写你们的奖" in pill.inner_text(), "ours: a member finds it on the front page")
    pg.wait_for_timeout(600)
    pill.click()
    pg.wait_for_selector(".ours-cast")
    pg.wait_for_timeout(500)
    write = pg.locator(".ui-sheet-footer .ui-button", has_text=re.compile("写 10 个奖|至少说两个人"))
    ask = lambda: pg.locator(".ours-ask h3").inner_text()
    ok("Steve" in ask() and write.is_disabled() and "名字不会送出去" in pg.locator(".ours-note").inner_text(), "ours: it asks about one of them at a time, and says what goes out")
    # an answer with one tap lights up the next of them
    pg.locator(".ours-ready .chip", has_text="老迟到").click()
    ok(until(lambda: "Mia" in ask(), 1500) and pg.locator(".ours-one i").count() == 1 and write.is_disabled(), "ours: one tap about Steve, and Mia is in the light")
    # in their own words, with a name in it; Enter goes on
    field = pg.locator(".ours-ask input")
    field.fill("唱歌只会前两句，还抢 Jay 的麦")
    field.press("Enter")
    ok(until(lambda: "Jay" in ask(), 1500) and write.is_enabled(), "ours: Mia's in their own words; two are enough")
    # somebody who has been spoken of: one thing more, and not that after all
    pg.locator(".ours-one", has_text="Steve").click()
    pg.locator(".ours-ready .chip", has_text="路痴").click()
    ok(until(lambda: field.input_value() == "老迟到，路痴", 1500) and "Steve" in ask(), "ours: another thing about Steve")
    pg.locator(".ours-ready .chip", has_text="老迟到").click()
    ok(until(lambda: field.input_value() == "路痴", 1500), "ours: ...and not that one")
    pg.locator(".ours-one", has_text="Jay").click()
    pg.locator(".ours-ready .chip", has_text="麦霸").click()
    pg.wait_for_timeout(300)
    shot(pg, "sup-ours-sheet")
    # it can fail: what was said is still there
    ai["off"] = "error"
    write.click()
    ok(until(lambda: "再试一次" in pg.locator(".ours-note").inner_text(), 3000) and pg.locator(".ours-one i").count() == 3, "ours: it didn't work out: it says so, and nobody has to say it again")
    ai["off"] = None
    write.click()
    ok(until(lambda: pg.locator(".ours-letter.is-sealed").count() == 1, 4000) and "8 个奖封好了" in pg.locator(".ours-done").inner_text(), "ours: eight titles, sealed")
    words = pg.locator(".ui-sheet[open]").inner_text() if pg.locator(".ui-sheet[open]").count() else pg.locator(".ours").inner_text()
    ok(not any(zh in words for zh, _ in SUP_MADE) and pg.locator(".ours-in").count() == 0, "ours: and nobody has read them, nor can")
    sent = ai["asked"][-1]
    ok(sent["people"] == [{"who": "A", "line": "路痴"}, {"who": "B", "line": "唱歌只会前两句，还抢 C 的麦"}, {"who": "C", "line": "麦霸"}] and sent["family"] is False and sent["spicy"] is False, f"ours: the lines went out with letters {sent['people']}")
    ok(not any(n in json.dumps(ai["asked"], ensure_ascii=False) for n in crew), "ours: and nobody's name did")
    pg.wait_for_timeout(700)
    shot(pg, "sup-ours-sealed")
    pg.locator(".ours-foot .ui-button", has_text="开始颁奖").click()
    pg.wait_for_selector(".aw-tags")
    pg.wait_for_timeout(1200)
    title = sup_title(pg)
    about = sup_about(ai, title, crew)
    ok(about in crew[:3] and "当中一个人" in pg.locator(".aw-ask").inner_text() and "自己出" not in pg.locator(".aw-tags").inner_text(), f"ours: the first award is about one of them ({title}: {about})")
    kept = lambda: pg.evaluate("() => { const dig = (x) => x && typeof x === 'object' ? (x.slate && x.title ? x : Object.values(x).map(dig).find(Boolean)) : null; for (const k of Object.keys(localStorage)) { try { const g = dig(JSON.parse(localStorage.getItem(k))); if (g) return g; } catch {} } return null; }")

    def point(who):
        sup_btn(pg, "三、二、一，指！").click()
        until(lambda: pg.locator(".aw-count").count() == 0 and pg.locator("button.aw-star").count() == 4, 9000)
        pg.wait_for_timeout(450)
        pg.locator("button.aw-star", has_text=who).click()
        pg.wait_for_selector(".aw-winner")
        pg.wait_for_timeout(1200)

    # the table points at somebody else
    wrong = next(n for n in crew if n != about)
    point(wrong)
    ok(sup_btn(pg, "写的到底是谁？").count() == 1 and pg.locator(".aw-flavor.is-told").count() == 0 and sup_btn(pg, "喝一口").count() == 0, "ours: first the winner; who it was about is a button")
    # a double tap asks once: it doesn't send them their sip too
    double_tap(pg, sup_btn(pg, "写的到底是谁？"), gap=160)
    ok(until(lambda: pg.locator(".aw-flavor.is-told").count() == 1, 2000) and f"其实写的是 {about}" in pg.locator(".aw-flavor.is-told").inner_text() and pg.locator(".stamp-layer").count() == 0, "ours: it was about somebody else all along")
    ok(pg.locator(".aw-fan[data-caught]").count() == 1 and about in pg.locator(".aw-fan[data-caught]").inner_text(), "ours: and the light finds them in the house")
    pg.wait_for_timeout(500)
    ok(on_screen(pg, ".aw-fan")[0] == 0 and on_screen(pg, ".aw-flavor.is-told")[0] == 0, "ours: all of it over the buttons")
    shot(pg, "sup-ours-told")
    # a tap on the wrong one can still be taken back, and it is a riddle again
    pg.locator(".game-foot .btn", has_text="点错了").click()
    ok(until(lambda: pg.locator("button.aw-star").count() == 4, 2500), "ours: the wrong one is taken back")
    pg.wait_for_timeout(500)
    pg.locator("button.aw-star", has_text=wrong).click()
    pg.wait_for_selector(".aw-winner")
    ok(until(lambda: sup_btn(pg, "写的到底是谁？").count() == 1, 2500), "ours: ...and it is a riddle again")
    pg.wait_for_timeout(700)
    sup_btn(pg, "写的到底是谁？").click()
    pay = pg.locator(".game-foot .btn-primary")
    ok(until(lambda: wrong in pay.inner_text() and about in pay.inner_text(), 2000), "ours: the winner drinks, and so does the one it was about")
    pg.wait_for_timeout(500)
    pay.click()
    ok(until(lambda: pg.locator(".stamp-layer").count() == 1, 3000) and all(n in pg.locator(".stamp-names").inner_text() for n in (wrong, about)), "ours: both on the stamp")
    clear_stamps([pg])
    ok(until(lambda: pg.locator(".aw-tags").count() == 1 and sup_title(pg) != title, 4000), "ours: on to the next")
    # the page is reloaded in the middle of it: the same title, still about the same one
    pg.wait_for_timeout(900)
    title = sup_title(pg)
    left = len(kept()["ours"]["left"])
    pg.reload(wait_until="networkidle")
    pg.get_by_role("button", name="继续这局").click()
    ok(until(lambda: pg.locator(".aw-tags").count() == 1 and sup_title(pg) == title and "当中一个人" in pg.locator(".aw-ask").inner_text(), 5000) and len(kept()["ours"]["left"]) == left == 6, "ours: a reload loses none of them")
    # the table has them
    about = sup_about(ai, title, crew)
    pg.wait_for_timeout(700)
    point(about)
    sup_btn(pg, "写的到底是谁？").click()
    ok(until(lambda: "写的就是 TA" in pg.locator(".aw-flavor.is-told").inner_text().replace("\u00a0", " "), 2000) and pg.locator(".aw-fan[data-caught]").count() == 0 and sup_btn(pg, f"{about} 喝一口").count() == 1, "ours: this time the table knew: one drinks")
    pg.wait_for_timeout(500)
    sup_btn(pg, f"{about} 喝一口").click()
    until(lambda: pg.locator(".stamp-layer").count() == 1, 3000)
    clear_stamps([pg])
    ok(until(lambda: pg.locator(".aw-tags").count() == 1 and sup_title(pg) != title, 4000), "ours: the third")
    # one that shouldn't have been written: it goes, and only its words are reported
    pg.wait_for_timeout(700)
    title = sup_title(pg)
    pg.locator(".aw-tags").get_by_role("button", name="不合适").click()
    ok(until(lambda: sup_title(pg) != title, 2500) and until(lambda: len(ai["flagged"]) == 1, 2000) and set(ai["flagged"][0]) == {"zh", "en"} and re.sub(r"\s+", "", ai["flagged"][0]["zh"]) == title, f"ours: not that one {ai['flagged']}")
    # other packs in the middle of it: one of theirs is up at once, then ours in turn with them
    pg.wait_for_timeout(700)
    pg.locator(".aw-tags").get_by_role("button", name="换题库").click()
    pg.wait_for_timeout(500)
    ok("AI 写你们的奖" in pg.locator(".set-more").inner_text(), "ours: it is in the middle of the night too")
    pg.locator(".picker").get_by_role("button", name="职场", exact=True).click()
    sup_done(pg)
    pack = lambda: pg.evaluate("async (title) => { const d = await import('/src/data/superlatives.ts'); const i = d.TITLES.findIndex((x) => x.zh.replace(/\\s+/g, '') === title); return i < 0 ? 'ours' : d.TITLE_PACK[i]; }", sup_title(pg))
    ok(until(lambda: pack() == "work", 3000), "ours: other packs were asked for, and one of theirs is up at once")
    pg.wait_for_timeout(700)
    pg.locator(".aw-tags").get_by_role("button", name="换一个").click()
    ok(until(lambda: pack() == "ours", 3000), "ours: then it is one about them again")
    # new lines in the middle of the night (what was said before the reload is kept nowhere), and the title changes at once
    pg.wait_for_timeout(700)
    title = sup_title(pg)
    pg.locator(".aw-tags").get_by_role("button", name="换题库").click()
    pg.wait_for_timeout(500)
    pg.locator(".set-more").click()
    pg.wait_for_selector(".ours-cast")
    pg.wait_for_timeout(500)
    ok(pg.locator(".ours-one i").count() == 0 and write.is_disabled(), "ours: what was said about them went with the page")
    pg.locator(".ours-one", has_text="Kev").click()
    pg.locator(".ours-ready .chip", has_text="选择困难").click()
    pg.wait_for_timeout(200)
    pg.locator(".ours-ready .chip", has_text="话痨").click()
    pg.wait_for_timeout(200)
    write.click()
    ok(until(lambda: pg.locator(".ours-done").count() == 1 and "封好了" in pg.locator(".ours-done").inner_text(), 4000) and len(ai["asked"][-1]["had"]) == 8, "ours: more of them, and it is told which they have had")
    pg.locator(".ours-foot .ui-button", has_text="好了").click()
    ok(until(lambda: pg.locator(".aw-tags").count() == 1 and pack() == "ours", 3000), "ours: the night goes on with them")
    errors([pg])
    pg.context.close()

    # everybody who is spoken of gets an award: a table of six has eight
    pg = phone(browser, "ours-six", players=[{"id": f"q{i}", "name": n} for i, n in enumerate(crew + ["Lily", "Ben"])])
    ai = sup_ai(pg, None)
    pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
    pg.wait_for_selector(".ours-pill")
    pg.wait_for_timeout(600)
    pg.locator(".ours-pill").click()
    pg.wait_for_selector(".ours-cast")
    pg.wait_for_timeout(400)
    for i in range(6):
        pg.locator(".ours-ready .chip").nth(i).click()
        pg.wait_for_timeout(150)
    pg.locator(".ui-sheet-footer .ui-button", has_text="写 10 个奖").click()
    ok(until(lambda: "今晚颁 8 个奖" in pg.locator(".ours-post").inner_text(), 4000), "ours: six people were spoken of, so there are eight awards")
    pg.locator(".ours-foot .ui-button", has_text="先等等").click()
    ok(until(lambda: "8 个奖" in pg.locator(".game-setup-says").inner_text() and "8 个写你们的奖" in pg.locator(".ours-pill").inner_text(), 2500), "ours: not yet: they wait on the front page")
    # 悄悄投: the set is about them too, and nothing is told before the envelopes
    sup_mode(pg, "悄悄投")
    sup_btn(pg, "开始颁奖").click()
    pg.wait_for_timeout(900)
    sup_btn(pg, "我是 Steve").click()
    ok(until(lambda: "这写的是谁" in pg.locator(".aw-ask").inner_text(), 3000), "ours: a ballot asks who it is about")
    errors([pg])
    pg.context.close()

    # the site's owner can open the envelope, to say what is wrong with what it writes: all of it, and what was left out
    pg = phone(browser, "ours-owner", players=PLAYERS)
    ai = sup_ai(pg, None, said=[{"who": "A", "seen": "说在路上，还没出门", "zh": "五分钟|后到的传说", "en": "Legend of the Five-Minute Lie"}, {"who": "B", "seen": "话筒不撒手", "zh": "麦霸大王", "en": "King of the Mic"}])
    pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
    pg.wait_for_selector(".ours-pill")
    pg.wait_for_timeout(600)
    pg.locator(".ours-pill").click()
    pg.wait_for_selector(".ours-cast")
    pg.wait_for_timeout(400)
    for i in range(2):
        pg.locator(".ours-ready .chip").nth(i).click()
        pg.wait_for_timeout(200)
    look = pg.locator(".ours-in")
    ai["off"] = "error"
    write = pg.locator(".ui-sheet-footer .ui-button", has_text="写 10 个奖")
    write.click()
    ok(until(lambda: look.count() == 1 and "再试一次" in pg.locator(".ours-note").inner_text(), 4000), "ours: it didn't work out: the owner can see what it wrote")
    ai["off"] = None
    write.click()
    ok(until(lambda: pg.locator(".ours-letter.is-sealed").count() == 1 and look.count() == 1, 4000) and not look.locator("li").first.is_visible(), "ours: sealed, for the owner too, until he opens it")
    pg.wait_for_timeout(500)
    look.locator("summary").click()
    ok(until(lambda: look.locator("li").count() == 2 and look.locator("li").first.is_visible(), 2000), "ours: he opens it")
    rows = look.locator("li")
    ok("五分钟后到的传说" in rows.nth(0).inner_text() and "Steve · 说在路上" in rows.nth(0).inner_text() and rows.nth(0).get_attribute("class") is None and "没用上 · Mia" in rows.nth(1).inner_text() and rows.nth(1).get_attribute("class") == "is-out", f"ours: whom each is about and why, and which one the night won't have {rows.all_inner_texts()}")
    pg.evaluate("() => { window.__said = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (s) => { window.__said = s; } } }); }")
    look.locator(".ui-button").click()
    said = lambda: pg.evaluate("window.__said")
    ok(until(lambda: "复制好了" in look.locator(".ui-button").inner_text(), 2000) and "A：老迟到" in said() and "麦霸大王 = King of the Mic（没用上）" in said() and not any(n in said() for n in crew), f"ours: copied, with letters for names {said()!r}")
    pg.wait_for_timeout(300)
    shot(pg, "sup-ours-owner")
    errors([pg])
    pg.context.close()

    # nobody's member: it is there in the settings, says whose it is, and what is free beside it
    pg = phone(browser, "ours-guest", players=PLAYERS[:3])
    sup_ai(pg, 0)
    pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
    pg.wait_for_selector(".aw-front")
    pg.wait_for_timeout(900)
    ok(pg.locator(".ours-pill").count() == 0, "ours: nothing on the front page for whoever can't use it")
    pg.locator(".game-setup").click()
    pg.wait_for_timeout(500)
    row = pg.locator(".set-more", has_text="AI 写你们的奖")
    ok("会员专用" in row.inner_text(), "ours: in the settings it says whose it is")
    row.click()
    ok(until(lambda: pg.locator(".members-ai").count() == 1, 3000) and pg.locator(".members-ai-go").get_attribute("href") == "/member" and "免费的也有" in pg.locator(".ours").inner_text() and pg.locator(".ours-cast").count() == 0, "ours: what it does, the way in, and what is free")
    pg.wait_for_timeout(400)
    shot(pg, "sup-ours-member")
    errors([pg])
    pg.context.close()


def t_superlatives_ours_net(browser):
    """AI 写你们的奖 at a table: the host's phone alone has it; who a title was about comes out on every phone, by itself if nobody asks."""
    crew = ["Steve", "Mia", "Jay"]
    host, guests, _ = seat_table(browser, crew)
    everyone = [host] + guests
    ai = sup_ai(host, None)
    asked = []
    guests[0].on("request", lambda r: asked.append(r.url) if "/api/ai/" in r.url else None)
    start_game(host, everyone, "superlatives")
    ok(until(lambda: host.locator(".ours-pill").count() == 1, 4000) and guests[0].locator(".ours-pill").count() == 0 and not asked, "ours, online: the host's phone alone has it")
    host.wait_for_timeout(500)
    host.locator(".ours-pill").click()
    host.wait_for_selector(".ours-cast")
    host.wait_for_timeout(400)
    for i in range(3):
        host.locator(".ours-ready .chip").nth(i).click()
        host.wait_for_timeout(200)
    host.locator(".ui-sheet-footer .ui-button", has_text="写 10 个奖").click()
    ok(until(lambda: view(host).get("made") == 8, 5000) and not any(zh in json.dumps(view(guests[0]), ensure_ascii=False) for zh, _ in SUP_MADE), "ours, online: eight of them wait at the table, and nobody's phone has them yet")
    host.wait_for_timeout(800)
    host.locator(".ours-foot .ui-button", has_text="开始颁奖").click()
    ok(all(until(lambda g=g: (view(g) or {}).get("phase") == "vote" and view(g)["ours"] == "one", 5000) for g in everyone) and all(view(g)["about"] is None for g in everyone), "ours, online: the first is up, and nobody is told who it is about")
    about = sup_about(ai, view(host)["title"]["zh"], crew)
    wrong = next(n for n in crew if n != about)
    other = next(n for n in crew if n != wrong)
    host.wait_for_timeout(1300)
    ok("当中一个人" in guests[0].locator(".aw-ask").inner_text(), "ours, online: every phone asks who")

    def award(who, instead):
        for g, n in zip(everyone, crew):
            g.locator(".aw-star", has_text=who if n != who else instead).click()
        until(lambda: view(host)["phase"] == "open", 6000)
        host.wait_for_timeout(900)
        sup_btn(by_pid(everyone, view(host)["opener"]), "拆开").click()
        return until(lambda: view(host)["phase"] == "reveal", 9000)

    ok(award(wrong, other) and view(host)["about"] is None, "ours, online: the winner first")
    ok(until(lambda: sup_btn(host, "写的到底是谁？").count() == 1, 3000), "ours, online: the host can ask")
    host.wait_for_timeout(900)
    sup_btn(host, "写的到底是谁？").click()
    ids = {n: me(g) for g, n in zip(everyone, crew)}
    ok(all(until(lambda g=g: view(g)["about"] == ids[about] and g.locator(".aw-flavor.is-told").count() == 1, 3000) for g in everyone), "ours, online: it comes out on every phone at once")
    theirs = everyone[crew.index(about)]
    ok("其实写的是你" in theirs.locator(".aw-flavor.is-told").inner_text() and all(about in g.locator(".aw-flavor.is-told").inner_text() for g in everyone if g is not theirs) and all(g.locator(f'.aw-fan[data-caught][data-who="{ids[about]}"]').count() == 1 for g in everyone), "ours, online: by name, on their own phone as you, and the light is on them")
    shot(theirs, "sup-net-ours-told")
    host.wait_for_timeout(600)
    host.locator(".aw-foot .btn-primary").click()
    ok(until(lambda: theirs.locator(".stamp-layer").count() == 1, 3000) and all(n in host.locator(".stamp-names").inner_text() for n in (wrong, about)), "ours, online: the winner drinks, and so do they")
    clear_stamps(everyone)
    ok(until(lambda: sup_btn(host, "下一个奖").count() == 1 and sup_btn(host, "下一个奖").is_enabled(), 5000), "ours, online: then on")
    sup_btn(host, "下一个奖").click()
    ok(until(lambda: view(host)["phase"] == "vote" and view(host)["round"] == 2 and view(host)["ours"] == "one", 5000), "ours, online: the second")
    host.wait_for_timeout(700)
    # nobody asks: a few seconds, and it is told all the same
    about = sup_about(ai, view(host)["title"]["zh"], crew)
    award(about, next(n for n in crew if n != about))
    ok(until(lambda: view(guests[1])["about"] == ids[about], 9500) and until(lambda: "写的就是" in guests[1].locator(".aw-flavor.is-told").inner_text(), 2000), "ours, online: nobody asked, and it was told by itself")
    errors(everyone)
    for g in everyone:
        g.context.close()


def t_superlatives_small(browser):
    """A small phone and eight people, and one held sideways: everyone is on the stage, whole, nothing to scroll."""
    eight = PLAYERS[:4] + [{"id": f"p{i}", "name": n} for i, n in enumerate(["Lily", "Christopher", "Ann", "欧阳小明"], start=4)]
    for name, w, h in (("small", 360, 640), ("sideways", 740, 360)):
        pg = phone(browser, name, players=eight, w=w, h=h)
        pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
        pg.wait_for_selector(".aw-front")
        pg.wait_for_timeout(900)
        ok(on_screen(pg, ".aw-front .aw-back-name")[0] == 0 and on_screen(pg, ".aw-front")[1] >= 44, f"{name}: before the curtain, all eight in the front row, their names whole {on_screen(pg, '.aw-front .aw-back-name'), on_screen(pg, '.aw-front')}")
        shot(pg, f"sup-{name}-front")
        pg.get_by_role("button", name="开始颁奖").click()
        pg.wait_for_selector(".aw-tags")
        pg.wait_for_timeout(1300)
        cut, least = on_screen(pg, ".aw-star")
        ok(cut == 0, f"{name}: the title and all eight, whole, over the button ({cut} cut off)")
        shot(pg, f"sup-{name}-title")
        sup_btn(pg, "三、二、一，指！").click()
        until(lambda: pg.locator(".aw-ask").count() == 1 and pg.locator(".aw-count").count() == 0, 6000)
        pg.wait_for_timeout(500)
        cut, least = on_screen(pg, ".aw-star")
        ok(cut == 0 and least >= 44, f"{name}: eight to pick from, whole, each at least 44px ({cut} cut off, {least:.0f}px)")
        shot(pg, f"sup-{name}-pick")
        pg.locator(".aw-star", has_text="Christopher").click()
        pg.wait_for_selector(".aw-winner")
        pg.wait_for_timeout(1700)
        # (a fan's button reaches down to the stage's edge: the name on their back is what has to be read)
        ok(on_screen(pg, ".aw-back-name")[0] == 0 and on_screen(pg, ".aw-fan")[1] >= 44, f"{name}: the seven in the front row, their names whole, each at least 44px to tap {on_screen(pg, '.aw-back-name'), on_screen(pg, '.aw-fan')}")
        at = pg.evaluate("""() => { const h = document.querySelector('.ui-game-header').getBoundingClientRect().bottom, m = document.querySelector('.aw-win-mark').getBoundingClientRect(), n = document.querySelector('.aw-win-name').getBoundingClientRect();
          return [m.top >= h - 1, n.left >= 0 && n.right <= innerWidth, scrollY, document.documentElement.scrollWidth <= innerWidth]; }""")
        ok(at == [True, True, 0, True], f"{name}: the winner stands clear of the top bar, the long name whole {at}")
        shot(pg, f"sup-{name}-win")
        errors([pg])
        pg.context.close()


def t_superlatives_online(browser):
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay", "Kev"])
    everyone = [host] + guests
    start_game(host, everyone, "superlatives")
    # the host's setup first: packs and how many awards (the others wait)
    ok(all(until(lambda g=g: (view(g) or {}).get("phase") == "setup") for g in everyone), "online: the host's setup comes first")
    ok(guests[0].locator(".game-setup").count() == 0 and "3 个题库" in guests[0].locator(".aw-foot").inner_text(), "online: the others only read what is picked")
    shot(host, "sup-net-setup")
    host.locator(".game-setup").click()
    host.wait_for_timeout(600)
    host.locator(".ui-sheet").get_by_role("button", name="辣 18+", exact=True).click()
    ok(until(lambda: (view(guests[0]) or {}).get("packs") == ["spicy"], 3000) and "辣 18+" in guests[0].locator(".aw-foot").inner_text(), "online: an 18+ pack the host turns on takes the stage alone, and every phone says so by name")
    host.locator(".ui-sheet").get_by_role("button", name="8", exact=True).click()
    ok(until(lambda: (view(guests[0]) or {}).get("total") == 8, 3000), "online: eight awards")
    host.locator(".ui-sheet").get_by_role("button", name="5", exact=True).click()
    ok(until(lambda: (view(guests[0]) or {}).get("total") == 5, 3000), "online: five after all")
    host.locator(".ui-sheet button", has_text="好了").last.click()
    host.wait_for_timeout(400)
    host.get_by_role("button", name="开始颁奖").click()
    ok(all(until(lambda g=g: (view(g) or {}).get("phase") == "vote") for g in everyone), "online: started, the first ballot")
    host.wait_for_timeout(1500)
    shot(host, "sup-net-vote")
    names = {me(g): g._name for g in everyone}
    jay = me(guests[1])
    ok(host.locator(".aw-star", has_text="你").is_disabled(), "online: nobody votes for themselves")
    worn = {s["name"]: s.get("h") for s in room(host)["seats"]}
    ok(all(host.locator(".aw-star", has_text=n if n != "Steve" else "你").locator(f'.aw-hat[src$="hat-{h}.webp"]').count() == 1 for n, h in worn.items() if h) and any(worn.values()), f"online: everyone is on the stage in the hat they wear at the table {worn}")
    # everyone votes for Jay (Jay votes Mia); the first changes their mind on the way
    host.locator(".aw-star", has_text="Mia").click()
    ok(until(lambda: view(host)["myVote"] == me(guests[0]), 3000) and "Mia" in host.locator(".aw-ask").inner_text(), "online: a vote, and it can still change")
    ok(until(lambda: guests[2].locator(".aw-done").count() == 1, 3000), "online: the others see that Steve has voted, not for whom")
    for g in everyone:
        g.locator(".aw-star", has_text="Mia" if me(g) == jay else "Jay").click()
    ok(all(until(lambda g=g: (view(g) or {}).get("phase") == "open") for g in everyone), "votes in: an envelope on every phone")
    v = view(host)
    opener = by_pid(everyone, v["opener"])
    look = [g for g in everyone if g is not opener]
    ok(opener is not None and all(not view(g)["winners"] for g in look), f"only the presenter ({names[v['opener']]}) holds the winner's name")
    look[0].wait_for_timeout(1300)
    shot(look[0], "sup-net-envelope")
    seen = {}

    def half():
        ok(until(lambda: all(sup_out(g) > 0.2 for g in look), 3000), "the card comes up on every phone as the presenter pulls it")
        ok(all(g.locator(".aw-slip-back").count() == 1 for g in look), "and the others see only its back")
        seen["half"] = True
        shot(look[0], "sup-net-pull")

    sup_pull(opener, half)
    ok(until(lambda: "大声念出来" in opener.locator(".aw-foot").inner_text(), 2000) and "Jay" in opener.locator(".aw-slip").inner_text(), "the presenter has the name first, to read out loud")
    ok("得奖的是" in look[0].locator(".aw-foot").inner_text() and view(look[0])["phase"] == "open" and not view(look[0])["winners"], "...and nobody else has it yet")
    ok(all(until(lambda g=g: (view(g) or {}).get("phase") == "reveal") for g in everyone), "the winner on every phone")
    ok(until(lambda: host.locator(".aw-win-name").inner_text() == "Jay", 3000) and "就是你" in guests[1].locator(".aw-win-name").inner_text(), "Jay, by name; on his own phone: it's you")
    v = view(host)
    ok(v["winners"] == [jay] and v["counts"][jay] == 3, "Jay wins 3 to 1")
    # what one phone throws flies on the others
    host.wait_for_timeout(1300)
    ok(guests[1].locator(".aw-pad").count() == 0 and guests[2].locator(".aw-pad").count() == 1, "the winner doesn't throw, the rest do, anywhere on the screen")
    sup_throw(guests[2], ".aw-pad", 4)
    ok(until(lambda: host.locator(f'.aw-fan[data-who="{me(guests[2])}"] .aw-back-n').count() == 1, 3000), "what Kev throws flies on the host's phone too")
    shot(host, "sup-net-reveal")
    # the host's button calls the winner's stamp; then it moves on
    host.wait_for_timeout(500)
    sup_btn(host, "Jay 喝一口").click()
    ok(until(lambda: guests[1].locator(".stamp-layer").count() == 1, 3000), "the host's button brings Jay's sip")
    clear_stamps(everyone)
    nxt = sup_btn(host, "下一个奖")
    ok(until(lambda: nxt.count() == 1 and nxt.is_enabled(), 4000), "the stamp landed: the host can move on")
    # the winner leaves the table during the reveal: still the winner, by name, on the others' phones
    guests[1].locator(".topbar .ui-hall").click()
    guests[1].wait_for_timeout(400)
    guests[1].locator(".sheet").get_by_role("button", name="回大厅").click()
    # (his seat is his for half a minute: he may be back, engine/room.ts)
    ok(until(lambda: len(room(host)["seats"]) == 3, 36000), "Jay left the table")
    host.wait_for_timeout(500)
    ok(host.locator(".aw-win-name").inner_text() == "Jay" and "?" not in host.locator(".aw-winner").inner_text(), "the stage still names Jay, no question marks")
    everyone = [host, guests[0], guests[2]]
    nxt.click()
    # quickly through the rest
    for r in range(2, 6):
        ok(until(lambda: view(host)["phase"] == "vote" and view(host)["round"] == r, 5000), f"award {r}")
        host.wait_for_timeout(600)  # (a tap still meant for the stage doesn't cast a vote)
        for g in everyone:
            g.locator(".aw-star:not([disabled])").first.click()
        ok(until(lambda: view(host)["phase"] == "open", 5000), f"award {r}: all in")
        host.wait_for_timeout(900)
        o = by_pid(everyone, view(host)["opener"])
        sup_btn(o, "拆开").click()
        ok(until(lambda: view(host)["phase"] == "reveal", 10000), f"award {r}: {o._name} opens it")
        host.wait_for_timeout(900)
        host.locator(".aw-foot .btn-primary").click()
        host.wait_for_timeout(900)
        clear_stamps(everyone)
        until(lambda: host.locator(".aw-foot .btn-primary").is_enabled(), 4000)
        sup_btn(host, "下一个奖" if r < 5 else "全场大合照").click()
    ok(until(lambda: view(host)["phase"] == "ceremony", 5000), "five awards, then the group photo")
    host.wait_for_timeout(3300)
    shot(host, "sup-net-ceremony")
    last = {c.locator(".aw-last-name").inner_text(): c.locator(".aw-last-title").inner_text() for c in host.locator(".aw-last").all()}
    ok(set(last) == {"Steve", "Mia", "Jay", "Kev"} and all(last.values()), f"everyone has a title to go home with, Jay too though he left {last}")
    ok(guests[0].locator(".aw-foot .btn-primary").count() == 1 and "存合照" in guests[0].locator(".aw-foot").inner_text(), "the others can keep the photo")
    poster_check(guests[0], "online", list(last))
    sup_btn(host, "全场干杯").click()
    ok(until(lambda: all(g.locator(".stamp-layer").count() for g in everyone), 4000), "the whole table's toast on every phone")
    clear_stamps(everyone)
    more = sup_btn(host, "再来几个奖")
    ok(until(lambda: more.count() == 1 and more.is_enabled(), 5000), "then the host can go on")
    more.click()
    sup_done(host, "再来 5 个奖")
    ok(until(lambda: view(host)["phase"] == "vote" and view(host)["round"] == 6 and view(host)["total"] == 10, 4000), "five more awards")
    errors(everyone)
    for g in [host] + guests:
        g.context.close()


def t_superlatives_whisper(browser):
    """Paranoia online: the asker alone reads the title, names someone; they drink to see it, or pass."""
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    mia, jay = guests
    everyone = [host] + guests
    start_game(host, everyone, "superlatives")
    ok(until(lambda: (view(host) or {}).get("phase") == "setup"), "paranoia: the setup")
    sup_mode(host, "偷偷问")
    ok(until(lambda: (view(mia) or {}).get("mode") == "whisper", 3000), "paranoia: the host picks it, every phone knows")
    host.get_by_role("button", name="开始颁奖").click()
    ok(all(until(lambda g=g: (view(g) or {}).get("phase") == "ask") for g in everyone), "paranoia: the first title, for the host alone")
    host.wait_for_timeout(1500)
    title = view(host)["title"]["zh"]
    ok(title != "？？？" and "？？？" not in sup_title(host), "paranoia: the asker reads the title")
    ok(view(mia)["title"]["zh"] == "？？？" and "？？？" in sup_title(mia), "paranoia: the others see ？？？")
    ok(mia.locator(".aw-star").count() == 0 and host.locator(".aw-star").count() == 3, "paranoia: only the asker has the names to tap")
    shot(host, "sup-whisper-ask")
    shot(mia, "sup-whisper-ask")
    host.locator(".aw-star", has_text="Mia").click()
    ok(view(host)["phase"] == "ask" and "大声说出来：Mia" in host.locator(".aw-ask").inner_text(), "paranoia: a tap picks the name; saying it out loud comes first")
    sup_btn(host, "说出来了：Mia！").click()
    ok(all(until(lambda g=g: (view(g) or {}).get("phase") == "dare") for g in everyone), "paranoia: Mia is named")
    mia.wait_for_timeout(500)
    ok(sup_btn(mia, "喝一口看题").count() == 1 and sup_btn(jay, "喝一口看题").count() == 0, "paranoia: the one named has the choice, nobody else")
    ok("Mia" in jay.locator(".aw-named").inner_text() and "？？？" in sup_title(jay), "paranoia: Jay hears the name, not the title")
    shot(mia, "sup-whisper-dare")
    shot(jay, "sup-whisper-dare")
    sup_btn(mia, "喝一口看题").click()
    ok(all(until(lambda g=g: (view(g) or {}).get("phase") == "peek") for g in everyone), "paranoia: Mia pays")
    ok(until(lambda: mia.locator(".stamp-layer").count() == 1, 3000) and until(lambda: "Mia" in jay.locator(".stamp-layer").inner_text(), 2000), "paranoia: Mia's sip, and the whole table sees her take it")
    ok("？？？" not in mia.locator(".stamp-layer").inner_text() and title not in mia.locator(".stamp-layer").inner_text(), "paranoia: the stamp doesn't give the title away")
    clear_stamps(everyone)
    ok(view(mia)["title"]["zh"] == title and view(jay)["title"]["zh"] == "？？？" and view(host)["title"]["zh"] == title, "paranoia: now Mia reads it, Jay still doesn't")
    sup_pull(mia)
    ok(until(lambda: re.sub(r"\s+", "", title) in re.sub(r"\s+", "", mia.locator(".aw-slip").inner_text()), 3000), "paranoia: Mia pulls the title out of its envelope")
    mia.wait_for_timeout(500)
    shot(mia, "sup-whisper-peek")
    ok(jay.locator(".aw-env").count() == 0 and "问TA" in jay.locator(".aw-named").inner_text(), "paranoia: Jay can only ask her")
    nxt = sup_btn(host, "下一题")
    ok(until(lambda: nxt.is_enabled(), 3000), "paranoia: the host can move on")
    nxt.click()
    ok(all(until(lambda g=g: (view(g) or {}).get("phase") == "ask" and view(g).get("round") == 2) for g in everyone), "paranoia: round 2")
    ok(view(host)["asker"] == me(mia) and view(host)["title"]["zh"] == "？？？" and view(mia)["title"]["zh"] != "？？？", "paranoia: Mia asks next, and the host no longer reads it")
    mia.wait_for_timeout(500)
    mia.locator(".aw-star", has_text="Jay").click()
    sup_btn(mia, "说出来了：Jay！").click()
    ok(until(lambda: (view(jay) or {}).get("phase") == "dare"), "paranoia: Jay is named")
    sup_btn(jay, "不看").click()
    ok(until(lambda: (view(jay) or {}).get("phase") == "peek" and view(jay)["seen"] is False), "paranoia: Jay passes")
    ok(jay.locator(".stamp-layer").count() == 0 and view(jay)["title"]["zh"] == "？？？" and until(lambda: "不想知道" in host.locator(".aw-named").inner_text(), 2000), "paranoia: no sip, still in the dark, the table hears so")
    shot(host, "sup-whisper-passed")
    # three more quick rounds, then the photo shows every title
    for r in range(3, 6):
        sup_btn(host, "下一题").click()
        ok(until(lambda r=r: (view(host) or {}).get("round") == r and view(host)["phase"] == "ask", 4000), f"paranoia: round {r}")
        asker = by_pid(everyone, view(host)["asker"])
        asker.locator(".aw-star:not([disabled])").first.click()
        asker.locator(".aw-foot .btn-primary").click()
        ok(until(lambda: (view(host) or {}).get("phase") == "dare", 3000), f"paranoia: round {r}: named")
        named = by_pid(everyone, view(host)["named"])
        sup_btn(named, "不看").click()
        ok(until(lambda: (view(host) or {}).get("phase") == "peek", 3000), f"paranoia: round {r}: passed")
    sup_btn(host, "全场大合照").click()
    ok(all(until(lambda g=g: (view(g) or {}).get("phase") == "ceremony") for g in everyone), "paranoia: the group photo")
    jay.wait_for_timeout(3000)
    said = [t["zh"] for won in view(jay)["awards"].values() for t in won]
    ok(len(said) == 5 and "？？？" not in said and "？？？" not in jay.locator(".aw-finale").inner_text(), f"paranoia: every title is out now {said}")
    ok("读心术" not in jay.locator(".aw-finale").inner_text(), "paranoia: no mind reader (nobody voted)")
    shot(jay, "sup-whisper-ceremony")
    clear_stamps(everyone)
    errors(everyone)
    for g in everyone:
        g.context.close()


# ------------------------------------------------------------------ punchline

def tap_answer(pg, slot):
    """A finger on an answer: the two sides (and the final's stripes) lie one over the other, so it goes where that one shows."""
    x, y = pg.evaluate("""slot => {
        const s = document.querySelector('.pn-stage').getBoundingClientRect(), row = document.querySelector(`button.pn-row[data-slot="${slot}"]`);
        if (row) { const r = row.getBoundingClientRect(); return [s.width * 0.3, r.top + r.height / 2]; }
        const wide = !!document.querySelector('.pn-duel.is-wide'), line = document.querySelector('.pn-line').getBoundingClientRect();
        return wide ? [slot ? line.x + 60 : line.x - 60, s.height * 0.35] : [s.width * 0.8, slot ? line.y + 44 : line.y - 44];
    }""", slot)
    pg.mouse.click(x, y)


def write_answers(pg, answers, n=0):
    """Everything this phone has to write, one prompt at a time in the same box."""
    while pg.locator(".pn-chat textarea").count() and pg.locator(".pn-chat textarea").input_value() == "":
        pg.locator(".pn-chat textarea").fill(answers[n % len(answers)])
        pg.locator(".pn-send").click()
        pg.wait_for_timeout(450)
        n += 1
    return n


def t_punchline_single(browser):
    pg = phone(browser, "solo", players=PLAYERS[:3], h=664)
    pg.goto(BASE + "#/g/punchline", wait_until="networkidle")
    if pg.locator(".game-setup").count() == 0:
        pg.get_by_role("button", name="开始").click()
    ok(until(lambda: pg.locator(".game-setup").count() == 1), "what can be chosen is one line above the button")
    pg.wait_for_timeout(700)
    pg.locator(".game-actions .btn-primary").click()
    answers = ["冰箱里住着一只企鹅", "老板说今天放假", "外卖小哥是我前任", "我的猫会说英语", "月亮其实是个灯泡", "恐龙只是想减肥"]
    for i in range(3):
        pg.wait_for_selector(".pn-curtain.is-shut .pn-front-name")
        pg.wait_for_timeout(700)
        if i == 0:
            shot(pg, "pl-pass")
        ok(pg.locator(".pn-chat").count() == 0, "with the curtain shut there is nothing behind it to see")
        pg.locator(".pn-go").click()
        pg.wait_for_selector(".pn-chat textarea")
        ok(pg.evaluate("document.activeElement?.tagName") == "TEXTAREA", "the curtain opens with the keyboard ready")
        pg.wait_for_timeout(900)
        if i == 2:
            # nothing comes: the die throws three stock answers, and one of them goes in at half points
            pg.locator(".pn-send.is-die").click()
            ok(until(lambda: pg.locator(".pn-idea").count() == 3), "the die gives three to pick from")
            pg.locator(".pn-idea").nth(1).click()
            ok("减半" in pg.locator(".pn-out-note").inner_text(), "a stock answer says it scores half")
            pg.locator(".pn-send").click()
            pg.wait_for_timeout(500)
        if i == 0:
            shot(pg, "pl-write")
            pg.locator(".pn-chat textarea").fill(answers[0])
            pg.locator(".pn-chat textarea").press("Enter")
            pg.wait_for_timeout(500)
            pg.locator(".pn-steps button").first.click()
            ok(pg.locator(".pn-chat textarea").input_value() == answers[0], "the first answer can be gone back to")
            pg.locator(".pn-steps button").nth(1).click() if pg.locator(".pn-steps button").nth(1).is_enabled() else pg.locator(".pn-send").click()
            pg.wait_for_timeout(500)
        write_answers(pg, answers, i * 2 + 1)
    ok(until(lambda: pg.locator(".pn-front-host").count() == 1), "all in: the phone goes in the middle")
    pg.locator(".pn-go").click()
    pg.wait_for_selector(".pn-duel")
    ok(until(lambda: pg.locator(".pn-stage").get_attribute("data-lit") == "1", 9000), "the prompt first, then the answers light the screen")
    shot(pg, "pl-present")
    pg.locator(".pn-go").click()
    ok(until(lambda: pg.locator("button.pn-band").count() == 2), "the vote: both answers can be tapped")
    pg.wait_for_timeout(500)
    tap_answer(pg, 1)
    pg.wait_for_timeout(700)
    ok(pg.locator('.pn-votes[data-slot="1"] .pn-glove').count() == 1, "a tap is a hand on that answer")
    tap_answer(pg, 0)
    pg.wait_for_timeout(700)
    ok(pg.locator('.pn-votes[data-slot="0"] .pn-glove').count() == 1 and pg.locator('.pn-votes[data-slot="1"] .pn-glove').count() == 0, "every hand is counted: one more here comes over from there")
    # and by pulling the line between them, all the way over
    grip = pg.locator(".pn-call.is-grip").bounding_box()
    pg.mouse.move(grip["x"] + 20, grip["y"] + 20)
    pg.mouse.down()
    for k in range(1, 9):
        pg.mouse.move(grip["x"] + 20, grip["y"] + 20 - k * 30)
        pg.wait_for_timeout(20)
    pg.mouse.up()
    pg.wait_for_timeout(700)
    ok(pg.locator('.pn-votes[data-slot="1"] .pn-glove').count() == 1, "the line can be pulled to where the hands are")
    shot(pg, "pl-board")
    pg.locator(".pn-go").click()
    ok(until(lambda: pg.locator(".pn-name").count() == 2), "the names come out")
    pg.wait_for_timeout(3000)
    shot(pg, "pl-result")
    ok(pg.locator(".pn-sweep").count() == 0, "one vote is not a sweep (needs two)")
    pg.wait_for_timeout(2600)
    clear_stamps([pg])
    # left in the middle and come back to: the same show, the same scores
    pg.reload(wait_until="networkidle")
    pg.get_by_role("button", name="继续这局").click()
    ok(until(lambda: pg.locator(".pn-duel").count() == 1), "after a reload the game goes on where it was")
    errors([pg])
    pg.context.close()
    punchline_said(browser)


def punchline_said(browser):
    """开口说: no typing. Two at a time say theirs, and the hands go up."""
    pg = phone(browser, "said", players=PLAYERS[:4], h=664)
    pg.goto(BASE + "#/g/punchline", wait_until="networkidle")
    if pg.locator(".game-setup").count() == 0:
        pg.get_by_role("button", name="开始").click()
    pg.wait_for_selector(".game-setup")
    pg.wait_for_timeout(700)
    pg.locator(".game-setup").click()
    pg.get_by_role("button", name="开口说").click()
    pg.locator(".game-setup-done button").click()
    pg.wait_for_timeout(500)
    ok("开口说" in pg.locator(".game-setup").inner_text(), "the setup line says it is spoken")
    pg.locator(".game-actions .btn-primary").click()
    ok(until(lambda: pg.locator(".pn-front-round.is-alone").count() == 1), "nobody is handed the phone: the round's name, and the show")
    pg.wait_for_timeout(600)
    pg.locator(".pn-go").click()
    ok(until(lambda: pg.locator(".pn-turn-clock").count() == 1, 9000), "once the prompt is read, whoever is first has fifteen seconds")
    first = pg.locator('.pn-say[data-slot="0"] .pn-sr').inner_text()
    ok(first in [p["name"] for p in PLAYERS[:4]] and first in pg.locator(".pn-call.is-how").inner_text(), "their name has the whole screen")
    pg.wait_for_timeout(700)
    shot(pg, "pl-said-turn")
    pg.locator(".pn-go").last.click()
    ok(until(lambda: pg.locator('.pn-votes[data-slot="1"] .pn-turn-clock').count() == 1), "then the other one's turn")
    pg.locator(".pn-go.is-die").click()
    ok(until(lambda: "念出来" in pg.locator(".pn-call.is-how").inner_text()), "nothing comes to mind: the die gives a line to read out")
    ok(pg.locator(".pn-go.is-die").count() == 0, "once")
    pg.locator(".pn-go").last.click()
    ok(until(lambda: pg.locator("button.pn-band").count() == 2), "then the hands")
    pg.wait_for_timeout(1500)
    for _ in range(2):
        tap_answer(pg, 0)
        pg.wait_for_timeout(300)
    pg.locator(".pn-go").last.click()
    ok(until(lambda: pg.locator(".pn-sweep").count() == 1), "every hand for one of them: a punchline")
    ok(pg.locator('.pn-say[data-slot="0"] .pn-sr').inner_text() == first, "it is still their name up there")
    pg.wait_for_timeout(5200)
    clear_stamps([pg])
    # left in the middle and come back to
    pg.locator(".pn-go").last.click()
    pg.wait_for_timeout(500)
    pg.reload(wait_until="networkidle")
    pg.get_by_role("button", name="继续这局").click()
    ok(until(lambda: pg.locator(".pn-turn-clock").count() == 1, 9000), "after a reload it is still said, not written")
    errors([pg])
    pg.context.close()


def t_punchline_online(browser):
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_game(host, everyone, "punchline")
    for g in everyone:
        g.wait_for_selector(".pn-chat textarea", timeout=8000)
    shot(host, "pl-net-write")
    answers = ["我的手机先睡了", "Wi-Fi 叫 别偷了", "外星人要求退货", "冰箱在开会", "猫已读不回", "老板也想辞职"]
    n = 0
    for g in everyone:
        ok(g.locator(".pn-chat textarea").count() == 1, f"{g._name}: one box at a time")
        n = write_answers(g, answers, n)
        if g is not everyone[-1]:  # (the last one's answers end the writing)
            ok(until(lambda: g.locator(".pn-writer").count() == 3), f"{g._name}: both sent, and who is still writing")
            ok(all(x["done"] for x in view(g)["mine"]), f"{g._name}: the room has both")
    ok(until(lambda: view(host)["phase"] == "vote", 25000), "all answers in: read out, then voting starts")
    host.wait_for_timeout(500)
    voter = next(g for g in everyone if view(g)["match"]["canVote"])
    ok(voter.locator(".pn-stage.is-phone").count() == 1, "no TV in the room: every phone plays the show")
    voter.wait_for_timeout(400)
    shot(voter, "pl-net-vote")
    tap_answer(voter, 0)
    ok(until(lambda: view(host)["phase"] == "result"), "the only voter voted: result")
    host.wait_for_timeout(1200)
    shot(host, "pl-net-result")
    v = view(host)
    ok(v["match"]["answers"][0]["votes"] == 1 and v["match"]["answers"][1]["votes"] == 0, "one vote counted, on the answer that was tapped")
    clear_stamps(everyone)
    host.get_by_role("button", name="下一题").click()
    ok(until(lambda: view(host)["phase"] in ("present", "vote", "result") and view(host)["match"]["n"] == 2), "next matchup")
    # on to the end, the host pressing on, and then once more from the start
    for _ in range(90):
        v = view(host)
        if v["phase"] == "end":
            break
        if v["phase"] == "write":
            host.wait_for_timeout(3800)
            for g in everyone:
                n = write_answers(g, answers, n)
            until(lambda: view(host)["phase"] != "write")
        else:
            clear_stamps(everyone)
            host.wait_for_timeout(650)
            if view(host)["phase"] == v["phase"] and host.locator(".pn-foot .host-btn").count():
                host.locator(".pn-foot .host-btn").first.click()
            host.wait_for_timeout(200)
    ok(view(host)["phase"] == "end", "three rounds, to the prizes")
    host.wait_for_timeout(13800)
    clear_stamps(everyone)
    host.get_by_role("button", name="再来一局").click()
    ok(until(lambda: view(host)["phase"] == "write" and view(host)["round"] == 1), "the host plays again")
    host.wait_for_timeout(3900)
    for g in everyone:
        ok(until(lambda: g.locator(".pn-chat textarea").count() == 1), f"{g._name}: new prompts to answer, though the last game had a first and a second one too")
        n = write_answers(g, answers, n)
    ok(until(lambda: view(host)["phase"] == "present"), "and with everyone's in, the show starts")
    errors(everyone)
    for g in everyone:
        g.context.close()
    punchline_table_said(browser)


def punchline_table_said(browser):
    """开口说 at an online table: the host picks it, the stage goes round, the votes come in on the phones."""
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_game(host, everyone, "punchline")
    ok(until(lambda: host.locator(".pn-how").count() == 1) and guests[0].locator(".pn-how").count() == 0, "how the table plays it is the host's to change")
    host.wait_for_timeout(3900)
    host.locator(".pn-how").click()
    sheet = host.get_by_role("dialog", name="这局怎么玩")
    host.wait_for_timeout(500)
    sheet.get_by_role("button", name="开口说").click()
    sheet.get_by_role("button", name="两轮").click()
    sheet.get_by_role("button", name="就这么玩").click()
    ok(until(lambda: view(host)["how"]["say"] and view(host)["rounds"] == 2), "said out loud, two rounds")
    ok(until(lambda: view(host)["phase"] == "present", 8000), "nobody writes: the round's name, then the show")
    ok(all(g.locator(".pn-chat").count() == 0 for g in everyone), "no phone asks for an answer")
    by_id = {me(g): g for g in everyone}
    for turn in range(2):
        up = by_id[view(host)["match"]["answers"][turn]["by"]]
        ok(until(lambda: up.locator(".pn-foot .pn-go:not(.is-die)").count() == 1), f"{up._name} is up, and says when it's done")
        ok(all(g.locator(".pn-foot .pn-go").count() == 0 for g in everyone if g is not up), "nobody else can")
        if turn:
            up.locator(".pn-go.is-die").click()
            ok(until(lambda: view(host)["match"]["answers"][1]["safety"]) and until(lambda: up.locator(".pn-go.is-die").count() == 0), "nothing comes to mind: one line off the die")
        shot(up, f"pl-net-say-{turn}")
        up.locator(".pn-foot .pn-go").last.click()
        if not turn:
            ok(until(lambda: view(host)["match"]["turn"] == 1), "the next one's turn")
    ok(until(lambda: view(host)["phase"] == "vote"), "both have said theirs: the vote")
    voter = next(g for g in everyone if view(g)["match"]["canVote"])
    voter.wait_for_timeout(700)
    tap_answer(voter, 1)
    ok(until(lambda: view(host)["phase"] == "result"), "the only voter voted: result")
    ok(view(host)["match"]["answers"][1]["votes"] == 1, "for whoever they tapped")
    errors(everyone)
    for g in everyone:
        g.context.close()


# ------------------------------------------------------------------ post-it

def t_postit_single(browser):
    pg = phone(browser, "solo", players=PLAYERS[:2])
    pg.goto(BASE + "#/g/postit", wait_until="networkidle")
    pg.wait_for_selector(".pi-shelf")
    pads = pg.locator(".pi-shelf-slot")
    pads.nth(1).click()
    ok(until(lambda: pads.nth(1).get_attribute("aria-checked") == "true"), "a tap on the next pad picks it")
    pg.get_by_role("radio", name="派对").click()
    ok(until(lambda: "有点辣" in (pg.locator(".pi-shelf-slot[aria-checked=true]").get_attribute("aria-label") or "")), "the party shelf starts with its first deck")
    pg.locator(".pi-ways-more").click()
    pg.get_by_role("button", name="45 秒").click()
    pg.get_by_role("button", name="好了").click()
    pg.wait_for_timeout(500)
    shot(pg, "pi-setup")
    pg.get_by_role("button", name="开始", exact=True).click()
    pg.wait_for_selector(".pass-curtain")
    shot(pg, "pi-ready")
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".heads-start", timeout=8000)
    shot(pg, "pi-raise")
    # (no motion sensor here: a tap starts the count, and taps stand in for the head)
    pg.locator(".heads-start").click()
    pg.wait_for_selector(".heads-stage.is-play", timeout=8000)
    pg.wait_for_timeout(400)
    shot(pg, "pi-word")
    words = []
    for zone in (".heads-ok", ".heads-ok", ".heads-pass"):
        words.append(pg.locator(".heads-pad").get_attribute("aria-label"))
        pg.locator(zone).click()
        pg.wait_for_timeout(700)
    ok(len(set(words)) == 3, "every sheet has a word of its own")
    ok(pg.locator(".heads-score").inner_text().strip().endswith("2"), "two right on the tap fallback (the lower half), one pass (the upper half)")
    pg.get_by_role("button", name="暂停").click()
    ok(pg.locator(".heads-paused").is_visible(), "paused")
    left = int(pg.locator(".heads-time").inner_text())
    pg.wait_for_timeout(1500)
    pg.get_by_role("button", name="继续").click()
    pg.wait_for_timeout(300)
    ok(int(pg.locator(".heads-time").inner_text()) >= left - 1, "the clock waited")
    pg.get_by_role("button", name="暂停").click()
    # (Chrome on Android lays the page out wider when anything sticks out of it, if only for a moment)
    pg.evaluate("() => { window.__wide = 0; const look = () => { window.__wide = Math.max(window.__wide, innerWidth, document.documentElement.scrollWidth); requestAnimationFrame(look); }; look(); }")
    pg.get_by_role("button", name="这轮到这儿").click()
    pg.wait_for_selector(".pi-haul", timeout=8000)
    pg.wait_for_timeout(1500)
    shot(pg, "pi-done")
    ok(pg.evaluate("() => window.__wide") == pg.viewport_size["width"], "the notes fly in and the page stays as wide as the phone")
    notes = pg.locator(".pi-haul-note")
    ok(notes.count() == 4 and pg.locator(".pi-haul-note.is-ok").count() == 2, "four notes on the wall: two right, one passed, and the one it ended on")
    notes.nth(2).click()
    ok(pg.locator(".pi-haul-title strong").inner_text() == "3", "a tap puts a note right")
    errors([pg])
    pg.context.close()


def t_postit_phone(browser):
    """What only a real iPhone gets: the site's cards about turning it and about its toolbar (they stay away from a browser that a script drives), and the tick under a finger."""
    ctx = browser.new_context(
        viewport={"width": 402, "height": 700}, screen={"width": 402, "height": 874}, device_scale_factor=2, has_touch=True, is_mobile=True,
        user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1",
    )
    pg = ctx.new_page()
    slow.ease(pg)
    settings = {"lang": "zh", "sound": True, "music": False, "customPenalty": "", "players": PLAYERS[:2]}
    # (and an iPhone's rule for sound: none until something has been tapped, and a swipe is no tap)
    pg.add_init_script("""(() => {
      let tapped = false;
      addEventListener("click", () => void (tapped = true), true);
      const c = BaseAudioContext.prototype, its = (k) => Object.getOwnPropertyDescriptor(c, k).get, [state, time] = [its("state"), its("currentTime")], { resume } = AudioContext.prototype;
      const may = (x) => tapped || x instanceof OfflineAudioContext;
      Object.defineProperty(c, "state", { configurable: true, get() { return may(this) ? state.call(this) : "suspended"; } });
      Object.defineProperty(c, "currentTime", { configurable: true, get() { return may(this) ? time.call(this) : 0; } });
      AudioContext.prototype.resume = function () { return tapped ? resume.call(this) : new Promise(() => {}); };
    })()""")
    pg.add_init_script("Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); Object.defineProperty(HTMLInputElement.prototype, 'switch', { value: false, writable: true, configurable: true }); localStorage.setItem('lazysusan.settings.v1', %s);" % json.dumps(json.dumps(settings)))
    pg._errs, pg._name = [], "iphone"
    # (how much of the least covered of these buttons its tick lies over, in hundredths)
    ticks = lambda sel: pg.evaluate("(sel) => Math.min(...[...document.querySelectorAll(sel)].map((b) => { const l = b.querySelector('label:has([switch])'); if (!l) return 0; const r = b.getBoundingClientRect(), q = l.getBoundingClientRect(); return Math.round((100 * q.width * q.height) / (r.width * r.height)); }))", sel)
    pg.on("pageerror", lambda e: pg._errs.append(str(e)) if "ViewTransition" not in str(e) else None)
    card = lambda: pg.locator(".ui-hint").count() > 0 and pg.locator(".ui-hint").is_visible()

    def taller():
        """By how much the page is taller than the glass, in the windows iPhones have with Safari's bars there: a few points, and it wobbles under a thumb."""
        most = 0
        for w, h in ((375, 553), (390, 664), (402, 700)):
            pg.set_viewport_size({"width": w, "height": h})
            pg.wait_for_timeout(400)
            most = max(most, pg.evaluate("() => document.scrollingElement.scrollHeight - innerHeight"))
        return most

    pg.goto(BASE + "#/g/postit", wait_until="networkidle")
    pg.wait_for_selector(".pi-shelf")
    # (the built site puts the shared party.css last, vite's own server puts it first: here as people get it)
    pg.evaluate("() => { const s = [...document.querySelectorAll('style[data-vite-dev-id]')].find((e) => e.dataset.viteDevId.endsWith('/styles/party.css')); s && document.head.append(s) }")
    pg.wait_for_timeout(2300)
    ok(not card(), "nobody is told to turn a phone that goes up on a forehead anyway")
    ok(taller() == 0, "the shelf stands still under a thumb: it is no taller than the glass")
    # the first thing anybody does: a swipe along the shelf, before anything has been tapped
    tabs = lambda: pg.evaluate("() => Math.round(document.querySelector('.pi-shelf-tabs').getBoundingClientRect().top)")
    stood, chosen = tabs(), pg.locator(".pi-shelf-slot[aria-checked=true]").get_attribute("aria-label")
    box, hand = pg.locator(".pi-shelf-track").bounding_box(), ctx.new_cdp_session(pg)
    at = lambda k: [{"x": box["x"] + box["width"] / 2 + 60 - 15 * k, "y": box["y"] + box["height"] / 2}]
    hand.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": at(0)})
    for k in range(1, 11):
        pg.wait_for_timeout(20)
        hand.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": at(k)})
    hand.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    ok(until(lambda: pg.locator(".pi-shelf-slot[aria-checked=true]").get_attribute("aria-label") != chosen), "a swipe goes on to another pad")
    pg.wait_for_timeout(900)
    ok(tabs() == stood and taller() == 0, "and a first swipe that brings no sound yet pushes nothing about")
    ok(ticks(".pi-shelf-tabs button") > 95, "the whole of a tab ticks under the finger, not only its words")
    # a long way along the shelf, and turned before it gets there
    middle = "() => { const t = document.querySelector('.pi-shelf-track').getBoundingClientRect(); const at = document.elementFromPoint(t.left + t.width / 2, t.top + t.height / 2).closest('.pi-shelf-slot'); return at && at.getAttribute('aria-checked') === 'true' && at.getAttribute('aria-label'); }"
    pg.get_by_role("radio", name="世界").click()
    ok(until(lambda: "温哥华" in (pg.evaluate(middle) or "")), "the pad that was asked for stands in the middle, however far it was")
    pg.evaluate("() => document.querySelector('.pi-shelf-tabs [role=radio]').click()")
    pg.set_viewport_size({"width": 750, "height": 340})
    pg.wait_for_timeout(900)
    first = pg.locator(".pi-shelf-slot").first.get_attribute("aria-label")
    ok(until(lambda: pg.evaluate(middle) == first), "and when the phone is turned on the way, too")
    pg.wait_for_timeout(1500)
    if card():
        pg.get_by_role("button", name="知道了").click()
    pg.set_viewport_size({"width": 402, "height": 700})
    pg.evaluate("() => sessionStorage.removeItem('changle.hint.toolbar.seen')")
    pg.get_by_role("button", name="开始", exact=True).click()
    pg.wait_for_selector(".pass-curtain")
    pg.wait_for_timeout(600)
    ok(taller() == 0, "and so does whose turn it is")
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".heads-start", timeout=8000)
    pg.set_viewport_size({"width": 750, "height": 340})
    pg.wait_for_timeout(300)
    pg.locator(".heads-start").click()
    pg.wait_for_selector(".heads-stage.is-play", timeout=9000)
    pg.wait_for_timeout(1900)
    ok(pg.locator(".ui-hint").count() == 1 and not card(), "on a forehead, nothing of the site's stands over the word")
    pg.keyboard.press("ArrowDown")
    pg.wait_for_timeout(500)
    pg.get_by_role("button", name="暂停").click()
    ok(ticks(".heads-paused .ui-button") > 95, "and the whole of a button")
    pg.get_by_role("button", name="这轮到这儿").click()
    pg.wait_for_selector(".pi-haul", timeout=8000)
    pg.wait_for_timeout(600)
    ok(not card(), "nor over the notes afterwards")
    shot(pg, "pi-iphone")
    # face to face the phone is passed twice and then lies between them, turned by lying there more often than not
    pg.set_viewport_size({"width": 402, "height": 700})
    pg.evaluate("() => sessionStorage.removeItem('changle.hint.toolbar.seen')")
    pg.reload(wait_until="networkidle")
    pg.get_by_role("button", name="重新开始").click()
    pg.get_by_role("radio", name="面对面").click()
    pg.get_by_role("button", name="开始", exact=True).click()
    for n in range(2):
        pad = pg.locator(".pi-peek-pad")
        pad.wait_for()
        pg.wait_for_timeout(700)
        n or ok(taller() == 0, "a look at the other's word is no taller than the glass either")
        pad.focus()
        pg.keyboard.down(" ")
        pg.wait_for_timeout(500)
        pg.keyboard.up(" ")
        pg.locator(".game-actions .btn-primary:enabled").click()
    pg.wait_for_selector(".pi-board")
    pg.set_viewport_size({"width": 750, "height": 340})
    pg.wait_for_timeout(2300)
    ok(pg.locator(".ui-hint").count() == 1 and not card(), "nothing of the site's lies on the table between them")
    ok(ticks(".pi-say") > 95 and ticks(".pi-got") > 95 and ticks(".pi-band-more") > 95, "and there, too, the whole of a button ticks")
    errors([pg])
    ctx.close()


def t_postit_film(browser):
    """回放: the turn filmed by the phone's own camera (a made-up one here), watched back, kept, let go."""
    b = browser.browser_type.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"])
    try:
        pg = phone(b, "film", players=PLAYERS[:2])
        # (every camera and microphone that is opened, so it can be seen that they are shut again)
        pg.add_init_script("window.__tracks = []; const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async (c) => { const s = await g(c); window.__tracks.push(...s.getTracks()); return s; };")
        live = lambda: pg.evaluate("() => window.__tracks.filter((t) => t.readyState === 'live').length")
        pg.goto(BASE + "#/g/postit", wait_until="networkidle")
        pg.get_by_role("button", name="开始", exact=True).click()
        pg.wait_for_selector(".pi-film-switch")
        ok(pg.locator(".pi-film-switch [aria-pressed=true]").count() == 0 and live() == 0, "nobody is filmed until somebody says so")
        pg.locator(".pi-film-switch button").click()
        ok(until(lambda: pg.locator(".pi-film-switch [aria-pressed=true]").count() == 1) and live() == 0, "allowed, and the camera is off until the phone goes up")
        pg.get_by_role("button", name="准备好了", exact=True).click()
        def turn(keys):
            pg.locator(".heads-start").click()
            pg.wait_for_selector(".heads-stage.is-play", timeout=9000)
            ok(until(lambda: pg.locator(".heads-rec").count() == 1), "the phone tells whoever it films")
            pg.wait_for_timeout(900)
            for key in keys:
                pg.keyboard.press(key)
                pg.wait_for_timeout(700)
            pg.keyboard.press(" ")
            pg.get_by_role("button", name="这轮到这儿").click()
            pg.wait_for_selector(".pi-haul", timeout=8000)
            ok(until(lambda: pg.locator(".pi-film:not(.is-coming)").count() == 1), "the film is on the wall")

        turn(("ArrowDown", "ArrowUp", "ArrowDown"))
        ok(live() == 0, "and the camera is off")
        pg.locator(".pi-film").click()
        pg.wait_for_selector(".pi-replay")
        ok(pg.locator(".pi-replay-words li").count() == 4 and pg.locator(".pi-replay-bar > i.is-ok").count() == 2, "a piece of the bar and a note for every word")
        pg.wait_for_timeout(900)
        shot(pg, "pi-replay")
        pg.get_by_role("button", name="存视频").click()
        pg.wait_for_selector(".pi-replay-foot button:has-text('保存到这台设备')", timeout=90000)
        ok("原片" not in pg.locator(".pi-replay-foot p").inner_text(), "the words are written into it")
        with pg.expect_download() as d:
            pg.get_by_role("button", name="保存到这台设备").click()
        head = open(d.value.path(), "rb").read(12)
        ok(d.value.suggested_filename.endswith(".mp4") and head[4:8] == b"ftyp", "and it is kept as an MP4")
        pg.get_by_role("button", name="删掉").click()
        pg.get_by_role("button", name="真的删掉").click()
        ok(until(lambda: pg.locator(".pi-replay, .pi-film").count() == 0), "let go of, it is gone")
        # the other one's turn: at the end there is one film left to watch
        pg.get_by_role("button", name="下一位").click()
        pg.get_by_role("button", name="准备好了", exact=True).click()
        turn(("ArrowDown",))
        pg.get_by_role("button", name="看谁猜得最多").click()
        pg.wait_for_selector(".pi-share.is-in", timeout=9000)
        pg.wait_for_timeout(2700)
        for b_ in pg.locator(".stamp-layer button").all()[-1:]:
            b_.click()
        pg.locator(".pi-film-all").click()
        ok(until(lambda: pg.locator(".pi-replay h2").count() == 1) and PLAYERS[1]["name"] in pg.locator(".pi-replay h2").inner_text(), "at the end, everybody's films that are left")
        pg.keyboard.press("Escape")
        # another round clears them, and nothing opens by itself when there is a new one
        pg.get_by_role("button", name="再来一轮").click()
        pg.get_by_role("button", name="准备好了", exact=True).click()
        turn(("ArrowDown",))
        pg.wait_for_timeout(400)
        ok(pg.locator(".pi-replay").count() == 0, "a new film waits to be opened")
        # somebody who doesn't wait for the camera: the turn takes it as it opens
        fast = phone(b, "film-fast", players=PLAYERS[:1])
        fast.goto(BASE + "#/g/postit", wait_until="networkidle")
        fast.get_by_role("button", name="开始", exact=True).click()
        fast.locator(".pi-film-switch button").click()
        fast.get_by_role("button", name="准备好了", exact=True).click()
        fast.locator(".heads-start").click()
        fast.wait_for_selector(".heads-stage.is-play", timeout=9000)
        fast.wait_for_timeout(1800)
        fast.keyboard.press(" ")
        fast.get_by_role("button", name="这轮到这儿").click()
        ok(until(lambda: fast.locator(".pi-film:not(.is-coming)").count() == 1, 9000), "and a turn that doesn't wait for the camera is filmed too")
        errors([pg, fast])
        fast.context.close()
        pg.context.close()
    finally:
        b.close()


def t_postit_nye(browser):
    """New Year's Eve has a deck of its own: the first on the shelf that night and past midnight, and not before Christmas is over."""
    for now, first in (("2026-12-31T21:00:00", "跨年"), ("2027-01-01T01:00:00", "跨年"), ("2026-12-24T21:00:00", "圣诞")):
        pg = phone(browser, "nye", players=PLAYERS[:2])
        pg.goto(f"{BASE}?now={now}#/g/postit", wait_until="networkidle")
        pg.wait_for_selector(".pi-shelf")
        on = until(lambda: pg.locator(".pi-shelf-slot[aria-checked=true]").get_attribute("aria-label")) or ""
        toy = pg.locator(".pi-shelf-slot[aria-checked=true] .pi-shelf-figure").evaluate("(i) => i.decode().then(() => i.naturalWidth > 0, () => false)")
        ok(on.startswith(first) and toy, f"{now[:10]}: {on} first, with its toy")
        errors([pg])
        pg.context.close()


PI_MIDDLE = "() => { const t = document.querySelector('.pi-shelf-track').getBoundingClientRect(); return document.elementFromPoint(t.left + t.width / 2, t.top + t.height / 2).closest('.pi-shelf-slot')?.getAttribute('aria-label') ?? ''; }"


def t_postit_mime(browser):
    """只比划: sides, whose people may only act it out. Three passes a turn, and a stamp for whoever talks."""
    pg = phone(browser, "mime", players=PLAYERS[:4])
    pg.goto(BASE + "#/g/postit", wait_until="networkidle")
    pg.wait_for_selector(".pi-shelf")
    pg.get_by_role("radio", name="只比划").click()
    ok(until(lambda: "动作表演" in pg.evaluate(PI_MIDDLE)), "the shelf goes to the deck this is best with, as nobody has picked one")
    pg.get_by_role("button", name="开始", exact=True).click()
    pg.wait_for_selector(".pi-camps")
    who = lambda: [c.locator(".pi-camp-one").all_inner_texts() for c in pg.locator(".pi-camp").all()]
    at = who()
    ok([len(x) for x in at] == [2, 2], "four people make two sides")
    pg.locator(".pi-camp").first.locator(".pi-camp-one").first.click()
    ok(until(lambda: [len(x) for x in who()] == [1, 3]), "a tap takes somebody over to the other side")
    pg.locator(".pi-camp").nth(1).locator(".pi-camp-one").last.click()
    ok(until(lambda: [len(x) for x in who()] == [2, 2]), "and back")
    pg.get_by_role("button", name="打乱").click()
    pg.wait_for_timeout(300)
    ok(sorted(sum(who(), [])) == sorted(sum(at, [])), "shuffled, and nobody is lost")
    shot(pg, "pi-sides")
    sides = who()
    pg.get_by_role("button", name="就这么分").click()
    pg.wait_for_selector(".pi-hand")
    ok("粉队派出" in pg.locator(".pi-hand").inner_text() and pg.locator(".pi-hand .pass-name").inner_text() in sides[0][0], "a side sends one of its own up")
    ok("只能比划" in pg.locator(".pi-hush").inner_text(), "and is told that acting is all they may do")
    pg.get_by_role("button", name="准备好了").click()
    pg.locator(".heads-start").click()
    pg.wait_for_selector(".heads-stage.is-play", timeout=9000)
    pg.wait_for_timeout(500)
    word = lambda: pg.locator(".heads-pad").get_attribute("aria-label")
    score = lambda: pg.locator(".heads-score > span").last.inner_text()
    left = lambda: pg.locator(".heads-passes svg:not(.is-used)").count()

    def does(key):
        was = word()
        pg.keyboard.press(key)
        pg.wait_for_timeout(560)
        return word() != was

    ok(does("ArrowDown") and score() == "1" and left() == 3, "one right, three passes")
    ok(does("ArrowUp") and does("ArrowUp") and does("ArrowUp") and left() == 0, "three passes, and they are gone")
    ok(not does("ArrowUp") and pg.locator(".heads-nope").count() == 1 and score() == "1", "a fourth one is no pass: the word stays on")
    was = word()
    pg.locator(".heads-foul").click()
    pg.keyboard.press("ArrowDown")
    pg.wait_for_timeout(120)
    ok(word() == was and score() == "1", "somebody talked: the word is stamped, and can't be got any more")
    ok(until(lambda: word() != was) and score() == "1", "then it's off, and counts for nothing")
    ok(does("ArrowDown") and score() == "2", "the next one counts again")
    shot(pg, "pi-mime")
    pg.locator(".heads-icon").click()
    pg.get_by_role("button", name="这轮到这儿").click()
    pg.wait_for_selector(".pi-haul", timeout=8000)
    pg.wait_for_timeout(1700)
    ok(pg.locator(".pi-haul-note").count() == 7 and pg.locator(".pi-haul-note.is-ok").count() == 2 and pg.locator(".pi-haul-foul").count() == 1, "on the wall: two right, three passed, the one it ended on, and the void one says why")
    pg.get_by_role("button", name="下一队：蓝队").click()
    pg.wait_for_selector(".pi-hand")
    ok("蓝队派出" in pg.locator(".pi-hand").inner_text(), "then the other side")
    pg.get_by_role("button", name="准备好了").click()
    pg.locator(".heads-start").click()
    pg.wait_for_selector(".heads-stage.is-play", timeout=9000)
    pg.wait_for_timeout(500)
    ok(left() == 3 and does("ArrowDown"), "with three passes of its own")
    pg.locator(".heads-icon").click()
    pg.get_by_role("button", name="这轮到这儿").click()
    pg.wait_for_selector(".pi-haul", timeout=8000)
    pg.get_by_role("button", name="看哪队猜得最多").click()
    pg.wait_for_selector(".pi-share.is-in", timeout=15000)
    ok([x.strip() for x in pg.locator(".pi-podium-name").all_inner_texts()] == ["粉队", "蓝队"] and "粉队" in pg.locator(".pi-podium > .is-top").inner_text(), "two piles, a side each, and the taller one has won")
    pg.wait_for_selector(".stamp-layer", timeout=6000)
    ok("蓝队" in pg.locator(".stamp-layer").inner_text(), "the penalty is the side's")
    clear_stamps([pg], wait=False)
    pg.get_by_role("button", name="再来一轮").click()
    pg.wait_for_selector(".pi-hand")
    ok(pg.locator(".pi-hand .pass-name").inner_text() in sides[0][1], "one more round, and somebody else goes up for them")
    # a table that hasn't said its names plays in colours
    errors([pg])
    pg.context.close()
    pg = phone(browser, "colours", lang="en")
    pg.goto(BASE + "#/g/postit", wait_until="networkidle")
    pg.wait_for_selector(".pi-shelf")
    pg.get_by_role("radio", name="Charades").click()
    pg.get_by_role("button", name="Start", exact=True).click()
    pg.wait_for_selector(".pi-hand")
    ok("Pink" in pg.locator(".pi-hand").inner_text(), "nobody's name given: the sides are colours, and there is nobody to share out")
    errors([pg])
    pg.context.close()


# A phone in a hand: which way its screen looks (yaw, 0 away from whoever holds it, 180 at them) and how far up, in degrees,
# and what its sensors say of that. window.__hand(yaw, up, ms) moves it there.
PI_HAND = """(() => {
  for (const E of [window.DeviceOrientationEvent, window.DeviceMotionEvent]) if (E && E.requestPermission) E.requestPermission = async () => "granted";
  const R = Math.PI / 180, at = { yaw: 180, up: 45 };
  const says = (yaw, up) => {
    // (held upright: beta is all there is to its tilt, and gamma nothing, on both sides of straight up)
    return [((yaw + 540) % 360) - 180, 90 - up, 0];
  };
  window.__hand = (yaw, up, ms) => new Promise((done) => {
    const was = { ...at }, t0 = performance.now();
    const go = () => {
      const t = Math.min(1, (performance.now() - t0) / ms), e = t * t * (3 - 2 * t);
      at.yaw = was.yaw + (yaw - was.yaw) * e;
      at.up = was.up + (up - was.up) * e;
      t < 1 ? setTimeout(go, 12) : done();
    };
    go();
  });
  setInterval(() => {
    const k = 0.5 * Math.sin(performance.now() / 40), [alpha, beta, gamma] = says(at.yaw + k, at.up + k);
    dispatchEvent(new DeviceOrientationEvent("deviceorientation", { alpha, beta, gamma }));
  }, 16);
})()"""


def t_postit_two(browser):
    """面对面 with a phone each: a code from one to the other, a word on each forehead, covered before whoever wears it can read it."""
    host, guest = phone(browser, "two", players=PLAYERS[:2]), phone(browser, "two-other")
    for pg in (host, guest):
        pg.add_init_script(PI_HAND)
    up = lambda pg: pg.evaluate("() => window.__hand(0, 2, 500)")
    down = lambda pg: pg.evaluate("() => window.__hand(180, 45, 500)")
    word = lambda pg: pg.locator(".heads-pad").get_attribute("aria-label")
    at = lambda pg, step: pg.locator(f".pi-worn.is-{step}").count() == 1

    host.goto(BASE + "#/g/postit", wait_until="networkidle")
    host.get_by_role("radio", name="面对面").click()
    host.locator(".pi-ways-more").click()
    host.get_by_role("button", name="2 部", exact=True).click()
    host.get_by_role("button", name="好了", exact=True).click()
    ok(until(lambda: "2 部" in host.locator(".pi-ways-more").inner_text()), "a phone each: it says so beside the ways to play")
    until(lambda: host.locator(".sheet-backdrop").count() == 0)
    host.get_by_role("button", name="开始", exact=True).click()
    host.wait_for_selector(".pi-code-note svg")
    link = host.locator(".pi-code-note").get_attribute("data-link")
    ok(len(link) < 90 and "#vs=people." in link, "a code with little in it, and what is in it after the #")
    shot(host, "pi-code")
    guest.goto(BASE.rstrip("/") + "/" + link.split("/", 3)[3], wait_until="networkidle")
    ok(until(lambda: "人物角色" in guest.locator(".pi-hand").inner_text()) and "#" not in guest.url, "the phone that scanned it is in: it knows what kind of word it will be")
    guest.get_by_role("button", name="准备好了").click()
    guest.wait_for_selector(".pi-worn.is-raise")
    guest.evaluate("() => window.__hand(176, 6, 300)")
    guest.wait_for_timeout(1500)
    guest.locator(".heads-pad").click(force=True)
    guest.wait_for_timeout(300)
    ok(at(guest, "raise"), "held up straight to be read, it waits, and a tap doesn't start it in their hand either")
    host.get_by_role("button", name="扫好了").click()
    words = []
    for pg in (guest, host):
        up(pg)
        ok(until(lambda: at(pg, "on"), 9000), "on the forehead: 3, 2, 1, and the word")
        words.append(word(pg))
    ok(len(set(words)) == 2, "another word on each")
    shot(guest, "pi-worn")
    for pg in (guest, host):
        down(pg)
        ok(until(lambda: at(pg, "off") and word(pg) == "", 1500), "down it comes, and it is covered")
    shot(guest, "pi-cover")
    guest.evaluate("() => window.__hand(178, 5, 300)")
    guest.wait_for_timeout(1500)
    ok(at(guest, "off"), "whoever reads what is on it sees nothing of the word, however they hold it")
    up(guest)
    ok(until(lambda: at(guest, "on"), 4000) and word(guest) == words[0], "nobody has said it yet: back up, and it goes on")
    down(guest)
    guest.locator(".pi-cover .pi-say").first.click()
    guest.wait_for_selector(".pi-reveal")
    ok(not any(w in guest.locator(".pi-reveal").inner_text() for w in words[0].split(" ")), "first! And it is still under the note")
    guest.locator(".pi-reveal-pull").click()
    ok(until(lambda: guest.locator(".pi-reveal.is-open").count() == 1), "the note comes off")
    guest.locator(".pi-reveal-foot button").first.click()
    guest.wait_for_selector(".pi-outcome")
    score = lambda pg: [x.strip() for x in pg.locator(".pi-outcome-score b").all_inner_texts()]
    ok(score(guest) == ["1", "0"], "a point for this side")
    host.locator(".pi-cover .pi-say").last.click()
    host.wait_for_selector(".pi-outcome")
    ok(score(host) == ["0", "1"] and until(lambda: host.locator(".stamp-layer").count() == 1, 5000), "the other phone counts it for them, and whoever holds it drinks")
    clear_stamps([host], wait=False)
    guest.wait_for_timeout(2200)
    ok(guest.locator(".stamp-layer").count() == 0, "whoever was first doesn't")
    host.get_by_role("button", name="再来一张").click()
    up(host)
    ok(until(lambda: at(host, "on"), 9000) and word(host) not in words, "another word")
    host.reload(wait_until="networkidle")
    host.get_by_role("button", name="继续这局").click()
    ok(until(lambda: host.locator(".pi-hand").count() == 1) and host.locator(".pi-worn").count() == 0, "closed and opened again: the word isn't there to be read")
    errors([host, guest])
    host.context.close()
    # (the same sense starts a turn of the other ways: not in the hand of whoever is still reading what to do)
    guest.get_by_role("button", name="换一本词").click()
    guest.get_by_role("radio", name="给提示").click()
    guest.evaluate("() => window.__hand(178, 5, 1)")
    guest.get_by_role("button", name="开始", exact=True).click()
    guest.get_by_role("button", name="准备好了").click()
    guest.wait_for_selector(".heads-stage.is-raise")
    guest.wait_for_timeout(1600)
    ok(guest.locator(".heads-stage.is-raise").count() == 1, "one phone, for clues: held up straight to be read, it waits too")
    up(guest)
    ok(until(lambda: guest.locator(".heads-stage.is-play").count() == 1, 9000), "and starts on the forehead")
    errors([guest])
    guest.context.close()
    # a phone that can't feel itself move, on its side; and a code that lost its end
    pg = phone(browser, "two-still", lang="en", w=750, h=340)
    pg.goto(BASE.rstrip("/") + "/" + link.split("/", 3)[3], wait_until="networkidle")
    pg.get_by_role("button", name="I'm ready").click()
    pg.locator(".heads-start").click()
    ok(until(lambda: at(pg, "on"), 9000), "no sensors: a tap starts it")
    pg.locator(".pi-worn-tap").click()
    ok(until(lambda: at(pg, "off")), "and a tap covers it")
    pg.get_by_role("button", name="Carry on").click()
    ok(until(lambda: at(pg, "raise")), "on it goes, from the start")
    pg.locator(".heads-start").click()
    ok(until(lambda: at(pg, "on"), 9000), "3, 2, 1 again")
    pg.locator(".pi-worn-tap").click()
    pg.get_by_role("button", name="Give up, show it").click()
    ok(until(lambda: "Neither" in pg.locator(".pi-outcome").inner_text()) and until(lambda: pg.locator(".stamp-layer").count() == 1, 5000), "nobody got it: a drink here too")
    pg.goto(BASE.rstrip("/") + "/" + link.split("/", 3)[3].split(".")[0] + ".")
    ok(until(lambda: pg.locator(".sheet").count() == 1), "a code that lost its end says so")
    errors([pg])
    pg.context.close()


def t_postit_face(browser):
    """面对面: a word each that only the other one has seen, yes or no questions by turns, the phone flat between the two."""
    pg = phone(browser, "face", players=PLAYERS[:2])
    pg.goto(BASE + "#/g/postit", wait_until="networkidle")
    pg.wait_for_selector(".pi-shelf")
    pg.get_by_role("radio", name="面对面").click()
    ok(until(lambda: "人物" in pg.evaluate(PI_MIDDLE)) and "1 部手机" in pg.locator(".pi-ways-more").inner_text(), "the shelf goes to the people, and one phone is enough")
    pg.get_by_role("button", name="开始", exact=True).click()
    words = []

    def look():
        pg.wait_for_selector(".pi-peek-pad")
        # (the sheet that was over it is still on its way down)
        until(lambda: pg.locator(".sheet-backdrop").count() == 0)
        pg.wait_for_timeout(300)
        pad = pg.locator(".pi-peek-pad")
        on = pg.locator(".game-actions .btn-primary")
        says = lambda: pad.locator("[role=status]").inner_text().strip()
        ok(on.is_disabled() and says() == "", "nothing is given away, and there is no going on, until somebody has looked")
        box = pad.bounding_box()
        pg.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        pg.mouse.down()
        ok(until(lambda: says() != ""), "held, it shows the word")
        words.append(says())
        pg.wait_for_timeout(500)
        shot(pg, f"pi-peek{len(words)}")
        pg.mouse.up()
        ok(until(lambda: says() == "") and until(lambda: on.is_enabled()), "let go, it is covered, and on it goes")
        on.click()

    look()
    ok(until(lambda: pg.locator(".pi-peek .pass-name").inner_text() == PLAYERS[1]["name"]), "then the other one looks")
    look()
    ok(len(set(words)) == 2, "a word each")
    pg.wait_for_selector(".pi-board")
    pg.wait_for_timeout(900)
    near, far = pg.locator(".pi-half.is-near"), pg.locator(".pi-half.is-far")
    ok(far.evaluate("(e) => getComputedStyle(e).rotate") == "180deg" and near.evaluate("(e) => getComputedStyle(e).rotate") == "none", "a half each, the far one turned to whoever sits across")
    ok(not any(w in pg.locator(".pi-board").inner_text() for w in words), "neither word is on the table")
    asks = lambda: near.evaluate("(e) => e.classList.contains('is-asking')")
    ok(asks() and far.locator(".pi-say").count() == 2, "one asks, the other one has yes and no in front of them")
    shot(pg, "pi-board")

    def say(yes, by):
        by.locator(".pi-say").nth(0 if yes else 1).click()

    say(True, far)
    ok(until(lambda: pg.locator(".pi-fly").count() == 1, 900), "the answer goes across the table")
    ok(until(lambda: not asks(), 4000) and near.locator(".pi-trail .is-yes").count() == 1, "it is theirs to keep, and now the other one asks")
    pg.wait_for_timeout(500)
    card = far.locator(".pi-offer-card").inner_text()
    far.locator(".pi-offer-other").click()
    ok(until(lambda: far.locator(".pi-offer-card").inner_text() != card), "not that question: another")
    card = far.locator(".pi-offer-card").inner_text()
    far.locator(".pi-offer-card").click()
    ok(until(lambda: near.locator(".pi-asked-card").count() == 1 and near.locator(".pi-asked-card").inner_text() == card), "a card pushed across is read by whoever has to answer")
    pg.wait_for_timeout(500)
    say(False, near)
    ok(until(asks, 4000) and len(far.locator(".pi-trail .is-no").first.inner_text()) > 1, "and what it was about is kept with the answer")
    far.locator(".pi-trail button").click()
    ok(until(lambda: far.locator(".pi-trail .is-yes").count() == 1), "a wrong tap is put right")
    # the round button: a hint, a referee
    pg.locator(".pi-band-more").click()
    pg.get_by_role("button", name="给个提示").click()
    ok(until(lambda: near.locator(".pi-covered i").count() == len([c for c in words[1] if c.isalnum()])), "a hint: as many squares as their word has letters")
    pg.wait_for_timeout(500)
    pg.locator(".pi-band-more").click()
    pg.get_by_role("button", name="两边都朝着我").click()
    ok(until(lambda: far.evaluate("(e) => getComputedStyle(e).rotate") == "none"), "one person with the phone: both halves the same way up")
    pg.get_by_role("button", name="两边都朝着我").click()
    pg.get_by_role("button", name="继续").click()
    pg.wait_for_timeout(600)
    # the phone is closed in the middle of it
    pg.reload(wait_until="networkidle")
    pg.get_by_role("button", name="继续这局").click()
    pg.wait_for_selector(".pi-board")
    pg.wait_for_timeout(700)
    ok(asks() and near.locator(".pi-covered").count() == 1 and far.locator(".pi-trail .is-yes").count() == 1, "it comes back as it was")
    # forgotten: another look, and on it goes
    pg.locator(".pi-band-more").click()
    pg.get_by_role("button", name=re.compile(f"{PLAYERS[1]['name']} ?忘了")).click()
    look()
    ok(words[-1] == words[1], "forgotten: the same word again")
    pg.wait_for_selector(".pi-board")
    pg.wait_for_timeout(700)
    far.locator(".pi-got").click()
    pg.wait_for_selector(".pi-reveal")
    ok(PLAYERS[0]["name"] in pg.locator(".pi-reveal-title").inner_text() and not any(w in pg.locator(".pi-reveal").inner_text() for w in words), "said it! And the word is still under the note")
    pg.get_by_role("button", name="点错了，还没猜中").click()
    ok(until(lambda: pg.locator(".pi-board").count() == 1 and pg.locator(".pi-reveal").count() == 0) and asks(), "a tap beside it: back to the table, nothing lost")
    pg.wait_for_timeout(700)
    far.locator(".pi-got").click()
    pg.locator(".pi-reveal-pull").click()
    ok(until(lambda: pg.locator(".pi-reveal.is-open").count() == 1), "the note comes off")
    pg.locator(".pi-reveal-foot button").first.click()
    pg.wait_for_selector(".pi-outcome")
    said = pg.locator(".pi-outcome").inner_text()
    ok(all(w in said for w in words[:2]) and pg.locator(".pi-outcome .is-won strong").inner_text() == PLAYERS[0]["name"], "both words are out, and who was first")
    ok([x.strip() for x in pg.locator(".pi-outcome-score b").all_inner_texts()] == ["1", "0"], "a point")
    pg.wait_for_selector(".stamp-layer", timeout=6000)
    ok(PLAYERS[1]["name"] in pg.locator(".stamp-layer").inner_text(), "the other one drinks")
    clear_stamps([pg], wait=False)
    shot(pg, "pi-outcome")
    pg.get_by_role("button", name="再来一张").click()
    look()
    look()
    ok(len(set(words[-2:] + words[:2])) == 4, "two new words")
    pg.wait_for_selector(".pi-board")
    pg.wait_for_timeout(700)
    ok(not asks() and near.locator(".pi-half-wins").inner_text() == "1", "whoever started last time starts second, and the score goes on")
    pg.locator(".pi-band-more").click()
    pg.get_by_role("button", name="都不猜了").click()
    pg.wait_for_selector(".pi-outcome")
    ok("谁也没猜出来" in pg.locator(".pi-outcome").inner_text() and [x.strip() for x in pg.locator(".pi-outcome-score b").all_inner_texts()] == ["1", "0"], "nobody got it: no points")
    pg.get_by_role("button", name="再来一张").click()
    ok(until(lambda: pg.locator(".stamp-layer").count() == 1, 900) and all(p["name"] in pg.locator(".stamp-layer").inner_text() for p in PLAYERS[:2]), "on they go before the penalty came: it comes at once, for both")
    clear_stamps([pg], wait=False)
    ok(until(lambda: pg.locator(".pi-peek-pad").count() == 1), "and then on it goes")
    errors([pg])
    pg.context.close()
    # two sides, everybody up once; and a phone lying the other way between them
    pg = phone(browser, "face-sides", lang="en", players=PLAYERS[:3], w=750, h=340)
    pg.goto(BASE + "#/g/postit", wait_until="networkidle")
    pg.wait_for_selector(".pi-shelf")
    pg.get_by_role("radio", name="Face off").click()
    pg.get_by_role("button", name="Start", exact=True).click()
    ok(until(lambda: pg.locator(".pi-camp").count() == 2), "three people: two sides")
    pg.get_by_role("button", name="Play", exact=True).click()
    for n in range(2):
        look()
        look()
        pg.wait_for_selector(".pi-board")
        pg.wait_for_timeout(700)
        if not n:
            box = lambda sel: pg.locator(sel).bounding_box()
            ok(box(".pi-half.is-near")["x"] < box(".pi-band")["x"] < box(".pi-half.is-far")["x"], "lying the other way, the two sit left and right of it")
            shot(pg, "pi-board-lying")
        pg.locator(".pi-half.is-asked .pi-got").click()
        pg.locator(".pi-reveal-pull").click()
        pg.wait_for_selector(".pi-reveal.is-open")
        pg.locator(".pi-reveal-foot button").first.click()
        pg.wait_for_selector(".stamp-layer", timeout=8000)
        clear_stamps([pg], wait=False)
        pg.locator(".game-actions .btn-primary").click()
    pg.wait_for_selector(".pi-podium")
    ok(until(lambda: "draw" in pg.locator(".pl-board-title").inner_text()), "one all, everybody has been up: a draw")
    errors([pg])
    pg.context.close()


def t_postit_own(browser):
    """自己写一本: written, pasted, taken off, sent as a link, taken by a friend, played."""
    pg = phone(browser, "own", players=PLAYERS[:3])
    pg.add_init_script("window.__sent = []; Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { window.__sent.push(d) } })")
    pg.goto(BASE + "#/g/postit", wait_until="networkidle")
    pg.wait_for_selector(".pi-shelf")
    pg.get_by_role("radio", name="自己写", exact=True).click()
    until(lambda: pg.get_by_role("button", name="写一本", exact=True).count())
    pg.wait_for_timeout(700)
    pg.get_by_role("button", name="写一本", exact=True).click()
    field = pg.get_by_role("textbox", name="写一个词")
    field.fill("老王的假发")
    field.press("Enter")
    wall = pg.locator(".pi-own-wall li")
    ok(wall.count() == 1 and field.input_value() == "", "a word goes up, and the field is ready for the next")
    pg.get_by_role("button", name="把这 3 个人写进去").click()
    ok(wall.count() == 4, "everybody at the table in one tap")
    pg.evaluate("(t) => { const d = new DataTransfer(); d.setData('text', t); document.querySelector('.pi-own-form input').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })) }", "1. 去年圣诞节那次唱歌\n2. 楼下奶茶店\n3. 老王的假发")
    ok(until(lambda: wall.count() == 6), "a pasted list comes apart, without what is up already")
    pg.get_by_role("button", name="撕掉：Steve").click()
    ok(wall.count() == 5, "a tap takes one off")
    pg.get_by_role("button", name="贴回去").click()
    ok(wall.count() == 6, "and it can go back")
    pg.get_by_role("textbox", name="这本叫什么").fill("我们公司")
    pg.wait_for_timeout(300)
    shot(pg, "pi-own")
    pg.get_by_role("button", name="好了，6 个词").click()
    ok(until(lambda: pg.get_by_role("radio", name="我们公司 (6 个词)").get_attribute("aria-checked") == "true"), "it stands on the shelf")
    pg.wait_for_timeout(500)
    pg.get_by_role("button", name="发给朋友").click()
    ok(until(lambda: pg.evaluate("() => window.__sent.length") == 1), "and goes to a friend")
    link = pg.evaluate("() => window.__sent[0].url")
    friend = phone(browser, "own-friend")
    friend.goto(link, wait_until="networkidle")
    ok(until(lambda: friend.locator(".pi-gift").count() == 1) and "6 个词" in friend.locator(".pi-gift").inner_text() and "奶茶" not in friend.locator(".pi-gift").inner_text(), "who is told how many words, not which")
    friend.wait_for_timeout(600)
    friend.get_by_role("button", name="收下，放到架子上").click()
    ok(until(lambda: friend.locator(".sheet-backdrop").count() == 0) and friend.get_by_role("radio", name="我们公司 (6 个词)").get_attribute("aria-checked") == "true" and "#" not in friend.url, "and it is on their shelf, once")
    friend.get_by_role("button", name="改一改").click()
    down = friend.locator(".pi-own-wall .is-down")
    ok(until(lambda: down.count() == 6) and "奶茶" not in friend.locator(".pi-own").inner_text(), "where the words lie face down: they are for guessing")
    friend.wait_for_timeout(500)
    down.first.click()
    ok(until(lambda: down.count() == 5) and friend.locator(".pi-own-wall li").count() == 6, "until somebody turns one over")
    errors([friend])
    friend.context.close()
    pg.get_by_role("button", name="开始", exact=True).click()
    pg.get_by_role("button", name="准备好了", exact=True).click()
    pg.locator(".heads-start").click()
    pg.wait_for_selector(".heads-stage.is-play", timeout=9000)
    pg.wait_for_timeout(900)
    for _ in range(8):
        pg.keyboard.press("ArrowDown")
        pg.wait_for_timeout(350)
    pg.keyboard.press(" ")
    pg.get_by_role("button", name="这轮到这儿").click()
    pg.wait_for_selector(".pi-haul", timeout=8000)
    pg.wait_for_timeout(1800)
    said = [x.split(":")[0] for x in pg.locator(".pi-haul-note").evaluate_all("(all) => all.map((n) => n.getAttribute('aria-label'))")]
    ok(len(said) == 9 and set(said) == {"老王的假发", "Steve", "Mia", "Jay", "去年圣诞节那次唱歌", "楼下奶茶店"}, "played: every word before any comes round again")
    errors([pg])
    pg.context.close()


PAD_WORDS = [f"道具{i}号=Prop number {i}" for i in range(1, 31)]


def pi_ai(pg, left):
    """The rooms server's AI, made up here: `left` as /ai/status has it (None: a member; 0: nobody's member)."""
    asked = []
    head = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}

    def answer(route, body):
        if route.request.method == "OPTIONS":
            route.fulfill(status=204, headers=head)
        else:
            route.fulfill(status=200, headers=head, json=body)

    def words(route):
        if route.request.method == "POST":
            asked.append(route.request.post_data_json)
        answer(route, {"words": PAD_WORDS, "left": left})

    pg.route("**/api/ai/status", lambda route: answer(route, {"on": True, "left": left}))
    pg.route("**/api/ai/words", words)
    return asked


def t_postit_ai(browser):
    """AI 写一本: a member names a theme and gets a pad nobody has read; anybody else is shown the way in, and writes by hand."""
    pg = phone(browser, "ai", players=PLAYERS[:3])
    asked = pi_ai(pg, None)
    pg.goto(BASE + "#/g/postit", wait_until="networkidle")
    pg.wait_for_selector(".pi-shelf")
    pg.get_by_role("radio", name="自己写", exact=True).click()
    pg.get_by_role("button", name="说个主题，AI 来写").click()
    go = pg.get_by_role("button", name="写 30 个词")
    ok(until(lambda: go.count() == 1) and go.is_disabled(), "the AI's pad: a theme first")
    pg.locator(".pi-own-says.is-themes button").first.click()
    pg.wait_for_timeout(300)
    shot(pg, "pi-ai")
    go.click()
    down = pg.locator(".pi-own-wall .is-down")
    ok(until(lambda: down.count() == 30) and "道具" not in pg.locator(".pi-own").inner_text(), "thirty notes, all face down")
    ok(asked == [{"theme": "港片", "family": False, "had": []}], f"nothing but the theme is sent {asked}")
    ok(pg.get_by_role("textbox", name="这本叫什么").input_value() == "港片", "the pad is called what it is about")
    pg.wait_for_timeout(1200)
    shot(pg, "pi-ai-dealt")
    pg.get_by_role("button", name="好了，30 个词").click()
    ok(until(lambda: pg.get_by_role("radio", name="港片 (30 个词)").get_attribute("aria-checked") == "true"), "it stands on the shelf, to be played")
    # more for the same pad, on another day: it is told what it wrote, and says so when nothing new comes
    pg.reload(wait_until="networkidle")
    pg.wait_for_selector(".pi-shelf")
    pg.get_by_role("button", name="改一改").click()
    pg.get_by_role("button", name="AI 写", exact=True).click()
    pg.locator(".pi-own-says.is-themes button").first.click()
    go.click()
    ok(until(lambda: "都是这本里有的" in pg.locator(".pi-own-says").inner_text()) and down.count() == 30, "nothing new came, and it says so")
    ok(len(asked) == 2 and len(asked[1]["had"]) == 30, "it was told what it had written, though the page is new")
    errors([pg])
    pg.context.close()
    pg = phone(browser, "ai-guest", players=PLAYERS[:3])
    asked = pi_ai(pg, 0)
    pg.goto(BASE + "#/g/postit", wait_until="networkidle")
    pg.wait_for_selector(".pi-shelf")
    pg.get_by_role("radio", name="自己写", exact=True).click()
    pg.get_by_role("button", name="说个主题，AI 来写").click()
    ok(until(lambda: pg.locator(".members-ai").count() == 1), "no member: what it does, and the way in")
    pg.wait_for_timeout(500)
    shot(pg, "pi-ai-guest")
    pg.get_by_role("button", name="自己写，免费").click()
    ok(until(lambda: pg.get_by_role("textbox", name="写一个词").count() == 1) and not asked, "and a pad of their own by hand, as before")
    errors([pg])
    pg.context.close()


def pi_scribble(pg):
    """Draw on the note with a finger: two eyes and a smile."""
    box = pg.locator(".pi-write-face").bounding_box()
    at = lambda x, y: (box["x"] + box["width"] * x, box["y"] + box["height"] * y)
    for line in ([(0.35, 0.3), (0.35, 0.42)], [(0.65, 0.3), (0.65, 0.42)], [(0.25, 0.58), (0.4, 0.74), (0.6, 0.74), (0.75, 0.58)]):
        pg.mouse.move(*at(*line[0]))
        pg.mouse.down()
        for p in line[1:]:
            pg.mouse.move(*at(*p), steps=6)
        pg.mouse.up()


def t_postit_online(browser):
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_game(host, everyone, "postit")
    # one drawn with a finger, one typed, one from the deck
    host.wait_for_selector(".pi-write-sheet canvas", state="attached")
    ok(host.locator(".pi-write-go").is_disabled(), "an empty note can't be stuck on")
    # (the dish the game was served on is still leaving the table)
    until(lambda: host.locator(".serve").count() == 0)
    pi_scribble(host)
    ok(until(lambda: host.locator(".pi-write-go").is_enabled()), "a drawing is a note")
    shot(host, "pi-net-write")
    host.locator(".pi-write-go").click()
    ok(until(lambda: host.locator(".pi-write.is-done").count() == 1, 6000), "it flies up and sticks")
    guests[0].get_by_role("button", name="打字").click()
    guests[0].locator(".pi-write-field").fill("孙悟空")
    guests[0].locator(".pi-write-go").click()
    guests[1].get_by_role("button", name="随机来一个").click()
    ok(until(lambda: view(host)["phase"] == "play"), "all notes stuck on: play")
    side = lambda g: g.evaluate("() => { const b = document.querySelector('.pi'), r = b.getBoundingClientRect(), s = getComputedStyle(b); return [r.left + parseFloat(s.paddingLeft), innerWidth - r.right + parseFloat(s.paddingRight)].map(Math.round) }")
    ok(all(side(g)[0] == side(g)[1] for g in [host, *guests]), f"and what is on the page is in the middle of it {side(host)}")
    host.wait_for_timeout(600)
    v = view(host)
    ok(v["notes"][me(host)] is None and sum(1 for n in v["notes"].values() if n) == 2 and len(v["inks"]) == 1, "host sees two notes, one of them drawn, not their own")
    drawn = next(iter(v["inks"]))
    wearer = by_pid(everyone, drawn)
    ok(drawn not in view(wearer)["inks"] and view(wearer)["notes"][drawn] is None, "whoever wears the drawing isn't sent it")
    turn = by_pid(everyone, v["turn"])
    others = [g for g in everyone if g is not turn]
    # a question off the cards: the table answers, and the asker keeps what it learned
    # (an answer in the first moments of a turn was meant for the last one: it doesn't count)
    host.wait_for_timeout(700)
    asked = turn.locator(".pi-card").first.inner_text().strip()
    turn.locator(".pi-card").first.click()
    until(lambda: view(others[0])["asking"])
    ok(asked in others[0].locator(".pi-bubble").inner_text(), "the card's question is on the others' phones")
    for g in others:
        g.locator(".pi-answer.is-yes").click()
    ok(until(lambda: len(view(turn)["replies"]) == 2), "both replies reached the asker")
    ok(until(lambda: turn.locator(".pi-verdict.is-yes").count() == 1), "the asker reads what the table made of it")
    turn.wait_for_timeout(500)
    shot(turn, "pi-net-ask")
    shot(others[0], "pi-net-reply")
    # the guess is said out loud, and the table says whether it was right
    turn.locator(".pi-know").click()
    ok(until(lambda: all(g.locator(".pi-judge").count() == 1 for g in others)), "a guess: the others judge it")
    shot(others[0], "pi-net-judge")
    for g in others:
        g.locator(".pi-judge .is-yes").click()
    ok(until(lambda: me(turn) in view(host)["solved"]), "guessed right")
    ok(until(lambda: turn.locator(".pi-reveal").count() == 1), "their own note is theirs to take off")
    turn.wait_for_timeout(700)
    turn.locator(".pi-reveal-pull").click()
    ok(until(lambda: turn.locator(".pi-reveal.is-open").count() == 1, 6000), "it comes off and turns over")
    turn.wait_for_timeout(500)
    shot(turn, "pi-net-solved")
    v = view(turn)
    ok(v["notes"][me(turn)] is not None or me(turn) in v["inks"], "a solved player sees their own note")
    turn.locator(".pi-reveal-foot button").click()
    ok(until(lambda: turn.locator(".pi-reveal").count() == 0), "and puts it away")
    # a wrong one passes the turn on
    nxt = by_pid(everyone, view(host)["turn"])
    rest = [g for g in everyone if g is not nxt]
    nxt.locator(".pi-know").click()
    until(lambda: all(g.locator(".pi-judge").count() == 1 for g in rest))
    for g in rest:
        g.locator(".pi-judge .is-no").click()
    ok(until(lambda: view(host)["turn"] != me(nxt) and me(nxt) not in view(host)["solved"]), "a wrong guess: the next one asks")
    errors(everyone)
    for g in everyone:
        g.context.close()


# ------------------------------------------------------------------ freeze

def fz_phase(pg):
    return pg.evaluate("() => document.querySelector('.fz')?.dataset.phase")


def fz_cut(pg):
    """The judge stops the music himself, as soon as it plays."""
    pg.locator(".fz-cut:not([disabled])").click(timeout=8000)
    return until(lambda: fz_phase(pg) == "freeze", 2000, 40)


def t_freeze_single(browser):
    pg = phone(browser, "solo", players=PLAYERS[:4])
    pg.goto(BASE + "g/freeze-dance/play", wait_until="networkidle")
    pg.wait_for_selector(".fz.is-setup .fz-club.is-ready")
    ok(pg.locator(".fz-how li").count() == 3, "the rules are three pictures")
    ok(pg.locator(".fz-foot button, .game-foot button").count() == 3 and pg.locator(".game-foot .btn-primary").count() == 1 and "淘汰赛 · 随机换歌 · 花样全开" in pg.locator(".game-setup").inner_text(), "before the music there's one line of what's chosen, one big button, and a small one that lets the phone judge")
    ok(pg.locator(".fz-tag").count() == 4, "everyone's on the floor, by name")
    ok(pg.evaluate("() => document.documentElement.scrollHeight <= innerHeight"), "all of it on one screen")
    shot(pg, "fz-setup")
    pg.locator(".game-setup").click()
    pg.wait_for_timeout(400)
    ok(pg.locator(".ui-switch[aria-pressed=true]").count() == 3, "the three tricks are on")
    shot(pg, "fz-options")
    pg.locator(".ui-switch", has_text="慢动作").click()
    pg.get_by_role("button", name="好了").click()
    pg.wait_for_timeout(400)
    pg.get_by_role("button", name="放音乐").click()
    ok(until(lambda: fz_phase(pg) == "dance"), "dancing")
    pg.wait_for_timeout(1200)
    ok("音乐随时会停" in pg.locator(".fz-foot").inner_text() and pg.locator(".fz-fresh").count() == 0, "round 1: only dance and freeze")
    shot(pg, "fz-dance")
    ok(fz_cut(pg), "the judge can stop it himself")
    ok("木头人" in pg.locator(".fz-splash").inner_text(), "木头人！ across the screen")
    pg.wait_for_timeout(500)
    # pushed over by mistake, stood up again, and the right one pushed over
    first, second = pg.locator(".fz-catch-btn").nth(0), pg.locator(".fz-catch-btn").nth(1)
    first.click()
    ok(first.get_attribute("aria-pressed") == "true" and "推倒 1 个" in pg.locator(".game-actions").inner_text(), "a tap pushes one over")
    first.click()
    ok(first.get_attribute("aria-pressed") == "false" and "没人动" in pg.locator(".game-actions").inner_text(), "another stands it up")
    # a flick, too
    r = second.bounding_box()
    x, y = r["x"] + r["width"] / 2, r["y"] + r["height"] / 2
    pg.mouse.move(x, y)
    pg.mouse.down()
    for k in range(1, 8):
        pg.mouse.move(x + k * 12, y)
    pg.mouse.up()
    ok(second.get_attribute("aria-pressed") == "true", "a flick pushes one over")
    ok(second.locator(".fz-moved").count() == 1, "marked as moved")
    shot(pg, "fz-freeze")
    ok(until(lambda: fz_phase(pg) == "judge", 6000), "the hold ends by itself")
    ok("可以动了" in pg.locator(".fz-foot").inner_text(), "and says so")
    pg.locator(".game-actions button.btn-primary").click()
    pg.wait_for_timeout(900)
    ok(pg.locator(".stamp-layer").count() == 1, "the caught dancer drinks before the music comes back")
    clear_stamps([pg])
    ok(until(lambda: fz_phase(pg) == "dance", 4000), "music back on: round 2")
    ok("定格造型" in pg.locator(".fz-fresh").inner_text(), "with its new trick, the poses")
    shot(pg, "fz-round2")
    ok(until(lambda: pg.locator(".fz-tag.is-bench").count() == 1, 6000), "whoever is out watches from the bench")
    ok(fz_cut(pg), "round 2 cut")
    pg.locator(".fz-catch-btn").first.click()
    pg.locator(".game-actions button.btn-primary").click()
    clear_stamps([pg])
    ok(until(lambda: "假停" in pg.locator(".fz-fresh").inner_text(), 5000), "slow motion is off, so round 3 brings the fake stop")
    ok(fz_cut(pg), "round 3 cut")
    pg.locator(".fz-catch-btn").first.click()
    pg.locator(".game-actions button.btn-primary").click()
    clear_stamps([pg])
    ok(until(lambda: fz_phase(pg) == "end", 5000), "one left: the end")
    ok("最后的木头人" in pg.locator(".fz-end-title").inner_text() and "第一个倒" in pg.locator(".fz-end-line").inner_text(), "who won, and who fell first")
    shot(pg, "fz-end")
    pg.get_by_role("button", name="再来一局").click()
    ok(until(lambda: fz_phase(pg) == "setup", 3000), "and round again")
    errors([pg])
    pg.context.close()


# counts the notes, the recorded songs and the stop-and-start cycles from now on (installed with evaluate, so after the page loaded)
SPY_NOTES = """() => {
  if (window.__spied) return;
  window.__spied = true; window.__notes = 0; window.__kicks = 0; window.__tapes = [];
  for (const K of ['OscillatorNode', 'AudioBufferSourceNode']) {
    const st = window[K].prototype.start;
    // (a recorded song is one long loop: party/freeze/tape.ts)
    window[K].prototype.start = function (...a) {
      if (this.loop && this.buffer && this.buffer.duration > 20) window.__tapes.push({ secs: this.buffer.duration, at: a[1] });
      else window.__notes++;
      return st.apply(this, a);
    };
  }
  const su = AudioContext.prototype.suspend;
  AudioContext.prototype.suspend = function (...a) { window.__kicks++; return su.apply(this, a); };
}"""


def notes_in(pg, ms):
    a = pg.evaluate("() => window.__notes")
    pg.wait_for_timeout(ms)
    return pg.evaluate("() => window.__notes") - a


def t_freeze_sound(browser):
    pg = phone(browser, "solo-sound", players=PLAYERS[:3], sound=True)
    pg.goto(BASE + "g/freeze-dance/play", wait_until="networkidle")
    pg.wait_for_selector(".fz.is-setup .fz-club.is-ready")
    ok(pg.locator(".fz-sound").count() == 0, "sound on: nothing to say on the setup screen")
    pg.locator(".game-setup").click()
    pg.get_by_role("button", name="夜店", exact=True).click()
    pg.get_by_role("button", name="迪斯科", exact=True).click()  # a busy song, played live: the note counts below mean something
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(400)
    pg.get_by_role("button", name="放音乐").click()
    ok(until(lambda: fz_phase(pg) == "dance"), "dancing")
    pg.wait_for_timeout(900)
    pg.evaluate(SPY_NOTES)
    ok(notes_in(pg, 1000) > 8, "the music plays")
    btn = pg.get_by_role("button", name="没声音？")
    ok(btn.count() == 1, "没声音？ is there")
    btn.click()
    pg.wait_for_timeout(700)
    ok(pg.evaluate("() => window.__kicks") == 1, "the tap stops and starts the sound")
    ok(notes_in(pg, 1000) > 8, "and the music goes on")
    ok("静音键" in pg.locator(".fz-sound .hint").inner_text(), "with the things to check on the phone")
    shot(pg, "fz-nosound")
    ok(fz_cut(pg), "cut")
    ok("freeze" in [x["line"] for x in pg.evaluate("() => window.__fzSaid || []")], "木头人！ is said out loud")
    pg.wait_for_timeout(1700)
    ok(notes_in(pg, 500) == 0, "the restarted music stops with the cut too, and the wood has gone quiet")
    ok(pg.locator(".fz-sound").count() == 0, "no sound line while frozen")
    pg.locator(".fz-catch-btn").first.click()
    pg.locator(".game-actions button.btn-primary").click()
    pg.wait_for_timeout(900)
    clear_stamps([pg])
    ok(until(lambda: fz_phase(pg) == "dance", 4000), "round 2")
    pg.wait_for_timeout(4200)
    ok(pg.evaluate("() => window.__kicks") == 2 and notes_in(pg, 1000) > 8, "every round stops and starts the sound once before the music")
    said = [x["line"] for x in pg.evaluate("() => window.__fzSaid")]
    ok("newPose" in said and any(x.startswith("pose") for x in said), f"the new trick and the pose are said before the beat ({said})")
    errors([pg])
    pg.context.close()


def fz_film(pg, tag):
    """
    存成小视频, under the four photos: the night's best freezes as a film, made on this phone from the same floor,
    with the song and the wood. (Here a small one with few pictures in it: there's no graphics chip.)
    """
    ask = pg.get_by_role("button", name=re.compile("存成小视频|Make a video"))
    ok(ask.count() == 1, f"{tag}: the film is offered at the end")
    done = "() => { const e = document.querySelector('.film-wait'), c = document.querySelector('.film-frame canvas'); return e ? [+e.getAttribute('aria-valuenow'), !!c && c.getClientRects().length > 0] : [-1, false]; }"
    ask.click()
    sheet = pg.locator(".ui-sheet:has(.film)")
    ok(until(lambda: 5 < pg.evaluate(done)[0] < 90 and pg.evaluate(done)[1], 90000, 40), f"{tag}: it's being made, and can be watched meanwhile")
    # called off half way: nothing goes on behind the closed sheet
    sheet.get_by_role("button", name=re.compile("关闭|Close")).last.click()
    ok(until(lambda: pg.locator("dialog[open]").count() == 0 and pg.evaluate(done)[0] <= 0, 3000), f"{tag}: closed half way, it's called off")
    ask.click()
    ok(until(lambda: pg.locator(".film-frame video").count() == 1, 180000), f"{tag}: asked for again, it's made ({pg.evaluate('() => document.querySelector(`.film-none`)?.dataset.why ?? ``')})")
    ok(until(lambda: pg.evaluate("() => { const v = document.querySelector('.film-frame video'); return v.readyState >= 2 && !v.paused && v.currentTime > 0.2; }"), 8000), f"{tag}: and plays")
    film = pg.evaluate("""async () => {
      const v = document.querySelector('.film-frame video');
      const bytes = await (await fetch(v.src)).arrayBuffer();
      const heard = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(bytes.slice(0)).then((a) => {
        const x = a.getChannelData(0), loud = (s, e) => { let m = 0; for (let i = Math.round(s * 48000); i < e * 48000 && i < x.length; i++) m = Math.max(m, Math.abs(x[i])); return Math.round(m * 100) / 100; };
        return [Math.round(a.duration * 10) / 10, loud(1.5, 2.5), loud(a.duration - 3, a.duration - 1)];
      }, () => null);
      return { shape: v.videoWidth / v.videoHeight, secs: v.duration, kb: Math.round(bytes.byteLength / 1024), heard };
    }""")
    ok(abs(film["shape"] - 9 / 16) < 0.01 and 10 < film["secs"] < 23, f"{tag}: upright, {film['secs']:.1f} seconds, {film['kb']} KB")
    ok(film["heard"] and abs(film["heard"][0] - film["secs"]) < 0.4 and film["heard"][1] > 0.15 and film["heard"][2] > 0.1, f"{tag}: with music from the first beat to the end ({film['heard']})")
    ok(sheet.locator("button", has_text=re.compile("发给朋友|保存视频|Send it|Save the video")).count() == 1, f"{tag}: a share or save button")
    shot(pg, f"fz-film-{tag}")
    sheet.get_by_role("button", name=re.compile("关闭|Close")).last.click()
    ok(until(lambda: pg.locator("dialog[open]").count() == 0, 3000), f"{tag}: away again")
    ask.click()
    ok(until(lambda: pg.locator(".film-frame video").is_visible(), 2500) and pg.evaluate(done)[0] < 0, f"{tag}: opened again, it's still there")
    sheet.get_by_role("button", name=re.compile("关闭|Close")).last.click()
    until(lambda: pg.locator("dialog[open]").count() == 0, 3000)


def t_freeze_film(browser):
    pg = phone(browser, "solo-film", players=PLAYERS[:3])
    # (the film is drawn in 3D, here by the processor: a small one with few pictures in it. The game is played in the drawn club)
    pg.add_init_script("window.__fzFilm = { wide: 180, fps: 5 };")
    asked = []
    pg.on("request", lambda r: asked.append(r.url) if "/sounds/freeze/" in r.url else None)
    pg.goto(BASE + "g/freeze-dance/play", wait_until="networkidle")
    pg.wait_for_selector(".fz.is-setup .fz-club.is-ready")
    pg.locator(".game-setup").click()
    pg.get_by_role("button", name="过节", exact=True).click()
    pg.get_by_role("button", name="铃儿响叮当", exact=True).click()
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(400)
    pg.get_by_role("button", name="放音乐").click()
    for r in (1, 2, 3):
        ok(until(lambda: fz_phase(pg) == "dance", 8000), f"round {r}")
        ok(fz_cut(pg), "cut")
        if r > 1:
            pg.locator(".fz-catch-btn").last.click(force=True)
        ok(until(lambda: fz_phase(pg) == "judge", 9000), "the hold is over")
        pg.locator(".game-actions button.btn-primary").click()
        if r > 1:
            pg.wait_for_timeout(700)
            clear_stamps([pg])
    ok(until(lambda: fz_phase(pg) == "end", 8000), "one left: the end")
    ok(not asked, "with the phone's sound off nothing was fetched to play")
    fz_film(pg, "solo")
    ok(any("jingle" in u for u in asked) and any(u.endswith("/zh.mp3") for u in asked), "but its film has the song they danced to, and the voice")
    errors([pg])
    pg.context.close()


def t_freeze_songs(browser):
    """The recorded songs: heard when they're picked, named on the wall, played from another part each round; and the live music when one can't be had."""
    pg = phone(browser, "songs", players=PLAYERS[:4], sound=True)
    pg.goto(BASE + "g/freeze-dance/play", wait_until="networkidle")
    pg.wait_for_selector(".fz.is-setup .fz-club.is-ready")
    pg.locator(".game-setup").click()
    kinds = pg.locator(".fz-kinds .chip")
    ok(kinds.all_inner_texts() == ["随机换", "名曲", "国风", "派对", "夜店", "过节"] and pg.locator(".fz-songs").count() == 0, "the music: all mixed, or one kind of it")
    pg.get_by_role("button", name="名曲", exact=True).click()
    ok(pg.locator(".fz-songs .chip").count() == 8 and pg.locator(".fz-songs .chip[aria-pressed=true]").count() == 0, "a kind shows its songs")
    ok(pg.evaluate("() => { const box = document.querySelector('.fz-songs').getBoundingClientRect(); return [...document.querySelectorAll('.fz-songs .chip')].every((c) => c.getBoundingClientRect().right <= box.right); }"), "none of them wider than the sheet")
    shot(pg, "fz-music")
    pg.evaluate(SPY_NOTES)
    swans = pg.get_by_role("button", name="四小天鹅", exact=True)
    swans.click()
    ok(until(lambda: pg.evaluate("() => window.__tapes.length") == 1, 9000), "a song tapped plays")
    ok(swans.get_attribute("aria-pressed") == "true" and pg.locator(".is-heard").count() == 1 and "整局都放这首" in pg.locator(".fz-music .set-note").inner_text(), "and is the one for the game")
    shot(pg, "fz-music-one")
    pg.keyboard.press("Escape")
    ok(until(lambda: pg.locator(".is-heard").count() == 0, 2000), "it stops when the settings close")
    ok("四小天鹅" in pg.locator(".game-setup").inner_text(), "the line of what's chosen names it")
    pg.wait_for_timeout(300)
    was = pg.evaluate("() => window.__tapes.length")
    pg.get_by_role("button", name="放音乐").click()
    ok(until(lambda: fz_phase(pg) == "dance"), "dancing")
    ok(until(lambda: pg.evaluate("() => window.__tapes.length") > was, 3000), "to the recording")
    pg.wait_for_timeout(1500)
    ok("四小天鹅" in pg.locator(".fzd-sign").inner_text() and "四小天鹅" in pg.locator(".fz-playing").inner_text(), "its name on the wall and under it")
    shot(pg, "fz-song")
    first = pg.evaluate("() => window.__tapes.at(-1)")
    ok(fz_cut(pg), "cut")
    pg.locator(".fz-catch-btn").first.click()
    pg.locator(".game-actions button.btn-primary").click()
    clear_stamps([pg])
    # the network goes: the next song asked for can't be fetched
    pg.route("**/sounds/freeze/songs/**", lambda r: r.abort())
    ok(until(lambda: fz_phase(pg) == "dance", 5000), "round 2")
    pg.wait_for_timeout(2500)
    second = pg.evaluate("() => window.__tapes.at(-1)")
    ok(second["secs"] == first["secs"] and abs(second["at"] - first["at"]) > 5, f"the same song from another part of it ({first['at']:.1f}s, then {second['at']:.1f}s)")
    errors([pg])
    pg.context.close()

    # nothing to be had from the start: the live music plays the round
    pg = phone(browser, "songs-gone", players=PLAYERS[:3], sound=True)
    pg.route("**/sounds/freeze/songs/**", lambda r: r.abort())
    pg.goto(BASE + "g/freeze-dance/play", wait_until="networkidle")
    pg.wait_for_selector(".fz.is-setup .fz-club.is-ready")
    pg.locator(".game-setup").click()
    pg.get_by_role("button", name="派对", exact=True).click()
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(400)
    pg.get_by_role("button", name="放音乐").click()
    ok(until(lambda: fz_phase(pg) == "dance"), "dancing")
    pg.wait_for_timeout(900)
    pg.evaluate(SPY_NOTES)
    ok(notes_in(pg, 1500) > 8 and pg.evaluate("() => window.__tapes.length") == 0, "no recording to be had: live music instead")
    pg._errs = [e for e in pg._errs if "ERR_FAILED" not in e]  # (the songs that were kept from it)
    errors([pg])
    pg.context.close()


def t_freeze_online(browser):
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_game(host, everyone, "freeze")
    guests[1].evaluate("window.__fzFilm = { wide: 180, fps: 5 }")  # (Jay's phone can make films: t_freeze_film)
    shot(host, "fz-net-ready")
    shot(guests[0], "fz-net-ready-guest")
    ok(guests[0].locator(".fz-foot .game-setup").count() == 0 and "等主人放音乐" in guests[0].locator(".fz-foot").inner_text(), "a guest isn't shown the host's switches")
    ok(all(g.evaluate("() => document.documentElement.scrollHeight <= innerHeight") for g in everyone), "all of it on one screen")
    host.get_by_role("button", name=re.compile("放音乐")).click()
    ok(all(until(lambda g=g: view(g)["phase"] == "dance") for g in everyone), "every phone dancing")
    # these phones have their sound off in the settings (phone()): the game says so, with the switch
    ok(all(until(lambda g=g: "关了" in g.locator(".fz-sound").inner_text(), 3000) for g in everyone), "every phone says its sound is off")
    host.wait_for_timeout(2500)
    shot(guests[0], "fz-net-dance")
    # Mia turns her sound on mid-round: the music joins on the beat, and the line turns into 没声音？
    mia = guests[0]
    mia.evaluate(SPY_NOTES)
    mia.get_by_role("button", name="打开声音").click()
    mia.wait_for_timeout(1200)
    ok(mia.evaluate("() => window.__notes > 5 || window.__tapes.length > 0"), "sound turned on mid-round: the music joins")
    ok(mia.get_by_role("button", name="没声音？").count() == 1, "and the line is the quiet 没声音？")
    ok(until(lambda: view(host)["phase"] == "freeze", 22000), "the music cut on every phone")
    mia.wait_for_timeout(400)
    ok(mia.locator(".fz-sound").count() == 0, "no sound line while frozen")
    host.wait_for_timeout(300)
    # Mia owns up; the host pushes Jay over
    guests[0].get_by_role("button", name="我动了").click()
    ok(until(lambda: "你动了" in mia.locator(".fz-splash").inner_text(), 2000), "her phone says so")
    ok(guests[1].locator(".fz-catch-btn").count() == 0, "a guest can't push anyone over")
    host.locator(".fz-catch-btn", has_text="Jay").click()
    shot(host, "fz-net-freeze")
    shot(guests[1], "fz-net-freeze-guest")
    ok(until(lambda: view(host)["phase"] == "result", 7000), "judged")
    ok(until(lambda: "最后的木头人是" in guests[1].locator(".fz-foot").inner_text(), 2000), "Mia and Jay out: they drink first, and every phone holds its breath")
    ok(host.get_by_role("button", name="马上下一轮").count() == 0 and host.get_by_role("button", name="马上揭晓").count() == 1, "no next round to start")
    ok(until(lambda: view(host)["phase"] == "end", 9000) and view(host)["winner"] == me(host), "then the winner's crowned: Steve")
    clear_stamps(everyone)
    ok("Steve" in guests[1].locator(".fz-end-title").inner_text(), "every phone says who's left standing")
    shot(host, "fz-net-end")
    # Jay is still making his film when the host sets up the next game: it stays with him
    jay = guests[1]
    jay.get_by_role("button", name="存成小视频").click()
    ok(until(lambda: jay.locator(".film-wait").count() == 1 and int(jay.locator(".film-wait").get_attribute("aria-valuenow")) > 5, 60000), "Jay makes a film of it")
    host.get_by_role("button", name="再来一局").click()
    ok(all(until(lambda g=g: view(g)["phase"] == "ready", 3000) for g in everyone), "and round again")
    ok(until(lambda: jay.locator(".film-frame video").count() == 1, 180000), "the film is finished all the same, and he can send it")
    shot(jay, "fz-net-film")
    errors(everyone)
    for g in everyone:
        g.context.close()


# A stand-in for the phone's motion: a devicemotion reading every 16 ms with window.__acc m/s² of
# acceleration (gravity taken out); 0 is a phone held dead still, 6 a dance step.
FAKE_MOTION = """() => {
  if (window.__mot) return;
  window.__acc = 0;
  window.__mot = setInterval(() => {
    const e = new Event('devicemotion');
    Object.defineProperty(e, 'acceleration', { value: { x: window.__acc, y: 0, z: 0 } });
    Object.defineProperty(e, 'accelerationIncludingGravity', { value: { x: window.__acc, y: 9.8, z: 0 } });
    Object.defineProperty(e, 'rotationRate', { value: { alpha: 0, beta: 0, gamma: 0 } });
    window.dispatchEvent(e);
  }, 16);
}"""


def to_round(host, everyone, n):
    """Play on (nobody moves) until round n is dancing."""
    for _ in range(12):
        v = view(host)
        if v["round"] >= n and v["phase"] == "dance":
            return v
        if v["phase"] == "result":
            clear_stamps(everyone, wait=False)
            b = host.get_by_role("button", name="马上下一轮")
            if b.count():
                b.click()
        until(lambda: view(host)["phase"] != v["phase"], 45000)
    return view(host)


def t_freeze_online_more(browser):
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    mia, jay = guests
    start_game(host, everyone, "freeze")
    host.locator(".game-setup").click()
    host.get_by_role("button", name="喝酒版", exact=True).click()
    ok(until(lambda: view(host)["mode"] == "drink"), "drinking mode")
    ok(until(lambda: host.locator(".ui-switch[aria-pressed=true]").count() == 3), "every trick on by default")
    host.get_by_role("button", name=re.compile("假停")).click()
    ok(until(lambda: view(host)["fakes"] is False), "the host switches one off")
    host.keyboard.press("Escape")
    host.wait_for_timeout(400)
    # the ready room: Mia picks up her phone, shakes it and holds it still
    fake_sensor(mia)
    mia.evaluate(FAKE_MOTION)
    host.get_by_role("button", name=re.compile("放音乐")).click()
    ok(all(until(lambda g=g: view(g)["phase"] == "dance") for g in everyone), "dancing")
    ok(view(host)["pose"] == -1 and view(host)["fresh"] is None, "round 1 has no trick")
    # Mia didn't turn sensing on before the game: she still can
    mia.get_by_role("button", name=re.compile("打开动作感应")).click()
    ok(until(lambda: me(mia) in view(host)["sensors"], 4000), "sensing turned on mid-game")
    ok(mia.locator(".fz-late-sensor").count() == 0, "and the button goes")
    # held still while the music plays: a nudge; dancing again: gone
    ok(until(lambda: mia.locator(".fz-nudge").count() == 1, 8000), "a phone held still a while gets 动起来")
    shot(mia, "fz-net-nudge")
    mia.evaluate("() => { window.__acc = 6; }")
    ok(until(lambda: mia.locator(".fz-nudge").count() == 0, 2000), "dancing again: the nudge goes")
    ok(until(lambda: view(host)["phase"] == "freeze", 22000), "the music cut")
    mia.evaluate("() => { window.__acc = 0; }")
    ok(until(lambda: view(host)["phase"] == "result", 8000), "judged")
    ok(view(host)["moved"] == [], "she stopped in time")
    host.get_by_role("button", name="马上下一轮").click()
    ok(all(until(lambda g=g: view(g)["phase"] == "dance" and view(g)["round"] == 2) for g in everyone), "round 2")
    ok(view(host)["fresh"] == "pose" and view(host)["pose"] >= 0, "it brings the poses")
    names = [until(lambda g=g: g.locator(".fzd-sign b").inner_text() if g.locator(".fzd-sign .pose-pic").count() else None, 9000) for g in everyone]
    ok(len(set(names)) == 1 and names[0], f"every phone shows the same pose while they dance ({names[0]})")
    mia.evaluate("() => { window.__acc = 6; }")
    ok(until(lambda: view(host)["phase"] == "freeze", 30000), "the music cut")
    t0 = time.time()
    ok(until(lambda: me(mia) in view(host)["moved"], 4000, 40), "a held phone that keeps moving gives its owner away")
    took = time.time() - t0
    ok(1.0 < took < 2.6, f"...after the time to strike the pose ({took:.1f}s)")
    ok(until(lambda: mia.locator(".fz.is-caught").count() == 1, 1500), "her phone says she moved")
    ok(until(lambda: jay.locator(".fzd-one.is-down").count() == 1, 1500), "and she goes over on every phone")
    ok(host.locator(".fzd.is-wood .fzd-sign b").inner_text() == names[0], "the pose, cut into the wood")
    shot(mia, "fz-net-caught")
    mia.evaluate("() => { window.__acc = 0; }")
    ok(until(lambda: view(host)["phase"] == "result", 8000), "judged")
    clear_stamps(everyone)
    ok(until(lambda: "秒后下一轮" in jay.locator(".fz-foot").inner_text(), 3000), "every phone counts down to the next round")
    host.get_by_role("button", name="暂停").click()
    ok(until(lambda: "主人暂停了" in jay.locator(".fz-foot").inner_text(), 3000), "paused: the others see it")
    ok(host.get_by_role("button", name="继续自动下一轮").count() == 1, "the host's button says what it does now")
    host.wait_for_timeout(6500)
    ok(view(host)["phase"] == "result", "still paused after the usual wait")
    ok(host.get_by_role("button", name="收工").count() == 0, "too early to call it a night")
    host.get_by_role("button", name="继续自动下一轮").click()
    ok(until(lambda: "秒后下一轮" in jay.locator(".fz-foot").inner_text(), 3000), "resumed: the countdown is back")
    ok(until(lambda: view(host)["phase"] == "dance", 8000), "and the next round starts")
    ok(until(lambda: view(host)["phase"] == "result", 45000), "round 3 judged")
    clear_stamps(everyone, wait=False)
    host.get_by_role("button", name="收工").click()
    ok(all(until(lambda g=g: view(g)["phase"] == "end", 3000) for g in everyone), "the host calls it a night")
    ok(until(lambda: "最坐不住：Mia" in jay.locator(".fz-end-line").inner_text(), 3000), "who couldn't keep still")
    shot(jay, "fz-net-finish")
    errors(everyone)
    for g in everyone:
        g.context.close()


def t_freeze_ready_room(browser):
    """Before the music: a phone picked up wakes its owner's 团子; shaken and then held still, it's learned the game."""
    host, guests, _ = seat_table(browser, ["Steve", "Mia"])
    mia = guests[0]
    start_game(host, [host, mia], "freeze")
    ok(host.locator(".fzd-one.is-asleep").count() == 2, "everyone's asleep until they pick up their phone")
    fake_sensor(mia)
    mia.evaluate(FAKE_MOTION)
    mia.locator(".fz-wake").click()
    ok(until(lambda: me(mia) in view(host)["sensors"], 4000), "Mia's phone feels itself")
    ok(until(lambda: host.locator(".fzd-one.is-asleep").count() == 1, 2000), "she's awake on every phone")
    ok("1/2 人拿好手机了" in host.get_by_role("button", name=re.compile("放音乐")).inner_text(), "and the host's button counts her")
    ok("晃晃手机" in mia.locator(".fz-try").inner_text(), "her phone says what to try")
    shot(mia, "fz-net-try")
    errors([host, mia])
    for g in (host, mia):
        g.context.close()


def t_freeze_online_slow(browser):
    """Slow motion comes in its round: every phone slows on the same beat, a held phone moving fast is caught."""
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    mia, jay = guests
    start_game(host, everyone, "freeze")
    host.locator(".game-setup").click()
    host.get_by_role("button", name="喝酒版", exact=True).click()
    for x in ("定格造型", "假停"):
        host.locator(".ui-switch", has_text=x).click()
    ok(until(lambda: view(host)["mode"] == "drink" and not view(host)["poses"] and not view(host)["fakes"]), "drinking mode, slow motion the only trick")
    host.keyboard.press("Escape")
    host.wait_for_timeout(400)
    fake_sensor(mia)
    mia.evaluate(FAKE_MOTION)
    mia.locator(".fz-wake").click()
    ok(until(lambda: me(mia) in view(host)["sensors"], 4000), "Mia's phone feels itself")
    host.get_by_role("button", name=re.compile("放音乐")).click()
    ok(until(lambda: view(host)["phase"] == "dance"), "round 1")
    ok(view(host)["slowAt"] == 0, "the first round never slows")
    v = to_round(host, everyone, 2)
    ok(v["fresh"] == "slow" and v["slowAt"] > 0, "round 2 brings it")
    ok(all("慢动作" in g.locator(".fz-fresh").inner_text() for g in everyone), "every phone says what's new")
    ok(all(until(lambda g=g: g.locator(".fz.is-slow").count() == 1, 30000, 50) for g in everyone), "every phone goes slow")
    ok("慢动作" in host.locator(".fzd-sign").inner_text(), "慢动作 on the wall")
    shot(host, "fz-net-slow")
    ok(me(mia) not in view(host)["moved"], "holding still in it is fine")
    mia.wait_for_timeout(1300)
    mia.evaluate("() => { window.__acc = 8; }")
    ok(until(lambda: me(mia) in view(host)["fast"], 3000, 40), "a held phone moving fast in it gives its owner away")
    ok(until(lambda: "太快了" in mia.locator(".fz-splash").inner_text(), 2000), "her phone says 太快了")
    ok(until(lambda: host.locator(".fzd-one.is-down").count() == 1, 2000), "and she topples on every phone")
    shot(mia, "fz-net-fast")
    mia.evaluate("() => { window.__acc = 0; }")
    ok(me(jay) not in view(host)["moved"], "Jay, without sensing, isn't")
    ok(until(lambda: view(host)["phase"] in ("freeze", "result"), 40000), "the cut comes")
    ok(until(lambda: view(host)["phase"] == "result", 8000), "judged")
    ok(me(mia) in view(host)["moved"], "Mia drinks for it")
    errors(everyone)
    for g in everyone:
        g.context.close()


def t_freeze_online_fake(browser):
    """A fake stop: the music drops out and comes back; nobody is judged, and every phone says 骗你的."""
    host, guests, _ = seat_table(browser, ["Steve", "Mia"])
    everyone = [host] + guests
    mia = guests[0]
    start_game(host, everyone, "freeze")
    host.locator(".game-setup").click()
    for x in ("定格造型", "慢动作"):
        host.locator(".ui-switch", has_text=x).click()
    ok(until(lambda: not view(host)["poses"] and not view(host)["slowmo"]), "the fake stop the only trick")
    host.keyboard.press("Escape")
    host.wait_for_timeout(400)
    host.get_by_role("button", name=re.compile("放音乐")).click()
    ok(until(lambda: view(host)["phase"] == "dance"), "round 1")
    v = to_round(host, everyone, 2)
    ok(v["fresh"] == "fake" and v["fakeAt"] > 0 and v["stopAt"] > v["fakeEnd"], "round 2 brings it")
    ok(all(until(lambda g=g: "骗你的" in g.locator(".fzd-sign").inner_text(), 30000, 50) for g in everyone), "every phone: 骗你的！")
    ok(view(host)["phase"] == "dance" and view(host)["moved"] == [], "still dancing, nobody caught")
    shot(mia, "fz-net-fake")
    ok(until(lambda: view(host)["phase"] == "freeze", 30000), "then the real one")
    errors(everyone)
    for g in everyone:
        g.context.close()


# a camera that shows a moving test card, for a page that asks for one (no people in it)
FAKE_CAMERA = """() => {
  const c = document.createElement('canvas'); c.width = 640; c.height = 480;
  const g = c.getContext('2d'); let n = 0;
  setInterval(() => { n++; g.fillStyle = `hsl(${n % 360} 40% 30%)`; g.fillRect(0, 0, 640, 480); g.fillStyle = '#fff'; g.fillRect(n * 7 % 600, 200, 40, 40); }, 33);
  MediaDevices.prototype.getUserMedia = async () => c.captureStream(30);
}"""

# a camera with three made-up people in front of it (scripts/fixtures/freeze: MakeHuman's figures in a drawn room, CC0),
# in a hand that isn't quite still. window.__moves = 1: the one in the middle lets her arms down
FAKE_FRIENDS = """async ([still, moved]) => {
  const load = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = s; });
  const pics = [await load(still), await load(moved)];
  const c = document.createElement('canvas'); c.width = 360; c.height = 480;
  const g = c.getContext('2d'); let n = 0; window.__moves = 0;
  const paint = () => { n++; g.drawImage(pics[window.__moves], -10 + 3 * Math.sin(n / 9), -13 + 2 * Math.cos(n / 13), 380, 506.5); };
  paint(); setInterval(paint, 66);
  MediaDevices.prototype.getUserMedia = async (want) => { window.__asked = want; return c.captureStream(15); };
}"""
# the browser here draws in software: the model gets its graphics, the club and the wood keep to their plain versions
# (freeze_mirror_check.py looks at those)
PLAIN_PICTURE = """() => {
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, o) { return kind === 'webgl2' && o && o.powerPreference === 'high-performance' ? null : real.call(this, kind, o); };
}"""


def friends():
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "freeze")
    return ["data:image/jpeg;base64," + base64.b64encode(open(os.path.join(here, f"{n}.jpg"), "rb").read()).decode() for n in ("friends", "friends-moved")]


def t_freeze_camera(browser):
    """The phone stood up as the judge: it sees them, turns them to wood, catches the one who moves, and runs the rest by itself."""
    pg = phone(browser, "solo-cam", players=PLAYERS[:3], sound=True)
    # (a phone that doesn't draw the floor in 3D: its film is all the camera's own)
    pg.add_init_script("window.__fzFilm = { wide: 180, fps: 5, floor: false };")
    pg.goto(BASE + "g/freeze-dance/play", wait_until="networkidle")
    pg.wait_for_selector(".fz.is-setup .fz-club.is-ready")
    pg.evaluate(PLAIN_PICTURE)
    pg.evaluate(FAKE_FRIENDS, friends())
    pg.evaluate("window.__fzSaid = []")
    mirror = pg.locator(".fz-mirror")
    ok("手机当裁判" in mirror.inner_text() and mirror.get_attribute("aria-pressed") == "false", "the start screen offers to let the phone judge")
    mirror.click()
    ok(until(lambda: "看到你们了" in pg.locator(".fz-mirror-hint").inner_text(), 25000), f"it sees them ({pg.locator('.fz-foot').inner_text()[:40]!r})")
    ok(pg.evaluate("window.__asked.video.facingMode") == "user" and pg.locator(".fz-cam-view.is-mirror").count() == 1, "through the front camera, as a mirror")
    ok(pg.locator(".fz-club").count() == 0 and pg.locator(".fz-cam video").count() == 1, "its picture in the club's place")
    pg.locator(".game-setup").click()
    ok(pg.locator(".ui-switch", has_text="手机当裁判").get_attribute("aria-pressed") == "true", "the same switch is in the settings")
    pg.keyboard.press("Escape")
    ok(until(lambda: pg.locator(".fz-cam-view.is-wood").count() == 1, 9000), "before the game it shows what it does: the picture turns to wood")
    shot(pg, "fz-cam-ready")
    pg.wait_for_timeout(400)
    pg.get_by_role("button", name="放音乐").click()
    ok(until(lambda: pg.locator(".fz-count").count() == 1, 3000), "three, two, one: time to get back in front of it")
    pg.wait_for_selector(".fz-cut:not([disabled])", timeout=9000)
    shot(pg, "fz-cam-dance")
    pg.wait_for_timeout(500)
    ok(fz_cut(pg), "cut")
    ok("木头人" in pg.locator(".fz-splash").inner_text(), "木头人！ over the picture")
    ok(pg.locator(".fz-pick").count() == 3, "names to tap under it")
    pg.wait_for_timeout(1500)
    pg.evaluate("window.__moves = 1")
    ok(until(lambda: pg.locator(".fz-cam-view.is-held").count() == 1, 7000), "the end of the hold is kept as a photo")
    ok(until(lambda: "抓到 1 个" in pg.locator(".fz-splash").inner_text(), 1500), "the one in the middle moved: caught, and only her")
    ok("红框里动了的是谁" in pg.locator(".fz-foot").inner_text(), "it asks who that is")
    ok(until(lambda: "caught" in [x["line"] for x in pg.evaluate("window.__fzSaid")], 2000), "and says so out loud")
    shot(pg, "fz-cam-photo")
    pg.wait_for_timeout(4600)
    ok(fz_phase(pg) == "judge", "somebody moved: it waits for the name")
    pg.locator(".fz-pick").first.click()
    ok("推倒 1 个" in pg.locator(".game-actions").inner_text(), "a name tapped counts")
    pg.evaluate("window.__moves = 0")
    pg.locator(".game-actions button.btn-primary").click()
    clear_stamps([pg])
    ok(until(lambda: fz_phase(pg) == "dance" and pg.locator(".fz-cam-view.is-held").count() == 0, 6000), "next round: back to the live picture")
    ok(until(lambda: fz_phase(pg) == "freeze", 30000), "the music cuts by itself")
    ok(until(lambda: "没人动" in pg.locator(".fz-splash").inner_text(), 9000), "everyone held still, in a hand that shakes a little: nobody blamed")
    ok(until(lambda: pg.locator(".fz-go").count() == 1, 2000), "it counts down to the next round")
    ok(until(lambda: fz_phase(pg) == "dance", 6000), "which starts by itself")
    ok("clear" in [x["line"] for x in pg.evaluate("window.__fzSaid")], "没人动！ said out loud")
    pg.wait_for_selector(".fz-cut:not([disabled])", timeout=12000)
    pg.wait_for_timeout(300)
    ok(fz_cut(pg), "cut")
    pg.locator(".fz-pick").first.click()
    pg.locator(".game-actions button.btn-primary").click()
    clear_stamps([pg])
    ok(until(lambda: fz_phase(pg) == "end", 5000), "the end")
    ok(pg.locator(".fz-photo").count() >= 1, "with the camera's own photos")
    ok(pg.evaluate("() => [...document.querySelectorAll('video')].every((v) => !v.srcObject)"), "and the camera off")
    shot(pg, "fz-cam-end")
    # the seconds round each cut, as the camera had them, are a film too
    fz_film(pg, "camera")
    errors([pg])
    pg.context.close()


def t_freeze_camera_late(browser):
    """What sees people is 3 MB: on a slow connection the phone says how far it's come and the game goes on without it; when it never comes, it says so and can be asked again."""
    pg = phone(browser, "solo-cam-late", players=PLAYERS[:3], sound=True)
    held = []
    pg.route("**/vision_wasm*.wasm", lambda r: held.append(r))
    pg.goto(BASE + "g/freeze-dance/play", wait_until="networkidle")
    pg.wait_for_selector(".fz.is-setup .fz-club.is-ready")
    pg.evaluate(PLAIN_PICTURE)
    pg.evaluate(FAKE_FRIENDS, friends())
    mirror = pg.locator(".fz-mirror")
    mirror.click()
    ok(until(lambda: re.search(r"裁判在路上 \d+%", pg.locator(".fz-cam-note").inner_text()) and len(held) == 1, 9000), "still on its way: it says so, and how far")
    shot(pg, "fz-cam-late")
    pg.get_by_role("button", name="放音乐").click()
    pg.wait_for_selector(".fz-cut:not([disabled])", timeout=9000)
    pg.wait_for_timeout(400)
    ok(fz_cut(pg), "the music needn't wait for it")
    ok("裁判还没到" in pg.locator(".fz-foot").inner_text(), "and at the cut they're told to judge by eye")
    pg.wait_for_timeout(600)
    pg.locator(".fz-pick").first.click()
    ok("推倒 1 个" in pg.locator(".game-actions").inner_text(), "by tapping a name")
    held.pop().abort()
    ok(until(lambda: pg.locator(".fz-club").count() == 1, 6000), "it never came: the club is back, and the game goes on")
    pg.locator(".game-actions button.btn-primary").click()
    clear_stamps([pg])
    ok(until(lambda: fz_phase(pg) == "dance" and "裁判没请来" in pg.locator(".fz-foot").inner_text(), 6000), "with a word about why")
    pg.context.close()

    pg = phone(browser, "solo-cam-lost", players=PLAYERS[:3], sound=True)
    pg.route("**/vision_wasm*.wasm", lambda r: held.append(r))
    pg.goto(BASE + "g/freeze-dance/play", wait_until="networkidle")
    pg.wait_for_selector(".fz.is-setup .fz-club.is-ready")
    pg.evaluate(PLAIN_PICTURE)
    pg.evaluate(FAKE_FRIENDS, friends())
    mirror = pg.locator(".fz-mirror")
    mirror.click()
    ok(until(lambda: "裁判在路上" in pg.locator(".fz-cam-note").inner_text() and len(held) == 1, 9000), "another phone, before its game")
    held.pop().abort()
    ok(until(lambda: "再试一次" in mirror.inner_text() and "裁判没请来" in pg.locator(".fz-foot").inner_text(), 6000), "before the game: why, and the button tries again")
    pg.unroute("**/vision_wasm*.wasm")
    mirror.click()
    ok(until(lambda: pg.locator(".fz-mirror-hint").count() == 1 and "看到你们了" in pg.locator(".fz-mirror-hint").inner_text(), 25000), "and this time it sees them")
    ok("关摄像头" in mirror.inner_text(), "the button turns it off again")
    pg.context.close()


# Safari now and then gives a camera that runs and a picture that never comes: the first `n` times the page takes its stream here, it's one with nothing in it
DEAD_PICTURE = """(n) => {
  const real = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'srcObject');
  const none = document.createElement('canvas'); none.getContext('2d');
  window.__taken = 0; window.__askedTimes = 0;
  const ask = MediaDevices.prototype.getUserMedia;
  MediaDevices.prototype.getUserMedia = (w) => { window.__askedTimes++; return ask(w); };
  Object.defineProperty(HTMLMediaElement.prototype, 'srcObject', { configurable: true, get() { return real.get.call(this); }, set(s) { real.set.call(this, s && ++window.__taken <= n ? none.captureStream(0) : s); } });
}"""


def t_freeze_camera_stuck(browser):
    """The camera runs and its picture never comes: the page takes its stream again, then asks for the camera again."""
    for dead, asked, how in ((1, 1, "taken again"), (3, 2, "asked for again")):
        pg = phone(browser, f"solo-cam-stuck-{dead}", players=PLAYERS[:3], sound=True)
        pg.goto(BASE + "g/freeze-dance/play", wait_until="networkidle")
        pg.wait_for_selector(".fz.is-setup .fz-club.is-ready")
        pg.evaluate(PLAIN_PICTURE)
        pg.evaluate(FAKE_FRIENDS, friends())
        pg.evaluate(DEAD_PICTURE, dead)
        pg.locator(".fz-mirror").click()
        ok(until(lambda: pg.locator(".fz-mirror-hint").count() == 1 and "看到你们了" in pg.locator(".fz-mirror-hint").inner_text(), 40000), f"no picture: {how}, and it sees them")
        got = pg.evaluate("[window.__taken, window.__askedTimes]")
        ok(got == [dead + 1, asked], f"after {dead} without one ({got})")
        pg.locator(".fz-mirror").click()
        ok(until(lambda: pg.locator(".fz-club").count() == 1, 4000), "off again")
        pg.context.close()


def t_freeze_camera_wechat(browser):
    """In WeChat's own browser, with no camera to be had: the button is there, and says where to open the game instead."""
    ctx = browser.new_context(viewport={"width": 390, "height": 760}, device_scale_factor=2, has_touch=True, is_mobile=True, user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.60(0x18003c2f) NetType/WIFI Language/zh_CN")
    pg = ctx.new_page()
    settings = {"lang": "zh", "sound": False, "music": False, "customPenalty": "", "players": PLAYERS[:3]}
    pg.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s); Object.defineProperty(Navigator.prototype, 'mediaDevices', { get: () => undefined });" % json.dumps(json.dumps(settings)))
    pg._name = "wechat"
    pg.goto(BASE + "g/freeze-dance/play", wait_until="networkidle")
    pg.wait_for_selector(".fz.is-setup .fz-club.is-ready")
    pg.locator(".fz-mirror").click()
    ok(until(lambda: "在 Safari 中打开" in pg.locator(".fz-foot").inner_text(), 3000), "no camera in WeChat: it says where there is one")
    ok(pg.locator(".fz-club").count() == 1, "and the club stays")
    shot(pg, "fz-cam-wechat")
    pg.get_by_role("button", name="放音乐").click()
    ok(until(lambda: fz_phase(pg) == "dance", 3000), "the game goes on without")
    ctx.close()


def t_freeze_online_camera(browser):
    """A phone just watching stands on the table as the camera; when it saw someone move, the table waits for its names."""
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay", "Lu"])
    mia, jay, lu = guests
    everyone = [host] + guests
    lu.locator(".table-btn").click()
    lu.wait_for_timeout(500)
    lu.locator(".ts-tv", has_text=re.compile("投到电视|Put it on a TV")).click(); lu.locator(".cast-phone", has_text=re.compile("我的手机|My phone")).click()
    ok(until(lambda: any(s["id"] == me(lu) and s.get("watch") for s in room(host)["seats"])), "Lu just watches")
    lu.keyboard.press("Escape")
    lu.wait_for_timeout(400)
    start_game(host, everyone, "freeze")
    host.locator(".game-setup").click()
    host.get_by_role("button", name="喝酒版", exact=True).click()
    ok(until(lambda: view(host)["mode"] == "drink"), "drinking mode")
    host.keyboard.press("Escape")
    ok(mia.get_by_role("button", name=re.compile("摄像头裁判")).count() == 0, "a dancer isn't offered the camera")
    lu.evaluate(FAKE_CAMERA)
    ok(until(lambda: lu.locator(".watch").count() == 1, 4000), "Lu's phone shows the big screen's view")
    lu.mouse.click(195, 400)
    lu.get_by_role("button", name="当摄像头裁判").click()
    ok(until(lambda: view(host)["cam"] == me(lu), 4000), "Lu's phone is the camera")
    ok(until(lambda: lu.locator(".watch").count() == 0, 4000), "and shows the camera's screen instead")
    ok(until(lambda: lu.locator(".fz-cam video").count() == 1 and "没看到人" in lu.locator(".fz-cam").inner_text(), 20000), "its picture, with the model running: nobody in it")
    ok(until(lambda: "Lu 的手机在当摄像头裁判" in mia.locator(".fz").inner_text(), 3000), "the others are told")
    shot(lu, "fz-netcam-ready")
    # the camera says it saw two move (its picture has nobody in it, so the count is changed on the way out)
    lu.evaluate(r"""() => { const send = WebSocket.prototype.send; WebSocket.prototype.send = function (d) {
      if (typeof d === 'string' && d.includes('"camsaw"')) d = d.replace(/"n":\s*\d+/, '"n":2'); return send.call(this, d); }; }""")
    host.get_by_role("button", name=re.compile("放音乐")).click()
    ok(until(lambda: view(host)["phase"] == "dance", 4000), "dancing")
    ok(lu.locator(".fz-club").count() == 0 and lu.locator(".fz-cam").count() == 1, "the camera's phone shows its picture, not the club")
    ok(until(lambda: view(host)["phase"] == "freeze", 22000), "the music cut")
    ok(until(lambda: "木头人" in lu.locator(".fz-splash").inner_text(), 2000), "木头人！ over its picture")
    ok(until(lambda: view(host)["phase"] == "check", 6000), "it saw two move: the table waits")
    ok(until(lambda: "摄像头看到 2 人动了，Lu 在对名字" in mia.locator(".fz-check").inner_text(), 3000), "every phone says why")
    ok(until(lambda: "Lu 在对名字" in jay.locator(".fz-check").inner_text(), 3000), "Jay's too")
    ok(lu.locator(".fz-cam-view.is-held").count() == 1, "Lu's phone shows the photo")
    lu.locator(".fz-pick", has_text="Mia").click()
    ok(until(lambda: me(mia) in view(host)["moved"], 3000), "Lu names Mia")
    shot(lu, "fz-netcam-check")
    ok(view(host)["phase"] == "check", "still waiting for Lu")
    lu.get_by_role("button", name="好了，判吧").click()
    ok(until(lambda: view(host)["phase"] == "result", 3000), "judged")
    ok(view(host)["moved"] == [me(mia)], "Mia drinks")
    clear_stamps(everyone, wait=False)
    lu.get_by_role("button", name="不当摄像头了").click()
    ok(until(lambda: view(host)["cam"] is None, 3000), "Lu's phone stands down")
    ok(until(lambda: lu.locator(".watch").count() == 1, 4000), "back to the big screen's view")
    ok(until(lambda: lu.evaluate("() => [...document.querySelectorAll('video')].every((v) => !v.srcObject)"), 3000), "the camera is off")
    errors(everyone)
    for g in everyone:
        g.context.close()


# ------------------------------------------------------------------ limbo

# A stand-in motion sensor: the page hears an orientation reading every 50 ms, with the phone held
# at window.__beta (90 = upright; leaning back L degrees is 90 - L) and window.__gamma (0 unless
# tilted sideways, see tilt_to); with window.__alpha set, also which way it faces (a phone without a
# compass sends none, and then nothing starts by itself). Headless Chromium has no sensor and its
# DeviceOrientationEvent ignores the values it's given, so a plain event carries them.
FAKE_TILT = """() => {
  if (window.__tilt) return;
  window.__beta = 90;
  window.__gamma = 0;
  window.__tilt = setInterval(() => {
    const e = new Event('deviceorientation');
    if (window.__alpha !== undefined) Object.defineProperty(e, 'alpha', { value: window.__alpha });
    Object.defineProperty(e, 'beta', { value: window.__beta });
    Object.defineProperty(e, 'gamma', { value: window.__gamma });
    window.dispatchEvent(e);
  }, 50);
}"""

# A stand-in player for Limbo's variants, on top of the stand-in sensor: every 40 ms it does what the
# sign on screen asks (its data-target, data-band and data-want). It leans a little past a still bar
# and holds dead still (so 稳住 passes too), right on a moving bar's live angle (跟着动的杆), and a
# little past the side asked for (歪着过). window.__auto = false stands it up straight; so does no
# sign on screen (between turns, as a player hands the phone on or stands for the count-in: the
# phone reads them standing then, and a lean held from the last turn would count as their standing).
AUTO_PLAYER = """() => {
  window.__auto = true;
  if (window.__autoT) return;
  window.__autoT = setInterval(() => {
    if (!window.__auto) { window.__beta = 90; window.__gamma = 0; return; }
    const g = document.querySelector('.gauge[data-target]');
    if (!g) { window.__beta = 90; window.__gamma = 0; return; }
    const t = +g.dataset.target;
    const lean = g.dataset.band !== undefined ? t : Math.min(88, t + 3);
    const want = +(g.dataset.want || 0);
    const side = want + Math.sign(want) * 4;
    const r = Math.PI / 180, L = lean * r, S = side * r;
    window.__beta = Math.asin(Math.cos(L) * Math.cos(S)) / r;
    window.__gamma = Math.atan2(Math.cos(L) * Math.sin(S), Math.sin(L)) / r;
  }, 40);
}"""


def fake_sensor(pg):
    # newer Chromium asks DeviceOrientationEvent.requestPermission(), like iOS; let it say yes
    pg.context.grant_permissions(["accelerometer", "gyroscope", "magnetometer"])
    pg.evaluate(FAKE_TILT)


def lean_to(pg, deg):
    pg.evaluate("(d) => { window.__beta = 90 - d; }", deg)


# A stand-in for the motion sensor as well (走过去 counts steps by it): the earth's pull the way the stand-in
# tilt has the phone, sixty times a second, and a dip and a rise of it for every foot that comes down
# (window.__steps has when, in seconds).
FAKE_WALK = """() => {
  if (window.__motion) return;
  window.__steps = [];
  window.__motion = setInterval(() => {
    const t = performance.now() / 1000;
    const b = ((window.__beta ?? 90) * Math.PI) / 180;
    let push = 0;
    for (const w of window.__steps) if (Math.abs(t - w) < 0.25) push -= 0.75 * (1 + Math.cos((Math.PI * (t - w)) / 0.25));
    const along = (k) => ({ x: 0, y: Math.sin(b) * k, z: Math.cos(b) * k });
    const e = new Event('devicemotion');
    Object.defineProperty(e, 'accelerationIncludingGravity', { value: along(9.8 + push) });
    Object.defineProperty(e, 'acceleration', { value: along(push) });
    window.dispatchEvent(e);
  }, 16);
}"""


def steps_of(pg):
    """How many steps the phone on their chest has counted (None when nobody is walking)."""
    g = pg.locator(".gauge[data-steps]")
    return int(g.get_attribute("data-steps")) if g.count() else None


def step(pg):
    """A foot comes down."""
    pg.evaluate("() => window.__steps.push(performance.now() / 1000 + 0.26)")


def held(pg, alpha, beta):
    """The phone as it is held: facing `alpha` (degrees round), tipped back `beta` (90 is upright)."""
    pg.evaluate("([a, b]) => { window.__alpha = a; window.__beta = b; window.__gamma = 0; }", [alpha, beta])


def tilt_to(pg, lean, side=0):
    """Lean back `lean` degrees and tilt `side` degrees to the side (right is positive), as beta and gamma."""
    L, S = math.radians(lean), math.radians(side)
    beta = math.degrees(math.asin(math.cos(L) * math.cos(S)))
    gamma = math.degrees(math.atan2(math.cos(L) * math.sin(S), math.sin(L)))
    pg.evaluate("([b, g]) => { window.__auto = false; clearInterval(window.__autoT); window.__autoT = 0; window.__beta = b; window.__gamma = g; }", [beta, gamma])


def auto(pg):
    pg.evaluate(AUTO_PLAYER)


def target_of(pg):
    return int(pg.locator(".lb-blind-target:not(.lbs-under)").first.inner_text().strip().rstrip("°"))


def gauge_target(pg):
    return float(pg.locator(".gauge[data-target]").get_attribute("data-target"))


def gauge_want(pg):
    return int(pg.locator(".gauge[data-target]").get_attribute("data-want") or 0)


def limbo_up(pg):
    """The stage is drawn (3D where there is a graphics chip; here, drawn flat)."""
    pg.wait_for_selector(".lbs.is-up", timeout=20000)


def said(pg):
    """The giant word and the small sign over it."""
    return pg.locator(".lbs-word").inner_text() if pg.locator(".lbs-word").count() else ""


def lean_read(pg):
    return pg.locator(".gauge-read").first.inner_text().strip()


def champion(pg, who, timeout=9000):
    return until(lambda: pg.locator(".lb-champ").count() == 1 and who in pg.locator(".lb-champ").inner_text(), timeout)


def poses(pg):
    """What everybody on the stage is doing, by player id."""
    return {p["id"]: p["pose"] for p in (pg.evaluate("() => (window.__limbo3d || {}).poses || []"))}


def on_stage(pg, who):
    """Where somebody's face is on the page, and the look on it."""
    return pg.evaluate("(id) => { const r = document.querySelector('.lbs').getBoundingClientRect(); const p = window.__limbo3d.people.find((x) => x.id === id); return { x: r.left + p.px, y: r.top + p.py, face: p.face }; }", who)


def limbo_keep(pg, tag, turns=1):
    """
    What there is to keep of a game, in one sheet: the best of it as a film (made on this phone, with sound,
    while the stage behind stands still), and the end of it as a poster; each with a way to hand it over, and
    the stage is as it was after. (The film here is a small one with fewer pictures in it.)
    """
    pg.evaluate("window.__limboFilm = { wide: 270, fps: 10 }")
    before = pg.evaluate("() => { const c = document.querySelector('canvas.lbs-3d'); return [c.width, c.height]; }")
    pg.locator(".lb-keep").click()
    sheet = pg.locator(".ui-sheet:has(.lb-keeps)")
    waits = "() => { const e = document.querySelector('.lb-film-wait'), c = document.querySelector('.lb-film canvas'); return e ? [+e.getAttribute('aria-valuenow'), !!c && c.getClientRects().length > 0] : [-1, false]; }"
    ok(until(lambda: pg.evaluate(waits)[0] >= 0, 3000), f"{tag}: the film is being made, and says how much of it is")
    ok(until(lambda: 10 < pg.evaluate(waits)[0] < 90, 60000, 40), f"{tag}: getting on with it")
    # called off half way: nothing goes on behind the closed sheet, and it starts over when it's asked for again
    sheet.get_by_role("button", name="关闭").last.click()
    ok(until(lambda: pg.locator("dialog[open]").count() == 0 and pg.evaluate(waits)[0] <= 0, 3000), f"{tag}: closed half way, it's called off")
    pg.locator(".lb-keep").click()
    ok(until(lambda: pg.evaluate(waits)[0] == 0, 1500, 30), f"{tag}: asked for again, it starts over")
    ok(until(lambda: 20 < pg.evaluate(waits)[0] < 90 and pg.evaluate(waits)[1], 60000, 40), f"{tag}: and can be watched as it's made")
    ok(until(lambda: pg.locator(".lb-film video").count() == 1, 120000), f"{tag}: the film is there")
    ok(until(lambda: pg.evaluate("() => { const v = document.querySelector('.lb-film video'); return v.readyState >= 2 && !v.paused && v.currentTime > 0.2; }"), 8000), f"{tag}: and plays")
    film = pg.evaluate("""async () => {
      const v = document.querySelector('.lb-film video');
      const bytes = await (await fetch(v.src)).arrayBuffer();
      const heard = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(bytes.slice(0)).then((a) => { let most = 0; for (const x of a.getChannelData(0)) most = Math.max(most, Math.abs(x)); return [Math.round(a.duration * 10) / 10, Math.round(most * 100) / 100]; }, () => null);
      return { shape: v.videoWidth / v.videoHeight, secs: v.duration, kb: Math.round(bytes.byteLength / 1024), heard };
    }""")
    ok(abs(film["shape"] - 9 / 16) < 0.01 and 5.8 + 3.4 * turns < film["secs"] < 6.5 + 4.9 * turns, f"{tag}: upright, {film['secs']:.1f} seconds of it ({turns} turn{'s' if turns > 1 else ''}), {film['kb']} KB")
    # (a browser that can't write sound a phone will play brings an encoder along)
    ok(film["heard"] and abs(film["heard"][0] - film["secs"]) < 0.3 and film["heard"][1] > 0.4, f"{tag}: with sound all through ({film['heard']})")
    ok(sheet.locator("button", has_text=re.compile("发给朋友|保存视频")).count() == 1, f"{tag}: a share or save button")
    shot(pg, f"lb-film-{tag.replace(' ', '-')}")
    sheet.get_by_role("radio", name="海报").click()
    ok(until(lambda: pg.locator(".lb-poster img").is_visible(), 15000), f"{tag}: the poster is drawn")
    ok(pg.evaluate("() => document.querySelector('.lb-film video').paused"), f"{tag}: and the film waits")
    size = pg.evaluate("() => { const i = document.querySelector('.lb-poster img'); return [i.naturalWidth, i.naturalHeight, i.src.slice(0, 15), Math.round(i.src.length / 1400)]; }")
    ok(pg.evaluate("() => window.__limbo3d.shot") == "top", f"{tag}: with the champion on the stage behind it")
    ok(size[:3] == [1080, 1440, "data:image/jpeg"] and 60 < size[3] < 900, f"{tag}: three by four, a JPEG of {size[3]} KB")
    ok(sheet.locator("button", has_text=re.compile("发给朋友|保存图片")).count() == 1, f"{tag}: a share or save button for that one")
    shot(pg, f"lb-poster-{tag.replace(' ', '-')}")
    sheet.get_by_role("button", name="关闭").last.click()
    ok(until(lambda: not pg.locator(".lb-poster img").is_visible(), 3000), f"{tag}: and away again")
    after = pg.evaluate("() => { const c = document.querySelector('canvas.lbs-3d'); return [c.width, c.height]; }")
    # (a slow machine may have gone down a step in sharpness meanwhile)
    ok(after[0] <= before[0] and abs(after[0] / after[1] - before[0] / before[1]) < 0.01, f"{tag}: the stage is its own size again {after}")
    pg.locator(".lb-keep").click()
    ok(until(lambda: pg.locator(".lb-film video").count() == 1 or pg.locator(".lb-poster img").is_visible(), 2500) and pg.evaluate(waits)[0] < 0, f"{tag}: opened again, the film is still there")
    sheet.get_by_role("button", name="关闭").last.click()
    until(lambda: pg.locator("dialog[open]").count() == 0, 3000)


def limbo_mode(pg, name):
    """The way to play: one line over the button says what is on, and the others are in its sheet; one tap there and it's on."""
    pg.locator(".lb-set").click()
    ok(until(lambda: pg.locator(".lb-mode").first.is_visible() and pg.locator(".lb-mode[aria-pressed=true]").count() == 1, 3000), "the ways to play, the one that's on marked")
    pg.locator(".lb-mode").filter(has_text=re.compile("^" + re.escape(name))).click()
    ok(until(lambda: name in pg.locator(".lb-set").inner_text() and pg.locator("dialog[open] .lb-modes").count() == 0, 4000), f"[{name}] picked, and the sheet is gone")


def their_turn(pg, name):
    """The giant word says whose turn it is."""
    return until(lambda: pg.locator(".lb-turn-name").count() == 1 and name in pg.locator(".lb-turn-name").inner_text(), 6000)


def t_limbo_single(browser):
    pg = phone(browser, "solo", players=PLAYERS[:2])
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    limbo_up(pg)
    pg.wait_for_timeout(600)
    shot(pg, "lb-setup")
    ok(pg.locator(".lb-how li").count() == 3, "how it goes, in three pictures")
    # the phone is the judge: with nothing to measure with (headless Chromium hears no sensor) it won't start
    pg.get_by_role("button", name="放音乐，开始").click()
    ok(until(lambda: pg.locator(".lb [role=alert]").count() == 1, 5000), "no sensor: the phone says so")
    pg.wait_for_timeout(300)
    ok(pg.locator(".lb[data-phase=setup]").count() == 1 and "真杆子" in pg.locator(".lb [role=alert]").inner_text(), "and doesn't start; it points at the real bar")
    shot(pg, "lb-nosensor")
    fake_sensor(pg)
    pg.get_by_role("button", name="放音乐，开始").click()
    pg.wait_for_selector(".lb[data-phase=ready]", timeout=6000)
    ok(pg.locator(".lb [role=alert]").count() == 0, "with a sensor it starts, the note gone")
    ok(until(lambda: "20°" in said(pg) and "第 1 杆" in said(pg), 1500), "the first bar has the stage to itself for a moment")
    ok(their_turn(pg, "Steve"), "then whose turn it is, as big as the screen")
    ok("胸口" in pg.locator(".lb-do").inner_text() and "20°" in pg.locator(".lb-ask").inner_text(), "and what to do")
    pg.wait_for_timeout(700)
    shot(pg, "lb-turn")
    # while they wait: anybody on the stage can be poked, and the picture leans with the phone in the hand
    mia = on_stage(pg, "p1")
    pg.touchscreen.tap(mia["x"], mia["y"])
    ok(until(lambda: on_stage(pg, "p1")["face"] == "joy", 1500), "Mia, watching, is poked: she jumps for it")
    tilt_to(pg, 35, 0)
    pg.wait_for_timeout(500)
    straight = pg.evaluate("() => window.__limbo3d.yaw")
    tilt_to(pg, 35, 20)
    ok(until(lambda: pg.evaluate("() => window.__limbo3d.yaw") < straight - 4, 1500), "the phone's right side dips: the picture turns with it")
    ok(until(lambda: abs(pg.evaluate("() => window.__limbo3d.yaw") - straight) < 2, 9000), "held like that a while, that's the way it's held: straight again")
    tilt_to(pg, 0, 0)
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb-count")
    shot(pg, "lb-count")
    pg.wait_for_selector(".lb .gauge", timeout=6000)
    shot(pg, "lb-try")
    ok(pg.locator(".game-actions button").count() == 0, "nothing to tap: the phone decides")
    lean_to(pg, 12)
    ok(until(lambda: lean_read(pg) == "12°", 2000) and "再往后仰" in pg.locator(".gauge-note").inner_text(), "the room reads how far back he is and what to shout")
    lean_to(pg, gauge_target(pg) + 4)
    ok(until(lambda: pg.locator(".gauge.is-over").count() == 1 and "撑住" in pg.locator(".gauge-note").inner_text(), 2000), "at the bar the picture lights up: hold it")
    ok(until(lambda: pg.locator(".lb-verdict.is-pass").count() == 1, 6000), "Steve leans past the bar and holds it: through")
    lean_to(pg, 0)
    pg.get_by_role("button", name=re.compile("下一个")).click()
    ok(their_turn(pg, "Mia"), "Mia's turn")
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb .gauge", timeout=6000)
    ok(until(lambda: pg.locator(".lb-verdict.is-fail").count() == 1, 20000), "Mia stays upright: time's up, she didn't make it")
    pg.get_by_role("button", name="这一杆结束").click()
    pg.wait_for_timeout(600)
    clear_stamps([pg])
    ok(champion(pg, "Steve"), "Steve clears, Mia misses: Steve is champion")
    ok(pg.locator(".lb-board").count() == 0, "with the screen to himself first")
    ok(until(lambda: pg.evaluate("() => window.__limbo3d.stars") > 20, 6000, 60), "and it's a record: fireworks")
    ok(until(lambda: pg.locator(".lb-board li").count() == 2, 6000) and "Steve" in pg.locator(".lb-board li").first.inner_text() and "20°" in pg.locator(".lb-board li").first.inner_text(), "then the standings, the deepest bar by each name")
    ok("新纪录" in pg.locator(".lb-record").inner_text(), "the first game sets this phone's record")
    pg.wait_for_timeout(600)
    shot(pg, "lb-end")
    stage = lambda: pg.evaluate("() => { const s = window.__limbo3d; const p = s.poses.find((x) => x.at === 'bar'); return [s.shot, p ? p.id : null, p ? p.lean || 0 : 0]; }")
    ok(until(lambda: "回放" in said(pg) and "Steve" in said(pg), 9000), "left alone, it plays the best of the game again")
    ok(until(lambda: stage()[:2] == ["lean", "p0"] and stage()[2] > 12, 6000), f"Steve leaning back as he did ({stage()})")
    # (the poster is of the champion, whatever is playing when it's asked for)
    limbo_keep(pg, "one phone")
    ok(until(lambda: "回放" in said(pg), 9000), "and it goes on once the poster is away")
    pg.get_by_role("button", name="再来一局").click()
    # (it takes turns there with the hint about tapping somebody, not quite five seconds each)
    ok(until(lambda: "这部手机的纪录 20°" in said(pg), 11000), "which the start of the next game remembers")
    errors([pg])
    pg.context.close()


def t_limbo_upright(browser):
    """A phone laid on its side turns the page back, so the game stays the way the player's body is; one that only says it is turned doesn't."""
    pg = phone(browser, "upright", players=PLAYERS[:2])
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    limbo_up(pg)
    cdp = pg.context.new_cdp_session(pg)

    def lie(w, h, kind, angle):
        cdp.send("Emulation.setDeviceMetricsOverride", {"width": w, "height": h, "deviceScaleFactor": 2, "mobile": True, "screenOrientation": {"type": kind, "angle": angle}})
        pg.wait_for_timeout(350)
        return pg.evaluate("() => ({ turned: document.documentElement.dataset.turned ?? '', wide: Math.round(document.body.offsetWidth), wants: document.body.innerText.includes('横过来') })")

    ok(lie(390, 844, "portraitPrimary", 0)["turned"] == "", "upright: as it is")
    a, b = lie(844, 390, "landscapePrimary", 90), lie(844, 390, "landscapeSecondary", 270)
    ok(a["turned"] == "ccw" and b["turned"] == "cw" and a["wide"] == b["wide"] == 390, f"on either side the page turns back against it, as narrow as before ({a['wide']}, {b['wide']})")
    ok(not a["wants"], "and nobody is asked to turn the phone")
    shot(pg, "lb-upright")
    ok(lie(390, 844, "portraitPrimary", 90)["turned"] == "", "a screen that says 90 while it stands upright isn't turned")
    ok(lie(844, 390, "landscapePrimary", 90)["turned"] == "ccw" and lie(390, 844, "portraitPrimary", 0)["turned"] == "", "and stood up again, it's as it was")
    # a sheet over a game under way lies the same way as the page, laid out for a phone held upright
    fake_sensor(pg)
    pg.get_by_role("button", name="放音乐，开始").click()
    pg.wait_for_selector(".lb[data-phase=ready]", timeout=9000)
    lie(844, 390, "landscapePrimary", 90)
    pg.locator(".ui-hall").first.click()
    pg.wait_for_selector("dialog[open] .game-tally-actions", timeout=5000)
    pg.wait_for_timeout(600)
    r = pg.evaluate("() => { const b = [...document.querySelectorAll('dialog[open] .game-tally-actions > button')].map((x) => x.getBoundingClientRect()); const on = b.every((r) => r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight); return { n: b.length, on, main: Math.round(b.at(-1).height) }; }")
    ok(r["n"] == 3 and r["on"] and r["main"] > 320, f"the tally lies with it, its three ways on all on the screen and the main one right across ({r})")
    shot(pg, "lb-upright-tally")
    ok(not pg._errs, f"no page errors {pg._errs[:2]}")
    pg.context.close()


def t_limbo_handsfree(browser):
    # a phone that can tell which way it faces needs no tapping: read it, turn it round onto the chest, and it counts in
    pg = phone(browser, "handsfree", players=PLAYERS[:2])
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    limbo_up(pg)
    fake_sensor(pg)
    held(pg, 0, 58)
    pg.get_by_role("button", name="放音乐，开始").click()
    ok(their_turn(pg, "Steve"), "Steve reads whose turn it is")
    ok(until(lambda: "站稳就开始" in pg.locator(".lb-do").inner_text(), 2000), "the phone says it begins by itself")
    pg.wait_for_timeout(700)
    ok(pg.locator(".lb-count").count() == 0, "while he reads it, nothing starts")
    held(pg, 178, 88)
    ok(until(lambda: pg.locator(".lb-count").count() == 1, 2500), "turned round onto his chest and still: it counts in")
    held(pg, 4, 60)
    ok(until(lambda: pg.locator(".lb[data-phase=ready]").count() == 1, 2500), "turned back before the count is out: it was only being shown to someone")
    pg.wait_for_timeout(500)
    held(pg, 182, 88)
    pg.wait_for_selector(".lb .gauge", timeout=9000)
    held(pg, 182, 90 - 25)
    ok(until(lambda: pg.locator(".lb-verdict.is-pass").count() == 1, 6000), "Steve leans back: through")
    held(pg, 182, 88)
    pg.wait_for_timeout(4400)
    ok(pg.locator(".lb-verdict").count() == 1 and pg.locator(".lb-soon").count() == 0, "still on his chest, where he can't see it: how it went stays up")
    held(pg, 2, 50)
    ok(until(lambda: pg.locator(".lb-soon").count() == 1, 1500), "he takes it off to look: the button fills up to the next turn")
    pg.wait_for_timeout(1500)
    ok(pg.locator(".lb-verdict").count() == 1, "with time to see it")
    ok(until(lambda: pg.locator(".lb-turn-name").count() == 1 and "Mia" in pg.locator(".lb-turn-name").inner_text(), 3000), "nobody presses anything: it's Mia's turn")
    held(pg, 20, 55)
    pg.wait_for_timeout(700)
    held(pg, 205, 87)
    ok(until(lambda: pg.locator(".lb-count").count() == 1, 2500), "Mia reads it and puts it on hers: it counts her in")
    pg.wait_for_selector(".lb .gauge", timeout=9000)
    held(pg, 205, 90 - 25)
    ok(until(lambda: pg.locator(".lb-verdict.is-pass").count() == 1, 6000), "Mia's through too")
    t0 = time.time()
    held(pg, 205, 88)
    ok(until(lambda: "38°" in said(pg) and "全过了，降两格" in said(pg), 12000, 60) and 6 < time.time() - t0 < 10.5, f"she keeps it on: after a while it goes on anyway ({time.time() - t0:.1f}s), and as they both made it, two notches down")
    ok(their_turn(pg, "Steve"), "Steve's turn again")
    pg.wait_for_timeout(1500)
    ok(pg.locator(".lb-count").count() == 0, "still on Mia's chest: it waits")
    errors([pg])
    pg.context.close()


def t_limbo_alone(browser):
    # somebody practising alone never takes the phone off: standing straight again is enough for the next bar
    pg = phone(browser, "alone", players=PLAYERS[:1])
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    limbo_up(pg)
    fake_sensor(pg)
    held(pg, 0, 58)
    pg.get_by_role("button", name="放音乐，开始").click()
    ok(until(lambda: pg.locator(".lb-ask").count() == 1, 6000), "one player can start")
    pg.wait_for_timeout(500)
    held(pg, 180, 88)
    pg.wait_for_selector(".lb .gauge", timeout=9000)
    first = gauge_target(pg)
    held(pg, 180, 90 - 25)
    ok(until(lambda: pg.locator(".lb-verdict.is-pass").count() == 1, 6000), "leans back: through")
    pg.wait_for_timeout(5200)
    ok(pg.locator(".lb-count").count() == 0, "still leaning back: the next bar waits")
    held(pg, 180, 88)
    ok(until(lambda: pg.locator(".lb-count").count() == 1, 9000), "straight again with the phone still on: it counts in the next bar")
    pg.wait_for_selector(".lb .gauge", timeout=9000)
    ok(gauge_target(pg) > first, f"and that one is lower ({first} then {gauge_target(pg)})")
    ok(until(lambda: pg.locator(".lb-verdict.is-fail").count() == 1, 20000), "stays up this time: not through")
    ok(until(lambda: pg.locator(".lb-champ").count() == 1 and "20°" in said(pg) and "你过了 1 杆" in said(pg), 9000), "nobody to wait for: how far it got")
    ok(until(lambda: pg.evaluate("() => window.__limbo3d.shot") == "top" and poses(pg)["p0"] == "champ", 3000) and "新纪录" in pg.locator(".lb-record").inner_text(), "and as nobody went deeper on this phone, up on the plinth with the crown")
    errors([pg])
    pg.context.close()


def t_limbo_fall_single(browser):
    # lean much too far past the bar and you go over backwards; and standing straight is where a lean starts from
    pg = phone(browser, "fall", players=PLAYERS[:2])
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    limbo_up(pg)
    fake_sensor(pg)
    pg.get_by_role("button", name="放音乐，开始").click()
    ok(until(lambda: pg.locator(".lb-ask").count() == 1 and "别仰过 40°" in pg.locator(".lb-ask").inner_text(), 6000), "before the turn it says where the first bar's fall line is (40°)")
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb-count")
    ok(until(lambda: "站直" in pg.locator(".lb-foot").inner_text(), 2000), "the count-in: stand straight")
    pg.wait_for_selector(".lb .gauge", timeout=6000)
    target = gauge_target(pg)
    ok(pg.locator(".gauge").get_attribute("data-fall") == str(int(target) + 20), "the fall line is 20° past the bar")
    ok(pg.locator(".lb-stood").count() == 0, "Steve stood straight at 0°: nothing to say about it")
    lean_to(pg, target + 17)
    ok(until(lambda: "is-far" in (pg.locator(".gauge").get_attribute("class") or "") and "回来一点" in pg.locator(".gauge-note").inner_text(), 1500), "17° past the bar: the picture goes red, come back up")
    lean_to(pg, target + 26)
    ok(until(lambda: pg.locator(".lb-verdict.is-fail").count() == 1, 3000) and "摔了" in pg.locator(".lb-verdict").inner_text(), "Steve leans 26° past it and stays: over backwards, out")
    pg.wait_for_timeout(900)
    shot(pg, "lb-fall")
    lean_to(pg, 0)
    pg.get_by_role("button", name=re.compile("下一个")).click()
    # Mia's chest slopes: the phone reads 16° on her standing straight, which counts as 10°
    lean_to(pg, 16)
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb .gauge", timeout=6000)
    ok(until(lambda: pg.locator(".lb-stood").count() == 1, 1500) and "读 16°，按 10° 算" in pg.locator(".lb-stood").inner_text(), "Mia stood at 16°: it says that counts as 10°")
    ok(until(lambda: lean_read(pg) == "10°", 1500), "and reads 10° while she stands there")
    # 20° from 16° standing takes 25° on the phone: at 22 she isn't there yet
    lean_to(pg, 22)
    pg.wait_for_timeout(1700)
    ok(pg.locator(".lb-verdict").count() == 0 and lean_read(pg) == "16°", "22° on the phone counts as 16°: not under the 20° bar yet")
    lean_to(pg, 30)
    ok(until(lambda: pg.locator(".lb-verdict.is-pass").count() == 1, 4000), "30° on the phone, 25° counted: under")
    lean_to(pg, 0)
    pg.get_by_role("button", name="这一杆结束").click()
    ok(until(lambda: pg.locator(".stamp-layer").count() == 1, 3000) and "仰过头，摔了" in pg.locator(".stamp-layer").inner_text(), "Steve's penalty says why: leaned too far and fell")
    clear_stamps([pg])
    ok(champion(pg, "Mia"), "Mia is champion")
    ok(until(lambda: "水花最大" in pg.locator(".lb-board").inner_text(), 6000), "and Steve made the biggest splash")
    errors([pg])
    pg.context.close()


def marks(pg):
    """Who has a mark by their name on this stage: their own bar is two notches higher."""
    return sorted(p["id"] for p in pg.evaluate("() => window.__limbo3d.poses") if p.get("mark") == "↑2")


def bar_up(pg):
    """The angle the stage's bar is at."""
    return pg.evaluate("() => window.__limbo3d.bar")


def t_limbo_any_way_up(browser):
    # handed over and pressed on in a hurry the phone lands upside down or on its side as well: whoever stands straight stands
    # straight (they read as lying flat, and went over backwards before they had moved)
    pg = phone(browser, "way", players=PLAYERS[:3])
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    limbo_up(pg)
    fake_sensor(pg)
    pg.get_by_role("button", name="放音乐，开始").click()
    for name, side, how in (("Steve", 180, "upside down"), ("Mia", 90, "on its side"), ("Jay", -90, "on its other side")):
        ok(their_turn(pg, name), f"{name}'s turn")
        pg.get_by_role("button", name="准备好了").click()
        tilt_to(pg, 0, side)
        pg.wait_for_selector(".lb .gauge", timeout=6000)
        pg.wait_for_timeout(1200)
        ok(pg.locator(".lb-verdict").count() == 0 and int(lean_read(pg).rstrip("°")) <= 2, f"the phone {how}: {name} stands there, and nothing happens")
        tilt_to(pg, 24, side)
        ok(until(lambda: pg.locator(".lb-verdict.is-pass").count() == 1, 6000), "a lean is a lean")
        tilt_to(pg, 0, 0)
        pg.wait_for_timeout(300)
        pg.get_by_role("button", name=re.compile("下一个|这一杆结束")).click()
    ok(until(lambda: "30°" in said(pg) or "38°" in said(pg), 6000), "all three are through: the next bar")
    errors([pg])
    pg.context.close()


def t_limbo_last_second(browser):
    # the clock runs out on somebody who is down there holding it: they may finish; and on somebody who lets go, it doesn't wait
    pg = phone(browser, "last", players=PLAYERS[:2])
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    limbo_up(pg)
    fake_sensor(pg)
    pg.get_by_role("button", name="放音乐，开始").click()
    left = lambda: re.search(r"(\d+) 秒", said(pg))
    for name in ("Steve", "Mia"):
        ok(their_turn(pg, name), f"{name}'s turn")
        pg.get_by_role("button", name="准备好了").click()
        pg.wait_for_selector(".lb .gauge", timeout=6000)
        ok(until(lambda: left() and int(left().group(1)) <= 1, 17000, 40), "one second left")
        pg.wait_for_timeout(350)
        lean_to(pg, 24)
        if name == "Steve":
            ok(until(lambda: pg.locator(".lb-verdict").count() == 1, 4000) and pg.locator(".lb-verdict.is-pass").count() == 1, "he gets down there in time and holds it: through, a moment after the clock")
        else:
            pg.wait_for_timeout(500)
            lean_to(pg, 0)
            ok(until(lambda: pg.locator(".lb-verdict.is-fail").count() == 1, 2500), "she comes up again: out, at once")
        lean_to(pg, 0)
        pg.wait_for_timeout(300)
        pg.get_by_role("button", name=re.compile("下一个|这一杆结束")).click()
    errors([pg])
    pg.context.close()


# A page out of sight: the phone's screen went off, or another app is in front of it.
DARK = """(on) => {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (on ? "hidden" : "visible") });
  Object.defineProperty(document, "hidden", { configurable: true, get: () => on });
  document.dispatchEvent(new Event("visibilitychange"));
}"""


def t_limbo_dark(browser):
    # the side button against a chest, a call: the screen goes off in the middle of a turn, and nobody can see or hear the phone.
    # It doesn't count, whoever it was is still up, and nothing goes on by itself in the dark
    pg = phone(browser, "dark", players=PLAYERS[:2])
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    limbo_up(pg)
    fake_sensor(pg)
    at = lambda: pg.locator(".lb").get_attribute("data-phase")
    pg.get_by_role("button", name="放音乐，开始").click()
    ok(their_turn(pg, "Steve"), "Steve's turn")
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb .gauge", timeout=6000)
    lean_to(pg, 15)
    pg.wait_for_timeout(600)
    pg.evaluate(DARK, True)
    ok(until(lambda: at() == "ready", 1500), "the screen goes off as he leans: his turn stops there")
    pg.evaluate(DARK, False)
    lean_to(pg, 2)
    pg.wait_for_timeout(700)
    ok(at() == "ready" and "刚才黑屏了" in said(pg) and their_turn(pg, "Steve"), "back again: that one doesn't count, and it's still his turn")
    shot(pg, "lb-dark")
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb-count")
    pg.evaluate(DARK, True)
    pg.wait_for_timeout(3200)
    ok(at() == "ready", "off again while it counts him in: the count doesn't go on in the dark")
    pg.evaluate(DARK, False)
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb .gauge", timeout=6000)
    lean_to(pg, 24)
    ok(until(lambda: pg.locator(".lb-verdict.is-pass").count() == 1, 6000), "the third time he gets through")
    lean_to(pg, 0)
    pg.get_by_role("button", name=re.compile("下一个")).click()
    ok(their_turn(pg, "Mia") and "黑屏" not in said(pg), "and then it's Mia's turn, like any other")
    errors([pg])
    pg.context.close()


def t_limbo_ease(browser):
    # for whoever is stiff, small or old: a bar two notches higher, picked with a tap on them before the game (ease.ts)
    pg = phone(browser, "ease", players=PLAYERS[:3])
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    limbo_up(pg)
    fake_sensor(pg)
    ok("点小人" in said(pg) and pg.locator(".lb-ease").count() == 0 and marks(pg) == [], "the sign says there is something to tap for, and nobody has it yet")
    start = pg.get_by_role("button", name="放音乐，开始")
    where = start.bounding_box()

    def tap(who):
        p = on_stage(pg, who)
        pg.touchscreen.tap(p["x"], p["y"])

    tap("p1")
    ok(until(lambda: pg.locator(".lb-ease").count() == 1, 2000) and "Mia的横杆高两格" in pg.locator(".lb-ease").inner_text(), "Mia is tapped: her switch comes up")
    ok(not pg.locator(".lb-how li").first.is_visible() and start.bounding_box() == where and "点小人" not in said(pg), "where the three pictures were, and nothing else moves")
    mine = pg.locator(".lb-ease button")
    ok(mine.get_attribute("aria-pressed") == "false" and bar_up(pg) == 20, "off, to begin with")
    mine.click()
    ok(until(lambda: mine.get_attribute("aria-pressed") == "true" and marks(pg) == ["p1"] and bar_up(pg) == 14, 2000), "on: a mark by her name, and the bar behind them goes up to hers")
    ok(poses(pg)["p1"] == "wave" and "横杆高两格：Mia" in pg.locator(".lb-set").inner_text(), "she waves, and the line over the button says so")
    shot(pg, "lb-ease-on")
    free = pg.locator(".lb-free").bounding_box()
    pg.touchscreen.tap(free["x"] + 12, free["y"] + 8)
    ok(until(lambda: pg.locator(".lb-ease").count() == 0 and pg.locator(".lb-how li").first.is_visible(), 2000) and bar_up(pg) == 20, "a tap on nobody: the pictures are back")
    # the same for everybody, in the sheet with the ways to play
    pg.locator(".lb-set").click()
    picks = pg.locator(".lb-pick")
    ok(until(lambda: picks.count() == 3 and picks.nth(1).is_visible(), 2000) and [p.get_attribute("aria-pressed") for p in picks.all()] == ["false", "true", "false"], "the sheet has everyone's names, Mia's on")
    pg.wait_for_timeout(500)
    picks.nth(0).scroll_into_view_if_needed()
    picks.nth(0).click()
    ok(until(lambda: marks(pg) == ["p0", "p1"], 2000), "Steve's on too")
    shot(pg, "lb-ease-sheet")
    picks.nth(0).click()
    ok(until(lambda: marks(pg) == ["p1"], 2000), "and off again")
    pg.keyboard.press("Escape")
    until(lambda: pg.locator("dialog[open]").count() == 0, 3000)
    # blind lean has no bar to put higher
    limbo_mode(pg, "盲仰")
    tap("p1")
    pg.wait_for_timeout(300)
    ok(marks(pg) == [] and pg.locator(".lb-ease").count() == 0 and "高两格" not in pg.locator(".lb-set").inner_text(), "blind lean: no such thing")
    limbo_mode(pg, "经典")
    ok(marks(pg) == ["p1"], "back to a game with a bar: Mia still has it")

    start.click()
    ok(until(lambda: "20°" in said(pg) and "第 1 杆" in said(pg), 3000) and bar_up(pg) == 20, "the first bar comes down where it always is")

    def turn(name, lean, target, how, label="下一个|这一杆结束"):
        """One player's turn: the bar at their own angle, and how it goes."""
        ok(their_turn(pg, name) and until(lambda: bar_up(pg) == target and f"{target}°" in pg.locator(".lb-ask").inner_text(), 3000), f"{name}'s turn, and the bar is at {target}°")
        ok(("高两格" in said(pg)) == (name == "Mia"), f"{'it says why' if name == 'Mia' else 'nothing more to say'}")
        pg.get_by_role("button", name="准备好了").click()
        pg.wait_for_selector(".lb .gauge", timeout=6000)
        ok(gauge_target(pg) == target, f"{name} has to get to {target}°")
        lean_to(pg, lean)
        ok(until(lambda: pg.locator(f".lb-verdict.is-{how}").count() == 1, 20000) and f"{target}°" in said(pg), f"{name} at {lean}°: {how}")
        lean_to(pg, 0)
        if label:
            pg.get_by_role("button", name=re.compile(label)).click()

    turn("Steve", 24, 20, "pass")
    turn("Mia", 16, 14, "pass", None)
    shot(pg, "lb-ease-under")
    pg.get_by_role("button", name=re.compile("下一个")).click()
    turn("Jay", 46, 20, "fail")
    clear_stamps([pg])
    turn("Steve", 33, 30, "pass")
    # a phone that is reloaded in the middle of it still knows whose bar is higher
    ok(their_turn(pg, "Mia") and until(lambda: bar_up(pg) == 17, 3000), "the second bar, and Mia's is 17°")
    pg.reload(wait_until="networkidle")
    pg.get_by_role("button", name="继续这局").click()
    limbo_up(pg)
    fake_sensor(pg)
    pg.get_by_role("button", name="开启动作感应").click()
    ok(until(lambda: bar_up(pg) == 17 and "高两格" in said(pg), 4000), "reloaded half way: hers is still two notches up")
    turn("Mia", 19, 17, "pass")
    # both under: two notches at once. Then neither: whoever was closest to their own bar takes it
    ok(until(lambda: "45°" in said(pg), 3000) and bar_up(pg) == 45, "both under: down two, to 45°")
    turn("Steve", 36, 45, "fail")
    turn("Mia", 24, 30, "fail")
    ok(until(lambda: pg.locator(".stamp-layer").count() == 1, 3000) and "第 3 杆没过去" in pg.locator(".stamp-layer").inner_text() and "Steve" in pg.locator(".stamp-layer").inner_text(), "neither got under: Steve, 9° short of his, drinks (and it's the bar's number, not one of two angles)")
    clear_stamps([pg])
    ok(champion(pg, "Mia"), "Mia, 6° short of hers, is champion")
    ok(until(lambda: pg.locator(".lb-board li").count() == 3, 9000), "and the standings")
    top = pg.locator(".lb-board li").first.inner_text()
    ok("Mia" in top and "高两格" in top and "17°" in top and pg.locator(".lb-board .lb-up").count() == 1, f"her own degrees, and why they are fewer ({top!r})")
    offer = pg.locator(".lb-offer button")
    ok(offer.count() == 1 and "Jay" in offer.inner_text() and offer.get_attribute("aria-pressed") == "false", "Jay went out at the first bar and sat through the rest: the same for him next time?")
    offer.click()
    ok(until(lambda: offer.get_attribute("aria-pressed") == "true", 1000) and pg.locator(".lb-board .lb-up").count() == 1, "yes: for the next game, this one stays as it was")
    shot(pg, "lb-ease-end")
    pg.get_by_role("button", name="再来一局").click()
    ok(until(lambda: pg.locator(".lb[data-phase=setup]").count() == 1 and marks(pg) == ["p1", "p2"], 3000), "play again: Mia has it, and Jay")
    errors([pg])
    pg.context.close()


def t_limbo_ease_online(browser):
    # at a table everybody picks it for themselves, and everybody sees who has
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    mia, jay = guests
    tv = limbo_tv(browser, host)
    start_game(host, everyone, "limbo")
    for g in everyone:
        fake_sensor(g)
        g.get_by_role("button", name="开启动作感应").click()
    ok(until(lambda: len(view(host)["sensors"]) == 3), "three phones can measure")
    ok(all(marks(g) == [] for g in everyone), "nobody has a higher bar yet")
    p = on_stage(mia, me(mia))
    mia.touchscreen.tap(p["x"], p["y"])
    ok(until(lambda: "我的横杆高两格" in (mia.locator(".lb-ease").inner_text() if mia.locator(".lb-ease").count() else ""), 2000), "Mia taps herself: her switch")
    p = on_stage(mia, me(jay))
    mia.touchscreen.tap(p["x"], p["y"])
    mia.locator(".lb-ease button").click()
    ok(until(lambda: view(host)["ease"] == [me(mia)], 3000), "on: the table knows it's Mia's, whoever else she taps")
    ok(until(lambda: all(marks(g) == [me(mia)] for g in everyone + [tv]), 4000), "and there's a mark by her name on every phone and on the big screen")
    ok("横杆高两格：Mia" in host.locator(".lb-set").inner_text(), "the host's line says so")
    shot(host, "lb-ease-net")
    host.get_by_role("button", name="开始", exact=True).click()
    ok(until(lambda: "14°" in said(mia) and "高两格" in said(mia) and "20°" in said(host), 4000) and bar_up(mia) == 14 and bar_up(host) == 20 and bar_up(tv) == 20, "the first bar: 14° on Mia's phone, 20° on everyone else's")
    for g in everyone:
        g.wait_for_selector(".lb .gauge", timeout=12000)
    ok(gauge_target(mia) == 14 and gauge_target(host) == 20, "and that is what each phone waits for")
    # on the big screen they share one bar: at her own angle she is at it
    lean_to(mia, 12.2)
    drawn = lambda who: next((x.get("lean") or 0) for x in tv.evaluate("() => window.__limbo3d.poses") if x["id"] == me(who))
    ok(until(lambda: abs(drawn(mia) - 12 * 20 / 14) < 1.5, 3000), f"on the big screen she leans as near to its bar as she is to her own ({drawn(mia):.1f}° for her 12)")
    shot(tv, "lb-ease-tv")
    lean_to(mia, 16)
    ok(until(lambda: me(mia) in view(host)["passed"], 5000), "Mia at 16°: through")
    lean_to(host, 24)
    lean_to(jay, 45)
    ok(until(lambda: view(host)["phase"] == "result" and view(host)["out"] == [me(jay)], 8000), "Steve at 24° too; Jay goes over backwards")
    for want, mine, hers in ((30, 33, 19), (38, 28, 22)):
        for g in everyone:
            lean_to(g, 0)
        # (Jay's drink comes up once he has hit the water; the next bar comes by itself)
        if want == 30:
            until(lambda: all(g.locator(".stamp-layer").count() for g in everyone), 5000)
            clear_stamps(everyone)
        until(lambda: view(host)["phase"] == "go", 12000)
        for g in (host, mia):
            g.wait_for_selector(".lb .gauge", timeout=15000)
        ok(gauge_target(host) == want and gauge_target(mia) == {30: 17, 38: 20}[want], f"the next bar: {want}° for Steve, {int(gauge_target(mia))}° for Mia")
        lean_to(host, mine)
        lean_to(mia, hers)
        ok(until(lambda: me(mia) in view(host)["passed"], 5000), f"Mia at {hers}°: through")
        ok(until(lambda: view(host)["phase"] != "go", 20000), f"Steve at {mine}°")
    ok(view(host)["phase"] == "end" and view(host)["winner"] == me(mia), "he isn't: Mia wins")
    host.wait_for_timeout(700)
    clear_stamps(everyone)
    ok(all(until(lambda g=g: g.locator(".lb-board li").count() == 3, 12000) for g in everyone), "the standings on every phone")
    top = host.locator(".lb-board li").first.inner_text()
    ok("Mia" in top and "高两格" in top and "20°" in top and "30°" in host.locator(".lb-board li").nth(1).inner_text(), f"with her own degrees, and why they are fewer ({top!r})")
    offer = jay.locator(".lb-offer button")
    ok(offer.count() == 1 and "我的横杆高两格" in offer.inner_text() and host.locator(".lb-offer").count() == 0 and mia.locator(".lb-offer").count() == 0, "Jay's own phone asks him if he wants it next time, and nobody else's does")
    shot(jay, "lb-ease-offer")
    offer.click()
    ok(until(lambda: offer.get_attribute("aria-pressed") == "true", 1000) and view(host)["ease"] == [me(mia)], "yes: it waits for the next game")
    host.get_by_role("button", name="再来一局").click()
    ok(until(lambda: sorted(view(host).get("ease") or []) == sorted([me(mia), me(jay)]) and marks(host) == sorted([me(mia), me(jay)]), 4000), "the next lobby: Mia and Jay both have it")
    # a phone remembers it for its player: reloaded, it's still there; and it can be given back
    mia.reload(wait_until="networkidle")
    limbo_up(mia)
    ok(until(lambda: me(mia) in marks(mia), 4000), "Mia's phone reloaded: hers still")
    p = on_stage(mia, me(mia))
    mia.touchscreen.tap(p["x"], p["y"])
    until(lambda: mia.locator(".lb-ease button").count() == 1, 2000)
    mia.locator(".lb-ease button").click()
    ok(until(lambda: view(host)["ease"] == [me(jay)], 3000), "and given back")
    errors(everyone + [tv])
    tv.close()
    for g in everyone:
        g.context.close()


def limbo_tv(browser, host):
    code = re.search(r"/t/([A-Z0-9]{4})", host.url).group(1)
    tv = browser.new_page(viewport={"width": 960, "height": 540})
    tv._errs = []
    tv._name = "tv"
    tv.on("pageerror", lambda e: tv._errs.append(str(e)))
    tv.goto(BASE.rstrip("/") + f"/tv/{code}", wait_until="networkidle")
    tv.mouse.click(480, 270)
    return tv


def t_limbo_fall_online(browser):
    # online the phone that measures a fall says so, and everyone (the big screen too) sees who fell
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    mia, jay = guests
    tv = limbo_tv(browser, host)
    start_game(host, everyone, "limbo")
    for g in everyone:
        fake_sensor(g)
        g.get_by_role("button", name="开启动作感应").click()
    ok(until(lambda: len(view(host)["sensors"]) == 3), "three phones can measure")
    host.get_by_role("button", name="开始", exact=True).click()
    ok(until(lambda: view(host)["phase"] == "go"), "the bar is up")
    ok(until(lambda: "别仰过 40°" in host.locator(".lb").inner_text(), 3000), "before the count it says not to overdo it")
    mia.wait_for_selector(".lb .gauge", timeout=12000)
    lean_to(mia, gauge_target(mia) + 28)
    ok(until(lambda: me(mia) in (view(host).get("fell") or []), 4000) and me(mia) in view(host)["failed"], "Mia leans 28° past the bar: her phone says she fell")
    ok(until(lambda: "摔了" in mia.locator(".lb-verdict").inner_text(), 3000), "her phone says so")
    ok(until(lambda: mia.locator(".lb-person").count() == 3, 5000) and "还在仰" in said(mia), "then it shows her the others, still leaning")
    for g in (host, jay):
        lean_to(g, gauge_target(g) + 4)
    ok(until(lambda: view(host)["phase"] == "result", 8000), "Steve and Jay under: the bar's done")
    ok(until(lambda: "Mia" in said(host) and "仰过头，摔了" in said(host), 3000), "everyone's phone says Mia fell")
    ok(any("Mia" in li.inner_text() and "摔了" in li.inner_text() for li in host.locator(".lb-person").all()), "and so does the row of faces")
    # (the big screen speaks English here, and its penalty card for Mia says why too)
    ok(until(lambda: "Mia" in said(tv) and ("仰过头，摔了" in said(tv) or "fell over backwards" in said(tv)) and tv.locator(".tvlb-how.is-out").count() == 1, 3000), f"and so does the big screen ({said(tv)!r})")
    ok(poses(tv).get(me(mia)) == "fall", "where she lies on her back")
    tv.wait_for_timeout(2500)
    shot(tv, "lb-fall-tv")
    errors(everyone + [tv])
    tv.close()
    for g in everyone:
        g.context.close()


def t_limbo_last_fall_online(browser):
    # (林波舞对话, 2026-12-12) the game's last bar ends it at once: the stage stays up a moment first,
    # on the phones and the big screen, so everyone sees the last one go down, then the champion
    host, guests, _ = seat_table(browser, ["Steve", "Mia"])
    everyone = [host] + guests
    mia = guests[0]
    tv = limbo_tv(browser, host)
    start_game(host, everyone, "limbo")
    for g in everyone:
        fake_sensor(g)
        g.get_by_role("button", name="开启动作感应").click()
    ok(until(lambda: len(view(host)["sensors"]) == 2), "two phones can measure")
    host.get_by_role("button", name="开始", exact=True).click()
    ok(until(lambda: view(host)["phase"] == "go"), "the bar is up")
    host.wait_for_selector(".lb .gauge", timeout=12000)
    mia.wait_for_selector(".lb .gauge", timeout=12000)
    lean_to(host, gauge_target(host) + 4)
    ok(until(lambda: me(host) in view(host)["passed"], 6000), "Steve under")
    lean_to(mia, gauge_target(mia) + 28)
    ok(until(lambda: view(host)["phase"] == "end", 6000), "Mia falls, and that ends the game")
    t0 = time.time()
    # (the champion waits; the stage stays, with Mia down)
    ok(host.locator(".lb-champ").count() == 0 and "Mia" in said(host) and "摔了" in said(host), f"Steve's phone still shows how Mia went, not the champion yet ({said(host)!r})")
    ok(until(lambda: "Mia" in said(tv) and ("仰过头，摔了" in said(tv) or "fell over backwards" in said(tv)), 2000), f"the big screen says Mia fell ({said(tv)!r})")
    ok(tv.locator(".tvlb-champ").count() == 0, "no champion on the big screen yet")
    shot(host, "lb-last-fall")
    ok(until(lambda: host.locator(".lb-champ").count() == 1, 5000), "then Steve's phone crowns him")
    took = time.time() - t0
    ok(1.6 < took < 4.5, f"after a moment ({took:.1f}s)")
    ok(until(lambda: tv.locator(".tvlb-champ").count() == 1 and "Steve" in said(tv), 3000), f"and the big screen too ({said(tv)!r})")
    ok(mia.locator(".lb-champ").count() == 1 and "Steve" in said(mia), "Mia's phone too")
    clear_stamps(everyone)
    ok(until(lambda: mia.locator(".lb-board li").count() == 2, 9000), "and once the drink card is gone and the champion has had the screen, the standings")
    errors(everyone + [tv])
    tv.close()
    for g in everyone:
        g.context.close()


def t_limbo_blind_single(browser):
    pg = phone(browser, "blind", players=PLAYERS[:2])
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    limbo_up(pg)
    fake_sensor(pg)
    limbo_mode(pg, "盲仰")
    pg.get_by_role("button", name="放音乐，开始").click()
    ok(their_turn(pg, "Steve"), "Steve's turn")
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb-blind-target", timeout=6000)
    shot(pg, "lb-blind-try")
    ok(pg.locator(".gauge-read").count() == 0, "blind: the live angle isn't on screen")
    target = target_of(pg)
    lean_to(pg, target)
    ok(until(lambda: pg.locator(".lb-verdict").count() == 1, 5000), "holding still locks the lean")
    ok("正好" in said(pg) and f"{target}°" in pg.locator(".lb-verdict").inner_text(), "Steve spot on")
    shot(pg, "lb-blind-verdict")
    lean_to(pg, 0)
    pg.get_by_role("button", name=re.compile("下一个")).click()
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb-blind-target", timeout=6000)
    lean_to(pg, target + 20 if target + 20 <= 85 else target - 20)
    ok(until(lambda: pg.locator(".lb-verdict").count() == 1, 5000), "Mia's lean locks too")
    pg.get_by_role("button", name="看看谁差得最远").click()
    pg.wait_for_timeout(600)
    clear_stamps([pg])
    ok(champion(pg, "Steve"), "Mia furthest off: Steve wins blind lean")
    ok("手感之王" in said(pg), "blind winner's title")
    ok(until(lambda: pg.locator(".lb-board").count() == 1 and "±0°" in pg.locator(".lb-board li").first.inner_text(), 6000), "and how far off everyone was")
    shot(pg, "lb-blind-end")
    errors([pg])
    pg.context.close()


def t_limbo_blind_online(browser):
    host, guests, _ = seat_table(browser, ["Steve", "Mia"])
    everyone = [host] + guests
    start_game(host, everyone, "limbo")
    limbo_mode(host, "盲仰")
    ok(until(lambda: view(guests[0])["mode"] == "blind"), "the host picks blind lean for everyone")
    for g in everyone:
        fake_sensor(g)
        g.get_by_role("button", name="开启动作感应").click()
    ok(until(lambda: len(view(host)["sensors"]) == 2), "both phones can measure")
    shot(host, "lb-blind-net-ready")
    host.get_by_role("button", name="开始", exact=True).click()
    ok(until(lambda: view(guests[0])["phase"] == "go"), "blind round on both phones")
    ok(until(lambda: host.locator(".lb-blind-target").count() == 1, 11000), "the target shows after the count-in")
    target = view(host)["angle"]
    lean_to(host, target - 1)
    lean_to(guests[0], target + 15 if target + 15 <= 85 else target - 15)
    ok(until(lambda: view(host)["phase"] == "end", 8000), "both locked: one round decides two players")
    host.wait_for_timeout(700)
    clear_stamps(everyone)
    ok(champion(host, "你"), "Steve's phone: you are the champion")
    shot(host, "lb-blind-net-end")
    v = view(host)
    # (to a degree: on a busy machine the smoothed reading can still be on its way when it locks)
    ok(v["winner"] == me(host) and abs(v["locks"][me(host)] - (target - 1)) <= 1, f"Steve closest wins, angles revealed ({v['locks'][me(host)]}° for {target}°)")
    errors(everyone)
    for g in everyone:
        g.context.close()


def t_limbo_online(browser):
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    mia, jay = guests
    start_game(host, everyone, "limbo")
    start = host.get_by_role("button", name="开始", exact=True)
    ok(all(until(lambda g=g: g.get_by_role("button", name="开启动作感应").count() == 1) for g in everyone) and start.count() == 0, "every phone's one big button turns motion sensing on")
    fake_sensor(host)
    host.get_by_role("button", name="开启动作感应").click()
    ok(until(lambda: start.count() == 1) and start.is_disabled() and "至少两部" in host.locator(".lb").inner_text(), "the phone is the judge: no start before two phones can measure")
    fake_sensor(mia)
    mia.get_by_role("button", name="开启动作感应").click()
    ok(until(lambda: len(view(host)["sensors"]) == 2), "two phones can measure")
    # Mia taps herself in the photo for a new look, and everybody's phone has it
    free = mia.locator(".lb-free").bounding_box()
    for x in range(90, 320, 28):
        mia.touchscreen.tap(x, free["y"] + free["height"] * 0.55)
        if until(lambda: me(mia) in view(host)["looks"], 500):
            break
    hair = lambda g, who: next(p["hair"] for p in g.evaluate("() => window.__limbo3d.poses") if p["id"] == me(who))
    ok(view(host)["looks"].get(me(mia)) == 2 and until(lambda: hair(host, mia) == 2 and hair(mia, mia) == 2 and hair(jay, mia) == 2, 3000), "Mia taps herself: a new look, on everybody's phone")
    ok(me(host) not in view(host)["looks"] and me(jay) not in view(host)["looks"], "and nobody else's changes")
    ok(until(lambda: start.is_enabled()) and "Jay" in host.locator(".lb-ask").last.inner_text() and "观众" in host.locator(".lb-ask").last.inner_text(), "the host can start, and is told Jay would only watch")
    shot(host, "lb-net-ready")
    start.click()
    ok(until(lambda: view(mia)["phase"] == "go"), "the bar is up")
    v = view(host)
    ok(sorted(v["alive"]) == sorted([me(host), me(mia)]) and me(jay) not in v["out"], "Jay isn't in this game, and isn't out either")
    ok(until(lambda: "20°" in said(mia) and "第 1 杆" in said(mia), 3000), "first the bar, with time to get the phone onto your chest")
    shot(mia, "lb-net-bar")
    ok(until(lambda: mia.locator(".lb-count").count() == 1, 8000), "then three, two, one")
    shot(mia, "lb-net-count")
    host.wait_for_selector(".lb .gauge", timeout=8000)
    shot(host, "lb-net-go")
    ok(until(lambda: "观众" in jay.locator(".lb").inner_text(), 4000), "Jay watches")
    ok(host.get_by_role("button", name="我过了").count() == 0 and mia.get_by_role("button", name="没过").count() == 0 and host.locator(".lb-judge").count() == 0, "nothing to tap: the phones decide")
    lean_to(host, 12)
    ok(until(lambda: poses(jay).get(me(host)) == "lean", 4000), "Jay's phone shows Steve leaning")
    lean_to(host, gauge_target(host) + 4)
    ok(until(lambda: me(host) in view(host)["passed"], 6000), "Steve leans past the bar and holds it: through")
    ok(until(lambda: "过了" in said(host), 2000), "his phone says so")
    ok(until(lambda: "还在仰" in said(host) and "Mia" in said(host), 5000), "then who is still at it, and how long they have")
    ok(until(lambda: view(host)["phase"] == "end", 20000), "Mia stays upright: time's up, one under, one out, game over")
    host.wait_for_timeout(700)
    clear_stamps(everyone)
    ok(champion(host, "你") and champion(jay, "Steve"), "Steve is champion on every phone")
    ok(until(lambda: host.locator(".lb-board li").count() == 2, 9000), "and the standings after that")
    ok("你的新纪录" in host.locator(".lb-record").inner_text(), "his own phone remembers how deep he got")
    shot(host, "lb-net-end")
    ok(view(host)["winner"] == me(host), "Steve wins the limbo")
    limbo_keep(jay, "online")
    # Jay is still showing the film round when the host goes on: it stays in his hand until he puts it away
    jay.locator(".lb-keep").click()
    until(lambda: jay.locator(".lb-film video").count() == 1 or jay.locator(".lb-poster img").is_visible(), 2500)
    host.get_by_role("button", name="再来一局").click()
    ok(until(lambda: view(jay)["phase"] == "ready" and me(jay) in view(jay)["alive"]), "play again: Jay is back in, and can still turn motion sensing on")
    jay.locator(".ui-sheet:has(.lb-keeps)").get_by_role("radio", name="回放视频").click()
    ok(until(lambda: jay.locator(".lb-film video").is_visible(), 2000), "with the last game's film still open in his hand")
    jay.locator(".ui-sheet:has(.lb-keeps)").get_by_role("button", name="关闭").last.click()
    ok(until(lambda: jay.locator("dialog[open]").count() == 0 and "LIMBO" in said(jay), 3000), "and the next game's lobby behind it")
    errors(everyone)
    for g in everyone:
        g.context.close()


# ------------------------------------------------------------------ limbo's variants

KIND_OF_ASK = [("一动不动", "steady"), ("起落", "moving"), ("歪", "tilt"), ("撑一秒", "classic")]


def kind_of_ask(pg):
    until(lambda: pg.locator(".lb-ask").count() == 1, 4000)
    ask = pg.locator(".lb-ask").inner_text()
    return next((k for word, k in KIND_OF_ASK if word in ask), ask)


def solo_limbo(browser, tag, mode):
    """One phone, Steve and Mia, a stand-in sensor, this way to play: up to whose turn it is."""
    pg = phone(browser, tag, players=PLAYERS[:2])
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    limbo_up(pg)
    fake_sensor(pg)
    limbo_mode(pg, mode)
    pg.get_by_role("button", name="放音乐，开始").click()
    pg.wait_for_selector(".lb[data-phase=ready]", timeout=6000)
    return pg


def t_limbo_steady_single(browser):
    pg = solo_limbo(browser, "steady", "稳住")
    ok(until(lambda: "稳住 2 秒" in said(pg), 2000), "bar 1: hold still for 2 seconds")
    ok("一动不动 2 秒" in pg.locator(".lb-ask").inner_text(), "the turn screen says how")
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb .gauge", timeout=6000)
    target = gauge_target(pg)
    t0 = time.time()
    lean_to(pg, target + 4)
    pg.wait_for_timeout(1200)
    lean_to(pg, target + 12)
    ok(until(lambda: "晃了" in pg.locator(".gauge-note").inner_text(), 900, 30), "a wobble shows, and the hold starts again")
    shot(pg, "lb-steady-wobble")
    lean_to(pg, target + 4)
    ok(until(lambda: pg.locator(".lb-verdict").count() == 1, 6000), "held dead still again: through")
    took = time.time() - t0
    ok(took > 3.0, f"the wobble cost the hold ({took:.1f}s for a 2 second hold)")
    auto(pg)
    pg.get_by_role("button", name=re.compile("下一个")).click()
    pg.get_by_role("button", name="准备好了").click()
    ok(until(lambda: pg.locator(".lb-verdict.is-pass").count() == 1, 9000), "Mia holds still: through")
    pg.get_by_role("button", name="这一杆结束").click()
    ok(until(lambda: "稳住 3 秒" in said(pg) and "降两格" in said(pg), 4000), "both through, two notches down: a longer hold")
    errors([pg])
    pg.context.close()


def t_limbo_moving_single(browser):
    pg = solo_limbo(browser, "moving", "跟着动的杆")
    ok(until(lambda: "跟着动的杆" in said(pg), 2000) and "8° 到 20°" in pg.locator(".lb-ask").inner_text(), "bar 1 floats between 8 and 20 degrees")
    auto(pg)
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb .gauge[data-band]", timeout=6000)
    pg.wait_for_timeout(2500)
    a = gauge_target(pg)
    pg.wait_for_timeout(600)
    b = gauge_target(pg)
    ok(a != b, f"the bar moves ({a} then {b})")
    shot(pg, "lb-moving-try")
    ok(until(lambda: pg.locator(".lb-verdict").count() == 1, 16000), "it stops after two sways")
    ok("跟住了" in pg.locator(".lb-verdict").inner_text(), "Steve kept up with it")
    # Mia is still leaning from the count-in when the bar opens at its top: the grace clock waits until she has caught it
    tilt_to(pg, 32, 0)
    pg.get_by_role("button", name=re.compile("下一个")).click()
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb .gauge[data-band]", timeout=6000)
    pg.wait_for_timeout(3300)
    ok(pg.locator(".lb-verdict").count() == 0, "3.3 s at 32° with the bar near its top, never yet caught: not out")
    auto(pg)
    ok(until(lambda: pg.locator(".lb-verdict").count() == 1, 16000) and "跟住了" in pg.locator(".lb-verdict").inner_text(), "she comes up to it in time and keeps up: through")
    pg.get_by_role("button", name="这一杆结束").click()
    pg.wait_for_timeout(600)
    clear_stamps([pg])
    ok(until(lambda: pg.locator(".lb-ask").count() == 1 and "18° 到 38°" in pg.locator(".lb-ask").inner_text(), 5000), "both kept up, two notches down: it floats between 18 and 38 degrees")
    pg.get_by_role("button", name="准备好了").click()
    ok(until(lambda: pg.locator(".lb-verdict").count() == 1, 16000) and "跟住了" in pg.locator(".lb-verdict").inner_text(), "Steve keeps up with that one")
    # (near enough to its top to catch it, and there she stays)
    tilt_to(pg, 8, 0)
    pg.get_by_role("button", name=re.compile("下一个")).click()
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb .gauge[data-band]", timeout=6000)
    t0 = time.time()
    ok(until(lambda: pg.locator(".lb-verdict").count() == 1, 12000), "Mia hardly leans: she loses it")
    took = time.time() - t0
    ok("跟丢了" in pg.locator(".lb-verdict").inner_text() and 4.0 < took < 8.0, f"caught it at its top, then three seconds after it left her, out ({took:.1f}s in)")
    pg.get_by_role("button", name="这一杆结束").click()
    pg.wait_for_timeout(600)
    clear_stamps([pg])
    ok(champion(pg, "Steve"), "Steve kept up, Mia didn't: Steve wins")
    errors([pg])
    pg.context.close()


def t_limbo_nosensor_single(browser):
    # no stand-in sensor: the phone can't measure, so it won't judge any of the leaning ways; a real bar needs no sensor
    pg = phone(browser, "nosensor", players=PLAYERS[:2])
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    limbo_up(pg)
    limbo_mode(pg, "跟着动的杆")
    pg.get_by_role("button", name="放音乐，开始").click()
    ok(until(lambda: pg.locator(".lb [role=alert]").count() == 1, 5000), "no sensor: the phone says so")
    pg.wait_for_timeout(300)
    ok(pg.locator(".lb[data-phase=setup]").count() == 1 and "真杆子" in pg.locator(".lb [role=alert]").inner_text(), "the moving bar doesn't start; it points at the real bar")
    limbo_mode(pg, "真杆子")
    pg.get_by_role("button", name="放音乐，开始").click()
    pg.wait_for_selector(".lb-people", timeout=6000)
    ok(until(lambda: "谁过了" in said(pg), 2000) and pg.locator(".lb-judge").count() == 2, "a real bar: the table judges, no sensor needed")
    shot(pg, "lb-realbar")
    ok(pg.get_by_role("button", name="放低横杆").is_disabled(), "nothing lowers until everyone is judged")
    pg.locator(".lb-person").nth(0).get_by_role("button", name="过了").click()
    pg.locator(".lb-person").nth(1).get_by_role("button", name="没过").click()
    pg.get_by_role("button", name="放低横杆").click()
    pg.wait_for_timeout(600)
    clear_stamps([pg])
    ok(champion(pg, "Steve"), "Steve made it, Mia didn't: Steve wins")
    errors([pg])
    pg.context.close()


def t_limbo_tilt_single(browser):
    pg = solo_limbo(browser, "tilt", "歪着过")
    ok(until(lambda: re.search(r"往[左右]歪 15°", said(pg)), 2000), "bar 1: tilt 15 degrees, one side or the other")
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".gauge[data-want]", timeout=6000)
    want = gauge_want(pg)
    target = gauge_target(pg)
    sign = 1 if want > 0 else -1
    tilt_to(pg, target + 5, 0)
    pg.wait_for_timeout(1800)
    ok(pg.locator(".lb-verdict").count() == 0 and f"再往{'右' if want > 0 else '左'}歪" in pg.locator(".gauge-note").inner_text(), "leaning back alone isn't enough: which way to tilt")
    tilt_to(pg, target + 5, -want - 4 * sign)
    pg.wait_for_timeout(1800)
    ok(pg.locator(".lb-verdict").count() == 0, "nor the wrong side")
    tilt_to(pg, target + 5, want + 4 * sign)
    pg.wait_for_timeout(300)
    shot(pg, "lb-tilt-try")
    ok(until(lambda: pg.locator(".lb-verdict.is-pass").count() == 1, 3000), "back and to the side: through")
    errors([pg])
    pg.context.close()


def t_limbo_walk_single(browser):
    # 走过去: down to the bar, and then under it on their own feet; the phone on their chest counts the steps
    pg = phone(browser, "walk", players=PLAYERS[:2])
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    limbo_up(pg)
    limbo_mode(pg, "走过去")
    ok("空出两米" in pg.locator(".lb-howto").inner_text() and pg.locator(".lb-how li").count() == 3, "how it goes, and to clear the floor first")
    shot(pg, "lb-walk-setup")
    fake_sensor(pg)
    pg.evaluate(FAKE_WALK)
    pg.get_by_role("button", name="放音乐，开始").click()
    ok(until(lambda: pg.locator(".lb-ask").count() == 1 and "再仰着往前走 4 步" in pg.locator(".lb-ask").inner_text(), 6000), "before the turn it says what this bar asks")
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb .gauge", timeout=9000)
    far = lambda who: pg.evaluate("(id) => { const p = window.__limbo3d.people.find((x) => x.id === id); return [p.pose, p.z]; }", who)
    lean_to(pg, 9)
    pg.wait_for_timeout(700)
    step(pg)
    pg.wait_for_timeout(700)
    ok(steps_of(pg) == 0 and "再往后仰" in pg.locator(".gauge-note").inner_text(), "a step before they are down there isn't one under the bar")
    lean_to(pg, 24)
    ok(until(lambda: "往前走" in pg.locator(".gauge-note").inner_text(), 2000), "at the bar: walk")
    pg.wait_for_timeout(2600)
    ok(pg.locator(".lb-verdict").count() == 0 and steps_of(pg) == 0, "holding still there is not enough, however long, and nothing is counted")
    at = [far("p0")[1]]
    for n in (1, 2):
        step(pg)
        ok(until(lambda: steps_of(pg) == n and pg.locator(".lb-steps").count() > 0 and pg.locator(".lb-steps").first.inner_text().strip() == str(n), 1500, 30), f"step {n}: as big as the screen")
        pg.wait_for_timeout(750)
        at.append(far("p0")[1])
    ok(at[1] > at[0] + 0.2 and at[2] > at[1] + 0.2, f"and Steve on the stage goes under with him ({at})")
    shot(pg, "lb-walk-under")
    lean_to(pg, 14)
    ok(until(lambda: "别起来" in pg.locator(".gauge-note").inner_text() and "is-far" in (pg.locator(".gauge").get_attribute("class") or ""), 1500), "coming up a little: stay low, in red")
    pg.wait_for_timeout(900)
    ok(pg.locator(".lb-verdict").count() == 0, "but a little is allowed: a body bobs as it walks")
    lean_to(pg, 24)
    step(pg)
    ok(until(lambda: "最后一步" in pg.locator(".gauge-note").inner_text(), 1500), "down again and on: one more")
    pg.wait_for_timeout(600)
    step(pg)
    ok(until(lambda: pg.locator(".lb-verdict.is-pass").count() == 1, 1500), "the fourth: through")
    ok(until(lambda: far("p0")[0] == "pass" and far("p0")[1] > 0.8, 3000), "and out on the other side of the bar")
    # Mia comes up half way
    lean_to(pg, 0)
    pg.get_by_role("button", name=re.compile("下一个")).click()
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb .gauge", timeout=9000)
    lean_to(pg, 25)
    until(lambda: "往前走" in pg.locator(".gauge-note").inner_text(), 2000)
    pg.wait_for_timeout(400)
    for _ in range(2):
        step(pg)
        pg.wait_for_timeout(700)
    ok(steps_of(pg) == 2, "Mia is two steps under")
    lean_to(pg, 3)
    ok(until(lambda: pg.locator(".lb-verdict.is-fail").count() == 1, 2500) and "碰杆了" in pg.locator(".lb-verdict").inner_text(), "and stands up: into the bar")
    ok(until(lambda: far("p1")[0] == "fall" and pg.evaluate("() => window.__limbo3d.people.find((x) => x.id === 'p1').hipY") < 0.3, 3000), "flat on her back in the water")
    shot(pg, "lb-walk-hit")
    pg.wait_for_timeout(600)
    pg.get_by_role("button", name="这一杆结束").click()
    ok(until(lambda: "走到一半，碰杆了" in pg.locator(".stamp-layer").inner_text(), 3000), "the drink card says how")
    clear_stamps([pg])
    ok(champion(pg, "Steve"), "Steve wins")
    errors([pg])
    pg.context.close()


def t_limbo_walk_closest(browser):
    # nobody gets under: whoever got furthest wins, however deep the others leaned; and a phone that can't count steps lets them through by itself
    pg = phone(browser, "walk2", players=PLAYERS[:2])
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    limbo_up(pg)
    limbo_mode(pg, "走过去")
    fake_sensor(pg)
    pg.evaluate(FAKE_WALK)
    pg.get_by_role("button", name="放音乐，开始").click()
    for who, lean, steps in (("Steve", 34, 1), ("Mia", 22, 3)):
        ok(until(lambda: who in said(pg), 6000), f"{who}'s turn")
        pg.get_by_role("button", name="准备好了").click()
        pg.wait_for_selector(".lb .gauge", timeout=9000)
        lean_to(pg, lean)
        until(lambda: "往前走" in pg.locator(".gauge-note").inner_text(), 2500)
        pg.wait_for_timeout(500)
        for _ in range(steps):
            step(pg)
            pg.wait_for_timeout(650)
        ok(steps_of(pg) == steps, f"{who} leans {lean}° and takes {steps}")
        lean_to(pg, 0)
        ok(until(lambda: pg.locator(".lb-verdict.is-fail").count() == 1, 2500), "and comes up")
        pg.wait_for_timeout(300)
        pg.locator(".game-actions .btn-primary").click()
    pg.wait_for_timeout(500)
    clear_stamps([pg])
    ok(champion(pg, "Mia"), "Mia got further under it: she wins")
    ok(until(lambda: pg.get_by_role("button", name="再来一局").count() == 1, 9000), "again")
    pg.get_by_role("button", name="再来一局").click()
    # (no motion sensor to count by from now on, only the tilt)
    pg.evaluate("() => { clearInterval(window.__motion); }")
    pg.get_by_role("button", name="放音乐，开始").click()
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb .gauge", timeout=9000)
    lean_to(pg, 24)
    ok(until(lambda: steps_of(pg) == 1, 4000), "a phone that can't tell steps: they go by themselves")
    ok(until(lambda: pg.locator(".lb-verdict.is-pass").count() == 1, 7000), "for as long as they stay down there")
    errors([pg])
    pg.context.close()


def t_limbo_party_single(browser):
    pg = solo_limbo(browser, "party", "派对")
    auto(pg)
    kinds = []
    for i in range(3):
        kinds.append(kind_of_ask(pg))
        for turn in ("Steve", "Mia"):
            pg.get_by_role("button", name="准备好了").click()
            ok(until(lambda: pg.locator(".lb-verdict.is-pass").count() == 1, 22000), f"bar {i + 1} ({kinds[-1]}): {turn} through")
            pg.get_by_role("button", name=re.compile("下一个|这一杆结束")).click()
        pg.wait_for_timeout(400)
    ok(all(k in ("classic", "steady", "moving", "tilt") for k in kinds) and all(kinds[i] != kinds[i - 1] for i in range(1, 3)), f"a different one each bar ({kinds})")
    errors([pg])
    pg.context.close()


# Limbo's coach (party/limbo/coach.ts) is heard, not seen: with sound on, every oscillator the page
# starts is logged (its first frequency, its wave, when it plays), and the counts say what the phone
# said. Headless Chromium runs Web Audio without a speaker, so this is the one place the sounds are
# checked at all.
EAR = """() => {
  const create = AudioContext.prototype.createOscillator;
  AudioContext.prototype.createOscillator = function () {
    const o = create.call(this);
    const sv = o.frequency.setValueAtTime.bind(o.frequency);
    o.frequency.setValueAtTime = (v, t) => { if (o.__f === undefined) o.__f = v; return sv(v, t); };
    return o;
  };
  const start = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (when) {
    (window.__osc ||= []).push({ f: Math.round((this.__f ?? this.frequency.value) * 10) / 10, type: this.type, at: when ?? this.context.currentTime });
    return start.call(this, when);
  };
}"""


def heard(pg):
    """What the coach said since the last call: down and up blips, ticks, clicks, buzzes, hums (the music's notes are left out)."""
    oscs = pg.evaluate("() => { const o = window.__osc || []; window.__osc = []; return o.sort((a, b) => a.at - b.at); }")
    c = {"down": 0, "up": 0, "tick": 0, "click": 0, "buzz": 0, "hum": 0}
    blips = [o for o in oscs if o["type"] == "triangle" and o["f"] in (440, 659.3)]
    i = 0
    while i + 1 < len(blips):
        # a blip is two notes 90 ms apart: falling (659 then 440) says lean back, rising says come up
        if abs(blips[i + 1]["at"] - blips[i]["at"] - 0.09) < 0.02:
            c["down" if blips[i]["f"] == 659.3 else "up"] += 1
            i += 2
        else:
            i += 1
    for o in oscs:
        if o["type"] == "sine" and o["f"] == 1960:
            c["tick"] += 1
        elif o["type"] == "sine" and o["f"] == 3552.5:
            c["click"] += 1
        elif o["type"] == "square" and o["f"] == 98:
            c["buzz"] += 1
        elif o["type"] == "sine" and o["f"] == 330:
            c["hum"] += 1
    return c


def listen(pg, ms, lean=None, ready=None):
    """What the coach says over the next `ms`. With `lean` (the gauge shows it) or `ready` (true once the
    phone has taken the move in), from that moment: a reading comes from the stand-in sensor every 50 ms,
    and until then the coach still speaks to the old pose. A hold's hum starts once and is only turned
    up and down after that, so one that began while the phone caught up counts."""
    if lean is not None:
        ready = lambda: lean_read(pg) == f"{lean}°"
    early = {"hum": 0}
    if ready is not None:
        heard(pg)
        ok(until(ready, 3000), f"the phone takes the move in ({lean}°)" if lean is not None else "the phone takes the move in")
        early = heard(pg)
    heard(pg)
    pg.wait_for_timeout(ms)
    c = heard(pg)
    c["hum"] += early["hum"]
    return c


def solo_limbo_heard(browser, tag, mode):
    """One phone with sound on and an ear on it, this way to play, through the count-in to the gauge."""
    pg = phone(browser, tag, players=PLAYERS[:2], sound=True)
    pg.add_init_script(f"({EAR})()")
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    limbo_up(pg)
    fake_sensor(pg)
    limbo_mode(pg, mode)
    pg.get_by_role("button", name="放音乐，开始").click()
    pg.wait_for_selector(".lb[data-phase=ready]", timeout=6000)
    ok("屏幕朝外" in pg.locator(".lb-do").inner_text(), f"[{mode}] whose turn it is says screen out")
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb .gauge", timeout=6000)
    return pg


def t_limbo_coach_moving(browser):
    pg = solo_limbo_heard(browser, "coach-moving", "跟着动的杆")
    lean_to(pg, 4)
    c = listen(pg, 1200, lean=4)
    ok(c["tick"] >= 2 and c["down"] == 0 and c["up"] == 0, f"the bar waits at 8°, 4° is in the middle of the band: ticks on the beat {c}")
    auto(pg)
    until(lambda: gauge_target(pg) > 15, 6000)
    tilt_to(pg, 0, 0)
    c = listen(pg, 800, lean=0)
    ok(c["down"] >= 2 and c["up"] == 0 and c["tick"] == 0, f"upright with the bar near 20°: falling blips, lean back more {c}")
    auto(pg)
    pg.wait_for_timeout(700)
    # the bar's second trip down: she drops to 9° as it passes 16° on its way to 20°, so the whole
    # listen (the smoothed reading takes a third of a second to get there) has the bar 8° to 12° below her
    until(lambda: gauge_target(pg) < 10, 8000)
    until(lambda: gauge_target(pg) > 16, 8000)
    tilt_to(pg, 9, 0)
    c = listen(pg, 900, lean=9)
    ok(1 <= c["down"] <= 2 and c["up"] == 0, f"at 9° with the bar near 20°, still in the band but drifting: the quiet warning, on the beat {c}")
    auto(pg)
    pg.wait_for_timeout(700)
    tilt_to(pg, 54, 0)
    c = listen(pg, 800, lean=54)
    ok(c["up"] >= 2 and c["down"] == 0, f"at 54°: rising blips, come up {c}")
    auto(pg)
    ok(until(lambda: pg.locator(".lb-verdict").count() == 1, 16000) and "跟住了" in pg.locator(".lb-verdict").inner_text(), "back with it to the end: kept up")
    c = listen(pg, 900)
    ok(sum(c.values()) == 0, f"after the verdict the coach is quiet {c}")
    errors([pg])
    pg.context.close()


def t_limbo_coach_holds(browser):
    pg = solo_limbo_heard(browser, "coach-classic", "经典")
    lean_to(pg, 5)
    c = listen(pg, 1100, lean=5)
    ok(c["down"] >= 3 and c["tick"] == 0, f"short of a classic bar: falling blips every eighth {c}")
    lean_to(pg, 24)
    c = listen(pg, 1000, lean=24)
    ok(c["tick"] >= 1 and c["hum"] == 1 and c["down"] == 0, f"past it: ticks and the hold's hum {c}")
    ok(until(lambda: pg.locator(".lb-verdict.is-pass").count() == 1, 3000), "and through")
    errors([pg])
    pg.context.close()

    pg = solo_limbo_heard(browser, "coach-steady", "稳住")
    lean_to(pg, 24)
    pg.wait_for_timeout(900)
    heard(pg)
    lean_to(pg, 34)
    pg.wait_for_timeout(300)
    lean_to(pg, 24)
    pg.wait_for_timeout(400)
    c = heard(pg)
    # (the way out and the way back can each be one, when the machine is slow and the reading settles in between)
    ok(1 <= c["buzz"] <= 2, f"a wobble: a low buzz {c}")
    ok(until(lambda: pg.locator(".lb-verdict.is-pass").count() == 1, 6000), "held still again: through")
    errors([pg])
    pg.context.close()

    pg = solo_limbo_heard(browser, "coach-tilt", "歪着过")
    want = gauge_want(pg)
    tilt_to(pg, 25, 0)
    c = listen(pg, 1300, lean=25)
    ok(c["click"] >= 3 and c["click"] % 3 == 0 and c["down"] == 0, f"back enough, not tilted: three quick clicks on the beat {c}")
    tilt_to(pg, 25, want + 4 * (1 if want > 0 else -1))
    c = listen(pg, 900, ready=lambda: pg.locator(".gauge.is-over").count() == 1)
    ok(c["tick"] >= 1 and c["hum"] == 1 and c["click"] == 0, f"tilted too: ticks and the hum {c}")
    ok(until(lambda: pg.locator(".lb-verdict.is-pass").count() == 1, 3000), "and through")
    errors([pg])
    pg.context.close()


def t_limbo_band(browser):
    """The band changes gear bar by bar: one player clears bar after bar; under each count-in the kick's shortest gap (two sixteenths) gives the tempo, and the riser's sawtooth sounds."""
    pg = phone(browser, "band", players=PLAYERS[:1], sound=True)
    pg.add_init_script(f"({EAR})()")
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    limbo_up(pg)
    fake_sensor(pg)
    pg.get_by_role("button", name="放音乐，开始").click()
    pg.wait_for_selector(".lb[data-phase=ready]", timeout=6000)
    auto(pg)
    tempos = []
    for bar in range(4):
        heard(pg)
        pg.get_by_role("button", name="准备好了").click()
        pg.wait_for_timeout(2300)
        oscs = pg.evaluate("() => { const o = window.__osc || []; window.__osc = []; return o.sort((a, b) => a.at - b.at); }")
        kicks = sorted({round(o["at"], 3) for o in oscs if o["f"] == 165 and o["type"] == "sine"})
        gaps = [b - a for a, b in zip(kicks, kicks[1:]) if b - a > 0.05]
        tempos.append(round(60 / (2 * min(gaps))) if gaps else 0)
        ok(any(o["type"] == "sawtooth" and o["f"] == 110 for o in oscs), f"bar {bar + 1}: a riser under the count-in")
        ok(until(lambda: pg.locator(".lb-verdict.is-pass").count() == 1, 8000), f"bar {bar + 1}: cleared")
        pg.get_by_role("button", name="这一杆结束").click()
        pg.wait_for_timeout(1000)
    ok(abs(tempos[0] - 112) <= 2 and all(b - a >= 5 for a, b in zip(tempos, tempos[1:])), f"a gear up every bar ({tempos} bpm)")
    errors([pg])
    pg.context.close()


def online_limbo(browser, mode, mode_id, sensors=(True, True), names=("Steve", "Mia")):
    """Steve hosts, Mia joins, Limbo in this way to play; the phones with a sensor turn it on."""
    host, guests, _ = seat_table(browser, list(names))
    everyone = [host] + guests
    start_game(host, everyone, "limbo")
    limbo_mode(host, mode)
    ok(until(lambda: view(guests[0])["mode"] == mode_id), f"the host picks {mode} for everyone")
    ok(mode in guests[0].locator(".lb").inner_text(), "the guest sees what's on")
    for g, on in zip(everyone, sensors):
        if on:
            fake_sensor(g)
            g.get_by_role("button", name="开启动作感应").click()
    ok(until(lambda: len(view(host)["sensors"]) == sum(sensors)), "motion sensing on")
    return host, guests, everyone


def bar_angle_at(angle, bar, ms):
    """The moving bar's path, as the rules have it (barAngleAt in shared/engine/games/limbo.ts; it waits 1.5 s at its top)."""
    t = min(max(0, ms - 1500), bar["moveMs"] - 1500)
    return angle - bar["swing"] + bar["swing"] * (1 - math.cos(2 * math.pi * t / bar["period"])) / 2


# one phone, one moment: its clock (the server's, within a few ms here), the bar on the stage, and its sign's target if it shows one
BAR_NOW = """() => {
  const g = document.querySelector('.gauge[data-band]');
  return [Date.now(), (window.__limbo3d || {}).bar, g ? +g.dataset.target : null];
}"""


def t_limbo_moving_online(browser):
    host, guests, everyone = online_limbo(browser, "跟着动的杆", "moving")
    for g in everyone:
        auto(g)
    host.get_by_role("button", name="开始", exact=True).click()
    ok(until(lambda: view(guests[0])["phase"] == "go"), "the bar is up")
    v = view(host)
    ok(v["bar"]["kind"] == "moving" and view(guests[0])["bar"] == v["bar"] and view(guests[0])["startAt"] == v["startAt"], "one moving bar and one start time for both phones")
    ok(until(lambda: all(g.locator(".gauge[data-band]").count() for g in everyone), 11000), "both phones follow it")
    mia = me(guests[0])
    guests[0].evaluate("() => { window.__auto = false; }")
    ok(until(lambda: mia in view(host)["failed"], 12000), "Mia stops following: three seconds after the bar leaves her, she lost it")
    ok(view(host)["best"].get(mia, 0) >= 8, f"how deep she followed it counts ({view(host)['best'].get(mia)})")
    still_moving = time.time() * 1000 < v["startAt"] + v["bar"]["moveMs"] - 1000
    ok(not still_moving or me(host) not in view(host)["passed"], "nobody has kept up while it still moves")
    # every phone works the bar out from the server's start time: where the path says, at each phone's own moment
    worst = 0
    for _ in range(4):
        for g in everyone:
            t, scene, gauge = g.evaluate(BAR_NOW)
            want = bar_angle_at(v["angle"], v["bar"], t - v["startAt"])
            worst = max(worst, abs(scene - want), abs(gauge - want) if gauge is not None else 0)
        host.wait_for_timeout(300)
    ok(worst <= 2.5, f"the bar is where the start time puts it, on both phones ({worst:.1f}° off at most)")
    shot(host, "lb-moving-net")
    shot(guests[0], "lb-moving-net")
    ok(until(lambda: view(host)["phase"] == "end", 16000), "Steve keeps up to the end")
    host.wait_for_timeout(700)
    clear_stamps(everyone)
    ok(view(host)["winner"] == me(host), "Steve wins")
    errors(everyone)
    for g in everyone:
        g.context.close()


# A phone's line to the rooms server, which can go (window.__line): "dead" hangs up and lets nobody dial, "mute" swallows
# whatever is said either way while the line looks up.
LINE = """(() => {
  const Real = WebSocket;
  window.__line = "up";
  const lines = [];
  window.WebSocket = class extends Real {
    constructor(...a) {
      super(...a);
      // (not the dev server's own: the page loads itself again when that one goes)
      if (!new URL(a[0]).pathname.startsWith("/ws")) return;
      lines.push(this);
      if (window.__line === "dead") setTimeout(() => super.close(), 5);
    }
    send(d) { if (window.__line === "up") super.send(d); }
    set onmessage(fn) { super.onmessage = (e) => window.__line === "up" && fn(e); }
  };
  window.__cut = () => { window.__line = "dead"; lines.splice(0).forEach((l) => l.close()); };
})()"""


def t_limbo_line_online(browser):
    # Wi-Fi goes for a moment just as somebody gets under: their phone says it again once there is a line
    host, guests, everyone = online_limbo(browser, "经典", "classic", (True, True, True), ("Steve", "Mia", "Jay"))
    mia, jay = guests
    mia.add_init_script(LINE)
    mia.reload(wait_until="networkidle")
    fake_sensor(mia)
    mia.get_by_role("button", name="开启动作感应").click()
    ok(until(lambda: mia.locator(".lb-foot").inner_text().count("开启动作感应") == 0, 4000), "Mia is back in her seat, with a line that can go")
    line = lambda how: mia.evaluate("(h) => { window.__line = h; }", how)
    through = lambda: me(mia) in view(host)["passed"]
    host.get_by_role("button", name="开始", exact=True).click()
    for g in everyone:
        g.wait_for_selector(".lb .gauge", timeout=14000)
    mia.evaluate("window.__cut()")
    lean_to(mia, 24)
    # (the others' leans change the game meanwhile: a move is only made again by itself if nothing has changed)
    for k in range(6):
        lean_to(jay, 8 + k % 3 * 3)
        host.wait_for_timeout(500)
    ok(not through() and "撑住" in mia.locator(".gauge-note").inner_text(), "no line for three seconds, and Mia is down there: the table knows nothing")
    line("up")
    ok(until(through, 9000), "a line again: she is through")
    ok(until(lambda: "过了" in said(mia), 3000), "and her phone says so")
    lean_to(host, 24)
    lean_to(jay, 24)
    ok(until(lambda: view(host)["phase"] == "result", 6000), "all three are")
    for g in everyone:
        lean_to(g, 0)
    ok(until(lambda: view(host)["phase"] == "go", 12000), "the next bar")
    for g in everyone:
        g.wait_for_selector(".lb .gauge", timeout=14000)
    line("mute")
    lean_to(mia, view(host)["angle"] + 4)
    mia.wait_for_timeout(2400)
    ok(not through(), "a line that is up and carries nothing: her phone has said it, and nobody has heard")
    line("up")
    ok(until(through, 4000), "so it says it again")
    errors(everyone)
    for g in everyone:
        g.context.close()


# How many sounds a page has started (window.__heard has when).
EARS = """(() => {
  window.__heard = [];
  for (const C of [AudioScheduledSourceNode, AudioBufferSourceNode, OscillatorNode]) {
    if (!Object.hasOwn(C.prototype, "start")) continue;
    const start = C.prototype.start;
    C.prototype.start = function (...a) { window.__heard.push(performance.now()); return start.apply(this, a); };
  }
})()"""


def t_limbo_tv_comes(browser):
    # one table, one loudspeaker, from the moment a big screen is there: in the middle of a bar too, and when it goes the phones have the band again
    host, guests, _ = seat_table(browser, ["Steve", "Mia"], loud=True)
    everyone = [host] + guests
    for g in everyone:
        g.add_init_script(EARS)
        g.reload(wait_until="networkidle")
        g.touchscreen.tap(195, 420)
    start_game(host, everyone, "limbo")
    for g in everyone:
        fake_sensor(g)
        g.get_by_role("button", name="开启动作感应").click()
    ok(until(lambda: len(view(host)["sensors"]) == 2), "motion sensing on")
    heard = lambda g: g.evaluate("() => window.__heard.filter((t) => performance.now() - t < 1500).length")
    host.get_by_role("button", name="开始", exact=True).click()
    for g in everyone:
        g.wait_for_selector(".lb .gauge", timeout=14000)
    host.wait_for_timeout(1500)
    ok(all(heard(g) > 30 for g in everyone), f"no big screen: every phone has the band ({[heard(g) for g in everyone]})")
    tv = limbo_tv(browser, host)
    ok(until(lambda: all(heard(g) < 30 for g in everyone), 8000), f"a big screen comes in the middle of a bar: on the phones only the coach is left ({[heard(g) for g in everyone]})")
    tv.close()
    ok(until(lambda: all(heard(g) > 30 for g in everyone), 30000, 400), f"it goes, and they have the band again ({[heard(g) for g in everyone]})")
    errors(everyone)
    for g in everyone:
        g.context.close()


def t_limbo_steady_online(browser):
    host, guests, everyone = online_limbo(browser, "稳住", "steady")
    auto(host)
    host.get_by_role("button", name="开始", exact=True).click()
    ok(until(lambda: host.locator(".lb .gauge").count() == 1, 11000), "the count-in, then the sign")
    t0 = time.time()
    g = guests[0]
    ok(until(lambda: g.locator(".lb .gauge").count() == 1, 2000) and g.get_by_role("button", name="我过了").count() == 0, "Mia's phone measures her too: no honesty buttons")
    ok(until(lambda: me(host) in view(host)["passed"], 6000), "Steve holds still: through")
    took = time.time() - t0
    ok(took > 1.8, f"after the 2 second hold ({took:.1f}s)")
    target = view(host)["angle"]
    lean_to(g, target + 4)
    g.wait_for_timeout(1200)
    lean_to(g, target + 12)
    g.wait_for_timeout(200)
    ok(until(lambda: "晃了" in g.locator(".gauge-note").inner_text(), 900, 30), "Mia wobbles: her hold starts again")
    # (up again before the picture is taken: another two seconds there and she'd be through)
    lean_to(g, 0)
    shot(g, "lb-steady-net-wobble")
    ok(until(lambda: view(host)["phase"] == "end", 20000), "she gives up: time's up, out")
    ok(view(host)["winner"] == me(host), "Steve wins")
    host.wait_for_timeout(700)
    clear_stamps(everyone)
    errors(everyone)
    for p in everyone:
        p.context.close()


def t_limbo_tilt_online(browser):
    host, guests, everyone = online_limbo(browser, "歪着过", "tilt")
    auto(guests[0])
    host.get_by_role("button", name="开始", exact=True).click()
    ok(until(lambda: host.locator(".gauge[data-want]").count() == 1, 11000), "the sign asks for a side")
    want = gauge_want(host)
    ok(abs(want) == 15 and view(guests[0])["bar"]["side"] == want, f"the same side on both phones ({want})")
    target = view(host)["angle"]
    sign = 1 if want > 0 else -1
    tilt_to(host, target + 5, 0)
    host.wait_for_timeout(2000)
    ok(me(host) not in view(host)["passed"] and me(guests[0]) in view(host)["passed"], "Mia tilts too: through; Steve only leans back: not yet")
    tilt_to(host, target + 5, want + 4 * sign)
    host.wait_for_timeout(300)
    shot(host, "lb-tilt-net")
    ok(until(lambda: view(host)["phase"] == "result", 4000), "Steve tilts as well: through, the bar drops")
    host.get_by_role("button", name="马上下一杆").click()
    ok(until(lambda: view(host)["phase"] == "go" and abs(view(host)["bar"]["side"]) == 18), "bar 2: 18 degrees to a random side")
    errors(everyone)
    for p in everyone:
        p.context.close()


def t_limbo_walk_online(browser):
    # everybody walks under at once, each counted by their own phone, and the others and the big screen see it
    host, guests, everyone = online_limbo(browser, "走过去", "walk", (True, True, True), ("Steve", "Mia", "Jay"))
    mia, jay = guests
    tv = limbo_tv(browser, host)
    for g in everyone:
        g.evaluate(FAKE_WALK)
    host.get_by_role("button", name="开始", exact=True).click()
    for g in everyone:
        g.wait_for_selector(".lb .gauge", timeout=14000)
        lean_to(g, 25)
    ok(all(until(lambda g=g: "往前走" in g.locator(".gauge-note").inner_text(), 3000) for g in everyone), "all three are down there: walk")
    host.wait_for_timeout(300)
    for g in everyone:
        step(g)
    # (a bar is open 22 seconds, and four pages at once are slow here: nothing waits longer than it has to)
    ok(until(lambda: view(host)["steps"] == {me(host): 1, me(mia): 1, me(jay): 1}, 4000, 40), f"a step each, and the table knows ({view(host)['steps']})")
    drawn = lambda pg, who: next((x.get("go") or 0) for x in pg.evaluate("() => window.__limbo3d.poses") if x["id"] == me(who))
    ok(until(lambda: all(drawn(tv, g) == 0.25 for g in everyone), 3000, 40), "on the big screen they are on their way under")
    lean_to(mia, 2)
    step(host)
    # (her phone says it for a moment only, and then shows her the others)
    ok(until(lambda: "碰杆了" in said(mia), 4000, 40), "Mia comes up, and her own phone says why it's over")
    ok(until(lambda: view(host)["failed"] == [me(mia)], 3000, 40), "she is out")
    for n in (2, 3):
        until(lambda: steps_of(host) == n, 3000, 40)
        step(host)
    ok(until(lambda: view(host)["passed"] == [me(host)], 4000, 40), "Steve goes on to the fourth: through")
    shot(tv, "lb-walk-tv")
    lean_to(jay, 50)
    ok(until(lambda: me(jay) in (view(host)["fell"] or []), 3000), "Jay leans much too far under there: over backwards")
    ok(until(lambda: view(host)["phase"] == "end" and view(host)["winner"] == me(host), 5000), "Steve wins")
    shot(tv, "lb-walk-tv-end")
    errors(everyone)
    for pg in everyone + [tv]:
        pg.close()


def t_limbo_party_online(browser):
    host, guests, everyone = online_limbo(browser, "派对", "party")
    for g in everyone:
        auto(g)
    host.get_by_role("button", name="开始", exact=True).click()
    kinds = []
    for i in range(3):
        ok(until(lambda: view(host)["phase"] == "go"), f"bar {i + 1} is up")
        v = view(host)
        kinds.append(v["bar"]["kind"])
        ok(view(guests[0])["bar"] == v["bar"], f"bar {i + 1}: the same {kinds[-1]} bar on both phones")
        ok(until(lambda: view(host)["phase"] == "result", 25000), f"bar {i + 1} ({kinds[-1]}): both through")
        ok(len(view(host)["passed"]) == 2, "nobody out")
        if i == 0:
            shot(host, "lb-party-net")
        if i < 2:
            host.get_by_role("button", name="马上下一杆").click()
    ok(all(k in ("classic", "steady", "moving", "tilt") for k in kinds) and all(kinds[i] != kinds[i - 1] for i in range(1, 3)), f"a different one each bar ({kinds})")
    errors(everyone)
    for g in everyone:
        g.context.close()


# ------------------------------------------------------------------ name that tune

def song_id_of(audio_url):
    """The server sends the preview, not the answer: find the song by its preview in the song list."""
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data", "songs.ts"), encoding="utf-8").read()
    for line in src.splitlines():
        line = line.strip()
        if line.startswith("[") and line.endswith("],"):
            row = json.loads(line[:-1])
            if row[6] and row[6] in audio_url:
                return row[0]
    return None


def tune_kept(pg):
    """The one-phone game as the phone keeps it: its songs, and which one is on."""
    d = json.loads(pg.evaluate("() => localStorage.getItem('changle.game.tune')") or "null")
    return d["data"] if d else None


def tune_right(pg):
    d = tune_kept(pg)
    t = d["tracks"][d["table"]["round"]]
    return [c["id"] for c in t["four"]].index(t["id"])


def t_tune_single(browser):
    """The long walk through this game's own screens is tune_quiz_check.py; here, that it plays."""
    at = lambda s: until(lambda: pg.locator(f'.tb[data-step="{s}"]').count() == 1, 20000)
    pg = phone(browser, "solo", players=PLAYERS[:3], sound=True)
    pg.goto(BASE + "g/name-that-tune/play", wait_until="networkidle")
    pg.wait_for_selector(".shf")
    ok("人人会唱" in pg.locator(".sl.is-now").inner_text(), "the crate opens on 人人会唱")
    shot(pg, "tn-shelf")
    pg.locator(".game-actions .btn-primary").click()
    ok(at("play"), "two taps from the card, the song is on")
    pg.wait_for_timeout(900)
    shot(pg, "tn-play")
    pg.locator(".bz-pad").nth(1).dispatch_event("pointerdown")
    ok(at("answer") and pg.locator(".fo-one").count() == 4, "Mia slaps her own 团子: four titles")
    pg.wait_for_timeout(700)
    pg.locator(".fo-one").nth(tune_right(pg)).click()
    ok(at("reveal") and "Mia" in pg.locator(".tb-line").inner_text() and "+" in pg.locator(".tb-line").inner_text(), "right: the points are hers, nobody had to judge")
    pg.wait_for_timeout(700)
    shot(pg, "tn-reveal")
    first = pg.locator(".bl-title strong").inner_text()
    pg.locator(".tb-next").click()
    at("play")
    pg.locator(".bz-pad").nth(0).dispatch_event("pointerdown")
    at("answer")
    pg.wait_for_timeout(700)
    pg.locator(".fo-one").nth(tune_right(pg)).click()
    at("reveal")
    ok(pg.locator(".bl-title strong").inner_text() != first, "song two is a different song")
    heard = pg.evaluate("() => JSON.parse(localStorage.getItem('lazysusan.tune.heard') || '[]').length")
    ok(heard >= 1, f"the phone remembers what it played ({heard})")
    errors([pg])
    pg.context.close()


def tune_index(v):
    """The server sends the notes, not the answer: find the tune by its notes in the data file."""
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data", "tunes.ts"), encoding="utf-8").read()
    notes = re.findall(r'^\s*tune\("[^"]*", "[^"]*", \d+, "([^"]*)"', src, re.M)
    return notes.index(v["clip"]["notes"])


def t_tune_songs_online(browser):
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_game(host, everyone, "tune")
    ok(until(lambda: view(host)["mode"] == "songs" and view(host)["pool"] == "#hits" and view(host)["quiz"]), "a new table: 人人会唱, everyone picks")
    host.wait_for_selector(".shf")
    shot(guests[0], "tn-songs-net-ready")
    host.locator(".nt-acts .btn-primary").click()
    ok(all(until(lambda g=g: view(g)["phase"] == "listen" and (view(g)["audio"] or "").startswith("https://audio-ssl.itunes.apple.com/")) for g in everyone), "every phone has the same preview")
    ok(len({view(g)["audio"] for g in everyone}) == 1 and view(host)["song"] is None, "the same song for all, and not which one")
    ok(until(lambda: all(g.locator("button.fo-one:not([disabled])").count() == 4 for g in everyone), 15000), "four titles on every phone")
    host.wait_for_timeout(900)
    shot(guests[0], "tn-songs-net-listen")
    v = view(guests[0])
    right = song_id_of(v["audio"])
    ids = [c["id"] for c in v["choices"]]
    ok(right in ids, "the right title is among the four")
    for g, i in ((guests[0], ids.index(right)), (guests[1], ids.index(right)), (host, (ids.index(right) + 1) % 4)):
        g.locator(".fo-one").nth(i).click()
    ok(until(lambda: view(host)["phase"] == "reveal" and sorted(view(host)["right"]) == sorted(me(g) for g in guests)), "the last pick in, the answer's out: Mia and Jay had it")
    host.wait_for_timeout(2400)
    shot(host, "tn-songs-net-reveal")
    ok(host.locator(".bl-cover").count() == 1 and host.locator(".stamp-layer").count() == 0 and host.locator(".nt-tag.is-good").count() == 2, "its cover over the player, nothing over that, and points for the two")
    ok(until(lambda: view(host)["round"] == 2 and view(host)["phase"] == "listen", 14000), "song two comes up by itself")
    ok(view(host)["audio"] != v["audio"], "a different song")
    errors(everyone)
    for g in everyone:
        g.context.close()


def t_tune_online(browser):
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_game(host, everyone, "tune")
    host.wait_for_selector(".crate-all")
    host.locator(".crate-all").click()
    host.locator(".crate-grid button", has_text="八音盒").click()
    ok(until(lambda: view(guests[0])["mode"] == "melody"), "the music box")
    host.wait_for_timeout(900)
    host.locator(".game-setup").click()
    host.get_by_role("button", name=re.compile("^抢答$")).click()
    host.get_by_role("button", name="好了", exact=True).click()
    ok(until(lambda: not view(guests[0])["quiz"]), "a race")
    host.wait_for_timeout(400)
    shot(host, "tn-net-ready")
    host.locator(".nt-acts .btn-primary").click()
    ok(until(lambda: all(g.locator(".bz.is-live").count() == 1 for g in everyone), 15000), "every phone listening, one big buzzer each")
    shot(guests[0], "tn-net-listen")
    guests[0].locator(".bz-pad").dispatch_event("pointerdown")
    ok(until(lambda: view(host)["phase"] == "answer" and view(host)["buzzer"] == me(guests[0])), "Mia buzzed in")
    host.wait_for_timeout(400)
    shot(guests[0], "tn-net-answer")
    v = view(guests[0])
    right = tune_index(v)
    guests[0].locator(".fo-one").nth(v["options"].index(next(o for o in v["options"] if o != right))).click()
    ok(until(lambda: view(host)["phase"] == "listen" and me(guests[0]) in view(host)["locked"]), "wrong: Mia locked out, music back")
    ok(all(g.locator(".stamp-layer").count() == 0 for g in everyone), "and no stamp over anyone's buzzer")
    guests[1].locator(".bz-pad").dispatch_event("pointerdown")
    until(lambda: view(host)["phase"] == "answer")
    v = view(guests[1])
    guests[1].locator(".fo-one").nth(v["options"].index(tune_index(v))).click()
    ok(until(lambda: view(host)["phase"] == "reveal" and view(host)["correct"] == me(guests[1])), "Jay names it")
    host.wait_for_timeout(1500)
    shot(host, "tn-net-reveal")
    errors(everyone)
    for g in everyone:
        g.context.close()


# ------------------------------------------------------------------ euchre

def eu_act_dom(pg, v=None):
    """Make whatever move this phone owes, through the screen. Returns True if it acted."""
    suits = pg.locator(".eu-btn.is-suit")
    if suits.count():
        suits.first.click()
        return True
    pas = pg.locator(".eu-btn.is-pass")
    if pas.count():
        # name trump now and then, so people make it too
        (pg.locator(".eu-btn.is-main") if time.time() % 3 < 1 else pas).first.click()
        return True
    ok_cards = pg.locator(".eu-key[data-ok]")
    if ok_cards.count():
        ok_cards.first.click()
        return True
    return False


def eu_hurry(pg):
    """A tap on the table: the computers get on with it."""
    pg.evaluate("document.querySelector('.eu-hurry')?.click()")


def t_euchre_single(browser):
    pg = phone(browser, "solo")
    pg.goto(BASE + "g/euchre/play", wait_until="networkidle")
    pg.wait_for_selector(".eu-order")
    pg.wait_for_timeout(700)
    ok(pg.locator(".eu-cards [data-face]").count() == 7 and pg.locator(".eu-fig.is-bot").count() == 3, "one phone: three computer players, and the seven trumps in order")
    shot(pg, "eu-setup")
    pg.locator(".game-setup").click()
    pg.get_by_role("button", name="5 分", exact=True).click()
    pg.get_by_role("button", name="好了").click()
    pg.get_by_role("button", name="发牌").click()
    ok(until(lambda: pg.locator(".eu-key").count() == 5, 4000), "one phone: five cards dealt")
    # the deal takes its time, and nobody speaks before it is done
    ok(pg.locator(".eu-dock").count() == 0, "one phone: no buttons while the cards are in the air")
    shots = set()
    end = time.time() + 300
    hands = 0
    told = reload = False
    while time.time() < end:
        if pg.locator(".eu-finale").count():
            pg.wait_for_timeout(900)
            clear_stamps([pg])
            pg.wait_for_timeout(500)
            shot(pg, "eu-end")
            ok(pg.locator(".eu-finale li").count() == 4 and pg.locator(".eu-finale li.is-best").count() == 1, f"one phone: played to five in {hands + 1} hands, and who did what")
            score = [int(x) for x in pg.locator(".eu-score b").all_inner_texts()]
            ok(max(score) >= 5, f"one phone: the score says who won ({score})")
            pg.get_by_role("button", name="再来一局").click()
            ok(until(lambda: pg.locator(".eu-key").count() == 5 and [x for x in pg.locator(".eu-score b").all_inner_texts()] == ["0", "0"], 4000), "one phone: another game from nothing")
            break
        clear_stamps([pg], wait=False)
        nxt = pg.locator(".eu-dock.is-next button")
        if nxt.count():
            hands += 1
            if "result" not in shots:
                pg.wait_for_timeout(1900)
                shot(pg, "eu-result")
                shots.add("result")
            nxt.click()
            pg.wait_for_timeout(300)
            continue
        if pg.locator(".eu-btn.is-suit").count() and "bid2" not in shots:
            shot(pg, "eu-bid2")
            shots.add("bid2")
        if pg.locator(".eu-btn.is-main").count() and "bid1" not in shots:
            pg.wait_for_timeout(500)
            ok(pg.locator(".eu-ask b").count() == 1 and pg.locator(".eu-dock .is-hint").count() >= 1, "one phone: the partner says what to bid, and the button it means glows")
            shot(pg, "eu-bid1")
            shots.add("bid1")
        if pg.locator(".eu-key[data-ok]").count() and pg.locator(".eu-key").count() < 6:
            if not told:
                ok(until(lambda: pg.locator(".ec.is-tip").count() == 1 and pg.locator(".eu-ask b").count() == 1, 4000), "one phone: the partner points at a card and says why")
                tip = pg.locator(".ec.is-tip").get_attribute("data-face")
                ok(pg.locator(f'.eu-key[data-ok][data-card="{tip}"]').count() == 1, "one phone: ...one that may be played")
                pg.locator(".eu-coach").click()
                ok(until(lambda: pg.locator(".ec.is-tip").count() == 0 and pg.locator(".eu-ask b").count() == 0), "one phone: a tap on the face and it keeps quiet")
                pg.locator(".eu-coach").click()
                shot(pg, "eu-play")
                told = True
            elif not reload:
                # closed in the middle of a hand: the same hand is there to come back to
                was = [k.get_attribute("data-card") for k in pg.locator(".eu-key").all()]
                pg.reload(wait_until="networkidle")
                pg.get_by_role("button", name="继续这局").click()
                ok(until(lambda: [k.get_attribute("data-card") for k in pg.locator(".eu-key").all()] == was, 4000), "one phone: a reload keeps the hand")
                reload = True
        if pg.locator(".ec.is-won").count() and "trick" not in shots:
            shot(pg, "eu-trick")
            shots.add("trick")
        if not eu_act_dom(pg):
            eu_hurry(pg)
        pg.wait_for_timeout(120)
    else:
        ok(False, "one phone: game didn't finish in time")
    errors([pg])
    pg.context.close()


def t_euchre_online(browser):
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_game(host, everyone, "euchre")
    v = view(host)
    ok(v["phase"] == "setup" and sum(1 for s in v["seats"] if s["pid"]) == 3, "three people seated, one bot")
    host.wait_for_timeout(500)
    shot(host, "eu-net-setup")
    jay = guests[1]
    jv = view(jay)
    bot_seat = next(i for i, s in enumerate(jv["seats"]) if not s["pid"])
    jay.locator(".eu-sit").first.click()
    ok(until(lambda: view(host)["seats"][bot_seat]["pid"] == me(jay)), "Jay moves to the empty seat")
    host.locator(".game-setup").click()
    host.get_by_role("button", name="5 分", exact=True).click()
    host.keyboard.press("Escape")
    ok(until(lambda: view(guests[0])["target"] == 5), "first to five")
    shot(guests[0], "eu-net-setup-guest")
    host.get_by_role("button", name="发牌").click()
    ok(all(until(lambda g=g: view(g)["phase"] in ("bid1", "bid2", "discard", "play")) for g in everyone), "dealt on every phone")
    hands_v = [view(g)["hand"] for g in everyone]
    ok(all(len(h) == 5 for h in hands_v) and len({c for h in hands_v for c in h}) == 15, "five private cards each")
    shots = set()
    end = time.time() + 300
    while time.time() < end:
        v = view(host)
        if v["phase"] == "end":
            break
        clear_stamps(everyone, wait=False)
        if v["phase"] == "hand":
            if "hand" not in shots:
                host.wait_for_timeout(2200)
                shot(host, "eu-net-hand")
                shot(guests[0], "eu-net-hand")
                shots.add("hand")
            nxt = host.locator(".eu-dock.is-next button")
            if nxt.count():
                try:
                    nxt.first.click(timeout=1500)
                except Exception:
                    pass
            until(lambda: view(host)["phase"] != "hand", 3000)
            continue
        if v["phase"] == "trick" and "trick" not in shots:
            shot(host, "eu-net-trick")
            shots.add("trick")
        acted = False
        for g in everyone:
            gv = view(g)
            if gv["mySeat"] is not None and gv["turn"] == gv["mySeat"] and gv["phase"] in ("bid1", "bid2", "discard", "play"):
                if gv["phase"] == "play" and len(gv["trick"]) >= 2 and "play" not in shots:
                    g.wait_for_timeout(450)
                    shot(g, "eu-net-play")
                    shots.add("play")
                if gv["phase"] == "bid1" and "bid1" not in shots:
                    g.wait_for_timeout(400)
                    shot(g, "eu-net-bid1")
                    shots.add("bid1")
                acted = eu_act_dom(g, gv)
                if acted:
                    until(lambda g=g, gv=gv: view(g)["turn"] != gv["turn"] or view(g)["phase"] != gv["phase"] or len(view(g)["trick"]) != len(gv["trick"]), 3000)
                break
        if not acted:
            time.sleep(0.2)
    v = view(host)
    ok(v["phase"] == "end" and max(v["score"]) >= 5, f"online: played to five ({v['score']})")
    ok(all(until(lambda g=g: g.locator(".eu-finale li").count() == 4, 9000) for g in everyone), "online: every phone sees who did what")
    host.wait_for_timeout(1200)
    clear_stamps(everyone)
    host.wait_for_timeout(500)
    shot(host, "eu-net-end")
    host.get_by_role("button", name="再来一局").click()
    ok(all(until(lambda g=g: view(g)["phase"] == "setup") for g in everyone), "online: back to the seats for another")
    errors(everyone)
    for g in everyone:
        g.context.close()


# ------------------------------------------------------------------ 到此一游 (runs at /trip: start the game's server on 8799)


def t_trip_online(browser):
    host, guests, code = seat_table(browser, ["Steve", "Mia"])
    tv = browser.new_context(viewport={"width": 1366, "height": 768}).new_page()
    tv._errs, tv._name = [], "tv"
    tv.on("pageerror", lambda e: tv._errs.append(str(e)))
    tv.goto(BASE + f"tv/{code}", wait_until="networkidle")
    until(lambda: room(tv))
    everyone = [host] + guests
    # nobody is asked anything more: everyone boards by themselves
    start_game(host, everyone, "trip")
    trip = re.compile(r"/trip/r/(\d{4})\?table=" + code)
    for g in everyone:
        g.wait_for_url(trip, timeout=8000)
    tv.wait_for_url(re.compile(r"/trip/tv/\d{4}\?table=" + code), timeout=8000)
    num = trip.search(host.url).group(1)
    ok(all(num in g.url for g in everyone) and num in tv.url, f"every phone and the big screen went to room {num}")
    for g in everyone:
        g.wait_for_selector(".lobby .lobby-invite", timeout=8000)
    ok(all(code in g.locator(".lobby .lobby-invite").inner_text() for g in everyone), "the game's lobby shows the table's code")
    ok(until(lambda: host.locator(".lobby-go").count() == 1), "the table's host is the game's host: the start button is on that phone")
    ok(guests[0].locator(".lobby-go").count() == 0, "the guest's has none")
    ok(until(lambda: "Mia" in guests[0].inner_text(".lobby .teams") and "Steve" in guests[0].inner_text(".lobby .teams")), "names came along")
    tv.wait_for_selector(".lobby-tv .tablecode", timeout=8000)
    ok(tv.locator(".lobby-tv .tablecode").inner_text() == code, "the big screen says to join the table")
    shot(host, "trip-lobby")
    # a guest goes back to the table: the game is still on there
    guests[0].get_by_role("button", name=re.compile("回到这桌")).click()
    guests[0].wait_for_url(re.compile(r"/t/" + code), timeout=8000)
    ok(until(lambda: guests[0].get_by_role("button", name="回到这局").count() == 1), "back at the table, the game is still on")
    # the host comes back from the game's last screen: the game ends at the table
    host.evaluate(f"() => sessionStorage.setItem('trip.over', '{num}')")
    host.get_by_role("button", name=re.compile("回到这桌")).click()
    host.wait_for_url(re.compile(r"/t/" + code), timeout=8000)
    ok(until(lambda: room(host) and room(host)["game"] is None), "the host's phone ended it: back in the table's lobby")
    ok(until(lambda: room(guests[0]) and room(guests[0])["game"] is None), "and so is everyone else")
    # a saved game to carry on is said while everyone boards: nobody leaves without it
    start_game(host, everyone, "trip")
    host.get_by_role("button", name="等一下，接着玩上次的存档").click(timeout=1500)
    ok(until(lambda: host.locator("#trip-save").count() == 1), "a saved game to carry on: the page asks for its code")
    shot(host, "trip-saved")
    host.wait_for_timeout(3500)
    ok(all("/t/" + code in g.url for g in everyone) and (view(host) or {}).get("code") is None, "nobody has left without it")
    host.get_by_role("button", name="开一局").click()
    for g in everyone:
        g.wait_for_url(trip, timeout=8000)
    ok(num not in host.url and trip.search(host.url).group(1) in guests[0].url, "or a new one after all: everyone goes to it")
    errors(everyone)
    for g in everyone + [tv]:
        g.context.close()


def t_trip_single(browser):
    # (with nobody on the phone, a game's link shows its card first, since #74)
    pg = phone(browser, "solo", players=PLAYERS[:1])
    pg.goto(BASE + "#/g/trip", wait_until="networkidle")
    pg.wait_for_url(re.compile(r"/trip/demo"), timeout=8000)
    ok(until(lambda: pg.locator(".lobby.solo").count() == 1), "one phone: the game's one-phone page")
    errors([pg])
    pg.context.close()


# ------------------------------------------------------------------ 戏精大赏

def t_drama(browser):
    """It has a check of its own (drama_check.py: every way to play it, one phone and a table with a TV)."""
    import drama_check
    fails.extend(drama_check.run(browser, list(drama_check.PARTS)))


TESTS = {
    "trip": [t_trip_single, t_trip_online],
    "superlatives": [t_superlatives_single, t_superlatives_secret, t_superlatives_quiet, t_superlatives_voice, t_superlatives_switch, t_superlatives_wrap, t_superlatives_people, t_superlatives_hot, t_superlatives_real, t_superlatives_ours, t_superlatives_small, t_superlatives_online, t_superlatives_ours_net, t_superlatives_whisper],
    "drama": [t_drama],
    "punchline": [t_punchline_single, t_punchline_online],
    "postit": [t_postit_single, t_postit_phone, t_postit_mime, t_postit_face, t_postit_two, t_postit_nye, t_postit_own, t_postit_ai, t_postit_film, t_postit_online],
    "freeze": [t_freeze_single, t_freeze_sound, t_freeze_songs, t_freeze_film, t_freeze_online, t_freeze_ready_room, t_freeze_online_more, t_freeze_online_slow, t_freeze_online_fake, t_freeze_camera, t_freeze_camera_late, t_freeze_camera_stuck, t_freeze_camera_wechat, t_freeze_online_camera],
    "limbo": [t_limbo_single, t_limbo_dark, t_limbo_any_way_up, t_limbo_last_second, t_limbo_upright, t_limbo_handsfree, t_limbo_alone, t_limbo_online, t_limbo_line_online, t_limbo_tv_comes, t_limbo_ease, t_limbo_ease_online, t_limbo_blind_single, t_limbo_blind_online, t_limbo_fall_single, t_limbo_fall_online, t_limbo_last_fall_online],
    "limbo-variants": [t_limbo_steady_single, t_limbo_moving_single, t_limbo_nosensor_single, t_limbo_tilt_single, t_limbo_walk_single, t_limbo_walk_closest, t_limbo_party_single, t_limbo_steady_online, t_limbo_moving_online, t_limbo_tilt_online, t_limbo_walk_online, t_limbo_party_online],
    "limbo-coach": [t_limbo_coach_moving, t_limbo_coach_holds],
    "limbo-band": [t_limbo_band],
    "tune": [t_tune_single, t_tune_songs_online, t_tune_online],
    "euchre": [t_euchre_single, t_euchre_online],
}

if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for name, fns in TESTS.items():
            if ONLY and name not in ONLY:
                continue
            print(f"--- {name}", flush=True)
            for fn in fns:
                try:
                    fn(browser)
                except Exception as e:
                    ok(False, f"{fn.__name__} crashed: {e}")
        browser.close()

    print("\nparty test:", "ALL PASS" if not fails else f"{len(fails)} FAILED: {fails}")
    sys.exit(1 if fails else 0)
