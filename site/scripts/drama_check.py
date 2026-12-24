"""戏精大赏, every way to play it: on one phone, and at a table with a TV. Against the local dev servers
(site/README.md); the steps are drama_table.py's.

usage: python3 scripts/drama_check.py [base_url] [zh|en] [part ...]
parts: posters show solo peer pk classic read own written groups taps fits sideways calm table all-on own-table
Screenshots go to $SHOTS (default: /tmp/drama).
"""
import json, os, sys, time
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from drama_table import (  # noqa: E402
    LANG, MAIN, PICKS, SHOWS, ballot, clear_stamps, cut, errors, fails, finish, me, member, next_act, ok, one_phone, past_lots,
    phase, pick_show, press, read_cards, room_points, shot, sides, table, turn_card, until, view,
)

OUT = os.environ.get("SHOTS", "/tmp/drama")
AXE = os.path.join(os.path.dirname(__file__), "../node_modules/axe-core/axe.min.js")


def deal(pg):
    """From the posters to the first card: the lots if nobody volunteered, then the story."""
    press(pg)
    ok(past_lots(pg), "the lots, then the story")
    pg.wait_for_timeout(700)


def cards(pg, secrets=True):
    """The phone goes from hand to hand: how many cards, and how many of them say 你就是."""
    n = culprits = 0
    while pg.locator(".dm-card-back").count():
        words = turn_card(pg)
        ok(len(words) > 8, f"card {n + 1} says who they are ({words.split(chr(10))[0]})")
        culprits += "你就是" in words or "You are the " in words or "You're the " in words
        ok(pg.locator(".dm-card.is-culprit").count() == 0, f"card {n + 1}: nothing but the words gives the culprit away")
        n += 1
        press(pg, 200)
        pg.wait_for_timeout(700)
    return n, culprits


def lines(pg, most=40):
    """跟读 to the end: a tap a line, until the free minute (or the ballot)."""
    seen = []
    for _ in range(most):
        pg.wait_for_timeout(760)
        if pg.locator(".dm-ballot").count():
            break
        prog = pg.locator(".dm-cue-prog")
        label = prog.first.get_attribute("aria-label") if prog.count() else "free"
        if label not in seen:
            seen.append(label)
        pg.locator(MAIN).last.click(timeout=5000)
    return seen


def reveal(pg, n):
    ok(until(lambda: pg.locator(".dm-headline").count() == 1, 8000), "the truth is out")
    ok(until(lambda: pg.locator(".dm-truths li").count() == n, 6000), f"all {n} cards face up")
    until(lambda: pg.locator(".stamp-layer").count() == 1, 9000)
    clear_stamps([pg])


# ------------------------------------------------------------------ one phone

def posters(b):
    pg = one_phone(b)
    tabs = pg.locator(".dm-bills-tabs button")
    ok(tabs.count() == len(SHOWS), "five posters")
    for i, s in enumerate(SHOWS):
        tabs.nth(i).click()
        pg.wait_for_timeout(800)
        ok(pg.locator(f".dm-bill.is-on[data-mode={s}]").count() == 1 and tabs.nth(i).get_attribute("aria-checked") == "true", f"a tap on its name brings {s}'s poster to the middle")
    # a swipe: the row settles on the poster in the middle, and that's tonight's
    pg.evaluate("() => { const r = document.querySelector('.dm-bills-row'); r.scrollTo({ left: 0, behavior: 'instant' }); }")
    ok(until(lambda: tabs.first.get_attribute("aria-checked") == "true", 3000), "swiped back to the first: that's what's on")
    ok(pg.locator(MAIN).count() == 1, "one big button")
    errors([pg])
    pg.context.close()


