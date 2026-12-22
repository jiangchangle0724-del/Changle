"""戏精大赏, the narrator and the stage lights: the big screen reads each act's premise, a call from the
house, the twist, the culprit; the house lights go down while a scene plays; the twist turns the stage's
light, and the last half minute beats red. The twist comes with the third step's first line, so the scene is
read that far, then to its end. The narrator's voice is caught, not spoken. Against the local dev servers
(site/README.md).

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
    "twist": {"zh": "剧情反转", "en": "Plot twist"},
}
# the voice is caught here instead of spoken
CATCH = """
window.__said = [];
if (window.speechSynthesis) {
  window.speechSynthesis.speak = (u) => { window.__said.push(u.text); };
  window.speechSynthesis.cancel = () => {};
}
"""


def said(pg):
    # (a silent space is how a tap unlocks the voice on an iPhone: not a line)
    return [s for s in pg.evaluate("() => window.__said || []") if s.strip()]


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
        title = (view(tv).get("scene") or {}).get("title", {}).get(LANG, "")
        ok(until(lambda: any(title and title in s for s in said(tv)), 12000), f"the narrator reads the act's title and premise: {said(tv)[-1:]}")
        ok(not any(said(g) for g in phones), "with a big screen, no phone speaks")
        actors, house = sides(phones)
        fan = house[0]
        ok(read_cards(actors, host), "the scene plays")
        tv.wait_for_timeout(2600)
        shot(tv, OUT, "01-act-house-down")
        wash = tv.evaluate("() => getComputedStyle(document.querySelector('.tvx-wash')).opacity")
        ok(float(wash) < 0.5, f"the house lights are down ({wash})")

        fan.get_by_role("button", name=L["again"][LANG]).click()
        ok(until(lambda: L["again"][LANG] in said(tv), 4000), "a call from the house, read out")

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
        ok(tv.locator(".dm-backdrop .dm-cue-tint").count() == 1, "the set's light goes cold for the rest of the scene")
        ok(until(lambda: any(L["twist"][LANG] in s for s in said(tv)), 5000), "the narrator reads the twist")
        ok(fan.locator(".dm-backdrop .dm-cue-tint").count() == 1, "the phones' little stages turn too")

        # the lines said, a free minute: its last half beats red
        while phase(host) == "act" and view(host)["cue"]["i"] < view(host)["cue"]["n"]:
            say_line(actors, host)
        left = until(lambda: tv.evaluate("() => Math.round((window.__room.game.endsAt - Date.now()) / 1000)"), 3000)
        ok(20 < left <= 95, f"every line said: a free minute ({left} s)")
        print(f"     (waiting {max(0, left - 30)} s for the last half minute)", flush=True)
        ok(until(lambda: tv.locator(".dm-backdrop .dm-cue-late").count() == 1, max(0, left - 30) * 1000 + 12000, 500), "the last half minute beats red")
        tv.wait_for_timeout(700)
        shot(tv, OUT, "04-late")
        press(actors[0]) if actors[0].locator(".dm-stage-bill.is-cut").count() == 0 else cut(actors[0])
        ok(until(lambda: phase(host) == "vote", 6000), "the vote")
        for k, g in enumerate(house):
            ballot(g, k)
        culprit = next(c for c in view(host)["cast"] if c["pid"] == view(host)["result"]["culprit"]) if until(lambda: phase(host) == "reveal", 6000) else None
        ok(culprit is not None, "the reveal")
        shot(tv, OUT, "05-reveal")
        tv.wait_for_timeout(5000)
        print("     said:", said(tv), flush=True)
        finish(browser, [tv, *phones])


if __name__ == "__main__":
    main()
