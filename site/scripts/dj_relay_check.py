"""打碟 · DJ Booth: 禁词接歌 (Dec 24), a whole match at a table: a TV, four phones that sing and one that watches, every
step pressed on the phones as people would. Who sees which word, the turns and picks, 不算, the three songs to sing from
and a listen to one, a call, a late call, time running out, a round taken back, the drinks, the winners, the music held and carried on, a phone too small for it.

Needs the two local servers (site/README.md).
usage: python3 scripts/dj_relay_check.py [zh|en] [--axe]
"""
import os, re, sys, time
from dj_night import *  # noqa: F401,F403
from dj_night import L, LANG, deck, new_tv, ok, open_tv, said, shot, sit, sync_playwright, tell, until, fails, ask

AXE = "--axe" in sys.argv
names = ["小北", "Mia", "阿杰", "Yuki", "老王"] if LANG == "zh" else ["Ben", "Mia", "Alexandria", "Yuki", "Tom"]


def axe(pg, name):
    if not AXE:
        return
    pg.add_script_tag(path=os.path.join(os.path.dirname(__file__), "..", "node_modules", "axe-core", "axe.min.js"))
    pg.wait_for_timeout(500)
    bad = pg.evaluate("async () => (await axe.run({ exclude: ['.table-btn'] }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map((v) => v.id + ': ' + v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', '))")
    ok(not bad, f"axe on {name}: {bad or 'nothing'}")


def small(pg, name):
    """whatever a finger is meant for in the game is at least 44 by 44, and nothing lies under anything else"""
    bad = pg.evaluate("""() => [...document.querySelectorAll('.rl button')].filter((b) => b.getClientRects().length && !b.closest('dialog')).filter((b) => {
      const r = b.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) return true;
      if (r.top < 0 || r.bottom > innerHeight + 1) return true;
      const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(at && (at === b || b.contains(at))); }).map((b) => b.innerText.slice(0, 20) + ' ' + JSON.stringify(b.getBoundingClientRect()))""")
    ok(not bad, f"{name}: every button in reach and big enough {bad or ''}")
    # (Steve's phone on Dec 25: the red button lay over the ring's seconds, the hints over the line to sing)
    over = pg.evaluate("""() => {
      const all = [...document.querySelectorAll('.rl-head, .rl-kicker, .rl h2, .rl-ask, .rl-sign, .rl-secs, .rl-hint, .rl-foot, .rl-secret, .rl-own, .rl-both, .rl-late, .rl-catch, .rl-pick, .rl-faces, .rl-acts .ui-button')]
        .filter((e) => e.getClientRects().length && !e.closest('dialog') && (!e.classList.contains('rl-secs') || e.textContent)).map((e) => [e, e.getBoundingClientRect()]);
      const out = [];
      for (const [e, r] of all) if (r.top < -1 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1) if (!e.closest('.rl-faces')) out.push(e.className + ' is off the screen ' + Math.round(r.top) + '-' + Math.round(r.bottom));
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const [a, x] = all[i], [b, y] = all[j]; if (a.contains(b) || b.contains(a)) continue;
        const w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
        if (w > 2 && h > 2 && !(a.classList.contains('rl-sign') && b.classList.contains('rl-secs'))) out.push(`${a.className} and ${b.className}: ${Math.round(w)} by ${Math.round(h)}`);
      }
      const cut = [...document.querySelectorAll('.rl-hint b')].filter((e) => e.scrollHeight > e.clientHeight + 2).map((e) => 'cut: ' + e.textContent);
      return out.concat(cut); }""")
    ok(not over, f"{name}: nothing over anything else, nothing cut off {over or ''}")


DRANK = re.compile(L("我喝了|继续|做完了", "I drank|Continue|Done"))


def drunk():
    """whoever has a glass in front of them empties it (it may go by itself first)"""
    for x in ph:
        for _ in range(3):
            c = x.get_by_role("button", name=DRANK)
            if not c.count():
                break
            try:
                c.first.click(timeout=2500)
            except Exception:  # noqa: BLE001
                pass
            x.wait_for_timeout(400)


