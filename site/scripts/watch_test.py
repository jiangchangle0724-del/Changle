"""Watching: every game's own big-screen view. A table of three players (four for Undercover), one
phone that only watches (held sideways), and two TVs (1920x1080 and 1280x720) play each game with a
big-screen view through. On the TVs and the watching phone: every phase shows the game's own view,
nothing secret is anywhere in the page (a player's word, card, task or vote before the reveal),
and there are no errors. Against the local dev servers (HANDOFF.md).

usage: python3 scripts/watch_test.py [base_url] [zh|en] [game ...]
games: superlatives undercover tune drama truth wheel dice rogue king prompts postit freeze euchre draw limbo punchline trip call ways dj hide trip-host
(trip last: it sends the table off to 到此一游; call, ways, dj, hide and trip-host each open a table of their own.
Neither game's own server is needed: its answers and pages are stood in for.)
Screenshots of every phase go to $SHOTS (default: scratchpad/watch).
"""
import json, os, re, sys, time
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
import king_moves as K  # noqa: E402
import party_test as P  # noqa: E402
import slow  # noqa: E402
import truth_play as TD  # noqa: E402
from party_test import me, ok, phone, room, until, view  # noqa: E402

BASE = P.BASE
LANG = next((a for a in sys.argv[1:] if a in ("zh", "en")), "zh")
GAMES = [a for a in sys.argv[1:] if not a.startswith("http") and a not in ("zh", "en")]
OUT = os.environ.get("SHOTS", "/tmp/claude-0/-home-claude/9e141460-a70a-5df4-ae5a-70d27259d966/scratchpad/watch")
os.makedirs(OUT, exist_ok=True)
ZH = LANG == "zh"
NAMES = ["Steve", "Mia", "小林"]
# the games with a show of their own on the big screen (the .tvx stage; Punchline has its own, older one)
SHOWS = ("superlatives", "undercover", "tune", "drama", "truth", "wheel", "dice", "rogue", "king", "prompts", "postit", "freeze", "euchre", "draw", "limbo")


def L(zh, en):
    return zh if ZH else en


def clear_stamps(pages, wait=True):
    """Every phone's penalty stamp out of the way. The click goes straight to the stamp's button:
    a headless browser busy drawing two TVs takes seconds to call a stamp that is still settling
    "stable", longer than a song gives (party_test's helper waits for that)."""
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
                        b.first.dispatch_event("click")
                    except Exception:
                        pass
                    break
        if not busy:
            return
        time.sleep(0.5)


def shot(pages, tag):
    for pg in pages:
        pg.screenshot(path=os.path.join(OUT, f"{tag}-{pg._name}.png"))


