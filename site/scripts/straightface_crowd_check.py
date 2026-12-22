"""一本正经's audience (people at the table who aren't in this game) against the local site and rooms server.

usage: python3 scripts/straightface_crowd_check.py [base_url]   (default http://127.0.0.1:5173/)

A TV and four phones start a game; two more phones sit down after the deal and are the audience.
Checks: no bets while the dictionaries are read; from the first explanation a tap on a face backs
that one, once; whom they backed shows nowhere else before the verdict; the TV counts them; at the
verdict their phones say right or wrong and every screen says how the audience did; the end names
the audience's best on every screen. Screenshots go to local-shots/straightface-crowd/. Helpers
come from straightface_net_check.py.
"""
import os, re, sys
from playwright.sync_api import sync_playwright
from straightface_net_check import clear_stamps, fails, look, main_btn, me, ok, page, phase, pick, press, seat, text, until, view

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173/")
if not BASE.endswith("/"):
    BASE += "/"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "local-shots", "straightface-crowd")
os.makedirs(OUT, exist_ok=True)

WAIT = {"zh": "等第一个人开始解释", "en": "once the first explanation starts"}
RIGHT = {"zh": "你押对了", "en": "You backed the honest one"}
WRONG = {"zh": "这次没押中", "en": "Not this time"}


def shot(pg, tag):
    pg.screenshot(path=os.path.join(OUT, f"{tag}-{pg._name}.png"))


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        tv = page(browser, "tv", "zh", {"width": 1600, "height": 900}, scale=1, mobile=False)
        tv.goto(BASE + "#/tv?g=straightface", wait_until="networkidle")
        tv.wait_for_selector(".tv-code", timeout=10000)
        tv.wait_for_timeout(800)
        code = tv.locator(".tv-code").inner_text().strip()
        phones = [seat(browser, n, l, code) for n, l in [("Amy", "zh"), ("Ben", "en"), ("小林", "zh"), ("Dan", "zh")]]
        host = phones[0]
        host.wait_for_timeout(600)
        press(host, host.locator(".lobby-actions .btn-primary"))
        ok(until(lambda: main_btn(host).count() > 0, 10000), "the host can start")
        press(host, main_btn(host))
        ok(until(lambda: phase(host) == "peek", 10000), "dealt: four play")

        # two sit down after the deal: the audience
        crowd = [seat(browser, "Eve", "zh", code), seat(browser, "Fay", "en", code)]
        ids = {g._name: me(g) for g in phones + crowd}
        for c in crowd:
            ok(until(lambda c=c: WAIT[c._lang] in text(c), 8000), f"{c._name}: the audience, and nothing to bet on yet")
        shot(crowd[0], "01-waiting")

        rounds = 0
        while rounds < 6 and phase(host) != "finished":
            rounds += 1
            at = f"[round {rounds}]"
            ok(until(lambda: phase(host) == "peek", 15000), f"{at} the word is up")
            judge = view(host)["table"]["judgeId"]
            jp = next(g for g in phones if ids[g._name] == judge)
            for g in phones:
                if g is not jp:
                    look(g)
            ok(until(lambda: phase(host) == "explain", 10000), f"{at} explaining")
            press(jp, main_btn(jp))
            until(lambda: view(host)["table"]["speakerId"])
            honest = next(g for g in phones if (view(g)["me"] or {}).get("role") == "honest")
            bluffer = next(g for g in phones if (view(g)["me"] or {}).get("role") == "bluffer")
            # the audience backs someone: Eve the honest one, Fay a bluffer
            for c, who in [(crowd[0], honest), (crowd[1], bluffer)]:
                face = c.locator(f'.speakers [data-who="{ids[who._name]}"] button')
                ok(until(lambda: face.count() == 1, 8000), f"{at} {c._name} can back somebody by their face")
                if rounds == 1 and c is crowd[0]:
                    c.wait_for_timeout(500)
                    shot(c, "02-back")
                press(c, face)
                ok(until(lambda c=c: c.locator(".speakers button").count() == 0 and who._name in c.locator(".sf-aside").inner_text(), 6000), f"{at} {c._name} backed {who._name}, once")
            if rounds == 1:
                shot(crowd[0], "02-backed")
            ok(all(view(g)["crowd"]["bets"] is None for g in phones + crowd + [tv]) and until(lambda: view(jp)["crowd"]["count"] == 2), f"{at} nobody sees whom the audience backed, only how many")
            for _ in range(3):
                sp = until(lambda: next((g for g in phones if view(g)["me"] and view(g)["me"]["isSpeaking"]), None), 8000)
                if not sp:
                    break
                press(sp, main_btn(sp))
                sp.wait_for_timeout(400)
            ok(until(lambda: phase(host) in ("bets", "accuse"), 8000), f"{at} on to the bets")
            if phase(host) == "bets":
                ok(until(lambda: "观众已押 2 人" in text(tv), 5000), f"{at} the TV counts the audience")
                if rounds == 1:
                    tv.wait_for_timeout(400)
                    shot(tv, "03-bets")
                for g in phones:
                    if g is not jp and until(lambda g=g: g.locator(".who:not([disabled])").count() > 0, 4000):
                        press(g, g.locator(".who:not([disabled])"))
            ok(until(lambda: phase(host) == "accuse", 8000), f"{at} the judge decides")
            jp.wait_for_timeout(300)
            pick(jp, honest._name)
            press(jp, main_btn(jp))
            ok(until(lambda: phase(host) == "reveal", 8000), f"{at} the reveal")
            ok(until(lambda: all(c.locator(".sf-result").count() == 1 for c in crowd) or clear_stamps(phones + crowd + [tv]), 20000), f"{at} what it meant, on the audience's phones too")
            ok(RIGHT["zh"] in text(crowd[0]) and WRONG["en"] in text(crowd[1]), f"{at} Eve was right, Fay wasn't, and their phones say so")
            ok(until(lambda: "观众 1/2 押对了" in text(tv), 12000), f"{at} the TV says how the audience did")
            ok("观众 1/2 押对了" in text(host), f"{at} so does every phone")
            if rounds == 1:
                shot(crowd[0], "04-right")
                shot(tv, "04-right")
            press(host, main_btn(host))
            until(lambda: phase(host) in ("peek", "finished"), 8000)
        ok(phase(host) == "finished" and rounds == 4, f"four rounds, then the end ({rounds})")
        ok(until(lambda: "最准的观众：Eve" in text(tv), 6000), "the TV names the audience's best")
        ok(all(("最准的观众：Eve" if g._lang == "zh" else "Sharpest in the audience: Eve") in text(g) for g in phones + crowd), "and so does every phone")
        shot(crowd[0], "05-end")
        tv.wait_for_timeout(1200)
        shot(tv, "05-end")
        for g in phones + crowd + [tv]:
            real = [e for e in g._errs if "favicon" not in e and "ResizeObserver" not in e]
            ok(not real, f"{g._name}: no errors ({real[:2]})")
        browser.close()
    print("\nall good" if not fails else f"\n{len(fails)} failure(s)")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
