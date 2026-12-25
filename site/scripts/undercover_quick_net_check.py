"""谁是卧底's quick game (快局) online: eight phones and a big screen at one table, against the local
servers (HANDOFF.md, "Run the site locally": the rooms server on 8787 and the site on 5173).

usage: python3 scripts/undercover_quick_net_check.py [base_url]   (TV_LANG=en for an English TV)

Eight at the table make it a quick game by themselves, with two undercovers; the host's sheet can
make it a full one and back. Every card has three small questions on it. Everyone writes their line
at the same time, and nobody's phone is told anybody else's before the last one is in; then every
phone shows all of them, and a tap on a line is the way to a vote. The two with the most votes are
arrested together and go under the lamp one after another, whoever had nothing to do with it first;
a double tap skips nobody. One of the two is enough for the civilians, and the photo says who got
away. Then a game with a blank, who goes last and still has a guess. No phone scrolls sideways, no
page logs an error. Screenshots go to local-shots/undercover-quick-net/.
"""
import json, os, re, sys
from playwright.sync_api import sync_playwright

import undercover_net_check as N
from undercover_net_check import BASE, button, fails, held_word, hold, me, ok, page, phase, press, room, said, sideways, text, until, view, zh

N.OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "local-shots", "undercover-quick-net")
os.makedirs(N.OUT, exist_ok=True)
shot = N.shot


def T(pg, z, e):
    return z if zh(pg) else e


def vote(pg, name):
    """tap their line in the list, then the vote itself"""
    b = pg.get_by_role("button", name=T(pg, f"投 {name}", f"Vote {name}"), exact=True)
    for _ in range(4):
        if b.count() == 0:
            press(pg, pg.locator(".uc-lines button", has_text=name))
        if until(lambda: b.count() > 0, 2500):
            break
    return press(pg, b)


def write_all(phones, host, tv=None):
    """everyone hands in a line, all at once; the last one waits for a look round"""
    lines = {}
    for i, g in enumerate(phones):
        inp = g.locator(".uc-form input").first
        until(lambda: inp.is_visible())
        lines[me(g)] = ["有点贵，但是大家都说值得", "上周末刚去过", "我妈肯定不喜欢", "冬天多一点", "一个人也行", "Kids go crazy for it", "说不好，反正很常见", "看心情"][i % 8] + ("" if i < 8 else str(i))
        if i == len(phones) - 1:
            ok(all(set(view(x)["desc"]) <= {me(x)} for x in phones), "nobody's phone has been told anybody else's line")
            ok(until(lambda: len(view(host)["wrote"]) == len(phones) - 1), "all but one are in")
            g.wait_for_timeout(500)
            shot(g, "03-writing")
            shot(host, "03-written")
            if tv:
                shot(tv, "03-writing")
        inp.fill(lines[me(g)])
        press(g, g.locator("form button[type=submit]"))
        until(lambda: me(g) in (view(g).get("wrote") or []) or phase(g) == "vote")
    return lines


