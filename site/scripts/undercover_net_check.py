"""谁是卧底 online: seven phones and a big screen at one table, against the local servers
(HANDOFF.md, "Run the site locally": the rooms server on 8787 and the site on 5173).

usage: python3 scripts/undercover_net_check.py [base_url]   (TV_LANG=en for an English TV)

Amy (Chinese, hosting), Ben (English), 小林, Dan, Eve (English), Fay and Gus (a 320px phone) sit
down; the host sets one undercover and a blank, deals, and deals a fresh pair once (换一组词). The
first speaker tries to type their own word (忌爆字) and the next one the line before (忌跟描): both
are turned away on the phone. The vote ties two civilians three to three: they go to a run-off,
describe again, and the other five vote one out. Next round the blank never opens; the table votes
the blank out, the blank guesses wrong, and the host counts it as a near miss: the blank wins alone.
The end shows the replay (复盘). Then a game with the table's own words (自己出题): Ben and 小林 each
hand in a pair, the host leaves it to them and draws one; its writer is the judge, not dealt in,
with who's who on their own card and nobody else's; they stand in the photo at the end, and the
other pair waits for the next game. No phone scrolls sideways, no page logs an error. Screenshots
go to local-shots/undercover-net/.
"""
import json, os, re, sys, time
from playwright.sync_api import sync_playwright

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173/")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "local-shots", "undercover-net")
os.makedirs(OUT, exist_ok=True)

fails = []


def ok(cond, msg):
    print(("ok   " if cond else "FAIL ") + msg, flush=True)
    if not cond:
        fails.append(msg)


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


def page(browser, name, lang, viewport, scale=2, mobile=True, still=False):
    # (seven moving pages at once is more than a test machine needs: the ones nobody looks at keep still)
    ctx = browser.new_context(viewport=viewport, device_scale_factor=scale, has_touch=mobile, is_mobile=mobile, reduced_motion="reduce" if still else "no-preference")
    pg = ctx.new_page()
    settings = {"lang": lang, "sound": False, "music": False, "customPenalty": "", "players": []}
    pg.add_init_script("sessionStorage.setItem('lazysusan.entered','1'); localStorage.setItem('lazysusan.settings.v1', %s);" % json.dumps(json.dumps(settings)))
    # every frame of the game: nothing may stick out sideways, not even for the moment a stamp lands;
    # and what the words over the stage have said (some of it is only there for two seconds)
    pg.add_init_script(
        """window.__wide = []; window.__said = [];
        addEventListener('DOMContentLoaded', () => {
          const look = () => {
            const e = document.documentElement;
            const words = document.querySelector('.uc-words, .tvu-words')?.innerText.replace(/\\s+/g, ' ') ?? '';
            if (words !== __said.at(-1)) __said.push(words);
            if (e.scrollWidth > e.clientWidth + 1 && __wide.length < 5) __wide.push(e.scrollWidth + ' at ' + (document.querySelector('.uc-words')?.innerText ?? '').slice(0, 40));
            requestAnimationFrame(look);
          };
          look();
        });"""
    )
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
    pg._errs, pg._name, pg._lang = errs, name, lang
    return pg


def shot(pg, tag):
    pg.screenshot(path=os.path.join(OUT, f"{tag}-{pg._name}.png"), full_page=False)


def room(pg):
    return pg.evaluate("() => window.__room")


def view(pg):
    return pg.evaluate("() => window.__room && window.__room.game")


def me(pg):
    return pg.evaluate("() => window.__room && window.__room.you")


def phase(pg):
    return (view(pg) or {}).get("phase")


def text(pg):
    return pg.evaluate("() => document.body.innerText")


def press(pg, loc, tries=8):
    for _ in range(tries):
        try:
            loc.first.click(timeout=1500)
            return True
        except Exception:
            clear_stamps([pg], wait=False)
            pg.wait_for_timeout(250)
    return False


def button(pg, zh, en):
    return pg.get_by_role("button", name=zh if pg._lang == "zh" else en, exact=True)


