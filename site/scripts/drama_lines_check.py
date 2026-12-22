"""戏精大赏: every line in the book is read in one look. On five sizes of phone, on the one phone and on
an actor's own (with something to slip in under it), nobody scrolls in the middle of a line: the card
climbs over the stage's feet and then the words get smaller (src/party/drama/oneLook.ts). Run it after
writing lines (src/data/dramaScripts*.ts). Against the local dev servers (site/README.md).

usage: python3 scripts/drama_lines_check.py [base_url] [zh|en ...] [one|own]
"""
import collections, os, sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from drama_table import MAIN, errors, fails, ok, one_phone, past_lots, press, read_cards, shot, sides, table, turn_card, until  # noqa: E402

OUT = os.environ.get("SHOTS", "/tmp/drama")
# in Safari with its bars: 14 and 15, Plus and Max; the SE; a small Android; the first SE
SIZES = [(390, 664), (393, 749), (375, 553), (360, 640), (320, 568)]

# the lines of every scene with company, put on the card one after another, and how the card took each
EACH = """async ([lang, own]) => {
  const { SCRIPTS } = await import('/src/data/dramaScripts.ts');
  const { INNOCENT } = await import('/src/data/dramaScriptIds.ts');
  const card = document.querySelector('.dm-cue.is-mine'), say = card?.querySelector('.dm-cue-say'), ask = card?.querySelector('.dm-cue-ask');
  if (!ask) return null;
  const extra = card.querySelector('.dm-cue-extra'), to = ask.querySelector('.dm-cue-to').outerHTML;
  const safe = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const key = () => document.querySelector('.dm-dock .btn, .game-actions .btn').getBoundingClientRect().top;
  const out = [];
  for (const [id, book] of Object.entries(SCRIPTS)) if (book.roles.length > 1) for (const r of book.roles) r.steps.forEach((st, k) => {
    const n = lang === 'zh' ? Array.from(st.say.zh).length : st.say.en.length / 2.4;
    say.dataset.size = n <= 18 ? 'xl' : n <= 34 ? 'lg' : 'md';
    say.innerHTML = safe(st.say[lang]);
    ask.innerHTML = to + safe(st.ask[lang]);
    if (extra) {
      const two = own && (k === 1 || k === 2) ? [book.culprit[k - 1][lang], INNOCENT[k - 1][lang]] : [];
      extra.style.display = two.length ? '' : 'none';
      extra.lastElementChild.textContent = two.sort((a, b) => b.length - a.length)[0] ?? '';
    }
    window.dispatchEvent(new Event('resize'));
    const c = card.getBoundingClientRect();
    out.push({ at: `${id} ${k + 1}`, under: Math.round(c.bottom + scrollY - key()), up: Math.round(-parseFloat(card.style.marginTop || 0)), smaller: Number(card.dataset.tight || 0), say: parseFloat(getComputedStyle(say).fontSize), ask: parseFloat(getComputedStyle(ask).fontSize) });
  });
  return out;
}"""


def good(cond, msg):
    ok(cond, msg)
    return bool(cond)


def measure(pg, lang, own):
    where = "an actor's own phone" if own else "one phone"
    for w, h in SIZES:
        pg.set_viewport_size({"width": w, "height": h})
        pg.wait_for_timeout(400)
        got = pg.evaluate(EACH, [lang, own])
        if not got:
            ok(False, f"{where}, {lang}, {w}x{h}: a line and its question on the card")
            continue
        low = max(got, key=lambda x: x["under"])
        n = collections.Counter(x["smaller"] for x in got)
        ok(low["under"] <= 0, f"{where}, {lang}, {w}x{h}: none of {len(got)} lines under the button ({low['at']}: {low['under']}); "
                              f"{sum(1 for x in got if x['up'])} over the stage's feet, at most {max(x['up'] for x in got)}px; "
                              f"sizes {dict(sorted(n.items()))}, never under {min(x['say'] for x in got):.0f} and {min(x['ask'] for x in got):.0f}px")


def on_one_phone(b, lang):
    pg = one_phone(b, 6, lang, name=f"lines-{lang}")
    press(pg)
    past_lots(pg)
    pg.wait_for_timeout(600)
    if pg.locator(".dm-story").count():
        press(pg)
        pg.wait_for_timeout(700)
    while pg.locator(".dm-card-back").count():
        turn_card(pg)
        press(pg, 200)
        pg.wait_for_timeout(700)
    ok(until(lambda: pg.locator(".dm-cue.is-mine .dm-cue-ask").count() == 1, 9000), "a line, and whom to ask")
    measure(pg, lang, False)
    shot(pg, OUT, "lines-one")
    errors([pg])
    pg.context.close()


def on_their_own(b, lang):
    tv, phones = table(b, 6, lang)
    press(phones[0])
    past_lots(phones[0])
    phones[0].wait_for_timeout(500)
    actors, _ = sides(phones)
    read_cards(actors, phones[0])
    until(lambda: any(a.locator(".dm-cue.is-mine").count() for a in actors), 9000)
    # the first round, said: from the second on there's something to slip in
    for who in actors:
        who.wait_for_timeout(900)
        who.locator(MAIN).last.click(timeout=6000)
    until(lambda: any(a.locator(".dm-cue-extra").count() for a in actors), 6000)
    mine = next((a for a in actors if a.locator(".dm-cue.is-mine").count()), None)
    if good(mine is not None and mine.locator(".dm-cue-extra").count() == 1, "the second round: a line, a question, and something to slip in"):
        measure(mine, lang, True)
        shot(mine, OUT, "lines-own")
    errors([tv, *phones])
    for x in [tv, *phones]:
        x.context.close()


with sync_playwright() as p:
    b = p.chromium.launch()
    parts = [a for a in sys.argv[1:] if a in ("one", "own")] or ["one", "own"]
    for lang in [a for a in sys.argv[1:] if a in ("zh", "en")] or ["zh", "en"]:
        if "one" in parts:
            on_one_phone(b, lang)
        if "own" in parts:
            on_their_own(b, lang)
    b.close()
print(f"\n{len(fails)} failure(s)" if fails else "\nall good")
sys.exit(1 if fails else 0)