def screen(browser, name, w, h, code, path=None, click=True):
    """A big screen (a TV, or a computer) showing the table."""
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1)
    pg = ctx.new_page()
    slow.ease(pg, 600)
    settings = {"lang": LANG, "sound": True, "music": False, "customPenalty": "", "players": []}
    pg.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s);" % json.dumps(json.dumps(settings)))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)) if "ViewTransition" not in str(e) else None)  # (party_test.phone says why)
    pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
    pg.on("requestfailed", lambda r: print(f"  ({name}: request failed {r.url[:120]} {r.failure})", flush=True))
    pg._errs = errs
    pg._name = name
    pg.goto(BASE.rstrip("/") + (path or f"/tv/{code}"), wait_until="networkidle")
    if click:
        pg.mouse.click(w // 2, h // 2)  # the click that lets a TV play sound
    return pg


def sit(browser, code, name, w=390, h=844):
    g = phone(browser, name, LANG, w=w, h=h)
    g.goto(BASE + f"#/r/{code}", wait_until="networkidle")
    g.wait_for_timeout(250)
    g.locator(".join-card input").fill(name)
    g.locator(".join-card button[type=submit]").click()
    until(lambda: room(g))
    return g


class Table:
    def __init__(self, browser):
        self.browser = browser
        host, guests, code = P.seat_table(browser, NAMES, LANG)
        self.code = code
        self.players = [host] + guests
        self.host = host
        # the phone that only watches, held sideways
        self.watcher = sit(browser, code, "Lu", 844, 390)
        self.watcher._name = "watcher"
        self.watcher.on("requestfailed", lambda r: print(f"  (watcher: request failed {r.url[:120]} {r.failure})", flush=True))
        self.watcher.locator(".table-btn").click()
        self.watcher.wait_for_timeout(500)
        self.watcher.locator(".ts-tv", has_text=re.compile("投到电视|Put it on a TV")).click(); self.watcher.locator(".cast-phone", has_text=re.compile("我的手机|My phone")).click()
        ok(until(lambda: any(s["id"] == me(self.watcher) and s.get("watch") for s in room(self.host)["seats"])), "Lu just watches")
        self.watcher.keyboard.press("Escape")
        self.watcher.wait_for_timeout(400)
        self.tv = screen(browser, "tv", 1920, 1080, code)
        self.tv720 = screen(browser, "tv720", 1280, 720, code)
        ok(until(lambda: room(self.host)["screens"] == 2), "two big screens show the table")
        self.screens = [self.tv, self.tv720, self.watcher]

    def everyone(self):
        return self.players + self.screens

    def add_player(self, name):
        g = sit(self.browser, self.code, name)
        self.players.append(g)
        return g

    def remove_player(self, g):
        """A player gets up and leaves the table (from the lobby)."""
        clear_stamps([g])
        n = len(room(self.host)["seats"])  # (counted before: the table can hear of it before the next line runs)
        g.locator(".topbar .ui-hall").click()
        g.wait_for_timeout(400)
        g.locator(".sheet").get_by_role("button", name=L("回大厅", "Home")).click()
        ok(until(lambda: len(room(self.host)["seats"]) == n - 1, 12000), f"{g._name} leaves the table")
        self.players.remove(g)
        g.context.close()

    def start(self, gid):
        P.start_game(self.host, self.players, gid)
        ok(all(until(lambda s=s: (view(s) or {}).get("id") == gid) for s in self.screens), f"[{gid}] the screens are in the game")
        if gid in SHOWS:
            for s in self.screens:
                ok(until(lambda s=s: s.locator(".tvx").count() == 1, 8000), f"[{gid}] {s._name}: the game's own big-screen view")
        ok(self.watcher.locator(".watch .watch-bar").count() == 1, f"[{gid}] the watching phone shows the big screen full screen, with a way back to play")

    def end(self):
        """The host takes everyone back to the lobby."""
        clear_stamps(self.players)
        self.host.evaluate("() => 0")
        self.host.locator(".topbar .ui-hall").click()
        self.host.wait_for_timeout(400)
        # (the sheet's: 戏精大赏 has one on the page as well)
        self.host.get_by_role("button", name=L("回到桌上", "To the table")).last.click()
        ok(until(lambda: not view(self.host), 5000), "back to the lobby")
        self.host.wait_for_timeout(500)

    def wait_phase(self, phase, timeout=8000):
        return until(lambda: all((view(s) or {}).get("phase") == phase for s in self.screens), timeout)


def shown(pg, sel, timeout=4000):
    """An element whose entrance has played. A headless browser drawing two TVs in software takes
    a second or more to start a CSS animation; a TV doesn't, but a picture taken before then shows
    the element still invisible."""
    return until(lambda: pg.evaluate("(s) => { const el = document.querySelector(s); return !!el && getComputedStyle(el).opacity === '1'; }", sel), timeout)


def fresh_tv(t, sel, prop, want, label):
    """The small TV switched on in the middle of the game, with nothing loaded by an earlier view:
    the game's own parts are drawn as they should be (their styles come with the view)."""
    pg = t.tv720
    pg.reload(wait_until="networkidle")
    pg.mouse.click(640, 360)
    ok(until(lambda: pg.locator(".tvx").count() == 1, 8000), f"{label}: a TV switched on mid-game shows the game")
    got = lambda: pg.evaluate("([s, p]) => { const el = document.querySelector(s); return el ? getComputedStyle(el)[p] : null; }", [sel, prop])
    ok(until(lambda: got() == want, 5000), f"{label}: ...and draws its parts with their own styles ({sel} {prop}: {got()})")


def page_text(pg):
    # what the screen shows or reads out: the tab's title and the whole body, its markup and labels
    # too; not the <head>, where the site's description says 手机 on every page (a word to draw)
    return pg.evaluate("() => document.title + '\\n' + document.body.outerHTML + '\\n' + document.body.innerText")


def no_secrets(t, secrets, label, before=None):
    """`before`: each screen's text from before there was a secret. A secret that a screen showed then
    is one of its own words (手机, a word to draw, is on the watching phone's sound button), so it
    can't be told from a leak there, and isn't looked for there."""
    secrets = [s for s in secrets if s and len(s.strip()) >= 2]
    for pg in t.screens:
        txt = page_text(pg)
        own = (before or {}).get(pg._name, "")
        leaked = [s for s in secrets if s in txt and s not in own]
        ok(not leaked, f"{label}: nothing secret on the {pg._name} {leaked[:3]}")


def views_clean(t, label):
    """What only one phone may know is not even in the screens' copy of the game."""
    for pg in t.screens:
        v = view(pg) or {}
        own = {k: v.get(k) for k in ("myWord", "myVote", "me", "mine", "isBlank", "myToken", "myTarget") if v.get(k) not in (None, False, [], {})}
        ok(not own, f"{label}: the {pg._name} holds nobody's own word, card or vote {own}")


def no_errors(t):
    # (Chrome's note that a phone nobody has touched yet can't buzz isn't an error of ours; nor that the stand-in pages don't fade in)
    errs = [(g._name, e) for g in t.everyone() for e in g._errs if "favicon" not in e and "WebSocket" not in e and "navigator.vibrate" not in e and "ViewTransition opt-in" not in e]
    ok(not errs, f"no page errors {errs[:3]}")


# ------------------------------------------------------------------ superlatives

def t_superlatives(t):
    t.start("superlatives")
    ok(t.wait_phase("setup"), "superlatives: the host's setup first")
    ok(until(lambda: t.tv.locator(".tvs-wait .aw-star").count() == 3, 5000), "superlatives: behind the curtain, tonight's three")
    ok(L("饭桌", "At the Table") in t.tv.locator(".tvs-wait").inner_text(), "superlatives: ...and the packs picked")
    t.tv.wait_for_timeout(700)
    shot(t.screens, "sup-00-setup")
    t.host.get_by_role("button", name=L("开始颁奖", "Start the show")).click()
    ok(t.wait_phase("vote"), "superlatives: the vote is up on the screens")
    t.tv.wait_for_timeout(2200)
    shot(t.screens, "sup-01-vote")
    ok(t.tv.locator(".aw-sign-main").count() == 1 and t.tv.locator(".aw-star").count() == 3, "superlatives: the award on its sign, the three players on the stage")
    ok(t.watcher.locator(".aw-star").count() == 3, "superlatives: the watcher isn't one of the nominees")
    first = P.sup_title(t.tv)
    players = t.players
    pick = lambda g, name: g.locator(".aw-star", has_text=name).click()
    foot = lambda g, label: g.locator(".aw-foot .btn", has_text=re.compile(label))
    # Steve and Mia vote for 小林; the screens tick off who has voted, not for whom
    pick(players[0], NAMES[2])
    t.tv.wait_for_timeout(700)
    pick(players[1], NAMES[2])
    ok(until(lambda: len(view(t.tv)["voted"]) == 2), "superlatives: two votes in")
    # (the vote has a clock: look first, then the pictures)
    ok(until(lambda: t.tv.locator(".aw-done").count() == 2 and "2/3" in t.tv.locator(".tvs-count").inner_text(), 3000), "superlatives: a tick by the two who voted")
    for pg in t.screens:
        txt = pg.evaluate("() => document.body.innerText")
        ok(all(txt.count(n) == 1 for n in NAMES), f"superlatives: the {pg._name} names nobody twice before the reveal (no who-voted-for-whom)")
    views_clean(t, "superlatives vote")
    t.tv.wait_for_timeout(500)
    shot([t.tv, t.watcher], "sup-02-votes-in")
    # held upright, the watching phone lays the stage on its side (turn the phone and it reads)
    t.watcher.set_viewport_size({"width": 390, "height": 844})
    ok(until(lambda: t.watcher.locator(".watch-turn.is-turned").count() == 1, 3000), "superlatives: a watching phone held upright lays the big screen on its side")
    t.watcher.wait_for_timeout(500)
    t.watcher.mouse.click(195, 400)
    t.watcher.wait_for_timeout(400)
    shot([t.watcher], "sup-02b-upright")
    t.watcher.set_viewport_size({"width": 844, "height": 390})
    ok(until(lambda: t.watcher.locator(".watch-turn.is-turned").count() == 0, 3000), "superlatives: sideways again, the right way up")
    ok(view(t.tv)["phase"] == "vote", "superlatives: still voting (a machine this busy can let the clock run out)")
    pick(players[2], NAMES[0])
    ok(t.wait_phase("open"), "superlatives: all in: the envelope")
    # the TV has the sound, so the host's voice is its own: the title on the sign, read to the room (looked up now: the vote has a clock)
    ok(first in P.host_said(t.tv)[:2], f"superlatives: the TV has read the title out {P.host_said(t.tv)}")
    ok(all(P.host_said(g) == [] for g in t.players + [t.watcher]), "superlatives: ...and no phone has")
    ok(all(not view(s)["winners"] for s in t.screens), "superlatives: no screen is told who won before the card is out")
    opener = P.by_pid(players, view(t.host)["opener"])
    ok(until(lambda: opener._name in t.tv.locator(".tvs-host").inner_text(), 3000), "superlatives: the screen says who presents it")

    def half():
        # the card on every screen is where the presenter's finger has it
        ok(until(lambda: all(P.sup_out(s) > 0.2 for s in t.screens), 5000), "superlatives: the card comes up on the screens under the presenter's finger")
        ok(all(s.locator(".aw-slip-back").count() == 1 for s in t.screens), "superlatives: ...with its back to the room")
        ok(t.tv.locator(".tvs-and").count() == 1, "superlatives: ...and the award goes to")
        shot(t.screens, "sup-03-envelope")

    P.sup_pull(opener, half)
    ok(t.wait_phase("reveal"), "superlatives: out it comes")
    ok(until(lambda: NAMES[2] in t.tv.locator(".aw-win-name").inner_text(), 6000), "superlatives: 小林 takes it on the podium")
    t.tv.wait_for_timeout(1500)
    ok(L("2 票", "2 votes") in t.tv.locator(".aw-said").inner_text(), "superlatives: the votes, once it's out")
    # what a phone throws flies on the big screen
    P.sup_throw(players[0], ".aw-pad", 5)
    ok(until(lambda: t.tv.locator(".aw-back-n").count() == 1, 4000), "superlatives: what Steve throws flies on the big screen")
    shot(t.screens, "sup-04-winner")
    foot(t.host, L("喝一口", "drink")).click()
    ok(until(lambda: all(s.locator(".tv-stamp").count() == 1 for s in t.screens), 6000), "superlatives: the winner's penalty on the screens")
    t.tv.wait_for_timeout(700)
    shot([t.tv], "sup-05-stamp")
    # quickly through the rest: one vote, the host opens the vote, the presenter the envelope
    for _ in range(60):
        v = view(t.host)
        if v["phase"] == "ceremony":
            break
        clear_stamps(players, wait=False)
        t.host.wait_for_timeout(500)
        if v["phase"] == "vote":
            g = players[v["round"] % 3]
            if not v["voted"]:
                g.locator(".aw-star:not([disabled])").nth(v["round"] % 2).click()
                t.host.wait_for_timeout(300)
            # (the host's "open it now" comes once the host has voted too)
            if not view(t.host)["myVote"]:
                t.host.locator(".aw-star:not([disabled])").first.click()
                t.host.wait_for_timeout(300)
            if view(t.host)["phase"] == "vote":
                foot(t.host, L("开奖", "Open it now")).click()
            until(lambda: view(t.host)["phase"] != "vote", 3000)
        elif v["phase"] == "open":
            foot(P.by_pid(players, v["opener"]), L("^拆开", "^Open it")).click()
            until(lambda: view(t.host)["phase"] != "open", 8000)
        elif v["phase"] == "reveal":
            b = t.host.locator(".aw-foot .btn-primary")
            if b.is_enabled():
                b.click()
            t.host.wait_for_timeout(500)
    ok(t.wait_phase("ceremony"), "superlatives: five awards, then the group photo")
    t.tv.wait_for_timeout(4200)
    shot(t.screens, "sup-06-ceremony")
    ok(t.tv.locator(".aw-last").count() == 3 and all(x.strip() for x in t.tv.locator(".aw-last-title").all_inner_texts()), "superlatives: everyone on the photo, each with a title")
    t.end()
    # paranoia: the screens never learn the title; they show who is reading it, and the name called out
    t.start("superlatives")
    ok(t.wait_phase("setup"), "superlatives paranoia: the setup again")
    t.host.locator(".game-setup").click()
    t.host.wait_for_timeout(600)
    t.host.locator(".seg button", has_text=L("偷偷问", "Paranoia")).first.click()
    ok(until(lambda: L("偷偷问", "Paranoia") in t.tv.locator(".tvs-wait").inner_text(), 3000), "superlatives paranoia: the screen says how it is played")
    t.host.locator("button", has_text=L("好了", "Done")).last.click()
    t.host.wait_for_timeout(500)
    t.host.get_by_role("button", name=L("开始颁奖", "Start the show")).click()
    ok(t.wait_phase("ask"), "superlatives paranoia: the host reads the first title")
    t.tv.wait_for_timeout(1600)
    ok(L("？？？", "???") in t.tv.locator(".aw-sign-main").inner_text() and view(t.tv)["title"]["zh"] == "？？？", "superlatives paranoia: the sign shows ？？？ (the screen is never told)")
    ok(t.tv.evaluate("() => { const m = document.querySelector('.aw-sign-main'); return parseFloat(getComputedStyle(m).fontSize) / m.closest('.aw-sign-board').offsetWidth; }") > 0.15, "superlatives paranoia: ... as large as the sign takes")
    ok(NAMES[0] in t.tv.locator(".aw-named").inner_text(), "superlatives paranoia: the screen says who is reading")
    shot(t.screens, "sup-07-ask")
    pick(players[0], NAMES[1])
    foot(t.host, L("说出来了", "Said it")).click()
    ok(t.wait_phase("dare"), "superlatives paranoia: a name called out")
    t.tv.wait_for_timeout(1400)
    ok(NAMES[1] in t.tv.locator(".aw-named").inner_text() and L("？？？", "???") in t.tv.locator(".aw-sign-main").inner_text(), "superlatives paranoia: the name on the screen, the title still hidden")
    shot(t.screens, "sup-08-dare")
    foot(players[1], L("喝一口看题", "I'll drink")).click()
    ok(t.wait_phase("peek"), "superlatives paranoia: paid")
    ok(until(lambda: all(s.locator(".tv-stamp").count() == 1 for s in t.screens), 6000), "superlatives paranoia: the sip on the screens")
    ok("？？？" not in t.tv.locator(".tv-stamp").inner_text() and view(t.tv)["title"]["zh"] == "？？？", "superlatives paranoia: the stamp doesn't say the title, and the screen still doesn't know it")
    t.tv.wait_for_timeout(1500)
    shot(t.screens, "sup-09-peek")
    t.end()


# ------------------------------------------------------------------ undercover

def words_of(g):
    v = view(g) or {}
    w = v.get("myWord")
    return [w["zh"], w["en"]] if w else []


def t_undercover(t):
    from undercover_net_check import hold, vote  # (a card is held to be read; a vote is a tap and a button)
    if len(t.players) < 4:
        t.add_player("Kev")
        ok(until(lambda: len(room(t.host)["seats"]) == 5), "undercover: a fourth player sits down (it needs four)")
    players = t.players
    t.start("undercover")
    ok(t.wait_phase("setup"), "undercover: the table")
    t.tv.wait_for_timeout(1200)
    shot(t.screens, "uc-01-setup")
    ok(all(s.locator(".uc-p").count() == 4 for s in t.screens), "undercover: four players round the table (whoever watches isn't one)")
    t.host.get_by_role("button", name=L("发词", "Deal the words")).click()
    ok(t.wait_phase("word"), "undercover: the words are dealt")
    secrets = sorted({w for g in players for w in words_of(g)})
    ok(len(secrets) >= 3, f"undercover: the players hold their words ({len(secrets)} strings)")
    t.host.wait_for_timeout(700)
    for g in players[:2]:
        hold(g)
    ok(until(lambda: len(view(t.tv)["ready"]) == 2), "undercover: two have read their word")
    t.tv.wait_for_timeout(700)
    shot(t.screens, "uc-02-reading")
    ok(t.tv.locator(".uc-p-badge.is-ok").count() == 2, "undercover: a tick over the two who have read")
    no_secrets(t, secrets, "undercover word")
    views_clean(t, "undercover word")
    for g in players[2:]:
        hold(g)
    ok(t.wait_phase("talk"), "undercover: everyone has read: describing")
    clues = [L("每天都会见到", "You see it every day"), L("有点甜", "A bit sweet"), L("小时候常有", "Common when we were kids"), L("颜色很多", "Comes in many colors")]
    for i in range(4):
        v = view(t.host)
        if v["phase"] != "talk":
            break
        sp = P.by_pid(players, v["order"][v["speaker"]])
        if i == 2:
            t.tv.wait_for_timeout(900)
            shot(t.screens, "uc-03-talk")
            ok(sp._name in t.tv.locator(".tvu-words .uc-head").inner_text(), "undercover: whoever is describing stands under the lamp")
            ok(t.tv.locator('.tvu-lines li[data-state="done"]').count() == 2, "undercover: what the first two said, down the side")
            no_secrets(t, secrets, "undercover talk")
        sp.locator(".uc-form input").fill(clues[i])
        sp.locator(".uc-form button[type=submit]").click()
        until(lambda i=i: view(t.host)["phase"] != "talk" or view(t.host)["speaker"] > i, 3000)
    ok(t.wait_phase("vote"), "undercover: the vote")
    words = {g._name: (view(g).get("myWord") or {}).get("zh") for g in players}
    counts = {w: list(words.values()).count(w) for w in set(words.values())}
    uc_word = min(counts, key=counts.get)
    uc = next(g for g in players if words[g._name] == uc_word)
    voters = [g for g in players if g is not uc]
    vote(voters[0], uc._name)
    t.tv.wait_for_timeout(900)
    shot(t.screens, "uc-04-vote")
    ok(t.tv.locator(".uc-p-badge.is-ok").count() == 1 and t.tv.locator(".uc-p-name small").count() == 4, "undercover: a tick over who has voted, everyone's clue under their name")
    for pg in t.screens:
        txt = pg.evaluate("() => document.body.innerText")
        ok(all(txt.count(g._name) == 1 for g in players), f"undercover: the {pg._name} doesn't say who voted for whom")
    no_secrets(t, secrets, "undercover vote")
    for g in voters[1:]:
        vote(g, uc._name)
        t.tv.wait_for_timeout(200)
    vote(uc, voters[0]._name)
    ok(t.wait_phase("reveal"), "undercover: the votes are in")
    ok(until(lambda: t.tv.locator(".uc-yarn path").count() >= 4, 4000, 60), "undercover: threads fly from everyone to whom they named")
    no_secrets(t, secrets, "undercover reveal")
    ok(all(until(lambda s=s: s.locator(".uc-stamp.is-uc").count() == 1, 15000) for s in t.screens), "undercover: the lamp out, the lamp on: the undercover is stamped")
    t.tv.wait_for_timeout(700)
    shot(t.screens, "uc-05-reveal")
    no_secrets(t, secrets, "undercover told")
    b = t.host.get_by_role("button", name=L("看结案", "Close the case"))
    until(lambda: b.count() > 0, 15000)
    b.click()
    ok(t.wait_phase("end"), "undercover: game over")
    t.tv.wait_for_timeout(1500)
    shot(t.screens, "uc-06-end")
    ok(uc_word in t.tv.locator(".tvu-words .uc-pair").inner_text(), "undercover: both words, at the end")
    ok(until(lambda: all(s.locator(".tv-stamp").count() == 1 for s in t.screens), 12000), "undercover: then the losing side's penalty on the screens")
    clear_stamps(players)
    t.end()
    t.remove_player(t.players[3])


# ------------------------------------------------------------------ name that tune

def no_answer_yet(t, label):
    for pg in t.screens:
        ok(pg.locator(".tvt .fo-one.is-right, .tvt-song, .tvt .bl-cover").count() == 0, f"{label}: the {pg._name} doesn't give the answer away")


def tn_record(host, words, how=()):
    """The host turns the crate to a record, and changes the line above the button."""
    host.locator(".crate-all").click()
    host.locator(".crate-grid button", has_text=words).first.click()
    host.wait_for_timeout(1200)
    if how:
        host.locator(".game-setup").click()
        for w in how:
            host.locator(".game-setup-body").get_by_role("button", name=re.compile(w)).first.click()
        host.get_by_role("button", name=re.compile("^(好了|Done)$")).click()
        host.wait_for_timeout(400)


def t_tune(t):
    host, players = t.host, t.players[:3]
    mia, lin = players[1], players[2]
    t.start("tune")
    ok(t.wait_phase("ready"), "tune: ready")
    host.wait_for_selector(".crate-all")
    tn_record(host, L("八音盒", "Music Box"), ("^抢答|^Buzz", "^5$"))
    ok(until(lambda: view(t.tv)["mode"] == "melody" and view(t.tv)["total"] == 5 and not view(t.tv)["quiz"]), "tune: the music box, a race, five songs")
    t.tv.wait_for_timeout(1500)
    shot(t.screens, "tn-01-ready")
    on_floor = lambda n: ok(t.tv.locator(".tvt .dj-name").count() == n, f"tune: {n} on the floor, named")
    ok(L("八音盒", "Music Box") in t.tv.locator(".tvt-ready .sl.is-now").inner_text(), "tune: the big screen's crate turned with the host's")
    on_floor(3)
    host.locator(".nt-acts .btn-primary").click()
    ok(t.wait_phase("listen"), "tune: the first song")
    t.tv.wait_for_timeout(2600)
    shot(t.screens, "tn-02-listen")
    ok(t.tv.locator(".tvt-line b").count() == 1 and t.tv.locator(".tvt-deck .tt.is-play").count() == 1, "tune: the record plays, and what it's worth now")
    no_answer_yet(t, "tune listen")
    mia.locator(".bz-pad").dispatch_event("pointerdown")
    ok(t.wait_phase("answer"), "tune: Mia buzzes in")
    t.tv.wait_for_timeout(700)
    # (ten seconds to answer: look first, then the pictures)
    ok("Mia" in t.tv.locator(".tvt-who").inner_text() and t.tv.locator(".tvt .fo-one").count() == 4, "tune: Mia's name up big, the four titles under it")
    no_answer_yet(t, "tune answer")
    v = view(mia)
    # (ten seconds to answer: a picture only when there's time for one)
    if view(t.tv)["answerEndsAt"] - time.time() * 1000 > 6000:
        shot([t.tv], "tn-03-answer")
    right = P.tune_index(v)
    mia.locator(".fo-one").nth(v["options"].index(next(o for o in v["options"] if o != right))).click()
    ok(until(lambda: view(t.tv)["phase"] == "listen" and me(mia) in view(t.tv)["locked"]), "tune: wrong, Mia is locked out and the music goes on")
    ok(until(lambda: t.tv.locator(".tvt .tvx-say.is-out").count() == 1, 3000), "tune: who's sitting it out")
    t.tv.wait_for_timeout(900)
    shot([t.tv, t.watcher], "tn-04-locked")
    lin.locator(".bz-pad").dispatch_event("pointerdown")
    ok(until(lambda: view(t.tv)["phase"] == "answer" and view(t.tv)["buzzer"] == me(lin)), "tune: 小林 buzzes in, same song")
    v = view(lin)
    lin.locator(".fo-one").nth(v["options"].index(P.tune_index(v))).click()
    ok(t.wait_phase("reveal"), "tune: 小林 names it")
    # (the next song comes by itself in a few seconds: look first, then the pictures)
    t.tv.wait_for_timeout(2400)
    ok(t.tv.locator(".tvt-song").count() == 1 and t.tv.locator(".tvt .tvx-say.is-good").count() == 1 and t.tv.locator(".tvt-board li").count() == 3, "tune: the title big, 小林's points, the board")
    shown(t.tv, ".tvt-song")
    shot([t.tv], "tn-05-reveal")
    # the rest of the songs, quickly
    for _ in range(40):
        ph = view(host)["phase"]
        if ph == "end":
            break
        try:
            if ph == "reveal":
                host.locator(".nt-next").click(timeout=2500)
            elif ph == "listen":
                host.locator(".nt-skip").click(timeout=4000)
        except Exception:
            pass
        until(lambda: view(host)["phase"] != ph, 3000)
    ok(t.wait_phase("end"), "tune: five songs, the end")
    t.tv.wait_for_timeout(2600)
    ok(t.tv.locator(".tvt .fin-podium li").count() == 3, "tune: the podium")
    shot(t.screens, "tn-06-end")
    # once more, everyone picking
    host.wait_for_timeout(2200)
    clear_stamps(players)
    host.locator(".nt-acts .btn-primary").click()
    ok(t.wait_phase("ready"), "tune: again")
    host.wait_for_selector(".crate-all")
    tn_record(host, L("八音盒", "Music Box"), ("^一起选|^Everyone",))
    ok(until(lambda: view(t.tv)["quiz"]), "tune: everyone picks")
    host.locator(".nt-acts .btn-primary").click()
    ok(t.wait_phase("listen"), "tune: a song everyone answers")
    until(lambda: mia.locator("button.fo-one:not([disabled])").count() == 4, 12000)
    v = view(mia)
    right = P.tune_index(v)
    mia.locator(".fo-one").nth(v["options"].index(right)).click()
    ok(until(lambda: len(view(t.tv)["answered"]) == 1), "tune: Mia has picked")
    t.tv.wait_for_timeout(700)
    shot(t.screens, "tn-07-quiz")
    ok(t.tv.locator(".tvt .fo-one").count() == 4 and t.tv.locator(".tvt .tvx-say.is-in").count() == 1, "tune: the four titles, and who has picked (not what)")
    no_answer_yet(t, "tune quiz")
    views_clean(t, "tune quiz")
    for g in (host, lin):
        vv = view(g)
        g.locator(".fo-one").nth(vv["options"].index(next(o for o in vv["options"] if o != right))).click()
    ok(t.wait_phase("reveal"), "tune: everyone has picked")
    t.tv.wait_for_timeout(500)
    # (a second and a half on the titles, then the board: look first, then the pictures)
    ok(t.tv.locator(".tvt .fo-one.is-right").count() == 1, "tune: the right title lights up")
    t.tv.wait_for_timeout(2200)
    ok(t.tv.locator(".tvt .tvx-say.is-good").count() == 1 and t.tv.locator(".tvt .tvx-say.is-sip").count() == 2, "tune: points for Mia, a sip for the other two")
    shot([t.tv, t.watcher], "tn-08-quiz-reveal")
    t.end()


# ------------------------------------------------------------------ drama queens

def cards_of(players):
    out = []
    for g in players:
        c = (view(g) or {}).get("me")
        if c:
            for k in ("secret", "task"):
                out += [c[k]["zh"], c[k]["en"]]
    return out


def no_culprit(t, label):
    for pg in t.screens:
        ok(pg.locator(".dm-actor.is-culprit, .dm-actor-mask, .tvd-cards").count() == 0, f"{label}: the {pg._name} doesn't point at the culprit")


def drama_vote(audience, cast_n):
    for k, g in enumerate(audience):
        clear_stamps([g], wait=False)
        g.locator("button.dm-suspect, button.dm-secret").nth(k % cast_n).click()
        rows = g.locator(".dm-stars")
        for r in range(rows.count()):
            rows.nth(r).locator(".dm-star").nth((r + k + 2) % 5).click()
        drama_press(g)


def drama_press(g):
    """The big button at the bottom (it takes no tap for a moment after it comes up)."""
    g.wait_for_timeout(750)
    g.locator(".dm-dock .btn-primary:visible").last.click()


def t_drama(t):
    host, players = t.host, t.players[:3]
    t.start("drama")
    ok(t.wait_phase("setup"), "drama: the poster is up")
    ok(view(t.tv)["total"] == 3 and t.tv.locator(".tvd-bill").count() == 1, "drama: three acts, and tonight's poster")
    t.tv.wait_for_timeout(1200)
    shot(t.screens, "dm-01-setup")
    for g in [p for p in players if p is not host][:2]:
        g.locator(".dm-who-me button").first.click()
    drama_press(host)
    ok(t.wait_phase("brief"), "drama: a scene is dealt")
    v = view(host)
    cast = [c["pid"] for c in v["cast"]]
    actors = [g for g in players if me(g) in cast]
    audience = [g for g in players if me(g) not in cast]
    secrets = cards_of(actors)
    ok(len(actors) == 2 and len(secrets) >= 2, f"drama: two actors with their cards ({len(secrets)} strings)")
    until(lambda: t.tv.locator(".dm-casting").count() == 0, 9000)
    t.tv.wait_for_timeout(1200)
    shot(t.screens, "dm-02-brief")
    ok(t.tv.locator(".tvd-theatre .dm-plaque").count() == 2 and t.tv.locator(".tvd-title").count() == 1, "drama: the playbill and who plays whom")
    no_secrets(t, secrets, "drama brief")
    no_culprit(t, "drama brief")
    views_clean(t, "drama brief")
    actors[0].locator(".dm-card-back").click()
    actors[0].wait_for_timeout(300)
    drama_press(actors[0])
    ok(until(lambda: len(view(t.tv)["ready"]) == 1), "drama: one actor is ready")
    ok(until(lambda: t.tv.locator(".tvd-ready li.is-ready, .tvd-roster li.is-ready").count() == 1, 3000), "drama: and the TV ticks them off")
    actors[1].locator(".dm-card-back").click()
    actors[1].wait_for_timeout(300)
    drama_press(actors[1])
    ok(t.wait_phase("act"), "drama: action")
    t.tv.wait_for_timeout(500)
    shot([t.tv], "dm-03-slate")
    t.tv.wait_for_timeout(1500)
    shot(t.screens, "dm-04-act")
    ok(t.tv.locator(".tvd-theatre.is-act .dm-actor").count() == 2, "drama: the curtain open, the cast on stage")
    no_secrets(t, secrets, "drama act")
    no_culprit(t, "drama act")
    actors[0].wait_for_timeout(750)
    actors[0].locator(".dm-stage-bill.is-cut").click()
    ok(t.wait_phase("vote"), "drama: the audience votes")
    t.tv.wait_for_timeout(1500)
    shot(t.screens, "dm-05-vote")
    no_secrets(t, secrets, "drama vote")
    no_culprit(t, "drama vote")
    views_clean(t, "drama vote")
    drama_vote(audience, len(cast))
    ok(t.wait_phase("reveal"), "drama: the reveal")
    t.tv.wait_for_timeout(700)
    shot([t.tv], "dm-06-drum")
    ok(until(lambda: t.tv.locator(".tvd-cards li").count() == 2, 6000), "drama: every card turns over")
    t.tv.wait_for_timeout(1500)
    shot(t.screens, "dm-07-truth")
    ok(t.tv.locator(".dm-actor.is-culprit").count() == 1, "drama: the mask comes down on the culprit")
    # the other two acts, quickly
    for _ in range(40):
        ph = view(host)["phase"]
        if ph == "end":
            break
        clear_stamps(players)
        try:
            if ph == "reveal":
                drama_press(host)
            elif ph == "brief":
                # (the host's way past the cards, whether they hold one or not)
                host.wait_for_timeout(750)
                host.get_by_role("button", name=L("直接开演", "Start without waiting")).click(timeout=2000)
            elif ph == "act":
                host.wait_for_timeout(750)
                host.locator(".dm-stage-bill.is-cut").click(timeout=2000)
        except Exception:
            pass
        if ph in ("reveal", "brief", "act"):
            until(lambda: view(host)["phase"] != ph, 3000)
        elif ph == "vote":
            vv = view(host)
            aud = [g for g in players if me(g) not in [c["pid"] for c in vv["cast"]]]
            try:
                drama_vote(aud, len(vv["cast"]))
            except Exception:
                pass
            until(lambda: view(host)["phase"] != "vote", 4000)
        else:
            time.sleep(0.3)
    ok(t.wait_phase("end"), "drama: three acts, the curtain call")
    ok(until(lambda: t.tv.locator(".dm-bows .dm-bow").count() == 3, 120000, 500), "drama: the awards, then the bows")
    t.tv.wait_for_timeout(2600)
    shot(t.screens, "dm-08-finale")
    t.end()


# ------------------------------------------------------------------ punchline (its show, now on the watching phone too)

def t_punchline(t):
    t.start("punchline")
    for s in t.screens:
        ok(until(lambda s=s: s.locator(".pn-stage.is-tv").count() == 1, 8000), f"punchline: the {s._name} plays the whole show")
    t.tv.wait_for_timeout(3600)
    shot(t.screens, "pl-01-write")
    ok(t.watcher.locator(".pn-writer").count() == 3, "punchline: the watcher sees the three writers, and isn't one")
    # the host who switches to watching keeps the host's buttons: the game waits on them
    host = t.host
    host.locator(".table-btn").click()
    host.wait_for_timeout(500)
    host.locator(".ts-tv", has_text=re.compile("投到电视|Put it on a TV")).click(); host.locator(".cast-phone", has_text=re.compile("我的手机|My phone")).click()
    ok(until(lambda: any(x["id"] == me(host) and x.get("watch") for x in room(host)["seats"])), "punchline: the host just watches now")
    host.keyboard.press("Escape")
    host.wait_for_timeout(600)
    ok(host.locator(".watch").count() == 0 and host.locator(".watch-strip").count() == 1, "punchline: a watching host keeps the phone screen, with the host's buttons")
    shot([host], "pl-02-host-watching")
    host.locator(".watch-strip .btn").click()
    ok(until(lambda: not any(x["id"] == me(host) and x.get("watch") for x in room(host)["seats"])), "punchline: and plays again")
    t.end()


# ------------------------------------------------------------------ 到此一游: the way to its own big screen (last: everyone leaves for it)

def t_trip(t):
    # the game's own server isn't running here: the host's phone is told it opened room 4321 (which it does
    # by itself, as everyone boards)
    t.host.route("**/trip/api/rooms", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"code": "4321"})))
    for pg in t.everyone():
        pg.route("**/trip/r/**", lambda r: r.fulfill(status=200, content_type="text/html", body="<p>trip</p>"))
        pg.route("**/trip/tv/**", lambda r: r.fulfill(status=200, content_type="text/html", body="<p>trip tv</p>"))
    t.start("trip")
    ok(until(lambda: t.watcher.locator(".watch-away").count() == 1, 5000), "trip: the watcher waits for the game to be open")
    shot([t.watcher], "trip-01-wait")
    ok(until(lambda: (view(t.watcher) or {}).get("code") == "4321", 6000), "trip: the game is open")
    btn = t.watcher.get_by_role("button", name=L("打开到此一游的大屏", "Open its big screen"))
    ok(until(lambda: btn.count() == 1, 4000), "trip: the watcher gets a clear way to the game's own big screen")
    ok("/trip/r/" not in t.watcher.url, "trip: the watcher isn't sent into the game as a player")
    shot([t.watcher], "trip-02-open")
    btn.click()
    ok(until(lambda: re.search(r"/trip/tv/4321\?table=" + t.code, t.watcher.url) is not None, 5000), "trip: it opens the game's big screen for this table")


