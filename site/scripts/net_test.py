"""Online tables: four phones (browser contexts) at one table against a local room server.

usage: python3 scripts/net_test.py [base_url] [game ...]
games: rogue truth undercover draw king prompts dice wheel lobby next lifecycle
"""
import json, os, re, sys, time
from playwright.sync_api import sync_playwright

import king_moves as K
import slow
import truth_play as TD

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173/")
ONLY = [a for a in sys.argv[1:] if not a.startswith("http")]
OUT = os.environ.get("SHOTS", "/tmp/claude-0/-home-claude/9e141460-a70a-5df4-ae5a-70d27259d966/scratchpad/net")
os.makedirs(OUT, exist_ok=True)
ORDER = ["truth", "rogue", "trip", "superlatives", "king", "drama", "postit", "limbo", "prompts", "euchre", "dice", "freeze", "wheel", "undercover", "tune", "punchline", "draw", "dj", "hide", "lastcard", "straightface", "dance", "hangon", "passphrase", "spill", "crack", "topoff", "saynext", "shot", "strike"]
GAME_INDEX = {g: i for i, g in enumerate(ORDER)}

fails = []
def ok(cond, msg):
    print(("ok   " if cond else "FAIL ") + msg, flush=True)
    if not cond:
        fails.append(msg)

def phone(browser, name, lang="zh"):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
    pg = ctx.new_page()
    slow.ease(pg)
    pg.add_init_script(
        "sessionStorage.setItem('lazysusan.entered','1');"
        "if(!localStorage.getItem('lazysusan.settings.v1')) localStorage.setItem('lazysusan.settings.v1', JSON.stringify({lang:'%s',sound:false,music:false,customPenalty:'',players:[]}));" % lang
    )
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    # (the home page's table spins and buzzes before anyone's touched the page: the browser says no, and that's fine)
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

def by_pid(pages, pid):
    for g in pages:
        if me(g) == pid:
            return g
    return None


def pull_deck(pg):
    """流氓十三张 draws by pulling the top card down and letting go (a tap only nudges it)."""
    b = pg.locator(".rgd-top").bounding_box()
    x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
    pg.mouse.move(x, y)
    pg.mouse.down()
    for i in range(1, 9):
        pg.mouse.move(x, y + 15 * i)
    pg.mouse.up()

def stamps_up(pages):
    return any(g.locator(".stamp-layer").count() for g in pages)

def clear_stamps(pages, wait=True):
    """Penalized phones say they drank; watchers' stamps go by themselves (or get a tap)."""
    if wait:
        time.sleep(0.4)
    for _ in range(12):
        busy = False
        for g in pages:
            if g.locator(".stamp-layer").count() == 0:
                continue
            busy = True
            drank = g.locator(".stamp-layer button", has_text="我喝了")
            cont = g.locator(".stamp-layer button", has_text="继续")
            try:
                if drank.count():
                    drank.first.click(timeout=1500)
                elif cont.count():
                    cont.first.click(timeout=1500)
            except Exception:
                pass
        if not busy:
            return
        time.sleep(0.5)

def seat_table(browser, names):
    host = phone(browser, names[0])
    host.goto(BASE, wait_until="networkidle")
    host.wait_for_timeout(500)
    # (the bar's 入座, a table of your own; the phone's own name goes with it)
    host.evaluate("n => localStorage.setItem('lazysusan.name', n)", names[0])
    host.locator(".dock-join").click()
    host.locator(".way.is-own").click()
    host.locator(".join-open").click()
    host.wait_for_url(re.compile(r"/t/[A-Z0-9]{4}"), timeout=5000)
    code = re.search(r"/t/([A-Z0-9]{4})", host.url).group(1)
    ok(until(lambda: room(host)) is not None, f"host opened table {code}")
    guests = []
    for n in names[1:]:
        g = phone(browser, n)
        g.goto(BASE + f"#/r/{code}", wait_until="networkidle")
        g.wait_for_timeout(300)
        g.locator(".join-card input").fill(n)
        g.locator(".join-card button[type=submit]").click()
        guests.append(g)
    for g in guests:
        until(lambda: room(g))
    ok(until(lambda: len(room(host)["seats"]) == len(names)), f"{len(names)} seated")
    host.wait_for_timeout(500)
    return host, guests, code

def start_game(host, everyone, gid):
    # tap the game's tile, pick it on its card (the host's pick shows on every phone), then start it
    if room(host)["front"] != GAME_INDEX[gid]:
        host.locator(f'.lobby [data-tile="{GAME_INDEX[gid]}"]').click()
        host.locator(".dish-do .btn-primary").click()  # 就玩这个, on its card
        until(lambda: room(host)["front"] == GAME_INDEX[gid])
        host.wait_for_timeout(300)
    host.locator(".lobby-actions .btn-primary").click()
    ok(all(until(lambda g=g: (view(g) or {}).get("id") == gid) for g in everyone), f"[{gid}] every phone is in the game")
    host.wait_for_timeout(700)

def end_game(host, everyone):
    clear_stamps(everyone)
    host.locator(".table-btn").click()
    host.wait_for_timeout(500)
    host.get_by_role("button", name="结束这局，回到选游戏").click()
    ok(all(until(lambda g=g: view(g) is None) for g in everyone), "back at the lobby on every phone")
    host.wait_for_timeout(500)

# ---------------------------------------------------------------- games

