"""一个人当裁判 (/g/in-all-seriousness/play?c=solo), against the local site (HANDOFF.md, "Run the site locally").

    python3 scripts/straightface_solo_check.py            a day's five in both languages, on three phones, on Apple's engine
    python3 scripts/straightface_solo_check.py fit [zh|en]   every word there is, on five phones: does it fit? (ten minutes each)
    python3 scripts/straightface_solo_check.py styles     with every other stylesheet of the site loaded as well

At every step: nothing scrolls sideways, and on a phone of 360 by 600 or more nothing scrolls at all until the last
page; the meaning isn't in the page before the books are open; the verdict is the one the words' own file gives; the
picture to send on doesn't give today's meanings away; today's five are remembered, and the next five are others. The
link to send on brings a friend the same five, tomorrow too, and says at the end who did better.
Screenshots go to local-shots/straightface-solo/.
"""
import datetime
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from straightface_net_check import BASE, fails, ok, page, sync_playwright  # noqa: E402

SITE = os.path.join(HERE, "..")
OUT = os.path.join(SITE, "local-shots", "straightface-solo")
os.makedirs(OUT, exist_ok=True)
AT = BASE + "g/in-all-seriousness/play?c=solo"
WORDS = {lang: {c["id"]: c for c in json.load(open(os.path.join(SITE, f"src/data/straightfaceSolo/{lang}.json"), encoding="utf-8"))} for lang in ("zh", "en")}
MAIN = ".game-actions .btn-primary"


def over(g):
    """how far the page scrolls: down, and sideways"""
    return g.evaluate("() => [document.scrollingElement.scrollHeight - innerHeight, document.scrollingElement.scrollWidth - innerWidth]")


def which(g, lang):
    """the word that is up, by what the three say about it"""
    says = [s.replace("\n", "") for s in g.locator(".solo-stand button").evaluate_all("(b) => b.map((x) => x.getAttribute('aria-label').replace(/^\\S+ /, ''))")]
    card = next(c for c in WORDS[lang].values() if c["honest"] in says and all(s == c["honest"] or s in c["lies"] for s in says))
    return card, says


def five(g, lang, tag, fits, pictures=False, believe=(0, 2, 4)):
    """from the first page to the last; the words, and how many were right (`believe`: which of them to get right)"""
    had, right = [], 0
    for n in range(5):
        g.wait_for_selector(".solo-stand.is-heard", timeout=20000)
        g.wait_for_timeout(500)
        card, says = which(g, lang)
        had.append(card["id"])
        ok(len(set(says)) == 3, f"[{tag}] {card['id']}: three people, three answers")
        ok(card["means"] not in g.content(), f"[{tag}] {card['id']}: the meaning isn't in the page yet")
        down, side = over(g)
        ok(side <= 0 and (down <= 0 or not fits), f"[{tag}] {card['id']}: the three and the button on one screen ({down}, {side})")
        # (now the honest one, now somebody else)
        pick = says.index(card["honest"]) if n in believe else next(i for i, s in enumerate(says) if s != card["honest"])
        g.locator(".solo-stand button").nth(pick).click()
        g.wait_for_timeout(250)
        if pictures and n == 0:
            g.screenshot(path=os.path.join(OUT, f"{tag}-judge.png"))
        g.locator(MAIN).click()
        g.wait_for_selector(".show", timeout=8000)
        if n:
            g.wait_for_timeout(700)
            g.locator(".show").click()
        g.wait_for_selector(".solo-word.is-out", timeout=15000)
        g.wait_for_timeout(1500)
        got = g.locator(".sf-title-art.is-right").count() == 1
        ok(got == (n in believe), f"[{tag}] {card['id']}: the verdict is right ({got})")
        ok(card["means"][:12] in re.sub("[\u200b\u2060]", "", g.locator(".entry-def").inner_text()), f"[{tag}] {card['id']}: what it means")
        down, side = over(g)
        ok(side <= 0 and (down <= 0 or not fits), f"[{tag}] {card['id']}: the meaning on one screen ({down}, {side})")
        if pictures and n < 2:
            g.screenshot(path=os.path.join(OUT, f"{tag}-meaning-{n}.png"))
        right += got
        g.locator(MAIN).click()
    g.wait_for_selector(".solo-end")
    g.wait_for_timeout(1200)
    return had, right


