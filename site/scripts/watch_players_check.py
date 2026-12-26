"""Three players and a seat that just watches (the third seat, Cat), online, on the local servers.

The games are the players': on every player's phone the bottle's ring, the lists to pick or vote
from, the score lists, the rosters and the counts leave the watcher out, and the watcher's own phone
shows the big screen's view of the game (tv/Watch.tsx), with nothing to play with. 真心话大冒险 is
played for real: on every phone the bottle stops on the player the server chose, and every spin
counts (nobody has to spin again).

usage: python3 scripts/watch_players_check.py [base_url] [game ...]
games: truth superlatives prompts king draw freeze postit tune euchre rogue undercover
Needs the rooms server and the site running (HANDOFF.md, "Run the site locally"). Screenshots
(390x844) go to $SHOTS (default: watch-players in the system's temp folder).
"""
import os, re, sys, tempfile, time
from playwright.sync_api import sync_playwright
import king_moves as K
import party_test as T
import truth_play as TD

ONLY = [a for a in sys.argv[1:] if not a.startswith("http")]
OUT = os.environ.get("SHOTS", os.path.join(tempfile.gettempdir(), "watch-players"))
os.makedirs(OUT, exist_ok=True)
SPINS = int(os.environ.get("SPINS", "8"))
ok, until, view, room, me, by_pid = T.ok, T.until, T.view, T.room, T.me, T.by_pid
NAMES = ["Amy", "Ben", "Cat", "Dan"]
WATCHER = "Cat"
PLAYERS = [n for n in NAMES if n != WATCHER]


def shot(pg, tag):
    pg.screenshot(path=os.path.join(OUT, f"{tag}-{pg._name}.png"))


def texts(pg, sel):
    return pg.evaluate("(sel) => [...document.querySelectorAll(sel)].map((e) => e.textContent.trim())", sel)


def without_watcher(rows):
    return not any(WATCHER in r for r in rows)


def players_of(everyone, watcher):
    return [g for g in everyone if g is not watcher]


def mirrors(watcher, tag):
    """The watcher's phone shows the big screen's view of the game (the server takes no move from it: engine.test.ts)."""
    ok(until(lambda: watcher.locator(".watch .watch-canvas").count() == 1, 8000), f"{tag} the watcher's phone shows the big screen's view")
    ok(watcher.locator(".watch-note").count() == 1, f"{tag} ...and says so")


def watching(pg, on):
    """This phone's own seat just watches (or plays again): from the table sheet to 投到电视."""
    pg.locator(".table-btn").click()
    pg.wait_for_timeout(400)
    pg.locator(".ts-tv", has_text=re.compile("投到电视|Put it on a TV")).click()  # (in the lobby 放烟花 is a row like it, above)
    btn = pg.locator(".cast-phone", has_text=re.compile("我的手机|My phone"))
    if (btn.get_attribute("aria-pressed") == "true") != on:
        btn.click()
    mine = lambda: next(s for s in room(pg)["seats"] if s["id"] == me(pg))
    ok(until(lambda: bool(mine().get("watch")) == on), f"{pg._name} {'just watches' if on else 'plays again'}")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(400)


def end_game(host, everyone):
    # (a penalty stamp can land a moment after the reveal, over the buttons: clear it and try again)
    for _ in range(5):
        T.clear_stamps(everyone)
        try:
            host.locator(".table-btn").click(timeout=3000)
            host.wait_for_timeout(400)
            host.get_by_role("button", name="结束这局，回到选游戏").click(timeout=3000)
            break
        except Exception:
            host.keyboard.press("Escape")
            time.sleep(1.5)
    ok(all(until(lambda g=g: view(g) is None) for g in everyone), "back at the lobby on every phone")
    host.wait_for_timeout(400)


# ---------------------------------------------------------------- 真心话大冒险