def t_dice(host, everyone):
    start_game(host, everyone, "dice")
    shot(host, "dice-start")
    for r in range(3):
        v = view(host)
        turn = by_pid(everyone, v["turn"])
        turn.get_by_role("button", name="掷骰子").last.click()
        time.sleep(1.6)
        sums = [g.locator(".dice-sum").inner_text() if g.locator(".dice-sum").count() else "-" for g in everyone]
        v = view(host)
        if v["phase"] == "assign":
            ok(True, f"[dice] snake eyes on roll {r}")
            turn.locator(".picker .chip").nth(1).click()
            time.sleep(1)
        else:
            ok(len(set(sums)) == 1 and sums[0] == str(sum(v["dice"])), f"[dice] roll {r}: every phone shows {sums}")
        if r == 0:
            shot(everyone[1], "dice-result")
        if stamps_up(everyone):
            shot(turn, f"dice-stamp{r}")
        clear_stamps(everyone)
        turn.get_by_role("button", name="下一个").first.click()
        time.sleep(0.5)
    end_game(host, everyone)

def t_truth(host, everyone):
    start_game(host, everyone, "truth")
    shot(everyone[2], "truth-start")
    for r in range(2):
        v = view(host)
        spinner = by_pid(everyone, v["spinner"])
        TD.spin(spinner)
        time.sleep(0.8)
        shot(everyone[3], f"truth-spinning{r}")
        until(lambda: all(g.locator(".td-picks").count() for g in everyone), 12000)
        time.sleep(0.6)
        v = view(host)
        # (every phone has whoever holds it at the bottom: the same person, not the same direction)
        at = {TD.seats(g)[TD.points_at(g)] for g in everyone}
        ok(len(at) == 1, f"[truth] the bottle points at the same person on every phone {at}")
        chosen = by_pid(everyone, v["chosen"])
        ok(TD.may_pick(chosen), f"[truth] only the chosen phone gets the choice ({chosen._name})")
        others_have = [g._name for g in everyone if g is not chosen and TD.may_pick(g)]
        ok(not others_have, f"[truth] nobody else can choose {others_have}")
        shot(chosen, f"truth-choose{r}")
        TD.pick(chosen, "truth" if r == 0 else "dare")
        for g in everyone:
            TD.landed(g)
        texts = {TD.words(g) for g in everyone}
        ok(len(texts) == 1, f"[truth] same card on every phone")
        shot(chosen, f"truth-card{r}")
        if r == 0:
            TD.done(chosen)
        else:
            TD.refuse(chosen)
            ok(until(lambda: chosen.locator(".stamp-layer").count()), "[truth] passing stamps the chooser")
            shot(chosen, "truth-pass-stamp")
            shot(host if host is not chosen else everyone[1], "truth-pass-stamp-watch")
            clear_stamps(everyone)
        time.sleep(0.6)
    end_game(host, everyone)

def t_undercover(host, everyone):
    from undercover_net_check import held_word, hold, vote  # (a card is held to be read; a vote is a tap and a button)
    start_game(host, everyone, "undercover")
    shot(everyone[1], "uc-setup")
    host.get_by_role("button", name="发词").click()
    ok(until(lambda: view(host)["phase"] == "word"), "[undercover] the words are dealt")
    time.sleep(0.8)
    # letting go of the card tells the table you've seen it
    words = {g._name: hold(g, during=lambda g=g: held_word(g)) for g in everyone}
    distinct = set(words.values())
    ok(len(distinct) == 2, f"[undercover] two different words dealt {words}")
    counts = {w: list(words.values()).count(w) for w in distinct}
    ok(sorted(counts.values()) == [1, 3], f"[undercover] one undercover, three civilians {counts}")
    uc_word = min(counts, key=counts.get)
    uc_phone = next(g for g in everyone if words[g._name] == uc_word)
    ok(until(lambda: view(host)["phase"] == "talk"), "[undercover] everyone has seen their word: talk starts")
    for i in range(4):
        v = view(host)
        if v["phase"] != "talk":
            break
        sp = by_pid(everyone, v["order"][v["speaker"]])
        sp.locator(".uc-form input").fill(f"第{i+1}个人的描述")
        if i == 1:
            shot(sp, "uc-talk")
        sp.locator(".uc-form button[type=submit]").click()
        until(lambda: view(host)["phase"] != "talk" or view(host)["speaker"] > i)
    ok(until(lambda: view(host)["phase"] == "vote"), "[undercover] vote phase")
    time.sleep(0.8)
    shot(everyone[0], "uc-vote")
    target = me(uc_phone)
    for g in everyone:
        vote(g, uc_phone._name if g is not uc_phone else next(x for x in everyone if x is not g)._name)
    ok(until(lambda: view(host)["phase"] == "reveal"), "[undercover] all voted: reveal")
    out = view(host)["out"]
    ok(out and out["pid"] == target and out["role"] == "uc", f"[undercover] the undercover is out {out}")
    # the threads fly over, the lamp goes out, the lamp comes on: then the host can go on
    b = host.get_by_role("button", name="看结案")
    ok(until(lambda: b.count() > 0, 15000), "[undercover] who they were, told")
    time.sleep(0.6)
    shot(everyone[3], "uc-reveal")
    b.click()
    ok(until(lambda: view(host)["phase"] == "end"), "[undercover] game over")
    time.sleep(1.2)
    shot(everyone[1], "uc-end")
    ok("平民赢了" in everyone[1].locator(".net-body").inner_text(), "[undercover] civilians win")
    until(lambda: uc_phone.locator(".stamp-layer").count() > 0, 9000)
    shot(uc_phone, "uc-end-stamp")
    clear_stamps(everyone)
    end_game(host, everyone)

def ink(pg):
    """How many lines are on this phone's wall (the light board says so while developing)."""
    return pg.evaluate("() => (window.__neon ? window.__neon.lines.length + (window.__neon.live ? 1 : 0) : -1)")

def say(pg, text):
    """Type a guess. Past halfway the pieces to tap are up instead of the field: their last key brings it back."""
    if pg.locator(".dg-guess input").count() == 0:
        pg.locator(".dg-tile.is-key").last.click()
    pg.locator(".dg-guess input").fill(text)
    pg.locator(".dg-guess input").press("Enter")

