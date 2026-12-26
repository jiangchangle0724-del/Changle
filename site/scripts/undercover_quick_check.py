"""谁是卧底's quick game (快局) on one phone, with twelve at the table (against the local site, port 5173).

usage: python3 scripts/undercover_quick_check.py [base_url]   (UI_LANG=en WIDTH=320 for English on a small phone;
       ENGINE=webkit for Safari's engine; SIDE=1 for a phone on its side; the live site works too: https://changle.ca/)

Twelve players make it a quick game by themselves, with two undercovers; the sheet can make it a full
one and back. Every card opens with three small questions on it, clear of the finger, and says nothing
about whose side anybody is on; two of them are on the table when it's their turn. One lap, and one
more if they like; then two are arrested together: a third tap lets the first one go, and it takes
both to hold the button. They go under the lamp one after another, whoever had nothing to do with it
first, also after a reload half way. One of the two caught: the civilians win. Next game nobody is
caught: the undercovers win, and the photo says who got away. Then one with a blank, who goes last and
still has a guess. Nothing scrolls sideways, and no page logs an error. Screenshots go to
local-shots/undercover-quick/.
"""
import json, os, re, sys
from playwright.sync_api import sync_playwright

import undercover_local_check as L
from undercover_local_check import BASE, ENGINE, LANG, T, arrest, fails, head, ok, on_stage, press, speaking, tap, text, until, word_on, zh

SIDE = os.environ.get("SIDE") == "1"
WIDTH, HEIGHT = (844, 390) if SIDE else (L.WIDTH, 760 if L.WIDTH > 340 else 568)
L.OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "local-shots", "undercover-quick")
os.makedirs(L.OUT, exist_ok=True)
L.NAMES = NAMES = ["Steve", "小雨", "Kevin", "阿强", "Lily", "大鹏", "Mia", "王小明", "Christopher", "阿May", "老陈", "Zoe"]
PLAYERS = [{"id": f"p{i}", "name": n} for i, n in enumerate(NAMES)]


def shot(pg, tag):
    pg.screenshot(path=os.path.join(L.OUT, f"{LANG}-{'side' if SIDE else WIDTH}-{tag}{'-safari' if ENGINE == 'webkit' else ''}.png"))


def open_card(pg):
    """what's on the card, held open: the word, the hints, and whether the finger is on top of them"""
    return pg.evaluate(
        """() => {
          const card = document.querySelector('.uc-card'), face = card?.querySelector('.uc-card-word');
          if (!face || !card.hasAttribute('data-face')) return null;
          const tips = [...face.querySelectorAll('.uc-card-tips i')];
          const paper = card.querySelector('.is-face').getBoundingClientRect();
          const last = tips.at(-1)?.getBoundingClientRect();
          return { word: face.querySelector('strong').innerText.replace(/\\n/g, ' ').trim(), tips: tips.map((x) => x.innerText.trim()),
            last: last?.bottom, top: paper.top, wide: Math.max(...[...face.querySelectorAll('strong, em, i')].map((x) => x.scrollWidth - x.clientWidth)),
            out: [...face.querySelectorAll('strong, em, i, small, b')].some((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && (r.left < paper.left + 6 || r.right > paper.right - 6 || r.bottom > paper.bottom); }) };
        }"""
    )


def deal(pg, tag=None):
    """The phone goes round. Returns everyone's word (None: the blank) and hints."""
    words, tips = {}, {}
    for i, name in enumerate(NAMES):
        until(lambda: L.holder(pg) == name)
        pg.wait_for_timeout(200)
        if tag and i == 0:
            shot(pg, f"{tag}-shut")
        # where a thumb goes: on the fingerprint
        finger = pg.evaluate("() => { const r = document.querySelector('.uc-card .uc-card-print').getBoundingClientRect(); return r.top + r.height / 2; }")
        def look():
            # (an engine with no graphics chip takes its time to turn it over)
            until(lambda: open_card(pg), 3000)
            pg.wait_for_timeout(350)
            if tag and i < 3:
                shot(pg, f"{tag}-open{i}")
            return open_card(pg)
        got = press(pg, ".uc-card", 200, look)
        if not got:
            ok(False, f"{name}'s card opens")
            continue
        words[name] = None if got["word"] == T("没有词", "No word") else got["word"]
        tips[name] = got["tips"]
        if i == 0:
            ok(got["last"] < finger - 20, f"the hints are clear of the finger (they end at {got['last']:.0f}, the finger is at {finger:.0f})")
            ok(got["top"] >= 0 and not got["out"] and got["wide"] <= 1, f"the open card is on the screen, and all of it on the card ({got})")
        tap(pg, "记住了", "Got it")
    return words, tips


