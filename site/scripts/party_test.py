"""The seven newer games, one phone and online, against the local dev servers.

usage: python3 scripts/party_test.py [base_url] [game ...]
games: superlatives punchline postit freeze limbo limbo-variants tune euchre
Screenshots go to $SHOTS (default: scratchpad/party).
"""
import json, math, os, re, sys, time
from playwright.sync_api import sync_playwright

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173/")
ONLY = [a for a in sys.argv[1:] if not a.startswith("http")]
OUT = os.environ.get("SHOTS", "/tmp/claude-0/-home-claude/9e141460-a70a-5df4-ae5a-70d27259d966/scratchpad/party")
os.makedirs(OUT, exist_ok=True)
# the lobby's games in order (ONLINE_GAMES in shared/protocol.ts): a game's index is its tile
ORDER = ["truth", "rogue", "trip", "superlatives", "king", "drama", "postit", "limbo", "prompts", "euchre", "dice", "freeze", "wheel", "undercover", "tune", "punchline", "draw", "dj", "hide", "lastcard", "straightface", "dance", "hangon"]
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
    settings = {"lang": lang, "sound": sound, "music": sound, "customPenalty": "", "players": players or []}
    pg.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s);" % json.dumps(json.dumps(settings)))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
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


def seat_table(browser, names, lang="zh"):
    host = phone(browser, names[0], lang)
    host.goto(BASE, wait_until="networkidle")
    host.wait_for_timeout(400)
    # (the bar's 入座: a name, and a table of your own)
    host.locator(".dock-join").click()
    host.locator("#online-name").fill(names[0])
    host.wait_for_timeout(400)
    host.locator(".join-open").click()
    host.wait_for_url(re.compile(r"/t/[A-Z0-9]{4}"), timeout=5000)
    code = re.search(r"/t/([A-Z0-9]{4})", host.url).group(1)
    until(lambda: room(host))
    guests = []
    for n in names[1:]:
        g = phone(browser, n, lang)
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


def start_game(host, everyone, gid):
    if room(host)["front"] != GAME_INDEX[gid]:
        host.locator(f'.lobby [data-tile="{GAME_INDEX[gid]}"]').click()
        until(lambda: room(host)["front"] == GAME_INDEX[gid])
        host.wait_for_timeout(300)
    host.locator(".lobby-actions .btn-primary").click()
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
    sup_throw(pg, ".aw-fan", 4)
    ok(pg.locator(".aw-back-n").first.inner_text() == "4" and pg.locator(".aw-thrown").count() > 0, "one phone: Steve throws four things at the stage")
    shot(pg, "sup-win")
    pg.wait_for_timeout(900)
    sup_btn(pg, "Mia 喝一口").click()
    ok(until(lambda: pg.locator(".stamp-layer").count() == 1, 3000) and "Mia" in pg.locator(".stamp-layer").inner_text(), "one phone: Mia's sip")
    clear_stamps([pg])
    ok(until(lambda: "第 2 / 5" in pg.locator(".ui-game-header").inner_text() and pg.locator(".aw-tags").count() == 1, 3000), "one phone: straight on to the second award")
    # a tie: everyone who got as many stands there
    pg.wait_for_timeout(500)
    point()
    sup_btn(pg, "平手，不止一个").click()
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
    sup_btn(pg, "再来五个奖").click()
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
    sup_pull(pg, lambda: shot(pg, "sup-pull"))
    ok(until(lambda: pg.locator(".aw-env.is-read").count() == 1, 2000) and pg.locator(".aw-winner").count() == 0, "secret: the card is held up to be read")
    pg.wait_for_timeout(500)
    shot(pg, "sup-read")
    ok(until(lambda: pg.locator(".aw-winner").count() == 1, 5000) and pg.locator(".aw-win-name").inner_text() == "Mia", "secret: out they come: Mia")
    pg.wait_for_timeout(1300)
    ok("3 票" in pg.locator(".aw-said").inner_text() and "全票通过" in pg.locator(".aw-said").inner_text(), "secret: three votes, everybody's but her own")
    won = ["Mia", "Jay", "Kev", "Mia、Steve", "Mia"]
    for r in range(5):
        if r:
            pg.wait_for_selector(".aw-env")
            pg.wait_for_timeout(600)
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


def t_superlatives_small(browser):
    """A small phone and eight people, and one held sideways: everyone is on the stage, whole, nothing to scroll."""
    eight = PLAYERS[:4] + [{"id": f"p{i}", "name": n} for i, n in enumerate(["Lily", "Christopher", "Ann", "欧阳小明"], start=4)]
    for name, w, h in (("small", 360, 640), ("sideways", 740, 360)):
        pg = phone(browser, name, players=eight, w=w, h=h)
        pg.goto(BASE + "#/g/superlatives", wait_until="networkidle")
        pg.wait_for_selector(".aw-wait")
        pg.wait_for_timeout(600)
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
    host.locator(".ui-sheet").get_by_role("button", name=re.compile("辣一点")).click()
    ok(until(lambda: "spicy" in (view(guests[0]) or {}).get("packs", []), 3000), "online: a pack the host turns on shows on every phone")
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
    guests[1].locator(".topbar .icon-btn").first.click()
    guests[1].wait_for_timeout(400)
    guests[1].get_by_role("button", name="离开这桌").last.click()
    ok(until(lambda: len(room(host)["seats"]) == 3, 6000), "Jay left the table")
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
    more = sup_btn(host, "再来五个奖")
    ok(until(lambda: more.count() == 1 and more.is_enabled(), 5000), "then the host can go on")
    more.click()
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

def t_punchline_single(browser):
    pg = phone(browser, "solo", players=PLAYERS[:3])
    pg.goto(BASE + "#/g/punchline", wait_until="networkidle")
    pg.wait_for_selector(".pl-prompt")
    pg.get_by_role("button", name="开始").click()
    for i in range(3):
        pg.wait_for_selector(".pass-curtain")
        if i == 0:
            pg.wait_for_timeout(3600)
            shot(pg, "pl-pass")
        pg.locator(".game-actions .btn-primary").click()
        pg.wait_for_selector(".pl-solo-write textarea")
        boxes = pg.locator(".pl-solo-write textarea")
        for j in range(boxes.count()):
            if i == 2 and j == 1:
                pg.get_by_role("button", name="想不出来？给我一个（分数减半）").last.click()
                continue
            boxes.nth(j).fill(["冰箱里住着一只企鹅", "老板说今天放假", "外卖小哥是我前任", "我的猫会说英语", "月亮其实是个灯泡", "恐龙只是想减肥"][(i * 2 + j) % 6])
        if i == 0:
            shot(pg, "pl-write")
        pg.locator(".game-actions button[type=submit]").click()
    pg.wait_for_selector(".sh-stage .sh-ans")
    pg.wait_for_timeout(4200)
    shot(pg, "pl-present")
    pg.get_by_role("button", name="念完了，开始举手").click()
    pg.wait_for_selector(".pl-tally-row")
    pg.locator(".pl-tally-row").first.locator("button[aria-label$='多一票']").click()
    pg.wait_for_timeout(500)
    shot(pg, "pl-board")
    pg.get_by_role("button", name="揭晓是谁写的").click()
    pg.wait_for_selector(".sh-by")
    pg.wait_for_timeout(4600)
    shot(pg, "pl-result")
    ok(pg.locator(".sh-sweep").count() == 0, "one vote is not a sweep (needs two)")
    ok(pg.locator(".sh-token .pl-hand").count() == 1, "the counted hand shows up on the answer")
    pg.wait_for_timeout(1200)
    clear_stamps([pg])
    errors([pg])
    pg.context.close()


def t_punchline_online(browser):
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_game(host, everyone, "punchline")
    shot(host, "pl-net-write")
    answers = ["我的手机先睡了", "Wi-Fi 叫 别偷了", "外星人要求退货", "冰箱在开会", "猫已读不回", "老板也想辞职"]
    n = 0
    for g in everyone:
        # one prompt at a time: the next box comes up once the last one is sent
        ok(g.locator(".pl-write form textarea").count() == 1, f"{g._name}: one box at a time")
        while g.locator(".pl-write form textarea").count():
            g.locator(".pl-write form textarea").first.fill(answers[n % len(answers)])
            g.locator(".pl-write form button[type=submit]").first.click()
            g.wait_for_timeout(150)
            n += 1
        if g is not everyone[-1]:  # (the last one's answers end the writing)
            ok(g.locator(".pl-write .pl-sent").count() == 2, f"{g._name}: both answers sent, each on its own line")
    ok(until(lambda: view(host)["phase"] == "vote"), "all answers in: voting starts")
    host.wait_for_timeout(500)
    voter = next(g for g in everyone if view(g)["match"]["canVote"])
    ok(voter.locator(".sh-stage.is-phone").count() == 1, "no TV in the room: every phone plays the show")
    voter.wait_for_timeout(400)
    shot(voter, "pl-net-vote")
    voter.locator(".sh-ans.is-tappable").first.click()
    ok(until(lambda: view(host)["phase"] == "result"), "the only voter voted: result")
    host.wait_for_timeout(1200)
    shot(host, "pl-net-result")
    v = view(host)
    ok(sum((a["votes"] or 0) for a in v["match"]["answers"]) == 1, "one vote counted")
    clear_stamps(everyone)
    host.get_by_role("button", name="下一题").click()
    ok(until(lambda: view(host)["phase"] in ("vote", "result")), "next matchup")
    errors(everyone)
    for g in everyone:
        g.context.close()


# ------------------------------------------------------------------ post-it

def t_postit_single(browser):
    pg = phone(browser, "solo", players=PLAYERS[:2])
    pg.goto(BASE + "#/g/postit", wait_until="networkidle")
    pg.wait_for_selector(".deck-grid")
    pg.locator(".deck-pick").nth(1).click()
    pg.get_by_role("button", name="45 秒").click()
    shot(pg, "pi-setup")
    pg.get_by_role("button", name="开始", exact=True).click()
    pg.wait_for_selector(".pass-curtain")
    shot(pg, "pi-ready")
    pg.get_by_role("button", name="举好了，开始").click()
    pg.wait_for_selector(".heads-word", timeout=8000)
    pg.wait_for_timeout(400)
    shot(pg, "pi-word")
    pg.locator(".heads-ok").click()
    pg.wait_for_timeout(700)
    pg.locator(".heads-ok").click()
    pg.wait_for_timeout(700)
    pg.locator(".heads-pass").click()
    pg.wait_for_timeout(700)
    ok(pg.locator(".heads-score").inner_text().strip().endswith("2"), "two right on the tap fallback (the lower half), one pass (the upper half)")
    pg.wait_for_selector(".heads-list", timeout=75000)
    shot(pg, "pi-done")
    ok(pg.locator(".heads-list li").count() == 3, "three words listed after the round")
    errors([pg])
    pg.context.close()