def t_draw(host, everyone):
    start_game(host, everyone, "draw")
    v = view(host)
    drawer = by_pid(everyone, v["drawer"])
    guessers = [g for g in everyone if g is not drawer]
    shot(guessers[0], "draw-pick-wait")
    ok(all(g.locator(".draw-choice").count() == 0 for g in guessers), "[draw] only the drawer sees the three words")
    drawer.locator(".draw-choice").first.click()
    ok(until(lambda: view(host)["phase"] == "draw"), "[draw] one tap on a word starts the round")
    word = " ".join(drawer.locator(".dg-peek.is-word").inner_text().split())  # (a long one is on two lines)
    ok(bool(word), f"[draw] drawer sees the word {word!r}")
    ok(all(g.locator(".dg-peek.is-word").count() == 0 for g in guessers), "[draw] guessers do not see the word")
    ok(all(not (view(g) or {}).get("word") for g in guessers), "[draw] the word never reaches a guesser's phone")
    box = drawer.locator(".dg-pad").bounding_box()
    cx, cy = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    drawer.mouse.move(cx - 70, cy - 30)
    drawer.mouse.down()
    for i in range(1, 16):
        drawer.mouse.move(cx - 70 + i * 9, cy - 30 + ((i % 4) - 2) * 12)
        drawer.wait_for_timeout(16)
    drawer.mouse.up()
    ok(until(lambda: all(ink(g) == 1 for g in guessers), 5000), f"[draw] the stroke shows up on every guesser's wall {[ink(g) for g in guessers]}")
    shot(drawer, "draw-drawer")
    shot(guessers[0], "draw-guesser")
    say(guessers[0], "完全不对")
    ok(until(lambda: "完全不对" in drawer.locator(".dg").inner_text()), "[draw] wrong guesses show on the drawer's phone")
    ok(until(lambda: "完全不对" in guessers[1].locator(".dg-people").inner_text(), 3000), "[draw] and over the guesser's head on everyone else's")
    say(guessers[1], word)
    ok(until(lambda: view(host)["solved"] == [me(guessers[1])]), "[draw] a right guess counts")
    ok(all(word not in g.locator(".dg").inner_text() for g in guessers[2:]), "[draw] what it was isn't shown to those still guessing")
    shot(guessers[2], "draw-after-correct")
    # the time is a button on the drawer's phone: tapped twice, the round is over. (Within 2.6 s, or the first is forgotten:
    # tapped in the page itself, a slow machine takes longer than that over one of Playwright's own)
    drawer.locator(".dg-clock").evaluate("(e) => (e.click(), setTimeout(() => e.click(), 400))")
    ok(until(lambda: view(host)["phase"] == "result"), "[draw] round over")
    ok(until(lambda: all(word in g.locator(".dg-answer").inner_text() for g in everyone), 9000), "[draw] now the word, on every phone")
    shot(guessers[0], "draw-result")
    v = view(host)
    ok(v["scores"].get(me(guessers[1]), 0) == 2 * v["d"] and v["scores"].get(me(drawer), 0) == v["d"], f"[draw] scores: the first to guess twice the word's points, the drawer once {v['scores']}")
    host.locator(".dg-rack .btn-primary").click()
    ok(until(lambda: view(host)["phase"] == "pick" and view(host)["drawer"] != me(drawer)), "[draw] next drawer")
    ok(until(lambda: all(ink(g) == 0 for g in everyone)), "[draw] walls wiped for the next round")
    end_game(host, everyone)
    pass_it_on(host, everyone)

def pass_it_on(host, everyone):
    """传画, 你画我猜's other way to play: everyone draws at once and hands it on (party/draw/pass)."""
    P = lambda g: (view(g) or {}).get("pass") or {}
    start_game(host, everyone, "draw")
    ok(until(lambda: host.locator(".dgp-way").count() == 1) and all(g.locator(".dgp-way").count() == 0 for g in everyone[1:]), "[pass] the host may choose the other way to play, and nobody else")
    host.locator(".dgp-way").click()
    ok(until(lambda: all(g.locator(".is-pass .draw-choice").count() == 3 for g in everyone), 15000), "[pass] three words on every phone")
    shot(everyone[1], "pass-word")
    for g in everyone:
        g.locator(".draw-choice").first.click()
    order = P(host)["order"]
    said = {}
    for step in range(4):
        what = "guess" if step % 2 else "draw"
        ok(until(lambda: P(host).get("phase") == what and P(host)["step"] == step, 20000), f"[pass] step {step + 1}: everyone {what}{"s" if what == "draw" else "es"}")
        if step == 2:
            # (each phone has the one thing it is to draw, of all that was just said)
            ok(all([x for x in said.values() if x in json.dumps(room(g), ensure_ascii=False)] == [said[order[order.index(me(g)) - 1]]] for g in everyone), "[pass] what was said reaches the next phone, and no other")
        for g in everyone:
            if what == "draw":
                g.wait_for_selector(".dg-pad", timeout=15000)
                g.wait_for_timeout(500)
                box = g.locator(".dg-pad").bounding_box()
                g.mouse.move(box["x"] + box["width"] * 0.3, box["y"] + box["height"] * 0.4)
                g.mouse.down()
                for i in range(1, 12):
                    g.mouse.move(box["x"] + box["width"] * (0.3 + i * 0.035), box["y"] + box["height"] * (0.4 + (i % 3) * 0.06))
                    g.wait_for_timeout(16)
                g.mouse.up()
                # (four phones one after another on a machine with too much to do: the time can be up first, and then
                # what is on the board goes on by itself)
                until(lambda: g.locator(".dgp-give:enabled").count() or P(host).get("phase") != what, 15000)
                if P(host).get("phase") == what:
                    g.locator(".dgp-give").click()
            else:
                g.wait_for_selector(".dgp-guess input", timeout=15000)
                said[me(g)] = f"没人猜到的{'甲乙丙丁戊己庚辛'[order.index(me(g))]}{step}"
                g.locator(".dgp-guess input").fill(said[me(g)])
                g.locator(".dgp-guess input").press("Enter")
        shot(everyone[1], f"pass-step{step}")
    ok(until(lambda: P(host).get("phase") == "show", 20000), "[pass] and then it is told")
    ok(until(lambda: all(g.locator(".dgp-ha").count() == 1 for g in everyone), 9000), "[pass] on every phone, with something to laugh with")
    until(lambda: len(P(host)["show"]["pages"]) >= 2, 9000)
    # (the laugh goes to the page that is up when it arrives: this one, or the one that comes just then)
    by = {P(host)["show"]["pages"][-1]["by"]}
    everyone[1].locator(".dgp-ha").click()
    everyone[1].wait_for_timeout(700)
    by.add(P(host)["show"]["pages"][-1]["by"])
    shot(everyone[2], "pass-told")
    for _ in range(60):
        if P(host).get("phase") != "show":
            break
        if host.locator(".dgp-on").count():
            host.locator(".dgp-on").click()
        host.wait_for_timeout(620)
    ok(P(host).get("phase") == "end" and len(P(host)["end"]["books"]) == len(everyone), "[pass] every book is told")
    ok(me(everyone[1]) in by or any(P(host)["end"]["laughs"].get(x, 0) >= 1 for x in by), "[pass] the laugh is theirs who made it")
    ok(until(lambda: all(g.locator(".st, .lap-end").count() >= 1 for g in everyone), 15000), "[pass] the drawings hang on the street")
    shot(everyone[0], "pass-end")
    end_game(host, everyone)