SENT = "() => { window.__sent = []; navigator.share = async (x) => void window.__sent.push(x); navigator.canShare = () => true; }"


def leads(link):
    """where Cloudflare sends the short address (public/_redirects), on this site"""
    for line in open(os.path.join(SITE, "public/_redirects"), encoding="utf-8"):
        if line.startswith("/cidian/"):
            m = re.match("https://changle\\.ca" + line.split()[0].replace(":five", "([^/]+)") + "$", link)
            if m:
                return BASE + line.split()[1].replace(":five", m[1])[1:]
    raise SystemExit(f"{link} leads nowhere")


def dared(b, lang, link, had, tag):
    """a friend comes by the link: the same five, a day later as well, and who did better"""
    at = leads(link)
    tomorrow = datetime.datetime.now() + datetime.timedelta(days=1)
    for name, when, believe, head, k in (("wins", None, (0, 1, 2, 4), {"zh": "你赢了", "en": "You win"}, 4), ("loses", tomorrow, (1,), {"zh": "你输了", "en": "They win"}, 1)):
        g = page(b, f"{tag}-{name}", lang, {"width": 390, "height": 664})
        if when:
            g.clock.install(time=when)
        g.goto(at)
        g.wait_for_selector(".solo-hello", timeout=30000)
        g.wait_for_timeout(1200)
        note = g.locator(".solo-hello .sf-note").inner_text()
        ok("3" in note and {"zh": "看你的", "en": "Your turn"}[lang] in note, f"[{tag}] {name}: how many there are to beat ({note})")
        g.screenshot(path=os.path.join(OUT, f"{tag}-{name}-hello.png"))
        g.locator(MAIN).click()
        words, right = five(g, lang, f"{tag}-{name}", True, believe=believe)
        ok(words == had, f"[{tag}] {name}: the same five words")
        said = g.locator(".solo-end .entry-pack").inner_text()
        ok(right == k and head[lang] in said and "3" in said, f"[{tag}] {name}: {right} to 3 ({said})")
        g.screenshot(path=os.path.join(OUT, f"{tag}-{name}-end.png"))
        g.context.close()
    # in the other language they'd be other words: today's then, and nobody to beat
    g = page(b, f"{tag}-other", "en" if lang == "zh" else "zh", {"width": 390, "height": 664})
    g.goto(at)
    g.wait_for_selector(".solo-hello", timeout=30000)
    g.wait_for_timeout(1200)
    note = g.locator(".solo-hello .sf-note").inner_text()
    ok("3" not in note and ("Today" in note or "今天" in note), f"[{tag}] in the other language, the day's own ({note})")
    g.context.close()


