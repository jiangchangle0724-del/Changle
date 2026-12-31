"""一本正经 on the local site, opened wherever we like in a round, with a word, people and parts of our choosing (README.md)."""
import json, os, sys, time
from datetime import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
os.environ.setdefault("OUT", os.path.normpath(os.path.join(HERE, "..", "..", "local-shots", "serious-film")))
sys.path.insert(0, os.path.join(HERE, "..", "undercover_film"))
import camera  # noqa: E402  (its Film and its clock; what it films is ours)
from camera import BASE, OUT, STEP, Film  # noqa: E402

# (a phone at nine by sixteen; the captions have the place of the game's own top bar)
W, H = 432, 768
camera.W3, camera.H3, camera.S3 = W, H, 1080 / W
HEAD = 138
PEOPLE = [{"id": "a", "name": "阿强"}, {"id": "b", "name": "小美"}, {"id": "c", "name": "老王"}, {"id": "d", "name": "Kelly"}]
# the word of the post: its lines are in pictures.py (POSTS) and takes.py
CARD = os.environ.get("CARD", "pineapple-express")
# the day it is on the phone (what everybody wears goes by it), when that isn't today
WHEN = {"gn-touqing": "2027-02-05T20:00:00-07:00"}.get(CARD)
# four rounds for the last page: the post's word and three of its pack
EVENING = {"gn-touqing": ["gn-lohei", "gn-weiya", "gn-laoshu"]}.get(CARD, ["garburator", "keener", "gong-show"])
# every character a caption, a title or the end card is set in
WORDS = "菠萝快车是什么这是什么你信谁三二一翻开词典看看被骗了没瞎编的是老王原来不是火车每人一本词典别的都漏印了一本正经三个人都说知道信错人了玩完有一本今晚词典答案是住温哥华的请答题一个人你当裁判人多上台瞎编，！？：过年偷青先家里骂得越凶走运鼠嫁女尾牙捞起"

LISTEN = """async () => {
  window.__log = [];
  const core = await import('/src/lib/audio/core.ts');
  const { sfx } = await import('/src/lib/sfx.ts');
  const { cue } = await import('/src/party/straightface/sounds.ts');
  core.bus();
  // (a cue that plays other sounds later is written down as those)
  const own = new Set(['openBook', 'shutBook', 'gavel', 'slap', 'blank', 'truth', 'wipe', 'countIn']);
  for (const [k, o] of [['sfx', sfx], ['cue', cue]]) for (const n of Object.keys(o)) if (typeof o[n] === 'function' && (k === 'sfx' || own.has(n)))
    o[n] = (...args) => { window.__log.push([performance.now(), k, n, args.filter((x) => typeof x !== 'object' && typeof x !== 'function')]); return { set() {}, stop() {} }; };
  return core.audioRunning();
}"""

