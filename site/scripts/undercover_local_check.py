"""谁是卧底 on one phone: a night of it, start to finish (against the local site, port 5173).

usage: python3 scripts/undercover_local_check.py [base_url]   (UI_LANG=en WIDTH=320 for English on a small phone;
       ENGINE=webkit for Safari's engine; the live site works too: https://changle.ca/)

Seven at the table, one undercover and a blank. A quick tap on the word card shows nothing and says
to hold it; held, the word is there, let go, it is gone from the page too. The first player doesn't
know the word and asks for a fresh pair (换一组词): the deal starts again. A push of the table goes
on to the next speaker. Someone forgets their word and holds their card again in the sheet
(忘了词), which the phone's back button closes. In the vote a slip of the thumb outs nobody: an
arrest is held, and let go half way it's nothing. The table ties: a run-off between those two only,
then a second tie, and nobody goes; round 2 never opens with the blank. The page is reloaded and
the game picks up. The blank is voted out and guesses wrong; the game goes on until the undercover
is caught. The next game the blank guesses right and wins alone: everyone else drinks. The case
file is saved as a picture. From the second game on the words to play with are on the table: a game
with 温哥华的词, then one with somebody's own (自己出题): Kevin writes two words, judges and isn't
dealt in; the first player sends them back for others; he stands in the photo at the end in his
wig, and the next one round the table writes the next pair. No page scrolls sideways or logs an
error. Screenshots go to local-shots/undercover-local/.
"""
import json, os, re, sys, time
from playwright.sync_api import sync_playwright

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173/")
LANG = "en" if os.environ.get("UI_LANG", "zh") == "en" else "zh"
WIDTH = int(os.environ.get("WIDTH", "390"))
ENGINE = os.environ.get("ENGINE", "chromium")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "local-shots", "undercover-local")
os.makedirs(OUT, exist_ok=True)
NAMES = ["Steve", "小雨", "Kevin", "阿强", "Lily", "大鹏", "Mia"]
PLAYERS = [{"id": f"p{i}", "name": n} for i, n in enumerate(NAMES)]
fails = []
zh = LANG == "zh"


def T(z, e):
    return z if zh else e


def ok(cond, msg):
    print(("ok   " if cond else "FAIL ") + msg, flush=True)
    if not cond:
        fails.append(msg)
    return cond


def until(fn, timeout=7000, step=100):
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


def shot(pg, tag):
    pg.screenshot(path=os.path.join(OUT, f"{LANG}-{WIDTH}-{tag}{'-safari' if ENGINE == 'webkit' else ''}.png"))


def text(pg):
    return pg.evaluate("() => document.body.innerText")


def head(pg):
    return pg.locator(".uc-words .uc-head").inner_text().replace("\n", " ").strip()


def tap(pg, z, e):
    """the button with these words (the start of them will do)"""
    b = pg.get_by_role("button", name=re.compile("^" + re.escape(T(z, e))))
    until(lambda: b.count() > 0 and b.first.is_enabled(), 15000)
    b.first.click(timeout=12000)
    pg.wait_for_timeout(120)


def on_stage(pg, name):
    return pg.locator(f".uc-p-hit[aria-label^={json.dumps(name, ensure_ascii=False)}]")


def press(pg, sel, ms, during=None):
    """a finger down on it for so long"""
    b = pg.locator(sel).first.bounding_box()
    pg.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    pg.mouse.down()
    pg.wait_for_timeout(ms)
    got = during() if during else None
    pg.mouse.up()
    return got


def word_on(pg, scope=""):
    # read in one go: the word leaves the page as the card turns back
    return pg.evaluate("(q) => (document.querySelector(q)?.innerText ?? '').replace(/\\n/g, ' ').trim()", f"{scope} .uc-card-word strong".strip())


def holder(pg):
    return until(lambda: next((n for n in NAMES if n in head(pg)), None))


