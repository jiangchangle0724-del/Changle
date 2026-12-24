"""朗读: the reader's page goes by itself (Reader.tsx, along.ts, ear.ts, follow.ts).

A pretend listener stands in for the phone's speech recognition: it "hears" the lines on the page at a
reader's pace, a moment late and with wrong characters now and then, and ends its session every so often
as a phone's does. Then a phone that only hears that there's a voice, one that's refused, one that
doesn't listen, and a table with a TV.

    python3 scripts/drama_read_check.py [http://127.0.0.1:5173/] [zh|en] [out folder] [--6]
"""
import os, sys, time

sys.path.insert(0, os.path.dirname(__file__))
from drama_table import LANG, fails, ok, one_phone, past_lots, phase, pick_show, press, table, until, view  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

OUT = next((a for a in sys.argv[1:] if a.startswith("/")), None)
ONLY = next((a[2:] for a in sys.argv[1:] if a.startswith("--")), "")  # --1 to --6: one part of it
zh = LANG == "zh"

# hears what is on the page: `__hear(perSecond, wrong)` starts reading it out
EAR = """
(() => {
  let live = null, said = '', from = 0;
  class R {
    constructor() { this.results = []; }
    start() { live = this; from = said.length; window.__opens = (window.__opens || 0) + 1; setTimeout(() => this.onstart && this.onstart(), 60); }
    abort() { if (live === this) live = null; setTimeout(() => this.onend && this.onend(), 20); }
    stop() { this.abort(); }
  }
  window.SpeechRecognition = window.webkitSpeechRecognition = R;
  window.__lang = () => live && live.lang;
  const tell = () => { if (live && live.onresult) { const t = said.slice(from); if (t) live.onresult({ results: [Object.assign([{ transcript: t }], { isFinal: false })] }); } };
  window.__hear = (cps, wrong, stopAt = 1) => {
    const text = [...document.querySelectorAll('.dm-ra-words .dm-sr')].map((x) => x.textContent.replace(/（[^）]*）|\\([^)]*\\)/g, '')).join(' ');
    const zh = /[\\u4e00-\\u9fff]/.test(text);
    const units = zh ? [...text.replace(/[^\\u4e00-\\u9fffA-Za-z0-9]/g, '')] : text.split(/\\s+/);
    const end = Math.floor(units.length * stopAt);
    let k = 0, n = 0; const t0 = performance.now(), k0 = window.__k || 0;
    window.__units = units.length;
    clearInterval(window.__reading);
    window.__reading = setInterval(() => {
      const want = Math.min(end, k0 + Math.floor((performance.now() - t0) / 1000 * cps));
      window.__said = want;
      const late = Math.max(k0, want - Math.round(cps * 0.35));
      for (k = Math.max(k, k0); k < late || (want === end && k < end); k++) {
        if (Math.random() < 0.04) continue;
        said += (zh ? '' : ' ') + (Math.random() < wrong ? (zh ? '嗯' : 'uh') : units[k]);
      }
      window.__k = k;
      tell();
      // a phone ends the session now and then
      if (++n % 45 === 0 && live) { const x = live; live = null; x.onend && x.onend(); }
    }, 180);
  };
  window.__hush = () => clearInterval(window.__reading);
})();
"""
NO_WORDS = "delete window.SpeechRecognition; delete window.webkitSpeechRecognition; Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined}); Object.defineProperty(window,'SpeechRecognition',{value:undefined});"
NO_MIC = "navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'));"


def lit(pg):
    return pg.evaluate("document.querySelectorAll('.dm-ra-words i.is-said').length")


def total(pg):
    return pg.evaluate("document.querySelectorAll('.dm-ra-words i').length")


def wide(pg):
    """What pokes out of the phone, or can be scrolled sideways."""
    return pg.evaluate(
        """() => {
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page');
      const b = document.querySelector('.dm-ra-words');
      if (b && b.scrollWidth > b.clientWidth + 1) out.push('words ' + b.scrollWidth + '>' + b.clientWidth);
      for (const i of document.querySelectorAll('.dm-ra-words i')) { const r = i.getBoundingClientRect(); if (r.right > innerWidth || r.left < 0) { out.push('word ' + i.textContent); break; } }
      return out;
    }"""
    )


def row(pg):
    """Where the next word to say is in its window, 0 (top) to 1."""
    return pg.evaluate(
        """() => { const b = document.querySelector('.dm-ra-words'), i = b && b.querySelector('i:not(.is-said)'); if (!i) return null; const r = i.getBoundingClientRect(), q = b.getBoundingClientRect(); return (r.top - q.top) / q.height; }"""
    )


def to_reading(b, init=None, ear=True, w=390, h=664, name="solo", calm=False, perms=None):
    pg = one_phone(b, 4, w=w, h=h, name=name, calm=calm)
    if init:
        pg.add_init_script(init)
        pg.reload(wait_until="networkidle")
        pg.wait_for_selector(".dm-bills")
        pg.wait_for_timeout(800)
    pick_show(pg, "read")
    press(pg)
    past_lots(pg)
    press(pg, 1200)
    until(lambda: pg.locator(".dm-readcard").count() == 1, 6000)
    pg.wait_for_timeout(400)
    sw = pg.locator(".dm-ra-ask .ui-switch, .dm-ra-ask button, .dm-ra-ask [role=switch]").first
    if not ear and sw.count():
        sw.click()
        pg.wait_for_timeout(200)
    return pg


