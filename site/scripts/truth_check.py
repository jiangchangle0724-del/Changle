"""真心话大冒险 (truth or dare), one phone and online, against the local dev servers.

Run with the site and the rooms server running (README: wrangler dev on 8787, Vite on 5173):
    python3 scripts/truth_check.py [http://127.0.0.1:5173] [single] [seats] [online] [ending] [stuck] [chairs] [toys] [screens] [small] [cards] [world] [guests] [follow] [songs] [feasts] [pictures] [tongues] [warm]
Checks: the bottle turns with the finger; a nudge is not a spin, a tap is; it stays where it pointed,
never picks the same person twice running and evens out who it picks; the cards thrown right (done) and
left (the penalty) or pressed; 听天由命; one swap a game; the table's own cards (one phone: kept on the
phone; online: anonymous, never dealt to their writer); a whisper shows only while it's held; a card kept as a picture (its code read back
when OpenCV is here); people put where they
really sit, coming, leaving and renamed mid-game; online, everyone at the bottom of their own phone in the hat they
put on in the lobby, the host putting the whole table where it really sits, and a card saying who is on the left; whoever
shows a 公仔 of their own there as it, on every screen and in the picture their friends get; whoever is picked can pick, whatever
their phone goes through, or the host for them; the card on the big screen; how often each was picked, on their seat, and the
finale the host ends it with (结算), on every screen at once, then on with the game or from nought; cards from around the world with
their flag, country and custom, on phones, the big screen and the scoreboard; 串场, a dare that brings a piece of another game: on the big
screen for everybody, on the phone of whoever was picked, or for the whole table between two spins; a drawing and a scene, which
every other screen follows as they go; three songs of 猜歌名 on every screen at once, and who lost them on the card; what the table writes
itself, its cards and its penalty, in each phone's own language (with a stand-in for the AI), and nothing in Chinese left on a phone in English; the heart by a card that brings people closer, and its hearts, and a table that
plays nothing else (只玩走心); picking up after a reload; every moment on one screen, nothing cut off or over anything else, on small phones and
on their side.
Screenshots go to $SHOTS (default /tmp/truth-shots). Exits 1 on any failed check or page error.
"""
import base64, io, json, math, os, re, subprocess, sys, time
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
import party_test as T  # noqa: E402  (seat_table, start_game, until, view, me)
import truth_play as TD  # noqa: E402
from truth_play import angle as bottle_angle, dock, landed, pick, points_at as seat_at, ready, words as card_text  # noqa: E402

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173").rstrip("/")
ONLY = [a for a in sys.argv[1:] if not a.startswith("http")] or ["single", "seats", "online", "ending", "stuck", "chairs", "toys", "screens", "small", "cards", "world", "guests", "follow", "songs", "feasts", "pictures", "tongues", "warm"]
OUT = os.environ.get("SHOTS", "/tmp/truth-shots")
os.makedirs(OUT, exist_ok=True)
T.BASE = BASE + "/"
T.OUT = OUT
NAMES = ["小明", "Ann", "Ben", "欧阳娜娜子", "Bartholomew"]
PLAYERS = [{"id": f"p{i}", "name": n} for i, n in enumerate(NAMES)]
fails = []
TV = None


def ok(cond, msg):
    print(("ok   " if cond else "FAIL ") + msg, flush=True)
    if not cond:
        fails.append(msg)


def phone(browser, lang="zh", w=390, h=844, players=PLAYERS, storage=None):
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, is_mobile=True, has_touch=True,
                              locale="zh-CN" if lang == "zh" else "en-CA")
    settings = {"lang": lang, "sound": False, "music": False, "customPenalty": "", "players": players}
    extra = "".join(f"localStorage.setItem({json.dumps(k)}, {json.dumps(v)});" for k, v in (storage or {}).items())
    ctx.add_init_script("if (!sessionStorage.getItem('seeded')) { localStorage.setItem('lazysusan.settings.v1', %s); %s sessionStorage.setItem('seeded', '1'); }"
                        " sessionStorage.setItem('changle.entered', '1');" % (json.dumps(json.dumps(settings)), extra))
    pg = ctx.new_page()
    pg._errs = []
    pg._name = f"{lang}-{w}x{h}"
    pg.on("pageerror", lambda e: pg._errs.append(str(e)))
    pg.on("console", lambda m: pg._errs.append(m.text) if m.type == "error" and "WebSocket" not in m.text else None)
    return ctx, pg


def says(pg):
    """All a page holds, without the marks for where a card's lines may end."""
    return pg.content().replace("\u200b", "").replace("\u2060", "")


def shot(pg, tag):
    pg.screenshot(path=os.path.join(OUT, f"{tag}.png"))


# an ordinary night, and one of each feast (src/shared/season.ts): on those the game deals their cards too
NIGHTS = {"": "2026-11-15T20:00:00-07:00", "xmas": "2026-12-24T20:00:00-07:00", "nye": "2026-12-31T22:00:00-07:00", "cny": "2027-02-06T20:00:00-07:00"}


def open_single(pg, night=""):
    pg.goto(f"{BASE}/?now={NIGHTS[night]}", wait_until="networkidle")
    pg.evaluate("() => { history.pushState({ inSite: true }, '', '/g/truth-or-dare/play'); dispatchEvent(new Event('changle:navigate')); }")
    ready(pg)


# every button and word that shows: on the screen whole, and no word of the card under anything else
FITS = """() => {
  const w = innerWidth, h = innerHeight, out = [];
  const seen = (e) => { const c = getComputedStyle(e); return c.visibility !== 'hidden' && c.display !== 'none' && !e.closest('[inert]'); };
  if (document.documentElement.scrollHeight > h + 1 || document.documentElement.scrollWidth > w + 1) out.push('the page scrolls');
  for (const e of document.querySelectorAll('.td button, .td-who-name, .td .prompt-text, .td-note, .td-says, .td .net-wait')) {
    const r = e.getBoundingClientRect();
    if (r.width && seen(e) && (r.left < -1 || r.top < -1 || r.right > w + 1 || r.bottom > h + 1)) out.push('off the screen: ' + e.textContent.slice(0, 20));
  }
  const face = document.querySelector('.td-face')?.getBoundingClientRect();
  if (face) for (const e of document.querySelectorAll('.td-face-top *')) {
    const r = e.getBoundingClientRect();
    if (r.width && seen(e) && (r.right > face.right - 8 || r.left < face.left + 8)) out.push('over the edge of the card: ' + e.textContent.slice(0, 20));
  }
  const words = document.querySelector('.td-face .prompt-text')?.getBoundingClientRect();
  if (words) for (const e of document.querySelectorAll('.td-face-top, .td-note, .td-fuse, .td-hold')) {
    const r = e.getBoundingClientRect();
    if (Math.min(r.bottom, words.bottom) - Math.max(r.top, words.top) > 5) out.push('over the words: ' + e.className);
  }
  return out;
}"""


def fits(pg, what):
    bad = pg.evaluate(FITS)
    ok(not bad, f"{what}: all on one screen {bad}")


def spin(pg, timeout=20000):
    """The main button, then whoever it landed on."""
    TD.spin(pg)
    return TD.up(pg, timeout)


def throw(pg, dx, steps=8, hold=0):
    """A finger on the card, moved sideways and let go (`hold`: it stops first, so it isn't a throw)."""
    b = pg.locator(".td-drag").bounding_box()
    x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] * 0.3
    pg.mouse.move(x, y)
    pg.mouse.down()
    for i in range(1, steps + 1):
        pg.mouse.move(x + dx * i / steps, y + i)
        pg.wait_for_timeout(12)
    if hold:
        pg.wait_for_timeout(hold)
    pg.mouse.up()


def hold_to_read(pg, tag=None):
    b = pg.locator(".td-hold").bounding_box()
    pg.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    pg.mouse.down()
    pg.wait_for_timeout(650)
    text = card_text(pg) if pg.locator(".td-hush-words .prompt-text").is_visible() else ""
    if tag:
        shot(pg, tag)
    pg.mouse.up()
    pg.wait_for_timeout(150)
    return text


def whisper_single(pg, who):
    """悄悄话 on one phone: read while held, covered, the name, the coin; tails, the one named pays to see."""
    dock(pg).nth(0).click()
    landed(pg)
    ok(pg.locator(".kind-tag.secret").count() == 1 and f"把手机给 {who}" in pg.locator(".td-hush-cover").inner_text(), "悄悄话: hand the phone to whoever was picked")
    ok(not pg.locator(".td-hush-words .prompt-text").is_visible() and dock(pg).last.is_disabled(), "covered until someone holds it, and nothing to go on to yet")
    fits(pg, "a whisper")
    question = hold_to_read(pg, "single-whisper-read")
    ok("谁" in question, f"held, a question about the table ({question})")
    ok(not pg.locator(".td-hush-words .prompt-text").is_visible(), "let go, it's covered again")
    dock(pg).last.click()
    pg.wait_for_timeout(550)  # (for 0.4 s after a change taps do nothing: nobody finds a name that fast)
    chips = pg.locator(".whisper-chip")
    ok(chips.count() == len(NAMES), f"every name to tap ({chips.count()})")
    fits(pg, "the names")
    # (someone else: whoever names themselves has read it, and has nothing to pay for)
    named = next(x for x in NAMES if x != who)
    chips.nth(NAMES.index(named)).click()
    ok("反面保密" in pg.locator(".whisper-coin-says").inner_text(), "the coin is in the air")
    pg.wait_for_timeout(2300)
    heads = pg.locator(".td-coin .prompt-text").count() == 1
    ok(heads or "反面" in pg.locator(".whisper-coin-says").inner_text(), f"the coin lands: {'heads' if heads else 'tails'}")
    shot(pg, "single-whisper-coin")
    if not heads:
        ok(named in pg.locator(".whisper-coin-wrap").inner_text(), f"tails: {named} may pay to see it")
        pg.get_by_role("button", name="认罚看题").click()
        T.clear_stamps([pg])
        pg.wait_for_timeout(900)
    ok(card_text(pg) == question, "then everyone sees the question")