def clear_stamps(pages, wait=True):
    if wait:
        time.sleep(0.4)
    for _ in range(14):
        busy = False
        for g in pages:
            if g.locator(".stamp-layer").count() == 0:
                continue
            busy = True
            for label in ("我喝了", "I drank", "继续", "Continue"):
                b = g.locator(".stamp-layer button", has_text=label)
                try:
                    if b.count():
                        b.first.click(timeout=1200)
                        break
                except Exception:
                    pass
        if not busy:
            return
        time.sleep(0.45)


def sideways(pg):
    """what stuck out of the screen sideways, in any frame since the page opened"""
    return pg.evaluate("() => window.__wide")


def said(pg, words):
    """whether the words over the stage have said this at any moment"""
    return pg.evaluate("(w) => window.__said.some((t) => t.includes(w))", words)


def zh(pg):
    return pg.evaluate("() => document.documentElement.lang").startswith("zh")


def person(pg, name):
    """someone on the stage, by the name under them"""
    return pg.locator(f".uc-p-hit[aria-label^={json.dumps(name, ensure_ascii=False)}]")


def vote(pg, name):
    """tap them in the line-up, read what they said, and vote"""
    b = pg.get_by_role("button", name=f"投 {name}" if zh(pg) else f"Vote {name}", exact=True)
    for _ in range(4):
        if b.count() == 0:
            press(pg, person(pg, name))
        if until(lambda: b.count() > 0, 2500):
            break
    return press(pg, b)


def hold(pg, sel=".uc-card:not(.is-mini)", ms=460, during=None):
    """press the word card, keep the finger down, let go"""
    b = pg.locator(sel).first.bounding_box()
    pg.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    pg.mouse.down()
    pg.wait_for_timeout(ms)
    got = during() if during else None
    pg.mouse.up()
    return got