def shoot(pg, tag):
    if OUT:
        os.makedirs(OUT, exist_ok=True)
        pg.screenshot(path=os.path.join(OUT, f"read-{LANG}-{tag}.png"))


with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"])

    # 1. it listens, and keeps up
    if ONLY in ("", "1"):
        pg = to_reading(b, EAR)
        ok(pg.locator(".dm-ra-ask").count() == 1, "the card says it will listen, and lets them say no")
        shoot(pg, "0card")
        press(pg)
        ok(until(lambda: pg.locator(".dm-ra-words").count() == 1, 5000), "one tap, and the words are up")
        pg.wait_for_timeout(700)
        shoot(pg, "1start")
        ok(lit(pg) == 0 and "is-live" in (pg.locator(".dm-ra-hold").get_attribute("class") or ""), "listening, and nothing lit before a word is said")
        ok(pg.evaluate("window.__lang()") == ("zh-CN" if zh else "en-US"), "in the language on the page")
        ok(not wide(pg), f"nothing runs off the side {wide(pg)}")
        n = total(pg)
        pg.evaluate("([a,b]) => window.__hear(a,b)", [9 if zh else 5.5, 0.08])
        worst, rows = 0, []
        t0 = time.time()
        snap = False
        while time.time() - t0 < 100 and pg.locator(".dm-ra-words").count():
            s = pg.evaluate("[window.__said / window.__units, document.querySelectorAll('.dm-ra-words i.is-said').length]")
            if s[1] < n * 0.98:
                worst = max(worst, abs(s[0] - s[1] / n) * n)
                r = row(pg)
                if r is not None:
                    rows.append(r)
            if not snap and s[0] and s[0] > 0.45:
                snap = True
                shoot(pg, "2middle")
            if pg.locator(".dm-ra-done.is-over").count():
                shoot(pg, "3over")
                break
            pg.wait_for_timeout(250)
        ok(snap and worst < (26 if zh else 14), f"it stays with the reader (never more than {worst:.0f} of {n} pieces off)")
        mid = rows[len(rows) // 5 : -3]
        ok(bool(mid) and all(-0.02 <= r <= 0.72 for r in rows), f"the next word is always in sight ({min(rows):.2f} to {max(rows):.2f} of the way down)")
        ok(pg.evaluate("window.__opens") > 1, "the phone ends its listening now and then; it goes on")
        ok(until(lambda: pg.locator(".dm-ra-words").count() == 0 and pg.locator(".dm.is-acting").count() == 0, 9000), "after the last word it goes to the stars by itself")
        ok(pg.evaluate("window.__ear.state") == "off", "and nothing is listening any more")
        shoot(pg, "4after")
        ok(not pg._errs, f"no errors {pg._errs[:2]}")
        pg.close()

    # 2. a pause, a tap on a word, and the other way
    if ONLY in ("", "2"):
        pg = to_reading(b, EAR, name="solo2")
        press(pg)
        until(lambda: pg.locator(".dm-ra-words").count() == 1, 5000)
        pg.wait_for_timeout(900)
        pg.evaluate("([a,b]) => window.__hear(a,b,0.3)", [9 if zh else 5.5, 0])
        pg.wait_for_timeout(3500)
        pg.locator(".dm-ra-hold").click()
        at = lit(pg)
        pg.wait_for_timeout(1500)
        ok(abs(lit(pg) - at) <= 3 and at > 3, "a tap on the button: it waits")
        shoot(pg, "5held")
        pg.locator(".dm-ra-hold").click()
        pg.wait_for_timeout(300)
        third = pg.locator(".dm-ra-words p").nth(2)
        first = int(third.locator("i[data-k]").first.get_attribute("data-k"))
        third.locator("i[data-k]").first.click()
        pg.wait_for_timeout(250)
        ok(abs(lit(pg) - first) <= 2, "a tap on a word: from there")
        pg.locator(".dm-ra-way .dm-act-link").click()
        pg.wait_for_timeout(300)
        ok(pg.locator(".dm-ra-pace").count() == 1 and pg.evaluate("window.__ear.state") == "off", "not listening: it goes at a pace, and the ear is shut")
        a1 = lit(pg)
        pg.wait_for_timeout(3000)
        a2 = lit(pg)
        ok(a2 > a1 + 4, f"by itself ({a1} to {a2} in three seconds)")
        shoot(pg, "6pace")
        pg.locator(".dm-ra-pace button").nth(2).click()
        pg.wait_for_timeout(3000)
        a3 = lit(pg)
        ok(a3 - a2 > (a2 - a1) * 0.95, f"faster when asked ({a3 - a2} against {a2 - a1})")
        pg.locator(".dm-ra-done").click()
        ok(until(lambda: pg.locator(".dm-ra-words").count() == 0 and pg.locator(".dm.is-acting").count() == 0, 4000), "done, whenever they say so")
        ok(not pg._errs, f"no errors {pg._errs[:2]}")
        pg.close()

    # 3. no words to be had: the voice alone (Chromium's pretend microphone beeps once a second)
    if ONLY in ("", "3"):
        pg = to_reading(b, NO_WORDS, name="solo3")
        shoot(pg, "7voicecard")
        press(pg)
        until(lambda: pg.locator(".dm-ra-words").count() == 1, 5000)
        ok(until(lambda: pg.evaluate("window.__ear.state") == "voice", 5000), "no speech recognition here: it listens for a voice")
        pg.wait_for_timeout(5000)
        ok(lit(pg) >= 2, f"and moves on while there is one ({lit(pg)} lit)")
        pg.locator(".dm-ra-done").click()
        until(lambda: pg.locator(".dm-ra-words").count() == 0, 4000)
        ok(not pg._errs, f"no errors {pg._errs[:2]}")
        pg.close()

    # 4. refused
    if ONLY in ("", "4"):
        pg = to_reading(b, NO_WORDS + NO_MIC, name="solo4")
        press(pg)
        until(lambda: pg.locator(".dm-ra-words").count() == 1, 5000)
        ok(until(lambda: pg.locator(".dm-ra-pace").count() == 1, 5000), "refused: it goes at a pace, and says so")
        pg.wait_for_timeout(6500)
        ok(lit(pg) > 4, "by itself")
        shoot(pg, "8refused")
        pg.close()

    # 5. every size of phone
    if ONLY in ("", "5"):
        for w, h in [(320, 568), (360, 640), (375, 553), (393, 759), (430, 932), (844, 390)]:
            pg = to_reading(b, EAR, w=w, h=h, name=f"s{w}")
            press(pg)
            until(lambda: pg.locator(".dm-ra-words").count() == 1, 5000)
            pg.wait_for_timeout(800)
            pg.evaluate("([a,b]) => window.__hear(a,b)", [14 if zh else 9, 0])
            pg.wait_for_timeout(3600)
            box = pg.evaluate("""() => { const r = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; }; return { words: r('.dm-ra-words'), way: r('.dm-ra-way'), hold: r('.dm-ra-hold'), done: r('.dm-ra-done'), sy: scrollY, H: innerHeight, page: document.documentElement.scrollHeight, body: (() => { const b = document.querySelector('.game-body'); return b.scrollHeight - b.clientHeight; })() }; }""")
            ok(not wide(pg), f"{w}x{h}: nothing off the side {wide(pg)}")
            ok(box["words"][1] >= 0 and box["way"][3] <= box["hold"][1] + 1 and box["hold"][3] <= h and box["body"] <= 0 and box["page"] <= h, f"{w}x{h}: the words, the way and the buttons all on one screen {box}")
            shoot(pg, f"size-{w}x{h}")
            pg.close()

    # 6. a table with a TV: the reader's phone goes by itself, and the others see each line as they get to it
    if ONLY in ("", "6"):
        tv, ph = table(b, 4, init=EAR)
        host = ph[0]
        pick_show(host, "read")
        press(host)
        ok(until(lambda: phase(host) == "brief", 9000), "the table is on")
        until(lambda: any(x.locator(".dm-readcard").count() for x in ph), 15000)
        reader = next(x for x in ph if x.locator(".dm-readcard").count())
        press(reader)
        ok(until(lambda: reader.locator(".dm-ra-words").count() == 1, 6000), "the reader's phone has the words")
        other = next(x for x in ph if x is not reader)
        reader.wait_for_timeout(900)
        reader.evaluate("([a,b]) => window.__hear(a,b)", [10 if zh else 6, 0.05])
        seen, off = set(), 0
        t0 = time.time()
        while time.time() - t0 < 90 and reader.locator(".dm-ra-words").count():
            mine = reader.evaluate("[...document.querySelectorAll('.dm-ra-words p')].findIndex((p) => p.classList.contains('is-on'))")
            there = ((view(other) or {}).get("cue") or {}).get("i")
            if there is not None and mine >= 0:
                seen.add(there)
                off = max(off, abs(there - mine))
            if len(seen) == 4:
                shoot(tv, "9tv")
                shoot(other, "9other")
                shoot(reader, "9reader")
            reader.wait_for_timeout(300)
        n = len(((view(other) or {}).get("read") or {}).get("lines") or []) or 1
        ok(len(seen) >= n - 2 and off <= 1, f"every line reached the table ({len(seen)} of {n}, never more than {off} behind)")
        ok(until(lambda: phase(other) in ("vote", "reveal"), 9000), "and after the last word, everyone gives stars")
        for x in [tv, *ph]:
            ok(not x._errs, f"no errors {x._errs[:2]}")
    b.close()

print("\nall good" if not fails else f"\n{len(fails)} FAILED:\n" + "\n".join(fails))
sys.exit(1 if fails else 0)