def t_postit_online(browser):
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_game(host, everyone, "postit")
    notes = ["孙悟空", "Pikachu", "熊猫"]
    for i, g in enumerate(everyone):
        g.locator(".pi-note-input").fill(notes[i])
        if i == 0:
            shot(g, "pi-net-write")
        g.get_by_role("button", name="贴上去").click()
    ok(until(lambda: view(host)["phase"] == "play"), "all notes stuck on: play")
    host.wait_for_timeout(600)
    v = view(host)
    ok(v["notes"][me(host)] is None and sum(1 for n in v["notes"].values() if n) == 2, "host sees two notes, not their own")
    turn = by_pid(everyone, v["turn"])
    others = [g for g in everyone if g is not turn]
    turn.locator(".pi-ask input").fill("我是动物吗？")
    turn.locator(".pi-ask button").click()
    until(lambda: view(others[0])["asking"])
    others[0].locator(".pi-reply.is-no").click()
    others[1].locator(".pi-reply.is-yes").click()
    ok(until(lambda: len(view(turn)["replies"]) == 2), "both replies reached the asker")
    shot(turn, "pi-net-ask")
    shot(others[0], "pi-net-reply")
    # the asker's note, seen from another phone
    mine = view(others[0])["notes"][me(turn)]
    turn.locator(".pi-guess input").fill(mine["zh"])
    turn.locator(".pi-guess button[type=submit]").click()
    ok(until(lambda: me(turn) in view(host)["solved"]), "guessed right")
    turn.wait_for_timeout(500)
    shot(turn, "pi-net-solved")
    ok(view(turn)["notes"][me(turn)] is not None, "a solved player sees their own note")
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
    ok(pg.locator(".fz-foot button, .game-foot button").count() == 2 and "淘汰赛 · 随机换歌 · 花样全开" in pg.locator(".game-setup").inner_text(), "before the music there's one line of what's chosen, and one big button")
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


# counts the notes and the stop-and-start cycles from now on (installed with evaluate, so after the page loaded)
SPY_NOTES = """() => {
  if (window.__spied) return;
  window.__spied = true; window.__notes = 0; window.__kicks = 0;
  for (const K of ['OscillatorNode', 'AudioBufferSourceNode']) {
    const st = window[K].prototype.start;
    window[K].prototype.start = function (...a) { window.__notes++; return st.apply(this, a); };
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
    pg.get_by_role("button", name="迪斯科", exact=True).click()  # a busy song, so the note counts below mean something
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


def t_freeze_online(browser):
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_game(host, everyone, "freeze")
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
    ok(mia.evaluate("() => window.__notes") > 5, "sound turned on mid-round: the music joins")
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
    host.get_by_role("button", name="再来一局").click()
    ok(all(until(lambda g=g: view(g)["phase"] == "ready", 3000) for g in everyone), "and round again")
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
  navigator.mediaDevices.getUserMedia = async () => c.captureStream(30);
}"""


def t_freeze_camera(browser):
    pg = phone(browser, "solo-cam", players=PLAYERS[:3])
    pg.goto(BASE + "g/freeze-dance/play", wait_until="networkidle")
    pg.wait_for_selector(".fz.is-setup .fz-club.is-ready")
    pg.evaluate(FAKE_CAMERA)
    pg.locator(".game-setup").click()
    cam = pg.locator(".ui-switch", has_text="摄像头当裁判")
    ok(cam.get_attribute("aria-pressed") == "false", "the camera judge is off to start with")
    cam.click()
    ok(cam.get_attribute("aria-pressed") == "true", "turned on")
    ok(until(lambda: "框出谁动了" in cam.inner_text(), 20000), f"the camera and the pose model are ready ({cam.inner_text()})")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(400)
    pg.get_by_role("button", name="放音乐").click()
    ok(until(lambda: fz_phase(pg) == "dance"), "dancing")
    ok(until(lambda: pg.locator(".fz-cam video").count() == 1 and pg.locator(".fz-club").count() == 0, 5000), "the camera's picture takes the club's place, to aim it")
    shot(pg, "fz-cam-dance")
    ok(fz_cut(pg), "cut")
    ok("木头人" in pg.locator(".fz-splash").inner_text(), "木头人！ over the picture")
    ok(until(lambda: "看到 0 人" in pg.locator(".fz-cam").inner_text(), 3000), "it says how many it sees")
    ok(pg.locator(".fz-pick").count() == 3, "names to tap under it")
    ok(until(lambda: pg.locator(".fz-cam-view.is-held").count() == 1, 6000), "the end of the hold is kept as a photo")
    ok("没看到谁动" in pg.locator(".fz-cam").inner_text(), "nobody seen moving")
    pg.locator(".fz-pick").first.click()
    ok("推倒 1 个" in pg.locator(".game-actions").inner_text(), "a name tapped counts")
    shot(pg, "fz-cam-photo")
    pg.locator(".game-actions button.btn-primary").click()
    clear_stamps([pg])
    ok(until(lambda: fz_phase(pg) == "dance" and pg.locator(".fz-cam-view.is-held").count() == 0, 6000), "next round: back to the live picture")
    ok(fz_cut(pg), "cut")
    pg.locator(".fz-pick").first.click()
    pg.locator(".game-actions button.btn-primary").click()
    clear_stamps([pg])
    ok(until(lambda: fz_phase(pg) == "end", 5000), "the end")
    ok(pg.locator(".fz-photo").count() >= 1, "with the camera's own photos")
    ok(pg.evaluate("() => [...document.querySelectorAll('video')].every((v) => !v.srcObject)"), "and the camera off")
    shot(pg, "fz-cam-end")
    errors([pg])
    pg.context.close()


def t_freeze_online_camera(browser):
    """A phone just watching stands on the table as the camera; when it saw someone move, the table waits for its names."""
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay", "Lu"])
    mia, jay, lu = guests
    everyone = [host] + guests
    lu.locator(".table-btn").click()
    lu.wait_for_timeout(500)
    lu.locator(".table-watch button").click()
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
    ok(until(lambda: lu.locator(".fz-cam video").count() == 1 and "看到" in lu.locator(".fz-cam").inner_text(), 20000), "its picture, with the pose model running")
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


def limbo_poster(pg, tag):
    """The end as a picture to keep: drawn on this phone, the right shape, with a way to hand it over; and the stage is as it was after."""
    before = pg.evaluate("() => { const c = document.querySelector('canvas.lbs-3d'); return [c.width, c.height]; }")
    pg.get_by_role("button", name="存海报").click()
    ok(until(lambda: pg.locator(".lb-poster img").is_visible(), 15000), f"{tag}: the poster is drawn")
    size = pg.evaluate("() => { const i = document.querySelector('.lb-poster img'); return [i.naturalWidth, i.naturalHeight, i.src.slice(0, 15), Math.round(i.src.length / 1400)]; }")
    ok(size[:3] == [1080, 1440, "data:image/jpeg"] and 60 < size[3] < 900, f"{tag}: three by four, a JPEG of {size[3]} KB")
    ok(pg.locator(".ui-sheet:has(.lb-poster) button", has_text=re.compile("发给朋友|保存图片")).count() == 1, f"{tag}: a share or save button")
    shot(pg, f"lb-poster-{tag.replace(' ', '-')}")
    pg.locator(".ui-sheet:has(.lb-poster)").get_by_role("button", name="关闭").last.click()
    ok(until(lambda: not pg.locator(".lb-poster img").is_visible(), 3000), f"{tag}: and away again")
    after = pg.evaluate("() => { const c = document.querySelector('canvas.lbs-3d'); return [c.width, c.height]; }")
    ok(before == after, f"{tag}: the stage is its own size again {after}")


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
    ok(until(lambda: pg.locator(".lb-board li").count() == 2, 6000) and "Steve" in pg.locator(".lb-board li").first.inner_text() and "20°" in pg.locator(".lb-board li").first.inner_text(), "then the standings, the deepest bar by each name")
    ok("新纪录" in pg.locator(".lb-record").inner_text(), "the first game sets this phone's record")
    pg.wait_for_timeout(600)
    shot(pg, "lb-end")
    limbo_poster(pg, "one phone")
    pg.get_by_role("button", name="再来一局").click()
    ok(until(lambda: "这部手机的纪录 20°" in said(pg), 3000), "which the start of the next game remembers")
    errors([pg])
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
    ok(until(lambda: pg.locator(".lb-turn-name").count() == 1 and "Mia" in pg.locator(".lb-turn-name").inner_text(), 8000), "nobody presses anything: it's Mia's turn")
    pg.wait_for_timeout(1500)
    ok(pg.locator(".lb-count").count() == 0, "still on Steve's chest: it waits")
    held(pg, 20, 55)
    pg.wait_for_timeout(700)
    held(pg, 205, 87)
    ok(until(lambda: pg.locator(".lb-count").count() == 1, 2500), "Mia reads it and puts it on hers: it counts her in")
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
    pg.get_by_role("button", name="盲仰").click()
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
    host.get_by_role("button", name="盲仰").click()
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
    ok(v["winner"] == me(host) and v["locks"][me(host)] == target - 1, "Steve closest wins, angles revealed")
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
    shot(host, "lb-net-end")
    ok(view(host)["winner"] == me(host), "Steve wins the limbo")
    limbo_poster(jay, "online")
    host.get_by_role("button", name="再来一局").click()
    ok(until(lambda: view(jay)["phase"] == "ready" and me(jay) in view(jay)["alive"]), "play again: Jay is back in, and can still turn motion sensing on")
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
    pg.get_by_role("button", name=mode, exact=True).click()
    ok(mode in pg.locator(".lb-modes [aria-pressed=true]").inner_text(), f"[{mode}] picked")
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
    ok(until(lambda: "稳住 2.5 秒" in said(pg), 4000), "both through, bar 2: a longer hold")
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
    ok(until(lambda: pg.locator(".lb-ask").count() == 1 and "10° 到 30°" in pg.locator(".lb-ask").inner_text(), 4000), "bar 2 floats between 10 and 30 degrees")
    pg.get_by_role("button", name="准备好了").click()
    ok(until(lambda: pg.locator(".lb-verdict").count() == 1, 16000) and "跟住了" in pg.locator(".lb-verdict").inner_text(), "Steve keeps up with bar 2")
    pg.evaluate("() => { window.__auto = false; }")
    pg.get_by_role("button", name=re.compile("下一个")).click()
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb .gauge[data-band]", timeout=6000)
    t0 = time.time()
    ok(until(lambda: pg.locator(".lb-verdict").count() == 1, 12000), "Mia stands still: she loses it")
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
    pg.get_by_role("button", name="跟着动的杆", exact=True).click()
    pg.get_by_role("button", name="放音乐，开始").click()
    ok(until(lambda: pg.locator(".lb [role=alert]").count() == 1, 5000), "no sensor: the phone says so")
    pg.wait_for_timeout(300)
    ok(pg.locator(".lb[data-phase=setup]").count() == 1 and "真杆子" in pg.locator(".lb [role=alert]").inner_text(), "the moving bar doesn't start; it points at the real bar")
    pg.get_by_role("button", name="真杆子", exact=True).click()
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
    pg.get_by_role("button", name=mode, exact=True).click()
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
    ok(c["buzz"] == 1, f"a wobble: one low buzz {c}")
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


