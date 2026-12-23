"""一本正经 自己出题 (every player writes a word of their own) against the local site and rooms server.

usage: python3 scripts/straightface_own_check.py [base_url]   (default http://127.0.0.1:5173/)

Online, a TV and four phones: the host turns it on; three phones write a word, one doesn't; nobody's
screen shows anyone else's word, the TV counts; the deal plays the players' words first, never to
their writer as judge; the writer's own page says it's theirs and their phone has no bets; the
result names the writer on every screen; the end lists the words. One phone, three players: the
phone goes round for the writing (one skips), and the first word is a player's. Screenshots go to
local-shots/straightface-own/. Helpers come from straightface_net_check.py.
"""
import json, os, re, sys
from playwright.sync_api import sync_playwright
from straightface_net_check import clear_stamps, fails, hold, let_go, main_btn, me, ok, page, phase, pick, press, seat, text, until, view

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173/")
if not BASE.endswith("/"):
    BASE += "/"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "local-shots", "straightface-own")
os.makedirs(OUT, exist_ok=True)

WORDS = {
    "Amy": ("搞掂", "粤语，事情办妥了、搞定了。", "港片里常听到。"),
    "Ben": ("Gobbledygook", "Pompous, unintelligible jargon.", "Coined by a Texas congressman in 1944."),
    "小林": ("斯文", "形容人文雅、有礼貌。", ""),
}
PACK = {"zh": "玩家出的题", "en": "A player's word"}
YOURS = {"zh": "这是你出的词", "en": "This is your word"}


def shot(pg, tag):
    pg.screenshot(path=os.path.join(OUT, f"{tag}-{pg._name}.png"))


def write(pg, term, meaning, fact):
    form = pg.locator(".sf-own")
    form.locator("input").fill(term)
    form.locator("textarea").nth(0).fill(meaning)
    form.locator("textarea").nth(1).fill(fact)
    press(pg, form.locator("button[type=submit]"))


def read(pg):
    """Hold the dictionary open, read it, let go; what showed while held."""
    hold(pg)
    pg.wait_for_timeout(500)
    said = text(pg)
    let_go(pg)
    return said


def online(browser):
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
    ids = {g._name: me(g) for g in phones}

    # the switch is in the host's sheet, nobody else's
    ok(all(g.locator(".game-setup").count() == 0 for g in phones[1:]), "only the host has the settings")
    press(host, host.locator(".game-setup"))
    host.wait_for_timeout(700)
    press(host, host.locator(".set-toggle", has_text="自己出题").locator("button, [role=switch]"))
    press(host, host.locator(".game-setup-done .btn"))
    ok(until(lambda: all(g.locator(".sf-own").count() == 1 for g in phones), 8000), "on: every phone gets the form")
    phones[3].wait_for_timeout(500)
    shot(phones[3], "01-form")
    for g in phones[:3]:
        write(g, *WORDS[g._name])
        ok(until(lambda g=g: g.locator(".sf-lobby").count() == 1 and WORDS[g._name][0] in text(g), 6000), f"{g._name} handed in a word")
    ok(until(lambda: "3/4" in tv.locator(".tvsf-pill").inner_text(), 6000), "the TV counts the words (3 of 4), nothing more")
    ok(until(lambda: "3/4 人写好了" in text(host), 6000), "so does the host's phone, on the start button")
    for g in phones + [tv]:
        others = [w[0] for n, w in WORDS.items() if n != g._name]
        ok(not any(o in text(g) for o in others), f"{g._name}: nobody else's word on this screen")
    shot(host, "02-written")
    tv.wait_for_timeout(500)
    shot(tv, "02-setup")
    # Ben changes his mind, then keeps it
    press(phones[1], phones[1].get_by_role("button", name="Change it"))
    ok(until(lambda: phones[1].locator(".sf-own input").input_value() == "Gobbledygook", 4000), "changing a word starts from what was written")
    press(phones[1], phones[1].get_by_role("button", name="Keep it"))

    press(host, main_btn(host))
    seen_words, rounds = [], 0
    while rounds < 6 and phase(host) != "finished":
        rounds += 1
        at = f"[round {rounds}]"
        ok(until(lambda: phase(host) == "peek", 15000), f"{at} the word is up")
        t = view(host)["table"]
        judge, word = t["judgeId"], t["term"]["zh"]
        seen_words.append(word)
        jp = next(g for g in phones if ids[g._name] == judge)
        author = None
        if t["own"]:
            author = next((n for n, w in WORDS.items() if w[0] == word), None)
            ok(author is not None and ids[author] != judge, f"{at} a player's word ({word}), and its writer ({author}) isn't judging")
            ok(until(lambda: PACK[jp._lang] in text(jp) and PACK["zh"] in text(tv), 5000), f"{at} the slip says it's a player's word")
        for g in phones:
            if g is jp:
                continue
            held = read(g)
            if author and g._name == author:
                ok(YOURS[g._lang] in held, f"{at} {g._name}'s page says it's their word")
                if rounds == 1:
                    hold(g)
                    g.wait_for_timeout(500)
                    shot(g, "03-yours")
                    let_go(g)
            elif author:
                ok(YOURS[g._lang] not in held, f"{at} {g._name}'s page doesn't")
            press(g, main_btn(g))
        ok(until(lambda: phase(host) == "explain", 10000), f"{at} explaining")
        press(jp, main_btn(jp))
        for _ in range(3):
            sp = until(lambda: next((g for g in phones if view(g)["me"] and view(g)["me"]["isSpeaking"]), None), 8000)
            if not sp:
                break
            press(sp, main_btn(sp))
            sp.wait_for_timeout(400)
        ok(until(lambda: phase(host) in ("bets", "accuse"), 8000), f"{at} on to the bets")
        if phase(host) == "bets":
            for g in phones:
                if g is jp:
                    continue
                if author and g._name == author:
                    g.wait_for_timeout(300)
                    ok(view(g)["me"]["canBet"] is False and g.locator(".who").count() == 0, f"{at} {g._name} wrote it: no bets on that phone")
                    continue
                until(lambda g=g: g.locator(".who:not([disabled])").count() > 0, 6000)
                press(g, g.locator(".who:not([disabled])"))
        ok(until(lambda: phase(host) == "accuse", 8000), f"{at} all bets in")
        honest = next(g._name for g in phones if (view(g)["me"] or {}).get("role") == "honest")
        jp.wait_for_timeout(300)
        pick(jp, honest)
        press(jp, main_btn(jp))
        ok(until(lambda: all(phase(g) == "reveal" for g in phones), 10000), f"{at} the reveal")
        ok(until(lambda: all(g.locator(".sf-result").count() == 1 for g in phones) or clear_stamps(phones + [tv]), 20000), f"{at} what it meant, on every phone")
        if author:
            by = {"zh": f"这个词是 {author} 出的", "en": f"{author} wrote this one"}
            ok(until(lambda: all(by[g._lang] in text(g) for g in phones), 4000), f"{at} every phone names the writer")
            ok(until(lambda: by["zh"] in text(tv), 12000), f"{at} so does the TV")
            if rounds == 1:
                phones[1].wait_for_timeout(1200)
                shot(phones[1], "04-result")
                shot(tv, "04-result")
        press(host, main_btn(host))
        until(lambda: phase(host) in ("peek", "finished"), 8000)

    ok(phase(host) == "finished" and rounds == 4, f"four rounds, then the end ({rounds})")
    # (the last one waits a round when its own writer is the judge)
    ok(all(w in seen_words for w in [x[0] for x in WORDS.values()]) and all(w in [x[0] for x in WORDS.values()] for w in seen_words[:2]), f"the three words came first ({seen_words})")
    learned = [l["term"]["zh"] for l in view(host)["learned"]]
    ok(all(w[0] in learned for w in WORDS.values()), f"the end lists them ({learned})")
    sent = [x for g in phones for x in g._sf if x[0] == "/sf/round"]
    ok(len(sent) == 1, f"only the bank's word was counted for the numbers ({len(sent)})")
    for g in phones + [tv]:
        real = [e for e in g._errs if "favicon" not in e and "ResizeObserver" not in e]
        ok(not real, f"{g._name}: no errors ({real[:2]})")