def show(b, n=5):
    pg = one_phone(b, n, name=f"show{n}")
    deal(pg)
    ok(pg.locator(".dm-story").count() == 1, "the story, on the stage it plays on")
    shot(pg, OUT, "1-story")
    press(pg)
    pg.wait_for_timeout(800)
    k, culprits = cards(pg)
    ok(k >= 2 and culprits == 1, f"{k} actors, one of them the culprit")
    ok(until(lambda: pg.locator(".dm-cue").count() == 1, 4000), "the first line is up")
    pg.wait_for_timeout(1500)
    shot(pg, OUT, "2-line")
    seen = lines(pg)
    ok(len(seen) == 4 * k + 1, f"every line has its turn, then a free minute ({len(seen)} for {k} actors)")
    ok(until(lambda: pg.locator(".dm-ballot").count() == 1, 4000), "the vote")
    shot(pg, OUT, "3-hands")
    ok(room_points(pg), "everyone points, the thumb holds, the mask comes off")
    reveal(pg, k)
    shot(pg, OUT, "4-reveal")
    ok(pg.locator(".dm-who-row button").count() == n, "and who's on next, right there")
    press(pg)
    ok(until(lambda: pg.locator(".dm-casting, .dm-story").count() > 0, 5000), "act two")
    errors([pg])
    pg.context.close()


def solo(b):
    """One name tapped: a monologue, and the room shouts which of three secrets is the real one."""
    pg = one_phone(b, 4, name="mono")
    pg.locator(".dm-who-row button").nth(3).click()
    press(pg)
    ok(past_lots(pg), "one volunteer: no lots")
    press(pg, 1200)
    pg.wait_for_timeout(800)
    k, culprits = cards(pg)
    ok(k == 1 and culprits == 0, "one card, with a secret and nobody to find")
    pg.wait_for_timeout(1200)
    cut(pg)
    ok(until(lambda: pg.locator(".dm-ballot .dm-secret").count() == 3, 4000), "three secrets to choose from")
    ok(room_points(pg, 1), "A, B or C")
    ok(until(lambda: pg.locator(".dm-secret-results li.is-true").count() == 1, 8000), "the real one, marked")
    errors([pg])
    pg.context.close()


def peer(b):
    """Every name tapped: nobody's watching, so the actors point at each other."""
    pg = one_phone(b, 4, name="peer")
    for i in range(4):
        pg.locator(".dm-who-row button").nth(i).click()
    press(pg)
    past_lots(pg)
    press(pg, 1200)
    pg.wait_for_timeout(800)
    k, culprits = cards(pg)
    ok(k == 4 and culprits == 1, "four on stage")
    pg.wait_for_timeout(1200)
    cut(pg)
    ok(until(lambda: pg.locator(".dm-ballot").count() == 1, 4000), "the vote")
    ok(room_points(pg, 2), "they point at each other")
    reveal(pg, 4)
    errors([pg])
    pg.context.close()


def other(b, mode):
    """A duel, a famous scene, a reading: stars, and nobody to find."""
    pg = one_phone(b, 4, name=mode)
    pick_show(pg, mode)
    deal(pg)
    shot(pg, OUT, "1-story")
    press(pg)
    pg.wait_for_timeout(800)
    if mode == "read":
        ok(pg.locator(".dm-readcard").count() == 1, "the piece, to read over first")
        press(pg)
    else:
        k, culprits = cards(pg)
        ok(k >= 2 and culprits == 0, f"{k} cards, no culprit")
    ok(until(lambda: pg.locator(".dm-cue, .dm-reading").count() >= 1, 5000), "on stage")
    pg.wait_for_timeout(1300)
    shot(pg, OUT, "2-line")
    if mode == "read":  # nothing to tap from line to line since Dec 22: the phone listens (drama_read_check.py)
        pg.get_by_role("button", name="读完了" if LANG == "zh" else "Done", exact=True).click(timeout=5000)
    else:
        lines(pg)
    ok(until(lambda: pg.locator(".dm-ballot").count() == 1, 4000), "then the stars")
    ok(room_points(pg), "and the result")
    ok(until(lambda: pg.locator(".dm-headline").count() == 1, 8000), "who did it best")
    shot(pg, OUT, "4-reveal")
    errors([pg])
    pg.context.close()