def online_limbo(browser, mode, mode_id, sensors=(True, True)):
    """Steve hosts, Mia joins, Limbo in this way to play; the phones with a sensor turn it on."""
    host, guests, _ = seat_table(browser, ["Steve", "Mia"])
    everyone = [host] + guests
    start_game(host, everyone, "limbo")
    host.get_by_role("button", name=mode, exact=True).click()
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


def t_tune_single(browser):
    pg = phone(browser, "solo", players=PLAYERS[:3])
    # real songs (the default): the list loads on demand, the reveal links to Apple Music
    pg.goto(BASE + "#/g/tune", wait_until="networkidle")
    pg.wait_for_selector(".vinyl")
    pg.get_by_role("button", name="英文", exact=True).click()  # drop English: Chinese songs only
    ok(pg.locator(".tn-pool .chip[aria-pressed=true]", has_text="华语").count() == 1 and pg.locator(".tn-pool .chip[aria-pressed=true]", has_text="英文").count() == 0, "languages toggle one by one")
    pg.get_by_role("button", name="5 首").click()
    shot(pg, "tn-songs-setup")
    pg.get_by_role("button", name="开始").click()
    ok(until(lambda: pg.get_by_role("button", name="揭晓歌名").count() == 1, 8000), "real songs: a song is up")
    pg.wait_for_timeout(1200)
    shot(pg, "tn-songs-play")
    pg.get_by_role("button", name="揭晓歌名").click()
    pg.wait_for_selector(".song-title")
    link = pg.locator(".song-link").get_attribute("href") or ""
    ok(re.match(r"^https://music\.apple\.com/[a-z]{2}/song/\d+$", link) is not None, f"the reveal links to Apple Music ({link})")
    pg.wait_for_timeout(700)
    shot(pg, "tn-songs-reveal")
    first = pg.locator(".song-title strong").inner_text()
    pg.locator(".picker .chip").first.click()
    ok(until(lambda: pg.locator(".tn-round").inner_text().startswith("第 2 首"), 3000), "a point and on to song two")
    pg.get_by_role("button", name="揭晓歌名").click()
    pg.wait_for_selector(".song-title")
    ok(pg.locator(".song-title strong").inner_text() != first, "song two is a different song")
    heard = pg.evaluate("() => JSON.parse(localStorage.getItem('lazysusan.tune.heard') || '[]').length")
    ok(heard >= 1, f"the phone remembers what it played ({heard})")
    # melodies
    pg.goto(BASE + "#/", wait_until="networkidle")
    pg.goto(BASE + "#/g/tune", wait_until="networkidle")
    pg.wait_for_selector(".vinyl")
    pg.get_by_role("button", name="旋律").click()
    pg.get_by_role("button", name="5 首").click()
    shot(pg, "tn-setup")
    pg.get_by_role("button", name="开始").click()
    pg.wait_for_selector(".stages")
    pg.wait_for_timeout(900)
    shot(pg, "tn-play")
    pg.get_by_role("button", name="多放几个音").click()
    pg.get_by_role("button", name="揭晓歌名").click()
    pg.wait_for_selector(".tune-title")
    shot(pg, "tn-reveal")
    pg.locator(".picker .chip").first.click()
    ok(until(lambda: pg.locator(".tn-round").inner_text().startswith("第 2 首"), 3000), "a point and on to song two")
    # buzzer pads
    pg.goto(BASE + "#/", wait_until="networkidle")
    pg.goto(BASE + "#/g/tune", wait_until="networkidle")
    pg.wait_for_selector(".vinyl")
    pg.get_by_role("button", name="抢答器").click()
    pg.get_by_role("button", name="开始").click()
    pg.wait_for_selector(".pads .pad")
    pg.locator(".pad").nth(1).dispatch_event("pointerdown")
    pg.locator(".pad").nth(0).dispatch_event("pointerdown")
    ok(pg.locator(".pad.is-first").count() == 1 and "Mia" in pg.locator(".pad.is-first").inner_text(), "first pad down wins")
    shot(pg, "tn-pads")
    pg.get_by_role("button", name="对了").click()
    ok("1" in pg.locator(".pad").nth(1).inner_text(), "Mia scores")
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
    ok(until(lambda: view(host)["mode"] == "songs"), "real songs by default")
    host.get_by_role("button", name="英文", exact=True).click()
    ok(until(lambda: view(guests[0])["pool"] == "zh:any"), "the host drops English: Chinese songs only, and the table sees it")
    host.wait_for_timeout(300)
    shot(guests[0], "tn-songs-net-ready")
    host.get_by_role("button", name="放第一首").click()
    ok(all(until(lambda g=g: view(g)["phase"] == "listen" and (view(g)["audio"] or "").startswith("https://audio-ssl.itunes.apple.com/")) for g in everyone), "every phone has the same preview")
    ok(len({view(g)["audio"] for g in everyone}) == 1 and view(host)["song"] is None, "the same song for all, and not which one")
    host.wait_for_timeout(3000)
    shot(guests[0], "tn-songs-net-listen")
    guests[0].locator(".buzz").dispatch_event("pointerdown")
    ok(until(lambda: view(host)["phase"] == "answer"), "Mia buzzed in")
    host.wait_for_timeout(400)
    shot(guests[0], "tn-songs-net-answer")
    v = view(guests[0])
    right = song_id_of(v["audio"])
    ok(right is not None and any(c["id"] == right for c in v["choices"]), "the right title is among the four")
    idx = [c["id"] for c in v["choices"]].index(right)
    guests[0].locator(".tn-option").nth(idx).click()
    ok(until(lambda: view(host)["phase"] == "reveal" and view(host)["correct"] == me(guests[0])), "Mia names it")
    host.wait_for_timeout(900)
    shot(host, "tn-songs-net-reveal")
    ok(host.locator(".vinyl-art").count() == 1 and host.locator(".song-link").count() == 1, "cover on the record, Apple Music link")
    ok(until(lambda: view(host)["round"] == 2 and view(host)["phase"] == "listen", 12000), "song two comes up by itself")
    ok(view(host)["audio"] != v["audio"], "a different song")
    errors(everyone)
    for g in everyone:
        g.context.close()


def t_tune_online(browser):
    host, guests, _ = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_game(host, everyone, "tune")
    host.get_by_role("button", name="旋律").click()
    ok(until(lambda: view(guests[0])["mode"] == "melody"), "melody mode")
    shot(host, "tn-net-ready")
    host.get_by_role("button", name="放第一首").click()
    ok(all(until(lambda g=g: view(g)["phase"] == "listen") for g in everyone), "every phone listening")
    host.wait_for_timeout(2200)
    shot(guests[0], "tn-net-listen")
    guests[0].locator(".buzz").dispatch_event("pointerdown")
    ok(until(lambda: view(host)["phase"] == "answer" and view(host)["buzzer"] == me(guests[0])), "Mia buzzed in")
    host.wait_for_timeout(400)
    shot(guests[0], "tn-net-answer")
    v = view(guests[0])
    right = tune_index(v)
    wrong = next(o for o in v["options"] if o != right)
    idx = v["options"].index(wrong)
    guests[0].locator(".tn-option").nth(idx).click()
    ok(until(lambda: view(host)["phase"] == "listen" and me(guests[0]) in view(host)["locked"]), "wrong: Mia locked out, music back")
    clear_stamps(everyone)
    guests[1].locator(".buzz").dispatch_event("pointerdown")
    until(lambda: view(host)["phase"] == "answer")
    v = view(guests[1])
    guests[1].locator(".tn-option").nth(v["options"].index(tune_index(v))).click()
    ok(until(lambda: view(host)["phase"] == "reveal" and view(host)["correct"] == me(guests[1])), "Jay names it")
    host.wait_for_timeout(700)
    shot(host, "tn-net-reveal")
    errors(everyone)
    for g in everyone:
        g.context.close()


# ------------------------------------------------------------------ euchre

def eu_act_dom(pg, v=None):
    """Make whatever move this phone owes, through the screen. Returns True if it acted."""
    if pg.locator(".eu-suit").count():
        pg.locator(".eu-suit").first.click()
        return True
    legal = pg.locator(".eu-hand button.ecard.is-legal")
    if legal.count():
        legal.first.click()
        return True
    order = pg.get_by_role("button", name=re.compile("就它做主|拿起来|Order it up|Pick it up"))
    pas = pg.get_by_role("button", name=re.compile("^(过|Pass)$"))
    if pas.count():
        # order it up now and then, so people make trump too
        if order.count() and time.time() % 3 < 1:
            order.first.click()
        else:
            pas.first.click()
        return True
    return False


