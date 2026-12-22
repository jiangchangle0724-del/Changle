"""戏精大赏, the narrator and the stage lights: the big screen reads each act's premise, a call from
the house, the twist, the culprit; the house lights go down while a scene plays; the twist turns the
stage's light, and the last half minute beats red. One whole act in real time (the twist comes at
half time, so this takes about five minutes). The narrator's voice is caught, not spoken. Against
the local dev servers (site/README.md).

usage: python3 scripts/drama_lights_check.py [base_url] [zh|en]
Screenshots go to $SHOTS (default: /tmp/drama-lights).
"""
import json, os, sys, time
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from party_test import until, ok, fails, phone, room, view, me, clear_stamps  # noqa: E402

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173/")
LANG = next((a for a in sys.argv[1:] if a in ("zh", "en")), "zh")
OUT = os.environ.get("SHOTS", "/tmp/drama-lights")
os.makedirs(OUT, exist_ok=True)
L = {
    "curtain": {"zh": "开演", "en": "Curtain up"},
    "now": {"zh": "直接开演", "en": "Start now"},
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


def tv_page(browser):
    ctx = browser.new_context(viewport={"width": 1600, "height": 900}, device_scale_factor=1)
    pg = ctx.new_page()
    settings = {"lang": LANG, "sound": True, "music": False, "customPenalty": "", "players": []}
    pg.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s);" % json.dumps(json.dumps(settings)))
    pg.add_init_script(CATCH)
    pg._errs = []
    pg.on("pageerror", lambda e: pg._errs.append(str(e)))
    pg._name = "tv"
    return pg


def join(browser, code, name):
    g = phone(browser, name, LANG)
    g.add_init_script(CATCH)
    g.goto(BASE + f"#/r/{code}", wait_until="networkidle")
    g.wait_for_timeout(250)
    g.locator(".join-card input").fill(name)
    g.locator(".join-card button[type=submit]").click()
    until(lambda: room(g))
    return g


def said(pg):
    # (a silent space is how a tap unlocks the voice on an iPhone: not a line)
    return [s for s in pg.evaluate("() => window.__said || []") if s.strip()]


def shot(pg, tag):
    pg.screenshot(path=os.path.join(OUT, f"{tag}-{pg._name}.png"))


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        tv = tv_page(browser)
        tv.goto(BASE + "#/tv?g=drama", wait_until="networkidle")
        tv.wait_for_selector(".tv-code", timeout=8000)
        tv.wait_for_timeout(600)
        code = tv.locator(".tv-code").inner_text().strip()
        tv.mouse.click(800, 450)
        phones = [join(browser, code, n) for n in ["Steve", "Mia", "小林", "Jay"]]
        host = phones[0]
        ok(until(lambda: tv.locator(".tv-lobby .rt-seat:not(.rt-stool)").count() == 4), "four phones at the TV's table")
        host.locator(".lobby-actions .btn-primary").click()
        ok(until(lambda: (view(tv) or {}).get("id") == "drama"), "戏精大赏 opens on the TV")
        ok((view(host) or {}).get("voice") is True, "the narrator is on unless the host turns it off")
        host.wait_for_timeout(800)
        host.get_by_role("button", name=L["curtain"][LANG], exact=True).click()
        ok(until(lambda: (view(tv) or {}).get("phase") == "brief"), "the cards are dealt")
        v = view(tv)
        title = (v.get("scene") or {}).get("title", {}).get(LANG, "")
        ok(until(lambda: any(title and title in s for s in said(tv)), 6000), f"the narrator reads the act's title and premise: {said(tv)[-1:] }")
        ok(not any(said(g) for g in phones), "with a big screen, no phone speaks")
        host.wait_for_timeout(800)
        host.get_by_role("button", name=L["now"][LANG]).click()
        ok(until(lambda: (view(tv) or {}).get("phase") == "act"), "the scene plays")
        tv.wait_for_timeout(2200)
        shot(tv, "01-act-house-down")
        wash = tv.evaluate("() => getComputedStyle(document.querySelector('.tvx-wash')).opacity")
        ok(float(wash) < 0.5, f"the house lights are down ({wash})")

        cast = [c["pid"] for c in view(host)["cast"]]
        fan = next(g for g in phones if me(g) not in cast)
        fan.get_by_role("button", name=L["again"][LANG]).click()
        ok(until(lambda: L["again"][LANG] in said(tv), 4000), "a call from the house, read out")

        # the twist, at half time
        act_ms = view(tv)["actMs"]
        ends = view(tv)["endsAt"]
        print(f"     (waiting {round(act_ms / 2000)} s for the twist)", flush=True)
        ok(until(lambda: (view(tv) or {}).get("twist"), act_ms / 2 + 15000, 1000), "the twist lands")
        ok(until(lambda: tv.locator(".dm-backdrop .dm-cue-flash").count() == 1, 3000), "a flash as it lands")
        tv.wait_for_timeout(250)
        shot(tv, "02-twist-flash")
        tv.wait_for_timeout(1500)
        shot(tv, "03-twist-cold")
        ok(tv.locator(".dm-backdrop .dm-cue-tint").count() == 1, "the set's light goes cold for the rest of the scene")
        ok(until(lambda: any(L["twist"][LANG] in s for s in said(tv)), 5000), "the narrator reads the twist")
        ok(fan.locator(".dm-backdrop .dm-cue-tint").count() == 1, "the phones' little stages turn too")

        # the last half minute
        now = tv.evaluate("() => Date.now()")
        wait = max(0, (ends - 30000) - now) / 1000
        print(f"     (waiting {round(wait)} s for the last half minute)", flush=True)
        ok(until(lambda: tv.locator(".dm-backdrop .dm-cue-late").count() == 1, wait * 1000 + 15000, 1000), "the last half minute beats red")
        tv.wait_for_timeout(700)
        shot(tv, "04-late")
        for pg in [tv, *phones]:
            errs = [e for e in pg._errs if "favicon" not in e]
            ok(not errs, f"no errors on {pg._name}: {errs[:2]}")
        print("     said:", said(tv), flush=True)
        browser.close()
    print(f"\n{len(fails)} failed" if fails else "\nall passed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
