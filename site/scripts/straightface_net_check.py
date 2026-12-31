"""一本正经 online: four phones and a big screen at one table, against the local servers
(HANDOFF.md, "Run the site locally": the rooms server on 8787 and the site on 5173).

usage: python3 scripts/straightface_net_check.py [base_url]   (TV_LANG=en for an English TV)

The TV opens a table for the game; Amy (Chinese, hosting), Ben (English), 小林 and Dan (Chinese)
sit down and play a whole game, four rounds. At every step it checks: the real meaning is on the
honest phone only (and only while its dictionary is held open), never on the TV or any other phone
before the books have opened; a bluffer's page has two ideas; the judge drags the tag onto a face;
the gavel and the books play on every phone and the TV, and no drink lands before they are done; the
master bluffer picks; the next round is dealt at once; the end is tonight's dictionary. The cards:
Dan's phone has played every card but one, so that one comes up first (the table's played cards go
last); the host's phone counts each round once, every phone can flag the card (Ben flags one) and
remembers the cards played. No phone scrolls sideways, no page logs an error.
Screenshots go to local-shots/straightface-net/.
"""
import base64, json, os, re, sys, time
from playwright.sync_api import sync_playwright

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173/")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "local-shots", "straightface-net")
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


def page(browser, name, lang, viewport, scale=2, mobile=True):
    ctx = browser.new_context(viewport=viewport, device_scale_factor=scale, has_touch=mobile, is_mobile=mobile)
    pg = ctx.new_page()
    settings = {"lang": lang, "sound": False, "music": False, "customPenalty": "", "players": []}
    pg.add_init_script("sessionStorage.setItem('lazysusan.entered','1'); localStorage.setItem('lazysusan.settings.v1', %s);" % json.dumps(json.dumps(settings)))
    # every look each book of the show goes through (nothing that happens in the room may start it over)
    pg.add_init_script("""window.__books = []; new MutationObserver((ms) => { for (const m of ms) if (m.target.dataset && m.target.dataset.book) window.__books.push([m.target.dataset.book, (m.target.className.match(/is-(shut|roll|blank|true)/) || [])[1]]); }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });""")
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
    pg._errs, pg._name, pg._lang = errs, name, lang
    # what this phone tells the server about cards: a round's outcome, a flagged card
    pg._sf = []
    pg.on("request", lambda r: pg._sf.append((r.url.split("/api")[-1], json.loads(r.post_data or "{}"))) if "/api/sf/" in r.url and r.method == "POST" else None)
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
    # (without the marks that say where a line of Chinese may end: Words.tsx)
    return pg.evaluate("() => document.body.innerText.replace(/[\\u200b\\u2060]/g, '')")


# a few words in each phone's language
L = {
    "drank": {"zh": "我喝了", "en": "I drank"},
    "cont": {"zh": "继续", "en": "Continue"},
}


def press(pg, loc, tries=10):
    for _ in range(tries):
        try:
            loc.first.click(timeout=1500)
            return True
        except Exception:
            clear_stamps([pg], wait=False)
            pg.wait_for_timeout(250)
    return False


def main_btn(pg):
    """The one button by the thumb that moves the game on."""
    return pg.locator(".sf-foot-row .btn-primary:not([disabled]):not(.peek-grip)")


def pick(pg, name):
    """Tap a face by name in the phone's picker (a bet, the accusation, the master's pick)."""
    return press(pg, pg.locator(".who:not([disabled])", has=pg.locator(".who-name", has_text=re.compile("^" + re.escape(name) + "$"))))


def hold(pg):
    """Press the button by the thumb and keep it down: one's own dictionary opens."""
    box = pg.locator(".peek-grip").bounding_box()
    pg.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    pg.mouse.down()
    return until(lambda: pg.locator(".part").count() == 1, 3000)


def let_go(pg):
    pg.mouse.up()
    return until(lambda: pg.locator(".part").count() == 0, 3000)


def look(pg):
    """Read one's part, then say so."""
    hold(pg)
    pg.wait_for_timeout(350)
    let_go(pg)
    return press(pg, main_btn(pg))


def drag_tag(pg, pid):
    """The question mark, dragged from its corner onto a face."""
    a = pg.locator(".tag-tool").bounding_box()
    b = pg.locator(f'.speakers [data-who="{pid}"]').bounding_box()
    x, y = a["x"] + a["width"] / 2, a["y"] + a["height"] / 2
    tx, ty = b["x"] + b["width"] / 2, b["y"] + 24
    pg.mouse.move(x, y)
    pg.mouse.down()
    for i in range(1, 15):
        pg.mouse.move(x + (tx - x) * i / 14, y + (ty - y) * i / 14)
        pg.wait_for_timeout(16)
    pg.mouse.up()