def t_euchre_single(browser):
    pg = phone(browser, "solo")
    pg.goto(BASE + "#/g/euchre", wait_until="networkidle")
    pg.wait_for_selector(".eu-setup")
    pg.wait_for_timeout(700)
    shot(pg, "eu-setup")
    pg.get_by_role("button", name="先到 5 分").click()
    pg.get_by_role("button", name="发牌").click()
    ok(until(lambda: pg.locator(".eu-hand .ecard").count() == 5, 4000), "one phone: five cards dealt")
    shots = set()
    end = time.time() + 300
    hands = 0
    while time.time() < end:
        clear_stamps([pg], wait=False)
        if pg.locator(".eu-result").count():
            hands += 1
            if "result" not in shots:
                pg.wait_for_timeout(700)
                shot(pg, "eu-result")
                shots.add("result")
            btn = pg.locator(".game-actions .btn-primary")
            if "再来一局" in btn.inner_text():
                pg.wait_for_timeout(900)
                clear_stamps([pg])
                shot(pg, "eu-end")
                ok(True, f"one phone: played to five in {hands} hands")
                break
            btn.click()
            pg.wait_for_timeout(300)
            continue
        if pg.locator(".eu-suit").count() and "bid2" not in shots:
            shot(pg, "eu-bid2")
            shots.add("bid2")
        if pg.get_by_role("button", name=re.compile("^(过)$")).count() and not pg.locator(".eu-suit").count() and "bid1" not in shots:
            pg.wait_for_timeout(500)
            shot(pg, "eu-bid1")
            shots.add("bid1")
        if pg.locator(".eu-hand button.ecard.is-legal").count() and pg.locator(".eu-center .ecard").count() >= 2 and "play" not in shots:
            pg.wait_for_timeout(450)
            shot(pg, "eu-play")
            shots.add("play")
        if pg.locator(".ecard.is-win").count() and "trick" not in shots:
            shot(pg, "eu-trick")
            shots.add("trick")
        if not eu_act_dom(pg):
            pg.wait_for_timeout(150)
        else:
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
    jay.get_by_role("button", name="换到这里").click()
    ok(until(lambda: view(host)["seats"][bot_seat]["pid"] == me(jay)), "Jay moves to the empty seat")
    host.get_by_role("button", name="先到 5 分").click()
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
                host.wait_for_timeout(600)
                shot(host, "eu-net-hand")
                shot(guests[0], "eu-net-hand")
                shots.add("hand")
            host.locator(".eu-result .btn-primary").click()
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
    host.wait_for_timeout(900)
    clear_stamps(everyone)
    shot(host, "eu-net-end")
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
    start_game(host, everyone, "trip")
    ok(host.get_by_role("button", name="开一局").count() == 1, "the host can open the game")
    ok(guests[0].get_by_text("等主人开局").count() == 1, "the others wait for the host")
    host.get_by_role("button", name="开一局").click()
    trip = re.compile(r"/trip/r/(\d{4})\?table=" + code)
    for g in everyone:
        g.wait_for_url(trip, timeout=8000)
    tv.wait_for_url(re.compile(r"/trip/tv/\d{4}\?table=" + code), timeout=8000)
    num = trip.search(host.url).group(1)
    ok(all(num in g.url for g in everyone) and num in tv.url, f"every phone and the big screen went to room {num}")
    for g in everyone:
        g.wait_for_selector(".lobby .roomcode", timeout=8000)
    ok(all(g.locator(".roomcode .tablecode").inner_text() == code for g in everyone), "the game's lobby shows the table's code")
    ok(host.locator(".lobby section.host").count() == 1, "the table's host is the game's host")
    ok(guests[0].locator(".lobby section.host").count() == 0, "the guest isn't")
    ok(until(lambda: guests[0].locator(".teams").count() == 1) and "Mia" in guests[0].inner_text(".lobby"), "names came along")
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
    errors(everyone)
    for g in everyone + [tv]:
        g.context.close()


def t_trip_single(browser):
    # (with nobody on the phone, a game's link shows its card first, since #74)
    pg = phone(browser, "solo", players=PLAYERS[:1])
    pg.goto(BASE + "#/g/trip", wait_until="networkidle")
    pg.wait_for_url(re.compile(r"/trip/demo"), timeout=8000)
    ok(pg.locator(".lobby .demohead").count() == 1 or until(lambda: pg.locator(".lobby .demohead").count() == 1), "one phone: the game's one-phone page")
    errors([pg])
    pg.context.close()


# ------------------------------------------------------------------ 戏精大赏

# 戏精大赏's buttons wait a moment after the screen changes (a double tap's second tap): a test waits too
DM_SETTLE = 650
# counts the times the page asks to keep the screen on
WAKE = """() => {
  window.__wake = 0;
  const lock = { release: async () => {}, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: async () => { window.__wake += 1; return lock; } } });
}"""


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


def t_drama_single(browser):
    pg = phone(browser, "solo", players=PLAYERS + [{"id": "p4", "name": "Lu"}])
    pg.clock.install()
    pg.goto(BASE + "#/g/drama", wait_until="networkidle")
    pg.wait_for_selector(".dm-marquee")
    pg.evaluate(WAKE)
    pg.get_by_role("button", name="整蛊", exact=True).click()
    pg.get_by_role("button", name="3", exact=True).click()
    shot(pg, "dm-setup")
    pg.get_by_role("button", name="开演").click()
    pg.wait_for_selector(".dm-roster")
    actors = pg.locator(".dm-roster li").count()
    ok(actors >= 2 and actors <= 3, f"a scene with {actors} actors for five players")
    ok(until(lambda: pg.evaluate("() => window.__wake") >= 1, 2000), "the show is on: the screen stays on")
    ok(pg.locator(".dm-beats li").count() == 4 and pg.locator(".dm-roster-play").count() == actors, "how to act it: the scene's four steps, and how each role comes across")
    pg.locator(".dm-tips summary").click()
    ok(pg.locator(".dm-tips li").count() == 5, "and five tips for a first-timer, a tap away")
    shot(pg, "dm-brief")
    pg.wait_for_timeout(DM_SETTLE)
    pg.get_by_role("button", name="发身份牌").click()
    culprits = 0
    for i in range(actors):
        pg.wait_for_timeout(DM_SETTLE)
        if i == 1:
            # the phone takes over a minute to get round: the card reading isn't cut short
            pg.clock.fast_forward(65_000)
            pg.wait_for_timeout(500)
            ok(pg.locator(".pass-curtain").count() == 1 and pg.locator(".dm-clock").count() == 0, "a minute on the way round: the next actor still gets their card")
        pg.locator(".game-actions .btn-primary").click()
        pg.locator(".dm-card-back").click()
        pg.wait_for_timeout(800)
        # only the words say so: every card looks the same (no glow, no red mask to catch from the side)
        culprits += pg.locator(".dm-card-secret .dm-card-label", has_text="你就是").count()
        ok(pg.locator(".dm-card.is-culprit, .dm-card-secret.is-culprit").count() == 0, f"card {i + 1}: nothing but the words tells the culprit apart")
        # a new table is on 新手: the script under the card says how to play it and what to say, step by
        # step, and everyone's has the same box for two more things (only the words differ)
        ok(pg.locator(".dm-book").count() == 1 and pg.locator(".dm-book-steps li").count() == 4 and pg.locator(".dm-book-extra li").count() == 2 and pg.locator(".dm-card-play").count() == 1 and pg.locator(".dm-card-first").count() == 1, f"card {i + 1}: 新手: how to play it and the first line on the card, the script under it, and the same box as everyone")
        # 记住了 twice, quickly: the second tap lands where the next screen's button is
        double_tap(pg, pg.locator(".game-actions .btn-primary"))
        pg.wait_for_timeout(300)
        if i < actors - 1:
            ok(pg.locator(".pass-curtain").count() == 1 and pg.locator(".dm-card-back").count() == 0, f"a double tap on 记住了 stops at handing the phone over, not at the next card ({i + 1})")
        else:
            ok(pg.locator(".dm-clock").count() == 1 and pg.get_by_role("button", name="传手机投票").count() == 0, "a double tap on 记住了，开演！ starts the scene, not the vote")
    ok(culprits == 1, "one actor's card says they're the culprit")
    ok(until(lambda: pg.locator(".dm-clock").count() == 1, 3000), "the curtain opens and the clock runs")
    pg.wait_for_timeout(1600)
    shot(pg, "dm-act")
    pg.get_by_role("button", name="演完了，开始投票").click()
    pg.wait_for_timeout(DM_SETTLE)
    pg.get_by_role("button", name="传手机投票").click()
    voters = 5 - actors
    for k in range(voters):
        pg.wait_for_timeout(DM_SETTLE)
        if k == 1:
            # ...and the vote waits for every ballot, however long the phone takes
            pg.clock.fast_forward(55_000)
            pg.wait_for_timeout(500)
            ok(pg.locator(".pass-curtain").count() == 1 and pg.locator(".dm-reveal").count() == 0, "a minute on the way round: the vote waits for the next ballot")
        pg.locator(".game-actions .btn-primary").click()
        pg.locator(".dm-suspect").nth(k % actors).click()
        rows = pg.locator(".dm-rates li")
        for r in range(rows.count()):
            rows.nth(r).locator(".dm-star").nth((r + k) % 5).click()
        if k == 0:
            shot(pg, "dm-ballot")
        # 交卷 twice, quickly
        double_tap(pg, pg.get_by_role("button", name="交卷"))
        pg.wait_for_timeout(300)
        if k < voters - 1:
            ok(pg.locator(".pass-curtain").count() == 1 and pg.locator(".dm-suspect").count() == 0, f"a double tap on 交卷 stops at handing the phone over, not at the next ballot ({k + 1})")
    ok(until(lambda: pg.locator(".dm-reveal").count() == 1, 3000), "every ballot in: the reveal")
    pg.wait_for_timeout(700)
    ok(pg.locator(".dm-reveal").count() == 1 and pg.locator(".dm-roster").count() == 0, "a double tap on the last 交卷 stays on the reveal")
    ok(until(lambda: pg.locator(".dm-truths li").count() == actors, 6000), "every card is turned over")
    pg.wait_for_timeout(1500)
    shot(pg, "dm-reveal")
    ok(until(lambda: pg.locator(".stamp-layer").count() == 1, 9000), "then the forfeit lands")
    shot(pg, "dm-penalty")
    pg.locator(".stamp-layer button").first.click()
    pg.get_by_role("button", name="下一幕").click()
    ok(until(lambda: pg.locator(".dm-roster").count() == 1, 3000), "act two")
    errors([pg])
    pg.context.close()


def deal_cards(pg, n):
    """One phone: hand the phone round the actors, each turning their card and passing it on."""
    pg.wait_for_timeout(DM_SETTLE)
    pg.get_by_role("button", name="发身份牌").click()
    for _ in range(n):
        pg.wait_for_timeout(DM_SETTLE)
        pg.locator(".game-actions .btn-primary").click()
        pg.locator(".dm-card-back").click()
        pg.wait_for_timeout(800)
        pg.locator(".game-actions .btn-primary").click()
    return until(lambda: pg.locator(".dm-clock").count() == 1, 3000)