# ------------------------------------------------------------------ the DJ booth: the way to its speaker

def t_dj(browser):
    tv = screen(browser, "dj-tv", 1280, 720, "", "/dj", click=False)
    ok(until(lambda: re.search(r"/tv/[A-Z0-9]{4}", tv.url) is not None, 8000), "dj: /dj opens a table with the booth up")
    code = re.search(r"/tv/([A-Z0-9]{4})", tv.url).group(1)
    # the first phone at the booth hosts it (a host who watches keeps the host's buttons)
    host = sit(browser, code, "Steve")
    g = sit(browser, code, "Lu", 844, 390)
    g._name = "dj-watcher"
    ok(until(lambda: (view(g) or {}).get("id") == "dj", 6000), "dj: the phone is at the booth")
    ok(room(g)["host"] != me(g), "dj: Steve hosts, Lu doesn't")
    g.locator(".table-btn").click()
    g.wait_for_timeout(500)
    g.locator(".ts-tv", has_text=re.compile("投到电视|Put it on a TV")).click(); g.locator(".cast-phone", has_text=re.compile("我的手机|My phone")).click()
    ok(until(lambda: any(s["id"] == me(g) and s.get("watch") for s in room(g)["seats"])), "dj: Lu just watches")
    ok(until(lambda: tv.locator(".dj-floor .dj-dancer").count() == 1, 5000), "dj: one dancer on the big screen's floor: watching, Lu doesn't dance")
    ok("Steve" in tv.locator(".dj-floor").inner_text() and "Lu" not in tv.locator(".dj-floor").inner_text(), "dj: ...it's Steve")
    shot([tv], "dj-00-floor")
    # 叫人 at the booth: the code comes up beside it, and no corner of ours is on it otherwise
    ok(tv.locator(".tv-corner").count() == 0, "dj: the booth keeps its corners")
    host.locator(".table-btn:visible").last.click()
    host.wait_for_timeout(500)
    host.locator(".sheet").get_by_role("button", name=re.compile(L("叫人", "Invite"))).first.click()
    ok(until(lambda: L("点歌", "songs") in tv.locator(".tv-come.is-beside").inner_text(), 5000), "dj: 叫人 on Steve's phone: the code comes up beside the booth")
    tv.wait_for_timeout(700)
    shot([tv], "dj-02-call")
    host.keyboard.press("Escape")
    g.keyboard.press("Escape")
    btn = g.get_by_role("button", name=L("打开音箱页", "Open the speaker page"))
    ok(until(lambda: btn.count() == 1, 5000), "dj: the watcher gets the way to the booth's speaker page")
    g.wait_for_timeout(400)
    shot([g], "dj-01-watch")
    ok(f"/tv/{code}" in g.evaluate("() => document.body.innerText"), "dj: it says where the speaker page is")
    errs = [e for pg in (tv, g) for e in pg._errs if "favicon" not in e and "WebSocket" not in e and "navigator.vibrate" not in e]
    ok(not errs, f"dj: no page errors {errs[:3]}")
    tv.context.close()
    g.context.close()
    host.context.close()


# ------------------------------------------------------------------ games with a Worker of their own: a table of two and a watcher

def small_table(browser, tag):
    """Steve (hosting) and Mia play; Lu, held sideways, just watches."""
    host, guests, code = P.seat_table(browser, ["Steve", "Mia"], LANG)
    w = sit(browser, code, "Lu", 844, 390)
    w._name = f"{tag}-watcher"
    w.locator(".table-btn").click()
    w.wait_for_timeout(500)
    w.locator(".ts-tv", has_text=re.compile("投到电视|Put it on a TV")).click(); w.locator(".cast-phone", has_text=re.compile("我的手机|My phone")).click()
    ok(until(lambda: any(s["id"] == me(w) and s.get("watch") for s in room(host)["seats"])), f"{tag}: Lu just watches")
    w.keyboard.press("Escape")
    w.wait_for_timeout(400)
    return host, guests[0], w, code


def stand_in(pages, game, phase=None):
    """The game's own server and pages, stood in for: the host's phone is told it opened room 4321
    (or the save it loads), the game's pages are blank, and its phase is `phase["p"]` when asked."""
    for pg in pages:
        pg.route(f"**/{game}/api/rooms", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"code": "4321"})))
        pg.route(f"**/{game}/r/**", lambda r: r.fulfill(status=200, content_type="text/html", body=f"<p>{game}</p>"))
        pg.route(f"**/{game}/tv/**", lambda r: r.fulfill(status=200, content_type="text/html", body=f"<p>{game} tv</p>"))
        if phase is not None:
            pg.route(f"**/{game}/api/rooms/4321", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"exists": True, "phase": phase["p"]})))


def front(host, gid):
    host.locator(f'.lobby [data-tile="{P.GAME_INDEX[gid]}"]').click()
    host.locator(".dish-do .btn-primary").click()
    ok(until(lambda: room(host)["front"] == P.GAME_INDEX[gid]), f"the table turns to {gid}")


