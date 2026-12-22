"""戏精大赏, 客厅日报: the front page about each act, on the big screen, on every phone at the table and on
one phone. Against the local dev servers (site/README.md).

usage: python3 scripts/drama_paper_check.py [base_url] [zh|en]
Screenshots go to $SHOTS (default: /tmp/drama-paper).
"""
import base64, os, sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from drama_table import LANG, clear_stamps, cut, finish, next_act, ok, one_phone, past_lots, play_act, press, room_points, shot, table, turn_card, until  # noqa: E402

OUT = os.environ.get("SHOTS", "/tmp/drama-paper")
HEAD = ".dm-paper h3"
# as it's laid out, before it is turned on the page: nothing runs over the line at the bottom, nothing is smaller than fine print
FITS = """() => { const p = document.querySelector('.dm-paper'), bad = []; if (!p) return ['no paper'];
  p.style.transition = 'none'; p.style.rotate = '0deg';
  const foot = p.querySelector('footer').getBoundingClientRect().top;
  for (const q of ['.dm-paper-says', 'figcaption', 'h3 > span']) { const over = p.querySelector(q).getBoundingClientRect().bottom - foot; if (over > 1.5) bad.push(`${q} runs ${Math.round(over)}px over`); }
  for (const e of p.querySelectorAll('header strong, header span, h3, blockquote, p, figcaption, footer')) if (parseFloat(getComputedStyle(e).fontSize) < 11.99) bad.push(`${e.tagName} is ${getComputedStyle(e).fontSize}`);
  const stage = p.parentElement.getBoundingClientRect(), r = p.getBoundingClientRect(); if (r.left < stage.left - 1 || r.right > stage.right + 1) bad.push('wider than the stage');
  p.style.rotate = p.style.transition = ''; return bad; }"""
PAGE = "() => { const i = document.querySelector('dialog[open] img.dm-poster-img'); return i?.complete ? [i.naturalWidth, i.naturalHeight] : null; }"
AWAY = "() => document.querySelector('.dm-paper')?.classList.contains('is-away')"


def head(pg):
    return pg.locator(HEAD).inner_text().replace("\n", "").strip() if pg.locator(HEAD).count() else ""


def fits(pg, what):
    bad = pg.evaluate(FITS)
    ok(not bad, f"{what}: the page holds all of it {bad or ''}")


