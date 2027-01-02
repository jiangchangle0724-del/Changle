/**
 * The look round somebody gets the first time (web/app/ui/Tour.tsx), gone through under a finger from its first light to its
 * last, whose words are left standing: every light is where its thing is on the glass, and the words beside it. In the demo in
 * Safari (plays/tour.mjs), and in the app opened by its icon, whose page scrolls in a box (plays/app.mjs).
 */
const LIT = `(() => {
  const box = (r) => [r.left, r.top, r.right, r.bottom].map(Math.round), card = document.querySelector(".tour-card"), ring = document.querySelector(".tour-shade rect");
  if (!card || !ring || !document.querySelector(".tour[data-here]")) return null;
  return { said: card.querySelector("h2").textContent, words: box(card.getBoundingClientRect()), light: box(ring.getBoundingClientRect()), screen: [innerWidth, innerHeight], down: Math.round(scrollY) };
})()`;
const THING = { 一个月花了多少: ".dashboard-month .wallet-amount", "花掉的钱，开成一朵花": ".dashboard-month .bloom", 钱去了哪: ".dashboard-spend", "说一句，问一句": ".home-ways", "分错了，点开改一次": ".month-lines .line .line-amount:not(.is-in):not(.is-moved)", 每个月来一次: ".nav-import" };
const LAST = "每个月来一次";

/** Skips it, where it is not what is looked at. */
export async function skipRound(h) {
  h.check(await h.seen(".tour[data-here]", 30000), "somebody new is shown round by itself");
  await h.js(`(document.querySelector(".tour .btn-quiet").click(), 1)`);
  h.check(await h.until("!document.querySelector('.tour')", 5000), "and can skip it");
}

/** What was lit, in order. `name`: of the pictures. */
export async function goRound(h, name) {
  /** What is lit, once it has come to rest: the same for a second and a half (a simulated phone on a busy Mac draws a few pictures a second). */
  const rest = async () => {
    let was = "", now = null, same = 0;
    for (let tries = 0; same < 4 && tries < 60; tries++) {
      await h.wait(400);
      now = await h.js(LIT).catch(() => null);
      same = now && JSON.stringify(now) === was ? same + 1 : 0;
      was = JSON.stringify(now);
    }
    return now;
  };
  h.check(await h.seen(".tour[data-here]", 60000), "the look round is there");
  await h.calm(20000);
  const gone = [];
  for (let n = 1; n <= 8; n++) {
    const at = await rest();
    if (!at) break;
    h.say(JSON.stringify(at));
    gone.push(at.said);
    const [l, t, r, b] = at.light, [cl, ct, cr, cb] = at.words, [w, high] = at.screen;
    h.check(cl >= 0 && ct >= 0 && cr <= w && cb <= high && l >= 0 && t >= 0 && r <= w && b <= high && (ct >= b || cb <= t), `${at.said}: the light and the words are on the glass, clear of each other`);
    const thing = THING[at.said] && await h.js(`(() => { const r = [...document.querySelectorAll(${JSON.stringify(THING[at.said])})].find((e) => e.getClientRects().length).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
    h.check(!!thing && thing[0] > l && thing[0] < r && thing[1] > t && thing[1] < b, `${at.said}: what it is about is in the light`);
    await h.shot(`${name}-${n}`);
    if (at.said === LAST) break;
    if (n === 2) {
      await h.tap(".tour-card h2");
      h.check((await rest())?.said === at.said, "a press on the words themselves leaves it where it is");
    }
    await h.tap(".tour-card .btn-primary");
  }
  h.check(gone.length > 3 && gone.at(-1) === LAST, `to the last of them (${gone.join("、")})`);
  return gone;
}

/** At its last light, which says "press here": a press there. (The button is under the shade: pressed is the shade, at its place.) */
export async function pressThere(h) {
  const over = await h.js(`(() => { const r = [...document.querySelectorAll(".nav-import")].find((e) => e.getClientRects().length).getBoundingClientRect(); return [(r.left + r.width / 2) / innerWidth - 0.5, (r.top + r.height / 2) / innerHeight - 0.5]; })()`);
  await h.tap(".tour-shade", 0, over);
  h.check(await h.seen("#statement-file, .import-door", 20000), "a press on what it points at opens it");
  h.check(await h.until("!document.querySelector('.tour')", 4000), "and the look round is over");
}