def t_drama_cast_single(browser):
    """Who acts, on one phone: tap the names. One name: a monologue, and the audience picks the actor's
    secret out of three. Every name: nobody's watching, so the actors vote on each other."""
    pg = phone(browser, "cast-solo", players=PLAYERS)
    pg.goto(BASE + "#/g/drama", wait_until="networkidle")
    pg.wait_for_selector(".dm-stagecall")
    ok(pg.locator(".dm-stagecall-names .ui-pill-toggle").count() == 4, "one phone: every name, ready to tap")
    ok("随机抽" in pg.locator(".dm-stagecall-next").inner_text(), "nobody tapped: picked at random")
    pg.locator(".dm-stagecall-names .ui-pill-toggle", has_text="Mia").click()
    ok("独角戏" in pg.locator(".dm-stagecall-next").inner_text(), "one name tapped: a one-person show next")
    shot(pg, "dmc-stagecall")
    pg.get_by_role("button", name="开演").click()
    pg.wait_for_selector(".dm-roster")
    ok(pg.locator(".dm-roster li").count() == 1 and pg.locator(".dm-roster li", has_text="Mia").count() == 1, "Mia, alone on stage")
    ok(pg.locator(".dm-hunt-secrets li").count() == 3 and pg.locator(".dm-hunt").count() == 0, "the playbill lists the three secrets instead of a culprit to find")
    shot(pg, "dmc-solo-brief")
    pg.wait_for_timeout(DM_SETTLE)
    pg.get_by_role("button", name="发身份牌").click()
    pg.wait_for_timeout(DM_SETTLE)
    pg.locator(".game-actions .btn-primary").click()
    pg.locator(".dm-card-back").click()
    pg.wait_for_timeout(800)
    ok(pg.locator(".dm-card-secret").count() == 1 and pg.locator(".dm-card-secret.is-culprit").count() == 0, "Mia's card: her real secret and what to do, no culprit's mask")
    shot(pg, "dmc-solo-card")
    pg.locator(".game-actions .btn-primary").click()
    ok(until(lambda: pg.locator(".dm-clock").count() == 1, 3000), "the monologue starts")
    pg.wait_for_timeout(1600)
    pg.get_by_role("button", name="演完了，开始投票").click()
    pg.wait_for_timeout(DM_SETTLE)
    pg.get_by_role("button", name="传手机投票").click()
    for k in range(3):
        pg.wait_for_timeout(DM_SETTLE)
        pg.locator(".game-actions .btn-primary").click()
        ok(pg.locator(".dm-secret").count() == 3 and pg.locator(".dm-suspect").count() == 0 and pg.locator(".dm-rates li").count() == 1, f"ballot {k + 1}: one of three secrets, and stars for Mia")
        pg.locator(".dm-secret").nth(k % 3).click()
        pg.locator(".dm-rates li").first.locator(".dm-star").nth(3).click()
        if k == 0:
            shot(pg, "dmc-solo-ballot")
        pg.get_by_role("button", name="交卷").click()
    ok(until(lambda: pg.locator(".dm-reveal").count() == 1, 3000), "every ballot in: the reveal")
    ok(until(lambda: pg.locator(".dm-secret-results li").count() == 3, 4000) and pg.locator(".dm-secret-results li.is-true").count() == 1, "the votes for each secret, the real one marked")
    pg.wait_for_timeout(3000)
    shot(pg, "dmc-solo-reveal")
    ok(until(lambda: pg.locator(".stamp-layer").count() == 1, 9000), "then the penalty")
    clear_stamps([pg])
    for n in ["Steve", "Jay", "Kev"]:
        pg.locator(".dm-stagecall-names .ui-pill-toggle", has_text=n).click()
    ok("互相" in pg.locator(".dm-stagecall-next").inner_text(), "all four tapped: nobody watching, they'll vote on each other")
    pg.wait_for_timeout(DM_SETTLE)
    pg.get_by_role("button", name="下一幕").click()
    ok(until(lambda: pg.locator(".dm-roster li").count() == 4, 3000) and pg.locator(".dm-peer-note").count() == 1, "four on stage; the playbill says they'll vote on each other")
    shot(pg, "dmc-peer-brief")
    ok(deal_cards(pg, 4), "four cards read: the scene starts")
    pg.wait_for_timeout(1600)
    pg.get_by_role("button", name="演完了，开始投票").click()
    pg.wait_for_timeout(DM_SETTLE)
    ok(pg.locator(".dm-wait-note", has_text="演员轮流投票").count() == 1, "the phone goes round the actors")
    pg.get_by_role("button", name="传手机投票").click()
    names = set()
    for k in range(4):
        pg.wait_for_timeout(DM_SETTLE)
        who = pg.locator(".game-actions .btn-primary").inner_text().replace("我是", "").strip()
        names.add(who)
        pg.locator(".game-actions .btn-primary").click()
        suspects = pg.locator(".dm-suspect")
        ok(suspects.count() == 3 and pg.locator(".dm-rates li").count() == 3 and pg.locator(".dm-suspect", has_text=who).count() == 0, f"{who}'s ballot: the other three, never themselves")
        suspects.nth(k % 3).click()
        rows = pg.locator(".dm-rates li")
        for r in range(rows.count()):
            rows.nth(r).locator(".dm-star").nth((r + k) % 5).click()
        if k == 0:
            shot(pg, "dmc-peer-ballot")
        pg.get_by_role("button", name="交卷").click()
    ok(len(names) == 4, "every actor voted once")
    ok(until(lambda: pg.locator(".dm-truths li").count() == 4, 6000), "the reveal: every card")
    errors([pg])
    pg.context.close()


def t_drama_cast_online(browser):
    """Who acts, online: each player says for themselves; everyone sees it; the scene fits the volunteers."""
    host, guests, code = seat_table(browser, ["Steve", "Mia", "Jay", "Kev"])
    everyone = [host] + guests
    start_game(host, everyone, "drama")
    ok(all(until(lambda g=g: g.locator(".dm-stagecall .ui-tabs-segmented").count() == 1, 4000) for g in everyone), "every phone asks: on stage next, either, or just watching")
    for g in everyone:
        g.get_by_role("radio", name="我只看").click()
    ok(until(lambda: not view(host)["next"]["ok"], 3000), "everyone only wants to watch: nobody can go on")
    ok(host.get_by_role("button", name="还没人上台").is_disabled(), "and the host can't start")
    guests[0].get_by_role("radio", name="我要上台").click()
    guests[1].get_by_role("radio", name="我要上台").click()
    ok(until(lambda: view(host)["next"]["lo"] == 2 and host.locator(".dm-stagecall-who", has_text="Mia").count() == 1, 3000), "two volunteers: everyone sees who, and two go up")
    shot(host, "dmc-online-stagecall")
    host.get_by_role("button", name="开演").click()
    ok(until(lambda: view(host)["phase"] == "brief", 5000), "curtain up")
    cast = sorted(c["pid"] for c in view(host)["cast"])
    ok(cast == sorted([me(guests[0]), me(guests[1])]), "the two volunteers are the cast")

    def play_through(actors, voters, peer):
        for a in actors:
            a.locator(".dm-card-back").click()
            a.wait_for_timeout(700)
            a.locator(".dm-cardwrap .btn-primary").click()
        ok(until(lambda: view(host)["phase"] == "act", 4000), "every card read: action")
        actors[0].wait_for_timeout(DM_SETTLE)
        actors[0].get_by_role("button", name="演完了，开始投票").click()
        ok(until(lambda: view(host)["phase"] == "vote", 4000) and view(host)["peer"] == peer, f"the vote ({'the actors, on each other' if peer else 'the audience'})")
        n = len(view(host)["cast"])
        for k, g in enumerate(voters):
            g.wait_for_selector(".dm-ballot")
            mine = me(g) if peer else None
            ok(g.locator(".dm-suspect").count() == (n - 1 if peer else n), f"{g._name}'s ballot: {'everyone but themselves' if peer else 'every actor'}")
            g.locator(".dm-suspect").nth(k % g.locator(".dm-suspect").count()).click()
            rows = g.locator(".dm-rates li")
            for r in range(rows.count()):
                rows.nth(r).locator(".dm-star").nth((r + k) % 5).click()
            if peer and k == 0:
                shot(g, "dmc-online-peer-ballot")
            g.get_by_role("button", name="交卷").click()
        ok(until(lambda: view(host)["phase"] == "reveal", 5000), "every vote in: the reveal")

    actors = [g for g in everyone if me(g) in cast]
    play_through(actors, [g for g in everyone if me(g) not in cast], False)
    # the penalty lands eight seconds after the reveal: wait for it before moving on
    until(lambda: any(g.locator(".stamp-layer").count() for g in everyone), 9500)
    clear_stamps(everyone)
    # next time everyone goes up: nobody's left watching, so the actors vote on each other
    for g in everyone:
        g.get_by_role("radio", name="我要上台").click()
    ok(until(lambda: view(host)["next"]["lo"] == 4, 3000), "all four want to act")
    host.wait_for_timeout(DM_SETTLE)
    host.get_by_role("button", name="下一幕").click()
    ok(until(lambda: view(host)["phase"] == "brief" and len(view(host)["cast"]) == 4, 5000) and view(host)["peer"], "act two: all four on stage")
    ok(until(lambda: host.locator(".dm-peer-note").count() == 1, 3000) or host.locator(".dm-cardwrap").count() == 1, "the actors know they'll vote on each other")
    play_through(everyone, everyone, True)
    errors(everyone)
    for g in everyone:
        g.context.close()


def write_scene(pg, title, by=None):
    """Fill in 戏精大赏's scene form and add it to the table."""
    pg.locator(".dm-written .btn").click()
    pg.wait_for_selector("#dw-title")
    pg.locator("#dw-title").fill(title)
    pg.locator("#dw-setup").fill("中秋家宴上，最贵的那盒月饼只剩一个空盒子。")
    roles = pg.locator(".dw-role")
    for i, n in enumerate(["外婆", "表弟", "新女婿"]):
        roles.nth(i).locator("input").nth(0).fill(n)
    pg.locator("#dw-culprit").fill("偷月饼的人")
    pg.locator("#dw-card").fill("月饼是你偷吃的，盒子是你放回去的。要比谁都生气。")
    if by:
        pg.locator(".dm-writer .chip", has_text=by).click()
    pg.get_by_role("button", name="加到这一桌").click()
    ok(until(lambda: pg.locator(".dw-note").count() == 1, 3000), "the scene is added to the table")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(700)