def walk(b):
    for lang, w, h in (("zh", 390, 664), ("en", 390, 664), ("zh", 360, 600), ("en", 375, 553), ("zh", 844, 340)):
        tag = f"{lang}-{w}x{h}"
        g = page(b, tag, lang, {"width": w, "height": h})
        g.goto(AT)
        g.wait_for_selector(".solo-hello", timeout=30000)
        g.wait_for_timeout(1200)
        ok(over(g)[1] <= 0, f"[{tag}] the first page is no wider than the screen")
        g.screenshot(path=os.path.join(OUT, f"{tag}-hello.png"))
        ok(g.evaluate("() => { const s = document.querySelector('.ui-game-header h1 > span'); return s.scrollWidth <= s.clientWidth; }"), f"[{tag}] the game's name is whole in the bar")
        g.locator(MAIN).click()
        fits = w >= 360 and h >= 600
        had, right = five(g, lang, tag, fits, pictures=True)
        g.screenshot(path=os.path.join(OUT, f"{tag}-end.png"))
        ok(right == 3 and str(right) in g.locator(".sf-slip-score").inner_text(), f"[{tag}] three of five right")
        ok(g.locator(".solo-end .entry-pack").inner_text() == {"zh": "明天还有五个新的", "en": "Five new ones tomorrow"}[lang], f"[{tag}] and tomorrow there are others")
        ok(g.locator(".solo-words li[data-right]").count() == 3, f"[{tag}] three ticks, two crosses")
        if (lang, w) == ("zh", 390):
            # leaving halfway says how it went, not who drank
            g.locator(".ui-game-header button").first.click()
            g.wait_for_timeout(700)
            ok("3 / 5" in g.locator(".game-tally-headline").inner_text(), f"[{tag}] the way out says how it went")
            g.get_by_text("继续这局").click()
            g.wait_for_timeout(500)
        # the picture for a friend, who has the same five words today
        drawn = g.evaluate("""() => { const p = CanvasRenderingContext2D.prototype, f = p.fillText; window.__drawn = []; p.fillText = function (t, ...a) { window.__drawn.push(t); return f.call(this, t, ...a); }; }""")
        g.locator(".game-actions .btn-quiet").click()
        g.wait_for_selector(".sf-share-img", timeout=20000)
        drawn = "".join(g.evaluate("window.__drawn"))
        ok(not any(WORDS[lang][i]["means"][:8] in drawn for i in had), f"[{tag}] the picture gives nothing away")
        g.screenshot(path=os.path.join(OUT, f"{tag}-picture.png"))
        # or a link to them: through the phone's own share sheet, or copied where there is none
        g.evaluate(SENT)
        send = g.locator(".sf-share-actions button", has_text="链接" if lang == "zh" else "link")
        send.click()
        g.wait_for_function("window.__sent.length")
        sent = g.evaluate("window.__sent[0]")
        ok("3" in sent["title"] and "changle.ca/cidian/d" in sent["url"], f"[{tag}] a link of its own ({sent})")
        if w == 390:
            dared(b, lang, sent["url"], had, tag)
        g.keyboard.press("Escape")
        g.wait_for_timeout(600)
        g.locator(MAIN).click()
        more, _ = five(g, lang, tag + "-more", fits)
        ok(not set(more) & set(had), f"[{tag}] the next five are others")
        # tomorrow is another day; today is remembered
        g.goto(AT)
        g.wait_for_selector(".solo-hello")
        g.wait_for_timeout(900)
        ok("3" in g.locator(".solo-hello .sf-note").inner_text(), f"[{tag}] today's five are remembered")
        g.goto(leads(sent["url"]))
        g.wait_for_selector(".solo-hello")
        g.wait_for_timeout(900)
        ok(g.locator(".solo-hello .sf-note").inner_text().count("3") == 2, f"[{tag}] and with a friend's beside them ({g.locator('.solo-hello .sf-note').inner_text()})")
        if w == 390:
            # the third day in a row
            g.evaluate("""() => { const d = new Date(), day = Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
              localStorage.setItem('changle.sf.run', JSON.stringify({ day: day - 1, days: 2 })); localStorage.removeItem('changle.sf.day'); }""")
            g.goto(AT)
            g.wait_for_selector(".solo-hello")
            g.wait_for_timeout(900)
            note = g.locator(".solo-hello .sf-note").inner_text()
            ok("3" in note and over(g)[1] <= 0, f"[{tag}] two days in a row: the first page says today is the third ({note})")
            g.screenshot(path=os.path.join(OUT, f"{tag}-third-hello.png"))
            g.locator(MAIN).click()
            five(g, lang, tag + "-third", fits)
            said = g.locator(".solo-end .entry-pack").inner_text()
            ok("3" in said and g.evaluate("JSON.parse(localStorage.getItem('changle.sf.run')).days") == 3, f"[{tag}] and so does the last ({said})")
            g.screenshot(path=os.path.join(OUT, f"{tag}-third-end.png"))
        ok(not g._errs, f"[{tag}] no errors ({g._errs[:3]})")
        ok(not [x for x in g._sf if x[0] == "/sf/round"], f"[{tag}] somebody alone doesn't count for the cards")
        g.context.close()


