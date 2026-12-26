/**
 * The five newest games on one phone, in Safari with a real finger (../ios_touch.mjs), pressed as somebody presses who has
 * never seen them: 接头暗号, 憋住别笑, 顶住了, 接得上, 追着镜头跑. None had been on an iPhone before December 25, 2026. What
 * to look for: does every press arrive at the thing that was pressed, is there an error, is anything off the screen.
 * (The simulator has no camera and doesn't move: a game has to say so and go on without. iOS asks whether the page may
 * feel how the phone moves, over the page, where this finger doesn't press: it is answered for it.)
 */
const GAMES = { passphrase: 16, "say-next": 16, "top-it-off": 12, "dont-crack": 12, "in-the-shot": 12 };

/** What a finger could press now, the likeliest first pressed least: it gets the mark [data-finger], and this says what it is. */
const next = `(() => {
  const W = innerWidth, H = innerHeight, tried = (window.fingerTried ??= {});
  const NOT = /大厅|退出|离开|不玩了|关闭|分享|存|下载|复制|投到电视|打赏|反馈|登录|注册|设置|怎么玩|规则|静音|声音|音量|English|^EN$|^中$|换个游戏|结束这局|查一下/;
  const ON = /下一|继续|开始|知道了|好了|翻|揭|转|发|确定|准备|轮到|完成|过|再来|不用摄像头|换/;
  document.querySelectorAll("[data-finger]").forEach((e) => e.removeAttribute("data-finger"));
  const front = (d) => { const r = d.getBoundingClientRect(); const hit = document.elementFromPoint(W / 2, (Math.max(r.top, 0) + Math.min(r.bottom, H)) / 2); return r.height > 0 && !!hit && d.contains(hit); };
  const sheet = [...document.querySelectorAll("dialog[open], [role=dialog]")].reverse().find(front);
  const all = [];
  for (const e of (sheet ?? document).querySelectorAll("button, [role=button], [role=radio], input:not([type=range],[type=file],[type=checkbox]), textarea")) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (r.width < 8 || r.height < 8 || r.top < 0 || r.bottom > H || r.left < 0 || r.right > W || s.visibility === "hidden" || s.pointerEvents === "none" || +s.opacity < 0.2 || e.disabled || e.getAttribute("aria-disabled") === "true" || e.closest("header")) continue;
    const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
    if (!hit || !(e.contains(hit) || hit.contains(e))) continue;
    const text = (e.innerText || e.getAttribute("aria-label") || e.placeholder || "").trim().replace(/\\s+/g, " ").slice(0, 30);
    if (NOT.test(text) && !/^不用摄像头/.test(text)) continue;
    // (a field is written in twice at most: some take only what fits the game)
    const writes = /^(INPUT|TEXTAREA)$/.test(e.tagName);
    all.push({ e, text, writes, skip: writes && (!!e.value || (tried[text] ?? 0) > 1), worth: (writes ? 9 : 0) + (/primary/.test(e.className) ? 3 : 1) / (1 + (tried[text] ?? 0)) + (ON.test(text) ? 1 : 0) + Math.random() });
  }
  const one = all.filter((x) => !x.skip).sort((a, b) => b.worth - a.worth)[0];
  if (!one) return null;
  tried[one.text] = (tried[one.text] ?? 0) + 1;
  one.e.setAttribute("data-finger", "");
  // (is it this that gets the click? asked by every press below)
  // (接得上 acts the moment it is touched, and something else is there by the time the finger leaves: no click then)
  window.fingerGot = window.fingerDown = 0;
  window.fingerSaw = document.body.innerText;
  const heard = (ev) => { if (one.e.contains(ev.target)) ev.type === "click" ? window.fingerGot++ : window.fingerDown++; };
  for (const kind of ["click", "pointerdown"]) {
    addEventListener(kind, heard, { capture: true });
    setTimeout(() => removeEventListener(kind, heard, { capture: true }), 15000);
  }
  return { text: one.text, writes: one.writes, hold: /按住|长按|捏住/.test(one.text) };
})()`;
const mayMove = `["DeviceMotionEvent", "DeviceOrientationEvent"].map((k) => window[k] && (window[k].requestPermission = () => Promise.resolve("granted"))).length`;
const wide = `document.documentElement.scrollWidth > innerWidth + 1`;

export default async (h) => {
  for (const [game, presses] of Object.entries(GAMES)) {
    await h.open(`/g/${game}/play`, { players: 5 });
    if (!h.check(await h.until(`document.querySelectorAll("#root button").length > 1 && !document.querySelector(".game-loading")`, 30000), `${game}: it opens`)) {
      await h.shot(`${game}-0`);
      continue;
    }
    await h.js(mayMove);
    await h.calm();
    await h.wait(800);
    await h.shot(`${game}-0`);
    let dead = 0;
    let done = 0;
    const said = [];
    for (let k = 1; k <= presses; k++) {
      const one = await h.js(next);
      if (!one) {
        said.push("(nothing to press)");
        await h.wait(1500);
        continue;
      }
      if (one.hold) await h.hold("[data-finger]", 1500);
      else await h.tap("[data-finger]");
      if (one.writes) await h.type("[data-finger]", ["红烧肉", "雪人", "电梯"][k % 3]).catch(() => {});
      const got = one.hold || one.writes || (await h.until("window.fingerGot > 0 || (window.fingerDown > 0 && window.fingerSaw !== document.body.innerText)", 3000));
      done++;
      said.push(`${got ? "" : "✗"}${one.text}`);
      if (!got) {
        dead++;
        await h.shot(`${game}-dead-${k}`);
      }
      await h.wait(900);
      if (k === Math.round(presses / 2)) await h.shot(`${game}-1`);
    }
    h.say(`${game}: ${said.join(" · ")}`);
    // (a carry or a take lasts, and there is nothing to press while it does)
    h.check(done >= 4, `${game}: something to press (${done} of ${presses} times)`);
    h.check(dead === 0, `${game}: every press arrived${dead ? ` but ${dead}` : ""}`);
    h.check(!(await h.js(wide)), `${game}: no wider than the screen`);
    const wrong = await h.errors();
    h.check(!wrong.length, `${game}: no errors ${JSON.stringify(wrong).slice(0, 400)}`);
    await h.shot(`${game}-2`);
  }
};
