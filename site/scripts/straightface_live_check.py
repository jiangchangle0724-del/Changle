"""一本正经 online on the live site (changle.ca): a big screen and four phones play a whole game,
reading only what is on the screens (production builds don't expose the room state).

usage: python3 scripts/straightface_live_check.py [base_url]   (default https://changle.ca/)

Two phones write a word of their own first (自己出题); a fifth sits down after the deal and is the
audience. Every round: one judge; the others' dictionaries open only while held, one of them printed
and the rest blank; the TV shows nobody's; the audience backs a face; the gavel, the show, and what it
meant on every phone and the TV; four rounds end in tonight's dictionary and its picture.
Screenshots go to local-shots/straightface-live/. Helpers come from straightface_net_check.py.

A test game is not a real one: what the phones would send for the cards' numbers (a round's outcome, a
flagged card) and for the site's own counter is answered by the check itself and never reaches the
server, and the visitor statistics are blocked, so the live numbers stay real; the check still sees
that the host's phone sent each round once.
"""
import base64, os, re, sys
from playwright.sync_api import sync_playwright
from straightface_net_check import clear_stamps, fails, hold, let_go, main_btn, ok, page, press, shut_again, text, until

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "https://changle.ca/")
if not BASE.endswith("/"):
    BASE += "/"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "local-shots", "straightface-live")
os.makedirs(OUT, exist_ok=True)

JUDGE = {"zh": "你是裁判", "en": "You judge"}
MINE = {"zh": "轮到你讲了", "en": "Your turn"}
OWN = {"搞掂": ("Amy", "粤语，事情办妥了。"), "Gobbledygook": ("Ben", "Pompous, unintelligible jargon.")}
ANSWER = {"status": 200, "content_type": "application/json", "body": '{"ok":true}', "headers": {"access-control-allow-origin": "*"}}


def shot(pg, tag):
    pg.screenshot(path=os.path.join(OUT, f"{tag}-{pg._name}.png"))


def quiet(pg):
    """Nothing this page does counts as a visitor, a game or a played card."""
    pg.route(re.compile(r".*/api/(sf/(round|report)|ev)$"), lambda r: r.fulfill(**ANSWER))
    pg.route(re.compile(r".*(static\.cloudflareinsights\.com|/cdn-cgi/rum).*"), lambda r: r.abort())
    return pg


def sit(browser, name, lang, code):
    g = quiet(page(browser, name, lang, {"width": 390, "height": 844}))
    g.goto(BASE + f"#/r/{code}", wait_until="networkidle")
    g.wait_for_selector(".join-card input", timeout=20000)
    g.locator(".join-card input").fill(name)
    g.locator(".join-card button[type=submit]").click()
    return g