def held_word(pg):
    return pg.locator(".uc-card-word strong").first.inner_text().replace("\n", " ").strip()


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        tv = page(browser, "tv", os.environ.get("TV_LANG", "zh"), {"width": 1600, "height": 900}, scale=1, mobile=False)
        tv.goto(BASE + "#/tv?g=undercover", wait_until="networkidle")
        tv.wait_for_selector(".tv-code", timeout=10000)
        tv.wait_for_timeout(800)
        code = tv.locator(".tv-code").inner_text().strip()
        ok(re.fullmatch(r"[A-Z0-9]{4}", code) is not None, f"the TV opened table {code}")

        people = [("Amy", "zh", 390), ("Ben", "en", 390), ("小林", "zh", 390), ("Dan", "zh", 390), ("Eve", "en", 390), ("Fay", "zh", 390), ("Gus", "zh", 320)]
        phones = []
        for name, lang, w in people:
            g = page(browser, name, lang, {"width": w, "height": 760}, still=name not in ("Amy", "Ben"))
            g.goto(BASE + f"#/r/{code}", wait_until="networkidle")
            g.wait_for_timeout(300)
            g.locator(".join-card input").fill(name)
            g.locator(".join-card button[type=submit]").click()
            until(lambda g=g: room(g))
            phones.append(g)
        host = phones[0]
        ok(until(lambda: len(room(host)["seats"]) == 7), "seven seated")
        names = {me(g): g._name for g in phones}
        by_id = {me(g): g for g in phones}

        host.locator(".lobby-actions .btn-primary").click()
        ok(all(until(lambda g=g: (view(g) or {}).get("id") == "undercover") for g in phones), "every phone is in the game")
        ok(view(host)["uc"] == 2, f"seven at the table: two undercovers to start ({view(host)['uc']})")
        press(host, host.locator(".game-setup"))
        press(host, host.get_by_role("button", name="卧底人数：少一个"))
        ok(until(lambda: view(host)["uc"] == 1), "the host sets one undercover")
        press(host, host.get_by_role("button", name=re.compile("^加一个白板")))
        ok(until(lambda: view(host)["blank"]), "and a blank")
        press(host, button(host, "好了", "Done"))
        ok(until(lambda: "7 人，1 个卧底 · 加一个白板" in text(phones[2])), "everybody's phone says how it's played")
        press(host, button(host, "发词", "Deal the words"))
        ok(all(until(lambda g=g: phase(g) == "word") for g in phones), "the words are dealt")
        first_words = {g._name: json.dumps(view(g)["myWord"], ensure_ascii=False) for g in phones}

        # 换一组词: the host deals a fresh pair before anyone speaks, and whoever had looked looks again
        ok(hold(phones[1], ms=600, during=lambda: held_word(phones[1])) != "", "Ben holds his card and there's a word on it")
        ok(phones[1].locator(".uc-card-word").count() == 0 or until(lambda: phones[1].locator(".uc-card-word").count() == 0), "he lets go and it's gone")
        ok(until(lambda: me(phones[1]) in view(host)["ready"]), "letting go tells the table he's seen it")
        ok(until(lambda: host.get_by_role("button", name=re.compile("换一组词")).count() > 0), "the host has 换一组词")
        press(host, host.get_by_role("button", name=re.compile("换一组词")))
        ok(all(until(lambda g=g: view(g)["redeals"] == 1) for g in phones), "a fresh deal reaches every phone")
        ok(until(lambda: "A fresh pair" in text(phones[1])), "Ben's phone says it's a fresh pair")
        ok(until(lambda: not view(host)["ready"]), "and nobody has seen the new one yet")
        ok(any(json.dumps(view(g)["myWord"], ensure_ascii=False) != first_words[g._name] for g in phones if view(g)["myWord"]), "the words changed")
        shot(phones[1], "01-fresh-pair")
        shot(tv, "01-fresh-pair")

        for g in phones:
            hold(g)
        ok(all(until(lambda g=g: phase(g) == "talk") for g in phones), "everyone read their word: the talk starts")

        views = {me(g): view(g) for g in phones}
        blank = next(pid for pid, v in views.items() if v["isBlank"])
        words = [v["myWord"]["zh"] for v in views.values() if v["myWord"]]
        civ_word = max(set(words), key=words.count)
        civs = [pid for pid, v in views.items() if v["myWord"] and v["myWord"]["zh"] == civ_word]
        uc = next(pid for pid, v in views.items() if v["myWord"] and v["myWord"]["zh"] != civ_word)
        ok(len(civs) == 5 and blank and uc, f"five civilians, one undercover ({names[uc]}), one blank ({names[blank]})")
        v = view(host)
        ok(v["order"][0] != blank, f"the blank doesn't open the round ({names[v['order'][0]]})")

        # the first speaker tries their own word, the second the first one's line
        lines = {}
        for i in range(len(v["order"])):
            v = view(host)
            if v["phase"] != "talk":
                break
            sp = by_id[v["order"][v["speaker"]]]
            inp = sp.locator(".uc-form input").first
            until(lambda: inp.is_visible())
            mine = view(sp)["myWord"]
            if i == 0 and mine:
                inp.fill(f"就是{mine['zh']}" if sp._lang == "zh" else f"a {mine['en']}")
                ok(until(lambda: sp.locator(".uc-warn").is_visible()), f"{sp._name}: a line with their own word is turned away")
                ok(sp.locator("form button[type=submit]").is_disabled(), "and can't be sent")
                shot(sp, "02-giveaway")
            if i == 1:
                inp.fill(lines[0])
                ok(until(lambda: sp.locator(".uc-warn").is_visible()), f"{sp._name}: the line before, again, is turned away")
                shot(sp, "03-repeat")
            line = f"线索{i}号" if sp._lang == "zh" else f"clue number {i}"
            lines[i] = line
            inp.fill(line)
            sp.wait_for_timeout(100)
            press(sp, sp.locator("form button[type=submit]"))
            until(lambda i=i: view(host)["phase"] != "talk" or view(host)["speaker"] > i)
        ok(until(lambda: phase(host) == "vote"), "after the last speaker: the vote")
        # tapping someone brings up what they've said, before any vote is cast
        first = view(host)["order"][0]
        on = next(g for g in (host, phones[1], phones[2]) if me(g) != first)
        press(on, person(on, names[first]))
        ok(until(lambda: lines[0] in text(on)), f"{on._name} taps {names[first]} and reads their line")
        ok(not view(host)["voted"], "a tap alone is not a vote")
        on.wait_for_timeout(700)
        shot(on, "04-vote")
        shot(tv, "04-vote")

        # three votes each for two civilians: a run-off
        a, b = civs[0], civs[1]
        others = [pid for pid in by_id if pid not in (a, b)]
        third = next(pid for pid in others if pid != blank)
        plan = {a: b, b: a}
        for n, pid in enumerate(others):
            plan[pid] = a if n < 2 else b if n < 4 else (blank if pid != blank else third)
        # the last of the five votes for someone else, so it's three and three
        last = others[4]
        plan[last] = third if last != third else blank
        counts = {}
        for pid, target in plan.items():
            counts[target] = counts.get(target, 0) + 1
        ok(counts.get(a) == 3 and counts.get(b) == 3, f"the plan is three and three ({ {names[k]: c for k, c in counts.items()} })")
        for pid, target in plan.items():
            vote(by_id[pid], names[target])
        ok(until(lambda: phase(host) == "reveal"), "all voted: the count")
        v = view(host)
        ok(v["tie"] and v["out"] is None and sorted(v["pk"]) == sorted([a, b]), f"a tie, and a run-off for {names[a]} and {names[b]}")
        ok(until(lambda: "平票，加赛" in text(host)), "the host's phone says 平票，加赛")
        ok(until(lambda: "加赛" in text(tv) or "run-off" in text(tv)), "so does the TV")
        until(lambda: button(host, "开始加赛", "Start the run-off").count() > 0)
        tv.wait_for_timeout(600)
        shot(host, "05-tie")
        shot(tv, "05-tie")

        press(host, button(host, "开始加赛", "Start the run-off"))
        ok(until(lambda: phase(host) == "talk" and len(view(host)["order"]) == 2), "the run-off: only the tied two describe")
        ok(until(lambda: "加赛" in text(tv) or "run-off" in text(tv)), "the TV says it's a run-off")
        tv.wait_for_timeout(900)
        shot(tv, "06-runoff-talk")
        for i in range(2):
            v = view(host)
            sp = by_id[v["order"][v["speaker"]]]
            inp = sp.locator(".uc-form input").first
            until(lambda: inp.is_visible())
            inp.fill(f"加赛第{i}句" if sp._lang == "zh" else f"run-off line {i}")
            press(sp, sp.locator("form button[type=submit]"))
            until(lambda i=i: view(host)["phase"] != "talk" or view(host)["speaker"] > i)
        ok(until(lambda: phase(host) == "vote"), "the run-off vote")
        v = view(host)
        ok(sorted(v["voters"]) == sorted(others), "the other five vote")
        ok(until(lambda: ("你在加赛里" in text(by_id[a])) or ("You're in the run-off" in text(by_id[a]))), f"{names[a]} is told they're in the run-off")
        shot(by_id[a], "07-in-runoff")
        shot(by_id[others[0]], "07-runoff-vote")
        tv.wait_for_timeout(600)
        shot(tv, "07-runoff-vote")
        for pid in others:
            vote(by_id[pid], names[a])
        ok(until(lambda: phase(host) == "reveal" and (view(host)["out"] or {}).get("pid") == a), f"the run-off sends {names[a]} out")
        # the count, the lamp out, the lamp on: about five seconds
        ok(until(lambda: said(host, "真实身份是")), "the lamp goes out")
        host.wait_for_timeout(300)
        shot(host, "07b-dark")
        shot(tv, "07b-dark")
        ok(until(lambda: button(host, "下一轮", "Next round").count() > 0), "the lamp comes back on, and the host can go on")
        host.wait_for_timeout(400)
        shot(host, "07c-civilian")
        shot(tv, "07c-civilian")
        press(host, button(host, "下一轮", "Next round"))
        ok(until(lambda: phase(host) == "talk" and view(host)["round"] == 2), "round 2")
        ok(view(host)["order"][0] != blank, "the blank doesn't open round 2 either")
        ok(until(lambda: "之前：" in text(tv) or "Before: " in text(tv)), "the TV shows what people said before")
        tv.wait_for_timeout(900)
        shot(tv, "08-round2-talk")

        # straight to the vote; everyone votes the blank out
        press(host, host.get_by_role("button", name="直接投票"))
        ok(until(lambda: phase(host) == "vote"), "the host goes to the vote")
        alive = view(host)["alive"]
        for pid in alive:
            vote(by_id[pid], names[blank] if pid != blank else names[uc])
        ok(until(lambda: phase(host) == "guess"), "the blank is out: the guess")
        bp = by_id[blank]
        ok(until(lambda: bp.locator(".uc-form input").is_visible()), f"{names[blank]}'s phone asks for the guess")
        ok(until(lambda: "白板猜词" in text(tv) or "The blank's guess" in text(tv)), "the TV shows the guess")
        tv.wait_for_timeout(1800)
        shot(bp, "09-guess")
        shot(host if host is not bp else phones[1], "09-guess-wait")
        shot(tv, "09-guess")
        bp.locator(".uc-form input").fill("随便猜" if bp._lang == "zh" else "wild guess")
        press(bp, bp.locator(".uc-form button[type=submit]"))
        ok(until(lambda: phase(host) == "reveal"), "the guess is in")
        v = view(host)
        ok(v["guess"] and v["guess"]["right"] is False and not v["winner"], "a wrong guess: the game goes on")
        ok(until(lambda: host.get_by_role("button", name="意思对上了，算他猜中").count() > 0), "the host can count a near miss")
        tv.wait_for_timeout(1800)
        shot(host, "10-guess-wrong")
        shot(tv, "10-guess-wrong")
        press(host, host.get_by_role("button", name="意思对上了，算他猜中"))
        ok(until(lambda: view(host)["winner"] == "blank"), "counted: the blank wins")
        press(host, button(host, "看结案", "Close the case"))
        ok(until(lambda: phase(host) == "end"), "the end")
        ok(until(lambda: "白板一个人赢了" in text(host)), "the host's phone: the blank wins")
        ok(until(lambda: "the blank wins alone" in text(phones[1])), "Ben's phone, in English")
        host.wait_for_timeout(1500)
        shot(host, "11-end")
        ok(host.locator(".stamp-layer").count() == 0, "the end has the screen to itself first")
        ok(until(lambda: host.locator(".stamp-layer").count() > 0 or phones[1].locator(".stamp-layer").count() > 0), "then the losing side's penalty")
        clear_stamps(phones)
        ok(until(lambda: "白板一个人赢了" in text(tv) or "the blank wins alone" in text(tv)), "the TV")
        tv.wait_for_timeout(1500)
        shot(tv, "11-end")
        rp = phones[1]
        press(rp, rp.get_by_role("button", name=re.compile("Replay")))
        ok(until(lambda: "Round 1, run-off" in text(rp) and "Out:" in text(rp)), "Ben's replay: every round, the run-off, who went")
        rp.wait_for_timeout(400)
        shot(rp, "12-replay")
        rp.go_back()

        # 自己出题: everyone may write a pair, on their own phone
        clear_stamps(phones)
        press(host, button(host, "再来一局", "Play again"))
        ok(until(lambda: phase(host) == "setup"), "another game")
        ok(until(lambda: host.locator(".uc-packs .chip").count() == 4), "the host has the four kinds of words on the table")
        press(host, host.locator(".uc-packs .chip", has_text="自己出题"))
        ok(all(until(lambda g=g: g.locator(".uc-write textarea").count() == 2) for g in phones), "自己出题: two empty cards on every phone")
        tv.wait_for_timeout(700)
        shot(host, "13-write")
        shot(phones[6], "13-write")
        shot(tv, "13-write")
        pairs = {"Ben": ("Latte", "Mocha"), "小林": ("前任", "现任")}
        writers = [g for g in phones if g._name in pairs]
        for g in writers:
            for i in (0, 1):
                g.locator(".uc-write textarea").nth(i).fill(pairs[g._name][i])
            press(g, button(g, "交上去", "Hand it in"))
            ok(until(lambda g=g: me(g) in view(host)["own"]["wrote"]), f"{g._name} hands in a pair")
        ok(until(lambda: tv.locator(".uc-p-badge.is-ok").count() == 2), "the TV ticks the two who have")
        every = [w for p2 in pairs.values() for w in p2]
        leaks = [(g._name, w) for g in phones + [tv] for w in every if w in json.dumps(room(g), ensure_ascii=False) and w not in pairs.get(g._name, ())]
        ok(not leaks, f"nobody's words are sent to anybody else's phone, or the TV ({leaks})")
        press(host, button(host, "先不写", "Not now"))
        until(lambda: button(host, "抽一对，发词", "Draw a pair and deal").count() > 0)
        host.wait_for_timeout(500)
        shot(host, "14-handed-in")
        shot(writers[0], "14-handed-in")
        shot(tv, "14-handed-in")
        press(host, button(host, "抽一对，发词", "Draw a pair and deal"))
        ok(all(until(lambda g=g: phase(g) == "word") for g in phones), "one is drawn, and dealt")
        judge = view(host)["judge"]
        jp, waiting = by_id[judge], next(g for g in writers if me(g) != judge)
        ok(jp in writers and judge not in view(host)["inGame"] and len(view(host)["inGame"]) == 6, f"{jp._name}'s: they judge, and the other six are dealt in")
        dealt = {pid: view(by_id[pid])["myWord"]["zh"] for pid in view(host)["inGame"]}
        civ, odd = pairs[jp._name]
        ok(sorted(dealt.values()) == sorted([civ] * 5 + [odd]), "five have the civilians' word and one the undercover's, as they were written")
        ucp = next(pid for pid, w in dealt.items() if w == odd)
        ok([g._name for g in phones + [tv] if (view(g) or {}).get("secret")] == [jp._name], "only the judge's phone knows who is who")
        jp.wait_for_timeout(700)
        got = hold(jp, ms=600, during=lambda: (held_word(jp), shot(jp, "15-judge-card"))[0])
        ok(got == names[ucp], f"it's on their card ({got})")
        shot(tv, "15-word")
        for pid in view(host)["inGame"]:
            hold(by_id[pid])
        ok(until(lambda: phase(host) == "talk"), "everyone read their word: the talk starts")
        jp.wait_for_timeout(1500)
        shot(jp, "16-judge-talk")
        press(host, host.get_by_role("button", name="直接投票"))
        until(lambda: phase(host) == "vote")
        ok(judge not in view(host)["voters"], "the judge has no vote")
        for pid in view(host)["alive"]:
            vote(by_id[pid], names[ucp] if pid != ucp else names[next(x for x in dealt if x != ucp)])
        ok(until(lambda: phase(host) == "reveal" and view(host)["winner"] == "civ"), "the undercover is voted out, and the civilians have won")
        until(lambda: button(host, "看结案", "Close the case").count() > 0, 12000)
        press(host, button(host, "看结案", "Close the case"))
        ok(until(lambda: all(g.locator(".uc-p:not([data-away])").count() == 7 for g in (host, tv))), "the photo at the end has all seven")
        ok(until(lambda: "法官" in host.locator(".uc-p-name", has_text=jp._name).inner_text()), "one of them the judge")
        host.wait_for_timeout(1500)
        shot(host, "17-own-end")
        shot(tv, "17-own-end")
        clear_stamps(phones)
        host.wait_for_timeout(5500)
        clear_stamps(phones)
        press(host, button(host, "再来一局", "Play again"))
        ok(until(lambda: phase(host) == "setup") and view(host)["own"]["wrote"] == [me(waiting)], f"{waiting._name}'s pair is still there for the next game")

        for g in phones:
            wide = sideways(g)
            ok(not wide, f"{g._name}: nothing sticks out sideways, in any frame ({wide})")
        for g in phones + [tv]:
            errs = [e for e in g._errs if "favicon" not in e]
            ok(not errs, f"{g._name}: no errors ({errs[:2]})")
        browser.close()
    print(f"\n{len(fails)} failure(s)" if fails else "\nall passed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