def t_call(browser):
    """叫人 on a phone: the big screens hold the code up by themselves, with who is asking, then who has come."""
    host, mia, w, code = small_table(browser, "call")
    tv = screen(browser, "call-tv", 1440, 900, code)
    ok(until(lambda: room(host)["screens"] == 1), "call: the big screen shows the table")
    # (the first click a screen gets lets it play sound; from then on it's a click on the table)
    for _ in range(2):
        tv.mouse.click(620, 560)
        tv.wait_for_timeout(1200)
    front_is = lambda pg: pg.locator(".tv-neon").inner_text().split("\n")[0]
    ok(front_is(tv) == front_is(w), f"call: a click on the screen's table doesn't turn it: the phones do ({front_is(tv)})")
    ok(L("主人在手机上转桌子", "The host turns the table") in tv.locator(".tv-cue").inner_text(), "call: ...and it says so")
    # (Lu's phone, that only watches, shows the lobby as the big screen does)
    seen = lambda pg: pg.locator(".tv-come:not([data-going])")
    says = lambda pg, words: until(lambda: words in seen(pg).locator("h2").inner_text(), 5000)
    invite = L("叫人", "Invite")
    ok(seen(tv).count() == 0, "call: nothing held up before anyone asks")
    mia.locator(".rt-hub button, .rt-sign").first.click()
    ok(says(tv, "Mia"), "call: Mia opens 叫人, and the big screen says so")
    ok(until(lambda: tv.locator(".tv-come.is-lobby .tv-come-qr svg").bounding_box()["width"] > 480, 3000), "call: ...with a code to scan from across the room")
    ok(says(w, "Mia"), "call: ...and so does a phone that is mirrored to a TV")
    ok(mia.locator(".call-tv").count() == 1, "call: Mia's phone says it's up there too")
    shot([tv, w, mia], "call-01-lobby")
    zoe = sit(browser, code, "Zoe")
    ok(until(lambda: seen(tv).count() == 0, 3000), "call: Zoe sits down: the code makes room for her at the table")
    shot([tv], "call-02-zoe")
    ok(says(tv, "Mia"), "call: Mia is still asking: it comes back")
    mia.keyboard.press("Escape")
    ok(until(lambda: seen(tv).count() == 0, 12000), "call: Mia closes it, and it goes")
    # the same during a game, beside it
    P.start_game(host, [host, mia, zoe], "king")
    ok(until(lambda: tv.locator(".tvx, .kg-stage, canvas").count() > 0 and tv.locator(".tv-corner").count() == 1, 9000), "call: a game is on, the table's code in its corner")
    host.locator(".table-btn:visible").last.click()
    host.wait_for_timeout(500)
    host.locator(".sheet").get_by_role("button", name=re.compile(invite)).first.click()
    ok(says(tv, "Steve") and tv.locator(".tv-come.is-beside").count() == 1 and tv.locator(".tv-corner").count() == 0, "call: 叫人 during a game: the code stands beside it")
    shot([tv, w], "call-03-game")
    late = sit(browser, code, "Omar")
    ok(says(tv, "Omar") and tv.locator(".tv-come svg").count() == 0, "call: Omar comes in: the screen shows him")
    shot([tv], "call-04-omar")
    host.keyboard.press("Escape")
    ok(until(lambda: tv.locator(".tv-corner").count() == 1, 14000), "call: closed again: back in its corner")
    # whoever is at the computer
    tv.locator(".tv-corner").click()
    ok(until(lambda: seen(tv).locator("svg").count() == 1, 3000), "call: a click on the corner brings it up too")
    seen(tv).click()
    ok(until(lambda: tv.locator(".tv-corner").count() == 1, 3000), "call: ...and another puts it away")
    errs = [e for g in (host, mia, w, tv, zoe, late) for e in g._errs if "favicon" not in e and "WebSocket" not in e and "navigator.vibrate" not in e and "ViewTransition opt-in" not in e]
    ok(not errs, f"call: no page errors {errs[:3]}")


def at(pg, pattern, timeout=8000):
    """The page got to an address. (A wait of Playwright's own: reading page.url in a loop never
    lets the stand-in pages above answer, so the page would never get there.)"""
    try:
        pg.wait_for_url(re.compile(pattern), timeout=timeout)
        return True
    except Exception:
        return False


def page_errors(pages, label):
    # (Chrome says "opt-in disabled" when the page it goes on to doesn't fade in as ours do: the stand-ins here)
    errs = [(pg._name, e) for pg in pages for e in pg._errs if "favicon" not in e and "WebSocket" not in e and "ViewTransition opt-in" not in e and "navigator.vibrate" not in e]
    ok(not errs, f"{label}: no page errors {errs[:3]}")


def t_ways(browser):
    """变回玩家 and 退出, on a TV or a computer at /tv, on a phone or a tablet at /tv, and on a phone that is mirrored."""
    way = lambda pg, w: pg.locator(f"[data-way={w}]:visible")
    asks = lambda pg: pg.locator(".ask-way")
    shows = lambda pg: pg.locator(".tv-controls").evaluate("e => getComputedStyle(e).opacity > 0.5")
    seat = lambda pg, name: next((s for s in room(pg)["seats"] if s["name"] == name), None)
    home = lambda pg: at(pg, r"^https?://[^/]+/$")

    # a phone that opened the big screen by itself, with a name from last time, and a table it was at before
    lone = phone(browser, "Kai", LANG, w=844, h=390)
    lone.add_init_script("localStorage.setItem('lazysusan.name', 'Kai')")
    lone.goto(BASE + "tv", wait_until="networkidle")
    ok(until(lambda: room(lone) and lone.locator(".tv-code").count() == 1), "ways: a phone is the big screen of a new table")
    code = room(lone)["code"]
    for w in ("play", "exit"):
        box = way(lone, w).bounding_box()
        ok(box["height"] >= 43.5 and box["x"] >= 0 and box["x"] + box["width"] <= 844, f"ways: {w} is on it, big enough for a finger ({box['width']:.0f} by {box['height']:.0f})")
    shot([lone], "ways-01-phone")
    way(lone, "play").tap()
    ok(at(lone, rf"/t/{code}$") and until(lambda: lone.locator(".lobby").count() == 1), "ways: 变回玩家 with nobody there: it sits down at once, at the same table")
    ok(until(lambda: seat(lone, "Kai") and not seat(lone, "Kai").get("watch") and room(lone)["host"] == me(lone) and not room(lone)["screens"]), "ways: ...plays, hosts, and is a screen no more")
    ok(lone.evaluate("() => !document.documentElement.classList.contains('tv-mode') && !document.fullscreenElement"), "ways: ...and the page is a phone's again")

    # held upright: under the small picture; a phone nobody has named is asked who it is
    new = phone(browser, "Ivy", LANG)
    new.goto(BASE + f"t/{code}", wait_until="networkidle")
    new.get_by_role("button", name=re.compile("只看不玩|Just watch")).click()
    ok(at(new, rf"/tv/{code}$") and until(lambda: room(lone)["screens"] == 1), "ways: another phone just watches")
    pic, box = new.locator(".tv-canvas").bounding_box(), way(new, "play").bounding_box()
    ok(box["y"] >= pic["y"] + pic["height"] and box["height"] >= 44 and way(new, "exit").count() == 1, "ways: upright, both are under the picture")
    shot([new], "ways-02-upright")
    way(new, "play").tap()
    ok(at(new, rf"/t/{code}$") and until(lambda: new.locator(".join-card input").count() == 1), "ways: 变回玩家: it says its name first")
    new.locator(".join-card input").fill("Ivy")
    new.locator(".join-card button[type=submit]").click()
    ok(until(lambda: len(room(lone)["seats"]) == 2 and seat(lone, "Ivy")["on"]), "ways: ...and sits down beside Kai")

    # a computer, with people at the table: 退出 asks first
    tv = screen(browser, "ways-tv", 1440, 900, code)
    ok(until(lambda: room(lone)["screens"] == 1), "ways: a computer is the big screen")
    tv.mouse.move(700, 300); tv.mouse.move(720, 320)
    way(tv, "exit").click()
    ok(asks(tv).count() == 1 and "/tv/" in tv.url, "ways: 退出 with people at the table asks first")
    shot([tv], "ways-03-ask")
    tv.keyboard.press("Tab")
    ok(tv.evaluate("() => document.activeElement.className") == "ask-way-yes", "ways: Tab stays in the question")
    tv.keyboard.press("Escape")
    ok(until(lambda: asks(tv).count() == 0) and "/tv/" in tv.url, "ways: Esc: it stays the big screen")
    # in a game the buttons fade, and one that can't be seen can't be pressed
    P.start_game(lone, [lone, new], "prompts")
    ok(until(lambda: tv.locator(".tv-controls.is-game").count() == 1 and tv.locator(".tvx").count() == 1, 9000), "ways: a game is on")
    ok(until(lambda: not shows(tv), 9000), "ways: ...and the buttons are gone while nobody touches the mouse")
    spot = tv.locator(".tv-controls [data-way=exit]").bounding_box()
    x, y = spot["x"] + spot["width"] / 2, spot["y"] + spot["height"] / 2
    tv.evaluate("([x, y]) => ['pointerdown', 'pointerup', 'click'].forEach(k => document.elementFromPoint(x, y).dispatchEvent(new (k === 'click' ? MouseEvent : PointerEvent)(k, { bubbles: true, detail: 1, clientX: x, clientY: y })))", [x, y])
    tv.wait_for_timeout(700)
    ok(shows(tv) and asks(tv).count() == 0, "ways: a tap where 退出 was only brings them back")
    tv.mouse.move(x, y + 90); tv.mouse.move(x, y)
    tv.mouse.click(x, y)
    ok(until(lambda: asks(tv).count() == 1), "ways: the next one is on 退出")
    asks(tv).locator(".ask-way-stay").click()
    ok(until(lambda: asks(tv).count() == 0), "ways: 接着当大屏")
    tv.mouse.move(x - 40, y + 60); tv.mouse.move(x, y)
    way(tv, "exit").click()
    asks(tv).locator(".ask-way-yes").click()
    ok(home(tv), "ways: 退出: the front page")
    ok(until(lambda: not room(lone)["screens"]) and (view(lone) or {}).get("id") == "prompts" and len(room(lone)["seats"]) == 2, "ways: ...and the game goes on, on the phones")

    # a tablet, in the middle of the game: 变回玩家 asks, and Zoe has a seat
    pad = phone(browser, "Zoe", LANG, w=1180, h=820)
    pad.add_init_script("localStorage.setItem('lazysusan.name', 'Zoe')")
    pad.goto(BASE + f"tv/{code}", wait_until="networkidle")
    ok(until(lambda: pad.locator(".tv-controls.is-game").count() == 1), "ways: a tablet shows the game")
    pad.touchscreen.tap(600, 500)
    pad.wait_for_timeout(700)
    way(pad, "play").tap()
    ok(until(lambda: asks(pad).count() == 1), "ways: 变回玩家 in a game asks first")
    shot([pad], "ways-04-tablet")
    asks(pad).locator(".ask-way-yes").tap()
    ok(at(pad, rf"/t/{code}$") and until(lambda: seat(lone, "Zoe") and seat(lone, "Zoe")["on"]), "ways: ...then Zoe is at the table")

    # a phone that is mirrored: it has a seat, so 退出 leaves the table
    act = lambda pg, on: (pg.locator(".table-btn:visible").last.click(), pg.wait_for_timeout(500), pg.locator(".ts-tv", has_text=re.compile("投到电视|Put it on a TV")).click(), pg.locator(".cast-phone", has_text=re.compile("我的手机|My phone")).click())
    act(new, True)
    ok(until(lambda: (seat(lone, "Ivy") or {}).get("watch") and new.locator(".watch .watch-bar").count() == 1), "ways: Ivy's phone is mirrored")
    new.keyboard.press("Escape")
    new.wait_for_timeout(500)
    ok(way(new, "play").count() == 1 and way(new, "exit").count() == 1, "ways: both are on it")
    way(new, "play").tap()
    ok(until(lambda: not seat(lone, "Ivy").get("watch") and new.locator(".watch").count() == 0), "ways: 变回玩家: she plays again")
    # ...or was the speaker as well (a page of its own), which knows nothing of the seat
    act(new, True)
    ok(until(lambda: (seat(lone, "Ivy") or {}).get("watch")), "ways: mirrored once more")
    new.keyboard.press("Escape")
    new.wait_for_timeout(600)
    new.goto(BASE + f"tv/{code}", wait_until="networkidle")
    ok(until(lambda: way(new, "play").count() == 1), "ways: ...and it opens the big screen itself")
    way(new, "play").tap()
    asks(new).locator(".ask-way-yes").tap()
    ok(at(new, rf"/t/{code}$") and until(lambda: seat(lone, "Ivy")["on"] and not seat(lone, "Ivy").get("watch") and new.locator(".watch").count() == 0), "ways: 变回玩家 there: she plays, not watches")
    new.wait_for_timeout(1500)  # (the cover comes off the game first)
    act(new, True)
    ok(until(lambda: new.locator(".watch .watch-bar").count() == 1), "ways: mirrored a last time")
    new.keyboard.press("Escape")
    new.wait_for_timeout(500)
    way(new, "exit").tap()
    ok(until(lambda: asks(new).count() == 1) and seat(lone, "Ivy") is not None, "ways: 退出 asks first")
    shot([new], "ways-05-mirrored")
    asks(new).locator(".ask-way-yes").tap()
    ok(home(new) and until(lambda: seat(lone, "Ivy") is None), "ways: ...and her seat is free")

    # no such table: nothing to play at, and the way out stays up
    lost = screen(browser, "ways-lost", 1280, 720, "ZZZZ", click=False)
    ok(until(lambda: lost.locator(".tv-notice").count() == 1) and way(lost, "play").count() == 0 and way(lost, "exit").count() == 1, "ways: a table that isn't there: only 退出")
    shot([lost], "ways-06-lost")
    way(lost, "exit").click()
    ok(home(lost), "ways: ...which asks nothing")
    page_errors([lone, new, tv, pad, lost], "ways")


def t_hide(browser):
    """藏在人群里: the big screen's lobby counts the players only and says where the game's big screen
    is; a watching phone gets the way to it, as in 到此一游, and stays at the table."""
    host, mia, w, code = small_table(browser, "hide")
    tv = screen(browser, "hide-tv", 1280, 720, code)
    ok(until(lambda: tv.locator(".tv-lobby").count() == 1, 8000), "hide: the big screen's lobby")
    # the TV lobby: two players and a watcher are one short of a game for three
    front(host, "superlatives")
    need = lambda: tv.locator(".tv-cue b").inner_text().strip()
    ok(until(lambda: need() == L("还差 1 人", "1 more to start"), 4000), f"hide: the TV lobby counts players only, not the watcher ({need()!r})")
    shot([tv], "hide-01-tv-lobby-need")
    front(host, "hide")
    ok(until(lambda: need() == L("人够了", "Ready to start"), 4000), f"hide: two players are enough for it ({need()!r})")
    ok(until(lambda: L("开始以后，这块屏幕自己换过去", "This screen changes over by itself when it starts") in tv.locator(".tv-cue > span").all_inner_texts().__str__(), 60000), "hide: the TV lobby says it goes to the game's own big screen")
    tv.wait_for_timeout(700)
    shot([tv], "hide-02-tv-lobby")
    stand_in([host, mia, w, tv], "hide")
    host.locator(".lobby-actions .btn-primary").click()
    ok(until(lambda: (view(w) or {}).get("id") == "hide", 6000), "hide: the game is up")
    for g in (host, mia):
        ok(at(g, r"/hide/r/4321\?table=" + code), f"hide: {g._name} goes into the game")
    ok(at(tv, r"/hide/tv/4321\?table=" + code), "hide: the big screen goes to the game's own")
    btn = w.get_by_role("button", name=L("打开藏在人群里的大屏", "Open its big screen"))
    ok(until(lambda: btn.count() == 1 and w.locator(".watch .watch-away").count() == 1, 6000), "hide: the watching phone shows the way to the game's big screen, full screen")
    ok(w.locator(".hide").count() == 0, "hide: ...not the table's phone screen")
    ok(re.search(r"/t/" + code, w.url) is not None and "/hide/" not in w.url, "hide: the watcher isn't sent into the game as a player")
    w.wait_for_timeout(500)
    shot([w], "hide-03-watch")
    page_errors([w, tv], "hide")
    btn.click()
    ok(at(w, r"/hide/tv/4321\?table=" + code, 5000), "hide: it opens the game's big screen for this table")
    for pg in (host, mia, w, tv):
        pg.context.close()