def clear_stamps(pages, wait=True):
    """Penalty stamps: the one who takes it says so; the others' go by themselves (or get a tap)."""
    if wait:
        time.sleep(0.4)
    for _ in range(14):
        busy = False
        for g in pages:
            if g.locator(".stamp-layer").count() == 0:
                continue
            busy = True
            for key in ("drank", "cont"):
                b = g.locator(".stamp-layer button", has_text=L[key][g._lang])
                try:
                    if b.count():
                        b.first.click(timeout=1200)
                        break
                except Exception:
                    pass
        if not busy:
            return
        time.sleep(0.45)


def shut_again(pg):
    """Books of this round's show that shut again after they had opened; and forget them."""
    looks, bad = pg.evaluate("() => window.__books.splice(0)"), []
    for i, (book, look) in enumerate(looks):
        if look in ("blank", "true") and any(b == book and x in ("shut", "roll") for b, x in looks[i + 1 :]):
            bad.append(book)
    return bad


def no_sideways(pg):
    return pg.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1 && window.innerWidth <= screen.width")


def seat(browser, name, lang, code, viewport=None):
    g = page(browser, name, lang, viewport or {"width": 390, "height": 844})
    g.goto(BASE + f"#/r/{code}", wait_until="networkidle")
    g.wait_for_timeout(300)
    g.locator(".join-card input").fill(name)
    g.locator(".join-card button[type=submit]").click()
    until(lambda: room(g))
    return g


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        tv = page(browser, "tv", os.environ.get("TV_LANG", "zh"), {"width": 1600, "height": 900}, scale=1, mobile=False)
        tv.goto(BASE + "#/tv?g=straightface", wait_until="networkidle")
        tv.wait_for_selector(".tv-code", timeout=10000)
        tv.wait_for_timeout(800)
        code = tv.locator(".tv-code").inner_text().strip()
        ok(re.fullmatch(r"[A-Z0-9]{4}", code) is not None, f"the TV opened table {code} for the game")

        phones = [seat(browser, name, lang, code) for name, lang in (("Amy", "zh"), ("Ben", "en"), ("小林", "zh"), ("Dan", "zh"))]
        host = phones[0]
        # a fifth seat that only watches: never dealt in, its phone shows the big screen's view
        eve = seat(browser, "Eve", "zh", code)
        eve.locator(".table-btn").click()
        eve.wait_for_timeout(400)
        eve.locator(".ts-tv", has_text=re.compile("投到电视|Put it on a TV")).click(); eve.locator(".cast-phone", has_text=re.compile("我的手机|My phone")).click()
        ok(until(lambda: any(s["id"] == me(eve) and s.get("watch") for s in room(eve)["seats"])), "Eve just watches")
        eve.keyboard.press("Escape")
        eve.wait_for_timeout(400)
        names = {me(g): g._name for g in phones}
        by_id = {me(g): g for g in phones}
        ok(until(lambda: len(room(host)["seats"]) == 5), "five seated, one only watching")
        ok(room(host)["host"] == me(host), "Amy hosts")

        # between them, Dan's and Ben's phones have played every card but one before (a phone remembers
        # its last 300, the bank holds more): the table's first card is that one
        bank = re.findall(r'^    id: "([^"]+)"', open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data", "straightface.ts"), encoding="utf-8").read(), re.M)
        fresh = "haboob"  # 冷知识, a pack every table starts with
        rest = [c for c in bank if c != fresh]
        phones[3].evaluate("(ids) => localStorage.setItem('changle.sf.seen', JSON.stringify(ids))", rest[-300:])
        phones[1].evaluate("(ids) => localStorage.setItem('changle.sf.seen', JSON.stringify(ids))", rest[:-300])
        played = []

        host.locator(".lobby-actions .btn-primary").click()
        ok(all(until(lambda g=g: (view(g) or {}).get("id") == "straightface") for g in phones), "every phone is in the game")
        ok(until(lambda: (view(host) or {}).get("setup", {}).get("packs")), "the host's phone put in its packs")
        host.wait_for_timeout(1500)
        for g in (host, phones[1]):
            shot(g, "01-setup")
        shot(tv, "01-setup")
        ok(all(g.locator(".sf-lobby .sf-fan > span").count() == 4 for g in phones), "a dictionary for everyone who has sat down")
        ok(phones[1].locator(".game-setup").count() == 0 and host.locator(".game-setup").count() == 1, "only the host can change the settings")
        host.locator(".game-setup").click()
        host.wait_for_timeout(700)
        shot(host, "01-settings")
        host.locator(".game-setup-done .btn").click()
        host.wait_for_timeout(400)

        press(host, main_btn(host))
        ok(all(until(lambda g=g: phase(g) == "peek") for g in phones), "dealt: the word is up on every phone")
        ok(me(eve) not in view(host)["players"] and len(view(host)["players"]) == 4, "the watcher isn't dealt in")
        ok(until(lambda: eve.locator(".tvx").count() > 0), "the watcher's phone shows the big screen's view")
        ok((view(eve) or {}).get("me") is None, "and holds nobody's part")
        eve.wait_for_timeout(1200)
        shot(eve, "02-peek-watching")
        tv.wait_for_timeout(1500)
        shot(tv, "02-peek")

        rounds = 0
        while phase(host) not in ("finished", None) and rounds < 6:
            rounds += 1
            # (each phone hears of the new round by itself: a slow one still had the last one's result up, and its meaning)
            until(lambda: all(phase(g) == "peek" and view(g)["table"]["roundNumber"] == view(host)["table"]["roundNumber"] for g in phones))
            v = view(host)
            judge = v["table"]["judgeId"]
            parts = {pid: (view(g)["me"] or {}).get("role") for pid, g in by_id.items()}
            honest = next(pid for pid, r in parts.items() if r == "honest")
            bluffers = [pid for pid, r in parts.items() if r == "bluffer"]
            definition = view(by_id[honest])["me"]["definition"]
            at = f"[round {rounds}]"
            ok(parts[judge] == "judge" and len(bluffers) == 2, f"{at} judge {names[judge]}, honest {names[honest]}, bluffers {', '.join(names[b] for b in bluffers)}")
            ok(all((view(by_id[b])["me"] or {}).get("definition") is None for b in bluffers + [judge]), f"{at} only the honest phone has the real meaning")
            for g in phones + [tv]:
                ok(definition["zh"] not in text(g) and definition["en"] not in text(g), f"{at} {g._name}: the meaning is on no screen before anyone opens a book")
            jg = by_id[judge]
            if rounds == 1:
                jg.wait_for_timeout(900)
                shot(jg, "02-peek-judge")
                shot(by_id[honest], "02-peek-shut")

            # each player holds their dictionary open, reads, and says so
            ideas = []
            for pid in [honest] + bluffers:
                g = by_id[pid]
                ok(hold(g), f"{at} {g._name}'s dictionary opens")
                g.wait_for_timeout(500)
                held = text(g)
                if pid == honest:
                    ok(definition[g._lang] in held, f"{at} the honest one reads the meaning while holding")
                else:
                    seeds = view(g)["me"]["bluffSeeds"] or []
                    ideas.append([x[g._lang] for x in seeds])
                    ok(len(seeds) == 2 and seeds[0][g._lang] in held, f"{at} {g._name} reads two ideas while holding")
                if rounds == 1:
                    shot(g, f"03-holding-{'honest' if pid == honest else 'bluffer'}")
                ok(let_go(g) and definition[g._lang] not in text(g), f"{at} {g._name}: gone on letting go")
                if rounds == 1 and pid == honest:
                    shot(g, "03-looked")
                press(g, main_btn(g))
            ok(all(until(lambda g=g: phase(g) == "explain") for g in phones), f"{at} everyone has read theirs: explaining")
            if rounds == 1:
                jg.wait_for_timeout(600)
                shot(jg, "04-order-judge")
                shot(by_id[honest], "04-order-player")

            # the judge starts; each speaker says done (the judge moves the last one on); round 1: a tag
            press(jg, main_btn(jg))
            ok(until(lambda: view(host)["table"]["speakerId"] is not None), f"{at} the first speaker is up")
            order = view(host)["table"]["speakOrder"]
            for i, sp in enumerate(order):
                until(lambda sp=sp: view(host)["table"]["speakerId"] == sp)
                sg = by_id[sp]
                if rounds == 1 and i == 0:
                    tv.wait_for_timeout(1000)
                    shot(tv, "05-explain")
                    shot(sg, "05-speaking")
                    shot(jg, "05-judge")
                    other = next(by_id[x] for x in order if x != sp)
                    shot(other, "05-listening")
                    ok(hold(sg), f"{at} the one explaining can open their dictionary again")
                    sg.wait_for_timeout(500)
                    shot(sg, "05-speaking-again")
                    let_go(sg)
                    tagged = next((b for b in bluffers if b != sp), bluffers[0])
                    drag_tag(jg, tagged)
                    ok(until(lambda: (view(jg)["me"] or {}).get("suspectId") == tagged), f"{at} the judge dragged the tag onto {names[tagged]}")
                    jg.wait_for_timeout(500)
                    shot(jg, "05-judge-tagged")
                    ok(all((view(g)["me"] or {}).get("suspectId") is None for pid, g in by_id.items() if pid != judge), f"{at} the tag stays on the judge's phone")
                if i == len(order) - 1:
                    press(jg, main_btn(jg))
                else:
                    press(sg, main_btn(sg))
                    ok(until(lambda i=i: order.index(view(host)["table"]["speakerId"] or order[0]) == i + 1 or phase(host) != "explain"), f"{at} {sg._name} done: the next one is up")
            ok(until(lambda: phase(host) == "bets"), f"{at} four players: on to the bets")
            if rounds == 1:
                host.wait_for_timeout(500)
                shot(by_id[bluffers[0]], "06-bet")
                shot(jg, "06-bets-judge")
                shot(tv, "06-bets")
            for pid in [honest] + bluffers:
                g = by_id[pid]
                target = bluffers[0] if pid == honest else honest
                pick(g, names[target])
                if rounds == 1 and pid == honest:
                    g.wait_for_timeout(500)
                    shot(g, "06-bet-placed")
            ok(until(lambda: phase(host) == "accuse"), f"{at} all bets in: the judge decides")
            # rounds 1 and 3: the judge is fooled (a bluffer not tagged); 2 and 4: right
            suspect = (view(jg)["me"] or {}).get("suspectId")
            wrong = next((b for b in bluffers if b != suspect), None)
            target = wrong if rounds % 2 == 1 and wrong else honest
            jg.wait_for_timeout(300)
            pick(jg, names[target])
            if rounds == 1:
                jg.wait_for_timeout(300)
                shot(jg, "07-accuse")
                shot(by_id[honest], "07-waiting")
                shot(tv, "07-accuse")
            press(jg, main_btn(jg))
            ok(all(until(lambda g=g: phase(g) == "reveal") for g in phones), f"{at} the gavel: the reveal on every phone")
            start = time.time()
            if rounds <= 2:
                for k, wait in enumerate((420, 700, 1100, 1300, 1300, 1300)):
                    host.wait_for_timeout(wait)
                    shot(host, f"08-show-r{rounds}-{k}")
                    shot(tv, f"08-show-r{rounds}-{k}")
                    if rounds == 1 and k == 3:
                        ok(definition[host._lang] not in text(host), f"{at} the books open before anyone reads what it means")
            stamped = until(lambda: any(g.locator(".stamp-layer").count() for g in phones), 14000)
            if rounds % 2 == 1 and wrong:
                spent = time.time() - start
                ok(stamped and spent > 5, f"{at} the drinks land after the show ({spent:.1f}s)")
                if rounds == 1:
                    host.wait_for_timeout(900)
                    shot(host, "08-stamp")
                    shot(tv, "08-stamp")
            clear_stamps(phones + [tv, eve])
            m = view(host).get("master")
            if m:
                mg = by_id[m]
                ok(target == m, f"{at} the fooling bluffer is the master")
                ok(until(lambda: mg.locator(".sf-master").count() == 1), f"{at} {mg._name}'s phone offers the pick")
                mg.wait_for_timeout(500)
                shot(mg, f"09-master-r{rounds}")
                victim = next(pid for pid in by_id if pid != m)
                pick(mg, names[victim])
                ok(until(lambda: view(host).get("picked") == victim), f"{at} picked {names[victim]}")
                clear_stamps(phones + [tv, eve])
            ok(all(until(lambda g=g: definition[g._lang] in text(g), 9000) for g in phones), f"{at} every phone shows the real meaning now")
            ok(until(lambda: definition[tv._lang] in text(tv), 9000), f"{at} so does the TV")
            replayed = {g._name: seen for g in phones + [tv] if (seen := shut_again(g))}
            ok(not replayed, f"{at} the show played once everywhere ({replayed})")
            card = view(host).get("cardId")
            played.append(card)
            ok(card and all(view(g).get("cardId") == card for g in phones + [tv]), f"{at} every screen knows which card it was ({card})")
            if rounds == 1:
                ok(card == fresh, f"{at} the one card nobody at the table has played came up ({card})")
            sent = [(g._name, x[1]) for g in phones for x in g._sf if x[0] == "/sf/round"]
            ok(len(sent) == rounds and all(n == host._name for n, _ in sent) and sent[-1][1].get("card") == card and sent[-1][1].get("players") == 4, f"{at} the host's phone counted the round, once ({[(n, b.get('card')) for n, b in sent]})")
            ok(all(g.locator(".sf-report-link").count() == 1 for g in phones), f"{at} every phone can flag the card")
            if rounds == 2:
                bg = phones[1]
                press(bg, bg.locator(".sf-report-link"))
                ok(until(lambda: bg.locator(".sf-report").count() == 1), f"{at} Ben opens the flag sheet")
                bg.wait_for_timeout(700)  # let the sheet finish rising before tapping in it
                press(bg, bg.locator(".sf-reason").nth(0))
                bg.locator(".sf-report textarea").fill("net check")
                shot(bg, "08-report")
                press(bg, bg.locator(".sf-report .btn-primary"))
                ok(until(lambda: "Got it" in bg.locator(".sf-report").inner_text()), f"{at} sent: thanks")
                reports = [x[1] for x in bg._sf if x[0] == "/sf/report"]
                ok(len(reports) == 1 and reports[0].get("card") == card and reports[0].get("reason") == "wrong" and reports[0].get("lang") == "en", f"{at} the flag went out for this card ({reports})")
                press(bg, bg.locator(".sf-report .btn-primary"))
                bg.wait_for_timeout(400)
            if rounds <= 2:
                host.wait_for_timeout(1500)
                for g in (by_id[honest], phones[1], host):
                    shot(g, f"10-result-r{rounds}")
                shot(tv, f"10-result-r{rounds}")
            if rounds == 1:
                shot(eve, "10-result-watching")
            for g in phones:
                ok(no_sideways(g), f"{at} {g._name}: no sideways scroll")
            # the judge moves on (the host would too): the next round is dealt at once
            last = view(host)["table"]["roundNumber"] >= view(host)["table"]["roundsPlanned"]
            press(jg, main_btn(jg))
            ok(until(lambda: phase(host) == ("finished" if last else "peek")), f"{at} {'the end' if last else 'straight on to the next word'}")

        ok(phase(host) == "finished" and rounds == 4, f"four rounds, then the end ({rounds})")
        host.wait_for_timeout(900)
        under = host.evaluate("() => { const d = document.querySelector('.react-dock').getBoundingClientRect(); return [...document.querySelectorAll('.sf-foot .btn')].filter((b) => b.getBoundingClientRect().bottom > d.top + 1).length; }")
        ok(host.locator(".next-dish").count() == 1 and under == 0 and not any(g.locator(".next-dish").count() for g in phones if g is not host), f"the host alone has the way to the next game, over the reactions, and the game's own buttons over that ({under})")
        tv.wait_for_timeout(3500)
        for g in (host, phones[1]):
            shot(g, "11-finished")
        shot(tv, "11-finished")
        v = view(host)
        ok(len(v.get("learned") or []) == 4, "the end lists the four words")
        for g in phones:
            seen = g.evaluate("JSON.parse(localStorage.getItem('changle.sf.seen') || '[]')")
            ok(all(c in seen for c in played), f"{g._name}'s phone remembers the four cards played ({len(seen)} in all)")
        ok(all(g.locator(".sf-night-deck > li").count() == 8 for g in phones), "tonight's dictionary on every phone: four people, four words")
        ok(len({g.locator(".sf-slip-who .entry-word").first.inner_text() for g in phones}) == 1, "the same names on every phone (the table's names, not 'you')")
        played_all = [l["term"]["zh"] for l in v.get("learned") or []]
        ok(len(set(played_all)) == len(played_all), f"no word twice in one game, though Dan's phone had played every card ({played_all})")
        bg = phones[1]
        press(bg, bg.locator(".sf-foot-row .btn-quiet"))
        ok(until(lambda: bg.locator(".sf-share-img").count() == 1 and bg.evaluate("document.querySelector('.sf-share-img').naturalWidth") == 1080, 15000), "Ben's phone draws tonight's picture")
        size = bg.evaluate("[document.querySelector('.sf-share-img').naturalWidth, document.querySelector('.sf-share-img').naturalHeight]")
        ok(size[0] == 1080 and size[1] >= 1440, f"the picture: 1080 wide, at least 3:4 ({size})")
        data = bg.evaluate("document.querySelector('.sf-share-img').src")
        with open(os.path.join(OUT, "picture-net-en.jpg"), "wb") as f:
            f.write(base64.b64decode(data.split(",", 1)[1]))
        bg.wait_for_timeout(500)
        shot(bg, "12-share")
        bg.keyboard.press("Escape")
        for g in phones + [tv, eve]:
            real = [e for e in g._errs if "favicon" not in e and "ResizeObserver" not in e]
            ok(not real, f"{g._name}: no errors ({real[:2]})")
        browser.close()
    print("\nall good" if not fails else f"\n{len(fails)} failure(s)")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