def t_king(host, everyone):
    start_game(host, everyone, "king")
    shot(everyone[1], "king-deal")
    for g in everyone:
        K.pull(g)
    tokens = {g._name: (view(g) or {}).get("myToken") for g in everyone}
    shot(everyone[2], "king-pulled")
    vals = [x for x in tokens.values() if x != "K"]
    # four play: a crown and four numbers, one of them the slip nobody looked at (the king's own)
    ok(list(tokens.values()).count("K") == 1 and len(set(vals)) == 3 and set(vals) <= {1, 2, 3, 4}, f"[king] one king and three different numbers of 1..4 {tokens}")
    for g in everyone:
        K.got(g)
        time.sleep(0.2)
    ok(until(lambda: view(host)["phase"] == "crown"), "[king] crowned when all are ready")
    king_pid = view(host)["king"]
    king = by_pid(everyone, king_pid)
    until(lambda: everyone[0].get_by_role("button", name=K.DRUM).count() == 1)
    K.drum(everyone[0])
    other = everyone[0] if everyone[0] is not king else everyone[1]
    ok(until(lambda: king.locator(".kg-offer").count() == 3, 25000), "[king] the king's phone has three orders to choose from")
    shot(other, "king-crown")
    shot(king, "king-crown-me")
    ok(other.locator(".kg-offers").count() == 0, "[king] and nobody else's has")
    want = K.order(king)
    ok(until(lambda: view(host)["phase"] == "command"), "[king] the order is out")
    ids = [c["id"] for c in view(host)["called"]]
    ok(len(ids) == want, f"[king] {want} called {view(host)['cmd']['nums']}")
    ok(until(lambda: other.locator(".kg-order .kg-who").count() == want, 20000), "[king] the lamps find them, by name")
    shot(king, "king-command")
    until(lambda: king.get_by_role("button", name=K.REFUSED).count() == 1, 12000)
    king.get_by_role("button", name=K.REFUSED).click()
    king.locator(".kg-judge .btn:not(.kg-revolt)").first.click()
    ok(until(lambda: stamps_up(everyone)), "[king] refusing earns a penalty")
    clear_stamps(everyone)
    ok(until(lambda: king.get_by_role("button", name=K.NEXT).count() == 1, 12000), "[king] the king sends them on")
    king.get_by_role("button", name=K.NEXT).last.click()
    ok(until(lambda: view(host)["phase"] == "deal" and view(host)["round"] == 2), "[king] next round dealt")
    end_game(host, everyone)