def to_line_up(pg):
    tap(pg, "三二一", "3, 2, 1")
    until(lambda: pg.locator(".uc-count").count() > 0)
    pg.locator(".uc-count").click()
    until(lambda: T("被指最多的", "Which ") in head(pg))
    pg.wait_for_timeout(500)


def pick(pg, *names):
    for n in names:
        on_stage(pg, n).click()
        pg.wait_for_timeout(160)


def lamp(pg):
    """the dark, then the stamp: who it was, and what is said under it"""
    until(lambda: T("的真实身份是", "is really") in head(pg), 4000)
    until(lambda: pg.locator(".uc-stamp").count() > 0, 7000)
    pg.wait_for_timeout(900)
    return pg.locator(".uc-stamp").inner_text(), pg.locator(".uc-words .uc-sub").inner_text()


def main():
    with sync_playwright() as p:
        proxy = os.environ.get("HTTPS_PROXY") if "127.0.0.1" not in BASE else None
        browser = getattr(p, ENGINE).launch(**({"proxy": {"server": proxy}} if proxy else {}))
        ctx = browser.new_context(viewport={"width": WIDTH, "height": HEIGHT}, device_scale_factor=2, has_touch=True, is_mobile=True)
        if "127.0.0.1" not in BASE:
            ctx.route(re.compile(r"cloudflareinsights|cdn-cgi/rum|/api/ev"), lambda r: r.fulfill(status=204, body=""))
        pg = ctx.new_page()
        pg.add_init_script(
            "if (!localStorage.getItem('lazysusan.settings.v1')) localStorage.setItem('lazysusan.settings.v1', %s); sessionStorage.setItem('lazysusan.entered','1');"
            % json.dumps(json.dumps({"lang": LANG, "sound": False, "music": False, "customPenalty": "", "players": PLAYERS}))
        )
        pg.add_init_script(
            """window.__wide = [];
            addEventListener('DOMContentLoaded', () => {
              const look = () => {
                const e = document.documentElement;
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
        ok(says() == T("日常词 · 12 人，2 个卧底 · 快局", "Everyday words · 12 players, 2 undercovers · Quick game"), f"twelve at the table: a quick game by itself ({says()})")
        shot(pg, "00-setup")
        pg.locator(".game-setup").click()
        pg.wait_for_timeout(500)
        pg.get_by_role("button", name=re.compile("^" + T("整局", "Full game"))).scroll_into_view_if_needed()
        shot(pg, "01-choices")
        tap(pg, "整局", "Full game")
        ok(until(lambda: says() == T("日常词 · 12 人，3 个卧底 · 整局", "Everyday words · 12 players, 3 undercovers · Full game")), f"or a full one ({says()})")
        tap(pg, "快局", "Quick game")
        tap(pg, "好了", "Done")
        until(lambda: not pg.locator("dialog.ui-sheet[open], .ui-sheet[open]").count())
        pg.wait_for_timeout(300)

        tap(pg, "发词", "Deal the words")
        words, tips = deal(pg, "02-card")
        held = list(words.values())
        civ_word = max(set(held), key=held.count)
        uc = [n for n, w in words.items() if w != civ_word]
        civ = [n for n in NAMES if n not in uc]
        ok(len(words) == 12 and len(uc) == 2, f"twelve words dealt, two of them the other one ({uc})")
        ok(all(len(set(t)) == 3 for t in tips.values()), "three hints on every card")
        ok(len({x for n in NAMES[:4] for x in tips[n]}) == 12, "and the first four have twelve different ones")

        first = speaking(pg)
        on_table = pg.locator(".uc-hints b").all_inner_texts()
        ok(on_table == tips[first][:2], f"{first} starts, with two of the card's hints on the table ({on_table})")
        shot(pg, "03-talk")
        tap(pg, "下一个", "Next")
        ok(until(lambda: T("时间到", "Time's up") in text(pg), 17000), "after fifteen seconds it says so, and waits")
        shot(pg, "03-late")
        ok(T("第 1 轮", "Round 1") not in text(pg), "there's no talk of rounds")
        # 忘了词: the hints are on it there too
        tap(pg, "忘了自己的词", "Forgot your word")
        pg.locator(".ui-sheet .who", has_text="Kevin").first.click()
        pg.wait_for_timeout(500)
        shot(pg, "04-peek-shut")
        def peek():
            until(lambda: open_card(pg), 3000)
            pg.wait_for_timeout(350)
            shot(pg, "04-peek")
            return pg.locator(".ui-sheet .uc-card-tips i").all_inner_texts()
        ok(press(pg, ".ui-sheet .uc-card-print", 200, peek) == tips["Kevin"], "Kevin's card again, with the same hints")
        pg.go_back()
        until(lambda: pg.locator(".ui-sheet").count() == 0 or not pg.locator(".ui-sheet").first.is_visible())
        tap(pg, "都说完了", "All done")
        pg.wait_for_timeout(500)
        ok(T("抓对 1 个，平民就赢", "get 1 right and the civilians win") in text(pg), "before anybody points: how many go, and how many have to be right")
        shot(pg, "05-open")
        tap(pg, "再说一圈", "Another lap")
        ok(speaking(pg) and T("第 2 轮", "Round 2") in text(pg), "another lap, for a table that isn't sure")
        tap(pg, "都说完了", "All done")

        to_line_up(pg)
        shot(pg, "06-line-up")
        pick(pg, civ[0])
        ok(until(lambda: civ[0] in head(pg) and T("还差 1 个", "1 more") in head(pg)), f"one picked out, one to go ({head(pg)})")
        pick(pg, civ[1], uc[0])
        ok(until(lambda: civ[1] in head(pg) and uc[0] in head(pg) and civ[0] not in head(pg)), f"a third lets the first one go ({head(pg)})")
        shot(pg, "07-suspects")
        press(pg, ".uc-hold", 260)
        pg.wait_for_timeout(300)
        ok(pg.locator(".uc-hold").count() == 1, "let go half way: nobody is arrested")
        tap(pg, "重选", "Start over")
        pick(pg, uc[0], civ[1])
        press(pg, ".uc-hold", 1050)
        until(lambda: T("的真实身份是", "is really") in head(pg), 4000)
        shot(pg, "08-dark")
        side, sub = lamp(pg)
        ok(side == T("平民", "Civilian") and T("还有 1 个没揭晓", "1 more to go") in sub, f"{civ[1]} first, who had nothing to do with it ({side}: {sub})")
        shot(pg, "09-first")
        pg.reload(wait_until="networkidle")
        tap(pg, "继续这局", "Pick it up")
        ok(until(lambda: pg.locator(".uc-stamp").count() > 0 and T("还有 1 个没揭晓", "1 more to go") in text(pg)), "after a reload the other one is still waiting")
        tap(pg, "下一个是谁", "Who's next")
        side, sub = lamp(pg)
        ok(side == T("卧底", "Undercover") and sub == T("2 个里抓到 1 个，平民赢", "1 of 2 caught. Civilians win"), f"then {uc[0]}: one of the two is enough ({side}: {sub})")
        shot(pg, "10-second")
        tap(pg, "看结案", "Close the case")
        ok(until(lambda: T("平民赢了", "civilians win") in head(pg)), "the civilians win")
        tags = pg.locator(".uc-p-name small").all_inner_texts()
        ok(sorted(x for x in tags if x) == sorted([T("卧底", "Undercover"), T("漏网", "Got away")]), f"the photo says who was caught and who got away ({tags})")
        pg.wait_for_timeout(1200)
        shot(pg, "11-end")

        # nobody caught
        tap(pg, "再来一局", "Play again")
        pg.wait_for_timeout(400)
        ok(T("快局", "Quick game") in says(), "the next one is a quick one too")
        tap(pg, "发词", "Deal the words")
        words, _ = deal(pg)
        held = list(words.values())
        civ_word = max(set(held), key=held.count)
        uc = [n for n, w in words.items() if w != civ_word]
        civ = [n for n in NAMES if n not in uc]
        speaking(pg)
        tap(pg, "都说完了", "All done")
        to_line_up(pg)
        pick(pg, *civ[2:4])
        press(pg, ".uc-hold", 1050)
        lamp(pg)
        tap(pg, "下一个是谁", "Who's next")
        side, sub = lamp(pg)
        ok(sub == T("一个都没抓到，卧底赢", "None of them caught. The undercover side wins"), f"two civilians arrested: {sub}")
        tap(pg, "看结案", "Close the case")
        ok(until(lambda: T("卧底赢了", "undercovers win") in head(pg)), "the undercovers win")
        pg.wait_for_timeout(900)
        shot(pg, "12-got-away")

        # with a blank: one undercover, and the blank goes last
        tap(pg, "再来一局", "Play again")
        pg.locator(".game-setup").click()
        pg.get_by_role("button", name=re.compile("^" + T("加一个白板", "Add a blank"))).click()
        tap(pg, "好了", "Done")
        ok(until(lambda: T("12 人，1 个卧底", "12 players, 1 undercover") in says()), f"a blank takes the place of one undercover ({says()})")
        until(lambda: not pg.locator("dialog.ui-sheet[open], .ui-sheet[open]").count())
        pg.wait_for_timeout(300)
        tap(pg, "发词", "Deal the words")
        words, tips = deal(pg)
        blank = next(n for n, w in words.items() if w is None)
        held = [w for w in words.values() if w]
        civ_word = max(set(held), key=held.count)
        uc = next(n for n, w in words.items() if w and w != civ_word)
        any_kind = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data", "ucTips.ts"), encoding="utf-8").read().split("  any: [")[1].split("\n  ],")[0]
        ok(all(json.dumps(x, ensure_ascii=False) in any_kind for t in tips.values() for x in t), "with a blank at the table no hint says what kind of thing the word is")
        speaking(pg)
        tap(pg, "都说完了", "All done")
        to_line_up(pg)
        pick(pg, blank, uc)
        press(pg, ".uc-hold", 1050)
        side, sub = lamp(pg)
        ok(side == T("卧底", "Undercover"), f"the undercover first ({side}: {sub})")
        tap(pg, "下一个是谁", "Who's next")
        side, sub = lamp(pg)
        ok(side == T("白板", "Blank"), f"then the blank ({side}: {sub})")
        tap(pg, "猜平民的词", "Guess the word")
        pg.wait_for_timeout(400)
        press(pg, ".uc-card", 520)
        tap(pg, "没猜中", "Wrong")
        ok(until(lambda: T("一个不剩，全抓到了，平民赢", "That's all of them. Civilians win") in text(pg)), "a wrong guess: that's all of them")
        shot(pg, "13-blank-wrong")
        tap(pg, "看结案", "Close the case")
        ok(until(lambda: T("平民赢了", "civilians win") in head(pg)), "the civilians win")

        wide = pg.evaluate("() => window.__wide")
        ok(not wide, f"nothing has stuck out sideways, in any frame ({wide})")
        # (no rooms server beside the local site: the page asks it for things this game does without)
        errs = [e for e in errs if ("127.0.0.1" in BASE or "inline script" not in e) and "ERR_CONNECTION_REFUSED" not in e]
        ok(not errs, f"no errors on the page ({errs[:3]})")
        browser.close()
    print("\n" + ("FAILED: " + "; ".join(fails) if fails else "all good"))
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