def one_phone(browser):
    pg = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
    players = [{"id": f"p{i}", "name": n} for i, n in enumerate(["Steve", "小雨", "Kevin"])]
    settings = {"lang": "zh", "sound": False, "music": False, "customPenalty": "", "players": players}
    pg.add_init_script("sessionStorage.setItem('lazysusan.entered','1'); localStorage.setItem('lazysusan.settings.v1', %s);" % json.dumps(json.dumps(settings)))
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE + "g/in-all-seriousness/play", wait_until="networkidle")
    pg.wait_for_selector(".game-toy", timeout=10000)
    pg.locator(".game-setup").click()
    pg.wait_for_timeout(700)
    pg.locator(".set-toggle", has_text="自己出题").locator("button, [role=switch]").first.click()
    pg.locator(".game-setup-done .btn").click()
    pg.wait_for_timeout(500)
    pg.locator(".game-actions .btn-primary").click()
    for i, (name, word) in enumerate([("Steve", ("吃了吗您", "北京人打招呼的客气话，不是真问你吃没吃。", "")), ("小雨", ("搞掂", "粤语，事情办妥了。", "")), ("Kevin", None)]):
        mine = pg.get_by_role("button", name=f"我是 {name}")
        ok(until(lambda: mine.count() == 1, 5000), f"one phone: pass it to {name} to write")
        if i == 0:
            pg.wait_for_timeout(500)
            pg.screenshot(path=os.path.join(OUT, "05-one-curtain.png"))
        mine.click()
        ok(until(lambda: pg.locator(".sf-own").count() == 1, 4000), f"one phone: {name}'s form")
        if word:
            pg.locator(".sf-own input").fill(word[0])
            pg.locator(".sf-own textarea").nth(0).fill(word[1])
            if i == 0:
                pg.wait_for_timeout(400)
                pg.screenshot(path=os.path.join(OUT, "06-one-form.png"))
            pg.locator(".sf-own button[type=submit]").click()
        else:
            pg.get_by_role("button", name="这次不写").click()
    ok(until(lambda: pg.locator(".sf-word .entry").count() == 1, 6000), "one phone: everyone has had their turn, the game starts")
    slip = pg.locator(".sf-word .entry").inner_text()
    ok("玩家出的题" in slip and ("吃了吗您" in slip or "搞掂" in slip), f"one phone: the first word is a player's ({slip.splitlines()[:2]})")
    pg.wait_for_timeout(1200)
    pg.screenshot(path=os.path.join(OUT, "07-one-first-word.png"))
    ok(not errs, f"one phone: no errors ({errs[:2]})")


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        online(browser)
        one_phone(browser)
        browser.close()
    print("\nall good" if not fails else f"\n{len(fails)} failure(s)")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