def t_prompts(host, everyone):
    start_game(host, everyone, "prompts")
    def answer_all(tap):
        """Everyone answers; on a card that names someone, that player has nothing to answer."""
        for g in everyone:
            tap(g)
            time.sleep(0.2)
    def deal():
        v = view(host)
        by_pid(everyone, v["next"] if v["phase"] == "reveal" else v["reader"]).locator(".pdn-foot .btn").first.click()
        return until(lambda: view(host)["phase"] == "answer")
    ok(deal(), "[prompts] card drawn, everyone answers")
    time.sleep(0.4)
    shot(everyone[2], "prompts-answer")
    named = view(host).get("who")
    able = [g for g in everyone if me(g) != named]
    yes = able[:2]
    answer_all(lambda g: g in able and g.locator(".pdn-answer.is-yes" if g in yes else ".pdn-answer.is-no").click())
    ok(until(lambda: view(host)["phase"] == "reveal"), "[prompts] all answered: reveal")
    time.sleep(1.2)
    r = view(host)["result"]
    ok(sorted(r["yes"]) == sorted(me(g) for g in yes), "[prompts] the two who have are named")
    shot(everyone[3], "prompts-reveal")
    lit = [g.locator(".pd-one.is-on").count() for g in everyone]
    ok(set(lit) == {2}, f"[prompts] their two faces are lit on every phone {lit}")
    # (the stamp lands once the last face has turned: wait for it, or it stays up over the next card)
    ok(until(lambda: stamps_up(yes), 5000), "[prompts] the ones who have get the stamp")
    clear_stamps(everyone)
    host.locator(".game-setup").click()
    host.locator(".set-way", has_text="谁最有可能").click()
    ok(until(lambda: view(host)["mode"] == "likely"), "[prompts] host switched to Most Likely To")
    host.get_by_role("button", name="好了", exact=True).click()
    time.sleep(0.5)
    ok(deal(), "[prompts] likely card drawn")
    named = view(host).get("who")
    able = [g for g in everyone if me(g) != named]
    target, other = able[-1], able[0]
    answer_all(lambda g: g.locator(".pd-one", has_text=(other if g is target else target)._name).first.click())
    ok(until(lambda: view(host)["phase"] == "reveal"), "[prompts] votes in: reveal")
    time.sleep(1.4)
    shot(everyone[0], "prompts-likely-reveal")
    ok(view(host)["result"]["top"] == [me(target)], "[prompts] most votes drinks")
    ok(until(lambda: stamps_up([target]), 5000), "[prompts] the one voted for gets the stamp")
    clear_stamps(everyone)
    # 谁干的: everyone hands in something they've done, and then who did it
    host.locator(".game-setup").click()
    host.locator(".set-way", has_text="谁干的").click()
    hunt = lambda g: view(g).get("hunt") or {}
    ok(until(lambda: hunt(host).get("phase") == "hand"), "[prompts] who did it: everyone hands something in")
    host.get_by_role("button", name="好了", exact=True).click()
    time.sleep(0.6)
    for g in everyone:
        g.locator(".pdn-answer").first.click()
        time.sleep(0.45)
        g.locator(".pdn-answer.nw-give").click()
        time.sleep(0.2)
    ok(until(lambda: len(hunt(host)["gave"]) == len(everyone)), "[prompts] a bag over every head")
    shot(everyone[1], "prompts-who-in")
    last = everyone[-1]
    until(lambda: last.locator(".wd-write").count(), 3000)
    last.locator(".wd-write").click()
    ok(until(lambda: hunt(last)["given"] == 0 and len(hunt(host)["gave"]) == len(everyone) - 1), "[prompts] one takes theirs back")
    time.sleep(0.5)
    last.locator(".pdn-answer.nw-give").click()
    ok(until(lambda: len(hunt(host)["gave"]) == len(everyone)), "[prompts] and hands in another")
    time.sleep(0.8)
    by_pid(everyone, view(host)["reader"]).locator(".pdn-foot .btn-primary").click()
    ok(until(lambda: hunt(host)["phase"] == "guess"), "[prompts] one is read out")
    time.sleep(0.8)
    def did():
        mine = [g for g in everyone if hunt(g)["yours"] is not None]
        ok(len(mine) == 1 and all("by" not in hunt(g) and hunt(g)["verdict"] is None for g in everyone), "[prompts] only the phone it came from knows whose it is")
        return mine[0]
    face = lambda g, who: g.locator(".pd-one", has_text=who._name).first.click()
    it = did()
    rest = [g for g in everyone if g is not it]
    for g in rest:
        face(g, it if g is rest[0] else rest[0])
        time.sleep(0.15)
    face(it, rest[1])
    ok(until(lambda: hunt(host)["phase"] == "told"), "[prompts] everyone has pointed")
    ok(all(hunt(g)["verdict"]["how"] == "caught" and hunt(g)["verdict"]["by"] == me(it) for g in everyone), "[prompts] one was right")
    ok(until(lambda: all(g.locator(".wd-suspect.is-off").count() == 1 and g.locator(".pd-card > .pd-stamp").count() == 1 for g in everyone), 7000), "[prompts] and the bag comes off on every phone")
    ok(not stamps_up(everyone), "[prompts] nothing covers it")
    shot(everyone[2], "prompts-who-caught")
    by_pid(everyone, view(host)["next"]).locator(".pdn-foot .btn-primary").click()
    ok(until(lambda: hunt(host)["phase"] == "guess" and hunt(host)["n"] == 2), "[prompts] the next one")
    time.sleep(0.8)
    it = did()
    rest = [g for g in everyone if g is not it]
    for g in rest:
        face(g, rest[1] if g is rest[0] else rest[0])
        time.sleep(0.15)
    face(it, rest[0])
    ok(until(lambda: hunt(host)["phase"] == "told" and hunt(host)["verdict"]["how"] == "cold"), "[prompts] nobody was right")
    ok(all(hunt(g)["verdict"]["by"] is None for g in everyone), "[prompts] and no phone says who it was")
    own = it.locator(".pdn-foot .btn", has_text="认了")
    ok(until(lambda: own.count() == 1, 7000) and all(g.locator(".pdn-foot .btn", has_text="认了").count() == 0 for g in rest), "[prompts] only theirs can own up")
    shot(it, "prompts-who-cold")
    own.click()
    ok(until(lambda: all(hunt(g)["verdict"]["how"] == "owned" and g.locator(".wd-suspect.is-off").count() == 1 for g in everyone), 4000), "[prompts] they own up, and it comes off")
    end_game(host, everyone)

def t_wheel(host, everyone):
    start_game(host, everyone, "wheel")
    for r in range(3):
        v = view(host)
        turn = by_pid(everyone, v["turn"])
        turn.locator(".wheel-go").click()
        time.sleep(0.6)
        if r == 0:
            shot(everyone[1], "wheel-spinning")
        ok(until(lambda: view(host)["phase"] not in ("spin", "spinning") or view(host)["again"], 16000), f"[wheel] spin {r} landed")
        v = view(host)
        if v["phase"] == "spin":
            ok(True, f"[wheel] spin {r}: again")
            until(lambda: turn.locator(".wheel-go").is_enabled(), 5000)
            continue
        label = v["slices"][v["result"]]["label"]["zh"]
        shown = lambda: [g.locator(".wheel-result").inner_text() for g in everyone]
        ok(until(lambda: shown() == [label] * len(everyone), 5000), f"[wheel] the same slice on every phone ({label})")
        shot(everyone[2], f"wheel-result{r}")
        if v["phase"] == "pick":
            turn.locator(".who-picker .who:not([disabled])").first.click()
        elif v["phase"] == "prompt" and v["promptKind"] == "game":
            # (whoever it caught says so on their own phone; a game that catches only one is over with that)
            rest = [g for g in everyone if g is not turn and g is not host]
            rest[0].locator(".wheel-card-ways .btn").click()
            ok(until(lambda: view(host)["phase"] == "result" or view(host)["play"]["in"] == [me(rest[0])], 4000), f"[wheel] {label}: one of them says it caught them")
            if view(host)["phase"] == "prompt":
                turn.locator(".wheel-card-ways .btn-primary").click()
            ok(until(lambda: stamps_up(everyone), 4000), f"[wheel] {label}: and pays")
        elif v["phase"] == "prompt":
            turn.get_by_role("button", name=re.compile("做完了|知道了")).click()
        ok(until(lambda: view(host)["phase"] in ("result", "spin"), 5000), f"[wheel] spin {r}: what it said is done")
        clear_stamps(everyone)
        # (the next one's turn comes by itself)
        ok(until(lambda: view(host)["phase"] == "spin" and view(host)["turn"] != v["turn"], 9000), f"[wheel] spin {r}: on to the next")
        time.sleep(0.9)
    end_game(host, everyone)