# a round of the real engine, brought to where a take begins: 老王 has the meaning, Kelly is the judge
ROUND = """async ([people, card, until, order, evening]) => {
  const e = await import('/src/shared/straightface/engine.ts');
  const { CARDS } = await import('/src/data/straightface.ts');
  const deps = { cards: CARDS.filter((c) => c.id === card) };
  const players = people.map((p, i) => ({ id: p.id, name: p.name, seat: i }));
  if (until.evening) {
    // four rounds, everybody the judge once: 小美 fools them all
    const words = { cards: CARDS.filter((c) => [card, ...evening].includes(c.id)) };
    for (let seed = 1; seed < 60000; seed++) {
      let g = e.createGame(players, { ...e.DEFAULT_OPTIONS, sideBets: false, maxRounds: 4 }, seed);
      const go = (ev) => { g = e.reduce(g, ev, words); };
      for (let i = 0; i < 4; i++) {
        go({ type: 'START_ROUND', level: 2 });
        const r = g.current;
        for (const id of [...r.peekQueue]) go({ type: 'PEEKED', playerId: id });
        while (g.phase === 'explain') go({ type: 'NEXT_SPEAKER' });
        const said = r.speakOrder.includes('b') && r.honestId !== 'b' ? 'b' : r.honestId;
        go({ type: 'ACCUSE', byPlayerId: r.judgeId, targetId: said });
        if (i < 3) go({ type: 'NEXT_ROUND' });
      }
      const s = g.scores;
      if (g.current.judgeId === 'b' || !(s.b > s.a && s.b > s.c && s.b > s.d)) continue;
      return { game: g, level: 2, point: true, termSeen: true, after: 'show', master: null };
    }
    throw new Error('no such evening');
  }
  for (let seed = 1; seed < 60000; seed++) {
    let g = e.reduce(e.createGame(players, { ...e.DEFAULT_OPTIONS, sideBets: false, maxRounds: 4 }, seed), { type: 'START_ROUND', level: 2 }, deps);
    const r = g.current;
    if (r.judgeId !== 'd' || r.honestId !== 'c' || r.speakOrder.join('') !== order) continue;
    const go = (ev) => { g = e.reduce(g, ev, deps); };
    const talked = () => { while (g.phase === 'explain') go({ type: 'NEXT_SPEAKER' }); };
    // (how many of them have looked in their books already)
    const queue = [...r.peekQueue];
    for (const id of queue.slice(0, until.phase === 'peek' ? (until.looked ?? 0) : queue.length)) go({ type: 'PEEKED', playerId: id });
    for (let i = 0; i < (until.speaker ?? 0); i++) go({ type: 'NEXT_SPEAKER' });
    if (until.phase !== 'peek' && until.phase !== 'explain') talked();
    if (until.phase === 'reveal') go({ type: 'ACCUSE', byPlayerId: 'd', targetId: 'b' });
    return { game: g, level: 2, point: true, termSeen: !!until.seen, after: 'show', master: null };
  }
  throw new Error('no such round');
}"""

FILM = """
.screen header{height:%(head)dpx!important;min-height:0!important;padding:0!important}.screen header *{visibility:hidden!important}
.app{padding-bottom:14px!important}
.sf{--lect-rest:568px!important;--peek-rest:452px!important}
.show{--hero:min(74vw,330px,calc((100svh - 300px)*.72))!important}
#finger{position:fixed;z-index:200;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%%;pointer-events:none;background:rgba(255,255,255,.3);border:2.5px solid rgba(255,255,255,.85);box-shadow:0 4px 22px rgba(5,2,20,.45);opacity:0;transform:scale(1.5);transition:opacity 130ms ease-out,transform 170ms cubic-bezier(.2,.9,.3,1)}
#finger[data-on="1"]{opacity:1;transform:scale(1)}
.capshade{position:fixed;z-index:110;inset:0 0 auto 0;height:190px;pointer-events:none;background:linear-gradient(rgba(16,9,44,.96) 55%%,rgba(16,9,44,.6) 78%%,transparent)}
.cap{position:fixed;z-index:120;left:0;right:0;top:46px;text-align:center;pointer-events:none;color:#f7f3ff}
.cap b{display:block;font:900 44px/1.2 "Changle Song","Noto Serif CJK SC",serif;letter-spacing:.02em;text-shadow:0 2px 0 rgba(12,6,40,.55),0 0 30px rgba(12,6,40,.9)}
.cap b em{font-style:normal;color:#ffd479}
.cap small{display:block;margin-top:8px;font:700 19px/1.4 "Figtree Variable","Noto Sans CJK SC";color:#ded4f8;text-shadow:0 0 14px rgba(12,6,40,.95)}
@keyframes cap-in{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:none}}
@keyframes cap-out{to{opacity:0;transform:translateY(-10px)}}
.cap{animation:cap-in 280ms 100ms cubic-bezier(.2,.9,.3,1.15) both}.cap.out{animation:cap-out 130ms ease-in both}
.bub{position:fixed;z-index:115;left:50%%;width:max-content;max-width:404px;padding:14px 22px 16px;white-space:pre-line;border-radius:24px;background:#f7f3ff;color:#120d26;font:900 25px/1.32 "Figtree Variable","Noto Sans CJK SC";text-align:center;box-shadow:0 14px 34px rgba(5,2,20,.6);transform:translateX(-50%%);transform-origin:calc(50%% + var(--x)) calc(100%% + 14px);pointer-events:none}
.bub::before{content:"";position:absolute;left:calc(50%% + var(--x));bottom:-14px;width:28px;height:17px;margin-left:-14px;background:#f7f3ff;clip-path:polygon(0 0,100%% 0,50%% 100%%)}
@keyframes bub-in{from{opacity:0;transform:translateX(-50%%) scale(.4)}to{opacity:1;transform:translateX(-50%%) scale(1)}}
@keyframes bub-out{to{opacity:0;transform:translateX(-50%%) scale(.85)}}
.bub{animation:bub-in 260ms cubic-bezier(.2,.9,.3,1.35) both}.bub.out{animation:bub-out 120ms ease-in both}
"""
TOOLS = """() => {
  window.__cap = (html) => { document.querySelectorAll('.cap:not(.out)').forEach((c) => c.classList.add('out')); if (html) { const d = document.createElement('div'); d.className = 'cap'; d.innerHTML = html; document.body.append(d); } if (!document.querySelector('.capshade')) { const s = document.createElement('i'); s.className = 'capshade'; document.body.append(s); } };
  // (over somebody's head: `y` is the top of it, `x` the middle, when that isn't the page's)
  window.__bub = (text, y, x = innerWidth / 2) => { document.querySelectorAll('.bub:not(.out)').forEach((c) => c.classList.add('out')); if (text) { const d = document.createElement('div'); d.className = 'bub'; d.textContent = text; d.style.bottom = innerHeight - y + 'px'; d.style.setProperty('--x', x - innerWidth / 2 + 'px'); document.body.append(d); } };
}"""