def own(b):
    """现编一出: ideas in, the typewriter, and the curtain goes up on it."""
    pg = one_phone(b, 5, name="own")
    member(pg)
    asks = []
    pg.on("request", lambda r: asks.append(json.loads(r.post_data)) if r.url.endswith("/ai/scene") and r.method == "POST" else None)
    pick_show(pg, "own")
    pg.locator(".dm-own-offer button").nth(1).click()
    pg.locator(".dm-own-form input").fill("老板的假发掉进火锅" if LANG == "zh" else "The boss's wig fell in the hot pot")
    pg.locator(".dm-own-form button").click()
    ok(until(lambda: pg.locator(".dm-own-slips li").count() == 2, 3000), "two ideas on the table: one of ours, one of theirs")
    press(pg)
    ok(until(lambda: pg.locator(".dm-type").count() == 1, 4000), "the typewriter")
    pg.wait_for_timeout(2500)
    shot(pg, OUT, "1-typing")
    ok(until(lambda: pg.locator(".dm-type-paper li.is-in").count() >= 2, 15000), "the roles as they're cast")
    ok(until(lambda: pg.locator(".dm-type").count() == 0, 30000), "it's written")
    ok(past_lots(pg) and pg.locator(".dm-story").count() == 1, "and goes straight on stage")
    ok("AI" in pg.locator(".dm-story").inner_text(), "credited to the AI and the table")
    ok([(x["lang"], x.get("only")) for x in asks] == [(LANG, True)], "one phone reads one language: it's written in that alone")
    errors([pg])
    pg.context.close()


def written(b):
    """A scene somebody at the table writes: on next, credited to them, with them on stage."""
    pg = one_phone(b, 4, name="written")
    pg.locator(".dm-tonight").click()
    pg.locator(".dm-written .btn").click()
    pg.wait_for_selector("#dw-title")
    pg.locator("#dw-title").fill("空月饼盒")
    pg.locator("#dw-setup").fill("中秋家宴上，最贵的那盒月饼只剩一个空盒子。")
    for i, n in enumerate(("外婆", "表弟", "新女婿")):
        pg.locator(".dw-role").nth(i).locator("input").first.fill(n)
    pg.locator("#dw-culprit").fill("偷月饼的人")
    pg.locator("#dw-card").fill("月饼是你偷吃的，盒子是你放回去的。要比谁都生气。")
    pg.locator(".dm-writer .chip", has_text="老王").click()
    pg.locator(".dm-writer button[type=submit]").click()
    ok(until(lambda: pg.locator(".dw-note").count() == 1, 3000), "the scene is added to the table")
    shot(pg, OUT, "1-form")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(600)
    ok("空月饼盒" in pg.locator(".dm-tonight").inner_text(), "and tonight's line says it's on first")
    deal(pg)
    words = pg.locator(".dm-story").inner_text()
    ok("空月饼盒" in words and "老王" in words, "it's played first, by 老王")
    ok(pg.locator(".dm-cast .dm-plaque", has_text="老王").count() == 1, "who is on stage in it")
    errors([pg])
    pg.context.close()


def groups(b):
    """Whose stories: the host picks a group, and theirs come first."""
    pg = one_phone(b, 4, name="groups")
    pg.locator(".dm-tonight").click()
    pills = pg.locator(".dm-groups .ui-pill-toggle")
    ok(pills.count() >= 4 and pg.locator(".dm-groups .ui-pill-toggle[aria-pressed=true]").count() == 0, f"{pills.count()} groups, none picked")
    name = pills.nth(1).inner_text().strip()
    pills.nth(1).click()
    ok(until(lambda: pg.locator(".dm-groups .ui-pill-toggle[aria-pressed=true]").count() == 1, 2000), f"the host picks {name}")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(500)
    ok(name in pg.locator(".dm-tonight").inner_text(), "and tonight's line says so")
    deal(pg)
    errors([pg])
    pg.context.close()


def taps(b):
    """A double tap does one thing: the second lands on whatever the first brought up."""
    pg = one_phone(b, 5, name="taps")
    deal(pg)
    press(pg)
    pg.wait_for_timeout(900)
    first = pg.locator(".dm-card-holder").inner_text()
    pg.locator(".dm-card-back").click()
    pg.wait_for_timeout(1000)

    def twice():
        box = pg.locator(MAIN).last.bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        pg.touchscreen.tap(x, y)
        pg.wait_for_timeout(220)
        pg.touchscreen.tap(x, y)
        pg.wait_for_timeout(500)

    twice()
    ok(pg.locator(".dm-card-front.is-side1").count() == 1, "翻过来 twice: the other side of the paper, still in the same hands")
    pg.wait_for_timeout(600)
    twice()
    ok(pg.locator(".dm-card-back").count() == 1 and pg.locator(".dm-card-holder").inner_text() != first and pg.locator(".dm-card.is-flipped").count() == 0, "看好了 twice: the next card, still face down")
    cards(pg)
    until(lambda: pg.locator(".dm-cue").count() == 1, 4000)
    pg.wait_for_timeout(1200)
    prog = pg.locator(".dm-cue-prog").first
    a = prog.get_attribute("aria-label")
    twice()
    z = prog.get_attribute("aria-label")
    ok(a != z and "2" in z and "3" not in z.split("，")[0].split(" of ")[0], f"说完了 twice: one line on, not two ({a} → {z})")
    cut(pg)
    until(lambda: pg.locator(".dm-ballot").count() == 1, 4000)
    pg.wait_for_timeout(800)
    twice()
    ok(pg.locator(".dm-count3").count() == 1, "三、二、一 twice: it counts once")
    errors([pg])
    pg.context.close()