def t_rogue(host, everyone):
    start_game(host, everyone, "rogue")
    shot(everyone[1], "rogue-start")
    seen = set()
    for r in range(16):
        clear_stamps(everyone)
        v = view(host)
        # (a card that is done with needs nothing pressed: whoever is next simply draws)
        up = v["turn"] if v["phase"] == "draw" else v["order"][(v["order"].index(v["drawer"]) + 1) % len(v["order"])] if v["phase"] == "done" else None
        if not up:
            break
        left = v["left"]
        turn = by_pid(everyone, up)
        until(lambda: turn.locator(".rgd-grab.is-on").count(), 6000)
        pull_deck(turn)
        until(lambda: view(host)["left"] == left - 1)
        time.sleep(1.0)
        v = view(host)
        rank = v["card"]["rank"]
        seen.add(rank)
        drawer = by_pid(everyone, v["drawer"])
        ranks = set((view(g) or {}).get("card", {}).get("rank") for g in everyone)
        ok(ranks == {rank}, f"[rogue] draw {r}: every phone shows {rank} ({v['phase']})")
        phase = v["phase"]
        if phase == "pick":
            until(lambda: drawer.locator("button.rgt-touch").count(), 5000)
            drawer.locator("button.rgt-touch").first.click()
            ok(until(lambda: stamps_up(everyone), 3000), "[rogue] A: the picked one gets the stamp")
        elif phase == "garden-pick":
            drawer.get_by_role("button", name="水果园").click()
            until(lambda: view(host)["phase"] == "garden")
            for _ in range(2):
                sp = by_pid(everyone, view(host)["garden"]["speaker"])
                sp.locator(".rgn-acts .btn-primary").click()
                time.sleep(0.4)
            shot(drawer, "rogue-garden")
            # (two buttons now: the one who just finished, red, and the one speaking)
            drawer.get_by_role("button", name=re.compile("重复了")).first.click()
            ok(until(lambda: stamps_up(everyone), 3000), "[rogue] 3: a repeat earns the stamp")
        elif phase == "grab":
            # (the number lights up on every phone at once, after the card has been read)
            until(lambda: any(g.locator(".rgl.is-button").count() for g in everyone), 5000)
            shot(everyone[1], "rogue-grab")
            for g in everyone:
                if g.locator(".rgl.is-button").count():
                    g.locator(".rgl.is-button").dispatch_event("pointerdown")
                    time.sleep(0.6)
            ok(until(lambda: view(host)["phase"] == "done", 4000), "[rogue] 4: everyone grabbed a number")
            ok(until(lambda: stamps_up(everyone), 3000), "[rogue] 4: the last one drinks")
        elif phase == "sevens-start":
            drawer.locator(".rgn-acts .btn-primary").click()
            until(lambda: view(host)["phase"] == "sevens")
            for _ in range(5):
                sv = view(host)["sevens"]
                if not sv:
                    break
                n = sv["n"]
                sp = by_pid(everyone, sv["speaker"])
                seven = n % 7 == 0 or "7" in str(n)
                sp.locator(".rg-count").nth(1 if seven else 0).click()
                time.sleep(0.4)
            shot(everyone[0], "rogue-sevens")
            ok(view(host)["phase"] == "sevens", "[rogue] 7: right calls keep the count going")
            sv = view(host)["sevens"]
            sp = by_pid(everyone, sv["speaker"])
            wrong_pass = not (sv["n"] % 7 == 0 or "7" in str(sv["n"]))
            sp.locator(".rg-count").nth(1 if wrong_pass else 0).click()
            ok(until(lambda: stamps_up(everyone), 3000), "[rogue] 7: a wrong call drinks")
        elif phase == "done" and rank in ("9", "J", "Q", "K"):
            ok(until(lambda: stamps_up(everyone), 5000), f"[rogue] {rank}: the stamp lands")
        clear_stamps(everyone)
        holders = view(host)["holders"]
        if holders.get("camera") and "camera" not in seen:
            seen.add("camera")
            cam = by_pid(everyone, holders["camera"])
            until(lambda: cam.locator('[data-power="camera"] button:not([disabled])').count(), 6000)
            cam.locator('[data-power="camera"] button').click()
            time.sleep(0.4)
            shot(everyone[0] if everyone[0] is not cam else everyone[1], "rogue-camera-freeze")
            ok(until(lambda: cam.get_by_text("谁动了？").count(), 6000), "[rogue] 5: the camera holder judges after the freeze")
            cam.locator(".rg-face-pick").first.click()
            ok(until(lambda: stamps_up(everyone), 3000), "[rogue] 5: whoever moved drinks")
            clear_stamps(everyone)
        if holders.get("nose") and "nose" not in seen:
            seen.add("nose")
            nose = by_pid(everyone, holders["nose"])
            until(lambda: nose.locator('[data-power="nose"] button:not([disabled])').count(), 6000)
            nose.locator('[data-power="nose"] button').click()
            time.sleep(0.5)
            others = [g for g in everyone if g is not nose]
            shot(others[0], "rogue-nose")
            for g in others:
                g.locator(".rgn-face").dispatch_event("pointerdown")
                time.sleep(0.25)
            ok(until(lambda: stamps_up(everyone), 4000), "[rogue] 6: the slowest nose drinks")
            clear_stamps(everyone)
    print("  ranks seen:", sorted(seen))
    # the bathroom: somebody has the pass, so anyone else drinks first
    v = view(host)
    if v["holders"].get("wc"):
        someone = next(g for g in everyone if v["holders"]["wc"] != me(g))
        someone.locator('[data-power="wc"] button').click()
        someone.get_by_role("button", name="我喝").click()
        ok(until(lambda: someone.locator(".stamp-layer").count(), 3000), "[rogue] somebody else has the bathroom pass: drink first")
        clear_stamps(everyone)
        # or fight for it: its holder takes them on, both wait for the word, and the faster hand has it
        v = view(host)
        if not v["wcUsed"] and me(someone) not in v["tried"]:
            holder = by_pid(everyone, v["holders"]["wc"])
            someone.locator('[data-power="wc"] button').click()
            someone.get_by_role("button", name="抢票", exact=True).click()
            holder.get_by_role("button", name="接招").click()
            ok(until(lambda: all(g.locator(".rgf.is-wait").count() for g in everyone), 3000), "[rogue] somebody comes for the pass: the whole table waits for the word")
            shot(someone, "rogue-snatch-wait")
            someone.wait_for_selector(".rgf.is-go", timeout=9000)
            someone.locator(".rgf-hand").dispatch_event("pointerdown")
            ok(until(lambda: view(host)["holders"]["wc"] == me(someone), 3000), "[rogue] the faster hand has it")
            shot(holder, "rogue-snatch-lost")
            ok(until(lambda: stamps_up([holder]), 6000), "[rogue] and the other one drinks")
            clear_stamps(everyone)
    end_game(host, everyone)