def fit(b, langs):
    """every word, on a small Android phone, where the three, the meaning and the button have to be one screen; and as wide as other phones"""
    base = {"width": 360, "height": 600}
    sizes = [(360, 600), (320, 454), (375, 553), (390, 664), (430, 739)]
    for lang in langs:
        ids = list(WORDS[lang])
        ids += ids[: -len(ids) % 5]
        c = b.new_context(viewport=base, has_touch=True, is_mobile=True, reduced_motion="reduce")
        c.route("**/api/**", lambda r: r.abort())
        c.add_init_script("sessionStorage.setItem('lazysusan.entered','1'); localStorage.setItem('lazysusan.settings.v1', %s);" % json.dumps(json.dumps({"lang": lang, "sound": False, "music": False, "customPenalty": "", "players": []})))
        g = c.new_page()

        def look(card, where):
            # (how close together things stand was measured as the word came up, on the first)
            bad = []
            for w, h in sizes:
                g.set_viewport_size({"width": w, "height": h})
                g.wait_for_timeout(70)
                down, side = over(g)
                lines = g.evaluate("() => Math.max(0, ...[...document.querySelectorAll('.solo-says > span')].map((x) => x.offsetHeight / parseFloat(getComputedStyle(x).lineHeight)))")
                if side > 0 or lines > 1.2 or (down > 0 and w == base["width"]):
                    bad.append((w, h, down, side, round(lines, 1)))
            g.set_viewport_size(base)
            if bad:
                ok(False, f"[{lang}] {card} ({where}): {bad}")

        for i in range(0, len(ids), 5):
            g.goto(AT + "_" + "_".join(ids[i : i + 5]))
            g.wait_for_selector(".solo-hello", timeout=30000)
            g.wait_for_timeout(150)
            g.locator(MAIN).click()
            for card in ids[i : i + 5]:
                g.wait_for_selector(".solo-stand.is-heard")
                g.wait_for_timeout(80)
                look(card, "the three")
                g.locator(".solo-stand button").first.click()
                g.locator(MAIN).click()
                g.wait_for_selector(".show")
                g.wait_for_timeout(560)
                g.locator(".show").click()
                g.wait_for_selector(".solo-word.is-out")
                g.wait_for_timeout(80)
                look(card, "the meaning")
                g.locator(MAIN).click()
        ok(True, f"[{lang}] {len(set(ids))} words looked at")
        c.close()


def styles(b):
    """as straightface_styles_check.py does for a table"""
    import straightface_styles_check as others

    g = page(b, "alone", "zh", {"width": 390, "height": 664})
    g.goto(AT)
    g.wait_for_selector(".solo-hello")
    g.wait_for_timeout(1500)
    print("with", g.evaluate(others.LOAD, others.SHEETS), "more sheets")
    others.same(g, "the first page")
    g.locator(MAIN).click()
    g.wait_for_selector(".solo-stand.is-heard", timeout=20000)
    g.wait_for_timeout(700)
    others.same(g, "the three")
    g.locator(".solo-stand button").nth(1).click()
    g.wait_for_timeout(400)
    others.same(g, "one of them picked")
    g.locator(MAIN).click()
    g.wait_for_selector(".show")
    g.wait_for_timeout(900)
    others.same(g, "the row of books")
    g.wait_for_selector(".solo-word.is-out", timeout=15000)
    g.wait_for_timeout(2500)
    others.same(g, "what it meant")
    for _ in range(4):
        g.locator(MAIN).click()
        g.wait_for_selector(".solo-stand")
        g.wait_for_timeout(300)
        g.locator(".solo-stand button").first.click()
        g.wait_for_selector(".solo-stand.is-heard")
        g.locator(".solo-stand button").first.click()
        g.locator(MAIN).click()
        g.wait_for_selector(".show")
        g.wait_for_timeout(700)
        g.locator(".show").click()
        g.wait_for_selector(".solo-word.is-out")
        g.wait_for_timeout(500)
    g.locator(MAIN).click()
    g.wait_for_selector(".solo-end")
    g.wait_for_timeout(3500)
    others.same(g, "the last page")
    ok(not others.bad, "none of it is changed by the rest of the site")


if __name__ == "__main__":
    mode = next((a for a in sys.argv[1:] if a in ("fit", "styles")), "walk")
    with sync_playwright() as p:
        browser = (p.webkit if mode == "walk" else p.chromium).launch()
        if mode == "walk":
            walk(browser)
        elif mode == "fit":
            fit(browser, [a for a in sys.argv[1:] if a in ("zh", "en")] or ["zh", "en"])
        else:
            styles(browser)
        browser.close()
    print("\nall good" if not fails else f"\n{len(fails)} wrong:\n" + "\n".join(fails[:20]))
    sys.exit(bool(fails))
