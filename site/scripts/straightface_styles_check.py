"""一本正经 with every other stylesheet of the site loaded as well. A page keeps each sheet it has loaded, so whoever
looked at their own page, or played three other games, comes to this one with all of those: a class name that two
parts of the site share is then styled by both (2026-12-22: `.night` and `.night-top` were the 我的 page's too, and
tonight's dictionary fell into a corner for everyone who had been there).

Screen by screen, on one phone, then at a table on two phones, one on its side, and the TV: everything is measured
without the other sheets and with them, in one go. Nothing may move or change. Run it with the site and the rooms
server up (HANDOFF, "Run the site locally"):

    python3 scripts/straightface_styles_check.py [one|net]
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from straightface_net_check import clear_stamps, hold, let_go, main_btn, me, page, phase, pick, press, seat, sync_playwright, until, view  # noqa: E402

BASE = os.environ.get("BASE", "http://127.0.0.1:5173/")
SRC = os.path.join(HERE, "..", "src")
SHEETS = sorted(os.path.relpath(os.path.join(d, f), SRC).replace(os.sep, "/") for d, _, fs in os.walk(SRC) for f in fs if f.endswith(".css") and "straightface" not in d and "preview" not in d)
# (how a waiting dot glows is limbo.css's business: the dot is the platform's own; and so is the big screen's word about
# full screen, which makes way after a while where there is dancing, dj-tv.css)
FINE = {"net-wait-dot", "tv-gate"}
LOAD = """async (sheets) => {
  const had = new Set(document.querySelectorAll('style'));
  for (const p of sheets) await import('/src/' + p);
  window.others = [...document.querySelectorAll('style')].filter((s) => !had.has(s));
  window.others.forEach((s) => (s.media = 'not all'));
  return window.others.length;
}"""
COMPARE = """(fine) => {
  const still = document.createElement('style');
  still.textContent = '*,*::before,*::after{transition:none!important}';
  document.head.append(still);
  const moving = document.getAnimations();
  const each = (f) => moving.forEach((a) => { try { f(a); } catch {} });
  each((a) => a.pause());
  const KEYS = ['color', 'background-color', 'background-image', 'font-size', 'font-weight', 'opacity', 'position', 'display', 'border-top-width', 'box-shadow', 'border-top-left-radius', 'text-align', 'line-height', 'transform', 'translate', 'scale', 'rotate', 'overflow-x', 'overflow-y', 'animation-name', 'pointer-events'];
  const all = [...document.querySelectorAll('#root *, body > *:not(script, style)')].filter((e) => !(e instanceof SVGElement) || e.tagName === 'svg');
  const name = (e) => String(e.className?.baseVal ?? e.className);
  const read = () => all.map((e) => {
    const r = e.getBoundingClientRect(), c = getComputedStyle(e), b = getComputedStyle(e, '::before'), a = getComputedStyle(e, '::after');
    return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), ...KEYS.map((k) => c.getPropertyValue(k)), b.content + b.position + b.backgroundImage, a.content + a.position + a.backgroundImage];
  });
  const alone = read();
  window.others.forEach((s) => (s.media = ''));
  const among = read();
  window.others.forEach((s) => (s.media = 'not all'));
  still.remove();
  each((a) => a.play());
  const NAMES = ['x', 'y', 'width', 'height', ...KEYS, '::before', '::after'];
  const out = [];
  alone.forEach((v, i) => {
    if (fine.some((f) => all[i].classList.contains(f))) return;
    const d = v.map((x, k) => (x !== among[i][k] ? `${NAMES[k]} ${String(x).slice(0, 36)} -> ${String(among[i][k]).slice(0, 36)}` : '')).filter(Boolean);
    if (d.length) out.push(`${all[i].tagName.toLowerCase()}.${name(all[i]).split(' ').join('.')}: ${d.slice(0, 4).join('; ')}`);
  });
  return out;
}"""
bad = 0


def same(pg, screen):
    global bad
    out = pg.evaluate(COMPARE, sorted(FINE))
    bad += bool(out)
    print(("ok  " if not out else "FAIL"), f"[{pg._name}] {screen}: nothing moves or changes" + (f" ({len(out)} do)" if out else ""), flush=True)
    for line in out[:5]:
        print("       ", line, flush=True)


def one(b):
    """a round on one phone, and the end"""
    pg = page(b, "one", "zh", {"width": 390, "height": 664})
    people = '{"lang":"zh","sound":false,"music":false,"players":[{"id":"p0","name":"Steve"},{"id":"p1","name":"小雨"},{"id":"p2","name":"Kevin"},{"id":"p3","name":"阿强"}]}'
    pg.add_init_script("localStorage.setItem('lazysusan.settings.v1', %r); sessionStorage.setItem('lazysusan.entered', '1')" % people)
    pg.goto(BASE + "g/in-all-seriousness/play", wait_until="networkidle")
    pg.wait_for_timeout(900)
    print("with", pg.evaluate(LOAD, SHEETS), "more sheets")

    def main(wait):
        btn = pg.locator(".game-actions .btn-primary").last
        btn.wait_for(state="visible", timeout=20000)
        until(btn.is_enabled, 20000)
        btn.click()
        pg.wait_for_timeout(wait)

    same(pg, "the start")
    pg.locator(".game-setup").click()
    pg.wait_for_timeout(900)
    same(pg, "the settings")
    pg.locator(".game-setup-done .btn").click()
    pg.wait_for_timeout(700)
    main(1700)
    same(pg, "the word")
    main(800)
    same(pg, "a shut dictionary")
    for i in range(3):
        box = pg.locator(".peek-grip").bounding_box()
        pg.mouse.move(box["x"] + box["width"] * 0.7, box["y"] + box["height"] * 0.5)
        pg.mouse.down()
        pg.wait_for_timeout(1200)
        if i == 0:
            same(pg, "an open one")
        pg.mouse.up()
        pg.wait_for_timeout(500)
        main(700)
    pg.wait_for_timeout(700)
    same(pg, "back to the judge")
    main(1200)
    same(pg, "the lectern")
    for i in range(3):
        main(500)
    pg.wait_for_timeout(1500)
    same(pg, "three, two, one")
    pg.wait_for_timeout(4200)
    same(pg, "who is honest?")
    pg.locator(".who:not([disabled])").first.click()
    pg.wait_for_timeout(300)
    main(700)
    same(pg, "the gavel")
    pg.wait_for_timeout(1200)
    same(pg, "the row of books")
    pg.wait_for_timeout(2300)
    same(pg, "the book that comes forward")
    pg.wait_for_timeout(5000)
    for _ in range(24):
        if pg.locator(".stamp-layer").count():
            same(pg, "a penalty")
            pg.locator(".stamp-layer button").last.click()
        elif pg.locator(".sf-master").count():
            same(pg, "the bluffer picks")
            pg.locator(".who").first.click()
        elif pg.locator(".sf-result").count():
            break
        pg.wait_for_timeout(700)
    pg.wait_for_timeout(1900)
    same(pg, "what it meant")
    pg.locator(".game-actions .btn").first.click()
    pg.wait_for_timeout(5500)
    same(pg, "tonight's dictionary")
    pg.locator(".game-actions .btn").first.click()
    pg.wait_for_timeout(900)
    same(pg, "its picture")
    pg.close()


def net(b):
    """a round at a table, and the end"""
    tv = page(b, "tv", "zh", {"width": 1600, "height": 900}, scale=1, mobile=False)
    tv.goto(BASE + "#/tv?g=straightface", wait_until="networkidle")
    tv.wait_for_selector(".tv-code", timeout=10000)
    tv.wait_for_timeout(800)
    code = tv.locator(".tv-code").inner_text().strip()
    sizes = [("Amy", "zh", 390, 664), ("Ben", "en", 390, 664), ("小林", "zh", 750, 342), ("Dan", "zh", 402, 709)]
    phones = [seat(b, name, lang, code, {"width": w, "height": h}) for name, lang, w, h in sizes]
    host, seen = phones[0], [tv, *phones[:3]]
    ids = {g._name: me(g) for g in phones}
    host.wait_for_timeout(600)
    press(host, host.locator(".lobby-actions .btn-primary"))
    until(lambda: main_btn(host).count() > 0, 10000)
    host.wait_for_timeout(1500)
    for g in seen:
        g.evaluate(LOAD, SHEETS)

    def all_same(screen):
        for g in seen:
            same(g, screen)

    all_same("before the deal")
    press(host, main_btn(host))
    until(lambda: phase(host) == "peek", 15000)
    host.wait_for_timeout(1700)
    all_same("everyone reads")
    judge = view(host)["table"]["judgeId"]
    jp = next(g for g in phones if ids[g._name] == judge)
    readers = [g for g in phones if g is not jp]
    for g in readers:
        hold(g)
        g.wait_for_timeout(1000)
        if g is readers[0] and g in seen:
            same(g, "held open")
        let_go(g)
        g.wait_for_timeout(500)
        press(g, main_btn(g))
    until(lambda: phase(host) == "explain")
    host.wait_for_timeout(1000)
    all_same("the order")
    press(jp, main_btn(jp))
    host.wait_for_timeout(1300)
    all_same("the lectern")
    for _ in range(3):
        up = until(lambda: next((g for g in phones if view(g)["me"] and view(g)["me"]["isSpeaking"]), None), 8000)
        if up:
            press(up, main_btn(up))
            up.wait_for_timeout(450)
    until(lambda: phase(host) in ("bets", "accuse"), 8000)
    host.wait_for_timeout(900)
    if phase(host) == "bets":
        all_same("the bets")
        for g in readers:
            if until(lambda g=g: g.locator(".who:not([disabled])").count() > 0, 3000):
                press(g, g.locator(".who:not([disabled])"))
    until(lambda: phase(host) == "accuse", 12000)
    host.wait_for_timeout(900)
    all_same("who is honest?")
    pick(jp, next(g._name for g in phones if (view(g)["me"] or {}).get("role") == "bluffer"))
    jp.wait_for_timeout(400)
    press(jp, main_btn(jp))
    until(lambda: phase(host) == "reveal")
    host.wait_for_timeout(1900)
    all_same("the row of books")
    host.wait_for_timeout(2300)
    all_same("the book that comes forward")
    until(lambda: all(g.locator(".sf-result, .stamp-layer, .who").count() >= 1 for g in phones), 16000)
    host.wait_for_timeout(700)
    all_same("after the show")
    for g in phones:
        if g.locator(".who:not([disabled])").count():
            press(g, g.locator(".who:not([disabled])"))
            g.wait_for_timeout(200)
            if main_btn(g).count():
                press(g, main_btn(g))
    host.wait_for_timeout(900)
    clear_stamps(phones + [tv])
    until(lambda: all(g.locator(".sf-result").count() == 1 for g in phones), 12000)
    clear_stamps(phones + [tv])
    host.wait_for_timeout(1900)
    all_same("what it meant")
    press(host, host.locator(".host-btn").last)
    until(lambda: phase(host) == "finished", 8000)
    host.wait_for_timeout(5400)
    all_same("tonight's dictionary")


if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "both"
    with sync_playwright() as p:
        browser = p.chromium.launch()
        if which != "net":
            one(browser)
        if which != "one":
            net(browser)
        browser.close()
    print("\nall good" if not bad else f"\n{bad} screen(s) changed")
    sys.exit(bool(bad))