def single(browser):
    ctx, pg = phone(browser, h=664)
    open_single(pg)
    n = len(NAMES)
    fits(pg, "the table")
    ok(pg.locator(".td-glass").get_attribute("data-by") == "gl", "the glass bottle is drawn")

    # the bottle goes the way the finger goes (it used to turn the other way), and a nudge picks no one
    box = pg.locator(".td-table").bounding_box()
    cx, cy, r = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, box["width"] * 0.3
    pg.mouse.move(cx, cy - r)
    pg.mouse.down()
    for i in range(1, 9):
        a = math.radians(i * 6)
        pg.mouse.move(cx + r * math.sin(a), cy - r * math.cos(a))
        pg.wait_for_timeout(16)
    T.until(lambda: bottle_angle(pg) > 40, 3000)
    ok(40 < bottle_angle(pg) < 56, f"a finger 48 degrees clockwise turns the bottle 48 degrees clockwise ({bottle_angle(pg)})")
    pg.wait_for_timeout(250)
    pg.mouse.up()
    pg.wait_for_timeout(700)
    ok("再用力一点" in pg.locator(".td-hint").inner_text(), "let go without a push: it asks for more")
    pg.wait_for_timeout(900)
    ok(pg.locator(".td").get_attribute("data-phase") == "spin", "and nobody is picked")

    # names round the table: none cut short, none over another
    cut = pg.evaluate("() => [...document.querySelectorAll('.td-seat-name')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)")
    ok(not cut, f"every name in full {cut}")
    shot(pg, "single-spin")

    picks = []
    for rnd in range(14):
        if rnd == 0:
            # a tap on the bottle is a spin
            pg.mouse.click(cx, cy)
            who = T.until(lambda: pg.locator(".td-picks").count() and pg.locator(".td-who-name").inner_text(), 20000)
            pg.wait_for_timeout(500)
        else:
            who = spin(pg)
        ok(bool(who), f"round {rnd + 1}: the bottle picked {who}")
        if not who:
            break
        i = seat_at(pg, n)
        ok(i is not None and NAMES[i] == who, f"round {rnd + 1}: the bottle points at {who} ({NAMES[i] if i is not None else i})")
        picks.append(who)
        if rnd == 0:
            fits(pg, "the two cards")
            shot(pg, "single-choose")
            dock(pg).nth(1).click()
            landed(pg)
            ok(pg.locator(".td-tags .ui-pill", has_text="听天由命").count() == 1, "听天由命: the card says it was left to chance")
            first = card_text(pg)
            fits(pg, "a card")
            shot(pg, "single-card")
            swap = pg.get_by_role("button", name=re.compile("换一张"))
            ok(swap.count() == 1, "a swap on offer")
            swap.click()
            pg.wait_for_timeout(300)
            landed(pg)
            ok(T.until(lambda: pg.locator(".td-face .prompt-text").count() == 1, 3000) and card_text(pg) != first, f"swapped: {first} → {card_text(pg)}")
            ok(pg.get_by_role("button", name=re.compile("换一张")).count() == 0, "no second swap for them this game")
            # pushed a little and let go: it comes back
            throw(pg, 60, hold=200)
            pg.wait_for_timeout(700)
            ok(pg.locator(".td").get_attribute("data-phase") == "card" and abs(pg.locator(".td-face").bounding_box()["x"] - 16) < 3, "a card pushed a little comes back")
            # thrown right: done
            throw(pg, 170)
        elif rnd == 1:
            whisper_single(pg, who)
            dock(pg).last.click()
        elif rnd == 2:
            pick(pg, "dare")
            # thrown left: the penalty
            throw(pg, -170)
            ok(T.until(lambda: pg.locator(".stamp-layer").count() == 1, 3000), "thrown left, the penalty")
            shot(pg, "single-penalty")
            T.clear_stamps([pg])
        else:
            pick(pg, "truth" if rnd % 2 else "dare")
            b = dock(pg).last.bounding_box()
            if TD.is_guest(pg):
                TD.done(pg)
            else:
                pg.mouse.click(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
            if rnd == 3:
                pg.wait_for_timeout(120)
                pg.mouse.click(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
        ok(T.until(lambda: pg.locator(".td").get_attribute("data-phase") == "spin", 4000), f"round {rnd + 1}: back at the table")
        pg.wait_for_timeout(500)
        if rnd == 3:
            ok(dock(pg).last.is_enabled() and pg.locator(".td").get_attribute("data-phase") == "spin", "tapped twice, the next spin waits for a tap of its own")
        after = seat_at(pg, n)
        ok(after is not None and NAMES[after] == who, f"round {rnd + 1}: it still points at {who}")
        ok(who in dock(pg).last.inner_text(), f"round {rnd + 1}: and {who} spins next")
        if rnd == 2:
            dots = pg.locator(".td-seat", has_text=who).locator(".td-seat-dots")
            ok(dots.count() == 1 and int(dots.inner_text()) >= 1, f"{who}'s penalty is counted by their face")
    ok(all(a != b for a, b in zip(picks, picks[1:])), f"never the same person twice running: {picks}")
    counts = [picks.count(x) for x in NAMES]
    ok(max(counts) - min(counts) <= 2, f"nobody far ahead: {dict(zip(NAMES, counts))}")
    ok(pg.locator(".td-hotter").count() == 0, "the word about turning it up comes and goes")

    # the table's own cards: written on the phone, dealt first, kept for next time
    TD.more(pg, "加题")
    pg.wait_for_selector(".own-form")
    own = pg.get_by_role("tab", name="自己写")
    if own.count():
        own.click()
    pg.get_by_role("radio", name="大冒险").click()
    pg.locator(".own-form input").fill("学猫叫三声，叫得最像的人喝一口")
    pg.locator(".own-form button[type=submit]").click()
    pg.wait_for_timeout(300)
    ok(pg.locator(".own-row").count() == 1, "the card is on the list")
    shot(pg, "single-own-sheet")
    TD.back(pg)
    ok("加了 1 题" in pg.locator(".td-setup").inner_text(), f"the line counts the table's cards ({pg.locator('.td-setup').inner_text()!r})")
    spin(pg)
    pick(pg, "dare")
    ok(card_text(pg).startswith("学猫叫三声") and pg.locator(".td-tags .ui-pill", has_text="你们出的").count() == 1, f"the table's own card comes first ({card_text(pg)})")
    shot(pg, "single-own-card")

    # 这桌的人 from the menu: a row for everyone; someone's limits, which the phone remembers
    pg.locator(".ui-game-menu-trigger").click()
    pg.get_by_role("button", name="这桌的人").click()
    pg.wait_for_selector(".td-people")
    rows = pg.locator(".people-row")
    ok(rows.count() == len(NAMES), f"a row for each player ({rows.count()})")
    rows.nth(1).locator(".people-limits").click()
    rows.nth(1).get_by_role("button", name="不碰身体").click()
    rows.nth(1).get_by_role("button", name="只要温和").click()
    ok(rows.nth(1).get_by_role("button", name="不碰身体").get_attribute("aria-pressed") == "true", "a limit switches on")
    shot(pg, "single-limits")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(400)
    kept_limits = json.loads(pg.evaluate("() => localStorage.getItem('changle.truth.limits.v1')") or "{}")
    ok(sorted(kept_limits.get("p1", [])) == ["mild", "touch"], f"the phone keeps them ({kept_limits})")
    # 这局小结 in the tally that ‹ opens (a title everybody shares is nobody's: truthScores.ts)
    picked = pg.evaluate(COUNTS).values()
    pg.locator(".ui-game-header button").first.click()
    pg.wait_for_selector(".truth-recap")
    recap = pg.locator(".truth-recap").inner_text()
    ok(("瓶子最爱" in recap) == (len(set(picked)) > 1) and "最老实" in recap, f"the tally has the game's titles ({list(picked)}): {recap[:80]!r}")
    shot(pg, "single-recap")
    pg.get_by_role("button", name="继续这局").click()
    pg.wait_for_timeout(500)

    # a reload picks the game up where it was, the swap and the bottle's memory with it
    text = card_text(pg)
    pg.reload(wait_until="networkidle")
    pg.wait_for_timeout(600)
    cont = pg.get_by_role("button", name=re.compile("继续"))
    if cont.count():
        cont.first.click()
    ready(pg)
    ok(pg.locator(".td-cardbox").count() == 1 and card_text(pg) == text, "after a reload, the card is still on the table")
    kept = pg.evaluate("() => Object.entries(localStorage).filter(([k]) => k.includes('truth')).map(([k, v]) => k + '=' + v.slice(0, 80))")
    ok(any("changle.truth.own.v1" in k for k in kept), "the table's own cards are kept on the phone")
    ok(any("changle.truth.met.v2" in k for k in kept), "and which cards this phone has met")
    dock(pg).last.click()
    ok(T.until(lambda: pg.locator(".td").get_attribute("data-phase") == "spin", 4000), "and the game goes on")
    ok(not pg._errs, f"no page errors {pg._errs[:3]}")
    ctx.close()


SEAT = """(n) => { const li = [...document.querySelectorAll('.td-seat')].find((e) => e.querySelector('.td-seat-name').textContent === n);
  const r = li.querySelector('.td-seat-face').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, getComputedStyle(li).getPropertyValue('--dp')]; }"""


def drag(pg, a, b, wait=0):
    """A finger from one spot to another, resting `wait` ms on the first."""
    pg.mouse.move(*a)
    pg.mouse.down()
    pg.wait_for_timeout(wait)
    for i in range(1, 11):
        pg.mouse.move(a[0] + (b[0] - a[0]) * i / 10, a[1] + (b[1] - a[1]) * i / 10)
        pg.wait_for_timeout(16)
    pg.wait_for_timeout(300)


# whoever a finger in the middle of their face would miss (half of a face lies outside the table's own square)
MISSED = """() => [...document.querySelectorAll('.td-seat-face')].filter((e) => { const r = e.getBoundingClientRect();
  return [[.5, .5], [.2, .5], [.8, .5], [.5, .2], [.5, .8]].some(([x, y]) => !document.elementFromPoint(r.left + r.width * x, r.top + r.height * y)?.closest('.td-table')); }).map((e) => e.nextSibling.textContent)"""


def people(pg):
    """这桌的人, from the ⋯ menu."""
    pg.locator(".ui-game-menu-trigger").click()
    pg.get_by_role("button", name="这桌的人").click()
    pg.wait_for_selector(".td-people")
    pg.wait_for_timeout(300)


def hold_anywhere(browser):
    """However many sit there and however small the phone: anyone can be taken hold of by the middle of their face."""
    for n in (2, 3, 4, 5, 8, 11, 15):
        for w, h in ((390, 664), (320, 480), (740, 340)):
            ctx, pg = phone(browser, w=w, h=h, players=[{"id": f"p{i}", "name": f"N{i}"} for i in range(n)])
            open_single(pg)
            missed = pg.evaluate(MISSED)
            order = TD.seats(pg)
            a, b = pg.evaluate(SEAT, "N0")[:2], pg.evaluate(SEAT, f"N{n - 1}")[:2]
            drag(pg, a, b, wait=600)
            pg.mouse.up()
            pg.wait_for_timeout(500)
            order[0], order[-1] = order[-1], order[0]
            ok(not missed and TD.seats(pg) == order, f"{n} people at {w}x{h}: every face can be held, and one dragged to another's seat {missed} {TD.seats(pg) if TD.seats(pg) != order else ''}")
            ctx.close()


# a flick as a finger makes it, by the finger's own clock; the page is busy, and hears of the lift 160 ms late
FLICK = """async (rested) => {
  const r = document.querySelector('.td-table').getBoundingClientRect(), t0 = performance.now();
  const [x, y] = [r.left + r.width / 2, r.top + r.height * 0.2];
  const wait = (ms) => new Promise((f) => setTimeout(f, ms));
  const send = (type, k, at) => {
    const e = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x + 18 * k, clientY: y + 6 * k, buttons: type === 'pointerup' ? 0 : 1 });
    Object.defineProperty(e, 'timeStamp', { value: at });
    document.querySelector('.td-table').dispatchEvent(e);
  };
  send('pointerdown', 0, t0);
  for (let k = 1; k <= 7; k++) { await wait(Math.max(0, t0 + k * 14 - performance.now())); send('pointermove', k, t0 + k * 14); }
  await wait(160);
  send('pointerup', 7, rested ? performance.now() : t0 + 106);
}"""


def heard_late(browser):
    """A throw is a throw on a phone that's busy just then (it used to be none, and asked for more); a finger that rested before it let go didn't throw."""
    for rested in (True, False):
        ctx, pg = phone(browser, h=664)
        open_single(pg)
        pg.evaluate(FLICK, rested)
        who = T.until(lambda: pg.locator(".td-picks").count() and pg.locator(".td-who-name").inner_text(), 3000 if rested else 12000)
        ok(not who if rested else bool(who), f"a finger that rested, then let go: no throw {who or ''}" if rested else f"a flick the page hears of late is a throw all the same ({who})")
        ok(not pg._errs, f"no page errors {pg._errs[:3]}")
        ctx.close()


# an iPhone with its hands full: the table's picture "has come", and painting it paints nothing (4 times here)
NOT_YET = """(() => {
  const paint = CanvasRenderingContext2D.prototype.drawImage;
  window.unpainted = 0;
  CanvasRenderingContext2D.prototype.drawImage = function (im, ...rest) {
    if (window.unpainted < 4 && im instanceof HTMLImageElement && im.src.includes('/prop/table')) return void window.unpainted++;
    return paint.call(this, im, ...rest);
  };
})()"""


def late_table(browser):
    """The table's picture late, or not to be painted yet: never a table flooded with neon (an iPhone had one), and a bottle all the same."""
    from PIL import Image
    seen, held = {}, []
    for how in ("always", "unpainted", "late"):
        ctx, pg = phone(browser, h=664)
        if how == "unpainted":
            ctx.add_init_script(NOT_YET)
        if how == "late":
            ctx.route("**/prop/table.webp", lambda r: held.append(r))
            pg.goto(f"{BASE}/?now={NIGHTS['']}", wait_until="domcontentloaded")
            pg.evaluate("() => { history.pushState({ inSite: true }, '', '/g/truth-or-dare/play'); dispatchEvent(new Event('changle:navigate')); }")
            by = T.until(lambda: pg.locator(".td-glass").count() and pg.locator(".td-glass").get_attribute("data-by") != "wait", 15000)
            ok(by, f"the table's picture still on its way: the bottle is there ({pg.locator('.td-glass').get_attribute('data-by')})")
        else:
            open_single(pg)
        pg.wait_for_timeout(1500)
        im = Image.open(io.BytesIO(pg.locator(".td-table").screenshot())).convert("RGB")
        # (lacquer, between the inlay's ring and its clouds)
        seen[how] = [im.getpixel((round(im.width * x), round(im.height * y))) for x, y in ((0.36, 0.40), (0.64, 0.41), (0.36, 0.60))]
        if how != "always":
            ok(all(max(dot) < 175 for dot in seen[how]), f"{how}: lacquer, not neon {seen[how]} (as always: {seen['always']})")
        if how == "unpainted":
            ok(pg.evaluate("window.unpainted") == 4, "it was painted again until it was there")
        for asked in held:
            asked.abort()
        ctx.close()


NO_GLASS = """(() => {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : get.call(this, kind, ...rest); };
})()"""


def no_glass(browser):
    """A phone that can't draw glass: the same bottle photographed, tonight's label on it, thrown and pointing as the other one does."""
    ctx, pg = phone(browser, h=664)
    ctx.add_init_script(NO_GLASS)
    open_single(pg, "xmas")
    pg.wait_for_timeout(900)
    got = pg.evaluate("""() => {
      const glass = document.querySelector('.td-glass'), g = glass.getBoundingClientRect(), b = document.querySelector('.td-drawn-bottle').getBoundingClientRect();
      const all = [...document.querySelectorAll('.td-drawn img')];
      return { by: glass.dataset.by, there: all.map((i) => i.naturalWidth), src: all[0].src, middle: (b.left + b.right - g.left - g.right) / 2 / g.width, top: (b.top - g.top) / g.height, long: b.height / g.height };
    }""")
    # (in the glass's box, 2.6 table radii wide: the picture reaches from 0.826 below the middle to 0.886 over it)
    ok(got["by"] == "svg" and all(got["there"]) and got["src"].endswith("/truth/bottle-1.webp"), f"no WebGL: the bottle's picture, and its label {got['there']}")
    ok(abs(got["middle"]) < 0.004 and abs(got["top"] - (1.3 - 0.886) / 2.6) < 0.004 and abs(got["long"] - 1.712 / 2.6) < 0.004, f"it lies where the glass one would {got}")
    shot(pg, "single-no-glass")
    who = spin(pg)
    i = seat_at(pg, len(NAMES))
    ok(bool(who) and i is not None and NAMES[i] == who, f"thrown, it points at {who} ({NAMES[i] if i is not None else i})")
    ok(not pg._errs, f"no page errors {pg._errs[:3]}")
    ctx.close()


def mid_spin(browser):
    """Somebody comes or goes while the bottle is turning: it is spun again, and picks nobody by mistake."""
    for how in ("leaves", "comes"):
        ctx, pg = phone(browser, h=664)
        open_single(pg)
        first = spin(pg)
        pick(pg, "truth")
        TD.done(pg)
        pg.wait_for_timeout(700)
        dock(pg).last.click()
        pg.wait_for_timeout(350)
        turning = pg.locator(".td-dock .ui-button").last.is_disabled()
        people(pg)
        if how == "comes":
            pg.locator(".people-add input").fill("阿杰")
            pg.locator(".people-add button").click()
        else:
            gone = next(n for n in NAMES if n != first)
            pg.locator(".people-row", has=pg.locator(f"input[aria-label^='{gone}']")).get_by_role("button", name="先走了").click()
        pg.keyboard.press("Escape")
        pg.wait_for_timeout(600)
        now = TD.seats(pg)
        still = pg.locator(".td").get_attribute("data-phase") == "spin" and not pg.locator(".td-dock .ui-button").last.is_disabled()
        # (it says where it rests once the wine in it has stopped rocking)
        pg.wait_for_timeout(4800)
        ok(turning and still and now[seat_at(pg)] == first, f"someone {how} while it turns: it goes back to {first}, who spins again ({now[seat_at(pg)]})")
        ok(pg.locator(".td").get_attribute("data-phase") == "spin", "and nobody is picked by the spin that was called off")
        who = spin(pg)
        ok(who in now and who != first and now[seat_at(pg)] == who, f"the next spin picks someone who is there ({who})")
        if how == "leaves":
            # a whisper names somebody, and they leave: nobody is left to pay for it
            dock(pg).first.click()
            landed(pg)
            hold_to_read(pg)
            dock(pg).last.click()
            pg.wait_for_timeout(500)
            named = next(n for n in now if n != who)
            pg.locator(".whisper-chip", has_text=named).first.click()
            pg.wait_for_timeout(2600)
            people(pg)
            pg.locator(".people-row", has=pg.locator(f"input[aria-label^='{named}']")).get_by_role("button", name="先走了").click()
            pg.keyboard.press("Escape")
            ok(T.until(lambda: pg.locator(".td").get_attribute("data-phase") == "spin" and named not in TD.seats(pg), 4000), f"{who} named {named}, who then left: on to the next spin")
        else:
            # a penalty, then the name is put right: it's still theirs
            pick(pg, "dare")
            TD.refuse(pg)
            pg.wait_for_selector(".stamp-layer")
            pg.wait_for_timeout(700)
            pg.locator(".stamp-layer button").last.click()
            pg.wait_for_timeout(900)
            people(pg)
            box = pg.locator(".people-row", has=pg.locator(f"input[aria-label^='{who}']")).locator("input")
            box.fill("改了名")
            box.press("Enter")
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(600)
            pg.locator(".ui-game-header button").first.click()
            pg.wait_for_timeout(700)
            row = pg.evaluate("() => [...document.querySelectorAll('.game-tally-list li')].map((e) => e.textContent)")
            ok(any("改了名" in x and "1" in x for x in row) and not any(who in x for x in row), f"a new name keeps its penalty {row}")
        ok(not pg._errs, f"no page errors {pg._errs[:3]}")
        ctx.close()


def seats(browser):
    """换座位 and 这桌的人: people put where they really sit, someone comes, someone leaves, a new name."""
    if "quick" not in ONLY:
        hold_anywhere(browser)
    mid_spin(browser)
    ctx, pg = phone(browser, h=664)
    open_single(pg)
    at = {n: pg.evaluate(SEAT, n) for n in NAMES}
    drag(pg, at["Ann"][:2], at["欧阳娜娜子"][:2], wait=600)
    ok(pg.locator(".td-table[data-seating]").count() == 1 and pg.locator(".td-seat[data-held]").count() == 1, "held for a moment, Ann comes off the table")
    ok(bottle_angle(pg) == 0, "and the bottle stays where it was")
    o = pg.evaluate(SEAT, "欧阳娜娜子")
    ok(math.hypot(o[0] - at["Ann"][0], o[1] - at["Ann"][1]) < 4, "whoever's place she is over moves to hers")
    shot(pg, "seats-held")
    pg.mouse.up()
    pg.wait_for_timeout(700)
    ok(TD.seats(pg) == ["小明", "欧阳娜娜子", "Ben", "Ann", "Bartholomew"], f"let go, they have changed places {TD.seats(pg)}")
    ok(all(pg.evaluate(SEAT, n)[2] == at[n][2] for n in NAMES), "and everyone keeps their color")
    fits(pg, "changing seats")
    pg.locator(".td-seat-face").nth(0).focus()
    pg.keyboard.press("ArrowRight")
    pg.wait_for_timeout(400)
    ok(TD.seats(pg)[:2] == ["欧阳娜娜子", "小明"], f"the arrow keys do it too {TD.seats(pg)}")
    dock(pg).last.click()
    pg.wait_for_timeout(500)
    who = spin(pg)
    ok(TD.seats(pg)[seat_at(pg, 5)] == who, f"the bottle points at {who} where they sit now")
    pick(pg, "truth")
    pg.locator(".ui-game-menu-trigger").click()
    pg.get_by_role("button", name="这桌的人").click()
    pg.wait_for_selector(".td-people")
    row = lambda n: pg.locator(".people-row", has=pg.locator(f"input[aria-label^='{n}']"))
    left = next(n for n in NAMES if n not in (who, "小明"))
    pg.locator(".people-add input").fill("阿杰")
    pg.locator(".people-add button").click()
    row("小明").locator("input").fill("大明")
    row("小明").locator("input").press("Enter")
    row(left).get_by_role("button", name="先走了").click()
    ok(pg.get_by_role("button", name="还在").count() == 1, f"{left} left, and can be taken back")
    shot(pg, "people")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(700)
    now = TD.seats(pg)
    ok("阿杰" in now and "大明" in now and left not in now and len(now) == 5, f"阿杰 came, 小明 is 大明, {left} left {now}")
    worn = {n: pg.evaluate(SEAT, n)[2] for n in now}
    ok(all(worn[n] == at["小明" if n == "大明" else n][2] for n in now if n != "阿杰") and len(set(worn.values())) == 5, f"the others keep their color, 阿杰 gets one of his own {worn}")
    ok(pg.locator(".td-cardbox").count() == 1, "and the card on the table never moved")
    TD.done(pg)
    pg.wait_for_timeout(900)
    up = spin(pg)
    pg.locator(".ui-game-menu-trigger").click()
    pg.get_by_role("button", name="这桌的人").click()
    pg.wait_for_selector(".td-people")
    row(up).get_by_role("button", name="先走了").click()
    pg.keyboard.press("Escape")
    ok(T.until(lambda: pg.locator(".td").get_attribute("data-phase") == "spin" and up not in TD.seats(pg), 4000), f"{up} leaves with the two cards up: on to the next spin")
    # from the menu this time, and the phone's back button ends it (not the game)
    pg.locator(".ui-game-menu-trigger").click()
    pg.get_by_role("button", name="这桌的人").click()
    pg.get_by_role("button", name="换座位").click()
    ok(T.until(lambda: pg.locator(".td-table[data-seating]").count() == 1, 3000), "换座位 in 这桌的人 starts it too")
    pg.wait_for_timeout(500)
    pg.go_back()
    ok(T.until(lambda: pg.locator(".td-table[data-seating]").count() == 0, 3000) and pg.locator(".td").count() == 1 and not pg.get_by_role("button", name="继续这局").is_visible(), "the phone's back button ends it, and the game is still there")
    order = TD.seats(pg)
    pg.reload(wait_until="networkidle")
    pg.wait_for_timeout(600)
    cont = pg.get_by_role("button", name=re.compile("继续"))
    if cont.count():
        cont.first.click()
    ready(pg)
    ok(TD.seats(pg) == order, f"after a reload everyone sits where they sat {order}")
    ok(not pg._errs, f"no page errors {pg._errs[:3]}")
    ctx.close()


def screens(browser):
    """The fullest card there is (a long timed dare that touches someone) at every size of phone."""
    for lang, w, h, count in (("zh", 320, 480, 5), ("en", 320, 568, 5), ("zh", 375, 553, 4), ("en", 390, 664, 5), ("zh", 844, 390, 5), ("en", 667, 331, 4), ("zh", 768, 1024, 5)):
        ctx, pg = phone(browser, lang, w, h, PLAYERS[:count])
        pg.goto(f"{BASE}/?now={NIGHTS['']}", wait_until="networkidle")
        pg.evaluate("""async (en) => {
          const m = await import('/src/data/truthDare.ts');
          const timed = m.DARES.filter((c) => /秒|分钟/.test(c.zh) && m.saysNo(c.zh)).sort((a, b) => (en ? b.en.length - a.en.length : b.zh.length - a.zh.length)).slice(0, 4);
          m.DARES.splice(0, m.DARES.length, ...timed.map((c) => ({ ...c, heat: 1 })));
          // (a game's first card is one from around the world: those have a part of their own, `world`)
          (await import('/src/data/truthWorld.ts')).WORLD_DARES.splice(0);
        }""", lang == "en")
        pg.evaluate("() => { history.pushState({ inSite: true }, '', '/g/truth-or-dare/play'); dispatchEvent(new Event('changle:navigate')); }")
        ready(pg)
        at = f"{lang} {w}x{h}"
        fits(pg, f"{at}, the table")
        shot(pg, f"screen-{lang}-{w}x{h}-spin")
        spin(pg)
        fits(pg, f"{at}, the two cards")
        shot(pg, f"screen-{lang}-{w}x{h}-choose")
        pick(pg, "dare")
        fits(pg, f"{at}, the fullest card")
        fuse = pg.get_by_role("group", name="倒计时" if lang == "zh" else "Countdown")
        ok(fuse.count() == 1, f"{at}: a timed dare has a countdown")
        fuse.get_by_role("button").click()
        pg.wait_for_timeout(1400)
        ok(fuse.get_attribute("data-state") == "running", f"{at}: it burns down")
        shot(pg, f"screen-{lang}-{w}x{h}-card")
        ok(not pg._errs, f"{at}: no page errors {pg._errs[:3]}")
        ctx.close()


def whisper_online(everyone, pg, chosen):
    """悄悄话 online: only the one picked reads it; a name; the coin lands on every phone together."""
    dock(pg).nth(0).click()
    ok(T.until(lambda: (T.view(pg) or {}).get("kind") == "secret"), "悄悄话: a whisper")
    others = [g for g in everyone if g is not pg]
    question = T.view(pg)["prompt"]["zh"]
    ok(all((T.view(g) or {}).get("prompt") is None for g in others), "only the one picked gets its words")
    ok(all(question not in says(g) for g in others), "and no other phone shows them")
    ok(T.until(lambda: "只有 TA 看得到" in others[0].locator(".td-cardbox").inner_text()), "the others wait for a name")
    ok(T.until(lambda: TV.locator(".tvtd-card.is-secret").count() == 1, 6000), "the big screen says it's a whisper")
    ok(question not in says(TV), "and shows nothing of it")
    TV.screenshot(path=os.path.join(OUT, "online-whisper-tv.png"))
    landed(pg)
    ok(hold_to_read(pg) == question, "held, it reads")
    dock(pg).last.click()
    target = others[1]
    target_id = T.me(target)
    target_name = next(x["name"] for x in T.room(pg)["seats"] if x["id"] == target_id)
    pg.wait_for_timeout(550)
    pg.locator(".whisper-chip", has_text=target_name).click()
    ok(T.until(lambda: all((T.view(g) or {}).get("named") == target_id for g in everyone)), f"{target_name} named on every phone")
    T.shot(others[0], "online-whisper-coin")
    ok(T.until(lambda: all(g.locator(".td-coin .prompt-text").count() or "反面" in g.locator(".whisper-coin-says").inner_text() for g in everyone), 8000), "the coin lands on every phone")
    coin = T.view(pg)["coin"]
    if coin == "hidden":
        ok(all((T.view(g) or {}).get("prompt") is None for g in others), "tails: still nobody else has the words")
        ok(T.until(lambda: target.get_by_role("button", name="认罚看题").count() == 1, 3000), "the one named can pay to see it")
        ok(all(g.get_by_role("button", name="认罚看题").count() == 0 for g in everyone if g is not target), "nobody else can")
        pg.wait_for_timeout(550)  # (for 0.4 s after a change taps do nothing)
        target.get_by_role("button", name="认罚看题").click()
        T.clear_stamps(everyone)
    ok(T.until(lambda: all(g.locator(".td-coin .prompt-text").count() == 1 and TD.words(g) == question for g in everyone), 6000), f"{coin}: then every phone shows the question")
    ok(T.until(lambda: TD.words(TV) == T.view(pg)["prompt"]["en"], 6000), "and the big screen too, now that it's out")
    T.shot(others[0], "online-whisper-open")
    pg.get_by_role("button", name="下一轮").click()
    ok(T.until(lambda: (T.view(pg) or {}).get("phase") == "spin"), "back to the bottle")
    pg.wait_for_timeout(400)


def online(browser):
    host, guests, code = T.seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    # the big screen watches the same table
    global TV
    TV = browser.new_context(viewport={"width": 1366, "height": 768}).new_page()
    TV._errs = []
    TV._name = "tv"
    TV.on("pageerror", lambda e: TV._errs.append(str(e)))
    TV.goto(BASE + f"/#/tv/{code}", wait_until="networkidle")
    T.start_game(host, everyone, "truth")
    for g in everyone + [TV]:
        ready(g)
    by = {T.me(g): g for g in everyone}
    v = T.view(host)
    ok(v and v.get("slips") == {"truth": 0, "dare": 0, "mine": 0}, f"the rooms server sends the new fields ({v and v.get('slips')})")
    ok(all("温和" in g.locator(".td-heat").inner_text() for g in everyone), "every phone says how hot it is, over the table")
    ok(host.locator(".td-heat button").count() == 3 and all(g.locator(".td-heat button").count() == 0 and "桌主能换" in g.locator(".td-heat").inner_text() for g in guests), "only the host has keys to change it, the others see what it's at")
    for g in everyone:
        fits(g, f"online, {g._name}'s table")
    T.shot(guests[1], "online-guest")

    # every phone can drop in a card; nobody sees whose
    mia = guests[0]
    TD.more(mia, "加题")
    mia.wait_for_selector(".own-form")
    mia.get_by_role("radio", name="大冒险").click()
    mia.locator(".own-form input").fill("用 Steve 的语气夸自己十秒")
    mia.locator(".own-form button[type=submit]").click()
    ok(T.until(lambda: (T.view(host) or {}).get("slips", {}).get("dare") == 1), "the pile has one dare")
    ok("Steve 的语气" not in json.dumps(T.view(host), ensure_ascii=False), "and its words reach nobody yet")
    ok(T.until(lambda: "1 张是你出的" in mia.locator(".own-count").inner_text()), "Mia's phone says one of them is hers")
    T.shot(mia, "online-own")
    TD.back(mia)
    ok("加了 1 题" in mia.locator(".td-setup").inner_text(), "and the line on every phone counts it")

    picks = []
    mia_id = T.me(mia)
    for rnd in range(7):
        v = T.view(host)
        spinner = by[v["spinner"]]
        T.until(lambda: dock(spinner).last.is_enabled(), 9000)
        TD.spin(spinner)
        ok(T.until(lambda: (T.view(host) or {}).get("phase") == "choose"), f"round {rnd + 1}: spun")
        v = T.view(host)
        chosen = v["chosen"]
        picks.append(chosen)
        ok(chosen != v["spinner"], f"round {rnd + 1}: not back to whoever spun it")
        pg = by[chosen]
        ok(T.until(lambda: pg.locator("button.td-pick").count() == 2, 20000), f"round {rnd + 1}: the one picked has the two cards to press")
        others = [g for g in everyone if g is not pg]
        ok(all(g.locator("button.td-pick").count() == 0 for g in others), f"round {rnd + 1}: nobody else can")
        # the bottle points the same way on every screen
        at = [s["id"] for s in T.room(host)["seats"] if not s.get("watch")].index(chosen)
        rest = T.until(lambda: (lambda a: a if set(a) == {at} else None)([seat_at(g, 3) for g in everyone + [TV]]), 12000)
        ok(bool(rest), f"round {rnd + 1}: every bottle points at seat {at} {rest or [seat_at(g, 3) for g in everyone + [TV]]}")
        pg.wait_for_timeout(500)
        if rnd == 0:
            fits(pg, "online, the two cards")
            dock(pg).nth(1).click()
        elif rnd == 2:
            whisper_online(everyone, pg, chosen)
            continue
        else:
            pg.locator("button.td-pick[data-kind=dare]").click()
        ok(T.until(lambda: all((T.view(g) or {}).get("phase") == "card" for g in everyone)), f"round {rnd + 1}: a card")
        v = T.view(pg)
        if rnd == 0:
            ok(v.get("rand") is True, "听天由命 reaches every phone")
        if v.get("own"):
            ok(chosen != mia_id and v["prompt"]["zh"].startswith("用 Steve 的语气"), f"the table's card goes to someone who didn't write it ({chosen})")
        landed(pg)
        words = v["prompt"]["zh"]
        ok(T.until(lambda: all(g.locator(".td-face .prompt-text").count() == 1 and TD.words(g) == words for g in everyone), 9000), f"round {rnd + 1}: the same card turned over on every phone")
        # (the big screen here is an English one)
        ok(T.until(lambda: TD.words(TV) == v["prompt"]["en"], 6000), f"round {rnd + 1}: and on the big screen, for the whole room")
        if not v.get("own"):
            ok(TV.locator(".tvtd-also").inner_text().strip() == words, f"round {rnd + 1}: with the other language under it")
        if rnd == 1:
            TV.wait_for_timeout(900)
            TV.screenshot(path=os.path.join(OUT, "online-card-tv.png"))
        if rnd == 1 and v.get("swapLeft"):
            fits(pg, "online, a card")
            pg.get_by_role("button", name=re.compile("换一张")).click()
            ok(T.until(lambda: (T.view(pg) or {}).get("prompt", {}).get("zh") != words), "a swap deals another card")
            landed(pg)
            ok(T.until(lambda: pg.get_by_role("button", name=re.compile("换一张")).count() == 0, 4000), "and no second swap")
        word = "听" if v["kind"] == "truth" else "看"
        ok(T.until(lambda: word in others[0].locator(".td-dock").inner_text()), f"round {rnd + 1}: the others read {word} …")
        ok(others[0].locator(".td-drag[data-swipe]").count() == 0, f"round {rnd + 1}: only the one picked can throw the card")
        if rnd == 3:
            throw(pg, -170)
            ok(T.until(lambda: pg.locator(".stamp-layer").count() == 1, 4000), "thrown left: the penalty, on every phone")
            T.clear_stamps(everyone)
        elif rnd == 4:
            throw(pg, 170)
        else:
            TD.done(pg)
        ok(T.until(lambda: (T.view(host) or {}).get("phase") == "spin"), f"round {rnd + 1}: back to the bottle")
        host.wait_for_timeout(500)
    ok(all(a != b for a, b in zip(picks, picks[1:])), f"never the same person twice running: {picks}")
    counts = [picks.count(T.me(g)) for g in everyone]
    ok(max(counts) - min(counts) <= 2, f"nobody far ahead: {counts}")
    T.shot(host, "online-end")

    # my limits: on my own phone, kept for next time, seen by nobody else
    TD.more(mia, "我的底线")
    mia.wait_for_selector(".limits-form")
    mia.locator(".limits-form").get_by_role("button", name="不动手机").click()
    ok(T.until(lambda: (T.view(mia) or {}).get("limits") == ["phone"]), "Mia's limit reaches the table")
    ok(all((T.view(g) or {}).get("limits") == [] for g in everyone if g is not mia), "and nobody else sees it")
    T.shot(mia, "online-limits")
    TD.back(mia)
    # the recap, for everyone
    TD.more(host, "这局小结")
    host.wait_for_selector(".truth-recap")
    recap = host.locator(".truth-recap").inner_text()
    ok("瓶子最爱" in recap or "胆子最大" in recap, f"the recap: {recap[:90]!r}")
    T.shot(host, "online-recap")
    TD.back(host)
    errs = [(g._name, e) for g in everyone + [TV] for e in g._errs if "favicon" not in e and "WebSocket" not in e]
    ok(not errs, f"no page errors {errs[:3]}")


# every sound this phone makes from here on breaks (`n`: only the nth of them; None: they work again)
BROKEN = """(n) => {
  const P = BaseAudioContext.prototype;
  P.__gain ??= P.createGain;
  let i = 0;
  P.createGain = n === null ? P.__gain : function () { if (n < 0 || i++ === n) throw new DOMException('made up', 'InvalidStateError'); return P.__gain.call(this); };
}"""


# a page that can lose its frames for a while (`window.__still`): motion holds on to the browser's own from the start
CAN_STAND_STILL = """(() => {
  const real = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => (window.__still ? 0 : real(f));
})()"""


COUNTS = """() => Object.fromEntries([...document.querySelectorAll('.td-seat')].map((e) => [e.querySelector('.td-seat-name').textContent, Number(e.querySelector('.td-seat-times')?.textContent ?? 0)]))"""
# on the scoreboard: nothing cut off sideways, nobody's numbers over their name, and the buttons (or what the others wait for) clear of it
BOARD = """() => {
  const out = [], w = innerWidth, r = (e) => e.getBoundingClientRect();
  if (document.documentElement.scrollWidth > w + 1) out.push('the page scrolls sideways');
  for (const li of document.querySelectorAll('.tf-rows li')) {
    const [me, name, facts, pills] = [li, ...['.tf-name', '.tf-facts', '.tf-pills'].map((c) => li.querySelector(c))].map(r);
    const who = li.querySelector('.tf-name').textContent;
    if (me.left < -1 || me.right > w + 1) out.push(who + ' is off the side');
    if (facts.right > me.right - 4 || (Math.min(name.bottom, facts.bottom) - Math.max(name.top, facts.top) > 4 && facts.left < name.left + 20)) out.push(who + "'s numbers don't fit");
    if (pills.height < 12 || !li.querySelector('.tf-pills em').textContent) out.push(who + ' goes home with nothing');
  }
  const list = r(document.querySelector('.tf-rows')), dock = document.querySelector('.td-dock');
  if (dock) for (const b of dock.querySelectorAll('button, .net-wait')) if (r(b).top < list.bottom - 1 && r(b).left < list.right - 1) out.push('the list runs into ' + b.textContent);
  return out;
}"""


def board_of(pg):
    """The scoreboard: each name with how often they were picked."""
    return {row.locator(".tf-name").inner_text(): int(row.locator("[data-key=picked]").inner_text()) for row in pg.locator(".tf-rows li").all()}


def ending(browser):
    """结算: how often the bottle picked each, on their seat; the host ends it, the film, the scoreboard; then on with it, or from nought again."""
    ctx, pg = phone(browser)
    open_single(pg)
    ok(pg.locator(".td-end").count() == 0, "nothing to end before the bottle has picked anyone")
    picks = []
    for rnd in range(5):
        TD.spin(pg)
        # (it goes up as the cork lands on them, not while it's still in the air)
        T.until(lambda: pg.locator(".td").get_attribute("data-phase") == "choose", 20000, step=20)
        picks.append(TD.up(pg, 20000))
        ok(pg.evaluate(COUNTS) == {n: picks.count(n) for n in NAMES}, f"round {rnd + 1}: every seat says how often it was picked {pg.evaluate(COUNTS)}")
        pick(pg, "truth" if rnd % 2 else "dare")
        dock(pg).first.click() if rnd == 2 else TD.done(pg)
        if rnd == 2:
            T.clear_stamps([pg])
        T.until(lambda: pg.locator(".td").get_attribute("data-phase") == "spin", 4000)
        pg.wait_for_timeout(500)
    fits(pg, "the table with its counts and 结束")
    shot(pg, "ending-table")
    pg.locator(".td-end").click()
    pg.wait_for_selector(".tf-over")
    ok(T.until(lambda: pg.locator(".tf-title").count() == 1, 9000), "the film gets to the first title by itself")
    pg.wait_for_timeout(1500)
    shot(pg, "ending-title")
    taps = 0
    while not pg.locator(".tf-board").count() and taps < 12:
        pg.mouse.click(190, 560)
        taps += 1
        pg.wait_for_timeout(450)
    ok(T.until(lambda: pg.locator(".tf-board").count() == 1, 4000), f"tapped through to the scoreboard ({taps} taps)")
    ok(board_of(pg) == {n: picks.count(n) for n in NAMES}, f"it says the same as the seats did {board_of(pg)}")
    pg.wait_for_timeout(1800)
    bad = pg.evaluate(BOARD)
    ok(not bad, f"everyone on it, whole {bad}")
    shot(pg, "ending-board")
    ok([b.inner_text() for b in dock(pg).all()] == ["接着玩", "再来一局"], "keep playing, or again")
    dock(pg).first.click()
    ready(pg)
    pg.wait_for_timeout(500)
    ok(pg.evaluate(COUNTS) == {n: picks.count(n) for n in NAMES} and pg.locator(".td-glass").evaluate("e => e.style.visibility") == "", "接着玩: the table, the bottle and the counts are as they were")
    picks.append(spin(pg))
    ok(picks[-1] != picks[-2], "and it spins on, never back to whoever spun it")
    pick(pg, "truth")
    dock(pg).last.click()
    pg.wait_for_timeout(700)
    pg.locator(".td-end").click()
    pg.locator(".tf-skip").click()
    pg.wait_for_selector(".tf-board")
    ok(sum(board_of(pg).values()) == 6, "跳过 goes straight to the scoreboard")
    pg.wait_for_timeout(600)
    dock(pg).last.click()
    ready(pg)
    ok(not any(pg.evaluate(COUNTS).values()) and pg.locator(".td-end").count() == 0, "再来一局: everyone at nought")
    ok(pg.evaluate("() => localStorage.getItem('changle.game.truth')") is None, "and the old game isn't offered again")
    ok(not pg._errs, f"no page errors {pg._errs[:3]}")
    ctx.close()

    # a table with the big screen: the same moment on all of them
    host, guests, code = T.seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    tv = browser.new_context(viewport={"width": 1366, "height": 768}).new_page()
    tv._errs = []
    tv.on("pageerror", lambda e: tv._errs.append(str(e)))
    tv.goto(BASE + f"/#/tv/{code}", wait_until="networkidle")
    T.start_game(host, everyone, "truth")
    for g in everyone + [tv]:
        ready(g)
    by = {T.me(g): g for g in everyone}
    for rnd in range(3):
        spinner = by[T.view(host)["spinner"]]
        T.until(lambda: dock(spinner).last.is_enabled(), 9000)
        TD.spin(spinner)
        T.until(lambda: (T.view(host) or {}).get("phase") == "choose")
        pg = by[T.view(host)["chosen"]]
        T.until(lambda: pg.locator("button.td-pick").count() == 2, 20000)
        pg.wait_for_timeout(600)
        pg.locator("button.td-pick[data-kind=truth]").click()
        landed(pg)
        TD.done(pg)
        T.until(lambda: (T.view(host) or {}).get("phase") == "spin")
        names = {s["id"]: s["name"] for s in T.room(host)["seats"]}
        want = {names[i]: T.view(host)["picked"].get(i, 0) for i in by}
        ok(T.until(lambda: all(g.evaluate(COUNTS) == want for g in everyone + [tv]), 6000), f"round {rnd + 1}: the same counts on every phone and the big screen {want}")
    ok([g.locator(".td-end").count() for g in everyone] == [1, 0, 0], "only the host can end it")
    host.wait_for_timeout(500)
    host.locator(".td-end").click()
    ok(T.until(lambda: all(g.locator(".tf-over").count() == 1 for g in everyone + [tv]), 6000), "the film is on every screen at once")
    ok(T.until(lambda: all(g.locator(".tf-board").count() == 1 for g in everyone + [tv]), 40000), "and leaves the scoreboard on all of them, with nobody touching anything")
    for g in everyone + [tv]:
        ok(board_of(g) == want, f"the same on each {board_of(g)}")
        ok(not g.evaluate(BOARD), f"and whole {g.evaluate(BOARD)}")
    tv.wait_for_timeout(1500)
    tv.screenshot(path=os.path.join(OUT, "ending-tv.png"))
    ok(host.locator(".next-dish").count() == 1 and all(g.locator(".next-dish").count() == 0 for g in guests), "the host can go on to another game from here")
    ok(all(dock(g).count() == 0 and "桌主" in g.locator(".td-dock").inner_text() for g in guests), "the others are told whom they wait for")
    host.wait_for_timeout(500)
    dock(host).first.click()
    ok(T.until(lambda: all((T.view(g) or {}).get("phase") == "spin" and g.evaluate(COUNTS) == want for g in everyone + [tv] if g is not tv) and tv.evaluate(COUNTS) == want, 9000), "接着玩: everyone is back at the table with the counts as they were")
    host.wait_for_timeout(700)
    host.locator(".td-end").click()
    ok(T.until(lambda: guests[0].locator(".tf-over").count() == 1, 6000), "ended once more")
    # (at once: on a slow computer the film can be over before the reload below is)
    host.locator(".tf-skip").click()
    host.wait_for_selector(".tf-board")
    # (somebody whose phone went to sleep comes back to it in the middle)
    guests[0].reload(wait_until="networkidle")
    ok(T.until(lambda: guests[0].locator(".tf-over, .tf-board").count() >= 1, 15000), "whoever comes back in the middle of it is in the middle of it")
    host.wait_for_timeout(600)
    dock(host).last.click()
    ok(T.until(lambda: all(not any(g.evaluate(COUNTS).values()) and g.locator(".td-seat").count() == 3 for g in everyone + [tv]), 9000), "再来一局: at nought on every screen, the ones still in the film too")
    errs = [e for g in everyone + [tv] for e in g._errs if "favicon" not in e and "WebSocket" not in e]
    ok(not errs, f"no page errors {errs[:3]}")


def stuck(browser):
    """Whoever the bottle picks has their two cards, whatever their phone goes through meanwhile (Steve, 2026-12-25: a friend
    picked twice, and nothing they tapped did anything); and if it stays silent all the same, the host picks for them."""
    host, guests, code = T.seat_table(browser, ["Steve", "Mia"], loud=True)
    mia = guests[0]
    mia.add_init_script(CAN_STAND_STILL)
    mia.reload()
    ok(T.until(lambda: T.room(mia)), "Mia's phone, which can be made to stand still")
    T.start_game(host, [host, mia], "truth")
    for g in (host, mia):
        ready(g)
    def round_(what, meanwhile, after=None, wait=9000):
        """The host spins at Mia; `meanwhile` happens on her phone as it turns."""
        ok(T.until(lambda: (T.view(host) or {}).get("phase") == "spin"), f"{what}: the bottle waits")
        host.wait_for_timeout(500)
        if T.view(host)["spinner"] != T.me(host):
            host.locator(".host-btn").click()
            ok(T.until(lambda: T.view(host)["spinner"] == T.me(host)), f"{what}: the host's turn")
            host.wait_for_timeout(700)
        TD.spin(host)
        ok(T.until(lambda: (T.view(mia) or {}).get("phase") == "choose"), f"{what}: it turns")
        meanwhile()
        got = T.until(lambda: TD.may_pick(mia), wait)
        ok(got, f"{what}: Mia has her two cards {mia.locator('.td-dock').inner_text() if mia.locator('.td-dock').count() else says(mia)[:80]!r}")
        if not got:
            mia.reload()
            ready(mia)
        if after:
            after()
        mia.wait_for_timeout(600)

    def picks(what, wait=3000):
        def go():
            mia.wait_for_timeout(600)
            b = mia.locator("button.td-pick[data-kind=truth]").bounding_box()
            mia.touchscreen.tap(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
            ok(T.until(lambda: (T.view(host) or {}).get("phase") == "card", wait), f"{what}: and her tap counts")
            landed(mia)
            mia.wait_for_timeout(500)
            TD.done(mia)
        return go

    mia.touchscreen.tap(195, 90)  # (a phone makes its first sound in a tap)
    for n, what in ((6, "a sound that breaks once"), (None, "and the time after"), (-1, "a phone that can make no sound at all")):
        round_(what, lambda: mia.evaluate(BROKEN, n), picks(what))
    mia.evaluate(BROKEN, None)
    # (standing still for the rest of the turn; once a frame is lost, motion's loop never asks for another)
    round_("a phone that loses its frames", lambda: mia.evaluate("() => { window.__still = true; }"), lambda: mia.evaluate("() => { window.__still = false; }"))
    picks("a phone that loses its frames")()
    round_("and the time after", lambda: None, picks("and the time after"))
    round_("its clock put back", lambda: mia.evaluate("() => { const was = Date.now; window.__was = was; Date.now = () => was() - 900000; }"), lambda: mia.evaluate("() => { if (window.__was) Date.now = window.__was; }"), 12000)
    picks("its clock put back")()

    # the network goes just before the tap, and is back a moment later: one tap is enough
    def lost():
        mia.wait_for_timeout(600)
        mia.context.set_offline(True)
        mia.wait_for_timeout(500)
        mia.locator("button.td-pick[data-kind=dare]").click()
        mia.wait_for_timeout(1500)
        ok(T.view(host)["phase"] == "choose", "no network: nothing gets through")
        mia.context.set_offline(False)
        ok(T.until(lambda: (T.view(host) or {}).get("kind") == "dare", 9000), "...and once it's back, what she tapped does")
        landed(mia)
        mia.wait_for_timeout(500)
        TD.done(mia)

    round_("no network", lambda: None, lost)

    # nobody at that phone: after a while the two cards are the host's to press
    def silent():
        ok(host.locator("button.td-pick").count() == 0, "at first only she can pick")
        ok(T.until(lambda: TD.may_pick(host), 12000), "nothing from her phone for a while: the host can, for her")
        ok("替 TA 点一张" in host.locator(".td-dock").inner_text(), f"and it says so {host.locator('.td-dock').inner_text()!r}")
        fits(host, "online, the host picking for someone")
        T.shot(host, "online-for-them")
        host.wait_for_timeout(600)
        host.locator("button.td-pick[data-kind=dare]").click()
        ok(T.until(lambda: (T.view(mia) or {}).get("kind") == "dare" and T.view(mia)["chosen"] == T.me(mia)), "it's her card all the same")
        landed(mia)
        ok(dock(mia).count() == 2, "and hers to do or refuse")

    round_("a silent phone", lambda: None, silent)
    errs = [(g._name, e) for g in (host, mia) for e in g._errs if not re.search(r"favicon|WebSocket|ERR_INTERNET|made up|Failed to load resource", e)]
    ok(not errs, f"no page errors {errs[:3]}")


WEAR = "() => Object.fromEntries([...document.querySelectorAll('.td-seat')].map((e) => [e.querySelector('.td-seat-name').textContent, [...e.querySelectorAll('.dp-hat')].map((h) => h.dataset.hat).join()]))"


def chairs(browser):
    """Online: everyone at the bottom of their own phone and dressed as in the lobby; the host puts the table where it really sits."""
    looks = {"Steve": None, "Mia": "bunny", "Jay": "phones", "Kevin": "shades"}
    plain = T.phone

    def dressed(browser, name, *a, **k):
        pg = plain(browser, name, *a, **k)
        pg.add_init_script("localStorage.setItem('changle.look', %s)" % json.dumps(json.dumps({"h": looks.get(name)})))
        return pg

    T.phone = dressed
    host, guests, code = T.seat_table(browser, list(looks))
    mia, jay, kevin = guests
    everyone = [host] + guests
    tv = browser.new_context(viewport={"width": 1366, "height": 768}).new_page()
    tv._errs, tv._name = [], "tv"
    tv.on("pageerror", lambda e: tv._errs.append(str(e)))
    tv.goto(BASE + f"/tv/{code}", wait_until="networkidle")
    T.start_game(host, everyone, "truth")
    for g in everyone + [tv]:
        ready(g)
    host.wait_for_timeout(700)
    by = {T.me(g): g for g in everyone}
    names = {T.me(g): g._name for g in everyone}

    def at_the_bottom(when):
        off = {g._name: round(TD.seat_angles(g)[TD.seats(g).index(g._name)]) for g in everyone}
        ok(set(off.values()) == {180}, f"{when}: everyone is at the bottom of their own phone {off}")

    def points(when):
        """Every bottle, on the phones and the big screen, at whoever it last picked."""
        who = names[(T.view(host) or {}).get("spinner")]
        seen = T.until(lambda: (lambda x: x if set(x) == {who} else None)([TD.seats(g)[seat_at(g)] for g in everyone + [tv]]), 6000)
        ok(bool(seen), f"{when}: every bottle points at {who} {seen or [TD.seats(g)[seat_at(g)] for g in everyone + [tv]]}")

    def turn(kind, but=None):
        """One spin, and the card of whoever it picks (`but`: not this phone's, the bottle is spun on)."""
        while True:
            spinner = by[T.view(host)["spinner"]]
            T.until(lambda: dock(spinner).last.is_enabled(), 9000)
            TD.spin(spinner)
            T.until(lambda: (T.view(host) or {}).get("phase") == "choose", 9000)
            up = by[T.view(host)["chosen"]]
            T.until(lambda: TD.may_pick(up), 20000)
            up.wait_for_timeout(500)
            pick(up, "truth" if up is but else kind)
            if up is not but:
                return up
            over(up)

    def over(up):
        up.wait_for_timeout(450)
        TD.done(up)
        T.until(lambda: all((T.view(g) or {}).get("phase") == "spin" for g in everyone), 9000)
        host.wait_for_timeout(500)

    at_the_bottom("at the start")
    worn = {"Steve": "crown", "Mia": "bunny", "Jay": "phones", "Kevin": "shades"}
    ok(all(g.evaluate(WEAR) == worn for g in everyone + [tv]), f"in their hats, the host crowned, on every screen {host.evaluate(WEAR)}")
    for g in everyone:
        fits(g, f"in hats, {g._name}'s table")
    T.shot(host, "chairs-start")
    ok(host.locator(".td-ask-seats").count() == 0, "nobody is asked about seats before they know the game")
    over(turn("truth"))
    ok(host.locator(".td-ask-seats").count() == 1 and not any(g.locator(".td-ask-seats").count() for g in guests), "then the host is, once, and nobody else")

    # a guest can't move anybody; the host can, even with someone else to spin
    c = mia.evaluate(SEAT, "Jay")
    drag(mia, c[:2], mia.evaluate(SEAT, "Kevin")[:2], wait=600)
    mia.mouse.up()
    ok(mia.locator(".td-table[data-seating]").count() == 0 and not T.room(host).get("placed"), "a guest's finger moves nobody")
    jay_at, kevin_at, me_at = (host.evaluate(SEAT, n) for n in ("Jay", "Kevin", "Steve"))
    drag(host, jay_at[:2], kevin_at[:2], wait=600)
    ok(host.locator(".td-table[data-seating]").count() == 1 and host.locator(".td-seat[data-held]").count() == 1, "held for a moment, Jay comes off the host's table")
    host.mouse.up()
    host.wait_for_timeout(700)
    want = ["Steve", "Mia", "Kevin", "Jay"]
    ok(T.until(lambda: all(TD.seats(g) == want for g in everyone + [tv]), 5000), f"and changes places with Kevin on every screen {TD.seats(tv)}")
    ok(T.room(mia).get("placed") is True, "the table knows they're real seats now")
    ok(T.until(lambda: "座位对上了" in mia.locator(".td-hint").inner_text(), 3000), "and the others are told")
    drag(host, host.evaluate(SEAT, "Mia")[:2], me_at[:2])
    host.mouse.up()
    host.wait_for_timeout(500)
    ok(TD.seats(host) == want, "the host's own chair is nobody else's")
    drag(host, me_at[:2], host.evaluate(SEAT, "Mia")[:2])
    host.mouse.up()
    host.wait_for_timeout(500)
    ok(TD.seats(host) == want, "nor do they leave it")
    fits(host, "the host arranging")
    T.shot(host, "chairs-arranging")
    dock(host).last.click()
    host.wait_for_timeout(700)
    at_the_bottom("in their real seats")
    points("after changing seats")

    # a card that names a seat says whose: here one of the table's own, so it comes up next
    def left_card(says):
        TD.more(mia, "加题")
        mia.wait_for_selector(".own-form")
        mia.get_by_role("radio", name="大冒险").click()
        mia.locator(".own-form input").fill(says)
        mia.locator(".own-form button[type=submit]").click()
        T.until(lambda: (T.view(host) or {}).get("slips", {}).get("dare") == 1)
        TD.back(mia)
        return turn("dare", but=mia)

    up = left_card("给左边的人倒一杯水")
    ring = TD.seats(host)
    left = ring[(ring.index(up._name) + 1) % 4]
    for g in everyone:
        landed(g)
    said = {g._name: g.locator(".td-whom").inner_text().strip() for g in everyone}
    ok(all(said[n] == (f"左边是 {left}" if n != left else "左边就是你") for n in said), f"{up._name}'s left is {left} {said}")
    ok([g._name for g in everyone if g.locator(".td-whom[data-me]").count()] == [left], f"it stands out on {left}'s own phone")
    seat = host.evaluate(SEAT, left)
    mine = by[next(i for i, n in names.items() if n == up._name)].evaluate(SEAT, left)
    ok(mine[0] < 195, f"and that is on the left of {up._name}'s own screen ({mine[0]:.0f}, on the host's {seat[0]:.0f})")
    for g in everyone:
        fits(g, f"a card with a name on it, {g._name}'s phone")
    T.shot(up, "chairs-card")
    T.shot(by[next(i for i, n in names.items() if n == left)], "chairs-card-you")
    over(up)

    # settings has it too, for the host; the phone's back button ends it
    TD.setup(jay)
    ok(jay.locator(".set-more", has_text="排座位").count() == 0, "a guest's settings have no seats to arrange")
    TD.close(jay)
    TD.more(host, "排座位")
    ok(T.until(lambda: host.locator(".td-table[data-seating]").count() == 1, 3000), "排座位 in the host's settings starts it")
    host.wait_for_timeout(500)
    host.go_back()
    ok(T.until(lambda: host.locator(".td-table[data-seating]").count() == 0 and host.locator(".td-table").count() == 1, 3000), "the phone's back button ends it, and the game is still there")
    host.wait_for_timeout(500)  # (taps do nothing for 0.4 s after a change)

    # somebody spins while the host is arranging: the game goes on
    if by[T.view(host)["spinner"]] is host:
        over(turn("truth"))
    if by[T.view(host)["spinner"]] is not host:
        TD.more(host, "排座位")
        host.wait_for_timeout(500)
        turn("truth")
        ok(host.locator(".td-table[data-seating]").count() == 0, "somebody spun it: arranging is over")
        over(by[T.view(host)["chosen"]])

    # someone new: where they sit is anybody's guess, so their own phone asks them (报数: online/table/Count.tsx)
    new = T.phone(browser, "Zoe")
    new.goto(BASE + f"/t/{code}", wait_until="networkidle")
    new.wait_for_timeout(250)
    new.locator(".join-card input").fill("Zoe")
    new.locator(".join-card button[type=submit]").click()
    everyone.append(new)
    ok(T.until(lambda: all(len(TD.seats(g)) == 5 for g in everyone + [tv]), 9000), "Zoe sits down in the middle of it")
    by[T.me(new)], names[T.me(new)] = new, "Zoe"
    host.wait_for_timeout(800)
    at_the_bottom("with one more")
    ok(not T.room(host).get("placed") and T.until(lambda: new.locator(".rgq.is-late").count() == 1, 4000), "she is asked on her own phone, whom she has on her left")
    ok(host.locator(".td-ask-seats").count() == 0 and not any(g.locator(".count-layer").count() for g in everyone if g is not new), "and nobody else is asked anything")
    before = TD.seats(host)
    new.locator(".rgq.is-late .rgq-one", has_text="Kevin").click()
    want = before[:-1]
    want.insert(want.index("Kevin"), "Zoe")
    ok(T.until(lambda: T.room(mia).get("placed") is True and all(TD.seats(g) == want for g in everyone + [tv]), 5000), f"and sits there on every screen, with Kevin on her left {TD.seats(tv)}")
    up = left_card("给左边的人扇扇风")
    for g in everyone:
        landed(g)
    left = want[(want.index(up._name) + 1) % 5]
    said = {g._name: g.locator(".td-whom").inner_text().strip() for g in everyone}
    ok(all(said[n] == (f"左边是 {left}" if n != left else "左边就是你") for n in said), f"from then on a card names the right one again: {up._name}'s left is {left} {said}")
    over(up)
    kevin.reload(wait_until="networkidle")
    ready(kevin)
    kevin.wait_for_timeout(700)
    at_the_bottom("after a reload")
    points("after a reload")
    errs = [(g._name, e) for g in everyone + [tv] for e in g._errs if "favicon" not in e and "WebSocket" not in e and "vibrate" not in e]
    ok(not errs, f"no page errors {errs[:3]}")
    T.phone = plain


# who shows a 公仔 of their own: made-up ones (tests/fixtures/seats), put on the seats as they come from the table.
# Lee's picture never comes
TOYS = {"Steve": "utoytoytoy2", "Mia": "utoytoytoy3", "Jay": "utoytoytoy1", "Lee": "ulostlostlost"}
SEATED = 2_000_001


def in_toys(pg):
    """This page's table, with the made-up 公仔 sitting at it."""

    def line(ws):
        server = ws.connect_to_server()

        def back(said):
            if isinstance(said, str) and said.startswith("{"):
                it = json.loads(said)
                for s in it.get("room", {}).get("seats", []) if it.get("t") == "room" else []:
                    if s["name"] in TOYS:
                        s.update(uid=TOYS[s["name"]], fg=SEATED, av=1)
                said = json.dumps(it)
            ws.send(said)

        server.on_message(back)
        ws.on_message(lambda said: server.send(said))

    def drawn(route):
        uid = re.search(r"/figure/(\w+)/", route.request.url).group(1)
        at = os.path.join(os.path.dirname(__file__), "..", "tests", "fixtures", "seats", uid + ".jpg")
        cors = {"Access-Control-Allow-Origin": "*"}
        route.fulfill(path=at, headers=cors) if os.path.exists(at) else route.fulfill(status=404, body="", headers=cors)

    pg.route_web_socket(re.compile(r"^wss?://[^/]*:87\d\d/"), line)
    pg.route(re.compile(r"/api/figure/\w+/seat"), drawn)
    return pg


# every seat: the mood a 公仔 is in (None: a dumpling sits there), and where its bottle is from there
MOODS = """() => Object.fromEntries([...document.querySelectorAll('.td-seat')].map((e) => [e.querySelector('.td-seat-name').textContent, e.querySelector('.td-toy[data-here] canvas')?.dataset.mood ?? null]))"""
PAINTED = """(sel) => [...document.querySelectorAll(sel)].map((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 200; return +(n / (d.length / 4)).toFixed(2); })"""


def toys(browser):
    """Online: whoever shows a 公仔 of their own is at the bottle as it, and it plays along as the dumplings do."""
    plain = T.phone
    T.phone = lambda *a, **k: in_toys(plain(*a, **k))
    names = ["Steve", "Mia", "Jay", "Kevin", "Lee"]
    host, guests, code = T.seat_table(browser, names)
    everyone = [host] + guests
    mia = guests[0]
    tv = in_toys(browser.new_context(viewport={"width": 1366, "height": 768}).new_page())
    tv._errs, tv._name = [], "tv"
    tv.on("pageerror", lambda e: tv._errs.append(str(e)))
    tv.goto(BASE + f"/tv/{code}", wait_until="networkidle")
    T.start_game(host, everyone, "truth")
    for g in everyone + [tv]:
        ready(g)
    by = {T.me(g): g for g in everyone}
    dolls = {"Steve", "Mia", "Jay"}

    def moods(g):
        return g.evaluate(MOODS)

    ok(T.until(lambda: all({n for n, m in moods(g).items() if m} == dolls for g in everyone + [tv]), 9000), f"their own 公仔 sit at the bottle on every screen, dumplings for the rest and for one that never comes {moods(tv)}")
    full = [n for g in everyone + [tv] for n in g.evaluate(PAINTED, ".td-seat .td-toy canvas")]
    ok(len(full) == 18 and min(full) > 0.1, f"and each is drawn {min(full)}")
    ok(all(g.locator(".td-seat .td-toy > img").count() == 1 for g in everyone + [tv]), "the host's with the crown on")
    # (the bottle lies towards somebody: every 公仔 has its head turned that way)
    host.wait_for_timeout(600)
    for g in (host, guests[2], tv):
        a = math.radians(bottle_angle(g))
        mouth = (math.sin(a) * 0.8, -math.cos(a) * 0.8)
        at = dict(zip(TD.seats(g), TD.seat_angles(g)))
        said = moods(g)
        off = {}
        for n in dolls:
            r = math.radians(at[n])
            dx, dy = mouth[0] - math.sin(r), mouth[1] + math.cos(r)
            want = ("left" if dx < 0 else "right") if abs(dx) > abs(dy) * 0.6 else ("down" if dy > 0 else "idle")
            if said[n] != want:
                off[n] = (said[n], want)
        ok(not off, f"{g._name}: they look at the bottle {said} {off or ''}")
    for g in everyone:
        fits(g, f"公仔 at the bottle, {g._name}'s phone")
    for g, w, h in ((guests[2], 320, 568), (guests[1], 740, 340)):
        g.set_viewport_size({"width": w, "height": h})
        g.wait_for_timeout(700)
        fits(g, f"...at {w}x{h}")
        T.shot(g, f"toys-ring-{w}")
        g.set_viewport_size({"width": 390, "height": 844})
        g.wait_for_timeout(500)
    T.shot(host, "toys-ring")
    tv.screenshot(path=os.path.join(OUT, "toys-tv.png"))

    def turn(want):
        while True:
            spinner = by[T.view(host)["spinner"]]
            T.until(lambda: dock(spinner).last.is_enabled(), 9000)
            TD.spin(spinner)
            T.until(lambda: (T.view(host) or {}).get("phase") == "choose", 9000)
            up = by[T.view(host)["chosen"]]
            T.until(lambda: TD.may_pick(up), 20000)
            up.wait_for_timeout(1300)  # (the cork has been, and they're over it)
            if want(up):
                return up
            pick(up, "truth")
            over(up)

    def over(up):
        up.wait_for_timeout(450)
        TD.done(up)
        T.until(lambda: all((T.view(g) or {}).get("phase") == "spin" for g in everyone), 9000)
        host.wait_for_timeout(500)

    up = turn(lambda g: g._name in dolls)
    said = moods(tv)
    ok(said[up._name] == "wow" and all(said[n] == "cheer" for n in dolls - {up._name}), f"it's {up._name}: hands up there, and the other 公仔 cheer {said}")
    ok(all(g.locator(".td-who .td-toy[data-here] canvas[data-mood=wow]").count() == 1 for g in everyone), "over the two cards it's their own 公仔 too")
    T.shot(up, "toys-pick")
    pick(up, "truth")
    for g in everyone:
        landed(g)
        fits(g, f"a 公仔 on the card's edge, {g._name}'s phone")
    T.shot(up, "toys-card")
    # the picture: friends see whose it was, strangers a dumpling in their color
    up.locator(".td-keep").click()
    im = picture(up)
    im.save(os.path.join(OUT, "toys-friends.png"))
    ok(code_on(im) in (LINK, None), "the picture for friends still leads to the game")
    up.locator(".td-shot .seg button").nth(1).click()
    up.wait_for_timeout(120)
    public = picture(up)
    public.save(os.path.join(OUT, "toys-public.png"))
    color = up.evaluate("() => getComputedStyle(document.querySelector('.td-seat[data-me]')).getPropertyValue('--dp').trim()")
    rgb = tuple(int(color[i:i + 2], 16) for i in (1, 3, 5))
    there = (150, 60, 400, 240)
    ok(has(public, rgb, there, 60) > has(im, rgb, there, 60) + 0.1, f"for strangers it's a dumpling, not their 公仔 ({has(public, rgb, there, 60):.2f} of it in their color, {has(im, rgb, there, 60):.2f} for friends)")
    up.keyboard.press("Escape")
    up.wait_for_timeout(500)
    over(up)

    # a whisper: everyone there to choose from, as they sit
    up = turn(lambda g: True)
    up.locator(".td-dock button", has_text="悄悄话").click()
    T.until(lambda: (T.view(up) or {}).get("kind") == "secret")
    landed(up)
    hold_to_read(up)
    dock(up).last.click()
    up.wait_for_timeout(550)
    ok(up.locator(".whisper-chip .td-toy[data-here]").count() == 3, "whom did you name: the same people to choose from")
    fits(up, "公仔 to choose from")
    T.shot(up, "toys-names")
    up.locator(".whisper-chip", has_text="Mia").click()
    ok(all(T.until(lambda g=g: g.locator(".td-coin .td-toy canvas").count() == 1, 6000) for g in everyone), "and the one they named")
    T.shot(up, "toys-named")
    # someone's phone goes: theirs falls asleep
    mia.context.close()
    everyone.remove(mia)
    ok(T.until(lambda: all(moods(g)["Mia"] == "sleep" for g in everyone + [tv]), 60000), "a phone that has gone: its 公仔 sleeps")
    errs = [(g._name, e) for g in everyone + [tv] for e in g._errs if "favicon" not in e and "WebSocket" not in e and "vibrate" not in e and "404" not in e]
    ok(not errs, f"no page errors {errs[:3]}")
    T.phone = plain


def whisper_small(browser):
    """A whisper on a small phone and on its side: reading it, fifteen names and the coin, all in sight."""
    many = [{"id": f"p{i}", "name": n} for i, n in enumerate(NAMES + ["阿杰", "Mia", "小红", "Kevin", "大壮", "Lily", "佳佳", "Tom", "晓雯", "Zoe"])]
    for lang, w, h in (("zh", 320, 568), ("en", 844, 390)):
        ctx, pg = phone(browser, lang, w, h, many)
        open_single(pg)
        spin(pg)
        dock(pg).nth(0).click()
        landed(pg)
        fits(pg, f"{lang} {w}x{h}, a whisper covered")
        ok(len(hold_to_read(pg, f"whisper-{lang}-{w}x{h}-read")) > 4, f"{lang} {w}x{h}: held, it reads")
        dock(pg).last.click()
        pg.wait_for_timeout(400)
        ok(pg.locator(".whisper-chip").count() == 15, f"{lang} {w}x{h}: fifteen names")
        shot(pg, f"whisper-{lang}-{w}x{h}-names")
        pg.locator(".whisper-chip").first.click()
        pg.wait_for_timeout(2300)
        fits(pg, f"{lang} {w}x{h}, the coin")
        shot(pg, f"whisper-{lang}-{w}x{h}-coin")
        ok(not pg._errs, f"{lang} {w}x{h}: no page errors {pg._errs[:3]}")
        ctx.close()


EVERY = """async (lang) => {
  const { TRUTHS, DARES, SECRETS } = await import('/src/data/truthDare.ts');
  const { FESTIVE } = await import('/src/data/truthFestive.ts');
  const p = document.querySelector('.td-face .prompt-text'), box = p.parentElement, card = p.closest('.td-face'), out = [];
  for (const c of [...TRUTHS, ...DARES, ...SECRETS, ...FESTIVE.truth, ...FESTIVE.dare, ...FESTIVE.secret]) {
    // (a feast's card has its lights over the words, and a little less room for them)
    if (c.season) card.dataset.fest = c.season; else delete card.dataset.fest;
    p.firstChild.data = c[lang];
    await new Promise((r) => requestAnimationFrame(() => (c.season ? requestAnimationFrame(r) : r())));
    const node = p.firstChild, t = node.data, size = parseFloat(getComputedStyle(p).fontSize), at = document.createRange();
    let last = null, lines = 1, bad = '';
    for (let i = 0; i < t.length; i++) {
      if (/[\\s\\u200b\\u2060]/.test(t[i])) continue;
      at.setStart(node, i); at.setEnd(node, i + 1);
      const b = at.getClientRects()[0];
      if (last !== null && b.top - last > size * 0.6) {
        lines++;
        if (!(/[\\s\\u200b\\-、，。！？；：”」）》…]/.test(t.slice(0, i).replace(/\\u2060/g, '').slice(-1)) || /[“「（《]/.test(t[i])) || /[，。！？；：、”」）]/.test(t[i])) bad = t.slice(Math.max(0, i - 4), i) + '|' + t.slice(i, i + 4);
      }
      last = b.top;
    }
    const a = box.getBoundingClientRect(), q = p.getBoundingClientRect();
    out.push({ t: c[lang], size, lines, bad, over: Math.max(a.top - q.top, q.bottom - a.bottom, a.left - q.left, q.right - a.right) });
  }
  return out;
}"""


def cards(browser):
    """Every card there is, in a real card on three phones: inside it, big enough to read, no word cut at the end of a line."""
    for lang in ("zh", "en"):
        for w, h in ((390, 664), (320, 568), (568, 320)):
            ctx, pg = phone(browser, lang, w, h)
            open_single(pg)
            ready(pg)
            # (an everyday card to put them all on: the first of a pile comes from somewhere)
            for _ in range(4):
                spin(pg)
                pick(pg, "truth")
                if not pg.locator(".td-airmail").count():
                    break
                dock(pg).last.click()
                pg.wait_for_timeout(700)
            r = pg.evaluate(EVERY, lang)
            sizes = sorted(x["size"] for x in r)
            cut = [x["bad"] for x in r if x["bad"]]
            over = [x["t"][:16] for x in r if x["over"] > 1.5]
            ok(not cut, f"{lang} {w}x{h}: {len(r)} cards, no word cut in two {cut[:4]}")
            ok(not over, f"{lang} {w}x{h}: every one inside its card {over[:3]}")
            ok(sizes[0] >= 14, f"{lang} {w}x{h}: set from {sizes[0]:.0f} to {sizes[-1]:.0f}px, half at {sizes[len(sizes) // 2]:.0f} or more")
            ctx.close()


# ---------- from around the world ----------
# the longest of each sort of world card in this language: a question, a dare with everything under it, one with less, one with nothing
LONGEST = """async (lang) => {
  const { WORLD } = await import('/src/data/truthFestive.ts');
  const { saysNo } = await import('/src/data/truthDare.ts');
  const { durationOf } = await import('/src/lib/duration.ts');
  const best = {};
  for (const kind of ['truth', 'dare']) for (const card of WORLD[kind]) {
    const sort = kind === 'truth' ? kind : [/左边|右边|对面|旁边/.test(card.zh) && 'whom', saysNo(card.zh) && 'note', durationOf(card) && 'fuse'].filter(Boolean).join('+') || 'bare';
    const long = card[lang].length + card.from.why[lang].length;
    if (!best[sort] || long > best[sort].long) best[sort] = { long, kind, card };
  }
  return best;
}"""
FROM = r"""() => {
  const face = document.querySelector('.td-face'), block = face?.querySelector('.td-from'), line = face?.querySelector('.td-from-line'), at = block ?? line;
  if (!at) return null;
  const flag = at.querySelector('img');
  return { folded: !!line, place: at.querySelector('b').textContent, why: block?.querySelector('.td-from-why').textContent ?? null, flag: flag.complete && flag.naturalWidth > 0, code: flag.src.match(/([\w-]+)\.svg/)?.[1], stripes: !!face.querySelector('.td-airmail'),
           size: parseFloat(getComputedStyle(face.querySelector('.prompt-text')).fontSize), small: block ? parseFloat(getComputedStyle(block.querySelector('.td-from-why')).fontSize) : 99 };
}"""


def saved_card(kind, card):
    """A one-phone game with this card on the table, as the phone keeps it (Resume.tsx)."""
    data = {"heat": card["heat"], "phase": "card", "kind": kind, "prompt": card, "chosen": 1, "last": "p1", "picked": {"p1": 1}}
    return {"changle.game.truth": json.dumps({"v": 1, "at": int(time.time() * 1000), "table": "|".join(f"{p['id']}:{p['name']}" for p in PLAYERS), "dots": {}, "data": data}),
            "changle.truth.seats.v1": json.dumps({"order": [p["id"] for p in PLAYERS], "at": int(time.time() * 1000)}), "changle.truth.grown": "1"}


def world(browser):
    """Cards from around the world: the flag, the country and the custom over the words, on phones, the big screen and the scoreboard."""
    for lang in ("zh", "en"):
        ctx, pg = phone(browser, lang)
        open_single(pg)
        got, flown = [], set()
        for i in range(9):
            kind = "truth" if i % 2 else "dare"
            spin(pg)
            pick(pg, kind)
            pg.wait_for_timeout(700)
            f = pg.evaluate(FROM)
            ok(bool(f) == bool(pg.locator(".td-airmail").count()), f"{lang}: stripes round a card from elsewhere, and no other")
            got.append((kind, bool(f)))
            if f:
                flown.add(f["code"])
                ok(f["flag"] and f["place"] and f["why"] and not f["folded"], f"{lang} {kind}: {f['place']}, its flag and what people do there ({f['why'][:24]})")
            fits(pg, f"{lang}, card {i + 1}")
            if i == 0:
                shot(pg, f"world-{lang}")
            # (the last one from elsewhere: after a reload the clock is today's again, and today may be a feast)
            if i == 8:
                before = (card_text(pg), (f or {}).get("place"))
                pg.reload(wait_until="networkidle")
                pg.get_by_role("button", name=re.compile("继续|Pick it up")).first.click()
                pg.wait_for_selector(".td-cardbox", timeout=20000)
                pg.wait_for_timeout(500)
                ok((card_text(pg), (pg.evaluate(FROM) or {}).get("place")) == before, f"{lang}: picked up again, the same card from the same place")
            TD.done(pg)
            pg.wait_for_timeout(700)
        # (the third dare brings a piece of another game, so the next one from elsewhere is the fifth)
        ok([x for k, x in got if k == "truth"] == [True, False, False, True] and [x for k, x in got if k == "dare"] == [True, False, False, False, True], f"{lang}: the first truth and the first dare, then one in three ({got})")
        # and where they've been, on the scoreboard
        pg.locator(".td-end").click()
        T.until(lambda: pg.locator(".tf-over").count(), 6000)
        for _ in range(16):
            if pg.locator(".tf-board").count():
                break
            pg.mouse.click(195, 420)
            pg.wait_for_timeout(500)
        flown.discard("online")  # (what went round the internet has a stamp, and no country)
        lands = {code.split("-")[0] for code in flown}  # (Scotland's flag is its own, its country is the UK)
        ok(str(len(lands)) in pg.locator(".td-been").inner_text() and pg.locator(".td-been img").count() == len(flown), f"{lang}: the scoreboard says {len(lands)} ({pg.locator('.td-been').inner_text()!r}, {sorted(flown)})")
        shot(pg, f"world-{lang}-board")
        ok(not pg._errs, f"{lang}: no page errors {pg._errs[:3]}")
        ctx.close()
    # the longest there are, where there's least room
    for lang in ("zh", "en"):
        for w, h in ((390, 664), (360, 560), (320, 480), (667, 331)):
            folds = 0
            ctx, pg = phone(browser, lang, w, h)
            pg.goto(BASE, wait_until="networkidle")
            worst = pg.evaluate(LONGEST, lang)
            ctx.close()
            for sort, x in worst.items():
                ctx, pg = phone(browser, lang, w, h, storage=saved_card(x["kind"], x["card"]))
                pg.goto(f"{BASE}/g/truth-or-dare/play", wait_until="networkidle")
                pg.get_by_role("button", name=re.compile("继续|Pick it up")).first.click()
                pg.wait_for_selector(".td-cardbox", timeout=20000)
                pg.wait_for_timeout(900)
                at, f = f"{lang} {w}x{h}, {x['card']['from']['name'][lang]} ({sort})", pg.evaluate(FROM)
                ok(f and f["flag"] and f["place"] == x["card"]["from"]["place"][lang] and f["size"] >= 12 and f["small"] >= 12, f"{at}: {f}")
                fits(pg, at)
                if f["folded"]:
                    folds += 1
                    line = pg.locator(".td-from-line")
                    line.click()
                    more = pg.locator(".td-from-more")
                    ok(x["card"]["from"]["why"][lang] in more.inner_text() and line.get_attribute("aria-expanded") == "true"
                       and more.evaluate("e => { const r = e.getBoundingClientRect(), c = e.closest('.td-face').getBoundingClientRect(); return e.scrollWidth <= e.clientWidth + 1 && r.bottom <= c.bottom && r.right <= c.right; }"), f"{at}: what they do there is a tap away, all of it")
                    line.click()
                    ok(more.count() == 0, f"{at}: and away again")
                shot(pg, f"world-{lang}-{w}x{h}-{sort}")
                ok(not pg._errs, f"{at}: no page errors {pg._errs[:2]}")
                ctx.close()
            ok(folds < len(worst) if w >= 360 else True, f"{lang} {w}x{h}: {folds} of {len(worst)} of the longest have the country in the card's head")
    # online: every phone and the big screen, and a whisper's country is as secret as the whisper
    host, guests, code = T.seat_table(browser, ["小明", "Ann", "Ben"])
    everyone = [host] + guests
    tv = browser.new_context(viewport={"width": 1600, "height": 900}).new_page()
    tv._errs = []
    tv.on("pageerror", lambda e: tv._errs.append(str(e)))
    tv.goto(BASE + f"/tv/{code}", wait_until="networkidle")
    T.start_game(host, everyone, "truth")
    for x in everyone + [tv]:
        ready(x)
    by = {T.me(x): x for x in everyone}

    def turn(kind):
        spinner = by[T.view(host)["spinner"]]
        T.until(lambda: dock(spinner).last.is_enabled(), 9000)
        TD.spin(spinner)
        T.until(lambda: T.view(host)["phase"] == "choose", 20000)
        up = by[T.view(host)["chosen"]]
        T.until(lambda: TD.may_pick(up), 20000)
        dock(up).nth(0).click() if kind == "secret" else pick(up, kind)
        T.until(lambda: T.view(host)["phase"] == "card", 6000)
        up.wait_for_timeout(1500)
        return up

    seen = False
    for _ in range(5):
        up = turn("truth")
        seen = bool(up.evaluate(FROM))
        if seen:
            others = [x.evaluate(FROM) for x in everyone]
            ok(all(o and o["place"] and o["flag"] for o in others), f"online: every phone says where it's from ({[o and o['place'] for o in others]})")
            t = tv.evaluate(FROM)
            ok(bool(t) and t["flag"] and not t["folded"] and tv.locator(".tvtd-word .td-from-name small").count() == 1, f"and the big screen, the country in both languages ({t})")
            shot(tv, "world-tv")
        TD.done(up)
        T.until(lambda: T.view(host)["phase"] == "spin", 9000)
        host.wait_for_timeout(500)
        if seen:
            break
    ok(seen, "one came up within five")
    # every phone remembers what it has met, for the next evening (shared/truthMet.ts); a whisper only whoever read it
    met = lambda x: x.evaluate("() => JSON.parse(localStorage.getItem('changle.truth.met.v2') ?? '{}')")
    ok(bool(met(host).get("truth")) and all(met(x).get("truth") == met(host)["truth"] for x in everyone), f"every phone remembers the cards that were shown ({met(host)})")
    seen = False
    for _ in range(6):
        up = turn("secret")
        seen = up.locator(".td-hush-words .td-from").count() == 1
        if seen:
            rest = [x for x in everyone if x is not up] + [tv]
            ok(not any(x.locator(".td-from, .td-from-line, .td-airmail").count() for x in rest) and not up.locator(".td-airmail").count() and not any((T.view(x) or {}).get("from") for x in everyone if x is not up), "a whisper from elsewhere: nobody else hears where from")
            held = hold_to_read(up, "world-whisper")
            ok(len(held) > 4, f"held, it reads ({held[:16]})")
            ok(bool(met(up).get("secret")) and len({met(x).get("secret") for x in everyone}) > 1, "and only that phone remembers it")
            break
        dock(up).first.click()  # (the penalty: on to the next)
        T.until(lambda: T.view(host)["phase"] == "spin", 9000)
        T.clear_stamps(everyone)
    ok(seen, "a whisper from elsewhere came up within six")
    for x in everyone + [tv]:
        errs = [e for e in getattr(x, "_errs", []) if "Content Security" not in e]
        ok(not errs, f"online: no page errors {errs[:2]}")
        x.context.close()


# ---------- Christmas, New Year's, Lunar New Year ----------
FEASTS = {"xmas": ("圣诞", "Christmas"), "nye": ("跨年", "New Year"), "cny": ("过年", "Lunar New Year")}


# ---------------------------------------------------------------- 串场: a dare that brings a piece of another game

# 一起跳's page as the one it's in knows it (games/party-server/src/client/act-link.ts), and what it was asked. (With the
# party's Worker on 8793 behind Vite the real one can be looked at; a round of this shouldn't take a whole dance.)
ACT = """<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0;background:#702;color:#fff;font:40px sans-serif"><script>
  window.asked = []; let step = '';
  window.to = (s) => { step = s; document.body.dataset.step = s; parent.partyAct.at(s); };
  window.partyActPage = {
    go: () => { if (step !== 'wait') return; asked.push({ what: 'go', ...parent.partyAct.ask() }); to('title'); to('learn'); },
    skip: () => { asked.push({ what: 'skip' }); to('cue'); to('dance'); },
    stop: () => { if (!['', 'wait', 'over', 'gone'].includes(step)) to('gone'); },
    speak: () => {},
  };
  to('wait'); if (parent.partyAct.on()) partyActPage.go();
</script>"""
DANCE, FREEZE = 3000, 3018


def only(place, kind="dare"):
    """What a phone has met, when that's every dare (or truth, or whisper) but this one: a table is dealt it first."""
    js = ("import { packMet } from './src/shared/truthMet'; import { placesOf } from './src/data/truthFestive';"
          f"const all = new Set([1, 2, 3].flatMap((h) => ['xmas', 'nye', 'cny'].flatMap((s) => placesOf('{kind}', h as 1, s as 'nye'))));"
          f"all.delete({place}); console.log(packMet(all));")
    return subprocess.run(["npx", "tsx", "-e", js], capture_output=True, text=True, cwd=os.path.join(os.path.dirname(__file__), "..")).stdout.strip()


def guests(browser):
    def frame(pg):
        return next((f for f in pg.frames if "/party/act" in f.url), None)

    def asked(pg):
        f = frame(pg)
        try:
            return [a["what"] for a in f.evaluate("() => window.asked ?? []")] if f else None
        except Exception:
            # (a frame that has been changed for a new one: Playwright hears of it only while it waits)
            pg.wait_for_timeout(60)
            return None

    def on(pg):
        return pg.locator(".tg-stage[data-on]").count() == 1

    def button(pg, name):
        return pg.locator(".td-dock").get_by_role("button", name=name)

    def table(place, big, lies=False):
        """`big`: with a TV. `lies`: the last of four phones lies on its side as the big screen (tv/Watch.tsx) instead."""
        host, others, code = T.seat_table(browser, ["小明", "Ann", "Ben"] + (["Lu"] if lies else []))
        phone_tv = others.pop() if lies else None
        if phone_tv:
            phone_tv.set_viewport_size({"width": 844, "height": 390})
            phone_tv.locator(".table-btn").click()
            phone_tv.locator(".ts-tv", has_text="投到电视").click()
            phone_tv.locator(".cast-phone", has_text="我的手机").click()
            T.until(lambda: any(s.get("watch") for s in T.room(host)["seats"]), 6000)
            phone_tv.keyboard.press("Escape")
        everyone = [host] + others
        met = only(place)
        host.evaluate("m => localStorage.setItem('changle.truth.met.v2', JSON.stringify({ truth: '', dare: m, secret: '' }))", met)
        tv = phone_tv
        if big:
            ctx = browser.new_context(viewport={"width": 1600, "height": 900}, locale="zh-CN")
            tv = ctx.new_page()
            tv._errs = []
            tv._name = "tv"
            tv.on("pageerror", lambda e: tv._errs.append(str(e)))
        for x in everyone + ([tv] if tv else []):
            x.context.route(re.compile(r"/party/act(\?|$)"), lambda r: r.fulfill(content_type="text/html", body=ACT))
        if big:
            tv.goto(BASE + f"/tv/{code}", wait_until="networkidle")
        T.start_game(host, everyone, "truth")
        for x in everyone + ([tv] if tv else []):
            ready(x)
        return host, everyone, tv, {T.me(x): x for x in everyone}

    def dare(host, everyone, by):
        spinner = by[T.view(host)["spinner"]]
        T.until(lambda: dock(spinner).last.is_enabled(), 9000)
        TD.spin(spinner)
        T.until(lambda: T.view(host)["phase"] == "choose", 20000)
        up = by[T.view(host)["chosen"]]
        T.until(lambda: TD.may_pick(up), 20000)
        pick(up, "dare")
        T.until(lambda: all(T.view(x)["phase"] == "card" for x in everyone), 6000)
        up.wait_for_timeout(700)
        return up, [x for x in everyone if x is not up]

    # with a big screen: a dance for everybody is on it, and every phone says so
    host, everyone, tv, by = table(DANCE, True)
    up, rest = dare(host, everyone, by)
    ok(T.view(host).get("guest") == {"game": "dance", "song": "song-gangnam-style"}, f"the dare is Gangnam Style ({T.view(host).get('guest')})")
    ok(all(x.locator(".td-guest, .td-guest-line").count() == 1 for x in everyone) and tv.locator(".td-guest").count() == 1, "its stage is on every phone's card and the big screen's")
    ok(all(button(x, "开始跳").count() == 0 for x in rest), "only whoever was picked starts it")
    ok(T.until(lambda: asked(tv) == [], 9000), "the dance waits behind the card on the big screen")
    shot(tv, "guest-tv-card")
    button(up, "开始跳").click()
    ok(T.until(lambda: on(tv) and asked(tv) == ["go"], 6000), f"started: it's on the big screen ({asked(tv)})")
    said = frame(tv).evaluate("() => window.asked[0]")
    ok([w["name"] for w in said["who"]][0] == up._name and len(said["who"]) == 3 and said["by"] == f"{up._name} 的大冒险", f"everybody's on its stage, whoever was picked first ({[w['name'] for w in said['who']]}, {said.get('by')})")
    ok(T.until(lambda: all("电视还没有声音" in x.locator(".td-guest-foot").inner_text() for x in everyone), 4000), "nobody has clicked the TV yet: the phones say it can't be heard")
    tv.mouse.click(800, 450)
    ok(T.until(lambda: all("看电视" in x.locator(".td-guest-foot").inner_text() for x in everyone), 6000) and not any(on(x) for x in everyone), "clicked: they send everybody to the TV, and show nothing themselves")
    shot(up, "guest-tv-phone")
    ok(all(button(x, "会了，直接跳").count() == 1 for x in (up, host)), "whoever was picked and the host can skip the lesson")
    button(host, "会了，直接跳").click()
    ok(T.until(lambda: asked(tv) == ["go", "skip"], 6000), f"the host skips it: on with the dance ({asked(tv)})")
    ok(T.until(lambda: all(button(x, "会了，直接跳").count() == 0 for x in everyone), 6000), "and nobody is asked to again")
    up.locator(".td-guest-foot button", has_text="用我的手机放").click()
    ok(T.until(lambda: on(up) and not on(tv) and asked(up) == ["go"], 9000), f"nobody can see the TV: onto the phone it goes ({asked(up)})")
    ok(all("看" in x.locator(".td-guest-foot").inner_text() and "手机" in x.locator(".td-guest-foot").inner_text() for x in rest), "and the others look at that phone")
    frame(up).evaluate("() => { to('dance'); to('over'); to('gone'); }")
    ok(T.until(lambda: all("跳完了" in x.locator(".td-guest-foot").inner_text() for x in everyone) and not on(up), 6000), "it's over: every phone has the card again")
    # once more, and the phone is opened again in the middle of it: the card, not a dance that isn't there
    ok(T.until(lambda: asked(tv) == [], 6000), "a page that hasn't been used waits on the big screen for the next time")
    up.locator(".td-guest-foot button", has_text="再来一遍").click()
    ok(T.until(lambda: on(tv), 6000), "再来一遍: on the big screen again, where it belongs")
    up.locator(".td-guest-foot button", has_text="用我的手机放").click()
    ok(T.until(lambda: on(up), 6000), "and over to the phone")
    up.reload(wait_until="networkidle")
    ok(T.until(lambda: not T.view(host).get("show") and button(up, "做到了").count() == 1 and not on(up), 15000), "a phone opened again in the middle of it has the card, and nothing is stuck")
    up.wait_for_timeout(500)
    who = T.view(host)["chosen"]
    TD.done(up)
    ok(T.until(lambda: T.view(host)["phase"] == "spin" and T.view(host)["spinner"] == who and T.view(host)["tally"][who]["d"] == 1, 6000), "done: it counts as a dare, and they spin next")

    # between two spins the host can have one for the whole table
    host.wait_for_timeout(900)
    TD.setup(host)
    host.locator(".set-more", has_text="全桌来一段").click()
    host.locator(".tg-tile", has_text="科目三").click()
    host.wait_for_timeout(300)
    host.locator(".tg-list-go button").click()
    ok(T.until(lambda: on(tv) and asked(tv) == ["go"], 9000), f"全桌来一段: on the big screen ({asked(tv)})")
    said = frame(tv).evaluate("() => window.asked[0]")
    ok(said["dance"] == "song-yi-xiao-jiang-hu" and not said.get("by"), f"the one the host picked, and nobody's dare ({said['dance']}, {said.get('by')})")
    shot(tv, "guest-tv-break")
    ok(all(not dock(x).last.is_enabled() or "转" not in dock(x).last.inner_text() for x in everyone if dock(x).count()), "the bottle waits meanwhile")
    button(host, "不跳了").click()
    spinner = by[T.view(host)["spinner"]]
    ok(T.until(lambda: not on(tv) and dock(spinner).last.is_enabled() and "转" in dock(spinner).last.inner_text(), 9000), "stopped: the bottle is there again, for the one who was to spin it")
    for x in everyone + [tv]:
        ok(not x._errs, f"guests: no page errors {x._errs[:2]}")
        x.context.close()

    # a phone that is the big screen: the dance takes all of it, laid out as on any phone, and not the TV's picture made small
    host, everyone, tv, by = table(DANCE, False, lies=True)
    up, rest = dare(host, everyone, by)
    ok(T.until(lambda: asked(tv) == [], 9000), "a phone that is the big screen: the dance waits on it")
    button(up, "开始跳").click()
    ok(T.until(lambda: on(tv) and asked(tv) == ["go"], 6000), f"started from another phone ({asked(tv)})")
    box = tv.locator(".tg-frame").bounding_box()
    ok("?tv" not in frame(tv).url and [round(box[k]) for k in ("x", "y", "width", "height")] == [0, 0, 844, 390], f"over all of it, as on a phone ({frame(tv).url[-12:]}, {box})")
    ok(not any(on(x) for x in everyone), "and on no other phone")
    shot(tv, "guest-phone-tv")
    frame(tv).evaluate("() => partyActPage.stop()")
    ok(T.until(lambda: not on(tv) and button(up, "做到了").count() == 1, 6000), "stopped on that phone: the card is there again for everybody")
    for x in everyone + [tv]:
        ok(not x._errs, f"guests, a phone as the TV: no page errors {x._errs[:2]}")
        x.context.close()

    # no big screen: on the phone of whoever was picked
    host, everyone, tv, by = table(FREEZE, False)
    up, rest = dare(host, everyone, by)
    ok((T.view(host).get("guest") or {}).get("game") == "freeze", f"the dare is 木头人 ({T.view(host).get('guest')})")
    button(up, "放音乐").click()
    ok(T.until(lambda: on(up) and up.locator(".tg-club").count() == 1, 15000), "no big screen: the club is on their phone")
    ok(all(up._name in x.locator(".td-guest-foot").inner_text() and not on(x) for x in rest), f"the others are told whose to look at ({rest[0].locator('.td-guest-foot').inner_text()!r})")
    shot(up, "guest-freeze")
    up.locator(".tg-quit").click()
    ok(T.until(lambda: not on(up) and button(up, "做到了").count() == 1, 6000), "stopped, and the card is there again")
    if host is not up:
        ok(button(host, "跳过").count() + host.locator(".td-dock", has_text="跳过").count() > 0, "the host can still pass over it")
    up.wait_for_timeout(500)
    TD.done(up)
    ok(T.until(lambda: T.view(host)["phase"] == "spin", 6000), "and on with the bottle")
    for x in everyone:
        ok(not x._errs, f"guests, no big screen: no page errors {x._errs[:2]}")
        x.context.close()


DRAW, SCENE = 3056, 3063
SONGS = {"solo": 3094, "duel": 3095}


def lent_table(browser, place, big):
    """three phones (and a TV), and that dare on the table: its host, everyone, the TV, who is who, whoever was picked, and the others"""
    host, others, code = T.seat_table(browser, ["小明", "Ann", "Ben"])
    everyone = [host] + others
    host.evaluate("m => localStorage.setItem('changle.truth.met.v2', JSON.stringify({ truth: '', dare: m, secret: '' }))", only(place))
    tv = None
    if big:
        tv = browser.new_context(viewport={"width": 1600, "height": 900}, locale="zh-CN").new_page()
        tv._errs = []
        tv._name = "tv"
        tv.on("pageerror", lambda e: tv._errs.append(str(e)))
        tv.goto(BASE + f"/tv/{code}", wait_until="networkidle")
    T.start_game(host, everyone, "truth")
    for x in everyone + ([tv] if tv else []):
        ready(x)
    by = {T.me(x): x for x in everyone}
    spinner = by[T.view(host)["spinner"]]
    T.until(lambda: dock(spinner).last.is_enabled(), 9000)
    TD.spin(spinner)
    T.until(lambda: T.view(host)["phase"] == "choose", 20000)
    up = by[T.view(host)["chosen"]]
    T.until(lambda: TD.may_pick(up), 20000)
    pick(up, "dare")
    T.until(lambda: all(T.view(x)["phase"] == "card" for x in everyone), 6000)
    up.wait_for_timeout(700)
    return host, everyone, tv, by, up, [x for x in everyone if x is not up]


def lent_over(everyone, tv, what):
    for x in everyone + ([tv] if tv else []):
        ok(not x._errs, f"{what}: no page errors ({x._name}: {x._errs[:2]})")
        x.context.close()


def follow(browser):
    """串场 that one phone plays and the other screens follow as it goes: a drawing (你画我猜) and a scene (戏精大赏), with a TV and without."""
    def on(pg):
        return pg.locator(".tg-stage[data-on]").count() == 1

    def button(pg, name):
        return pg.locator(".td-dock").get_by_role("button", name=name)

    def foot(pg):
        return pg.locator(".tg-foot .ui-button")

    table = lambda place, big: lent_table(browser, place, big)
    live = lambda x: ((T.view(x) or {}).get("show") or {}).get("live") or {}

    def draws(pg):
        """a cross on the board: two lines"""
        box = pg.locator(".tg-draw .dg-board").bounding_box()
        for a, b in (((0.25, 0.25), (0.75, 0.75)), ((0.75, 0.25), (0.25, 0.75))):
            pg.mouse.move(box["x"] + box["width"] * a[0], box["y"] + box["height"] * a[1])
            pg.mouse.down()
            pg.mouse.move(box["x"] + box["width"] * b[0], box["y"] + box["height"] * b[1], steps=8)
            pg.mouse.up()

    # a drawing, with a big screen: on it line by line, and the word nowhere but on the phone that draws
    for big in (True, False):
        what = "a drawing, on the TV" if big else "a drawing, no TV"
        host, everyone, tv, by, up, rest = table(DRAW, big)
        watching = [tv] if big else rest
        button(up, "开始画").click()
        ok(T.until(lambda: on(up) and up.locator(".draw-choice").count() == 3, 15000), f"{what}: three words on their own phone")
        ok(T.until(lambda: all(on(x) and f"{up._name} 在挑词" in x.locator(".tg-stage").inner_text() for x in watching), 15000), f"{what}: the other screens wait for a word")
        if big:
            ok(not any(on(x) for x in rest) and all("看电视，大声猜" in x.locator(".td-guest-foot").inner_text() for x in rest), f"{what}: the other phones send everybody to the TV")
        up.wait_for_timeout(700)
        word = re.sub(r"\s", "", up.locator(".draw-choice-word").nth(0).inner_text())
        up.locator(".draw-choice").nth(0).click()
        ok(T.until(lambda: up.locator(".tg-draw").get_attribute("data-phase") == "draw", 15000), f"{what}: 3, 2, 1, and they draw")
        ok(live(host).get("step") == "draw" and live(host).get("hint", {}).get("zh", 0) + live(host).get("hint", {}).get("latin", 0) > 0 and not any(word in json.dumps(T.view(x), ensure_ascii=False) for x in rest), f"{what}: the others know how long the word is, and not the word ({live(host)})")
        draws(up)
        # (the wall's own lines, in a dev build: party/draw/Wall.tsx. Elsewhere the last one is still being drawn until another begins)
        lines = lambda x: x.evaluate("() => window.__neon ? window.__neon.lines.length + (window.__neon.live ? 1 : 0) : null")
        ok(T.until(lambda: all(lines(x) == 2 for x in watching), 8000), f"{what}: two lines on every screen that follows ({[lines(x) for x in watching]}, {lines(up)} on their own)")
        shot((watching or [up])[0], f"follow-draw-{'tv' if big else 'phone'}")
        foot(up).nth(1).click()
        ok(T.until(lambda: live(host).get("word", {}).get("zh", "").replace(" ", "") == word or not (T.view(host) or {}).get("show"), 6000), f"{what}: somebody got it: the word is for everybody now ({live(host)})")
        ok(T.until(lambda: not (T.view(host) or {}).get("show") and T.view(host).get("shown") == "won", 20000), f"{what}: and by itself back to the card")
        ok(T.until(lambda: all("猜中了" in x.locator(".td-guest-foot").inner_text() for x in everyone) and not any(on(x) for x in everyone + watching), 8000), f"{what}: which says so on every phone")
        if big:
            # again, and the host stops it
            up.wait_for_timeout(600)
            up.locator(".td-guest-foot button", has_text="再来一遍").click()
            ok(T.until(lambda: on(tv) and on(up), 9000), f"{what}: once more")
            if host is not up:
                button(host, "不玩了").click()
            else:
                up.locator(".tg-quit").click()
            ok(T.until(lambda: not on(tv) and not on(up) and button(up, "做到了").count() == 1, 8000), f"{what}: stopped: the card on every screen")
        up.wait_for_timeout(500)
        TD.done(up)
        ok(T.until(lambda: T.view(host)["phase"] == "spin", 6000), f"{what}: on with the bottle")
        lent_over(everyone, tv, what)

    # a scene: both players' phones have the words, the TV has the stage
    what = "a scene"
    host, everyone, tv, by, up, rest = table(SCENE, True)
    button(up, "开演").click()
    ok(T.until(lambda: up.locator(".tg-act[data-step=title]").count() == 1 and tv.locator(".tg-tvact", has_text="马上开演").count() == 1, 15000), f"{what}: the curtain is down on the big screen")
    faces = up.locator(".tg-act-mates button")
    raise_it = foot(up).last
    if faces.count():
        ok(not raise_it.is_enabled() and faces.count() == 2, f"{what}: nobody has said how the table sits, so they say who has the other part")
        faces.last.click()
    up.wait_for_timeout(300)
    raise_it.click()
    ok(T.until(lambda: live(host).get("step") == "play" and live(host).get("with"), 6000), f"{what}: up goes the curtain ({live(host)})")
    mate = by[live(host)["with"]]
    third = next(x for x in rest if x is not mate)
    ok(T.until(lambda: on(mate) and not on(third), 9000), f"{what}: the other part's phone has the words too, and nobody else's")
    line = lambda x: x.locator(".tg-act-now").inner_text() if x.locator(".tg-act-now").count() else ""
    ok(T.until(lambda: "你别走" in line(up) and "你别走" in line(mate) and "你别走" in tv.locator(".tvd-sub-say").inner_text(), 6000), f"{what}: the same line on all three")
    shot(tv, "follow-scene-tv")
    shot(mate, "follow-scene-mate")
    for n in range(1, 8):
        (mate if n % 2 == 0 else up).locator(".tg-act-go .ui-button").click(force=True)
        T.until(lambda: live(host).get("line") == n, 5000)
        up.wait_for_timeout(450)
    ok(live(host).get("line") == 7 and T.until(lambda: "蘸了蒜" in line(up) and "蘸了蒜" in line(mate), 4000), f"{what}: they move it on by turns, to the last line ({live(host)})")
    mate.locator(".tg-act-go .ui-button").click(force=True)
    ok(T.until(lambda: "演完了" in tv.locator(".tg-tvact").inner_text(), 6000), f"{what}: they bow on the big screen")
    ok(T.until(lambda: not (T.view(host) or {}).get("show") and all("谁笑了" in x.locator(".td-guest-foot").inner_text() for x in everyone) and not on(tv), 15000), f"{what}: and the card asks who laughed")
    lent_over(everyone, tv, what)


def songs(browser):
    """串场, 猜歌名: that game itself on every phone and the TV for three songs, and back to the card, which says who lost."""
    preview = tone()
    real = browser.new_context

    def with_songs(**k):
        ctx = real(**k)
        ctx.route(re.compile(r"mzstatic\.com"), lambda r: r.fulfill(status=200, body=DOT, headers={"content-type": "image/png", "access-control-allow-origin": "*"}))
        ctx.route(re.compile(r"//itunes\.apple\.com"), lambda r: r.fulfill(status=200, body='{"results": []}', headers={"content-type": "application/json", "access-control-allow-origin": "*"}))
        ctx.route(re.compile(r"audio-ssl\.itunes\.apple\.com"), lambda r: r.fulfill(status=200, body=preview, headers={"content-type": "audio/wav", "access-control-allow-origin": "*"}))
        return ctx

    browser.new_context = with_songs
    # what's up: the record player, the table (it keeps its size, out of sight), and whether the curtain is
    UP = """() => { const t = document.querySelector('.td.is-net, .tvtd'); return {
      deck: [...document.querySelectorAll('.tb, .tvt')].some((e) => e.getClientRects().length > 0),
      table: !!t && getComputedStyle(t).visibility === 'visible', cloth: !!document.querySelector('.kp-cloth') } }"""
    up_ = lambda x: x.evaluate(UP)
    playing = lambda x: up_(x)["deck"] and not up_(x)["table"] and not up_(x)["cloth"]
    home = lambda x: up_(x)["table"] and not up_(x)["deck"] and not up_(x)["cloth"]
    button = lambda pg, name: pg.locator(".td-dock").get_by_role("button", name=name)

    for how, big in (("duel", True), ("solo", False)):
        what = f"songs, {'two of them and a TV' if how == 'duel' else 'one alone, no TV'}"
        host, everyone, tv, by, up, rest = lent_table(browser, SONGS[how], big)
        screens = everyone + ([tv] if tv else [])
        song = lambda: ((T.view(host) or {}).get("play") or {}).get("v") or {}
        button(up, "放歌").click()
        if how == "duel":
            faces = up.locator(".tg-act-mates button:visible")
            ok(T.until(lambda: faces.count() == 2, 4000), f"{what}: whom do they race? (nobody has said how the table sits)")
            up.wait_for_timeout(400)
            faces.first.click()
        ok(T.until(lambda: all(playing(x) for x in screens), 20000), f"{what}: 猜歌名 on every screen, the table out of sight")
        play = T.view(host)["play"]
        ok(len(play["who"]) == (2 if how == "duel" else 1) and T.me(up) == play["who"][0] and song().get("once") and song().get("free"), f"{what}: for the ones it is about ({play['who']})")
        others = [x for x in everyone if T.me(x) not in play["who"]]
        if how == "duel":
            ok(all("听着就好，别说出来" in x.locator(".nt-wait").inner_text() for x in others), f"{what}: whoever isn't in it listens")
        else:
            # (these phones have their sound off, which their line says first)
            ok(T.until(lambda: up.locator(".fo button:not([disabled])").count() == 4, 9000) and all(x.locator(".fo button").count() == 4 and not x.locator(".fo button:not([disabled])").count() for x in others), f"{what}: the others have the four titles too, and nothing to tap")
        shot(up, f"songs-{how}-me")
        shot(tv or others[0], f"songs-{how}-{'tv' if tv else 'other'}")
        for k in range(3):
            ok(T.until(lambda: song().get("phase") == "listen" and song().get("round") == k + 1, 20000), f"{what}: song {k + 1}")
            if k == 0:
                if how == "duel":
                    pad = up.locator(".tb-below button:visible").first
                    T.until(lambda: pad.is_enabled(), 12000)
                    pad.click()
                    ok(T.until(lambda: song().get("phase") == "answer" and song().get("buzzer") == T.me(up), 5000), f"{what}: slapped")
                titles = up.locator(".fo button:not([disabled])")
                T.until(lambda: titles.count() == 4, 9000)
                up.wait_for_timeout(500)
                titles.first.click()
                T.until(lambda: song().get("phase") in ("reveal", "listen") and (how == "duel" or song().get("phase") == "reveal"), 9000)
                up.wait_for_timeout(700)
                ok(not any(x.locator(".stamp-layer").count() for x in everyone), f"{what}: right or wrong, it costs nothing yet")
            if song().get("phase") == "listen":
                skip = up.locator(".nt-skip")
                T.until(lambda: skip.count() == 1, 9000)
                skip.click()
            ok(T.until(lambda: song().get("phase") == "reveal", 9000), f"{what}: it's out")
            up.wait_for_timeout(700)
            up.locator(".nt-next").click()
        ok(T.until(lambda: all(home(x) for x in screens), 20000) and not (T.view(host) or {}).get("play"), f"{what}: three songs, and the card is back on every screen")
        v = T.view(host)
        name = lambda ids: "、".join(next(s["name"] for s in T.room(host)["seats"] if s["id"] == i) for i in ids)
        said = ("猜中了，过关！" if v["shown"] == "won" else "没猜够两首！") if how == "solo" else "一首都没人猜出来！" if not v["raced"]["win"] else "打平了！" if not v["raced"]["lose"] else f"{name(v['raced']['win'])} 赢了，{name(v['raced']['lose'])} 输了！"
        ok(T.until(lambda: all(said in x.locator(".td-guest-foot").inner_text().replace("\u200b", "") for x in screens), 6000), f"{what}: which says who lost, everywhere ({said})")
        shot(up, f"songs-{how}-after")
        # once more, a phone opened again in the middle of it, and the way out
        up.wait_for_timeout(600)
        up.locator(".td-guest-foot button", has_text="再来一遍").click()
        if how == "duel":
            T.until(lambda: up.locator(".tg-act-mates button:visible").count() == 2, 4000)
            up.wait_for_timeout(400)
            up.locator(".tg-act-mates button:visible").last.click()
        ok(T.until(lambda: all(playing(x) for x in screens), 20000), f"{what}: once more")
        up.reload(wait_until="networkidle")
        ok(T.until(lambda: playing(up), 20000), f"{what}: their phone, opened again, is back in it")
        up.locator(".ui-hall:visible").first.click()
        way = up.locator(".exit-way:visible")
        ok(T.until(lambda: way.count() == 1 and "回到真心话大冒险" in way.inner_text(), 5000), f"{what}: a way out of the songs that isn't out of the table")
        shot(up, f"songs-{how}-exit")
        way.click()
        ok(T.until(lambda: all(home(x) for x in screens) and T.view(host)["shown"] == "done", 15000), f"{what}: stopped: the card on every screen, and it didn't count")
        up.wait_for_timeout(500)
        TD.done(up)
        ok(T.until(lambda: T.view(host)["phase"] == "spin", 6000), f"{what}: on with the bottle")
        lent_over(everyone, tv, what)
    browser.new_context = real


DOT = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")


def tone(seconds=30, rate=8000):
    """Half a minute of nothing much in place of every song's preview: they are Apple's."""
    n = seconds * rate
    return b"RIFF" + (36 + n).to_bytes(4, "little") + b"WAVEfmt " + (16).to_bytes(4, "little") + (1).to_bytes(2, "little") * 2 + rate.to_bytes(4, "little") * 2 + (1).to_bytes(2, "little") + (8).to_bytes(2, "little") + b"data" + n.to_bytes(4, "little") + bytes([128]) * n


def feasts(browser):
    """On a feast its own cards come up too, one in three and the first one, and say so; the table and the room are dressed for it; the day after, nothing is."""
    lit = "() => ({ air: document.querySelector('.truth-room-air')?.dataset.feast ?? null, bits: document.querySelectorAll('.truth-room-air i').length })"
    for night, (zh, en) in FEASTS.items():
        for lang, w, h in (("zh", 390, 844), ("en", 320, 568)):
            says_it, at = (zh, en)[lang == "en"], f"{night} {lang} {w}x{h}"
            ctx, pg = phone(browser, lang, w, h)
            asked = []
            pg.on("request", lambda r: asked.append(r.url) if "/table/bulbs" in r.url else None)
            open_single(pg, night)
            ok(any(f"/bulbs-{night}.svg" in u for u in asked), f"{at}: the bulbs round the table are its own")
            air = pg.evaluate(lit)
            ok(air["air"] == night and air["bits"] > 10, f"{at}: something in the air ({air})")
            ok(says_it in pg.locator(".td-setup").inner_text(), f"{at}: the line over the button says its cards are in ({pg.locator('.td-setup').inner_text()!r})")
            fits(pg, f"{at}, the table")
            shot(pg, f"feast-{night}-{lang}-table")
            got = []
            for i in range(5):
                spin(pg)
                pick(pg, "truth")
                pill = pg.locator(".td-tags .ui-pill", has_text=says_it).count()
                ok(pill == pg.locator(".td-face .td-garland").count(), f"{at}: a card that says so has the lights, and no other")
                got.append(bool(pill))
                fits(pg, f"{at}, card {i + 1}")
                if i == 0:
                    shot(pg, f"feast-{night}-{lang}-truth")
                TD.done(pg)
                pg.wait_for_timeout(700)
            ok(got == [True, False, False, True, False], f"{at}: the first one, then one in three ({got})")
            TD.heat(pg, 3)
            ok(pg.evaluate(lit)["air"] is None and pg.locator(".truth-room-embers i").count() > 0, f"{at}: at the hottest the embers have the air to themselves")
            spin(pg)
            pick(pg, "dare")
            ok(pg.locator(".td-face .td-garland").count() == 1, f"{at}: the first dare is one of tonight's too ({card_text(pg)[:30]})")
            fits(pg, f"{at}, a dare")
            shot(pg, f"feast-{night}-{lang}-dare")
            # picked up again: the same card, still dressed
            before = card_text(pg)
            pg.reload(wait_until="networkidle")
            pg.wait_for_timeout(600)
            cont = pg.get_by_role("button", name=re.compile("继续|Pick it up"))
            if cont.count():
                cont.first.click()
            pg.wait_for_selector(".td-cardbox", timeout=20000)
            pg.wait_for_timeout(500)
            ok(card_text(pg) == before and pg.locator(".td-face .td-garland").count() == 1, f"{at}: picked up again, the same card with its lights")
            ok(not pg._errs, f"{at}: no page errors {pg._errs[:3]}")
            ctx.close()
    ctx, pg = phone(browser)
    open_single(pg)
    air = pg.evaluate(lit)
    ok(air["air"] is None and "·" in pg.locator(".td-setup").inner_text() and not any(z in pg.locator(".td-setup").inner_text() for z, _ in FEASTS.values()), "an ordinary night: none of it")
    ctx.close()


# ---------- a card kept as a picture ----------
LINK = "https://changle.ca/g/truth-or-dare?from=poster"
# a share sheet that keeps what it's given, and a list of anything sent anywhere
SHARES = """
  window.__shared = [];
  navigator.canShare = (d) => !!d.files?.length;
  navigator.share = (d) => { window.__shared.push({ keys: Object.keys(d), files: d.files.map((f) => [f.name, f.type, f.size]) }); return Promise.resolve(); };
"""


def picture(pg):
    """The picture in the sheet, as its owner would get it."""
    import io
    from PIL import Image
    pg.wait_for_selector(".td-shot-frame img", timeout=20000)
    pg.wait_for_timeout(150)
    data = base64.b64decode(pg.locator(".td-shot-frame img").get_attribute("src").split(",")[1])
    return Image.open(io.BytesIO(data)).convert("RGB")


def code_on(im):
    """What the code on a picture says, seen as small as a chat shows it ("" for none; None without OpenCV)."""
    try:
        import cv2
        import numpy as np
    except ImportError:
        return None
    for k in (1, 0.6):
        small = im.resize((int(im.width * k), int(im.height * k)))
        said = cv2.QRCodeDetector().detectAndDecode(cv2.cvtColor(np.asarray(small), cv2.COLOR_RGB2BGR))[0]
        if said:
            return said
    return ""


def has(im, rgb, box, near=26):
    """How much of a part of it (left, top, right, bottom) is this color."""
    part = im.crop(box)
    px = part.tobytes()
    n = len(px) // 3
    return sum(all(abs(px[i * 3 + c] - rgb[c]) <= near for c in range(3)) for i in range(n)) / n


GO, STOP = (0x4B, 0xE3, 0x8F), (0xFF, 0x4D, 0x6D)
STAMPED = (520, 800, 960, 890)  # (inside the red, white and blue edge of a card from elsewhere)


def round_with_picture(pg, kind, lang="zh"):
    spin(pg)
    pick(pg, kind)
    pg.locator(".td-keep").click()
    return picture(pg)


def pictures(browser):
    ctx, pg = phone(browser)
    pg.add_init_script(SHARES)
    sent = []
    pg.on("request", lambda r: sent.append(r.url) if r.method != "GET" and "/api/ev" not in r.url else None)
    open_single(pg)
    ok(pg.locator(".td-lastcard").count() == 0, "before the first card, none lies there")
    sent.clear()  # (the site's own hello when it opens)
    im = round_with_picture(pg, "truth")
    shot(pg, "picture-friends")
    ok(im.size == (1080, 1440), f"a card is kept as a picture {im.size}")
    ok(code_on(im) in (LINK, None), f"for friends, its code leads to the game ({code_on(im)})")
    ok(has(im, GO, STAMPED) < 0.01 and has(im, STOP, STAMPED) < 0.01, "nothing stamped on it while it's being answered")
    pg.locator(".td-shot-foot button").last.click()
    got = pg.evaluate("() => window.__shared")
    ok(len(got) == 1 and got[0]["keys"] == ["files"] and got[0]["files"][0][1] == "image/jpeg" and 40_000 < got[0]["files"][0][2] < 900_000, f"the phone's share sheet gets the picture and nothing beside it {got}")
    pg.locator(".td-shot .seg button").nth(1).click()
    pg.wait_for_timeout(120)
    open_im = picture(pg)
    shot(pg, "picture-public")
    ok(code_on(open_im) in ("", None), "for 小红书, no code on it")
    ok(open_im.tobytes() != im.tobytes(), "(another picture)")

    # a photo, wide and tall
    from PIL import Image
    for tag, size, at in (("tall", (900, 1200), (540, 300)), ("wide", (1600, 1000), (540, 420))):
        path = os.path.join(OUT, f"photo-{tag}.jpg")
        Image.new("RGB", size, (24, 160, 96)).save(path, quality=92)
        pg.locator(".td-shot input[type=file]").set_input_files(path)
        pg.wait_for_function("() => document.querySelector('.td-shot-frame')?.getAttribute('aria-busy') === 'false' && [...document.querySelectorAll('.td-shot-foot button')].some((b) => /不要照片/.test(b.textContent))", timeout=20000)
        ph = picture(pg)
        r, g, b = ph.getpixel(at)
        ok(g > 120 and g > r + 60 and ph.size == (1080, 1440), f"with a {tag} photo behind it {(r, g, b)}")
        shot(pg, f"picture-photo-{tag}")
        pg.locator(".td-shot-foot button").first.click()
        pg.wait_for_function("() => [...document.querySelectorAll('.td-shot-foot button')].some((b) => /加照片/.test(b.textContent))")
    # (one more, kept for when the round is over)
    pg.locator(".td-shot input[type=file]").set_input_files(os.path.join(OUT, "photo-tall.jpg"))
    pg.wait_for_function("() => [...document.querySelectorAll('.td-shot-foot button')].some((b) => /不要照片/.test(b.textContent))", timeout=20000)
    not_one = os.path.join(OUT, "not-a-photo.jpg")
    open(not_one, "w").write("no")
    pg.locator(".td-shot input[type=file]").set_input_files(not_one)
    pg.wait_for_timeout(500)
    ok(pg.locator(".td-shot-frame img").count() == 1, "a file that isn't a picture changes nothing")

    # the game goes on where it was; the card lies there until the next one
    pg.keyboard.press("Escape")
    pg.wait_for_selector("dialog[open]", state="detached")
    ok(pg.locator(".td-cardbox").count() == 1, "the card is still up behind it")
    pg.wait_for_timeout(450)
    TD.done(pg)
    pg.wait_for_selector(".td-lastcard")
    pg.wait_for_timeout(700)
    fits(pg, "the card left lying")
    shot(pg, "picture-lying")
    pg.locator(".td-lastcard").click()
    im = picture(pg)
    r, g, b = im.getpixel((540, 300))
    ok(g > 120 and g > r + 60, f"the photo taken while they answered is still on it {(r, g, b)}")
    pg.locator(".td-shot-foot button").first.click()
    pg.wait_for_function("() => [...document.querySelectorAll('.td-shot-foot button')].some((b) => /加照片/.test(b.textContent))")
    im = picture(pg)
    ok(has(im, GO, STAMPED) > 0.02 and has(im, STOP, STAMPED) < 0.01, "answered: stamped so")
    shot(pg, "picture-done")
    pg.keyboard.press("Escape")
    pg.wait_for_selector("dialog[open]", state="detached")
    spin(pg)
    pick(pg, "dare")
    pg.wait_for_timeout(450)
    dock(pg).first.click()
    T.clear_stamps([pg])
    pg.wait_for_selector(".td-lastcard[data-kind=dare]")
    pg.wait_for_timeout(700)
    pg.locator(".td-lastcard").click()
    im = picture(pg)
    ok(has(im, STOP, STAMPED) > 0.02 and has(im, GO, STAMPED) < 0.01, "paid for: stamped so")
    shot(pg, "picture-paid")
    pg.keyboard.press("Escape")
    pg.wait_for_selector("dialog[open]", state="detached")

    # a whisper is nobody else's business
    who = spin(pg)
    dock(pg).nth(0).click()
    landed(pg)
    ok(pg.locator(".td-keep").count() == 0, "no picture of a whisper")
    dock(pg).first.click()
    T.clear_stamps([pg])
    pg.wait_for_selector(".td-setup:not([inert])")
    pg.wait_for_timeout(400)
    ok(pg.locator(".td-lastcard").count() == 0, "...nor afterwards, and the card before it is gone")
    ok(not sent, f"nothing was sent anywhere {sent[:3]}")
    ok(not pg._errs, f"no page errors {pg._errs[:3]}")
    ctx.close()

    # WeChat's own browser: nothing to press but the picture itself
    ctx = browser.new_context(viewport={"width": 390, "height": 664}, is_mobile=True, has_touch=True, locale="zh-CN", user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.54")
    ctx.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s); sessionStorage.setItem('changle.entered', '1');" % json.dumps(json.dumps({"lang": "zh", "sound": False, "music": False, "customPenalty": "", "players": PLAYERS})))
    pg = ctx.new_page()
    pg._errs = []
    pg.on("pageerror", lambda e: pg._errs.append(str(e)))
    open_single(pg)
    round_with_picture(pg, "dare")
    ok(pg.locator(".td-shot-foot button").count() == 1 and "长按图片" in pg.locator(".td-shot .is-loud").inner_text(), "in WeChat: press and hold the picture")
    hold = pg.evaluate("() => { const c = getComputedStyle(document.querySelector('.td-shot-frame img')); return [c.userSelect || c.webkitUserSelect, c.pointerEvents]; }")
    ok(hold == ["auto", "auto"], f"(which the page lets a finger do {hold})")
    shot(pg, "picture-wechat")
    ok(not pg._errs, f"no page errors {pg._errs[:3]}")
    ctx.close()

    # every size of phone: the whole sheet at once, and the lying card beside the settings line
    for lang, w, h in (("en", 320, 568), ("zh", 375, 553), ("en", 390, 664), ("zh", 430, 932), ("en", 844, 390), ("zh", 667, 331), ("en", 768, 1024)):
        ctx, pg = phone(browser, lang, w, h)
        open_single(pg)
        at = f"{lang} {w}x{h}"
        round_with_picture(pg, "truth", lang)
        bad = pg.evaluate("""() => {
          const out = [], q = (s) => document.querySelector(s).getBoundingClientRect(), body = document.querySelector('dialog[open] .ui-sheet-body');
          const foot = q('dialog[open] .ui-sheet-footer'), pic = q('.td-shot-frame'), seg = q('.td-shot .seg');
          // (on its side in a browser with its bars up, a phone hasn't the height: there the picture's foot scrolls into view)
          const low = innerHeight < 360;
          if (!low && body.scrollHeight > body.clientHeight + 6) out.push('scrolls by ' + (body.scrollHeight - body.clientHeight));
          if ((!low && pic.bottom > foot.top + 1) || seg.bottom > foot.top + 1) out.push('under the foot');
          if (pic.width < 90) out.push('a stamp of a picture: ' + pic.width);
          for (const b of document.querySelectorAll('.td-shot-foot button')) if (b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().height > 60) out.push('its name is cut: ' + b.textContent);
          return out;
        }""")
        ok(not bad, f"{at}: the sheet in one piece {bad}")
        shot(pg, f"picture-{lang}-{w}x{h}")
        pg.keyboard.press("Escape")
        pg.wait_for_selector("dialog[open]", state="detached")
        pg.wait_for_timeout(450)
        TD.done(pg)
        pg.wait_for_selector(".td-lastcard")
        pg.wait_for_timeout(700)
        fits(pg, f"{at}, with the last card lying there")
        over = pg.evaluate("""() => {
          const a = document.querySelector('.td-lastcard').getBoundingClientRect(), out = [];
          if (a.width < 44 || a.height < 44) out.push('small');
          for (const e of document.querySelectorAll('.td-setup, .td-dock button, .td-seat-name, .td-hint button')) {
            const b = e.getBoundingClientRect();
            if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) out.push(e.className + ' ' + e.textContent.slice(0, 12));
          }
          return out;
        }""")
        ok(not over, f"{at}: it lies clear of the rest {over}")
        shot(pg, f"picture-{lang}-{w}x{h}-lying")
        ok(not pg._errs, f"{at}: no page errors {pg._errs[:3]}")
        ctx.close()

    # online: anyone at the table can keep the card, and how it went
    host, guests, code = T.seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    T.start_game(host, everyone, "truth")
    for g in everyone:
        ready(g)
    for kind, how in (("truth", GO), ("dare", STOP)):
        by = {T.me(g): g for g in everyone}
        spin(by[T.view(host)["spinner"]])
        ok(T.until(lambda: all((T.view(g) or {}).get("phase") == "choose" for g in everyone), 15000), "online: it stops")
        up = by[T.view(host)["chosen"]]
        T.until(lambda: TD.may_pick(up), 9000)
        up.wait_for_timeout(500)
        pick(up, kind)
        for g in everyone:
            landed(g)
        ok(all(g.locator(".td-keep").count() == 1 for g in everyone), "online: every phone can keep the card")
        other = next(g for g in everyone if g is not up)
        other.locator(".td-keep").click()
        im = picture(other)
        ok(im.size == (1080, 1440) and code_on(im) in (LINK, None), "online: ...as the same picture")
        T.shot(other, f"picture-online-{kind}")
        up.wait_for_timeout(450)
        (dock(up).last if how is GO else dock(up).first).click()
        ok(T.until(lambda: all((T.view(g) or {}).get("phase") == "spin" for g in everyone), 8000), "online: the round goes on without waiting for it")
        ok(other.locator(".td-shot-frame img").count() == 1, "online: and the picture stays up")
        other.keyboard.press("Escape")
        T.clear_stamps(everyone)
        ok(T.until(lambda: all(g.locator(f".td-lastcard[data-kind={kind}]").count() == 1 for g in everyone), 6000), "online: the card lies on every phone")
        other.wait_for_timeout(700)
        other.locator(".td-lastcard").click()
        im = picture(other)
        ok(has(im, how, STAMPED) > 0.02, f"online: stamped with how it went ({kind})")
        T.shot(other, f"picture-online-{kind}-after")
        other.keyboard.press("Escape")
        other.wait_for_timeout(500)
    for g in everyone:
        ok(not g._errs, f"online {g._name}: no page errors {g._errs[:3]}")


def english(browser):
    """In English on a small phone: the choices, the tags on the card, the sheet with two cards of your own."""
    ctx, pg = phone(browser, "en", 320, 568)
    open_single(pg)
    spin(pg)
    shot(pg, "en-320-choose")
    pg.get_by_role("button", name="Surprise me").click()
    landed(pg)
    ok(pg.locator(".td-tags .ui-pill", has_text="Random pick").count() == 1, "en: the card says it was left to chance")
    fits(pg, "en 320, a card")
    ok(pg.get_by_role("button", name="Swap it (once a game)").count() == 1, "en: a swap on offer")
    shot(pg, "en-320-card")
    pg.get_by_role("button", name=re.compile("I did it|I answered")).click()
    pg.wait_for_timeout(700)
    TD.more(pg, "Add cards")
    pg.wait_for_selector(".own-form")
    own = pg.get_by_role("tab", name="Write your own")
    if own.count():
        own.click()
    for text in ("Who here would you call at 3 a.m.?", "Do your best impression of the host"):
        pg.locator(".own-form input").fill(text)
        pg.locator(".own-form button[type=submit]").click()
        pg.wait_for_timeout(200)
    ok(pg.locator(".own-row").count() == 2, "en: two cards of your own on the list")
    shot(pg, "en-320-own")
    ok(not pg._errs, f"en: no page errors {pg._errs[:3]}")
    ctx.close()


# what the AI would say (worker/aiGloss.ts)
OTHER_HALF = {
    "你最近一次哭是因为什么": "What made you cry last?", "学P1走路": "Walk like P1.", "给左边的人唱一句生日歌": "Sing a line of the birthday song to the person on your left.",
    "Who here would you never lend money to?": "在座你绝对不会借钱给谁？", "Sing “Jingle Bells” to P1": "对着 P1 唱一句《铃儿响叮当》。", "去阳台喊三声": "Go outside and shout three times.", "洗碗": "Do the dishes",
}


def interpreted(pg, asked, answers=True):
    """A stand-in for the site's AI on this phone. `asked`: what it was sent; `answers`: False while it is out of order."""
    def go(route):
        if route.request.method == "OPTIONS":
            return route.continue_()
        cards = route.request.post_data_json["cards"]
        asked.extend(c["text"] for c in cards)
        body = {"lines": [OTHER_HALF.get(c["text"]) for c in cards]} if (answers() if callable(answers) else answers) else {"off": "error"}
        route.fulfill(status=200, headers={"content-type": "application/json", "access-control-allow-origin": "*"}, body=json.dumps(body))
    pg.route(re.compile(r"/api/ai/gloss"), go)


# every piece of Chinese that is ever on this page: its words, its labels, what it draws
CHINESE = """(() => {
  const HAN = /[\\u3400-\\u9fff]/, seen = (window.__chinese = {}), LABELS = ['aria-label', 'placeholder', 'alt', 'aria-valuetext'];
  const note = (text, e) => { if (HAN.test(text)) seen[text.trim().slice(0, 80)] ??= [e?.className, e?.parentElement?.className, e?.parentElement?.parentElement?.className].join(' < '); };
  const look = (n) => {
    if (n.nodeType === 3 && n.parentElement && !/^(SCRIPT|STYLE|TITLE)$/.test(n.parentElement.tagName)) note(n.data, n.parentElement);
    if (n.nodeType !== 1) return;
    for (const a of LABELS) note(n.getAttribute(a) ?? '', n);
    n.childNodes.forEach(look);
  };
  new MutationObserver((l) => l.forEach((m) => (m.type === 'childList' ? m.addedNodes.forEach(look) : look(m.target)))).observe(document, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: LABELS });
  for (const f of ['fillText', 'strokeText']) { const real = CanvasRenderingContext2D.prototype[f]; CanvasRenderingContext2D.prototype[f] = function (t, ...r) { note(String(t), this.canvas); return real.call(this, t, ...r); }; }
})()"""


def tongues(browser):
    """大家出的题 and the table's own penalty, each phone in its own language."""
    # one phone in English, with a card in Chinese from another night, and somebody whose name is
    asked = []
    people = [{"id": "p0", "name": "Steve"}, {"id": "p1", "name": "小雨"}, {"id": "p2", "name": "Mia"}]
    ctx, pg = phone(browser, "en", players=people, storage={"changle.truth.own.v1": json.dumps([{"id": "k", "k": "truth", "text": "你最近一次哭是因为什么"}])})
    interpreted(pg, asked)
    open_single(pg)
    ok(T.until(lambda: "What made you cry last?" in pg.evaluate("() => localStorage.getItem('changle.truth.own.v1')"), 6000), "one phone in English: a card from another night is put into English, and kept with it")
    TD.more(pg, "Add cards")
    pg.wait_for_selector(".own-form")
    for kind, text in ((1, "学小雨走路"), (0, "Who here would you never lend money to?")):
        pg.locator(".own-form").get_by_role("radio").nth(kind).click()
        pg.locator(".own-form input").fill(text)
        pg.locator(".own-form button[type=submit]").click()
        pg.wait_for_timeout(250)
    ok(T.until(lambda: "Walk like 小雨." in pg.locator(".own-list").inner_text(), 6000), f"the list says how it reads in English ({pg.locator('.own-row').nth(1).inner_text()!r})")
    ok(asked == ["你最近一次哭是因为什么", "学P1走路"], f"each asked for once, without the name in it, and the one in English not at all ({asked})")
    shot(pg, "tongues-own-list")
    TD.back(pg)
    said = {}
    for kind in ("truth", "dare", "truth"):
        spin(pg)
        pick(pg, kind)
        said[card_text(pg)] = None
        if card_text(pg).startswith("Who here"):
            pg.locator(".ui-lang:visible").first.click()
            ok(T.until(lambda: card_text(pg) == OTHER_HALF["Who here would you never lend money to?"], 6000), f"turned to Chinese, a card in English is in Chinese ({card_text(pg)})")
            shot(pg, "tongues-one-zh")
            pg.locator(".ui-lang:visible").first.click()
            pg.wait_for_timeout(300)
        TD.done(pg)
        pg.wait_for_timeout(600)
    ok(set(said) == {"What made you cry last?", "Walk like 小雨.", "Who here would you never lend money to?"}, f"every card of theirs in English ({list(said)})")
    ok(not pg._errs, f"tongues: no page errors {pg._errs[:3]}")
    ctx.close()

    # a table: its host in Chinese, one phone in English, and the big screen, which says everything twice
    host, guests, code = T.seat_table(browser, ["Steve", "Mia", "小雨"])
    mia, yu = guests
    everyone = [host, mia, yu]
    heard = {g._name: [] for g in everyone}
    well = {"on": True}
    for g in everyone:
        interpreted(g, heard[g._name], lambda: well["on"])
    tv = browser.new_context(viewport={"width": 1366, "height": 768}, locale="en-US").new_page()
    tv._errs = []
    tv._name = "tv"
    tv.on("pageerror", lambda e: tv._errs.append(str(e)))
    tv.goto(BASE + f"/tv/{code}", wait_until="networkidle")
    # the penalty first: one of the ready ones, then the host's own words
    penalty = lambda g: (g.evaluate("() => document.querySelector('.ts-penalty-is b')?.textContent ?? ''") or "").strip()
    host.locator(".table-btn").first.click()
    host.get_by_role("radio", name="十个深蹲").click()
    mia.locator(".table-btn").first.click()
    mia.wait_for_timeout(500)
    mia.locator(".ts .ui-lang:visible, .ts [class*=lang]:visible").first.click()
    ok(T.until(lambda: penalty(mia) == "10 squats", 6000), f"a ready penalty is in English on a phone in English ({penalty(mia)!r})")
    host.get_by_role("radio", name="自己写").click()
    host.locator(".ts-penalty input").fill("洗碗")
    host.locator(".ts-penalty button[type=submit]").click()
    ok(T.until(lambda: penalty(mia) == "Do the dishes", 6000), f"and so is one the host wrote ({penalty(mia)!r})")
    ok((T.room(host) or {}).get("penalty") == "洗碗", "which is still what the host wrote")
    for g in (host, mia):
        g.keyboard.press("Escape")
        g.wait_for_timeout(450)
    T.start_game(host, everyone, "truth")
    for g in everyone + [tv]:
        ready(g)
    by = {T.me(g): g for g in everyone}

    def write(g, kind, text, label):
        TD.more(g, label)
        g.wait_for_selector(".own-form")
        g.locator(".own-form").get_by_role("radio").nth(kind).click()
        g.locator(".own-form input").fill(text)
        g.locator(".own-form button[type=submit]").click()

    def dealt(kind, writer):
        """Turns until somebody who didn't write it gets a card of that kind."""
        while True:
            spinner = by[T.view(host)["spinner"]]
            T.until(lambda: dock(spinner).last.is_enabled(), 9000)
            TD.spin(spinner)
            T.until(lambda: T.view(host)["phase"] == "choose", 20000)
            up = by[T.view(host)["chosen"]]
            T.until(lambda: TD.may_pick(up), 20000)
            mine = up is not writer
            pick(up, kind if mine else ("truth" if kind == "dare" else "dare"))
            T.until(lambda: all((T.view(x) or {}).get("phase") == "card" for x in everyone), 6000)
            if mine:
                return up
            TD.done(up)
            T.until(lambda: T.view(host)["phase"] == "spin", 6000)
            host.wait_for_timeout(600)

    zh, en = "给左边的人唱一句生日歌", OTHER_HALF["给左边的人唱一句生日歌"]
    write(host, 1, zh, "加题")
    ok(T.until(lambda: en in host.locator(".own-also").inner_text(), 6000), f"whoever wrote it sees how it reads in English ({host.locator('.own-also').inner_text()!r})")
    T.shot(host, "tongues-wrote")
    TD.back(host)
    up = dealt("dare", host)
    ok(T.view(up).get("own") and not T.view(up).get("bare") and T.view(mia)["prompt"] == {"zh": zh, "en": en}, f"their card, in both ({T.view(mia).get('prompt')})")
    ok(T.until(lambda: card_text(mia) == en and card_text(yu) == zh and card_text(host) == zh, 6000), f"each phone has it in its own ({card_text(mia)} / {card_text(yu)})")
    ok(T.until(lambda: {card_text(tv), tv.locator(".tvtd-also").inner_text().strip()} == {zh, en}, 6000), "and the big screen in both, one under the other")
    ok(all(not heard[g._name] for g in (mia, yu)) and heard["Steve"] == ["洗碗", zh], f"only the phone it was written on has asked ({heard})")
    T.shot(mia, "tongues-mia")
    tv.screenshot(path=os.path.join(OUT, "tongues-tv.png"))
    # (and losing costs what the host said it does)
    up.wait_for_timeout(400)
    throw(up, -170)
    ok(T.until(lambda: mia.locator(".stamp-layer").count() == 1 and "Do the dishes" in mia.locator(".stamp-layer").inner_text() and "洗碗" in yu.locator(".stamp-layer").inner_text(), 6000), f"the stamp says the penalty in each phone's language ({mia.locator('.stamp-layer').inner_text()!r})")
    T.shot(mia, "tongues-stamp")
    T.clear_stamps(everyone)
    T.until(lambda: T.view(host)["phase"] == "spin", 6000)
    host.wait_for_timeout(700)

    # the AI is out of order where a card is written: it is dealt as it was typed, and whoever was picked has it put into the other language, on the card that lies there
    well["on"] = False
    text = "Sing “Jingle Bells” to 小雨"
    write(mia, 1, text, "Add cards")
    # (the stand-in only answers while Playwright is listening)
    ok(T.until(lambda: mia.wait_for_timeout(60) or len(heard["Mia"]) == 2, 9000), f"asked for twice, in vain ({heard['Mia']})")
    TD.back(mia)
    up = dealt("dare", mia)
    ok(T.view(up).get("bare") and card_text(yu) == text, f"it comes up as it was typed ({card_text(yu)})")
    yu.evaluate("() => { document.querySelector('.td-cardbox').dataset.first = '1'; }")
    well["on"] = True
    want = "对着小雨唱一句《铃儿响叮当》。"
    ok(T.until(lambda: card_text(yu) == want and card_text(host) == want and card_text(mia) == text, 9000), f"and then in Chinese, on the phones that read it ({card_text(yu)})")
    ok(yu.locator(".td-cardbox[data-first]").count() == 1 and yu.locator(".td-cardbox").count() == 1, "the same card, not another one")
    ok(heard[up._name][-1] == "Sing “Jingle Bells” to P1", f"the phone of whoever was picked asked, and named nobody ({heard[up._name][-1]})")
    TD.done(up)
    ok(T.until(lambda: T.view(host)["phase"] == "spin", 6000), "and on with the bottle")
    for g in everyone + [tv]:
        ok(not g._errs, f"tongues, a table: no page errors {g._errs[:2]}")
        g.context.close()

    # and nothing else in Chinese is ever on a phone in English: every sheet, every kind of card, at every heat
    ctx, pg = phone(browser, "en", players=[{"id": f"p{i}", "name": n} for i, n in enumerate(["Steve", "Mia", "Ann", "Ben"])], storage={"changle.truth.grown": "1"})
    ctx.add_init_script(CHINESE)
    # (一起跳's pictures are its own server's)
    ctx.route(re.compile(r"/party/covers/"), lambda r: r.fulfill(content_type="image/svg+xml", body="<svg xmlns='http://www.w3.org/2000/svg'/>"))
    open_single(pg)
    TD.setup(pg)
    more = [x.inner_text().split("\n")[0] for x in pg.locator(".set-more").all()]
    TD.close(pg)
    for name in more:
        TD.more(pg, name)
        for tab in pg.get_by_role("tab").all():
            if tab.is_visible():
                tab.click()
        pg.wait_for_timeout(250)
        TD.back(pg)
    for h in (1, 2, 3):
        TD.heat(pg, h)
        for kind in ("truth", "dare", "secret"):
            spin(pg)
            if kind == "secret":
                dock(pg).first.click()
                landed(pg)
                hold_to_read(pg)
                dock(pg).last.click()
                pg.wait_for_timeout(600)
                pg.locator(".whisper-chip").first.click()
                pg.wait_for_timeout(2600)
                dock(pg).last.click()
            else:
                pick(pg, kind)
                TD.done(pg) if h < 3 else throw(pg, -170)
                pg.wait_for_timeout(500)
                T.clear_stamps([pg])
            pg.wait_for_timeout(700)
    left = pg.evaluate("() => window.__chinese")
    # (but the switch to it, and the names on the front page, where every game has both)
    left = {k: v for k, v in left.items() if not re.search("lang|ui-tile|pick-meta", v) and k not in ("中", "中 EN：切换到中文")}
    ok(not left, f"in English there is no Chinese on it ({list(left.items())[:6]})")
    ok(not pg._errs, f"tongues, English: no page errors {pg._errs[:3]}")
    ctx.close()


# ---------- 走心, what brings people closer ----------
# one warm card and one that isn't, of each kind, with its place in the deck: mild, and nobody else's seat in it
WARM = """async () => {
  const { TRUTHS, DARES, SECRETS } = await import('/src/data/truthDare.ts');
  const { WORLD } = await import('/src/data/truthFestive.ts');
  const one = (list, warm) => { const at = list.findIndex((c) => c.heat === 1 && !!c.warm === warm && !/左边|右边|对面|旁边/.test(c.zh)); return { at, card: list[at] }; };
  const world = WORLD.truth.find((c) => c.heat === 1 && c.warm);
  return { truth: one(TRUTHS, true), dare: one(DARES, true), secret: one(SECRETS, true), plain: one(DARES, false), world: { card: world } };
}"""
HEART = r"""() => {
  const pill = [...document.querySelectorAll('.td-warm')].find((e) => e.getClientRects().length);
  if (!pill) return null;
  const r = pill.getBoundingClientRect(), walk = document.createTreeWalker(pill, NodeFilter.SHOW_TEXT);
  let words = '', size = 99;
  for (let t = walk.nextNode(); t; t = walk.nextNode()) if (t.textContent.trim() && t.parentElement.getClientRects().length) { words += t.textContent.trim(); size = Math.min(size, parseFloat(getComputedStyle(t.parentElement).fontSize)); }
  const name = [...document.querySelectorAll('.td-who-name')].find((e) => e.getClientRects().length)?.getBoundingClientRect();
  return { words, size, inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0, clear: !name || name.right <= r.left + 1 || name.bottom <= r.top || name.top >= r.bottom };
}"""


def warm(browser):
    """走心: a heart by the card, and hearts where there are sparks once it's done, on every screen; a whisper says so only when it's out."""
    for lang, w, h, word in (("zh", 390, 844, "走心"), ("en", 390, 664, "From the heart"), ("zh", 320, 480, "走心"), ("en", 320, 568, "Warm"), ("en", 667, 331, "From the heart")):
        ctx, pg = phone(browser, lang, w, h)
        pg.goto(BASE, wait_until="networkidle")
        cards_ = pg.evaluate(WARM)
        ctx.close()
        for what in ("truth", "dare", "world", "plain"):
            kind = {"world": "truth", "plain": "dare"}.get(what, what)
            ctx, pg = phone(browser, lang, w, h, storage=saved_card(kind, cards_[what]["card"]))
            pg.goto(f"{BASE}/g/truth-or-dare/play", wait_until="networkidle")
            pg.get_by_role("button", name=re.compile("继续|Pick it up")).first.click()
            pg.wait_for_selector(".td-cardbox", timeout=20000)
            pg.wait_for_timeout(900)
            f, at = pg.evaluate(HEART), f"{lang} {w}x{h}, {what}"
            ok(f is None if what == "plain" else bool(f) and f["words"] == word and f["inside"] and f["clear"] and f["size"] >= 12, f"{at}: {'no heart' if what == 'plain' else 'the heart by it'} ({f})")
            fits(pg, at)
            shot(pg, f"warm-{lang}-{w}x{h}-{what}")
            TD.done(pg)
            ok(T.until(lambda: pg.locator(".td-sparks").count() == 1, 3000) and pg.locator(".td-sparks[data-warm]").count() == (what != "plain"), f"{at}: done, and {'sparks' if what == 'plain' else 'hearts'} go up")
            ok(not pg._errs, f"{at}: no page errors {pg._errs[:2]}")
            ctx.close()
    # a table with a big screen: the same card, in the same moment
    host, guests_, code = T.seat_table(browser, ["小明", "Ann", "Ben"])
    everyone = [host] + guests_
    found = host.evaluate(WARM)
    met = json.dumps({k: only(found[k]["at"], k) for k in ("truth", "dare", "secret")})
    for x in everyone:
        x.evaluate("m => localStorage.setItem('changle.truth.met.v2', m)", met)
    tv = browser.new_context(viewport={"width": 1600, "height": 900}).new_page()
    tv._errs = []
    tv.on("pageerror", lambda e: tv._errs.append(str(e)))
    tv.goto(BASE + f"/tv/{code}", wait_until="networkidle")
    T.start_game(host, everyone, "truth")
    screens_ = everyone + [tv]
    for x in screens_:
        ready(x)
    by = {T.me(x): x for x in everyone}
    for kind in ("truth", "dare", "secret"):
        spinner = by[T.view(host)["spinner"]]
        T.until(lambda: dock(spinner).last.is_enabled(), 9000)
        TD.spin(spinner)
        T.until(lambda: T.view(host)["phase"] == "choose", 20000)
        up = by[T.view(host)["chosen"]]
        T.until(lambda: TD.may_pick(up), 20000)
        dock(up).nth(0).click() if kind == "secret" else pick(up, kind)
        T.until(lambda: T.view(host)["phase"] == "card", 6000)
        up.wait_for_timeout(1600)
        if kind == "secret":
            rest = [x for x in screens_ if x is not up]
            ok(not any(x.locator(".td-warm").count() for x in rest) and not any((T.view(x) or {}).get("warm") for x in everyone if x is not up), "a warm whisper: nobody else can tell")
            break
        ok(all(x.evaluate(HEART) for x in screens_), f"at the table, {kind}: a heart by the card on every phone and the big screen ({[(x.evaluate(HEART) or {}).get('words') for x in screens_]})")
        shot(tv, f"warm-tv-{kind}")
        TD.done(up)
        ok(T.until(lambda: all(x.locator(".td-sparks[data-warm]").count() for x in screens_), 4000), f"at the table, {kind}: hearts on all of them when it's done")
        shot(tv, f"warm-tv-{kind}-hearts")
        T.until(lambda: T.view(host)["phase"] == "spin", 9000)
        host.wait_for_timeout(500)
    for x in screens_:
        errs = [e for e in getattr(x, "_errs", []) if "Content Security" not in e]
        ok(not errs, f"warm, online: no page errors {errs[:2]}")
        x.context.close()


def ai_cards(browser):
    """A card the AI wrote has three buttons beside its kind (举报, 换一张, 存图): all of them on the card, at every level. Made while only 走心 is dealt, it is one of those, and those from before wait."""
    asked = []

    def wrote(route):
        asked.append(json.loads(route.request.post_data))
        n = len(asked)
        route.fulfill(json={"left": 5, "cards": [{"kind": k, "zh": f"第 {n} 批：给左边的人编一个外号，大家都说好才算（{i}）", "en": f"Batch {n}: give the person on your left a nickname that everyone likes ({i})"} for i in range(5) for k in ("truth", "dare")]})

    def ask(pg, zh):
        TD.more(pg, "加题" if zh else "Add cards")
        tab = pg.get_by_role("tab", name=re.compile("AI"))
        if tab.count():
            tab.first.click()
        pg.wait_for_timeout(250)
        pg.locator("dialog[open] .own-form button[type=submit]").last.click()
        pg.wait_for_timeout(600)
        if pg.locator(".game-setup-done button").count():
            TD.close(pg)
        pg.wait_for_timeout(300)

    for lang, w, h in (("en", 320, 568), ("zh", 320, 568), ("en", 360, 640), ("en", 390, 844)):
        for level in (1, 2, 3):
            ctx, pg = phone(browser, lang, w, h, storage={"changle.truth.grown": "1"})
            ctx.route("**/ai/status", lambda route: route.fulfill(json={"on": True, "left": 9}))
            ctx.route("**/ai/cards", wrote)
            open_single(pg)
            pg.wait_for_timeout(700)
            TD.heat(pg, level)
            ask(pg, lang == "zh")
            at = f"an AI card, {lang} {w}x{h}, level {level}"
            if level == 1:
                pg.locator(".td-heart").click()
                spin(pg)
                pick(pg, "truth")
                pg.wait_for_timeout(700)
                ok("Batch" not in card_text(pg) and "批" not in card_text(pg) and pg.locator(".td-warm").count() == 1, f"{at}: with the heart on, one made before waits ({card_text(pg)})")
                TD.done(pg)
                pg.wait_for_timeout(700)
                ask(pg, lang == "zh")
                ok(asked[-1]["theme"].startswith("走心") and len(asked[-1]["theme"]) <= 40, f"{at}: the AI is asked for warm ones ({asked[-1]['theme']})")
            spin(pg)
            pick(pg, "truth")
            pg.wait_for_timeout(800)
            ok(re.search(rf"(Batch|第) {len(asked)}", card_text(pg)) is not None and pg.locator(".td-warm").count() == (level == 1) and pg.locator(".td-corner > *").count() == 3, f"{at}: it's there, with its three buttons ({card_text(pg)[:30]})")
            fits(pg, at)
            ok(not pg._errs, f"{at}: no page errors {pg._errs[:2]}")
            ctx.close()


# the keys over the table: how wide and tall each is, and the room left on either side of its words
KEYS = r"""() => [...document.querySelectorAll('.td-heat button, .td-heart')].map((e) => {
  const r = e.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(e); const w = g.getBoundingClientRect();
  return { says: e.innerText.replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), l: Math.round(w.left - r.left), r: Math.round(r.right - w.right) };
})"""


def only_warm(browser):
    """只玩走心: the heart beside the levels, on and off: nothing but warm cards, the room by candlelight, on one phone, in a family, and at a table with a TV."""
    for lang, w, h in (("zh", 390, 844), ("en", 360, 640), ("en", 320, 568), ("en", 667, 331), ("zh", 568, 320)):
        at = f"{lang} {w}x{h}"
        ctx, pg = phone(browser, lang, w, h, storage={"changle.truth.grown": "1"})
        open_single(pg)
        keys = pg.evaluate(KEYS)
        ok(len(keys) == 4 and all(k["w"] >= 44 and k["h"] >= 44 and k["l"] >= 0 and k["r"] >= 0 for k in keys), f"{at}: three levels and a heart, each with its words inside ({keys})")
        room = lambda: pg.locator(".truth-room").get_attribute("data-heat")
        ok(pg.locator(".td-heart").get_attribute("aria-pressed") == "false" and room() == "1", f"{at}: the heart is off to begin with")
        pg.locator(".td-heart").click()
        pg.wait_for_timeout(500)
        ok(pg.locator(".td-heart").get_attribute("aria-pressed") == "true" and room() == "heart" and pg.locator(".truth-room-hearts i").count() == 9, f"{at}: on, by candlelight, hearts in the air")
        ok(("走心" if lang == "zh" else "heart") in pg.locator(".td-hint").inner_text() and ("走心" if lang == "zh" else "heart") in pg.locator(".game-setup-says").inner_text(), f"{at}: it says so ({pg.locator('.td-hint').inner_text()!r}, {pg.locator('.game-setup-says').inner_text()!r})")
        fits(pg, f"{at}, the heart on")
        shot(pg, f"heart-{lang}-{w}x{h}")
        ctx.close()
    # one phone through an evening: each level, each kind, a reload
    ctx, pg = phone(browser, "zh", storage={"changle.truth.grown": "1"})
    open_single(pg)
    kept = lambda: (json.loads(pg.evaluate("() => localStorage.getItem('changle.game.truth')") or "{}").get("data") or {})

    def one(kind):
        spin(pg)
        if kind == "secret":
            dock(pg).first.click()
        else:
            pick(pg, kind)
        pg.wait_for_timeout(700)
        card = kept().get("prompt") or {}
        pill = pg.locator(".td-warm").count()
        if kind == "secret":
            pg.locator(".td-dock .ui-button").first.click()  # (the penalty: on to the next)
            pg.wait_for_timeout(500)
            T.clear_stamps([pg])
        else:
            TD.done(pg)
        pg.wait_for_timeout(700)
        return card, pill

    pg.locator(".td-heart").click()
    for level in (1, 2, 3):
        TD.heat(pg, level)
        for kind in ("truth", "dare", "secret"):
            card, pill = one(kind)
            ok(card.get("warm") is True and card.get("heat") == level and pill == (kind != "secret"), f"the heart on, level {level}, {kind}: {card.get('zh')}")
    pg.reload(wait_until="networkidle")
    pg.get_by_role("button", name=re.compile("继续|Pick it up")).first.click()
    pg.wait_for_selector(".td-dock .ui-button", timeout=20000)
    pg.wait_for_timeout(500)
    ok(pg.locator(".td-heart").get_attribute("aria-pressed") == "true" and one("dare")[0].get("warm") is True, "after a reload it is still on")
    # what they write now comes first, and what was there before waits
    pg.locator(".td-heart").click()
    ok(pg.locator(".td-heart").get_attribute("aria-pressed") == "false" and pg.locator(".truth-room").get_attribute("data-heat") == "3", "off: the room is as hot as the level again")
    write = lambda text: (TD.more(pg, "加题"), pg.wait_for_selector(".own-form input"), pg.locator(".own-form input").fill(text), pg.locator(".own-form button[type=submit]").click(), TD.back(pg))
    write("开之前写的一题")
    pg.locator(".td-heart").click()
    write("开之后写的一题")
    said = []
    for _ in range(2):
        spin(pg)
        pick(pg, "truth")
        pg.wait_for_timeout(600)
        said.append(card_text(pg))
        TD.done(pg)
        pg.wait_for_timeout(700)
    ok(said[0] == "开之后写的一题" and said[1] != "开之前写的一题", f"the heart on: what they write now comes first, what they wrote before waits ({said})")
    pg.locator(".td-heart").click()
    cold = [one(k)[0] for k in ("truth", "dare", "dare", "truth", "dare", "truth")]
    ok(not all(c.get("warm") for c in cold), f"off: all kinds of cards again ({[bool(c.get('warm')) for c in cold]})")
    ok(not pg._errs, f"the heart on one phone: no page errors {pg._errs[:3]}")
    ctx.close()
    # a family table has no levels, and the heart
    ctx, pg = phone(browser, "zh")
    ctx.add_init_script("(() => { const k = 'lazysusan.settings.v1', s = JSON.parse(localStorage.getItem(k) ?? '{}'); s.family = true; localStorage.setItem(k, JSON.stringify(s)); })()")
    open_single(pg)
    ok(pg.locator(".td-heat").count() == 0 and pg.locator(".td-heart").inner_text() == "只玩走心", "a family: the heart alone, in full")
    pg.locator(".td-heart").click()
    pg.wait_for_timeout(400)
    spin(pg)
    pick(pg, "truth")
    pg.wait_for_timeout(700)
    ok(pg.locator(".td-warm").count() == 1, f"...and a warm card ({card_text(pg)})")
    shot(pg, "heart-family")
    ctx.close()
    # a table with a TV: the host's to turn on, and every screen goes with it
    host, guests_, code = T.seat_table(browser, ["小明", "Ann", "Ben"])
    everyone = [host] + guests_
    tv = browser.new_context(viewport={"width": 1600, "height": 900}).new_page()
    tv._errs = []
    tv.on("pageerror", lambda e: tv._errs.append(str(e)))
    tv.goto(BASE + f"/tv/{code}", wait_until="networkidle")
    T.start_game(host, everyone, "truth")
    screens_ = everyone + [tv]
    for x in screens_:
        ready(x)
    ok(host.locator(".td-heart").count() == 1 and not any(g.locator(".td-heart").count() for g in guests_), "at a table only the host has the heart")
    host.locator(".td-heart").click()
    ok(T.until(lambda: all(x.locator(".truth-room").get_attribute("data-heat") == "heart" for x in screens_), 5000), "on: every phone and the TV by candlelight")
    ok(all("走心" in g.locator(".td-heat").inner_text() for g in guests_) and tv.locator(".tvtd-flames.is-heart").count() == 1, f"...and every one says so ({[g.locator('.td-heat').inner_text() for g in guests_]}, {tv.locator('.tvx-round-name').first.inner_text()!r})")
    shot(tv, "heart-tv")
    shot(guests_[0], "heart-guest")
    by = {T.me(x): x for x in everyone}
    for kind in ("truth", "dare", "truth"):
        spinner = by[T.view(host)["spinner"]]
        T.until(lambda: dock(spinner).last.is_enabled(), 9000)
        TD.spin(spinner)
        T.until(lambda: T.view(host)["phase"] == "choose", 20000)
        up = by[T.view(host)["chosen"]]
        T.until(lambda: TD.may_pick(up), 20000)
        pick(up, kind)
        T.until(lambda: T.view(host)["phase"] == "card", 6000)
        up.wait_for_timeout(1200)
        ok(T.view(host).get("warm") is True and all(x.evaluate(HEART) for x in screens_), f"at the table with the heart on, {kind}: {T.view(host)['prompt']['zh']}")
        TD.done(up)
        T.until(lambda: T.view(host)["phase"] == "spin", 9000)
        host.wait_for_timeout(600)
    host.locator(".td-heart").click()
    ok(T.until(lambda: all(x.locator(".truth-room").get_attribute("data-heat") == "1" for x in screens_), 5000) and tv.locator(".tvtd-flames.is-heart").count() == 0, "off: every screen is back")
    for x in screens_:
        errs = [e for e in getattr(x, "_errs", []) if "Content Security" not in e]
        ok(not errs, f"the heart at a table: no page errors {errs[:2]}")
        x.context.close()


if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch()
        if "single" in ONLY:
            single(browser)
            heard_late(browser)
            late_table(browser)
            no_glass(browser)
        if "seats" in ONLY:
            seats(browser)
        if "screens" in ONLY:
            screens(browser)
        if "stuck" in ONLY:
            stuck(browser)
        if "small" in ONLY:
            whisper_small(browser)
            english(browser)
        if "cards" in ONLY:
            cards(browser)
        if "world" in ONLY:
            world(browser)
        if "guests" in ONLY:
            guests(browser)
        if "follow" in ONLY:
            follow(browser)
        if "songs" in ONLY:
            songs(browser)
        if "feasts" in ONLY:
            feasts(browser)
        if "pictures" in ONLY:
            pictures(browser)
        if "tongues" in ONLY:
            tongues(browser)
        if "warm" in ONLY:
            warm(browser)
            only_warm(browser)
            ai_cards(browser)
        if "online" in ONLY:
            online(browser)
        if "ending" in ONLY:
            ending(browser)
        if "chairs" in ONLY:
            chairs(browser)
        if "toys" in ONLY:
            toys(browser)
        browser.close()

    print("\n" + (f"{len(fails)} FAILED:\n  " + "\n  ".join(fails) if fails else "all passed"))
    sys.exit(1 if fails else 0)