with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    tv = new_tv(b)
    code = open_tv(tv)
    tv.get_by_role("button", name=re.compile("开始派对|Start the party")).first.click()
    ph = [sit(b, code, n) for n in names]
    ids = [x.evaluate("() => window.__room.you") for x in ph]
    r = lambda x=None: (x or ph[4]).evaluate("() => window.__room.game.relay")
    at = lambda what, ms=5000: until(lambda: (r() or {}).get("at") == what, ms)
    of = lambda side: [i for i in range(4) if ids[i] in r()["teams"][side]]
    press = lambda i, sel, **k: ph[i].locator(sel).first.click(**k)
    btn = lambda i, zh, en: ph[i].locator(".rl").get_by_role("button", name=re.compile(L(zh, en))).first

    print("== a song on, then the game")
    ask(ph[0], L("月亮代表我的心", "Fly Me to the Moon"))
    ok(until(lambda: (deck(tv) or {}).get("song"), 40000), "a song plays")
    ph[0].locator(".djr-tabs button").nth(2).click()
    ph[0].locator(".rl-card").click()
    ok(until(lambda: ph[0].locator(".rl-setup .rl-chip").count() == 5, 4000), "everyone's dealt into a team")
    # the last one steps out: red, blue, watching
    chip = lambda i: ph[0].locator(".rl-setup .rl-chip", has_text=names[i]).first
    where = lambda i: ph[0].evaluate("(n) => { const c = [...document.querySelectorAll('.rl-setup .rl-chip')].find((x) => x.innerText.includes(n)).closest('.rl-side'); return c.classList.contains('is-a') ? 'a' : c.classList.contains('is-b') ? 'b' : '-'; }", names[i])
    for i, want in enumerate(["a", "a", "b", "b", "-"]):
        for _ in range(3):
            if where(i) != want:
                chip(i).click()
                ph[0].wait_for_timeout(120)
    ok([where(i) for i in range(5)] == ["a", "a", "b", "b", "-"], "a tap moves a name: red, blue, watching")
    shot(ph[0], "relay-0-setup")
    axe(ph[0], "the teams")
    ph[0].locator(".rl-setup").get_by_role("button", name=L("开始", "Start"), exact=True).click()
    ok(at("ready"), "the first round's word is out")
    ok(until(lambda: deck(tv).get("paused"), 3000), "the song is held")
    ok(until(lambda: tv.locator(".rlt").count() == 1, 3000) and tv.locator(".rlt .rl-face strong").inner_text().replace("\n", " ") == r()["say"], f"the TV's sign says it: {r()['say']}")
    ok(all(ph[i].locator(".rl").count() == 1 for i in range(4)), "every singer's phone turns to the game by itself")
    ok(ph[4].locator(".rl").count() == 0 and ph[4].locator(".djr-nudge.is-relay").count() == 1, "whoever watches keeps their page, with a way in")
    ph[4].locator(".djr-nudge.is-relay").click()
    ok(until(lambda: ph[4].locator(".rl").count() == 1, 3000), "and goes in by it")

    print("== who sees which word")
    bans = r(ph[4])["bans"]
    ok(bool(bans.get("a") and bans.get("b")), f"whoever watches knows both ({bans})")
    page = lambda i: ph[i].evaluate("() => document.querySelector('.rl').innerText + JSON.stringify(window.__room.game.relay.bans)")
    for i in range(4):
        side = "a" if i < 2 else "b"
        foe = "b" if side == "a" else "a"
        ok(bans[foe] in ph[i].locator(".rl-secret b").all_inner_texts() and side not in r(ph[i])["bans"], f"{names[i]} sees the other team's word, and isn't sent their own")
    ok(not r(tv)["bans"] and tv.locator(".rlt-ban strong").count() == 0, "the TV shows neither")
    shot(tv, "relay-1-ready-tv")
    first = r()["who"]
    i = ids.index(first)
    shot(ph[i], "relay-1-ready-first")
    shot(ph[4], "relay-1-ready-watching")
    axe(ph[i], "getting ready")
    word = r()["say"]
    btn(i, "换一个", "Another").click()
    ok(until(lambda: r()["say"] != word, 3000) and r()["swaps"] == 2, "another word, two left")

    print("== singing")
    i = ids.index(r()["who"])
    btn(i, "开唱", "start singing").click()
    ok(at("sing"), "someone sings")
    ok(until(lambda: tv.locator(".rlt.is-sing .rlt-singer").count() == 1, 3000) and names[i] in said(tv, ".rlt-line strong"), f"the TV has {names[i]} out in front")
    mine = "a" if i < 2 else "b"
    foes = [j for j in range(4) if ("a" if j < 2 else "b") != mine]
    ok(until(lambda: ph[i].locator(".rl-faces button").count() == 2, 3000), "whoever sings picks who's next, of two")
    ok(r(ph[foes[0]])["bans"][mine] in ph[foes[0]].locator(".rl-catch").inner_text(), "the other team's button has the word on it")
    for w, h in ((393, 659), (375, 553), (360, 640), (430, 739), (390, 844)):
        for x, n in ((ph[i], "the singer's phone"), (ph[foes[0]], "a listener's"), (ph[4], "a watcher's")):
            x.set_viewport_size({"width": w, "height": h})
            x.wait_for_timeout(250)
            small(x, f"{n} at {w} by {h}")
    shot(ph[i], "relay-2-sing-me")
    shot(ph[foes[0]], "relay-2-sing-them")
    shot(ph[4], "relay-2-sing-watching")
    axe(ph[i], "singing")
    axe(ph[foes[0]], "listening")
    btn(foes[0], "不算", "count").click()
    ok(until(lambda: r().get("nope"), 3000) and until(lambda: tv.locator(".rlt-nope").count() == 1, 2000), "不算: on the TV too")

    print("== three songs to sing from")
    songs = lambda j: ph[j].locator(".rl-hint b").all_inner_texts()
    mate = next(j for j in range(4) if j != i and j not in foes)
    ok(len(songs(i)) == 3 and songs(mate) == songs(i), f"the same three on their team's phones: {songs(i)}")
    ok(all(ph[j].locator(".rl-hint").count() == 0 for j in (*foes, 4)), "and on nobody else's")
    till = r()["till"]
    # (what a phone hears: the page's own player)
    ph[i].evaluate("() => { const was = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.__clip = this; return was.call(this); }; }")
    ph[i].locator(".rl-hint").first.click()
    ok(until(lambda: r()["till"] == till + 10000, 3000), "one listened to: ten seconds more")
    ok(until(lambda: ph[i].evaluate("() => !!window.__clip && /audio-ssl\\.itunes\\.apple\\.com/.test(window.__clip.src)"), 2000), "its best part, from Apple")
    plays = until(lambda: ph[i].evaluate("() => window.__clip.error || !window.__clip.paused && window.__clip.currentTime > 0.2"), 6000)
    print("   (plays here:", ph[i].evaluate("() => window.__clip.error ? 'no, this browser has no AAC' : [window.__clip.currentTime, window.__clip.src.split('#')[1]]"), ")")
    ok(until(lambda: tv.locator(".rlt-line em", has_text=L("听了一首提示", "is hearing a hint")).count() == 1, 3000), "the TV says why the clock has more on it")
    shot(ph[i], "relay-2-hear")
    ok(until(lambda: ph[i].locator(".rl-foot a[href*='music.apple.com']").count() == 1, 2000), "with a link to all of it on Apple Music")
    small(ph[i], "with a song playing")
    ph[mate].locator(".rl-hint").first.click()
    ph[mate].wait_for_timeout(600)
    ok(r()["till"] == till + 10000, "the same one on a teammate's phone: no more time for it")
    was = songs(i)
    ph[i].locator(".rl-foot button", has_text=L("换三首", "Three others")).click()
    ok(until(lambda: len(songs(i)) == 3 and not set(songs(i)) & set(was), 3000), f"three others when asked: {songs(i)}")
    ok(until(lambda: ph[i].locator(".rl-hint.is-on, .rl-hint.is-waiting").count() == 0, 2000) and ph[i].evaluate("() => window.__clip.paused"), "and what played stops")
    to = foes[1]
    ph[i].locator(".rl-faces button", has_text=names[to]).click()
    ok(until(lambda: r()["who"] == ids[to], 3000) and r()["chain"] == 1, f"sung: {names[to]}, picked, is on")
    ok(until(lambda: ph[to].locator(".rl h2.is-me").count() == 1, 3000), "and their phone says so")

    print("== the word was in it: called a moment later, then taken back")
    ok(until(lambda: ph[to].locator(".rl-late").count() == 1, 3000), "the line before can still be called")
    ph[to].wait_for_timeout(400)
    ok(ph[to].locator(".rl-hint").count() == 3, "their three songs are there with it")
    small(ph[to], "with that button too")
    shot(ph[to], "relay-3-late")
    press(to, ".rl-late")
    ok(at("out") and r()["out"]["who"] == ids[i], f"{names[i]} it is")
    ok(until(lambda: tv.locator(".rl-sign.is-ban").count() == 1, 3000), "the TV's sign turns to the word, struck through")
    ok(tv.locator(".rlt-ban.is-open strong").count() == 2, "both teams' tape comes off")
    tv.wait_for_timeout(900)
    shot(tv, "relay-3-caught-tv")
    shot(ph[i], "relay-3-caught-me")
    axe(ph[to], "a round lost")
    btn(to, "接着来", "Go on").click()
    ok(at("sing") and max(r()["score"].values()) == 0, "it wasn't sung after all: the round goes on, nobody's point")
    tv.wait_for_timeout(5600)
    ok(tv.locator(".tv-penalty, .pen-stamp, .tvp").count() == 0, "and nobody drinks for it")

    print("== nothing left to sing")
    ok(at("out", 40000) and r()["out"]["why"] == "time", "time ran out")
    lost = r()["out"]["side"]
    said_so = lambda: any(x.get_by_role("button", name=DRANK).count() for x in ph)
    ok(until(said_so, 9000), "the team drinks in a moment")
    drunk()
    ok(all(x.locator(".rl").count() == 1 for x in ph), "back to the game after it")
    btn(0, "下一局", "Next round").click()
    ok(at("ready") and r()["round"] == 2 and r()["turn"] == lost, "the second round: whoever lost goes first")

    print("== the match")
    btn(ids.index(r()["who"]), "开唱", "start singing").click()
    ok(at("sing"), "on they go")
    foe = next(j for j in range(4) if ids[j] not in r()["teams"][r()["turn"]])
    press(foe, ".rl-catch")
    ok(at("out") and max(r()["score"].values()) == 2, "caught: two rounds")
    ok(at("over", 12000), "that's the match")
    drunk()
    tv.wait_for_timeout(1500)
    shot(tv, "relay-4-over-tv")
    shot(ph[foe], "relay-4-over-won")
    small(ph[foe], "at the end")
    axe(ph[foe], "the end")
    btn(foe, "再来一局", "Play again").click()
    ok(at("ready") and r()["round"] == 1 and max(r()["score"].values()) == 0, "again, the same teams")
    btn(foe, "先去点歌", "Back to the songs").click()
    ok(until(lambda: ph[foe].locator(".djr-tabs").count() == 1 and ph[foe].locator(".rl").count() == 0, 3000), "the songs are a tap away, the game going on")
    ph[foe].locator(".djr-nudge.is-relay").click()
    ok(until(lambda: ph[foe].locator(".rl").count() == 1, 3000), "and the game a tap back")
    btn(foe, "不玩了", "End the game").click()
    ph[foe].locator(".rl-sure").click()
    ok(until(lambda: r() is None, 3000), "ended, asked once")
    ok(until(lambda: not deck(tv).get("paused"), 4000) and until(lambda: tv.locator(".rlt").count() == 0, 3000), "the song carries on where it was")
    ok(all(until(lambda: x.locator(".djr-tabs").count() == 1, 3000) for x in ph), "every phone is back on its page")
    spoken = [x["text"] for x in tv.evaluate("() => window.__said ?? []")]
    ok(len(spoken) >= 4, f"the TV said it out loud: {spoken}")
    ok(not tv._errs and not any(getattr(x, "_errs", []) for x in ph), f"no error on any page {tv._errs}")
    b.close()

print(f"\n{len(fails)} failed" if fails else "\nall passed")
sys.exit(1 if fails else 0)