def t_drama_written(browser):
    """Scenes players write: on one phone (Jay wrote it), then at an online table (a guest's)."""
    pg = phone(browser, "writer", players=PLAYERS)
    pg.goto(BASE + "#/g/drama", wait_until="networkidle")
    pg.wait_for_selector(".dm-marquee")
    write_scene(pg, "空月饼盒", by="Jay")
    ok(pg.locator(".dm-written li", has_text="空月饼盒").count() == 1, "one phone: the scene waits on the setup screen")
    pg.get_by_role("button", name="开演").click()
    pg.wait_for_selector(".dm-roster")
    ok(pg.locator(".dm-title", has_text="空月饼盒").count() == 1 and pg.locator(".dm-credit", has_text="Jay").count() == 1, "one phone: it's played first, credited to Jay")
    ok(pg.locator(".dm-roster li", has_text="Jay").count() == 1, "one phone: Jay is on stage in it")
    errors([pg])
    pg.context.close()

    host, guests, code = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    start_game(host, everyone, "drama")
    write_scene(guests[1], "空月饼盒")
    ok(all(until(lambda g=g: g.locator(".dm-written li", has_text="空月饼盒").count() == 1, 5000) for g in everyone), "online: everyone sees the scene a guest wrote")
    ok("偷吃" not in json.dumps(view(host), ensure_ascii=False), "online: its cards stay secret until it's played")
    host.get_by_role("button", name="开演").click()
    ok(until(lambda: (view(host) or {}).get("phase") == "brief", 5000), "online: curtain up")
    v = view(host)
    ok(v["scene"]["title"]["zh"] == "空月饼盒" and any(c["pid"] == me(guests[1]) for c in v["cast"]), "online: the guest's scene is first, with them on stage")
    errors(everyone)
    for g in everyone:
        g.context.close()


def t_drama_duel(browser):
    """演技 PK: the cast list and each card explain the style, the card carries the line and a link to videos."""
    for lang, site, word, labels in (("zh", "https://search.bilibili.com/all?keyword=", "下雨", ("演技 PK", "开演", "发身份牌")), ("en", "https://www.youtube.com/results?search_query=", "rain", ("Acting duel", "Curtain up", "Deal the cards"))):
        pg = phone(browser, f"duel-{lang}", lang=lang, players=PLAYERS)
        pg.goto(BASE + "#/g/drama", wait_until="networkidle")
        pg.wait_for_selector(".dm-marquee")
        pg.get_by_role("button", name=labels[0], exact=True).click()
        pg.get_by_role("button", name=labels[1]).click()
        pg.wait_for_selector(".dm-roster")
        ok(pg.locator(".dm-roster li").count() == 2 and pg.locator(".dm-roster-main > span").count() == 2, f"[{lang}] a duel: two actors, and the cast list says what each style looks like")
        line = pg.locator(".dm-title").first.inner_text().split("\n")[0].strip("「」\"“” ")
        pg.wait_for_timeout(DM_SETTLE)
        pg.get_by_role("button", name=labels[2]).click()
        for i in range(2):
            pg.wait_for_timeout(DM_SETTLE)
            pg.locator(".game-actions .btn-primary").click()
            ok(pg.locator(".dm-card-see").count() == 0, f"[{lang}] card {i + 1}: face down, nothing gives the style away")
            pg.locator(".dm-card-back").click()
            pg.wait_for_timeout(800)
            ok(len(pg.locator(".dm-card-brief").inner_text()) > 12 and word in pg.locator(".dm-card-demo").inner_text().lower(), f"[{lang}] card {i + 1}: what to do, and the everyday sentence said that way")
            ok(line in pg.locator(".dm-card-line").inner_text(), f"[{lang}] card {i + 1}: the line to say is on the card")
            see = pg.locator(".dm-card-see")
            ok(see.count() == 1 and (see.get_attribute("href") or "").startswith(site) and see.get_attribute("target") == "_blank", f"[{lang}] card {i + 1}: a link to videos of the style, opening in a new page")
            if i == 0:
                shot(pg, "dm-duel-card")
            pg.locator(".game-actions .btn-primary").click()
            pg.wait_for_timeout(300)
        ok(until(lambda: pg.locator(".dm-clock").count() == 1, 3000), f"[{lang}] both have read their cards: the duel is on")
        errors([pg])
        pg.context.close()


def t_drama_online(browser):
    host, guests, code = seat_table(browser, ["Steve", "Mia", "Jay", "Kev", "Lu"])
    everyone = [host] + guests
    tv_ctx = browser.new_context(viewport={"width": 1366, "height": 768})
    tv = tv_ctx.new_page()
    tv._errs = []
    tv._name = "tv"
    tv.on("pageerror", lambda e: tv._errs.append(str(e)))
    tv.goto(BASE + f"#/tv/{code}", wait_until="networkidle")
    start_game(host, everyone, "drama")
    host.evaluate(WAKE)
    host.get_by_role("button", name="高手", exact=True).click()
    ok(until(lambda: view(guests[0])["diff"] == "hard"), "the host sets it up; the table sees it")
    host.get_by_role("button", name="开演").click()
    ok(until(lambda: view(host)["phase"] == "brief"), "a scene is dealt")
    ok(until(lambda: host.evaluate("() => window.__wake") >= 1, 2000), "online: the show is on, the screen stays on")
    # the host sits in the audience for this scene (another scene until they do): their double tap below
    for _ in range(12):
        if me(host) not in [c["pid"] for c in view(host)["cast"]]:
            break
        host.wait_for_timeout(DM_SETTLE + 100)
        host.get_by_role("button", name="换个剧本").click()
        host.wait_for_timeout(900)
    ok(me(host) not in [c["pid"] for c in view(host)["cast"]], "the host is in the audience")
    ok(until(lambda: host.locator(".dm-beats li").count() >= 3, 3000) and host.locator(".dm-tips").count() == 1, "online: the scene's steps, and the first-timer tips")
    v = view(host)
    cast = [c["pid"] for c in v["cast"]]
    actors = [g for g in everyone if me(g) in cast]
    audience = [g for g in everyone if me(g) not in cast]
    ok(len(actors) == len(cast) and all(view(a)["me"] for a in actors) and not any(view(a)["me"] for a in audience), "each actor has a card, nobody else")
    shot(actors[0], "dmn-card")
    shot(audience[0], "dmn-brief")
    for a in actors:
        a.locator(".dm-card-back").click()
        a.wait_for_timeout(700)
        a.locator(".dm-cardwrap .btn-primary").click()
    ok(until(lambda: view(host)["phase"] == "act"), "everyone's read their card: action")
    ok(until(lambda: tv.locator(".tvd-script-beat").count() == 1 and tv.locator(".tvd-caption").count() == 0, 4000), "the TV: under the stage, the scene's name and the step it's at")
    tv.wait_for_timeout(1800)
    tv.screenshot(path=os.path.join(OUT, "dmn-act-tv.png"))
    shot(audience[0], "dmn-act")
    actors[0].get_by_role("button", name="演完了，开始投票").click()
    ok(until(lambda: view(host)["phase"] == "vote"), "an actor calls the wrap: the vote")
    for k, g in enumerate(audience):
        g.locator(".dm-suspect").nth(k % len(cast)).click()
        rows = g.locator(".dm-rates li")
        for r in range(rows.count()):
            rows.nth(r).locator(".dm-star").nth((r + k + 1) % 5).click()
        if k == 0:
            shot(g, "dmn-ballot")
        if g is not host:
            g.get_by_role("button", name="交卷").click()
            continue
        # the host's 交卷 twice, quickly: 现在揭晓 comes up where the finger is, and waits a moment
        x, y = tap_point(g, g.get_by_role("button", name="交卷"))
        g.touchscreen.tap(x, y)
        ok(until(lambda: g.get_by_role("button", name="现在揭晓").count() == 1, 3000, step=40), "the host's ballot is in: 现在揭晓 comes up")
        # a tap on 现在揭晓 this soon, wherever it ended up, and one where the finger still is
        g.evaluate("() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('现在揭晓'))?.click()")
        under = g.evaluate("([x, y]) => (document.elementFromPoint(x, y)?.closest('button')?.textContent || '').trim()", [x, y])
        g.touchscreen.tap(x, y)
        g.wait_for_timeout(700)
        ok(view(host)["phase"] == "vote" and len(view(host)["voted"]) == 1, f"a double tap doesn't reveal before the others have voted (under the finger: {under or 'nothing'})")
    ok(until(lambda: view(host)["phase"] == "reveal"), "the audience has voted: the reveal")
    host.wait_for_timeout(4500)
    shot(host, "dmn-reveal")
    tv.screenshot(path=os.path.join(OUT, "dmn-reveal-tv.png"))
    r = view(host)["result"]
    ok(r and set(r["cards"].keys()) == set(cast) and r["culprit"] in cast, "the truth: every card, and the culprit")
    clear_stamps(everyone)
    errors(everyone + [tv])
    for g in everyone:
        g.context.close()
    tv_ctx.close()