def at_a_table(browser):
    tv, phones = table(browser, 5)
    host = phones[0]
    for g in phones[1:3]:
        g.locator(".dm-who-me button").first.click()
    press(host)
    actors, house = play_act(tv, phones)
    ok(tv.locator(HEAD).count() == 0 and host.locator(HEAD).count() == 0, "no paper before the truth has had its turn")
    ok(until(lambda: tv.locator(HEAD).count() == 1, 9000, 60), "the paper is out on the big screen")
    # a tomato in its first second: it's up long enough to be read, then off it goes
    fan = next(g for g in house if g is not host and g.locator(".dm-toss-btn.is-tomato").count())
    fan.locator(".dm-toss-btn.is-tomato").first.click()
    tv.wait_for_timeout(700)
    ok(not tv.evaluate(AWAY), "it stays up long enough to be read")
    fits(tv, "the big screen")
    shot(tv, OUT, "01-tv")
    ok(until(lambda: tv.evaluate(AWAY), 3500, 60), "a tomato knocks it off the big screen")
    tv.wait_for_timeout(700)
    shot(tv, OUT, "02-tv-after")
    heads = {head(g) for g in phones}
    ok(len(heads) == 1 and "" not in heads, f"the same front page on every phone: {heads}")
    ok(all(not g.evaluate(AWAY) for g in phones), "and it stays on the phones")
    until(lambda: any(g.locator(".stamp-layer").count() for g in phones), 9000)
    clear_stamps(phones)
    for g in (host, actors[0], house[-1]):
        fits(g, g._name)
        shot(g, OUT, "03-phone")
    # a tap: the whole page, drawn to keep
    fan.locator(".dm-paper-open").click()
    ok(until(lambda: fan.evaluate(PAGE) == [1080, 1440], 9000), "a tap opens the whole page, three by four")
    fan.wait_for_timeout(500)
    shot(fan, OUT, "04-page")
    keep(fan, "page")
    # a finger across it, not far enough: it goes back; far enough: it's folded into the corner of the stage
    drag(host, 40, 30)
    host.wait_for_timeout(500)
    ok(not host.evaluate(AWAY) and host.locator("dialog[open]").count() == 0, "nudged, it goes back to its place")
    drag(host, -190, 12)
    ok(until(lambda: host.evaluate(AWAY), 1500, 40) and host.locator("dialog[open]").count() == 0, "swiped, it folds away")
    host.wait_for_timeout(600)
    ok(host.locator(".dm-stagebox .dm-actor").first.is_visible() and host.locator(".dm-paper-back").is_visible(), "the stage is back, and what's left of the paper in its corner")
    shot(host, OUT, "05-folded")
    host.locator(".dm-paper-back").click()
    ok(until(lambda: not host.evaluate(AWAY), 1500, 40), "a tap there and it's back")
    host.wait_for_timeout(500)
    host.locator(".dm-paper-ear").click()
    ok(until(lambda: host.evaluate(AWAY), 1500, 40), "its turned-up corner folds it too")
    ok(next_act(phones, tv), "on to the next act")
    ok(fan.evaluate(PAGE) == [1080, 1440], "whoever is still reading the page keeps it")
    fan.locator("dialog[open] button").first.click()
    ok(until(lambda: tv.locator(".dm-paper").count() == 0 and host.locator(".dm-paper").count() == 0, 4000), "yesterday's paper is gone")
    return tv, phones


def drag(pg, dx, wait):
    """A finger across the paper, `dx` px, `wait` ms between its steps."""
    box = pg.locator(".dm-paper").bounding_box()
    x, y = box["x"] + box["width"] * (0.3 if dx > 0 else 0.75), box["y"] + box["height"] / 2
    pg.mouse.move(x, y)
    pg.mouse.down()
    for i in range(10):
        pg.mouse.move(x + dx * (i + 1) / 10, y + i)
        pg.wait_for_timeout(wait)
    pg.mouse.up()


def keep(pg, name):
    """The picture itself, as it would be saved."""
    data = pg.evaluate("""async () => {
        const b = await (await fetch(document.querySelector('dialog[open] img.dm-poster-img').src)).blob();
        return await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); });
    }""")
    with open(os.path.join(OUT, f"{name}.png"), "wb") as f:
        f.write(base64.b64decode(data.split(",", 1)[1]))


def on_one_phone(browser, w=390, h=664):
    """The whole of an act on one phone; the paper after the mask."""
    pg = one_phone(browser, w=w, h=h)
    press(pg)
    ok(past_lots(pg), "the lots, then the story")
    pg.wait_for_timeout(700)
    press(pg)
    pg.wait_for_timeout(700)
    for _ in range(8):
        if not pg.locator(".dm-card-back").count():
            break
        turn_card(pg)
        press(pg, 200)
        pg.wait_for_timeout(700)
    ok(until(lambda: pg.locator(".dm-stage-bill, .dm-act-link").count() > 0, 6000), "the scene plays")
    cut(pg)
    ok(room_points(pg), "the table points, and the mask comes off")
    ok(until(lambda: pg.locator(HEAD).count() == 1, 9000, 60), f"{w} by {h}: the paper is out")
    pg.wait_for_timeout(1100)
    shot(pg, OUT, f"06-one-phone-{w}")
    fits(pg, f"{w} by {h}")
    return pg


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        pages = [on_one_phone(browser), on_one_phone(browser, 320, 568)]
        tv, phones = at_a_table(browser)
        finish(browser, [*pages, tv, *phones])


if __name__ == "__main__":
    main()