LOOK = """() => {
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.closest('[aria-hidden=true]'); };
  const small = [...document.querySelectorAll('.dm button, .dm a[href], .dm input, .game-actions button')].filter(seen).filter((e) => { const r = e.getBoundingClientRect(); return !e.classList.contains('dm-star') && Math.min(r.width, r.height) < 43.5; }).map((e) => (e.innerText || e.ariaLabel || e.className).slice(0, 16));
  const tiny = new Set(); const w = document.createTreeWalker(document.querySelector('.dm') || document.body, 4);
  while (w.nextNode()) { const p = w.currentNode.parentElement; if (w.currentNode.data.trim() && seen(p) && parseFloat(getComputedStyle(p).fontSize) < 12) tiny.add(p.className); }
  const main = [...document.querySelectorAll('.game-actions .btn-primary')].filter(seen).map((e) => e.getBoundingClientRect());
  return { wide: document.scrollingElement.scrollWidth > innerWidth, small, tiny: [...tiny], reach: main.every((r) => r.bottom <= innerHeight + 1 && r.top >= 0) };
}"""
RULES = "async () => { const r = await axe.run(document.querySelector('.dm'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }); return r.violations.map((v) => v.id + ' ' + v.nodes[0].target.join(' ')); }"


def look(pg, tag):
    """The rules every screen keeps: nothing wider than the phone, nothing small to read or to tap, axe clean."""
    info = pg.evaluate(LOOK)
    ok(not info["wide"] and info["reach"] and not info["small"] and not info["tiny"], f"{tag}: it fits, and nothing is small {info if info['wide'] or info['small'] or info['tiny'] or not info['reach'] else ''}")
    if not pg.evaluate("() => !!window.axe"):
        pg.evaluate(open(AXE, encoding="utf-8").read() + ";0")
    found = pg.evaluate(RULES)
    ok(not found, f"{tag}: axe {found[:2]}")


def fits(b):
    for lang, w, h, n in (("zh", 390, 664, 5), ("en", 390, 664, 5), ("zh", 320, 568, 4), ("en", 320, 568, 8)):
        t = f"{lang} {w}x{h}"
        pg = one_phone(b, n, lang, w, h, name=f"fits-{lang}{w}")
        look(pg, f"{t} posters")
        pick_show(pg, "own")
        pg.wait_for_timeout(500)
        look(pg, f"{t} 现编一出")
        pick_show(pg, "show")
        pg.locator(".dm-tonight").click()
        pg.wait_for_timeout(700)
        look(pg, f"{t} the options")
        pg.keyboard.press("Escape")
        pg.wait_for_timeout(500)
        deal(pg)
        look(pg, f"{t} the story")
        press(pg)
        pg.wait_for_timeout(900)
        turn_card(pg)
        look(pg, f"{t} a card")
        shot(pg, OUT, "card")
        press(pg, 100)
        pg.wait_for_timeout(700)
        cards(pg)
        pg.wait_for_timeout(4300)
        look(pg, f"{t} a line")
        shot(pg, OUT, "line")
        cut(pg)
        pg.wait_for_timeout(1000)
        look(pg, f"{t} the vote")
        ok(room_points(pg), f"{t}: voted")
        pg.wait_for_timeout(4200)
        look(pg, f"{t} the reveal")
        shot(pg, OUT, "reveal")
        errors([pg])
        pg.context.close()