def t_lifecycle(host, everyone, browser, code):
    guest = everyone[3]
    # a phone that drops and comes back keeps its seat
    pid = me(guest)
    guest.close()
    ok(until(lambda: next(s for s in room(host)["seats"] if s["id"] == pid)["on"] is False), "[life] a closed phone shows as away")
    shot(host, "life-away")
    back = guest.context.new_page()
    back._name = "Cat2"; back._errs = []
    back.goto(BASE + f"#/r/{code}", wait_until="networkidle")
    ok(until(lambda: room(back) and room(back)["you"] == pid), "[life] reopening the link sits straight back in the same seat")
    everyone[3] = back
    # rename, from its own name tag
    back.locator(".rt-tag.is-me").click()
    back.locator(".dress-name input").fill("Cathy")
    back.keyboard.press("Enter")
    ok(until(lambda: any(s["name"] == "Cathy" for s in room(host)["seats"])), "[life] rename reaches the table")
    shot(back, "life-dress")
    back.keyboard.press("Escape")
    time.sleep(0.5)
    # the host sets the table's penalty
    host.locator(".table-btn").click()
    time.sleep(0.4)
    host.locator(".sheet").get_by_role("radio", name="十个深蹲").click()
    ok(until(lambda: "十个深蹲" in (room(back).get("penalty") or "")), "[life] the host's penalty reaches every phone")
    shot(host, "life-table-sheet")
    host.keyboard.press("Escape")
    time.sleep(0.5)
    # the empty stool calls people over
    host.locator("button.rt-stool .rt-hit").click()
    ok(until(lambda: host.locator(".sheet .call-qr svg").count() == 1), "[life] the empty stool shows the QR code")
    time.sleep(0.4)
    shot(host, "life-invite")
    host.keyboard.press("Escape")
    time.sleep(0.5)
    # a guest leaves
    leaver = everyone[2]
    lpid = me(leaver)
    leaver.locator(".topbar .ui-hall").click()
    time.sleep(0.4)
    leaver.locator(".sheet").get_by_role("button", name="回大厅").click()
    ok(until(lambda: lpid not in [s["id"] for s in room(host)["seats"]]), "[life] leaving frees the seat")
    ok(until(lambda: "/t/" not in leaver.evaluate("() => location.pathname") and leaver.locator(".dock").count()), "[life] the one who left is back on the home page")
    ok(leaver.locator(".back-pill").count() == 0, "[life] ...and isn't asked back to a table they left on purpose")
    # the host hands the table over, then the new one asks someone to go
    host.locator(".rt-tag", has_text="小雨").click()
    host.get_by_role("button", name="让 TA 当主人").click()
    ok(until(lambda: room(host)["host"] == me(everyone[1])), "[life] host handed over")
    time.sleep(0.6)
    new_host = everyone[1]
    new_host.locator(".rt-tag", has_text="Cathy").click()
    new_host.locator(".who-card").get_by_role("button", name="请出去").click()
    time.sleep(0.3)
    new_host.locator(".who-card").get_by_role("button", name="请出去").click()
    ok(until(lambda: back.get_by_text("主人请你先离席").count()), "[life] a removed phone is told so")
    shot(back, "life-kicked")