def t_trip_host(browser):
    """到此一游 while everyone's in it: the seat that only watches stays a watcher (not sent into the
    game, and never made the table's host: it may be the phone mirrored to the TV). A player who comes
    back to the table takes it over while its host is away, and that phone ends the game there when
    it's over, so everyone lands in the lobby."""
    host, mia, w, code = small_table(browser, "trip-host")
    phase = {"p": "playing"}
    stand_in([host, mia, w], "trip", phase)
    front(host, "trip")
    host.locator(".lobby-actions .btn-primary").click()
    ok(until(lambda: (view(w) or {}).get("id") == "trip", 6000), "trip-host: the game is up")
    for g in (host, mia):
        ok(at(g, r"/trip/r/4321\?table=" + code), f"trip-host: {g._name} goes into the game")
    ok(until(lambda: w.get_by_role("button", name=L("打开到此一游的大屏", "Open its big screen")).count() == 1, 6000), "trip-host: the watcher has the way to the game's big screen")
    w.wait_for_timeout(1500)
    ok("/trip/" not in w.url and re.search(r"/t/" + code, w.url) is not None, "trip-host: Lu still watches at the table, not sent into the game")
    ok(w.get_by_role("button", name=L("结束这局", "End the game")).count() == 0, "trip-host: ...and can't end it for the others")
    w.evaluate("() => window.scrollTo(0, 0)")
    w.wait_for_timeout(300)
    shot([w], "trip-host-01-watching")
    # Mia comes back to the table while the game goes on: it's still on there
    mia.goto(BASE + f"t/{code}", wait_until="networkidle")
    ok(until(lambda: room(mia) and (view(mia) or {}).get("id") == "trip", 8000), "trip-host: Mia is back at the table")
    ok(until(lambda: mia.get_by_role("button", name=L("回到这局", "Back to the game")).count() == 1, 6000), "trip-host: ...where the trip is still on")
    shot([mia], "trip-host-02-back")
    # 25 seconds with Steve away and Mia here, and the table is hers
    ok(until(lambda: room(mia)["host"] == me(mia), 45000, 500), "trip-host: Mia, back at the table, is its host now")
    ok(until(lambda: mia.get_by_role("button", name=L("结束这局", "End the game")).count() == 1, 4000), "trip-host: ...with the host's button to end it")
    ok(room(w)["host"] != me(w), "trip-host: and not Lu, who only watches")
    # the game ends (Steve, its host, never comes back to the table): Mia's phone sees it's over and ends it there
    phase["p"] = "over"
    ok(until(lambda: room(mia) and room(mia)["game"] is None and room(w)["game"] is None, 20000, 300), "trip-host: Mia's phone, the table's host now, ended it: everyone's in the lobby")
    w.wait_for_timeout(500)
    shot([w, mia], "trip-host-03-lobby")
    page_errors([w, mia], "trip-host")
    for pg in (host, mia, w):
        pg.context.close()


# ------------------------------------------------------------------ batch 2: truth or dare, the wheel, 7-8-9, rogue thirteen

def by_pid(t, pid):
    return next(g for g in t.players if me(g) == pid)



def pull_deck(pg):
    """流氓十三张 draws by pulling the top card down and letting go (a tap only nudges it)."""
    b = pg.locator(".rgd-top").bounding_box()
    x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
    pg.mouse.move(x, y)
    pg.mouse.down()
    for i in range(1, 9):
        pg.mouse.move(x, y + 15 * i)
    pg.mouse.up()

def pen_on(t, timeout=5000):
    """The penalty on the screens: the strip along the bottom of the TV."""
    return until(lambda: t.tv.locator(".tv-stamp").count() > 0, timeout)


def spin_bottle(t):
    """The spinner flicks the bottle. (A phone's bottle counts a watcher's seat as a slot, the
    server doesn't: a spin that lands there isn't taken, and the spinner flicks again.)"""
    for _ in range(5):
        g = by_pid(t, view(t.host)["spinner"])
        clear_stamps([g], wait=False)
        btn = TD.dock(g).last
        until(lambda: btn.is_enabled(), 8000)
        btn.click()
        if until(lambda: view(t.tv)["phase"] == "choose", 4000):
            return True
    return False


def t_truth(t):
    t.start("truth")
    ok(t.wait_phase("spin"), "truth: the bottle waits")
    t.tv.wait_for_timeout(1200)
    shot(t.screens, "td-01-spin")
    ok(t.tv.locator(".td-seat").count() == 3 and t.watcher.locator(".td-seat").count() == 3, "truth: the three players around the table (the watcher isn't one)")
    for r, kind in enumerate(("truth", "dare")):
        ok(spin_bottle(t), f"truth: the bottle spins ({r})")
        ok(until(lambda: t.tv.locator(".td-seat.is-picked").count() == 1, 12000), f"truth: the bottle lands on someone ({r})")
        chosen = by_pid(t, view(t.tv)["chosen"])
        picked = t.tv.locator(".td-seat.is-picked .td-seat-name").inner_text()
        ok(picked == chosen._name, f"truth: the screen lights up whoever the table picked ({picked}, {chosen._name})")
        if r == 0:
            t.tv.wait_for_timeout(700)
            shot(t.screens, "td-02-choose")
        clear_stamps([chosen], wait=False)
        until(lambda: TD.may_pick(chosen), 12000)
        TD.pick(chosen, kind)
        ok(t.wait_phase("card"), f"truth: a {kind} card ({r})")
        prompt = view(chosen)["prompt"]
        # the card is the whole room's: turned over on the screens as on the phones, in both languages
        for pg in t.screens:
            ok(until(lambda: pg.locator(f".tvtd-word[data-kind={kind}] .prompt-text").count() == 1 and TD.words(pg) == prompt["zh"], 6000), f"truth: the {kind} on {pg._name}")
            ok(pg.locator(".tvtd-also").inner_text().strip() == prompt["en"], f"truth: ...and in English under it, on {pg._name}")
        t.tv.wait_for_timeout(700)
        shot(t.screens if r == 0 else [t.tv], f"td-0{3 + r}-card")
        if r == 0:
            TD.done(chosen)
        else:
            TD.refuse(chosen)
            ok(pen_on(t), "truth: refused, the penalty goes up on the screens")
            shot([t.tv], "td-05-refused")
        ok(t.wait_phase("spin"), f"truth: back to the bottle ({r})")
        clear_stamps(t.players)
    t.end()


def wheel_at(pg):
    """How many slices this screen's disc has, and which one is under its flapper."""
    return pg.evaluate("""async () => { const { under } = await import('/src/shared/wheelSpin.ts');
      const w = window.__wheel; return w ? [w.ring.wide.length, under(w.ring, w.turned)] : null; }""")


def go_wheel(t, seen, label):
    """One spin, all the way to whatever comes next. Returns the view as it landed."""
    clear_stamps(t.players)
    v = view(t.host)
    turn = by_pid(t, v["turn"])
    turn.locator(".wheel-go").click()
    ok(until(lambda: view(t.tv)["phase"] != "spin", 4000), f"wheel: {label}")
    if "spinning" not in seen:
        seen.add("spinning")
        t.tv.wait_for_timeout(900)
        shot([t.tv], "wh-02-spinning")
    # landed: what it says beside the wheel, or (spin again) the same one goes again
    until(lambda: view(t.tv)["phase"] != "spinning", 16000)
    v = view(t.tv)
    ph = v["phase"]
    if ph == "spin":
        return v
    slice = v["slices"][v["result"]]
    ok(until(lambda: t.tv.locator(".tvw-chip").count() == 1, 12000), f"wheel: {label}, it says where it stopped")
    chip = t.tv.locator(".tvw-chip").inner_text()
    ok(slice["label"]["zh"] in chip or slice["label"]["en"] in chip, f"wheel: ...in the slice's own words ({chip.splitlines()[0]})")
    # (before the disc turns over to the names, or the next turn begins)
    if ph in ("result", "prompt", "pick"):
        got = [wheel_at(pg) for pg in t.screens]
        ok(all(g and g[1] == v["result"] for g in got), f"wheel: ...and every screen's own wheel stopped there {got} {v['result']}")
    if ph not in seen:
        seen.add(ph)
        t.tv.wait_for_timeout(700)
        shot(t.screens if len(seen) == 2 else [t.tv], f"wh-03-{ph}")
    if ph == "pick":
        turn.locator(".who-picker .who:not([disabled])").first.click()
        ok(pen_on(t), "wheel: whoever they pick, the penalty on the screens")
    elif ph == "prompt":
        p = v["prompt"]
        ok(t.tv.locator(".tvw-prompt-main").inner_text().strip() in (p["zh"], p["en"]), "wheel: the card it landed on (on every phone too)")
        turn.get_by_role("button", name=re.compile(L("做完了|没人中招|知道了", "Done|Nobody|Got it"))).click()
    return v


def next_wheel(t):
    """On to the next turn (it comes by itself too, a few seconds after a penalty)."""
    until(lambda: view(t.tv)["phase"] in ("result", "spin"), 6000)
    clear_stamps(t.players, wait=False)
    until(lambda: view(t.tv)["phase"] == "spin", 9000)
    until(lambda: t.host.locator(".wheel-foot:not(.is-away)").count() == 1, 4000)


def t_wheel(t):
    t.start("wheel")
    ok(t.wait_phase("spin"), "wheel: the wheel waits")
    t.tv.wait_for_timeout(1200)
    shot(t.screens, "wh-01-spin")
    n = len(view(t.tv)["slices"])
    got = [wheel_at(pg) for pg in t.screens]
    ok(all(g and g[0] == n for g in got), f"wheel: all {n} slices on every screen's wheel {got}")
    ok(all(pg.locator(".wheel-go, .wheel-pick-name").count() == 0 for pg in t.screens), "wheel: nothing on a screen to spin it with, or to change it")
    seen = set()
    # (a truth, a dare, a game or a rule: spin until one comes up)
    for r in range(18):
        go_wheel(t, seen, f"spin {r}")
        next_wheel(t)
        if "prompt" in seen and len(seen) > 2:
            break
    print("  wheel phases seen:", sorted(seen), flush=True)
    ok("prompt" in seen, "wheel: a card came up and showed")

    # 大家来写: the screens say who the table still waits for, and not a word of what anyone wrote
    clear_stamps(t.players)
    t.host.locator(".wheel-pick-name").click()
    t.host.locator(".ws-way").first.click()
    ok(t.wait_phase("write"), "wheel: the table writes its own")
    ok(until(lambda: t.tv.locator(".tvw-who .tvx-person").count() == 3, 6000), "wheel: the three it waits for stand beside the disc")
    each = view(t.host)["write"]["each"]
    words = {g._name: [L(f"{g._name}要{x}", f"{g._name} {x}")[:14] for x in L(("学猫叫", "倒立", "唱戏"), ("meows", "hops", "sings"))[:each]] for g in t.players}
    for i, g in enumerate(t.players):
        g.wait_for_timeout(300)
        for w in words[g._name]:
            g.locator(".wheel-put-form input").fill(w)
            g.locator(".wheel-put-form button[type=submit]").click()
            g.wait_for_timeout(250)
        if i == 0:
            ok(until(lambda: view(t.tv)["write"]["in"][me(g)] == each), "wheel: the first one's are in")
            ok(until(lambda: t.tv.locator(".tvw-who .tvx-person").count() == 2, 4000), "wheel: ...and nobody waits for them any more")
            t.tv.wait_for_timeout(700)
            no_secrets(t, words[g._name], "wheel, while they write")
            ok(not any(w in json.dumps(view(pg), ensure_ascii=False) for pg in t.screens for w in words[g._name]), "wheel: ...nor in what the screens were sent")
            shot(t.screens, "wh-04-write")
    ok(t.wait_phase("spin", 9000), "wheel: all in, and the disc turns over by itself")
    v = view(t.tv)
    ok({x for ws in words.values() for x in ws} <= {x["label"][LANG] for x in v["slices"] if x["kind"] == "custom"}, "wheel: everyone's words are on it")
    ok("author" not in json.dumps(v) and not v.get("by"), "wheel: whose is whose, nobody is told")
    names = {me(g): g._name for g in t.players}
    for r in range(8):
        next_wheel(t)
        v = go_wheel(t, seen, f"the table's own, spin {r}")
        # (a few of ours fill it up)
        if v["phase"] != "result" or v["slices"][v["result"]]["kind"] != "custom" or not v.get("by"):
            continue
        wrote = next(who for who, ws in words.items() if v["slices"][v["result"]]["label"][LANG] in ws)
        line = t.tv.locator(".tvw-line").inner_text()
        ok(names.get(v["by"]) == wrote and wrote in line, f"wheel: it stopped on one of {wrote}'s, and only now the screen says so ({line})")
        shot(t.screens, "wh-05-whose")
        break
    else:
        ok(False, "wheel: one of the table's own came up")
    clear_stamps(t.players)
    t.end()


def t_dice(t):
    """(the game itself is walked through by dice_check.py)"""
    t.start("dice")
    ok(t.wait_phase("roll"), "dice: the dice wait")
    t.tv.wait_for_timeout(1200)
    shot(t.screens, "dc-01-roll")
    ok(t.tv.locator(".tvdc .dc-box").count() == 1 and t.tv.locator(".tvdc-rules li").count() == 5, "dice: the table, and what each throw does along the bottom")
    for r in range(4):
        before = view(t.host)["roll"]
        turn = by_pid(t, view(t.host)["turn"])
        until(lambda: turn.locator(".dc-throw:not([aria-disabled])").count() == 1, 9000)
        turn.locator(".dc-throw").click()
        ok(until(lambda: view(t.tv)["roll"] == before + 1, 4000), f"dice: throw {r}")
        if r == 0:
            t.tv.wait_for_timeout(300)
            shot([t.tv], "dc-02-flying")
        ok(until(lambda: t.tv.locator(".tvdc-sum").count() == 1, 6000), f"dice: the dice land ({r})")
        v = view(t.tv)
        a, b = v["dice"]
        says = "1+1" if v["outcome"] == "ones" else f"{a}+{b}" if v["outcome"] == "double" else str(a + b)
        ok(t.tv.locator(".tvdc-sum").inner_text() == says and t.tv.locator(".tvdc-rules li.is-now").count() == (0 if v["outcome"] == "safe" else 1), f"dice: {v['dice']} and what it means ({v['outcome']})")
        if r < 2:
            t.tv.wait_for_timeout(600)
            shot(t.screens if r == 0 else [t.tv], f"dc-0{3 + r}-{v['outcome']}")
        if r == 1:
            # the watching phone held upright: the stage lies on its side
            t.watcher.set_viewport_size({"width": 390, "height": 844})
            ok(until(lambda: t.watcher.locator(".watch-turn.is-turned .tvdc .dc-box").count() == 1, 3000), "dice: held upright, the watching phone lays the stage on its side")
            t.watcher.wait_for_timeout(400)
            shot([t.watcher], "dc-05-upright")
            t.watcher.set_viewport_size({"width": 844, "height": 390})
        if v["phase"] == "pour":
            at = turn.locator(".dc-hold").bounding_box()
            turn.mouse.move(at["x"] + 40, at["y"] + 20)
            turn.mouse.down()
            turn.wait_for_timeout(400)
            shot([t.tv], "dc-06-pour")
            turn.mouse.up()
        if v["phase"] == "assign":
            turn.locator(".who:not([disabled])").first.click()
        until(lambda: view(t.tv)["phase"] == "roll" or any(g.locator(".dc-drink").count() for g in t.players), 9000)
        for g in t.players:
            if g.locator(".dc-drink").count():
                shot([t.tv], "dc-07-drink")
                g.locator(".dc-drink").click()
        ok(until(lambda: view(t.tv)["phase"] == "roll", 12000), f"dice: on to the next throw ({r})")
    t.end()