def sideways(b):
    """The phone on its side: the stage on the left, the words and the button on the right, nothing under anything."""
    pg = one_phone(b, 5, w=844, h=390, name="sideways")
    deal(pg)
    press(pg)
    pg.wait_for_timeout(900)
    cards(pg)
    pg.wait_for_timeout(3500)
    shot(pg, OUT, "act")
    box = pg.evaluate("""() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); };
      return { stage: r('.dm-stagebox'), cue: r('.dm-cue'), main: r('.game-actions .btn-primary'), h: innerHeight, w: innerWidth }; }""")
    ok(box["stage"] and box["cue"] and box["stage"][2] <= box["cue"][0] + 1, f"the stage is left of the words {box['stage']} {box['cue']}")
    ok(box["main"][3] <= box["h"] + 1 and box["cue"][3] <= box["main"][1] + 1, "the words end above the button")
    errors([pg])
    pg.context.close()


def calm(b):
    """Reduced motion: every step still gets where it's going."""
    pg = one_phone(b, 4, name="calm", calm=True)
    deal(pg)
    press(pg)
    pg.wait_for_timeout(700)
    k, _ = cards(pg)
    pg.wait_for_timeout(900)
    ok(pg.locator(".dm-cue").inner_text().strip() != "", "the line is there at once")
    cut(pg)
    ok(until(lambda: pg.locator(".dm-ballot").count() == 1, 4000), "the vote")
    ok(room_points(pg), "the reveal")
    reveal(pg, k)
    errors([pg])
    pg.context.close()


# ------------------------------------------------------------------ a table with a TV

def watch(b):
    """Five phones and a TV, two acts: volunteers, whose turn it is, who may turn the page, the ballots."""
    tv, P = table(b, 5)
    host = P[0]
    ok(until(lambda: tv.locator(".tvd-bill").count() == 1, 5000), "the TV: tonight's poster")
    P[1].locator(".dm-who-me button").first.click()
    P[2].locator(".dm-who-me button").first.click()
    ok(until(lambda: view(host)["next"]["lo"] >= 2, 3000), "two volunteers, and everyone sees who")
    shot(tv, OUT, "1-setup")
    press(host)
    ok(until(lambda: phase(host) == "brief", 5000), "curtain")
    actors, house = sides(P)
    ok({P[1]._name, P[2]._name} <= {g._name for g in actors}, "both volunteers are on stage")
    ok(all((view(g) or {}).get("me") for g in actors) and not any((view(g) or {}).get("me") for g in house), "a card for each actor, and only them")
    ok(sum(1 for g in actors if view(g)["me"]["culprit"]) == 1, "one of them did it")
    past_lots(actors[0])
    tv.wait_for_timeout(1000)
    shot(tv, OUT, "2-story")
    ok(read_cards(actors, host), "cards read: action")
    tv.wait_for_timeout(1800)
    shot(tv, OUT, "3-line")
    v = view(host)
    ok(v["cue"]["i"] == 0 and tv.locator(".tvd-sub").count() == 1, "the first line, on the TV")
    # whose line it is has it big, with the button; an actor who isn't next has none; the house throws
    who = until(lambda: next((g for g in actors if g.locator(".dm-cue.is-mine").count()), None), 4000)
    ok(who is not None and sum(1 for g in actors if g.locator(".dm-cue.is-mine").count()) == 1, "the line is on one phone")
    ok(all(g.locator(".dm-toss-row").count() == 1 for g in house), "the house has its flowers and tomatoes")
    for _ in range(3):
        i = view(host)["cue"]["i"]
        g = until(lambda: next((a for a in actors if a.locator(".dm-cue.is-mine").count()), None), 4000)
        press(g)
        ok(until(lambda: view(host)["cue"]["i"] == i + 1, 3000), f"line {i + 1} said: on to the next, for everyone")
    cut(actors[0])
    ok(until(lambda: phase(host) == "vote", 5000), "收场: the vote")
    tv.wait_for_timeout(900)
    shot(tv, OUT, "4-vote")
    ok(all(g.locator(".dm-ballot").count() == 1 for g in house) and all(g.locator(".dm-ballot").count() == 0 for g in actors), "a ballot for whoever watched, none for whoever acted")
    for k, g in enumerate(house):
        ballot(g, k)
    ok(until(lambda: phase(host) == "reveal", 6000), "every ballot in: the reveal")
    ok(until(lambda: tv.locator(".tvd-cards li").count() == len(actors), 8000), "the TV turns every card over")
    tv.wait_for_timeout(2500)
    shot(tv, OUT, "5-truth")
    ok(next_act(P), "the next act")
    ok(until(lambda: phase(host) == "brief" and view(host)["round"] == 2, 6000), "act two is dealt")
    errors(P + [tv])
    for g in P + [tv]:
        g.context.close()