def page(k, state=None, clock=True, css="", w=W, h=H, scale=1080 / W, head=HEAD, people=PEOPLE, still=False, solo=None):
    """the game, `state` (see ROUND) under way in it; or, with `solo`, 一个人当裁判: a card's id, and the number that deals who says what"""
    c = k.b.new_context(viewport={"width": w, "height": h}, device_scale_factor=scale, has_touch=True, is_mobile=True, locale="zh-CN", reduced_motion="reduce" if still else "no-preference")
    c.route("**/*", lambda r: r.abort() if "/api/ev" in r.request.url or "/api/sf/" in r.request.url or "cloudflareinsights" in r.request.url else r.continue_())
    g = c.new_page()
    g.on("pageerror", lambda e: print("ERR", str(e)[:200]))
    if clock:
        g.clock.install()
    elif WHEN:
        g.clock.install(time=datetime.fromisoformat(WHEN))
    g.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s);sessionStorage.setItem('lazysusan.entered','1');" % json.dumps(json.dumps({"lang": "zh", "sound": True, "music": False, "customPenalty": "", "players": people})))
    if state:
        g.goto(BASE + "/robots.txt")
        g.goto(BASE + "/scripts/undercover_film/sound.html")
        kept = g.evaluate(ROUND, [people, CARD, state, state.get("order", "abc"), EVENING])
        table = "|".join(f"{q['id']}:{q['name']}" for q in people)
        g.evaluate("([t, d]) => localStorage.setItem('changle.game.straightface', JSON.stringify({ v: 1, at: Date.now(), table: t, data: d }))", [table, kept])
    if solo:

        def dealt(route):
            r = route.fetch()
            route.fulfill(response=r, body=r.text().replace("Math.random() * 2 ** 32", str(solo[1])))

        g.route("**/straightface/SoloStraightFace.tsx*", dealt)
    g.goto(BASE + "/g/in-all-seriousness/play" + (f"?c=solo_{solo[0]}" if solo else ""), wait_until="domcontentloaded")
    if state or solo:
        way_in = g.locator(".game-actions .btn-primary") if solo else g.get_by_role("button", name="继续这局")
        way_in.wait_for(timeout=30000)
        g.evaluate("([css]) => { const s = document.createElement('style'); s.textContent = css; document.head.append(s); }", [FILM % {"head": head} + css])
        g.evaluate(TOOLS)
        # (our own words are set in the game's 宋体 too: all of it is here before the first of them is)
        g.evaluate("async (text) => { const m = await import('/src/party/straightface/song.ts'); await m.moreSong(text); }", WORDS)
        assert g.evaluate(LISTEN), "the page has no sound: start Chromium with --autoplay-policy=no-user-gesture-required"
        # (a picture may have no use for the buttons, and hide them)
        way_in.dispatch_event("click")
        g.wait_for_selector(".solo-stand" if solo else ".sf")
    return g