def t_rogue(t):
    t.start("rogue")
    ok(t.wait_phase("draw"), "rogue: the deck waits")
    t.tv.wait_for_timeout(1200)
    shot(t.screens, "rg-01-draw")
    seen = set()
    for r in range(16):
        clear_stamps(t.players)
        v = view(t.host)
        # (a card that is done with needs nothing pressed: whoever is next simply draws)
        up = v["turn"] if v["phase"] == "draw" else v["order"][(v["order"].index(v["drawer"]) + 1) % len(v["order"])] if v["phase"] == "done" else None
        if not up or v["interrupt"]:
            break
        left, turn = v["left"], by_pid(t, up)
        until(lambda: turn.locator(".rgd-grab.is-on").count(), 6000)
        # (the card before may have been for this very player: the stamp comes as that card leaves, and is answered first)
        clear_stamps([turn])
        pull_deck(turn)
        ok(until(lambda: view(t.tv)["left"] == left - 1, 4000), f"rogue: draw {r}")
        t.tv.wait_for_timeout(1000)
        v = view(t.tv)
        rank, phase = v["card"]["rank"], v["phase"]
        seen.add(rank)
        ok(t.tv.locator(".tvr-card .rgb-card .rgc-line").count() == 1, f"rogue: {rank} and its line on the screens ({phase})")
        if "card" not in seen:
            seen.add("card")
            shot(t.screens, "rg-02-card")
        drawer = by_pid(t, v["drawer"])
        if phase == "pick":
            until(lambda: drawer.locator("button.rgt-touch").count(), 5000)
            drawer.locator("button.rgt-touch").first.click()
        elif phase == "garden-pick":
            drawer.get_by_role("button", name=L("水果园", "Fruits")).click()
            until(lambda: view(t.tv)["phase"] == "garden")
            for _ in range(2):
                sp = by_pid(t, view(t.host)["garden"]["speaker"])
                clear_stamps([sp], wait=False)
                sp.locator(".rgn-acts .btn-primary").click()
                time.sleep(0.5)
            ok(until(lambda: t.tv.locator(".tvr-say h1").count() == 1 and t.tv.locator(".rgl").count() == 1, 3000), "rogue: the garden, whose turn to name one, the clock")
            shot(t.screens if "garden" not in seen else [t.tv], "rg-03-garden")
            seen.add("garden")
            try:
                drawer.get_by_role("button", name=re.compile(L("重复了", "repeated"))).first.click(timeout=3000)
            except Exception:
                pass
        elif phase == "grab":
            ok(until(lambda: t.tv.locator(".rgl .is-num").count() == 1, 5000), "rogue: the race for the next number")
            for g in t.players:
                clear_stamps([g], wait=False)
                if g.locator(".rgl.is-button").count():
                    g.locator(".rgl.is-button").dispatch_event("pointerdown")
                    time.sleep(0.5)
                    if "grab" not in seen:
                        seen.add("grab")
                        t.tv.wait_for_timeout(400)
                        shot([t.tv, t.watcher], "rg-04-grab")
        elif phase == "sevens-start":
            drawer.locator(".rgn-acts .btn-primary").click()
            until(lambda: view(t.tv)["phase"] == "sevens")
            for _ in range(3):
                sv = view(t.host)["sevens"]
                if not sv:
                    break
                sp = by_pid(t, sv["speaker"])
                clear_stamps([sp], wait=False)
                sp.locator(".rg-count").nth(1 if sv["n"] % 7 == 0 or "7" in str(sv["n"]) else 0).click()
                time.sleep(0.5)
            ok(until(lambda: t.tv.locator(".rgl strong").count() == 1 and t.tv.locator(".rgt-mark").count() == 1, 3000), "rogue: counting sevens, who's next and what's been said")
            shot(t.screens if "sevens" not in seen else [t.tv], "rg-05-sevens")
            seen.add("sevens")
            sv = view(t.host)["sevens"]
            if sv:
                sp = by_pid(t, sv["speaker"])
                clear_stamps([sp], wait=False)
                # a wrong call ends the count
                sp.locator(".rg-count").nth(0 if sv["n"] % 7 == 0 or "7" in str(sv["n"]) else 1).click()
        if not until(lambda: view(t.tv)["phase"] == "done", 8000):
            # (a round that didn't wrap up by itself: the host ends the card)
            try:
                t.host.get_by_role("button", name=L("结束", "End"), exact=True).click(timeout=16000)
            except Exception:
                pass
            ok(until(lambda: view(t.tv)["phase"] == "done", 4000), f"rogue: {rank} done")
        clear_stamps(t.players)
        holders = view(t.host)["holders"]
        if holders and "powers" not in seen and t.tv.locator(".tvr-hand .rgh-slot").count():
            seen.add("powers")
            shot([t.tv], "rg-06-powers")
        if holders.get("camera") and "camera" not in seen:
            seen.add("camera")
            cam = by_pid(t, holders["camera"])
            until(lambda: cam.locator('[data-power="camera"] button:not([disabled])').count(), 6000)
            cam.locator('[data-power="camera"] button').click()
            ok(until(lambda: t.tv.locator(".tvr-stop.is-camera").count() == 1, 3000), "rogue: the camera stops the whole screen")
            t.tv.wait_for_timeout(500)
            shot(t.screens, "rg-07-camera")
            ok(until(lambda: cam.get_by_text(L("谁动了？", "Who moved?")).count(), 6000), "rogue: then the camera holder judges")
            cam.locator(".rg-face-pick").first.click()
            until(lambda: not view(t.tv)["interrupt"], 4000)
            clear_stamps(t.players)
        if holders.get("nose") and "nose" not in seen:
            seen.add("nose")
            nose = by_pid(t, holders["nose"])
            until(lambda: nose.locator('[data-power="nose"] button:not([disabled])').count(), 6000)
            nose.locator('[data-power="nose"] button').click()
            ok(until(lambda: t.tv.locator(".tvr-say .tvx-clock").count() == 1, 3000), "rogue: the nose, and its clock, on the screens")
            others = [g for g in t.players if g is not nose]

            def tap(g):
                # (six seconds to tap: on a busy machine the moment can be gone already)
                if g.locator(".rgn-face").count():
                    try:
                        g.locator(".rgn-face").dispatch_event("pointerdown", timeout=2000)
                    except Exception:
                        pass

            tap(others[0])
            t.tv.wait_for_timeout(500)
            shot([t.tv, t.watcher], "rg-08-nose")
            for g in others[1:]:
                tap(g)
            until(lambda: not view(t.tv)["interrupt"], 6000)
            clear_stamps(t.players)
    print("  rogue seen:", sorted(seen), flush=True)
    t.end()


# ------------------------------------------------------------------ batch 3: the king, never have I ever, post-it, freeze dance

def t_king(t):
    t.start("king")
    ok(t.wait_phase("deal"), "king: the slips are in the cup")
    t.tv.wait_for_timeout(1000)
    shot(t.screens, "kg-01-deal")
    for g in t.players:
        clear_stamps([g], wait=False)
        K.pull(g)
    ok(until(lambda: len(view(t.host)["pulledIds"]) == 3, 5000), "king: everyone has pulled")
    tokens = {g._name: view(g).get("myToken") for g in t.players}
    ok("K" in tokens.values(), f"king: one of them is the king {tokens}")
    # whose number is whose: no number on a screen yet, and nobody's slip in the screens' copy
    for pg in t.screens:
        ok(pg.locator(".kg-num, .kg-plate, .kf-plate").count() == 0 and (view(pg) or {}).get("myToken") is None, f"king: the {pg._name} shows no one's number")
    views_clean(t, "king deal")
    for g in t.players:
        K.got(g)
        time.sleep(0.25)
    ok(t.wait_phase("crown"), "king: everyone has looked")
    K.drum(t.players[0], 6)
    king = by_pid(t, view(t.host)["king"])
    # (as the table calls them: whoever sat down without a name goes by a dish)
    called = next(s["name"] for s in room(t.host)["seats"] if s["id"] == view(t.host)["king"])
    ok(until(lambda: called in t.tv.locator(".tvk2-say").last.inner_text(), 15000), f"king: the crown comes down, the TV names the king ({called})")
    ok(view(t.tv).get("offer") is None and not view(t.tv)["called"], "king: and still no numbers, nor what the king has to choose from")
    shot(t.screens, "kg-02-crown")
    want = K.order(king)
    ok(t.wait_phase("command"), "king: the order")
    t.tv.wait_for_timeout(700)
    ok(t.tv.locator(".tvk2-edict .kg-edict").count() == 1, f"king: the edict, with {want} numbers")
    shot(t.screens, "kg-03-order")
    ok(until(lambda: t.tv.locator(".kg-order .kg-who").count() == want, 20000), "king: the lamps find the ones called, by name")
    t.tv.wait_for_timeout(600)
    shot(t.screens, "kg-04-found")
    clear_stamps(t.players)
    until(lambda: king.get_by_role("button", name=K.NEXT).count() == 1, 12000)
    king.get_by_role("button", name=K.NEXT).last.click()
    ok(until(lambda: view(t.tv)["phase"] == "deal" and view(t.tv)["round"] == 2, 6000), "king: the next round")
    t.end()


def t_prompts(t):
    t.start("prompts")
    ok(t.wait_phase("draw"), "prompts: a card to draw")
    t.tv.wait_for_timeout(1000)
    shot(t.screens, "pr-01-draw")

    def deal():
        """Whoever reads next deals. A card that names a player (who doesn't answer it) or changes the drinking is answered and passed over."""
        for _ in range(12):
            v = view(t.host)
            by_pid(t, v["next"] if v["phase"] == "reveal" else v["reader"]).locator(".pdn-foot .btn").first.click()
            if not until(lambda: view(t.host)["phase"] == "answer" and view(t.host)["n"] != v["n"], 4000):
                return False
            v = view(t.host)
            if not v.get("who") and not v.get("twist"):
                return t.wait_phase("answer")
            for g in t.players:
                if v["mode"] == "likely":
                    g.locator(".pd-one:not([aria-disabled]):not(.is-me)").first.click()
                elif me(g) != v.get("who"):
                    g.locator(".pdn-answer.is-no").click()
            until(lambda: view(t.host)["phase"] == "reveal", 4000)
            time.sleep(1.5)
            clear_stamps(t.players)
        return False

    ok(deal(), "prompts: the card, everyone answers")
    yes = t.players[:2]
    for g in yes:
        clear_stamps([g], wait=False)
        g.locator(".pdn-answer.is-yes").click()
        time.sleep(0.3)
    ok(until(lambda: t.tv.locator(".tvpr-answered .tvx-face-in").count() == 2, 4000), "prompts: who has answered shows")
    for pg in t.screens:
        ok(pg.locator(".tvpr-yes, .tvpr-verdict").count() == 0, f"prompts: the {pg._name} shows nobody's answer before the reveal")
    views_clean(t, "prompts answer")
    t.tv.wait_for_timeout(500)
    shot(t.screens, "pr-02-answer")
    t.players[2].locator(".pdn-answer.is-no").click()
    ok(t.wait_phase("reveal"), "prompts: all in, the reveal")
    ok(until(lambda: t.tv.locator(".tvpr-yes").count() == 2, 4000), "prompts: the two who have")
    ok(until(lambda: t.tv.locator(".tvpr-verdict").count() == 1, 4000), "prompts: what it came to, once every face has turned")
    t.tv.wait_for_timeout(900)
    shot(t.screens, "pr-03-reveal")
    clear_stamps(t.players)
    t.host.locator(".game-setup").click()
    t.host.locator(".set-way", has_text=L("谁最有可能", "Most likely")).click()
    ok(until(lambda: view(t.tv)["mode"] == "likely" and view(t.tv)["phase"] == "draw", 4000), "prompts: most likely to")
    t.host.get_by_role("button", name=L("好了", "Done"), exact=True).click()
    time.sleep(0.5)
    ok(deal(), "prompts: a most-likely card")
    target = t.players[2]
    for g in t.players:
        clear_stamps([g], wait=False)
        g.locator(".pd-one", has_text=NAMES[0] if g is target else target._name).first.click()
        time.sleep(0.3)
    ok(t.wait_phase("reveal"), "prompts: the votes are in")
    ok(until(lambda: t.tv.locator(".tvpr-board li.is-hot").count() == 1, 4000), "prompts: the most votes, up top")
    t.tv.wait_for_timeout(900)
    shot(t.screens, "pr-04-likely")
    clear_stamps(t.players)
    # 谁干的: a bag over whoever has handed something in, and nobody's secret on a screen everyone sees
    t.host.locator(".game-setup").click()
    t.host.locator(".set-way", has_text=L("谁干的", "Who did it")).click()
    hunt = lambda pg: (view(pg) or {}).get("hunt") or {}
    ok(until(lambda: hunt(t.tv).get("phase") == "hand", 4000), "prompts: who did it")
    t.host.get_by_role("button", name=L("好了", "Done"), exact=True).click()
    time.sleep(0.6)
    for i, g in enumerate(t.players):
        g.locator(".pdn-answer.nw-give").click()
        ok(until(lambda: all(pg.locator(".tvpr-bag").count() == i + 1 for pg in t.screens), 5000), f"prompts: {i + 1} in a bag on every screen")
    deeds = [hunt(g)["last"][LANG] for g in t.players]
    no_secrets(t, deeds, "prompts who hand")
    ok(all(hunt(pg)["last"] is None and not hunt(pg)["given"] for pg in t.screens), "prompts: nor in their copy of the game")
    t.tv.wait_for_timeout(700)
    shot(t.screens, "pr-05-who-in")
    by_pid(t, view(t.host)["reader"]).locator(".pdn-foot .btn-primary").click()
    ok(until(lambda: hunt(t.tv).get("phase") == "guess", 4000), "prompts: one is read out")
    ok(until(lambda: all(pg.locator(".tvpr-deck .pd-card.is-who .wd-suspect.is-on").count() == 1 for pg in t.screens), 4000), "prompts: large, with whoever it is in a bag")
    ok(all(hunt(pg)["yours"] is None and hunt(pg)["verdict"] is None and "by" not in hunt(pg) for pg in t.screens), "prompts: the screens don't know whose it is")
    it = next(g for g in t.players if hunt(g)["yours"] is not None)
    rest = [g for g in t.players if g is not it]
    for g in rest:
        g.locator(".pd-one", has_text=(it if g is rest[0] else rest[0])._name).first.click()
        time.sleep(0.2)
    ok(until(lambda: all(len(view(pg)["answered"]) == 2 for pg in t.screens), 4000), "prompts: two have pointed")
    it.locator(".pd-one", has_text=rest[0]._name).first.click()
    ok(until(lambda: hunt(t.tv).get("phase") == "told", 4000), "prompts: all three have")
    ok(until(lambda: all(pg.locator(".tvpr-deck .wd-suspect.is-off").count() == 1 for pg in t.screens), 8000), "prompts: off comes the bag")
    ok(until(lambda: t.tv.locator(".tvpr-verdict").count() == 1 and it._name in t.tv.locator(".tvpr-verdict").inner_text(), 3000), "prompts: and it says who")
    t.tv.wait_for_timeout(900)
    shot(t.screens, "pr-06-who-caught")
    clear_stamps(t.players)
    t.end()