def tap_face(pg):
    return press(pg, pg.locator(".who:not([disabled])"))


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        tv = quiet(page(browser, "tv", "zh", {"width": 1600, "height": 900}, scale=1, mobile=False))
        tv.goto(BASE + "#/tv?g=straightface", wait_until="networkidle")
        tv.wait_for_selector(".tv-code", timeout=15000)
        tv.wait_for_timeout(800)
        code = tv.locator(".tv-code").inner_text().strip()
        ok(re.fullmatch(r"[A-Z0-9]{4}", code) is not None, f"the TV opened table {code} for the game")

        phones = []
        for name, lang in [("Amy", "zh"), ("Ben", "en"), ("小林", "zh"), ("Dan", "zh")]:
            g = sit(browser, name, lang, code)
            ok(until(lambda: g.locator(".lobby").count() > 0, 15000), f"{name} sat down")
            phones.append(g)
        host = phones[0]
        host.wait_for_timeout(800)
        press(host, host.locator(".lobby-actions .btn-primary"))
        ok(until(lambda: main_btn(host).count() > 0, 15000), "the rooms server runs the game: the host can start")
        host.wait_for_timeout(1200)
        shot(host, "01-lobby")
        shot(tv, "01-lobby")

        # 自己出题: the host turns it on, Amy and Ben write a word, the other two don't
        press(host, host.locator(".game-setup"))
        host.wait_for_timeout(700)
        press(host, host.locator(".set-toggle", has_text="自己出题").locator("button, [role=switch]"))
        press(host, host.locator(".game-setup-done .btn"))
        until(lambda: host.locator(".game-setup-done").count() == 0, 5000)
        host.wait_for_timeout(500)
        for g in phones[:2]:
            until(lambda: g.locator(".sf-own").count() == 1, 8000)
            word = next(w for w, (who, _) in OWN.items() if who == g._name)
            g.locator(".sf-own input").fill(word)
            g.locator(".sf-own textarea").nth(0).fill(OWN[word][1])
            press(g, g.locator(".sf-own button[type=submit]"))
        ok(until(lambda: "2/4" in tv.locator(".tvsf-pill").inner_text(), 8000), "自己出题: two of four wrote a word, and the TV counts them")
        ok(not any(w in text(tv) + text(phones[2]) for w in OWN), "nobody else's screen shows a word before it's played")
        press(host, main_btn(host))

        # somebody sits down after the deal: the audience
        eve = sit(browser, "Eve", "zh", code)
        ok(until(lambda: "等第一个人开始解释" in text(eve), 20000), "a late arrival is the audience")

        rounds, own_played = 0, []
        while rounds < 6:
            rounds += 1
            at = f"[round {rounds}]"
            ok(until(lambda: all(g.locator('.sf-phase[data-phase="peek"]').count() for g in phones), 20000), f"{at} the word is up on every phone")
            judge = until(lambda: next((g for g in phones if JUDGE[g._lang] in text(g)), None), 8000)
            ok(judge is not None and judge.locator(".peek-grip").count() == 0, f"{at} one phone judges, with no dictionary ({judge._name if judge else '?'})")
            if rounds == 1:
                tv.wait_for_timeout(1200)
                shot(tv, "02-word")
                shot(judge, "02-word")
            parts = {}
            for g in phones:
                if g is judge:
                    continue
                g.wait_for_timeout(700)
                hold(g)
                g.wait_for_timeout(500)
                parts[g._name] = g.locator(".part").get_attribute("data-part")
                if rounds == 1:
                    shot(g, "02-held")
                ok(tv.locator(".part").count() == 0, f"{at} {g._name} reads; the TV shows nothing of it")
                ok(let_go(g), f"{at} {g._name}: it shuts on letting go")
                press(g, main_btn(g))
            ok(sorted(parts.values()) == ["bluffer", "bluffer", "honest"], f"{at} one printed page, two blank: {parts}")

            # the judge calls them up; whoever is up says done
            ok(until(lambda: main_btn(judge).count() > 0, 10000), f"{at} everyone has looked: the judge begins")
            press(judge, main_btn(judge))
            if rounds == 1:
                ok(until(lambda: eve.locator(".speakers button").count() > 0, 10000), f"{at} the audience can back a face once somebody explains")
                press(eve, eve.locator(".speakers button"))
                ok(until(lambda: "你押了" in text(eve), 6000), f"{at} and did")
            for i in range(3):
                sp = until(lambda: next((g for g in phones if g is not judge and MINE[g._lang] in text(g)), None), 10000)
                ok(sp is not None, f"{at} somebody is up ({sp._name if sp else '?'})")
                if not sp:
                    break
                if rounds == 1 and i == 0:
                    sp.wait_for_timeout(500)
                    shot(sp, "03-stand")
                    shot(judge, "03-stand")
                    shot(tv, "03-stand")
                press(sp, main_btn(sp))
                sp.wait_for_timeout(600)

            # the bets, then the judge
            ok(until(lambda: any(g.locator('.sf-phase[data-phase="bets"] .who').count() for g in phones), 10000), f"{at} on to the bets")
            for g in phones:
                if g is not judge and g.locator(".who:not([disabled])").count():
                    tap_face(g)
            ok(until(lambda: judge.locator('.sf-phase[data-phase="accuse"] .who').count() > 0, 10000), f"{at} all bets in: the judge decides")
            tap_face(judge)
            press(judge, main_btn(judge))
            ok(until(lambda: all(g.locator(".show").count() for g in phones + [tv]), 12000), f"{at} the books open on every phone and the TV")
            if rounds == 1:
                tv.wait_for_timeout(2600)
                shot(tv, "04-show")
                shot(phones[1], "04-show")
            over = lambda g: g.locator(".sf-result, .sf-master").count() > 0
            until(lambda: all(over(g) or g.locator(".stamp-layer").count() for g in phones), 15000)
            clear_stamps(phones + [eve])
            master = until(lambda: next((g for g in phones if g.locator(".sf-master").count()), None), 1500)
            if master:
                tap_face(master)
                host.wait_for_timeout(600)
                clear_stamps(phones + [eve])
            ok(until(lambda: all(g.locator(".sf-result").count() for g in phones), 12000), f"{at} what it meant, on every phone")
            ok(until(lambda: tv.locator(".tvsf-result .entry.is-shown, .tvsf-result .entry.is-wiping").count() > 0, 15000), f"{at} and on the TV")
            ok(not any(shut_again(g) for g in phones + [tv]), f"{at} the show played once everywhere")
            word = next((w for w in OWN if w in tv.locator(".tvsf-result .entry-word").inner_text()), None)
            if word:
                own_played.append(word)
                ok(f"这个词是 {OWN[word][0]} 出的" in text(tv), f"{at} a player's word ({word}): the TV says who wrote it")
            if rounds == 1:
                ok(until(lambda: re.search(r"观众 [01]/1 押对了", text(tv) + text(host)) is not None, 8000), f"{at} how the audience did")
                ok(until(lambda: "你押对了" in text(eve) or "这次没押中" in text(eve), 8000), f"{at} the audience's own phone says right or wrong")
                host.wait_for_timeout(1500)
                shot(phones[1], "05-result")
                shot(tv, "05-result")
            ok(until(lambda: main_btn(host).count() > 0, 10000), f"{at} the host can move on")
            press(host, main_btn(host))
            if until(lambda: host.locator(".sf-night").count() > 0, 3500):
                break

        ok(rounds == 4 and all(until(lambda: g.locator(".sf-night").count(), 10000) for g in phones), f"four rounds, then tonight's dictionary ({rounds})")
        ok(sorted(own_played) == sorted(OWN), f"自己出题: both words were played ({own_played})")
        sent = [(g._name, x[1]) for g in phones for x in g._sf if x[0] == "/sf/round"]
        ok(len(sent) == 4 - len(own_played) and all(n == host._name for n, _ in sent), f"the host's phone counted each bank word once, never a player's (answered by the check): {[b.get('card') for _, b in sent]}")
        tv.wait_for_timeout(2500)
        shot(host, "06-night")
        shot(tv, "06-night")
        # the picture (Ben's phone draws it; the address on it is the live one)
        ben = phones[1]
        clear_stamps(phones)
        press(ben, ben.locator(".sf-foot-row .btn-quiet"))
        ok(until(lambda: ben.evaluate("document.querySelector('.sf-share-img') ? document.querySelector('.sf-share-img').naturalWidth : 0") == 1080, 20000), "Ben's phone draws tonight's picture")
        data = ben.evaluate("document.querySelector('.sf-share-img') ? document.querySelector('.sf-share-img').src : ''")
        if data.startswith("data:image/"):
            with open(os.path.join(OUT, "picture." + ("png" if "png" in data[:20] else "jpg")), "wb") as f:
                f.write(base64.b64decode(data.split(",", 1)[1]))
        ben.wait_for_timeout(500)
        shot(ben, "07-picture")
        for g in phones + [tv, eve]:
            real = [e for e in g._errs if not re.search(r"favicon|ResizeObserver|ERR_FAILED|cloudflareinsights|cdn-cgi", e)]
            ok(not real, f"{g._name}: no errors ({real[:2]})")
        browser.close()
    print("\nall good" if not fails else f"\n{len(fails)} failure(s)")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
