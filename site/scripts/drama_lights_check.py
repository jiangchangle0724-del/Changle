"""戏精大赏, the narrator and the stage lights: the big screen announces each act and what it's about, says
what happens next, a call from the house, the twist, whether they were caught; the house lights go down while
a scene plays; the twist turns the stage's light, and the last half minute beats red. The twist comes with
the third step's first line, so the scene is read that far, then to its end. The recordings play (voice.ts
keeps a list of what was said, in dev); the browser's own voice is caught, and has nothing to say. Against
the local dev servers (site/README.md).

usage: python3 scripts/drama_lights_check.py [base_url] [zh|en]
Screenshots go to $SHOTS (default: /tmp/drama-lights).
"""
import os, sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from drama_table import LANG, ballot, cut, finish, ok, phase, press, read_cards, shot, sides, table, tv_page, until, view  # noqa: E402

OUT = os.environ.get("SHOTS", "/tmp/drama-lights")
L = {
    "again": {"zh": "换个说法！", "en": "New choice!"},
}
# the voice is caught here instead of spoken
CATCH = """
window.__said = [];
if (window.speechSynthesis) {
  window.speechSynthesis.speak = (u) => { window.__said.push(u.text); };
  window.speechSynthesis.cancel = () => {};
}
"""


def spoken(pg):
    """What the browser's own voice would have said. (A silent space is how a tap unlocks it on an iPhone: not a line.)"""
    return [s for s in pg.evaluate("() => window.__said || []") if s.strip()]


def said(pg):
    """What the narrator said, line by line: his own by their names, a scene's by its part."""
    return [n.get("show") or n.get("gala") or f"{n['scene']} {n['part']}" for c in pg.evaluate("() => window.__dmSaid || []") for n in c["lines"]]


def say_line(actors, host):
    """Whoever has the line says it: one tap, one line on."""
    i = view(host)["cue"]["i"]
    g = until(lambda: next((a for a in actors if a.locator(".dm-cue.is-mine").count()), None), 9000)
    press(g)
    return until(lambda: phase(host) != "act" or view(host)["cue"]["i"] > i, 3000)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        tv, phones = table(browser, 4, init=CATCH, tv=tv_page(browser, init=CATCH))
        host = phones[0]
        ok((view(host) or {}).get("voice") is True, "the narrator is on unless the host turns it off")
        for g in phones[1:3]:
            g.locator(".dm-who-me button").first.click()
        press(host)
        ok(until(lambda: phase(tv) == "brief"), "the cards are dealt")
        scene = (view(tv).get("scene") or {}).get("id")
        ok(until(lambda: said(tv)[-3:] == ["act1", f"{scene} open", "cards"], 14000), f"the narrator announces the act, its story, and the cards: {said(tv)}")
        ok(not any(said(g) or spoken(g) for g in phones), "with a big screen, no phone speaks")
        actors, house = sides(phones)
        fan = house[0]
        ok(read_cards(actors, host), "the scene plays")
        ok(until(lambda: said(tv)[-1:] == ["action"], 3000), "the slate claps: action")
        tv.wait_for_timeout(2600)
        shot(tv, OUT, "01-act-house-down")
        wash = tv.evaluate("() => getComputedStyle(document.querySelector('.tvx-wash')).opacity")
        ok(float(wash) < 0.5, f"the house lights are down ({wash})")

        fan.get_by_role("button", name=L["again"][LANG]).click()
        ok(until(lambda: said(tv)[-1:] == ["again"], 4000), "a call from the house, read out")

        # the twist, with the third step's first line
        at = view(host)["cue"]["twist"]
        while phase(host) == "act" and view(host)["cue"]["i"] < at:
            say_line(actors, host)
        ok(until(lambda: view(tv).get("twist"), 4000), f"the twist lands with line {at + 1}")
        ok(until(lambda: tv.locator(".dm-backdrop .dm-cue-flash").count() == 1, 3000, 40), "a flash as it lands")
        tv.wait_for_timeout(250)
        shot(tv, OUT, "02-twist-flash")
        tv.wait_for_timeout(1500)
        shot(tv, OUT, "03-twist-cold")
        ok(tv.locator('.dm-backdrop .dm-cam[data-step="2"]').count() == 1 and tv.locator(".dm-backdrop .dm-look.is-on").count() == 1, "the set has the light of the third step (drama_scape_check.py has the rest)")
        ok(until(lambda: said(tv)[-2:] == ["twist", f"{scene} twist"], 5000), "the narrator breaks the twist")
        # the next line waits for him
        ok(until(lambda: tv.locator(".tvd-turn").count() == 0, 14000, 60), "then the next line has the stage")
        left = tv.evaluate("() => { const c = window.__dmSaid.at(-1); return Math.round(c.at + c.long * 1000 - performance.now()); }")
        ok(-3500 < left < 150, f"once he's done, and not long after ({-left} ms)")
        ok(fan.locator('.dm-backdrop .dm-cam[data-step="2"]').count() == 1, "the phones' little stages turn too")

        # the lines said, a free minute: its last half beats red
        while phase(host) == "act" and view(host)["cue"]["i"] < view(host)["cue"]["n"]:
            say_line(actors, host)
        left = until(lambda: tv.evaluate("() => Math.round((window.__room.game.endsAt - Date.now()) / 1000)"), 3000)
        ok(20 < left <= 95, f"every line said: a free minute ({left} s)")
        ok(until(lambda: said(tv)[-1:] == ["free"], 3000), "and the narrator says so")
        print(f"     (waiting {max(0, left - 30)} s for the last half minute)", flush=True)
        ok(until(lambda: tv.locator(".dm-backdrop .dm-cue-late").count() == 1, max(0, left - 30) * 1000 + 12000, 500), "the last half minute beats red")
        tv.wait_for_timeout(700)
        shot(tv, OUT, "04-late")
        press(actors[0]) if actors[0].locator(".dm-stage-bill.is-cut").count() == 0 else cut(actors[0])
        ok(until(lambda: phase(host) == "vote", 6000), "the vote")
        ok(until(lambda: said(tv)[-1:] == ["who"], 3000), "the curtain's down: who did it?")
        for k, g in enumerate(house):
            ballot(g, k)
        culprit = next(c for c in view(host)["cast"] if c["pid"] == view(host)["result"]["culprit"]) if until(lambda: phase(host) == "reveal", 6000) else None
        ok(culprit is not None, "the reveal")
        shot(tv, OUT, "05-reveal")
        caught = view(host)["result"]["caught"]
        end = ["truth", "caught" if caught else "fooled", "best", "extra"]
        ok(until(lambda: said(tv)[-4:] == end, 9000), f"the truth, whether they got away with it, the best of the act, and the newsboy: {said(tv)[-4:]}")
        ok(not spoken(tv), f"all of it recorded: nothing for the browser's own voice ({spoken(tv)})")
        finish(browser, [tv, *phones])


if __name__ == "__main__":
    main()