def t_truth(host, everyone, watcher, names):
    T.start_game(host, everyone, "truth")
    players = players_of(everyone, watcher)
    mirrors(watcher, "[truth]")
    for g in players:
        ok(TD.seats(g) == PLAYERS, f"[truth] {g._name}: the ring is the three players {TD.seats(g)}")
    shot(host, "truth-ring")
    shot(watcher, "truth-ring")
    landed = []
    for r in range(SPINS):
        v = view(host)
        spinner = by_pid(everyone, v["spinner"])
        ok(spinner is not watcher, f"[truth] spin {r}: a player spins ({spinner._name})")
        TD.spin(spinner)
        ok(until(lambda: view(host)["phase"] == "choose", 4000), f"[truth] spin {r}: the spin counts (no spinning again)")
        v = view(host)
        chosen = names.get(v["chosen"])
        landed.append(chosen)
        ok(chosen in PLAYERS, f"[truth] spin {r}: the server chose a player ({chosen})")
        until(lambda: all(g.locator(".td-picks").count() for g in players), 12000)
        time.sleep(0.5)
        for g in players:
            ring = TD.seats(g)
            slot = TD.points_at(g, len(ring))
            at = ring[slot] if slot is not None and slot < len(ring) else None
            ok(at == chosen, f"[truth] spin {r}: on {g._name}'s phone the bottle stops on {at}, the server chose {chosen}")
        if r == 0:
            shot(watcher, "truth-landed")
            shot(spinner, "truth-landed")
        picked = by_pid(everyone, v["chosen"])
        TD.pick(picked, "truth")
        ok(len(TD.words(picked)) > 3, f"[truth] spin {r}: {picked._name} gets a truth")
        TD.done(picked)
        ok(until(lambda: view(host)["phase"] == "spin", 4000), f"[truth] spin {r}: on to {picked._name}'s spin")
    print(f"  the bottle stopped on: {landed}")
    end_game(host, everyone)


# ---------------------------------------------------------------- lists, counts and the watcher's own phone

def t_superlatives(host, everyone, watcher, names):
    T.start_game(host, everyone, "superlatives")
    host.get_by_role("button", name="开始颁奖").click()
    ok(until(lambda: view(host)["phase"] == "vote"), "[superlatives] the host started the awards")
    time.sleep(1.2)
    mirrors(watcher, "[superlatives]")
    for g in players_of(everyone, watcher):
        stage = texts(g, ".aw-star .aw-name")
        ok(len(stage) == 3 and without_watcher(stage), f"[superlatives] {g._name}: the three players on the stage {stage}")
        ok(g.locator(".aw-star:not([disabled])").count() == 2, f"[superlatives] {g._name}: two of them to vote for")
    shot(host, "superlatives-ballot")
    shot(watcher, "superlatives-ballot")
    for g in everyone:
        if g is not watcher:
            g.locator(".aw-star", has_text="Ben" if g._name == "Amy" else "Amy").click()
            time.sleep(0.3)
    ok(until(lambda: view(host)["phase"] == "open"), "[superlatives] on to the envelope once the three players voted")
    opener = by_pid(everyone, view(host)["opener"])
    ok(opener is not None and opener is not watcher, f"[superlatives] one of the players presents it, not the watcher ({opener and opener._name})")
    time.sleep(1.0)
    opener.locator(".aw-foot .btn", has_text="拆开").click()
    ok(until(lambda: view(host)["phase"] == "reveal"), "[superlatives] opened")
    time.sleep(1.5)
    ok(without_watcher(texts(host, ".aw-back-name")), "[superlatives] the watcher isn't in the front row either")
    shot(watcher, "superlatives-reveal")
    end_game(host, everyone)


def t_prompts(host, everyone, watcher, names):
    T.start_game(host, everyone, "prompts")
    host.get_by_role("button", name="谁最有可能").click()
    until(lambda: view(host)["mode"] == "likely")
    by_pid(everyone, view(host)["reader"]).get_by_role("button", name="抽一张").click()
    ok(until(lambda: view(host)["phase"] == "answer"), "[likely] a card is up")
    time.sleep(0.8)
    mirrors(watcher, "[likely]")
    for g in players_of(everyone, watcher):
        count = g.locator(".answer-head .hint").inner_text().strip()
        ok(count == "0/3 人好了", f"[likely] {g._name}: {count}")
        chips = texts(g, ".picker .chip")
        ok(len(chips) == 3 and without_watcher(chips), f"[likely] {g._name}: votes among the three players {chips}")
    shot(host, "likely-vote")
    shot(watcher, "likely-vote")
    for g in everyone:
        if g is not watcher:
            g.locator(".picker .chip", has_text="Ben" if g._name == "Amy" else "Amy").click()
            time.sleep(0.3)
    ok(until(lambda: view(host)["phase"] == "reveal"), "[likely] revealed once the three players voted")
    end_game(host, everyone)


