/*
 * 趁热打铁 with a phone each and a big screen: a whole evening, with real lines straight from phone to phone. Everybody's
 * hands are made up. It checks that every phone has the very same table, that another phone takes over when the hub's
 * goes, that somebody who drops off comes back into it, and that one who can't be reached plays through the server.
 *   npx wrangler dev -c worker/wrangler.jsonc --port 8787 --ip 127.0.0.1
 *   VITE_ROOMS_URL=ws://127.0.0.1:8787 npm run dev -- --port 5173
 *   node scripts/strike_check.cjs [phones] [mode] [more]     BASE, CHROME (a browser of your own) and SHOTS (a folder) if need be
 * `more`: phones without a page besides (scripts/strike_relay.ts), for a full table on a machine with little memory: all of
 * theirs goes through the server.
 */
const { chromium } = require("playwright");
const S = (process.env.SHOTS ?? "local-shots/autopilot") + "/";
require("fs").mkdirSync(S, { recursive: true });
const BASE = process.env.BASE ?? "http://127.0.0.1:5173";
const N = Number(process.argv[2]) || 6;
const MODE = process.argv[3] ?? "duel";
const MORE = Number(process.argv[4]) || 0;
const TILE = 29;
const bad = [];
const all = [];
const ok = (x, what) => (x ? console.log("ok  ", what) : (bad.push(what), console.log("FAIL", what)));
/** No picture, but when one is wanted: a machine without a graphics chip can't draw seven at once, and the phones would fall behind. */
const BLIND = () => {
  let scene = null;
  Object.defineProperty(window, "__strike", {
    configurable: true,
    get: () => scene,
    set: (s) => {
      scene = s;
      if (!s) return;
      const real = Object.getPrototypeOf(s).paint;
      s.paint = () => {};
      // (small ones: five full pictures at once kept the hub's phone busy for three seconds here, and the table took another)
      window.__draw = () => {
        s.pace.off = true;
        s.pace.quality = 0.42;
        s.resize();
        real.call(s);
      };
    },
  });
};
/** Somebody's hands: they sweep about, fire for a while and let go. */
const HANDS = (seed) => {
  let k = seed * 37;
  setInterval(() => {
    const s = window.__strike;
    if (!s) return;
    k++;
    s.want[0] = Math.sin(k / (23 + seed)) * 0.4;
    if (k % (90 + seed * 7) < 60) s.fingers.set(1, 0);
    else s.fingers.clear();
  }, 16);
};
/** The last settled moments of this phone's table, each as one number. */
const MARKS = () => {
  const m = window.__net?.match;
  if (!m) return null;
  const out = {};
  for (let k = m.r.final; k > m.r.final - 45 && k > 0; k--) if (m.r.mark(k) >= 0) out[k] = m.r.mark(k);
  return { out, final: m.r.final, k: m.r.g.k, hub: !!m.hub, links: window.__net.links, rtt: Math.round(m.seat?.rtt ?? 0), healed: m.seat?.healed ?? 0, over: m.r.g.over, score: m.r.g.score.join(":") };
};
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-features=WebRtcHideLocalIpsWithMdns", "--mute-audio"], ...(process.env.CHROME && { executablePath: process.env.CHROME }) });
  const open = async ({ w = 390, h = 844, lang = "zh", touch = true, far = false } = {}) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
    const p = await ctx.newPage();
    p.setDefaultTimeout(60000);
    p.errs = [];
    all.push(p);
    p.on("pageerror", (e) => p.errs.push(String(e)));
    await p.addInitScript((s) => localStorage.getItem("lazysusan.settings.v1") ?? localStorage.setItem("lazysusan.settings.v1", s), JSON.stringify({ lang, sound: false, music: false, customPenalty: "", players: [] }));
    await p.addInitScript(BLIND);
    if (far) await p.addInitScript(() => (window.__noDirect = true));
    return p;
  };
  const names = ["Host", "Mia", "Jay", "阿宁", "Sam", "小周", "Lily", "老王", "Ken", "Zoe", "阿杰", "Eva", "Tom", "晴晴", "Leo", "Amy"];
  const ps = [];
  for (let i = 0; i < N; i++) ps.push(await open({ lang: i % 3 === 1 ? "en" : "zh", far: i === 3, ...(i === 1 ? { w: 360, h: 640 } : i === 2 ? { w: 844, h: 390 } : {}) }));
  const h = ps[0];
  await h.goto(BASE);
  await h.evaluate(() => localStorage.setItem("lazysusan.name", "Host"));
  await h.locator(".dock-join").click();
  await h.locator(".way.is-own").click();
  await h.locator(".join-open").click();
  await h.waitForURL(/\/t\/[A-Z0-9]{4}/);
  const code = h.url().match(/\/t\/([A-Z0-9]{4})/)[1];
  const sit = async (p, name) => {
    await p.goto(BASE + "/t/" + code);
    await p.locator(".join-card input").fill(name);
    await p.locator(".join-card button[type=submit]").click();
  };
  // (the sixteenth seat is there once the game is the one at the front)
  for (const [i, p] of ps.slice(1, 15).entries()) await sit(p, names[i + 1]);
  await h.waitForFunction((n) => window.__room?.seats?.length === n, Math.min(N, 15));
  await h.locator(`.lobby [data-tile="${TILE}"]`).click();
  await h.locator(".dish-do .btn-primary").click();
  await h.waitForFunction((t) => window.__room.front === t, TILE);
  if (N > 15) {
    await sit(ps[15], names[15]);
    await h.waitForFunction((n) => window.__room?.seats?.length === n, N);
    ok(true, "sixteen are seated");
  }
  let bare = null;
  if (MORE) {
    bare = require("child_process").spawn("npx", ["tsx", "scripts/strike_relay.ts", "join", code, String(MORE)], { stdio: "inherit", detached: true });
    process.on("exit", () => {
      try {
        process.kill(-bare.pid);
      } catch {
        /* gone */
      }
    });
    await h.waitForFunction((n) => window.__room?.seats?.length === n, N + MORE);
    ok(true, `${N + MORE} at the table, ${MORE} of them without a page`);
  }
  const tv = await open({ w: 1600, h: 900, touch: false });
  await tv.goto(BASE + "/tv/" + code);
  await h.waitForTimeout(600);
  await h.locator(".lobby-actions .btn-primary").click();
  await h.waitForFunction(() => window.__room.game?.id === "strike");
  const V = (p = h) => p.evaluate(() => window.__room.game);
  await h.waitForFunction(() => window.__net);
  if (MODE !== "duel") await h.evaluate((m) => window.__net.out.act("mode", { mode: m }), MODE);
  for (const p of [...ps, tv]) await p.waitForFunction(() => window.__strike && window.__net);
  await h.waitForTimeout(1500);
  const shot = (name, who = [...ps.slice(0, 4), tv]) =>
    Promise.all(
      who.map(async (p) => {
        await p.evaluate(() => window.__draw?.());
        const i = p === tv ? "tv" : ps.indexOf(p);
        await p.screenshot({ path: `${S}strike-${name}-${i}.png` });
      }),
    );
  await shot("lobby");
  for (const [i, p] of [...ps, tv].entries()) await p.evaluate(HANDS, i + 1);
  const marks = async (who) => {
    const got = await Promise.all(who.map((p) => p.evaluate(MARKS)));
    const common = Object.keys(got[0].out).filter((k) => got.every((g) => g && k in g.out));
    const same = common.filter((k) => got.every((g) => g.out[k] === got[0].out[k]));
    return { got, common: common.length, same: same.length };
  };
  const together = async (who, what) => {
    let r = await marks(who);
    for (let i = 0; i < 8 && !r.common; i++) {
      await who[0].waitForTimeout(150);
      r = await marks(who);
    }
    ok(r.common > 0 && r.common === r.same, `${what}: the same table on ${who.length} devices (${r.same} of ${r.common} moments; behind ${r.got.map((g) => g.k - g.final).join(" ")} ticks; rtt ${r.got.map((g) => g.rtt).join(" ")}; ${r.got[0].score})`);
    return r.got;
  };
  await h.waitForFunction((n) => window.__net.links >= n, N - 1, { timeout: 20000 }).catch(() => {});
  ok((await h.evaluate(() => window.__net.links)) === N - 1, `the host's phone is linked straight to ${await h.evaluate(() => window.__net.links)} of ${N} (one of them can't be)`);
  await h.locator(".stand-foot > .btn").last().click();
  await h.waitForFunction(() => window.__room.game.phase === "play");
  await h.waitForTimeout(2500);
  await shot("count");
  await h.waitForTimeout(5000);
  const first = await together([...ps, tv], "after a few seconds");
  ok(first[0].hub && first.slice(1).every((g) => !g.hub), "the host's phone hands the hands round");
  const straight = await h.evaluate(() => [...window.__net.match.hub.lines.values()].filter((q) => q.direct).length);
  ok(straight === N - 1, `it speaks straight to ${straight} of the other ${N + MORE}, and the rest through the server`);
  await shot("play");

  // somebody drops off for a while
  if (N > 4) {
    await ps[4].context().setOffline(true);
    await ps[4].evaluate(() => window.__net.star.far.forEach((f) => f.pc.close()));
    await h.waitForTimeout(5200);
    ok(await h.evaluate((id) => window.__net.match.hub.plays(window.__room.game.match.men.indexOf(id)), await ps[4].evaluate(() => window.__room.you)), "the house plays for somebody who dropped off");
    await ps[4].context().setOffline(false);
    await ps[4].waitForFunction(() => window.__status === "open", null, { timeout: 40000 });
    await h.waitForTimeout(2500);
    if ((await V()).phase === "play") await together([...ps, tv], "and is back in it");
  }
  // the host's phone goes for good
  if ((await V()).phase === "play") {
    const was = (await V()).hub;
    await h.context().close();
    ps.shift();
    const rest = [...ps, tv];
    await ps[0].waitForFunction((x) => window.__room.game.hub !== x, was, { timeout: 15000 });
    const now = await V(ps[0]);
    ok(now.phase === "play" && now.hub && now.hub !== was, "another phone takes over");
    await ps[0].waitForTimeout(3500);
    if ((await V(ps[0])).phase === "play") await together(rest, "with the new one");
    await shot("moved", [ps[0], tv]);
  }
  const g = ps[0];
  await g.waitForFunction(() => window.__room.game.phase === "end", null, { timeout: 200000 });
  const end = await V(g);
  ok(end.result && end.result.deeds.length === 2 * end.n, `it is over: ${JSON.stringify(end.result.score)}, best ${JSON.stringify(end.result.best)}`);
  await g.waitForTimeout(6500);
  await shot("end", [...ps.slice(0, 3), tv]);
  // (whoever lost has a sip coming, over the results)
  for (const p of ps) {
    const drank = p.getByRole("button", { name: /^(我喝了|继续|I drank|Drank it|Continue|Done)/ });
    if (await drank.count()) await drank.first().click();
  }
  await g.waitForTimeout(1500);
  await shot("result", [...ps.slice(0, 3), tv]);
  ok(end.wins.gold + end.wins.jade + end.wins.both >= 1 || end.result.over > 2, "and it is counted");
  for (const p of all) if (p.errs.length) ok(false, `no errors on a page: ${p.errs.slice(0, 2).join(" | ")}`);
  console.log(bad.length ? `${bad.length} failed` : "all good");
  await b.close();
  process.exit(bad.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