def t_drama_classic(browser):
    """名场面: one phone in English films (the setup, the playbill, every card, stars only, the reveal),
    then an online table in Chinese films with the TV showing the steps."""
    pg = phone(browser, "classic", players=PLAYERS)
    pg.goto(BASE + "#/g/drama", wait_until="networkidle")
    pg.wait_for_selector(".dm-marquee")
    pg.get_by_role("button", name="名场面", exact=True).click()
    ok(until(lambda: pg.get_by_role("button", name="中文影视").get_attribute("aria-pressed") == "true", 2000), "famous scenes: Chinese film and TV to start with")
    ok(pg.get_by_role("button", name="高手", exact=True).count() == 0, "no difficulty: the original sets it")
    pg.get_by_role("button", name="英文影视").click()
    shot(pg, "dmk-setup")
    pg.get_by_role("button", name="开演").click()
    pg.wait_for_selector(".dm-roster")
    n = pg.locator(".dm-roster li").count()
    ok(n == 2 and pg.locator(".dm-classic-show").count() == 1 and pg.locator(".dm-hunt").count() == 0, "a famous scene for two of four, the show it's from, nobody to find")
    see = pg.locator(".dm-playbill .dm-see-original")
    ok(see.count() == 1 and (see.get_attribute("href") or "").startswith("https://www.youtube.com/results?search_query=") and see.get_attribute("target") == "_blank", "the original, on YouTube, in a new page")
    ok(pg.locator(".dm-beats li").count() >= 3 and pg.locator(".dm-roster-play").count() == 2 * n, "how it goes, and each part's way of playing it and first line")
    ok(pg.locator(".dm-tips summary", has_text="名场面").count() == 1, "tips for a first famous scene")
    shot(pg, "dmk-brief")
    pg.wait_for_timeout(DM_SETTLE)
    pg.get_by_role("button", name="发身份牌").click()
    for i in range(n):
        pg.wait_for_timeout(DM_SETTLE)
        pg.locator(".game-actions .btn-primary").click()
        ok(pg.locator(".dm-cardwrap .dm-see-original").count() == 0, f"card {i + 1}: face down")
        pg.locator(".dm-card-back").click()
        pg.wait_for_timeout(800)
        ok(pg.locator(".dm-card-play").count() == 1 and pg.locator(".dm-card-first").count() == 1 and pg.locator(".dm-card-secret").count() == 0 and pg.locator(".dm-card-watermark").count() == 0, f"card {i + 1}: the part, how to play it, the first line, no secret")
        ok(pg.locator(".dm-cardwrap .dm-see-original").count() == 1, f"card {i + 1}: and the original to watch")
        if i == 0:
            shot(pg, "dmk-card")
        pg.locator(".game-actions .btn-primary").click()
        pg.wait_for_timeout(300)
    ok(until(lambda: pg.locator(".dm-clock").count() == 1, 3000), "every card read: action")
    ok(pg.locator(".dm-wait-note", has_text="最有名的台词").count() == 1 and pg.locator(".dm-twist").count() == 0, "the phone says: follow the steps, say the famous line")
    pg.wait_for_timeout(1600)
    pg.get_by_role("button", name="演完了，开始投票").click()
    pg.wait_for_timeout(DM_SETTLE)
    ok(pg.locator(".dm-wait-note", has_text="谁最像原片").count() == 1, "the audience gives stars")
    pg.get_by_role("button", name="传手机投票").click()
    for k in range(4 - n):
        pg.wait_for_timeout(DM_SETTLE)
        pg.locator(".game-actions .btn-primary").click()
        ok(pg.locator(".dm-suspect").count() == 0 and pg.locator(".dm-rates li").count() == n and pg.locator(".dm-ask", has_text="像不像原片").count() == 1, f"ballot {k + 1}: stars only")
        rows = pg.locator(".dm-rates li")
        for r in range(n):
            rows.nth(r).locator(".dm-star").nth(4 if r == 0 else 1).click()
        if k == 0:
            shot(pg, "dmk-ballot")
        pg.get_by_role("button", name="交卷").click()
    ok(until(lambda: pg.locator(".dm-headline", has_text="谁最像原版").count() == 1, 5000), "the reveal: who nailed it")
    ok(until(lambda: pg.locator(".dm-best").count() == 1, 4000) and pg.locator(".dm-truth-secret").count() == 0, "best actor, and no secrets to show")
    shot(pg, "dmk-reveal")
    until(lambda: pg.locator(".stamp-layer").count() == 1, 7000)
    clear_stamps([pg])
    errors([pg])
    pg.context.close()

    host, guests, code = seat_table(browser, ["Steve", "Mia", "Jay", "Kev"])
    everyone = [host] + guests
    tv_ctx = browser.new_context(viewport={"width": 1366, "height": 768})
    tv = tv_ctx.new_page()
    tv._errs = []
    tv._name = "tv"
    tv.on("pageerror", lambda e: tv._errs.append(str(e)))
    tv.goto(BASE + f"#/tv/{code}", wait_until="networkidle")
    start_game(host, everyone, "drama")
    host.get_by_role("button", name="名场面", exact=True).click()
    ok(until(lambda: view(guests[0])["mode"] == "classic" and view(guests[0])["cset"] == "zh", 3000), "online: the table sees famous scenes, Chinese film and TV")
    ok(until(lambda: any(w in " ".join(tv.locator(".tvd-chips").all_inner_texts()) for w in ("中文影视", "Chinese film & TV")), 4000), "the TV says what's on tonight")
    for g in guests[:3]:
        g.get_by_role("radio", name="我要上台").click()
    ok(until(lambda: view(host)["next"]["lo"] == 3, 3000), "three volunteers: three go up")
    host.get_by_role("button", name="开演").click()
    ok(until(lambda: view(host)["phase"] == "brief", 5000), "curtain up")
    v = view(host)
    ok(v["classic"] and v["classic"]["set"] == "zh" and len(v["cast"]) == 3 and all(c.get("first") for c in v["cast"]), "a Chinese famous scene for the three, every part with its line")
    ok(until(lambda: tv.locator(".tvd-credit", has_text=str(v["classic"]["year"])).count() == 1 and tv.locator(".tvd-setup").count() == 1, 4000), "the TV shows the film, its year and what happens")
    see = host.locator(".dm-playbill .dm-see-original")
    ok(see.count() == 1 and (see.get_attribute("href") or "").startswith("https://search.bilibili.com/all?keyword="), "the original, on Bilibili")
    tv.wait_for_timeout(800)
    tv.screenshot(path=os.path.join(OUT, "dmk-brief-tv.png"))
    actors = [g for g in everyone if me(g) in [c["pid"] for c in v["cast"]]]
    for a in actors:
        a.locator(".dm-card-back").click()
        a.wait_for_timeout(700)
        ok(a.locator(".dm-cardwrap .dm-see-original").count() == 1, f"{a._name}'s card: the original to watch")
        a.locator(".dm-cardwrap .btn-primary").click()
    ok(until(lambda: view(host)["phase"] == "act", 4000), "every card read: action")
    ok(until(lambda: tv.locator(".tvd-script-steps li").count() == len(v["classic"]["beats"]) and tv.locator(".tvd-script-steps li.is-on").count() == 1, 4000), "the TV: under the stage, the story's steps, the first one lit")
    tv.wait_for_timeout(1800)
    tv.screenshot(path=os.path.join(OUT, "dmk-act-tv.png"))
    actors[0].get_by_role("button", name="演完了，开始投票").click()
    ok(until(lambda: view(host)["phase"] == "vote", 4000), "the vote")
    host.wait_for_selector(".dm-ballot")
    ok(host.locator(".dm-suspect").count() == 0 and host.locator(".dm-rates li").count() == 3, "the audience's ballot: stars for each")
    rows = host.locator(".dm-rates li")
    for r in range(3):
        rows.nth(r).locator(".dm-star").nth(r + 1).click()
    host.get_by_role("button", name="交卷").click()
    ok(until(lambda: view(host)["phase"] == "reveal", 5000), "one in the audience, one vote: the reveal")
    ok(until(lambda: any(w in (tv.locator(".tvd-headline").all_inner_texts() or [""])[0] for w in ("谁最像原版", "Who nailed it")), 5000), "the TV: who nailed it")
    tv.wait_for_timeout(3500)
    tv.screenshot(path=os.path.join(OUT, "dmk-reveal-tv.png"))
    until(lambda: any(g.locator(".stamp-layer").count() for g in everyone), 7000)
    clear_stamps(everyone)
    errors(everyone + [tv])
    for g in everyone:
        g.context.close()
    tv_ctx.close()


def t_drama_groups(browser):
    """Whose stories: the host picks groups; their scenes come first, and a guest sees the pick."""
    pg = phone(browser, "groups", players=PLAYERS)
    pg.goto(BASE + "#/g/drama", wait_until="networkidle")
    pg.wait_for_selector(".dm-groups")
    ok(pg.locator(".dm-groups .ui-pill-toggle").count() == 8 and pg.locator(".dm-groups .ui-pill-toggle[aria-pressed=true]").count() == 0, "eight groups, none picked")
    pg.locator(".dm-groups .ui-pill-toggle", has_text="菲律宾").click()
    ok(until(lambda: pg.locator(".dm-groups .ui-pill-toggle[aria-pressed=true]").count() == 1, 2000), "the host picks the Filipino stories")
    pg.get_by_role("button", name="名场面", exact=True).click()
    ok(pg.locator(".dm-groups").count() == 0, "famous scenes have no groups")
    pg.get_by_role("button", name="演戏猜坏人", exact=True).click()
    pg.get_by_role("button", name="开演").click()
    pg.wait_for_selector(".dm-roster")
    ok(pg.locator(".dm-tags .dm-tag", has_text="菲律宾").count() == 1, "a Filipino scene first, and the playbill says so")
    errors([pg])
    pg.context.close()

    host, guests, code = seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    tv_ctx = browser.new_context(viewport={"width": 1366, "height": 768})
    tv = tv_ctx.new_page()
    tv._errs = []
    tv._name = "tv"
    tv.on("pageerror", lambda e: tv._errs.append(str(e)))
    tv.goto(BASE + f"#/tv/{code}", wait_until="networkidle")
    start_game(host, everyone, "drama")
    host.locator(".dm-groups .ui-pill-toggle", has_text="韩国").click()
    ok(until(lambda: view(guests[0])["groups"] == ["kr"], 3000), "online: the table gets the host's pick")
    ok(until(lambda: guests[0].locator(".dm-groups-read", has_text="韩国").count() == 1, 3000) and guests[0].locator(".dm-groups").count() == 0, "a guest sees it, and can't change it")
    ok(until(lambda: any(w in " ".join(tv.locator(".tvd-chips").all_inner_texts()) for w in ("韩国", "Korean")), 4000), "the TV says whose stories tonight")
    host.get_by_role("button", name="开演").click()
    ok(until(lambda: (view(host) or {}).get("phase") == "brief", 5000) and view(host)["scene"].get("group") == "kr", "a Korean scene first")
    errors(everyone + [tv])
    for g in everyone:
        g.context.close()
    tv_ctx.close()