def t_king(host, everyone, watcher, names):
    T.start_game(host, everyone, "king")
    v = view(host)
    ok(v["count"] == 3 and v["slips"] == 4 and me(watcher) not in v["inRound"], f"[king] three play, none for the watcher ({v['count']})")
    mirrors(watcher, "[king]")
    shot(watcher, "king-deal")
    ok(watcher.get_by_role("button", name=K.PULL).count() == 0, "[king] nothing to pull on the watcher's phone")
    players = [g for g in everyone if g is not watcher]
    for g in players:
        K.pull(g)
    for g in players:
        K.got(g)
        time.sleep(0.2)
    ok(until(lambda: view(host)["phase"] == "crown"), "[king] crowned when the three players are ready")
    king = by_pid(everyone, view(host)["king"])
    K.order(king)
    ok(until(lambda: view(host)["phase"] == "command"), "[king] the order is out")
    ok(me(watcher) not in [c["id"] for c in view(host)["called"]], "[king] the watcher's never called")
    until(lambda: king.get_by_role("button", name=K.REFUSED).count() == 1, 25000)
    king.get_by_role("button", name=K.REFUSED).click()
    time.sleep(0.5)
    rows = texts(king, ".kg-judge li")
    ok(len(rows) == len(set(c["id"] for c in view(host)["called"])) and without_watcher(rows), f"[king] who refused: the ones called {rows}")
    shot(king, "king-refuse")
    end_game(host, everyone)


def say(pg, text):
    """Type a guess. Past halfway the pieces to tap are up instead of the field: their last key brings it back."""
    if pg.locator(".dg-guess input").count() == 0:
        pg.locator(".dg-tile.is-key").last.click()
    pg.locator(".dg-guess input").fill(text)
    pg.locator(".dg-guess input").press("Enter")


def t_draw(host, everyone, watcher, names):
    T.start_game(host, everyone, "draw")
    drawer = by_pid(everyone, view(host)["drawer"])
    ok(drawer is not watcher, f"[draw] a player draws ({drawer._name})")
    drawer.locator(".draw-choice").first.click()
    ok(until(lambda: view(host)["phase"] == "draw"), "[draw] drawing")
    time.sleep(0.8)
    word = view(drawer)["word"]["zh"]
    mirrors(watcher, "[draw]")
    shot(watcher, "draw-drawing")
    for g in everyone:
        if g is watcher or g is drawer:
            continue
        ok(g.locator(".dg-guess").count() == 1, f"[draw] {g._name} has a guess box")
        say(g, word)
        time.sleep(0.4)
    ok(until(lambda: view(host)["phase"] == "result"), "[draw] both players guessed it")
    ok(until(lambda: host.locator(".dg[data-phase=result]").count() == 1, 9000), "[draw] the sign is lit")
    for g in players_of(everyone, watcher):
        rows = texts(g, ".dg-people li")
        ok(len(rows) == 3 and without_watcher(rows), f"[draw] {g._name}: the scores are the three players' {rows}")
    shot(host, "draw-scores")
    shot(watcher, "draw-scores")
    end_game(host, everyone)


def t_freeze(host, everyone, watcher, names):
    T.start_game(host, everyone, "freeze")
    time.sleep(0.6)
    mirrors(watcher, "[freeze]")
    for g in players_of(everyone, watcher):
        rows = texts(g, ".fz-names .fz-tag")
        ok(len(rows) == 3 and without_watcher(rows), f"[freeze] {g._name}: the dancers are the three players {rows}")
    ok(host.locator(".fz button", has_text="拿起手机").count() == 1, "[freeze] a player has their phone to pick up (motion sensing)")
    shot(host, "freeze-ready")
    shot(watcher, "freeze-ready")
    host.get_by_role("button", name="放音乐").click()
    ok(until(lambda: view(host)["phase"] == "dance"), "[freeze] dancing")
    time.sleep(0.8)
    shot(watcher, "freeze-dance")
    end_game(host, everyone)


def t_postit(host, everyone, watcher, names):
    T.start_game(host, everyone, "postit")
    # (the host's own first: then "don't wait for the rest" is there)
    host.get_by_role("button", name="随机来一个").click()
    host.get_by_role("button", name="不等了，没写的随机").click()
    ok(until(lambda: view(host)["phase"] == "play"), "[post-it] playing")
    time.sleep(0.8)
    order = view(host)["order"]
    ok(len(order) == 3 and me(watcher) not in order, f"[post-it] notes for the three players only ({[names.get(x) for x in order]})")
    asker = by_pid(everyone, view(host)["turn"])
    asker.locator(".pi-card").first.click()
    # (a phone that only watches shows the big screen's view of the game, where the question is .tvp-question)
    mirrors(watcher, "[post-it]")
    ok(until(lambda: watcher.locator(".tvp-question").count()), "[post-it] the watcher's screen hears the question")
    others = [g for g in everyone if g is not watcher and g is not asker]
    ok(all(g.locator(".pi-answer").count() == 3 for g in others), "[post-it] the other two players answer")
    shot(watcher, "postit-play")
    shot(others[0], "postit-play")
    end_game(host, everyone)