def t_postit(t):
    t.start("postit")
    ok(t.wait_phase("write"), "postit: everyone writes a note")
    words = ["孙悟空", "皮卡丘", "熊猫"]
    for i, g in enumerate(t.players):
        g.get_by_role("button", name=L("打字", "Type it")).click()
        g.locator(".pi-write-field").fill(words[i])
        g.locator(".pi-write-go").click()
        if i == 0:
            ok(until(lambda: t.tv.locator(".tvp .is-written").count() == 1, 6000), "postit: a blank note goes on the forehead it was written for")
            no_secrets(t, words, "postit write")
            t.tv.wait_for_timeout(500)
            shot(t.screens, "pi-01-write")
    ok(t.wait_phase("play"), "postit: every note on a forehead")
    t.tv.wait_for_timeout(1000)
    ok(t.tv.locator(".tvp .pi-who-note").count() == 3 and "?" in t.tv.locator(".tvp-up").inner_text(), "postit: three blank notes on the screens, whoever is up standing large")
    no_secrets(t, words, "postit play")
    views_clean(t, "postit play")
    shot(t.screens, "pi-02-play")
    turn = by_pid(t, view(t.host)["turn"])
    others = [g for g in t.players if g is not turn]
    turn.locator(".pi-card").first.click()
    until(lambda: view(others[0])["asking"])
    others[0].locator(".pi-answer.is-no").click()
    others[1].locator(".pi-answer.is-yes").click()
    ok(until(lambda: t.tv.locator(".tvp-paddle").count() == 2 and t.tv.locator(".tvp-question").count() == 1, 4000), "postit: the question and everyone's yes or no")
    t.tv.wait_for_timeout(500)
    shot(t.screens, "pi-03-ask")
    # the watching phone held upright: the stage lies on its side, the notes still blank
    t.watcher.set_viewport_size({"width": 390, "height": 844})
    ok(until(lambda: t.watcher.locator(".watch-turn.is-turned .tvp .pi-who-note").count() == 3, 3000), "postit: held upright, the watching phone lays the stage on its side")
    t.watcher.wait_for_timeout(400)
    shot([t.watcher], "pi-03b-upright")
    t.watcher.set_viewport_size({"width": 844, "height": 390})
    # said out loud, and wrong; then the next player gets theirs
    turn.locator(".pi-know").click()
    ok(until(lambda: t.tv.locator(".tvp-question.is-claim").count() == 1, 4000), "postit: somebody is about to guess")
    for g in others:
        g.locator(".pi-judge .is-no").click()
    ok(until(lambda: t.tv.locator(".tvp-guess.is-wrong").count() == 1, 4000), "postit: a wrong guess")
    clear_stamps(t.players)
    nxt = by_pid(t, view(t.host)["turn"])
    rest = [g for g in t.players if g is not nxt]
    word = view(rest[0])["notes"][me(nxt)]["zh"]
    clear_stamps([nxt], wait=False)
    nxt.locator(".pi-know").click()
    until(lambda: all(g.locator(".pi-judge").count() for g in rest))
    for g in rest:
        g.locator(".pi-judge .is-yes").click()
    ok(until(lambda: t.tv.locator(".tvp-shown .tvp-guess.is-ok").count() == 1 and word in t.tv.locator(".tvp-shown").inner_text().replace("\n", ""), 4000), f"postit: {nxt._name} got theirs, and the room reads it")
    no_secrets(t, [w for w in words if w != word], "postit, one guessed")
    t.tv.wait_for_timeout(1700)
    shot(t.screens, "pi-04-solved")
    nxt.locator(".pi-reveal-pull").click()
    until(lambda: nxt.locator(".pi-reveal.is-open").count() == 1, 6000)
    nxt.locator(".pi-reveal-foot button").click()
    clear_stamps(t.players)
    t.end()


def t_freeze(t):
    # (these browsers draw in software: the club here is the drawn one, party/freeze/club/Drawn.tsx)
    t.start("freeze")
    ok(t.wait_phase("ready"), "freeze: ready to dance")
    t.tv.wait_for_timeout(1000)
    ok(all(until(lambda s=s: s.locator(".tvfz .fzd-one.is-asleep").count() == 3, 4000) for s in t.screens), "freeze: everyone asleep on the floor until they pick up their phones (the watcher isn't there)")
    shot(t.screens, "fz-01-ready")
    t.host.get_by_role("button", name=L("放音乐", "Start the music")).click()
    ok(t.wait_phase("dance"), "freeze: the music plays")
    fresh_tv(t, ".tvfz .fz-names .fz-tag", "position", "absolute", "freeze")
    t.tv.wait_for_timeout(1200)
    ok(t.tv.locator(".tvfz .fzd.is-dance .fzd-one").count() == 3 and t.tv.locator(".fz-tag").count() == 3, "freeze: everyone dancing, by name")
    ok(all(pg.locator(".tvx-clock").count() == 0 for pg in t.screens), "freeze: nothing counts down to the cut (it's a surprise)")
    shot(t.screens, "fz-02-dance")
    ok(until(lambda: view(t.tv)["phase"] == "freeze", 26000), "freeze: the music cuts")
    ok(until(lambda: t.tv.locator(".tvfz .fzd.is-wood").count() == 1, 2000), "freeze: the whole club turns to wood")
    mia = t.players[1]
    clear_stamps([mia], wait=False)
    mia.get_by_role("button", name=L("我动了", "I moved")).click()
    ok(until(lambda: t.tv.locator(".tvfz .fzd-one.is-down").count() == 1, 3000), "freeze: whoever moved goes over, as the phones show it")
    shot([t.tv], "fz-03-freeze")  # (one picture: the judging takes under four seconds, the result five)
    ok(until(lambda: view(t.tv)["phase"] in ("result", "end"), 8000), "freeze: judged")
    t.tv.wait_for_timeout(800)
    ok(t.tv.locator(".tvfz-line.is-verdict.is-caught").count() == 1, "freeze: who moved, and out")
    shot(t.screens, "fz-04-result")
    clear_stamps(t.players)
    ok(until(lambda: view(t.tv)["phase"] == "dance", 12000), "freeze: the next round starts by itself")
    ok(until(lambda: t.tv.locator(".tvfz .fzd-one.is-bench").count() == 1, 4000), "freeze: whoever is out watches from the bench")
    ok(until(lambda: t.tv.locator(".tvfz-line.is-fresh").count() == 1, 2000), "freeze: round 2 brings the poses, and the wall says so")
    ok(until(lambda: view(t.tv)["phase"] == "freeze", 30000), "freeze: cut again")
    t.host.locator(".fz-catch-btn", has_text=NAMES[2]).click()
    ok(until(lambda: view(t.tv)["phase"] == "end", 16000), "freeze: the last one standing, once the last to fall has drunk")
    t.tv.wait_for_timeout(1200)
    ok(t.tv.locator(".tvfz .fzd-one.is-gold").count() == 1 and NAMES[0] in t.tv.locator(".tvfz-line.is-verdict").inner_text(), "freeze: in gold, by name")
    shot(t.screens, "fz-05-end")
    clear_stamps(t.players)
    t.end()


# ------------------------------------------------------------------ euchre

def eu_table_cards(v):
    """The cards anyone may see: the one turned up while bidding, and those played to the table."""
    cards = set()
    if v.get("phase") in ("bid1", "bid2") and v.get("upcard"):
        cards.add(v["upcard"])
    for p in v.get("trick") or []:
        cards.add(p["card"])
    for p in (v.get("lastTrick") or {}).get("plays") or []:
        cards.add(p["card"])
    return cards


def eu_hidden(t, label):
    """Nobody's hand on the screens: every face-up card there is on the table, none is in a hand."""
    def clean():
        hands = set(c for g in t.players for c in ((view(g) or {}).get("hand") or []))
        for pg in t.screens:
            v = view(pg) or {}
            if v.get("mySeat") is not None or v.get("hand") or v.get("legal"):
                return False
            shown = set(pg.evaluate("() => [...document.querySelectorAll('.tvx .ec:not(.is-down)[data-face]')].map((e) => e.dataset.face)"))
            if shown & hands or not shown <= eu_table_cards(v):
                return False
        return True
    ok(until(clean, 3000), f"{label}: nobody's hand on the screens, only the table's cards")


def t_euchre(t):
    t.start("euchre")
    ok(t.wait_phase("setup"), "euchre: the host seats the table")
    t.tv.wait_for_timeout(900)
    ok(t.tv.locator(".tvx .eu-fig").count() == 4 and t.tv.locator(".tvx .eu-fig.is-bot").count() == 1, "euchre: four seats, three players and a bot (the watcher isn't dealt in)")
    shot(t.screens, "eu-01-setup")
    t.host.locator(".eu-lobby .game-setup").click()
    t.host.get_by_role("button", name=L("5 分", "5"), exact=True).click()
    t.host.keyboard.press("Escape")
    ok(until(lambda: view(t.tv)["target"] == 5), "euchre: first to five")
    t.host.get_by_role("button", name=L("发牌", "Deal"), exact=True).click()
    ok(until(lambda: view(t.tv)["phase"] in ("bid1", "bid2", "discard", "play"), 5000), "euchre: dealt")
    ok(all(len((view(g) or {}).get("hand") or []) == 5 for g in t.players), "euchre: five cards in every player's hand")
    shots = set()
    fresh = False
    end = time.time() + 360
    while time.time() < end:
        v = view(t.host)
        if v["phase"] == "end":
            break
        clear_stamps(t.players, wait=False)
        if v["phase"] in ("bid1", "bid2") and v["bids"] and v["phase"] not in shots:
            # look first (the bot may bid next), then the pictures
            ok(until(lambda: t.tv.locator(".tvx .eu-say").count() >= 1 and t.tv.locator(f'.tvx .ec[data-face="{v["upcard"]}"]').count() == 1, 3000), f"euchre: {v['phase']}: the card turned up and what they say")
            eu_hidden(t, f"euchre {v['phase']}")
            shot(t.screens if v["phase"] == "bid1" else [t.tv], f"eu-02-{v['phase']}")
            shots.add(v["phase"])
        if v["phase"] == "play" and len(v["trick"]) >= 2 and "play" not in shots:
            ok(until(lambda: t.tv.locator(".tvx .eu-coin.is-on").count() == 1 and t.tv.locator(".tvx .eu-emblem.is-lit").count() == 1, 3000), "euchre: trump and who called it")
            eu_hidden(t, "euchre play")
            shot(t.screens, "eu-03-play")
            shots.add("play")
            # held upright, the watching phone lays the table on its side
            t.watcher.set_viewport_size({"width": 390, "height": 844})
            ok(until(lambda: t.watcher.locator(".watch-turn.is-turned").count() == 1, 3000), "euchre: the upright watching phone turns the table")
            t.watcher.wait_for_timeout(500)
            shot([t.watcher], "eu-03b-upright")
            t.watcher.set_viewport_size({"width": 844, "height": 390})
        if v["phase"] == "play" and "play" in shots and not fresh:
            fresh_tv(t, ".tvx .eu-tag", "font-size", "28px", "euchre")
            fresh = True
            continue
        if v["phase"] == "trick" and "trick" not in shots:
            # (a trick stays up under two seconds: look first, then the pictures)
            if until(lambda: t.tv.locator(".tvx .ec.is-won").count() == 1, 1400):
                ok(True, "euchre: the trick's winning card lights up")
                t.tv.wait_for_timeout(400)
                shot([t.tv, t.watcher], "eu-04-trick")
                shots.add("trick")
        if v["phase"] == "hand":
            if "hand" not in shots:
                ok(until(lambda: t.tv.locator(".tvx .eu-end").count() == 1, 3000), "euchre: the hand's result")
                # (the points fly over to the scoreboard first)
                ok(until(lambda: [int(x) for x in t.tv.locator(".tvx .eu-score b").all_inner_texts()] == list(view(t.tv)["score"]), 5000), "euchre: the score on the TV is the table's")
                shot(t.screens, "eu-05-hand")
                shots.add("hand")
            clear_stamps(t.players)
            # (the next hand deals itself after a few seconds: the host may not need to)
            nxt = t.host.locator(".eu-dock.is-next button")
            if view(t.host)["phase"] == "hand" and nxt.count():
                try:
                    nxt.first.dispatch_event("click", timeout=3000)
                except Exception:
                    pass
            until(lambda: view(t.host)["phase"] != "hand", 8000)
            continue
        acted = False
        for g in t.players:
            gv = view(g) or {}
            if gv.get("mySeat") is not None and gv["turn"] == gv["mySeat"] and gv["phase"] in ("bid1", "bid2", "discard", "play"):
                acted = P.eu_act_dom(g, gv)
                if acted:
                    until(lambda g=g, gv=gv: view(g)["turn"] != gv["turn"] or view(g)["phase"] != gv["phase"] or len(view(g)["trick"]) != len(gv["trick"]), 3000)
                break
        if not acted:
            time.sleep(0.2)
    v = view(t.host)
    ok("trick" in shots, "euchre: a finished trick was seen on the TV")
    ok(v["phase"] == "end" and max(v["score"]) >= 5, f"euchre: played to five ({v['score']})")
    clear_stamps(t.players)
    ok(until(lambda: t.tv.locator(".tvx .eu-finale li").count() == 4 and t.tv.locator(".tvx .eu-over").count() == 1, 7000), "euchre: the winning team, and what each of the four did")
    t.tv.wait_for_timeout(1200)
    shot(t.screens, "eu-06-end")
    t.end()


# ------------------------------------------------------------------ draw

def ink(pg):
    """How many lines are on this screen's wall (the light board says so while developing)."""
    return pg.evaluate("() => (window.__neon ? window.__neon.lines.length + (window.__neon.live ? 1 : 0) : -1)")


def say(pg, text):
    """Type a guess. Past halfway the pieces to tap are up instead of the field: their last key brings it back."""
    if pg.locator(".dg-guess input").count() == 0:
        pg.locator(".dg-tile.is-key").last.click()
    pg.locator(".dg-guess input").fill(text)
    pg.locator(".dg-guess input").press("Enter")