def t_drama_read(browser):
    """朗读: one phone (the host's set and kinds, the words only on the reader's card until the
    reading starts, a reading that doesn't pass), then an online table in English-internet pieces
    with the TV: the reader's card, every phone following along, five stars from everyone."""
    pg = phone(browser, "read", players=PLAYERS)
    pg.goto(BASE + "#/g/drama", wait_until="networkidle")
    pg.wait_for_selector(".dm-marquee")
    pg.get_by_role("button", name="朗读", exact=True).click()
    ok(until(lambda: pg.get_by_role("button", name="中文网络").get_attribute("aria-pressed") == "true", 2000), "read aloud: the Chinese internet to start with")
    ok(pg.get_by_role("button", name="高手", exact=True).count() == 0, "no difficulty: the words set it")
    ok(pg.locator(".dm-kinds .ui-pill-toggle").count() == 11 and pg.locator(".dm-kinds .ui-pill-toggle[aria-pressed=true]").count() == 0, "eleven kinds, none picked (all of them)")
    pg.get_by_role("button", name="中英通用").click()
    pg.locator(".dm-kinds .ui-pill-toggle", has_text="哭着读").click()
    pg.locator(".dm-kinds .ui-pill-toggle", has_text="憋笑读").click()
    ok(until(lambda: pg.locator(".dm-kinds .ui-pill-toggle[aria-pressed=true]").count() == 2, 2000), "the host keeps two kinds")
    ok(pg.locator(".dm-stagecall-next", has_text="朗读").count() == 1, "who's up: one person reads")
    shot(pg, "dmr-setup")
    pg.get_by_role("button", name="开演").click()
    pg.wait_for_selector(".dm-roster")
    ok(pg.locator(".dm-roster li").count() == 1 and pg.locator(".dm-read-how").count() == 1 and pg.locator(".dm-hunt").count() == 0, "one reader, how to read it, nobody to find")
    kind = (pg.locator(".dm-read-kind").all_inner_texts() or [""])[0]
    ok(kind.strip() in ("哭着读", "憋笑读"), f"a piece of a picked kind ({kind.strip()})")
    ok(pg.locator(".dm-reading").count() == 0, "the words aren't on the table's screen")
    ok(pg.locator(".dm-tips summary", has_text="朗读").count() == 1, "tips for a first reading")
    shot(pg, "dmr-brief")
    pg.wait_for_timeout(DM_SETTLE)
    pg.get_by_role("button", name="交给朗读的人").click()
    pg.wait_for_timeout(DM_SETTLE)
    pg.locator(".game-actions .btn-primary").click()
    ok(until(lambda: pg.locator(".dm-readcard .dm-reading p").count() >= 5, 3000), "the reader's card: the words to read over")
    shot(pg, "dmr-card")
    pg.wait_for_timeout(DM_SETTLE)
    pg.get_by_role("button", name="准备好了，开始读！").click()
    ok(until(lambda: pg.locator(".dm-reading.is-big p").count() >= 5 and pg.locator(".dm-read-head .dm-clock").count() == 1, 3000), "reading: the words big, the clock beside the title")
    shot(pg, "dmr-act")
    pg.wait_for_timeout(DM_SETTLE)
    pg.get_by_role("button", name="读完了，开始打星").click()
    pg.wait_for_timeout(DM_SETTLE)
    ask = "哭得够不够真" if kind.strip() == "哭着读" else "绷住了吗"
    ok(pg.locator(".dm-wait-note", has_text=ask).count() == 1, "the audience gives stars for the kind's own question")
    pg.get_by_role("button", name="传手机投票").click()
    for k in range(3):
        pg.wait_for_timeout(DM_SETTLE)
        pg.locator(".game-actions .btn-primary").click()
        ok(pg.locator(".dm-rates li").count() == 1 and pg.locator(".dm-ask", has_text=ask).count() == 1 and pg.locator(".dm-suspect").count() == 0, f"ballot {k + 1}: stars for the reader only")
        pg.locator(".dm-rates li").first.locator(".dm-star").nth(1).click()
        if k == 0:
            shot(pg, "dmr-ballot")
        pg.get_by_role("button", name="交卷").click()
    ok(until(lambda: pg.locator(".dm-headline", has_text="没过关").count() == 1, 5000), "two stars: not this time")
    ok(until(lambda: pg.locator(".dm-outcome .hint", has_text="3 星过关").count() == 1, 4000) and pg.locator(".dm-truths li").count() == 1, "the reader's stars, against the bar")
    shot(pg, "dmr-reveal")
    ok(until(lambda: pg.locator(".stamp-layer").count() == 1, 7000), "the reader pays")
    clear_stamps([pg])
    errors([pg])
    pg.context.close()

    host, guests, code = seat_table(browser, ["Steve", "Mia", "Jay", "Kev"])
    everyone = [host] + guests
    tv_ctx = browser.new_context(viewport={"width": 1366, "height": 768})
    tv = tv_ctx.new_page()
    tv._errs = []
    tv._name = "tv"
    tv.on("pageerror", lambda e: tv._errs.append(str(e)))
    tv.goto(BASE + f"#/tv/{code}", wait_until="networkidle")
    start_game(host, everyone, "drama")
    host.get_by_role("button", name="朗读", exact=True).click()
    ok(until(lambda: view(guests[0])["mode"] == "read" and view(guests[0])["rset"] == "zh", 3000), "online: the table sees read aloud, the Chinese internet")
    host.get_by_role("button", name="英文网络").click()
    ok(until(lambda: view(guests[0])["rset"] == "en", 3000), "the host picks the English internet")
    ok(guests[1].locator(".dm-kinds-read").count() == 1 and guests[1].locator(".dm-kinds .ui-pill-toggle").count() == 0, "a guest sees the kinds, and can't change them")
    ok(until(lambda: any(w in " ".join(tv.locator(".tvd-chips").all_inner_texts()) for w in ("英文网络", "English internet")), 4000), "the TV says what's on tonight")
    guests[0].get_by_role("radio", name="我要上台").click()
    ok(until(lambda: view(host)["next"]["lo"] == 1 and not view(host)["next"]["auto"], 3000), "a volunteer: they read")
    host.get_by_role("button", name="开演").click()
    ok(until(lambda: view(host)["phase"] == "brief", 5000), "curtain up")
    v = view(host)
    reader = guests[0]
    rv = view(reader)
    ok(v["read"] and v["read"]["set"] == "en" and len(v["cast"]) == 1 and v["cast"][0]["pid"] == me(reader), "an English-internet piece, for the volunteer")
    ok(len(v["read"]["lines"]) == 0 and len(rv["read"]["lines"]) >= 5, "the words: only on the reader's phone while they read it over")
    ok(until(lambda: reader.locator(".dm-readcard .dm-reading p").count() == len(rv["read"]["lines"]), 3000), "the reader's card shows every line")
    ok(host.locator(".dm-reading").count() == 0 and host.locator(".dm-read-how").count() == 1, "the audience sees how it's read, not the words")
    ok(until(lambda: tv.locator(".tvd-title").count() == 1 and tv.locator(".tvd-hunt").count() == 1, 4000), "the TV shows the title and how to read it")
    tv.wait_for_timeout(800)
    tv.screenshot(path=os.path.join(OUT, "dmr-brief-tv.png"))
    shot(reader, "dmr-card-online")
    reader.get_by_role("button", name="准备好了，开始读").click()
    ok(until(lambda: view(host)["phase"] == "act", 4000), "ready: the reading starts")
    ok(until(lambda: reader.locator(".dm-reading.is-big p").count() == len(rv["read"]["lines"]), 3000), "the reader reads from their phone, big")
    ok(until(lambda: all(g.locator(".dm-reading p").count() == len(rv["read"]["lines"]) and g.locator(".dm-reading.is-big").count() == 0 for g in everyone if g is not reader), 3000), "every other phone follows along")
    ok(until(lambda: tv.locator(".tvd-script.is-read").count() == 1 and tv.locator(".tvd-script-steps").count() == 0, 4000), "the TV: the title, the kind, who's reading and how")
    shot(host, "dmr-act-online")
    tv.wait_for_timeout(1500)
    tv.screenshot(path=os.path.join(OUT, "dmr-act-tv.png"))
    reader.get_by_role("button", name="读完了，开始打星").click()
    ok(until(lambda: view(host)["phase"] == "vote", 4000), "done: the stars")
    for g in everyone:
        if g is reader:
            continue
        g.wait_for_selector(".dm-ballot")
        ok(g.locator(".dm-rates li").count() == 1, f"{g._name}: stars for the reader")
        g.locator(".dm-rates li").first.locator(".dm-star").nth(4).click()
        g.get_by_role("button", name="交卷").click()
    ok(until(lambda: view(host)["phase"] == "reveal", 5000), "everyone voted: the reveal")
    r = view(host)["result"]
    ok(r["stars"][me(reader)] == 5 and r["best"] == [me(reader)] and not r["losers"], "five stars from everyone: the trophy, and nobody pays")
    ok(until(lambda: host.locator(".dm-headline", has_text="全场五星").count() == 1, 5000), "the phones: five stars all round")
    ok(until(lambda: any(w in (tv.locator(".tvd-headline").all_inner_texts() or [""])[0] for w in ("全场五星", "Five stars all round")), 5000), "the TV too")
    tv.wait_for_timeout(3500)
    tv.screenshot(path=os.path.join(OUT, "dmr-reveal-tv.png"))
    errors(everyone + [tv])
    for g in everyone:
        g.context.close()
    tv_ctx.close()

TESTS = {
    "trip": [t_trip_single, t_trip_online],
    "superlatives": [t_superlatives_single, t_superlatives_secret, t_superlatives_quiet, t_superlatives_small, t_superlatives_online, t_superlatives_whisper],
    "drama": [t_drama_single, t_drama_duel, t_drama_online, t_drama_written, t_drama_cast_single, t_drama_cast_online, t_drama_classic, t_drama_groups, t_drama_read],
    "punchline": [t_punchline_single, t_punchline_online],
    "postit": [t_postit_single, t_postit_online],
    "freeze": [t_freeze_single, t_freeze_sound, t_freeze_online, t_freeze_ready_room, t_freeze_online_more, t_freeze_online_slow, t_freeze_online_fake, t_freeze_camera, t_freeze_online_camera],
    "limbo": [t_limbo_single, t_limbo_handsfree, t_limbo_alone, t_limbo_online, t_limbo_blind_single, t_limbo_blind_online, t_limbo_fall_single, t_limbo_fall_online, t_limbo_last_fall_online],
    "limbo-variants": [t_limbo_steady_single, t_limbo_moving_single, t_limbo_nosensor_single, t_limbo_tilt_single, t_limbo_party_single, t_limbo_steady_online, t_limbo_moving_online, t_limbo_tilt_online, t_limbo_party_online],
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