def deal_all(pg, first=False, judge=None):
    """The phone goes round: everyone (but the judge) holds their card. Returns who holds which word (None for the blank)."""
    words = {}
    for i, name in enumerate(n for n in NAMES if n != judge):
        until(lambda: holder(pg) == name)
        pg.wait_for_timeout(250)
        if first and i == 0:
            press(pg, ".uc-card", 60)
            ok(until(lambda: T("按住，别松手", "Keep holding") in text(pg)), "a quick tap says to keep holding")
            pg.wait_for_timeout(400)
            ok(until(lambda: not word_on(pg), 1500) and pg.locator(".game-actions button").first.is_disabled(), "and shows no word")
        got = press(pg, ".uc-card", 520, lambda: until(lambda: word_on(pg), 2500))
        # the blank has no word to swap: then the next one asks
        if first and got != T("没有词", "No word"):
            ok(bool(got), f"held, the word is there ({got})")
            ok(until(lambda: pg.locator(".uc-card-word").count() == 0), "let go, and it's off the page")
            shot(pg, "01-seen")
            tap(pg, "不认识这个词", "Don't know it")
            ok(until(lambda: T("换了一组新词", "A fresh pair") in text(pg)), "a fresh pair: the deal starts again from the first player")
            shot(pg, "02-fresh-pair")
            return deal_all(pg)
        words[name] = None if got == T("没有词", "No word") else got
        tap(pg, "记住了", "Got it")
    return words


def speaking(pg):
    """whoever the table stopped on"""
    tap(pg, "别转了", "Stop there")
    return until(lambda: next((n for n in NAMES if n in head(pg)), None))


def to_vote(pg):
    if pg.get_by_role("button", name=re.compile("^" + T("都说完了", "All done"))).count():
        tap(pg, "都说完了", "All done")
    tap(pg, "三二一", "Three, two")
    until(lambda: pg.locator(".uc-count").count() > 0)
    pg.locator(".uc-count").click()
    until(lambda: T("谁被指得最多", "Who has the most") in head(pg))
    pg.wait_for_timeout(500)


def arrest(pg, name):
    on_stage(pg, name).click()
    until(lambda: name in head(pg))
    before = pg.evaluate("() => window.__said.length")
    press(pg, ".uc-hold", 1050)
    # (the dark lasts two seconds: the page itself keeps what was said, for an engine too busy to be asked in time)
    ok(until(lambda: pg.evaluate("([n, w]) => window.__said.slice(n).some((t) => t.includes(w))", [before, T("的真实身份是", "is really")]), 6000), f"{name} is arrested, and the lamp goes out")
    until(lambda: pg.locator(".uc-stamp").count() > 0, 6000)
    pg.wait_for_timeout(800)


def clear_stamp(pg):
    for _ in range(12):
        if pg.locator(".stamp-layer").count() == 0:
            return
        b = pg.locator(".stamp-layer button")
        try:
            b.first.click(timeout=1000)
        except Exception:
            pass
        pg.wait_for_timeout(400)


def van_words():
    """every word of the 温哥华 bank, as its cards say them"""
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data", "undercover.ts"), encoding="utf-8").read()
    bank = src[src.index("export const VAN_PAIRS") :]
    bank = bank[: bank.index("\n];")]
    return {json.loads(f'"{w}"') for w in re.findall(r'"((?:[^"\\]|\\.)*)"', bank)}