def t_tune(host, everyone, watcher, names):
    T.start_game(host, everyone, "tune")
    host.wait_for_selector(".crate-all")
    host.locator(".crate-all").click()
    host.locator(".crate-grid button", has_text="八音盒").click()
    until(lambda: view(host)["mode"] == "melody")
    host.wait_for_timeout(900)
    host.locator(".game-setup").click()
    host.get_by_role("button", name=re.compile("^抢答$")).click()
    host.get_by_role("button", name="好了", exact=True).click()
    until(lambda: not view(host)["quiz"])
    host.wait_for_timeout(400)
    host.locator(".nt-acts .btn-primary").click()
    ok(until(lambda: view(host)["phase"] == "listen"), "[tune] a tune is playing")
    ok(until(lambda: all(g.locator(".bz.is-live .bz-pad").count() == 1 for g in everyone if g is not watcher), 12000), "[tune] every player has a buzzer")
    mirrors(watcher, "[tune]")
    ok(watcher.locator(".bz-pad").count() == 0, "[tune] whoever's only watching has none")
    shot(watcher, "tune-listen")
    shot(host, "tune-listen")
    end_game(host, everyone)


def t_euchre(host, everyone, watcher, names):
    T.start_game(host, everyone, "euchre")
    time.sleep(0.6)
    seated = [s["pid"] for s in view(host)["seats"] if s["pid"]]
    ok(len(seated) == 3 and me(watcher) not in seated, f"[euchre] the three players sit, a computer has the fourth seat ({[names.get(x) for x in seated]})")
    mirrors(watcher, "[euchre]")
    ok(all(g.locator(".eu-sit").count() >= 1 for g in everyone if g is not watcher), "[euchre] a player can move to it")
    shot(watcher, "euchre-setup")
    shot(host, "euchre-setup")
    end_game(host, everyone)


def t_rogue(host, everyone, watcher, names):
    T.start_game(host, everyone, "rogue")
    time.sleep(0.6)
    mirrors(watcher, "[rogue]")
    ok(all(g.locator(".rgt-body").count() == len(everyone) - 1 for g in everyone), "[rogue] every player sits at the table, the watcher doesn't")
    shot(watcher, "rogue")
    end_game(host, everyone)


def t_undercover(host, everyone, watcher, names):
    # it takes four players: Cat plays to start it, then sits down to watch before the deal
    watching(watcher, False)
    T.start_game(host, everyone, "undercover")
    line = lambda: host.locator(".game-setup-says").inner_text()
    ok(until(lambda: "4 人" in line()), f"[undercover] four playing ({line()[:12]})")
    ok(until(lambda: host.locator(".uc-p").count() == 4), "[undercover] and four round the table")
    watching(watcher, True)
    ok(until(lambda: "3 人" in line()), f"[undercover] the watcher isn't counted ({line()[:12]})")
    ok(until(lambda: host.locator(".uc-p").count() == 3), "[undercover] nor at the table")
    ok(host.get_by_role("button", name="发词").is_disabled(), "[undercover] three players can't be dealt in")
    shot(host, "undercover-setup")
    end_game(host, everyone)


with sync_playwright() as p:
    browser = p.chromium.launch()
    host, guests, code = T.seat_table(browser, NAMES)
    everyone = [host] + guests
    watcher = everyone[NAMES.index(WATCHER)]
    watching(watcher, True)
    names = {s["id"]: s["name"] for s in room(host)["seats"]}
    for gid in ["truth", "superlatives", "prompts", "king", "draw", "freeze", "postit", "tune", "euchre", "rogue", "undercover"]:
        if ONLY and gid not in ONLY:
            continue
        print(f"--- {gid}", flush=True)
        try:
            globals()[f"t_{gid}"](host, everyone, watcher, names)
        except Exception as e:
            ok(False, f"[{gid}] crashed: {str(e).splitlines()[0][:200]}")
            for g in everyone:
                shot(g, f"crash-{gid}")
            try:
                end_game(host, everyone)
            except Exception:
                pass
    T.errors(everyone)
    browser.close()

print(f"screenshots: {OUT}")
print("FAILED:\n  " + "\n  ".join(T.fails) if T.fails else "watch players check passed")
sys.exit(1 if T.fails else 0)