def t_draw(t):
    t.start("draw")
    ok(t.wait_phase("pick"), "draw: the drawer picks a word")
    drawer = by_pid(t, view(t.host)["drawer"])
    guessers = [g for g in t.players if g is not drawer]
    t.tv.wait_for_timeout(900)
    ok(drawer._name in t.tv.locator(".tvdr-head").inner_text(), "draw: whose turn to draw")
    shot(t.screens, "dr-01-pick")
    before = {pg._name: page_text(pg) for pg in t.screens}
    drawer.locator(".draw-choice").first.click()
    ok(t.wait_phase("draw"), "draw: drawing")
    w = view(drawer)["word"]
    secret = [w["zh"], w["en"]]
    ok(all((view(pg) or {}).get("word") is None for pg in t.screens), "draw: the word isn't in the screens' copy of the game")
    box = drawer.locator(".dg-pad").bounding_box()
    cx, cy = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    drawer.mouse.move(cx - 70, cy - 30)
    drawer.mouse.down()
    for i in range(1, 16):
        drawer.mouse.move(cx - 70 + i * 9, cy - 30 + ((i % 4) - 2) * 12)
        drawer.wait_for_timeout(16)
    drawer.mouse.up()
    ok(until(lambda: all(ink(pg) == 1 for pg in t.screens), 6000), f"draw: the stroke shows on the screens as it's drawn {[ink(pg) for pg in t.screens]}")
    say(guessers[0], L("完全不对", "nothing like it"))
    ok(until(lambda: L("完全不对", "nothing like it") in t.tv.locator(".tvdr-guesses").inner_text(), 3000), "draw: a wrong guess shows as it comes in")
    no_secrets(t, secret, "draw: drawing", before)
    t.tv.wait_for_timeout(600)
    shot(t.screens, "dr-02-draw")
    say(guessers[1], w["zh"] if ZH else w["en"])
    ok(until(lambda: t.tv.locator(".tvdr-guesses li.is-ok").count() == 1, 3000), "draw: a right guess says who, not what")
    ok(t.tv.locator(".tvdr-solved .tvx-face-in").count() == 1, "draw: who has it")
    no_secrets(t, secret, "draw: after a right guess", before)
    t.tv.wait_for_timeout(500)
    shot([t.tv, t.watcher], "dr-03-solved")
    t.watcher.set_viewport_size({"width": 390, "height": 844})
    ok(until(lambda: t.watcher.locator(".watch-turn.is-turned").count() == 1, 3000), "draw: the upright watching phone turns the drawing")
    t.watcher.wait_for_timeout(500)
    shot([t.watcher], "dr-03b-upright")
    t.watcher.set_viewport_size({"width": 844, "height": 390})
    # the time is a button on the drawer's phone: tapped twice, the round is over (on a slow machine the minute may be up by now)
    for _ in range(2):
        if (view(drawer) or {}).get("phase") == "draw" and drawer.locator(".dg-clock").count():
            drawer.locator(".dg-clock").dispatch_event("click")
            drawer.wait_for_timeout(300)
    ok(t.wait_phase("result"), "draw: the round's over")
    ok(until(lambda: w["zh"] in t.tv.locator(".tvdr-word").inner_text() and w["en"] in t.tv.locator(".tvdr-word").inner_text(), 9000), "draw: once the lights are up, the word, in both languages")
    ok(t.tv.locator(".tvdr-scores li").count() == 3, "draw: everyone's score")
    t.tv.wait_for_timeout(900)
    clear_stamps(t.players)
    shot(t.screens, "dr-04-result")
    t.end()


# ------------------------------------------------------------------ limbo

def tap(loc, timeout=8000):
    """A button on a phone that redraws itself four times a second (a countdown), pressed as soon
    as it's there: a click that waits for it to hold still can wait for ever on a busy machine."""
    loc.first.wait_for(timeout=timeout)
    loc.first.dispatch_event("click")


def wobble(pg, on=True):
    """A phone that won't hold still, so it locks no lean until the test leans it (lean())."""
    # (another reading every time it's asked: a timer changing it falls behind on a busy machine, and then the phone holds still for a moment after all)
    pg.evaluate("""(on) => {
      delete window.__beta;
      if (on) Object.defineProperty(window, "__beta", { get: () => 65 + Math.random() * 25, set: () => {}, configurable: true });
      else window.__beta = 90;
    }""", on)


def lean(pg, deg):
    wobble(pg, False)
    P.lean_to(pg, deg)


def t_limbo(t):
    # the giant word over everyone on the big screen, with the small sign over it; and what everybody there is doing
    word = lambda pg=None: P.said(pg or t.tv)
    line = lambda: t.tv.locator(".tvlb-line").inner_text() if t.tv.locator(".tvlb-line").count() else ""
    doing = lambda pose: sum(1 for p in P.poses(t.tv).values() if p == pose)
    t.start("limbo")
    ok(t.wait_phase("ready"), "limbo: the bar's up")
    ok(until(lambda: t.tv.locator(".lbs.is-up").count() == 1, 20000), "limbo: the stage is drawn, from edge to edge")
    t.tv.wait_for_timeout(900)
    ok(len(P.poses(t.tv)) == 3, "limbo: the three players on it (the watcher isn't one)")
    shot(t.screens, "lb-01-ready")
    # a host who just watches keeps the phone screen (the host's buttons), but has nothing to lean with
    host = t.host
    sensing = lambda: host.locator(".lb button", has_text=re.compile(L("感应", "motion sensing"))).count()
    ok(sensing() == 1, "limbo: a player has the motion sensing button")
    host.locator(".table-btn").click()
    host.wait_for_timeout(500)
    host.locator(".ts-tv", has_text=re.compile("投到电视|Put it on a TV")).click(); host.locator(".cast-phone", has_text=re.compile("我的手机|My phone")).click()
    ok(until(lambda: any(x["id"] == me(host) and x.get("watch") for x in room(host)["seats"])), "limbo: the host just watches now")
    host.keyboard.press("Escape")
    host.wait_for_timeout(600)
    ok(host.locator(".lb").count() == 1 and host.locator(".watch-strip").count() == 1, "limbo: a watching host keeps the phone screen, for the host's buttons")
    start = host.get_by_role("button", name=L("开始", "Start"), exact=True)
    ok(sensing() == 0 and start.count() == 1 and start.is_disabled(), "limbo: ...with no motion sensing to turn on, and no start before two phones can measure")
    shot([host], "lb-01b-host-watching")
    host.locator(".watch-strip .btn").click()
    ok(until(lambda: not any(x["id"] == me(host) and x.get("watch") for x in room(host)["seats"])), "limbo: and plays again")
    ok(until(lambda: sensing() == 1 and len(view(t.tv)["alive"]) == 3), "limbo: three players again, the host's button back")
    steve, mia, lin = t.players
    # the phone is the judge: a phone that can't measure would only watch
    for pg in t.players:
        P.fake_sensor(pg)
        pg.get_by_role("button", name=L("开启动作感应", "Turn on motion sensing")).click()
    ok(until(lambda: len(view(t.tv)["sensors"]) == 3), "limbo: three phones can measure")
    start.click()
    ok(t.wait_phase("go"), "limbo: bar one")
    ok(until(lambda: "20°" in word() and L("第 1 杆", "Bar 1") in word(), 3000), "limbo: how low it is, first")
    ok(t.tv.locator(".tvlb .lbs-word.is-gel").count() == 1, "limbo: in the game's gel, the evening down behind it")
    ok(until(lambda: L("往后仰", "Lean back") in line(), 6000), "limbo: and what it asks")
    ok(until(lambda: t.tv.locator(".tvlb-count").count() == 1 and t.tv.locator(".tvlb-count").inner_text().strip() in ("1", "2", "3"), 8000), "limbo: the count in, as on the phones")
    shot([t.tv], "lb-02-count")
    ok(until(lambda: doing("lean") == 3, 8000), "limbo: everyone leaning")
    # (first of all: the bar is open for fifteen seconds, and looking at everything else takes seven pages longer than that some days)
    for pg in (steve, mia):
        lean(pg, view(t.tv)["angle"] + 4)
    lit = "() => getComputedStyle(document.querySelector('.tvlb .lbs-word.is-moon .lbs-letters')).color"
    ok(until(lambda: t.tv.locator(".tvlb .lbs-word.is-moon").count() == 1 and "20°" in word(), 3000), "limbo: the bar's angle over the evening, up again")
    t.tv.wait_for_timeout(400)
    ok(t.tv.evaluate(lit) not in ("rgb(0, 0, 0)", "black"), "limbo: in white")
    fresh_tv(t, ".tvlb .lbs-word.is-moon .lbs-letters", "color", t.tv.evaluate(lit), "limbo")
    shot(t.screens, "lb-03-go")
    clear_stamps(t.players, wait=False)
    ok(steve.get_by_role("button", name=L("我过了", "I made it")).count() == 0, "limbo: the phones measure, nothing to tap")
    # (seven pages draw their own stage in software here: they take their time)
    ok(until(lambda: len(view(t.tv)["passed"]) == 2 and (doing("pass") == 2 or view(t.tv)["phase"] != "go"), 12000), "limbo: who's made it, as they make it")
    ok(t.wait_phase("result", 20000), "limbo: Lin stays upright, time's up: the bar's done")
    ok(until(lambda: t.tv.locator(".tvlb-how.is-out").count() == 1 and NAMES[2] in word(), 6000), "limbo: who didn't make it")
    ok(doing("fail") == 1, "limbo: ...sitting down under the bar")
    t.tv.wait_for_timeout(800)
    shot(t.screens, "lb-04-result")
    clear_stamps(t.players)
    ok(until(lambda: "30°" in word(), 12000), "limbo: the next bar comes down")
    ok(until(lambda: view(t.tv)["phase"] == "go" and view(t.tv)["level"] == 1, 12000), "limbo: and starts by itself")
    lean(mia, 0)
    ok(until(lambda: steve.locator(".lb .gauge").count() == 1, 8000), "limbo: bar two")
    clear_stamps(t.players, wait=False)
    lean(steve, view(t.tv)["angle"] + 4)
    # (on a slow machine a phone that draws in software reads its sensor late: the bar is open for fifteen seconds)
    ok(until(lambda: me(steve) in view(t.tv)["passed"], 13000), "limbo: Steve leans under it")
    ok(t.wait_phase("end", 20000), "limbo: Mia stays upright, time's up: one left under the bar")
    clear_stamps(t.players)
    ok(until(lambda: t.tv.locator(".tvlb-champ").count() == 1 and NAMES[0] in word(), 12000) and until(lambda: doing("champ") == 1, 6000), "limbo: Steve is crowned")
    # (seven pages draw in software here: a rocket on its way up will do)
    ok(until(lambda: t.tv.evaluate("() => window.__limbo3d.stars") > 0, 8000, 40), "limbo: with fireworks over him")
    t.tv.wait_for_timeout(1200)
    shot(t.screens, "lb-05-end")
    # blind lean: the phones measure, and nobody's angle shows until the round is over
    tap(t.host.get_by_role("button", name=L("再来一局", "Play again")), 12000)
    ok(t.wait_phase("ready"), "limbo: again")
    P.limbo_mode(t.host, L("盲仰", "Blind lean"))
    ok(until(lambda: view(t.tv)["mode"] == "blind"), "limbo: blind lean")
    for g in t.players:
        wobble(g)
    ok(len(view(t.host)["sensors"]) == 3 and sensing() == 0, "limbo: every phone still measures, nothing to turn on again")
    t.tv.wait_for_timeout(700)
    shot([t.tv], "lb-06-blind-ready")
    start.click()
    ok(until(lambda: view(t.tv)["phase"] == "go" and L("凭感觉", "by feel") in line(), 9000), "limbo blind: lean by feel")
    ok(until(lambda: steve.locator(".lb-blind-target").count() == 1, 12000), "limbo blind: the count-in is over")
    target = view(t.tv)["angle"]
    lean(steve, target - 1)
    lean(mia, target + 4 if target + 4 <= 85 else target - 4)
    ok(until(lambda: len(view(t.tv)["locked"]) == 2, 6000), "limbo blind: two locked")
    ok(until(lambda: t.tv.locator(".tvlb-locked .avatar").count() == 2, 3000), "limbo blind: who has locked (not at what)")
    no_secrets(t, [f"{target - 1}°"], "limbo blind: no angle before the round's over")
    shot([t.tv, t.watcher], "lb-07-blind-go")
    lean(lin, target + 15 if target + 15 <= 85 else target - 15)
    ok(until(lambda: view(t.tv)["phase"] == "result", 6000), "limbo blind: all locked")
    for g in t.players:
        wobble(g)  # (straight away: round two opens by itself, and a phone still held still would lock it)
    ok(until(lambda: t.tv.locator(".tvlb-how.is-out").count() == 1 and NAMES[2] in word() and t.tv.locator(".tvlb-locks li").count() == 4, 3000), "limbo blind: furthest off is out, everyone's angle against the target")
    t.tv.wait_for_timeout(800)
    shot(t.screens, "lb-08-blind-result")
    clear_stamps(t.players)
    ok(until(lambda: view(t.tv)["phase"] == "go" and view(t.tv)["level"] == 1, 12000), "limbo blind: round two by itself")
    ok(until(lambda: L("凭感觉", "by feel") in line(), 9000) and until(lambda: steve.locator(".lb-blind-target").count() == 1, 9000), "limbo blind: lean again")
    target = view(t.tv)["angle"]
    lean(steve, target)
    lean(mia, target + 12 if target + 12 <= 85 else target - 12)
    ok(until(lambda: view(t.tv)["phase"] == "end", 12000), "limbo blind: decided")
    clear_stamps(t.players)
    # (locked while the reading was still settling, it can be a degree short)
    close = lambda: re.search(r"正好|[少多] 1°|spot on|\(1° ", line())
    ok(until(lambda: t.tv.locator(".tvlb-champ").count() == 1 and str(target) in line() and close(), 5000), f"limbo blind: the best feel, and how close ({line()})")
    t.tv.wait_for_timeout(1200)
    shot(t.screens, "lb-09-blind-end")
    t.end()


# ------------------------------------------------------------------ main

TESTS = {"superlatives": t_superlatives, "undercover": t_undercover, "tune": t_tune, "drama": t_drama, "truth": t_truth, "wheel": t_wheel, "dice": t_dice, "rogue": t_rogue, "king": t_king, "prompts": t_prompts, "postit": t_postit, "freeze": t_freeze, "euchre": t_euchre, "draw": t_draw, "limbo": t_limbo, "punchline": t_punchline, "trip": t_trip}


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        # (the shared table only when one of its games is asked for)
        table_tests = [name for name in TESTS if not GAMES or name in GAMES]
        t = Table(browser) if table_tests else None
        for name in table_tests:
            fn = TESTS[name]
            print(f"--- {name}", flush=True)
            try:
                fn(t)
            except Exception as e:
                ok(False, f"{name} crashed: {e}")
                shot(t.screens + t.players[:1], f"crash-{name}")
                try:
                    if view(t.host):
                        t.end()
                except Exception:
                    pass
        if t:
            no_errors(t)
        for name, fn in (("call", t_call), ("ways", t_ways), ("dj", t_dj), ("hide", t_hide), ("trip-host", t_trip_host)):
            if GAMES and name not in GAMES:
                continue
            print(f"--- {name}", flush=True)
            try:
                fn(browser)
            except Exception as e:
                ok(False, f"{name} crashed: {e}")
        browser.close()
    print("\nwatch test:", "ALL PASS" if not P.fails else f"{len(P.fails)} FAILED: {P.fails}")
    sys.exit(1 if P.fails else 0)


if __name__ == "__main__":
    main()