def t_lobby(host, everyone):
    """the table everyone sits at: wishes, a spin that lands on the same game everywhere, a boop, a shout"""
    a, b = everyone[1], everyone[2]
    for g, game in ((a, "draw"), (b, "king")):
        g.locator(f'.board-cell[data-tile="{GAME_INDEX[game]}"] button').first.click()
        g.locator(".dish-do .btn-primary").click()  # 想玩这个
    ok(until(lambda: {s.get("want") for s in room(host)["seats"]} >= {"draw", "king"}), "[lobby] what two guests would like reaches everyone")
    ok(until(lambda: host.locator(".rt-want").count() == 2), "[lobby] ...and shows over their heads")
    host.locator(".lobby-spin").click()
    time.sleep(0.6)
    ok(host.locator(".lobby-actions .btn-primary").is_disabled(), "[lobby] nothing can be started while the table turns")
    time.sleep(3.4)
    ok(room(host)["front"] in (GAME_INDEX["draw"], GAME_INDEX["king"]), "[lobby] the spin lands on one of the wishes")
    names = {g.locator(".pick-name").first.inner_text() for g in everyone}
    ok(len(names) == 1, f"[lobby] every phone's table stopped on the same game {names}")
    shot(host, "lobby-landed")
    a.locator(f'button[data-seat="{me(host)}"] .rt-hit').click()
    ok(until(lambda: host.locator(".rt-say", has_text="拍一拍").count() == 1, 3000), "[lobby] a boop shows on the other phones")
    b.locator(".emotes-btn").click()
    b.locator(".emote").first.click()
    ok(until(lambda: host.locator(".rt-say-cheers").count() == 1, 3000), "[lobby] a shout goes over the head of whoever shouted")


def t_next(host, everyone):
    """下一道: back from a game the table turns itself to the next dish, on every phone, what somebody asked for first; what's been played says so"""
    showing = lambda: {g.locator(".pick-name").first.inner_text() for g in everyone}
    front = lambda: ORDER[room(host)["front"]]
    wishes = lambda: {s["want"] for s in room(host)["seats"] if s.get("want")}
    def play(gid, ms):
        start_game(host, everyone, gid)
        host.wait_for_timeout(ms)
        end_game(host, everyone)
    play("wheel", 1500)
    host.wait_for_timeout(2500)
    ok(front() == "wheel", "[next] a game opened by mistake: the table stays where it is")
    if not wishes():
        # (run by itself, without the lobby's part before it)
        everyone[1].locator(f'.board-cell[data-tile="{GAME_INDEX["king"]}"] button').first.click()
        everyone[1].locator(".dish-do .btn-primary").click()
        until(wishes)
    asked = wishes()
    play("dice", 20500)
    ok(until(lambda: front() in asked, 5000), f"[next] back from a game, the table turns to what somebody asked for ({front()} of {asked})")
    host.wait_for_timeout(1800)
    ok(len(showing()) == 1, f"[next] ...on every phone {showing()}")
    for g in everyone[1:]:  # (nobody asks for anything any more)
        want = next(s for s in room(g)["seats"] if s["id"] == me(g)).get("want")
        if want:
            g.locator(f'.board-cell[data-tile="{GAME_INDEX[want]}"] button').first.click()
            g.locator(".dish-do .is-wished").click()
            g.keyboard.press("Escape")
    until(lambda: not wishes())
    play("truth", 20500)
    ok(until(lambda: front() == "undercover", 5000), f"[next] nobody asked: the first dish nobody has had tonight, of another kind ({front()})")
    host.locator(f'.board-cell[data-tile="{GAME_INDEX["dice"]}"] button').first.click()
    host.locator(".dish-do .btn-primary").click()
    ok(until(lambda: "再来一局" in host.locator(".lobby-actions .btn-primary").inner_text(), 5000), "[next] turned back to by hand: 再来一局")
    ok(until(lambda: all("今晚玩过" in g.locator(".pick-meta").inner_text() for g in everyone), 5000), "[next] every phone says it's been played tonight")
    host.wait_for_timeout(2500)
    ok(front() == "dice", "[next] ...and there it stays")
    shot(host, "next-again")


with sync_playwright() as p:
    browser = p.chromium.launch()
    host, guests, code = seat_table(browser, ["Steve", "小雨", "Ben", "Cat"])
    everyone = [host] + guests
    shot(host, "lobby-host")
    shot(guests[0], "lobby-guest")
    for name in ["dice", "truth", "wheel", "prompts", "king", "draw", "undercover", "rogue"]:
        if ONLY and name not in ONLY:
            continue
        print(f"--- {name}")
        try:
            globals()[f"t_{name}"](host, everyone)
        except Exception as e:
            ok(False, f"[{name}] crashed: {str(e).splitlines()[0][:200]} {[l.strip() for l in str(e).splitlines() if 'waiting for' in l][:1]}")
            for g in everyone:
                shot(g, f"crash-{name}")
            try:
                end_game(host, everyone)
            except Exception:
                pass
    if not ONLY or "lobby" in ONLY:
        print("--- lobby")
        try:
            t_lobby(host, everyone)
        except Exception as e:
            ok(False, f"[lobby] crashed: {str(e).splitlines()[0][:200]} {[l.strip() for l in str(e).splitlines() if 'waiting for' in l][:1]}")
    if not ONLY or "next" in ONLY:
        print("--- next")
        try:
            t_next(host, everyone)
        except Exception as e:
            shot(host, "crash-next")
            ok(False, f"[next] crashed: {str(e).splitlines()[0][:200]} {[l.strip() for l in str(e).splitlines() if 'waiting for' in l][:1]}")
    if not ONLY or "lifecycle" in ONLY:
        print("--- lifecycle")
        try:
            t_lifecycle(host, everyone, browser, code)
        except Exception as e:
            shot(host, "crash-life")
            ok(False, f"[life] crashed: {str(e).splitlines()[0][:200]} {[l.strip() for l in str(e).splitlines() if 'waiting for' in l][:1]}")
            for g in everyone:
                try:
                    shot(g, "crash-life")
                except Exception:
                    pass
    for g in everyone:
        errs = [e for e in getattr(g, "_errs", []) if "WebSocket" not in e]
        if errs:
            print(f"  errors on {g._name}: {errs[:4]}")
            fails.append(f"console errors on {g._name}")
    browser.close()

print("FAILED:\n  " + "\n  ".join(fails) if fails else "net test passed")
sys.exit(1 if fails else 0)