def lamp(host, tv):
    until(lambda: host.locator(".uc-stamp").count() > 0, 15000)
    host.wait_for_timeout(1000)
    until(lambda: tv.locator(".uc-stamp").count() > 0, 15000)
    return host.locator(".uc-words .uc-sub").inner_text()


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        tv = page(browser, "tv", os.environ.get("TV_LANG", "zh"), {"width": 1600, "height": 900}, scale=1, mobile=False)
        tv.goto(BASE + "#/tv?g=undercover", wait_until="networkidle")
        tv.wait_for_selector(".tv-code", timeout=10000)
        tv.wait_for_timeout(800)
        code = tv.locator(".tv-code").inner_text().strip()
        people = [("Amy", "zh", 390), ("Ben", "en", 320), ("小林", "zh", 390), ("Dan", "zh", 390), ("Eve", "en", 390), ("Fay", "zh", 390), ("Gus", "zh", 390), ("王小明", "zh", 390)]
        phones = []
        for name, lang, w in people:
            g = page(browser, name, lang, {"width": w, "height": 760 if w > 340 else 568}, still=name not in ("Amy", "Ben"))
            g.goto(BASE + f"#/r/{code}", wait_until="networkidle")
            g.wait_for_timeout(300)
            g.locator(".join-card input").fill(name)
            g.locator(".join-card button[type=submit]").click()
            until(lambda g=g: room(g))
            phones.append(g)
        host, ben = phones[0], phones[1]
        ok(until(lambda: len(room(host)["seats"]) == 8), "eight seated")
        names = {me(g): g._name for g in phones}
        by_id = {me(g): g for g in phones}

        host.locator(".lobby-actions .btn-primary").click()
        ok(all(until(lambda g=g: (view(g) or {}).get("id") == "undercover") for g in phones), "every phone is in the game")
        v = view(host)
        ok(v["pace"] == "quick" and v["uc"] == 2, f"eight at the table: a quick game by itself, two undercovers ({v['pace']}, {v['uc']})")
        ok(until(lambda: "8 人，2 个卧底 · 快局" in text(phones[2])), "everybody's phone says so")
        press(host, host.locator(".game-setup"))
        host.wait_for_timeout(500)
        press(host, host.get_by_role("button", name=re.compile("^整局")))
        ok(until(lambda: view(host)["pace"] == "full"), "the host can make it a full one")
        shot(host, "00-choices")
        press(host, host.get_by_role("button", name=re.compile("^快局")))
        ok(until(lambda: view(host)["pace"] == "quick"), "and back")
        press(host, button(host, "好了", "Done"))
        host.wait_for_timeout(400)
        press(host, button(host, "发词", "Deal the words"))
        ok(all(until(lambda g=g: phase(g) == "word") for g in phones), "the words are dealt")
        ok(all(len(view(g)["tips"]) == 3 for g in phones), "three hints for everyone")
        ok(not view(tv).get("tips") and not view(tv)["myWord"], "and none for the big screen")
        for g in phones:
            def look(g=g):
                g.wait_for_timeout(250)
                if g in (host, ben):
                    shot(g, "02-card")
                return g.locator(".uc-card:not(.is-mini) .uc-card-tips i").all_inner_texts()
            got = hold(g, ms=460, during=look)
            if g in (host, ben):
                ok(len(got) == 3, f"{g._name}'s card has them ({got})")
        ok(all(until(lambda g=g: phase(g) == "talk") for g in phones), "everyone has read their word: the writing starts")
        views = {me(g): view(g) for g in phones}
        words = [x["myWord"]["zh"] for x in views.values()]
        civ_word = max(set(words), key=words.count)
        civs = [pid for pid, x in views.items() if x["myWord"]["zh"] == civ_word]
        ucs = [pid for pid in by_id if pid not in civs]
        ok(len(ucs) == 2, f"two undercovers ({[names[x] for x in ucs]})")
        ok(all(until(lambda g=g: g.locator(".uc-form input").count() == 1) for g in phones), "every phone has somewhere to write")

        # 忌爆字, and the hints beside it; the word again from the corner
        inp = host.locator(".uc-form input").first
        inp.fill(f"就是{view(host)['myWord']['zh']}")
        ok(until(lambda: host.locator(".uc-warn").is_visible()) and host.locator("form button[type=submit]").is_disabled(), "a line with the word in it can't be sent")
        shot(host, "02-write")
        inp.fill("")
        shot(ben, "02-write")
        def corner():
            host.wait_for_timeout(250)
            shot(host, "02-corner")
            return host.locator(".uc-card.is-mini .uc-card-tips i").all_inner_texts()
        ok(len(hold(host, ".uc-card.is-mini", 300, corner)) == 3, "the card in the corner has the hints too")

        lines = write_all(phones, host, tv)
        ok(all(until(lambda g=g: phase(g) == "vote") for g in phones), "the last one is in: the vote")
        ok(until(lambda: host.locator(".uc-lines li").count() == 8) and all(x in text(host) for x in lines.values()), "every line is on every phone")
        host.wait_for_timeout(900)
        for g in (host, ben, tv):
            shot(g, "04-vote")
        ok(host.locator(".uc-lines button:disabled").count() == 1, "all but your own can be tapped")
        ok("抓对 1 个平民就赢" in text(host), "it says what it takes to win")

        # the most votes: an undercover (4), then a civilian (3), then one for somebody else
        u, c = ucs[0], next(x for x in civs if x != me(host))
        other = next(x for x in civs if x not in (c, me(host)))
        voters = [x for x in by_id if x not in (u, c)]
        plan = {u: c, c: u, voters[0]: u, voters[1]: u, voters[2]: u, voters[3]: c, voters[4]: c, voters[5]: other if voters[5] != other else ucs[1]}
        for pid, target in plan.items():
            vote(by_id[pid], names[target])
            if pid == voters[0]:
                by_id[pid].wait_for_timeout(200)
        ok(until(lambda: phase(host) == "reveal"), "all voted: the count")
        host.wait_for_timeout(1500)
        shot(host, "05-count")
        shot(tv, "05-count")
        sub = lamp(host, tv)
        v = view(host)
        ok(v["out"]["pid"] == c and v["held"] == 1 and v["winner"] is None, f"{names[c]} first, who had nothing to do with it")
        ok("抓错人了。还有 1 个没揭晓" in sub and "还有 1 个没揭晓" in text(tv), f"and one more to come ({sub})")
        shot(host, "06-first")
        shot(ben, "06-first")
        shot(tv, "06-first")
        nxt = button(host, "下一个是谁？", "Who's next?")
        until(lambda: nxt.count() > 0)
        nxt.first.dblclick()
        host.wait_for_timeout(700)
        ok(view(host)["nth"] == 2 and phase(host) == "reveal", "a double tap skips nobody")
        ok(until(lambda: said(host, "的真实身份是")), "the lamp goes out again, without another count")
        sub = lamp(host, tv)
        ok("2 个里抓到 1 个，平民赢" in sub, f"then {names[u]}: one of the two is enough ({sub})")
        shot(host, "07-second")
        shot(tv, "07-second")
        press(host, button(host, "看结案", "Close the case"))
        ok(until(lambda: phase(host) == "end" and view(host)["winner"] == "civ"), "the civilians win")
        ok(until(lambda: "漏网" in text(host) and "漏网" in text(tv)), "and the photo says who got away")
        host.wait_for_timeout(1500)
        shot(host, "08-end")
        shot(tv, "08-end")
        # (whoever lost has a drink to own up to first)
        until(lambda: any(g.locator(".stamp-layer").count() for g in phones), 9000)
        N.clear_stamps(phones)
        press(host, button(host, "复盘", "Replay"))
        ok(until(lambda: "被捕：" in text(host)), "the replay says who was arrested")
        host.wait_for_timeout(400)
        shot(host, "09-replay")
        host.go_back()
        host.wait_for_timeout(500)

        # with a blank
        press(host, button(host, "再来一局", "Play again"))
        until(lambda: phase(host) == "setup")
        press(host, host.locator(".game-setup"))
        press(host, host.get_by_role("button", name=re.compile("^加一个白板")))
        ok(until(lambda: view(host)["blank"] and view(host)["uc"] == 1), f"a blank takes the place of one undercover ({view(host)['uc']})")
        press(host, button(host, "好了", "Done"))
        host.wait_for_timeout(400)
        press(host, button(host, "发词", "Deal the words"))
        ok(all(until(lambda g=g: phase(g) == "word") for g in phones), "the words are dealt")
        for g in phones:
            hold(g)
        ok(until(lambda: phase(host) == "talk"), f"and read ({[names[x] for x in by_id if x not in view(host)['ready']]} to go)")
        ok(host.locator(".uc-form input").first.input_value() == "", "nothing is left of the last game's line")
        views = {me(g): view(g) for g in phones}
        blank = next(pid for pid, x in views.items() if x["isBlank"])
        words = [x["myWord"]["zh"] for x in views.values() if x["myWord"]]
        civ_word = max(set(words), key=words.count)
        uc = next(pid for pid, x in views.items() if x["myWord"] and x["myWord"]["zh"] != civ_word)
        # the host doesn't wait for everyone
        write_all(phones[:3], host)
        press(host, host.get_by_role("button", name=re.compile("直接投票")))
        ok(until(lambda: phase(host) == "vote" and "没写" in text(host)), "the host can go on without the rest: they wrote nothing")
        for pid in by_id:
            vote(by_id[pid], names[blank if pid != blank and list(by_id).index(pid) % 2 else uc if pid != uc else blank])
        ok(until(lambda: phase(host) == "reveal"), "the count")
        lamp(host, tv)
        ok(view(host)["out"]["pid"] == uc, "the undercover first")
        press(host, button(host, "下一个是谁？", "Who's next?"))
        ok(until(lambda: phase(host) == "guess", 9000) and view(host)["out"]["pid"] == blank, "then the blank, who still has a guess")
        b = by_id[blank]
        until(lambda: b.locator(".uc-form input").count() > 0, 9000)
        b.locator(".uc-form input").first.fill("肯定不是这个")
        press(b, b.locator("form button[type=submit]"))
        ok(until(lambda: phase(host) == "reveal" and view(host)["winner"] == "civ"), "a wrong guess: the civilians win")
        ok(until(lambda: "一个不剩，全抓到了，平民赢" in text(host) and "一个不剩" in text(tv)), "that's all of them")
        host.wait_for_timeout(600)
        shot(host, "10-blank")
        shot(tv, "10-blank")

        for g in phones:
            ok(not sideways(g), f"{g._name}: nothing sticks out sideways ({sideways(g)})")
        errs = [f"{g._name}: {e}" for g in [tv, *phones] for e in g._errs]
        ok(not errs, f"no errors ({errs[:3]})")
        browser.close()
    print(f"\n{len(fails)} failure(s): {fails}" if fails else "\nall passed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