def all_on(b):
    """Three at the table, all of them up: the actors vote on each other."""
    tv, P = table(b, 3)
    host = P[0]
    for g in P:
        g.locator(".dm-who-me button").first.click()
    until(lambda: view(host)["next"]["lo"] == 3, 3000)
    press(host)
    until(lambda: phase(host) == "brief", 5000)
    actors, house = sides(P)
    ok(len(actors) == 3 and not house and view(host)["peer"], "all three on stage, nobody watching")
    ok(read_cards(actors, host), "action")
    host.wait_for_timeout(900)
    cut(actors[0])
    until(lambda: phase(host) == "vote", 5000)
    for k, g in enumerate(actors):
        g.wait_for_selector(".dm-ballot")
        ok(g.locator(PICKS).count() == 2, f"{g._name}: the other two, never themselves")
        ballot(g, k)
    ok(until(lambda: phase(host) == "reveal", 6000), "the reveal")
    errors(P + [tv])
    for g in P + [tv]:
        g.context.close()


def own_table(b):
    """现编一出 at a table: everyone's ideas, one typewriter on every screen."""
    tv, P = table(b, 4)
    host = P[0]
    member(host)
    pick_show(host, "own")
    ok(until(lambda: bool(view(P[1]).get("own")), 3000), "everyone's asked for ideas")
    ok(until(lambda: view(host)["own"].get("only") == LANG, 3000), "every phone has said what it reads, and it's the same")
    for g, x in zip(P[1:], ("会说话的马桶", "奶奶的彩票", "一只逃跑的龙虾") if LANG == "zh" else ("A toilet that talks back", "Grandma's lottery ticket", "A lobster on the run")):
        g.locator(".dm-own-form input").fill(x)
        g.locator(".dm-own-form button").click()
        g.wait_for_timeout(250)
    ok(until(lambda: tv.locator(".tvd-slips li").count() == 3, 3000), "the slips land on the TV")
    shot(tv, OUT, "own-1-ideas")
    ok(P[1].locator(".dm-own-slips button:not([disabled])").count() == 1, "a guest can take back their own, not the others'")
    press(host)
    ok(until(lambda: all(g.locator(".dm-type").count() == 1 for g in P + [tv]), 5000), "the typewriter, on every screen")
    tv.wait_for_timeout(3000)
    shot(tv, OUT, "own-2-typing")
    ok(until(lambda: phase(host) == "brief", 40000), "written, and on stage")
    c = view(host)["credit"] or {}
    ok(c.get("name") == "AI" and len(c.get("ideas") or []) == 3, "credited to the AI and whoever had the ideas")
    title = view(host)["scene"]["title"]
    ok(title["zh"] == title["en"], "written in the language they all read")
    errors(P + [tv])
    for g in P + [tv]:
        g.context.close()


PARTS = {
    "posters": posters, "show": show, "solo": solo, "peer": peer,
    "pk": lambda b: other(b, "pk"), "classic": lambda b: other(b, "classic"), "read": lambda b: other(b, "read"),
    "own": own, "written": written, "groups": groups, "taps": taps, "fits": fits, "sideways": sideways, "calm": calm,
    "table": watch, "all-on": all_on, "own-table": own_table,
}


def run(browser, parts):
    for name in parts:
        print(f"\n## {name}", flush=True)
        start = time.time()
        try:
            PARTS[name](browser)
        except Exception as e:  # one part that breaks doesn't stop the others
            ok(False, f"{name} broke off: {str(e).splitlines()[0][:160]}")
        print(f"   ({time.time() - start:.0f} s)", flush=True)
    return fails


def main():
    with sync_playwright() as p:
        b = p.chromium.launch()
        run(b, [a for a in sys.argv[1:] if a in PARTS] or list(PARTS))
        finish(b, [])


if __name__ == "__main__":
    main()