def main():
    with sync_playwright() as p:
        proxy = os.environ.get("HTTPS_PROXY") if "127.0.0.1" not in BASE else None
        browser = getattr(p, ENGINE).launch(**({"proxy": {"server": proxy}} if proxy else {}))
        ctx = browser.new_context(viewport={"width": WIDTH, "height": 760 if WIDTH > 340 else 568}, device_scale_factor=2, has_touch=True, is_mobile=True)
        if "127.0.0.1" not in BASE:
            # the live site counts people, not us (AGENTS.md, "Checking the live site")
            ctx.route(re.compile(r"cloudflareinsights|cdn-cgi/rum|/api/ev"), lambda r: r.fulfill(status=204, body=""))
        pg = ctx.new_page()
        pg.add_init_script(
            "if (!localStorage.getItem('lazysusan.settings.v1')) localStorage.setItem('lazysusan.settings.v1', %s); sessionStorage.setItem('lazysusan.entered','1');"
            % json.dumps(json.dumps({"lang": LANG, "sound": False, "music": False, "customPenalty": "", "players": PLAYERS}))
        )
        # every frame of the night: nothing may stick out sideways, not even for the moment a stamp lands
        # (a phone zooms the whole page out to show it)
        pg.add_init_script(
            """window.__wide = []; window.__said = [];
            addEventListener('DOMContentLoaded', () => {
              const look = () => {
                const e = document.documentElement;
                const words = document.querySelector('.uc-words')?.innerText.replace(/\\s+/g, ' ') ?? '';
                if (words !== __said.at(-1)) __said.push(words);
                if (e.scrollWidth > e.clientWidth + 1 && __wide.length < 5) __wide.push(e.scrollWidth + ' at ' + (document.querySelector('.uc-words')?.innerText ?? '').slice(0, 40));
                requestAnimationFrame(look);
              };
              look();
            });"""
        )
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto(BASE + "#/g/undercover", wait_until="networkidle")
        pg.wait_for_selector(".uc-body", state="attached")
        pg.wait_for_timeout(1200)

        says = lambda: pg.locator(".game-setup-says").inner_text()
        ok(says() == T("日常词 · 7 人，2 个卧底", "Everyday words · 7 players, 2 undercovers"), f"it opens on the table, ready to deal ({says()})")
        shot(pg, "00-setup")
        pg.locator(".game-setup").click()
        pg.get_by_role("button", name=re.compile("^" + T("加一个白板", "Add a blank"))).click()
        shot(pg, "00-choices")
        tap(pg, "好了", "Done")
        ok(until(lambda: says() == T("日常词 · 7 人，1 个卧底 · 加一个白板", "Everyday words · 7 players, 1 undercover · One blank")), f"a blank takes the place of one undercover ({says()})")
        until(lambda: not pg.locator("dialog.ui-sheet[open], .ui-sheet[open]").count())
        pg.wait_for_timeout(300)
        tap(pg, "发词", "Deal the words")
        words = deal_all(pg, first=True)
        blank = next(n for n, w in words.items() if w is None)
        held = [w for w in words.values() if w]
        civ_word = max(set(held), key=held.count)
        uc = next(n for n, w in words.items() if w and w != civ_word)
        ok(len(words) == 7 and held.count(civ_word) == 5, f"seven words dealt: the blank is {blank}, the undercover {uc}")

        first = speaking(pg)
        ok(first and first != blank, f"the table stops on {first}, not on the blank")
        # a push to the left: the next one along comes round to the front
        after = NAMES[(NAMES.index(first) + 1) % 7]
        pg.wait_for_timeout(700)
        cy = pg.evaluate("() => parseFloat(getComputedStyle(document.querySelector('.uc-stage')).getPropertyValue('--uc-cy')) + parseFloat(getComputedStyle(document.querySelector('.uc-stage')).getPropertyValue('--uc-r')) * 0.7")
        pg.mouse.move(WIDTH * 0.66, cy)
        pg.mouse.down()
        for i in range(1, 11):
            pg.mouse.move(WIDTH * (0.66 - 0.03 * i), cy)
            pg.wait_for_timeout(16)
        pg.mouse.up()
        ok(until(lambda: after in head(pg)), f"a push of the table goes on to {after}")
        shot(pg, "03-talk")

        # 忘了词: Kevin holds his card again in the sheet; the back button closes it
        tap(pg, "忘了自己的词", "Forgot your word")
        ok(until(lambda: pg.locator(".ui-sheet").count() > 0 and pg.locator(".ui-sheet").first.is_visible()), "the 'check your word' sheet opens")
        pg.locator(".ui-sheet .who", has_text="Kevin").first.click()
        pg.wait_for_timeout(400)
        seen = press(pg, ".ui-sheet .uc-card", 520, lambda: word_on(pg, ".ui-sheet"))
        ok(seen == (words["Kevin"] or T("没有词", "No word")), f"Kevin sees his own word ({seen})")
        shot(pg, "04-peek")
        pg.go_back()
        ok(until(lambda: pg.locator(".ui-sheet").count() == 0 or not pg.locator(".ui-sheet").first.is_visible()), "the phone's back button closes it")
        ok("/g/undercover" in pg.url and after in head(pg), f"and the game stays where it was ({pg.url})")

        # the vote: a slip outs nobody
        to_vote(pg)
        a, b = [n for n in NAMES if n not in (blank, uc)][:2]
        on_stage(pg, a).click()
        ok(until(lambda: a in head(pg)), f"a tap on {a} only asks")
        press(pg, ".uc-hold", 260)
        pg.wait_for_timeout(500)
        ok(a in head(pg) and pg.locator(".uc-hold").count() == 1, "let go half way: nobody is arrested")
        shot(pg, "05-suspect")
        tap(pg, "换人", "Not them")

        # a tie: the run-off between those two only, then a second tie and nobody goes
        tap(pg, "平票了", "It's a tie")
        for n in (a, b):
            on_stage(pg, n).click()
        shot(pg, "06-tied")
        tap(pg, "加赛", "Run-off")
        ok(speaking(pg) in (a, b), "the run-off: only the tied describe again")
        to_vote(pg)
        ok(pg.locator(".uc-p:not([data-away])").count() == 2, "and only they are in the line-up")
        shot(pg, "07-runoff-vote")
        tap(pg, "又平了", "Tied again")
        first2 = speaking(pg)
        ok(first2 and first2 != blank and T("第 2 轮", "Round 2") in text(pg), f"round 2, nobody out, and the blank doesn't open it ({first2})")

        # the page goes away and comes back
        wide = pg.evaluate("() => window.__wide")
        ok(not wide, f"so far nothing has stuck out sideways, in any frame ({wide})")
        pg.reload(wait_until="networkidle")
        tap(pg, "继续这局", "Pick it up")
        ok(until(lambda: first2 in head(pg)), "after a reload the game picks up where it was")

        # the blank is voted out and guesses wrong: the game goes on
        to_vote(pg)
        arrest(pg, blank)
        ok(T("白板", "Blank") in pg.locator(".uc-stamp").inner_text(), "it was the blank")
        shot(pg, "08-blank")
        tap(pg, "猜平民的词", "Guess the word")
        pg.wait_for_timeout(400)
        got = press(pg, ".uc-card", 520, lambda: until(lambda: word_on(pg), 2500))
        ok(got == civ_word, f"on the card: the civilians' word ({got})")
        shot(pg, "09-guess")
        tap(pg, "没猜中", "Wrong")
        ok(until(lambda: T("没猜中，游戏接着玩", "Wrong. The game goes on") in text(pg)), "a wrong guess: the game goes on")
        tap(pg, "下一轮", "Next round")
        speaking(pg)
        ok(pg.locator(".uc-p[data-out]").count() == 1, f"{blank} is behind bars")
        to_vote(pg)
        arrest(pg, uc)
        ok(T("卧底", "Undercover") in pg.locator(".uc-stamp").inner_text(), "the undercover is caught")
        shot(pg, "10-undercover")
        tap(pg, "看结案", "Close the case")
        ok(until(lambda: T("平民赢了", "civilians win") in head(pg)), "the civilians win")
        ok(pg.locator(".stamp-layer").count() == 0, "and nothing covers the end until somebody asks")
        pg.wait_for_timeout(1500)
        shot(pg, "11-end")
        # (a phone without a share sheet: the picture comes on a sheet of its own, lib/handOut.ts)
        tap(pg, "存下结案报告", "Save the case file")
        pg.locator(".picture-out img").wait_for(timeout=30000)
        with pg.expect_download(timeout=30000) as d:
            pg.locator("dialog[open] .ui-sheet-footer button").click()
        path = os.path.join(OUT, f"{LANG}-case.png")
        d.value.save_as(path)
        ok(os.path.getsize(path) > 100_000, f"the case file is a picture ({os.path.getsize(path) // 1024} KB)")
        pg.keyboard.press("Escape")
        pg.locator(".picture-out").wait_for(state="detached")

        # the next game the blank guesses right and wins alone
        tap(pg, "再来一局", "Play again")
        pg.wait_for_timeout(400)
        tap(pg, "发词", "Deal the words")
        words = deal_all(pg)
        blank = next(n for n, w in words.items() if w is None)
        speaking(pg)
        to_vote(pg)
        arrest(pg, blank)
        tap(pg, "猜平民的词", "Guess the word")
        pg.wait_for_timeout(400)
        press(pg, ".uc-card", 520)
        tap(pg, "猜中了", "Got it right")
        ok(until(lambda: T("一个人赢", "wins alone") in head(pg)), "a right guess: the blank wins")
        shot(pg, "12-guess-right")
        tap(pg, "看结案", "Close the case")
        pg.wait_for_timeout(1200)
        tap(pg, "输的喝", "Losers drink")
        ok(until(lambda: pg.locator(".stamp-layer").count() > 0), "the penalty comes when it's asked for")
        pg.wait_for_timeout(500)
        stamp = pg.locator(".stamp-layer").inner_text()
        ok(blank not in stamp and all(n in stamp for n in NAMES if n != blank), f"everyone but the blank drinks ({stamp[:90]!r})")
        shot(pg, "13-penalty")
        clear_stamp(pg)
        ok(until(lambda: pg.get_by_role("button", name=T("再来一局", "Play again")).count() == 1), "and the table can go again")

        # from the second game on, the words to play with are on the table: 温哥华的词
        tap(pg, "再来一局", "Play again")
        chip = lambda z, e: pg.locator(".uc-packs .chip", has_text=T(z, e))
        ok(until(lambda: pg.locator(".uc-packs .chip").count() == 4), "four kinds of words, a tap away")
        chip("温哥华", "Vancouver").click()
        ok(until(lambda: says().startswith(T("温哥华的词", "Vancouver words"))), f"the line follows ({says()})")
        pg.wait_for_timeout(500)
        shot(pg, "14-vancouver")
        tap(pg, "发词", "Deal the words")
        van = van_words()
        words = deal_all(pg)
        held = [w for w in words.values() if w]
        ok(len(words) == 7 and all(w in van for w in held), f"and so do the cards ({sorted(set(held))})")
        civ_word = max(set(held), key=held.count)
        speaking(pg)
        for out in [n for n, w in words.items() if w is None or w != civ_word]:
            to_vote(pg)
            arrest(pg, out)
            if words[out] is None:
                tap(pg, "猜平民的词", "Guess the word")
                pg.wait_for_timeout(400)
                press(pg, ".uc-card", 520)
                tap(pg, "没猜中", "Wrong")
            if pg.get_by_role("button", name=T("下一轮", "Next round")).count():
                tap(pg, "下一轮", "Next round")
                speaking(pg)
        tap(pg, "看结案", "Close the case")
        until(lambda: T("平民赢了", "civilians win") in head(pg))
        pg.wait_for_timeout(900)
        tap(pg, "再来一局", "Play again")

        # 自己出题: whoever the table is turned to writes, judges, and sits it out
        until(lambda: chip("自己出题", "Our own").count() == 1)
        chip("自己出题", "Our own").click()
        ok(until(lambda: "Steve" in head(pg)), f"the first at the table writes unless somebody else is tapped ({head(pg)})")
        on_stage(pg, "Kevin").evaluate("e => e.click()")
        ok(until(lambda: "Kevin" in head(pg)), "a tap on Kevin, and he does")
        pg.wait_for_timeout(1200)
        shot(pg, "15-own")
        tap(pg, "去写词", "Write the words")
        two = pg.locator(".uc-write textarea")
        until(lambda: two.count() == 2)
        deal = lambda: pg.get_by_role("button", name=T("发词", "Deal the words"))
        civ, other, better = T("奶茶", "Bubble tea"), T("咖啡", "Coffee"), T("珍珠奶茶", "Pearl milk tea")
        two.nth(0).fill(civ)
        two.nth(1).fill(f"{civ} ")
        ok(until(lambda: pg.locator(".uc-warn").count() == 1) and deal().is_disabled(), "the same word twice isn't a pair")
        two.nth(1).fill(T("一二三四五六七八九十十一", "a very very very long word"))
        ok(len(two.nth(1).input_value()) == T(10, 20), f"a word stops at what a card has room for ({two.nth(1).input_value()})")
        two.nth(1).fill(other)
        pg.wait_for_timeout(600)
        shot(pg, "16-write")
        two.nth(1).press("Enter")
        until(lambda: "Steve" in head(pg))
        pg.wait_for_timeout(250)
        got = press(pg, ".uc-card", 520, lambda: until(lambda: word_on(pg), 2500))
        ok(got in (civ, other), f"the first card says one of the two ({got})")
        # the page goes away and comes back; they don't know the word: back to Kevin, his words still there to change
        pg.reload(wait_until="networkidle")
        tap(pg, "继续这局", "Pick it up")
        until(lambda: "Steve" in head(pg))
        pg.wait_for_timeout(600)
        press(pg, ".uc-card", 520, lambda: until(lambda: word_on(pg), 2500))
        tap(pg, "不认识这个词", "Don't know it")
        ok(until(lambda: "Kevin" in head(pg) and two.count() == 2 and two.nth(0).input_value() == civ), "not known: the phone goes back to Kevin, with his words as they were")
        two.nth(1).fill(better)
        tap(pg, "发词", "Deal the words")
        words = deal_all(pg, judge="Kevin")
        held = list(words.values())
        ok("Kevin" not in words and sorted((held.count(civ), held.count(better))) == [1, 5], f"six are dealt in, one of them the undercover, and Kevin isn't ({words})")
        ok(held.count(better) == 1, "the undercover has the word he wrote for them")
        speaking(pg)
        ok(pg.locator(".uc-p:not([data-away])").count() == 6, "Kevin isn't at the table either")
        to_vote(pg)
        arrest(pg, next(n for n, w in words.items() if w == better))
        tap(pg, "看结案", "Close the case")
        ok(until(lambda: pg.locator(".uc-p:not([data-away])").count() == 7), "but he is in the photo at the end")
        ok(until(lambda: T("法官", "Judge") in pg.locator(".uc-p-name", has_text="Kevin").inner_text()), "as the judge")
        pg.wait_for_timeout(1500)
        shot(pg, "17-own-end")
        # another game with the same people is a tap away, in a sheet the phone's back button closes
        tap(pg, "换个游戏", "Another game")
        ok(until(lambda: pg.locator(".uc-next .next-up-dish").count() == 4), "three other games, and the way to all of them")
        pg.wait_for_timeout(600)
        shot(pg, "18-another")
        pg.go_back()
        ok(until(lambda: pg.locator(".uc-next").count() == 0 or not pg.locator(".uc-next").first.is_visible()), "and back to the photo")
        pg.wait_for_timeout(400)
        tap(pg, "再来一局", "Play again")
        ok(until(lambda: "阿强" in head(pg)), f"and the next one round the table writes the next pair ({head(pg)})")

        wide = pg.evaluate("() => window.__wide")
        ok(not wide, f"nothing sticks out sideways, in any frame ({wide})")
        # (on the live site Cloudflare puts a script of its own in every page, for telling robots, and the page's policy turns it away: docs/briefs/undercover.md)
        errs = [e for e in errs if "127.0.0.1" in BASE or "inline script" not in e]
        ok(not errs, f"no errors ({errs[:2]})")
        browser.close()
    print(f"\n{len(fails)} failure(s)" if fails else "\nall passed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
