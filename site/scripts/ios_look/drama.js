/**
 * A night of 戏精大赏 on one phone that plays itself in the iPhone simulator, which has no fingers
 * (scripts/ios_scenes.mjs puts this into the runner's own copy of the built site, for its drama-film scene):
 * the posters, the lots, the cards, some lines, three-two-one, the mask, the stars; two more acts cut short;
 * the awards, the bows and the poster. In the corner: how many pictures a second it draws, and the slowest.
 * Its drama-read scene is 朗读: a piece scrolled by hand, then one with a microphone that nobody lets it have.
 * Its drama-ng scene is 不 NG 挑战: two teams, one of them stopped once, to the front page and the next act.
 */
(() => {
  const drive = sessionStorage.getItem("ios.drive");
  if (!["drama", "drama-read", "drama-ng"].includes(drive)) return;
  sessionStorage.removeItem("ios.drive");
  // a finger that isn't there can't be captured
  Element.prototype.setPointerCapture = () => {};
  const $ = (s) => [...document.querySelectorAll(s)].filter((x) => x.getClientRects().length && !x.disabled);
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  let step = "";
  const until = async (f, ms = 20000) => {
    const end = performance.now() + ms;
    while (performance.now() < end) {
      const v = f();
      if (v) return v;
      await wait(80);
    }
    throw new Error(`${step}: waited for ${f}`);
  };

  const say = document.createElement("output");
  say.style.cssText = "position:fixed;left:6px;bottom:2px;z-index:99999;font:700 10px/1.2 ui-monospace,monospace;color:#7dffb0;pointer-events:none;white-space:pre";
  document.documentElement.append(say);
  let n = 0;
  let worst = 0;
  let last = 0;
  let from = 0;
  const tick = (now) => {
    if (last) worst = Math.max(worst, now - last);
    last = now;
    n++;
    if (now - from > 1000) {
      say.textContent = `${Math.round((n * 1000) / (now - from))}fps worst ${Math.round(worst)}ms ${step}`;
      n = worst = 0;
      from = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  const touch = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x, clientY: y, buttons: type === "pointerup" ? 0 : 1 }));
  const mid = (el) => {
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  const tap = (el) => (touch(el, "pointerdown", ...mid(el)), touch(el, "pointerup", ...mid(el)), el.click());
  /** The big button at the bottom, once it takes a tap (0.6 s after a screen comes up). A forfeit in the way goes first. */
  const press = async (settle = 900) => {
    await wait(settle);
    for (;;) {
      const pay = await until(() => $(".stamp-layer")[0] ?? $(".game-actions .btn-primary").at(-1), 30000);
      if (!pay.matches(".stamp-layer")) return tap(pay);
      await wait(1500);
      tap(await until(() => $(".stamp-layer button")[0]));
      await until(() => !$(".stamp-layer").length);
      await wait(700);
    }
  };

  const act = async (k) => {
    step = `act ${k}: lots`;
    await until(() => !$(".dm-casting").length && $(".dm-story, .dm-card").length);
    await wait(k === 1 ? 2200 : 600);
    step = `act ${k}: cards`;
    await press();
    await wait(700);
    while ($(".dm-card-back").length) {
      tap($(".dm-card-back")[0]);
      await wait(k === 1 ? 2400 : 900);
      // (the paper has two sides on one phone: turned over, then handed on)
      if ($(".dm-card-front.is-side0").length) (await press(200), await wait(k === 1 ? 2400 : 900));
      await press(200);
      await wait(800);
    }
    step = `act ${k}: lines`;
    await until(() => $(".dm-cue, .dm-stage-bill").length);
    await wait(1800);
    if (k === 1) for (let i = 0; i < 4; i++) (await wait(2600), await press(0));
    await wait(1200);
    tap(await until(() => $(".dm-stage-bill.is-cut, .dm-act-link")[0]));
    await judge(k);
  };
  /** Three-two-one, the stars and the mask, and on to the next act. */
  const judge = async (k) => {
    step = `act ${k}: vote`;
    await until(() => $(".dm-ballot").length);
    await wait(k === 1 ? 1200 : 200);
    await press();
    const who = await until(() => $("button.dm-suspect, button.dm-secret")[0], 9000).catch(() => null);
    if (who) (await wait(500), tap(who), await press());
    await until(() => $(".dm-stars").length);
    await wait(500);
    for (const row of $(".dm-stars")) (tap(row.querySelectorAll(".dm-star")[k === 1 ? 4 : 3]), await wait(350));
    step = `act ${k}: truth`;
    const hold = $(".dm-hold")[0];
    if (hold) (touch(hold, "pointerdown", ...mid(hold)), await wait(1700), touch(hold, "pointerup", ...mid(hold)));
    else await press();
    await until(() => $(".dm-reveal").length);
    await wait(k === 1 ? 6500 : 4500);
    await press();
  };

  const play = async () => {
    step = "posters";
    await until(() => $(".dm-bills-tabs button").length);
    await wait(1800);
    for (const i of [1, 2, 3, 4, 0]) (tap($(".dm-bills-tabs button")[i]), await wait(1100));
    await press();
    for (const k of [1, 2, 3]) await act(k);
    step = "awards";
    // (last place's forfeit lands three seconds in; the awards wait for it to be tapped away)
    await until(() => {
      const pay = $(".stamp-layer button")[0];
      if (pay) tap(pay);
      return $(".dm-gala[data-award]").length;
    }, 40000);
    await until(() => $(".dm-bows").length, 90000);
    step = "bows";
    await wait(7000);
    step = "poster";
    tap(await until(() => $(".dm-cer .btn-primary")[0]));
    await until(() => $(".dm-poster-img").length);
    await wait(2500);
    step = "done";
  };

  /** 朗读, the way each of the two is chosen on its card: by hand, and listening. */
  const read = async () => {
    step = "posters";
    await until(() => $(".dm-bills-tabs button").length);
    await wait(1500);
    tap($(".dm-bills-tabs button")[4]);
    await wait(1100);
    await press();
    for (const k of [1, 2]) {
      step = `reading ${k}: lots`;
      await until(() => !$(".dm-casting").length && $(".dm-story, .dm-card, .dm-readcard").length);
      // (the phone goes to whoever reads)
      while (!$(".dm-readcard").length) (await press(), await wait(700));
      step = `reading ${k}: the card`;
      await wait(2600);
      tap($(".dm-ra-ways button")[k - 1]);
      await wait(1200);
      await press();
      const box = await until(() => $(".dm-ra-words")[0]);
      const rows = [...box.querySelectorAll("p")];
      const note = () => $(".dm-ra-way p")[0]?.textContent ?? "";
      const at = () => (step = `${k === 1 ? "by hand" : "listening"}: line ${rows.findIndex((p) => p.classList.contains("is-on")) + 1} of ${rows.length}\n${note()}`);
      await wait(1800);
      // a thumb, as somebody reads: a line or so at a time
      for (let i = 0; i < (k === 1 ? 26 : 12) && box.scrollTop + box.clientHeight < box.scrollHeight - 4; i++) {
        box.scrollBy({ top: 64, behavior: "smooth" });
        await wait(1500);
        at();
      }
      if (k === 2) for (let i = 0; i < 12; i++) (await wait(1000), at());
      await wait(900);
      tap(await until(() => $(".dm-ra-done")[0]));
      await judge(3);
    }
    step = "done";
  };
  /** 不 NG 挑战: the phone lies with somebody from the other team, who is all the judges there are. */
  const oneTake = async () => {
    step = "posters";
    await until(() => $(".dm-bills-tabs button").length);
    await wait(1500);
    tap($(".dm-bills-tabs button")[3]);
    await wait(1100);
    tap(await until(() => $(".dm-way-pick button")[1]));
    await wait(2200);
    step = "teams";
    tap(await until(() => $(".dm-teams-list button")[0]));
    await wait(1400);
    await press();
    step = "rehearsal";
    await until(() => $(".dm-ng-brief").length);
    await wait(2800);
    await press();
    for (const k of [1, 2]) {
      step = `team ${k}: places`;
      await until(() => $(".dm-ng-wait").length);
      await wait(1800);
      await press();
      step = `team ${k}: rolling`;
      const button = await until(() => $(".dm-ng-button")[0]);
      await wait(2600);
      if (k === 1) {
        touch(button, "pointerdown", ...mid(button));
        touch(button, "pointerup", ...mid(button));
        await wait(900);
        tap(await until(() => $(".dm-ng-whys button")[0]));
        step = "team 1: from the top";
        await until(() => $(".dm-ng-button").length);
        await wait(2600);
      }
      await press();
      step = `team ${k}: through`;
      await until(() => !$(".dm-ng-button").length);
      await wait(1500);
    }
    step = "the board";
    await until(() => $(".dm-reveal").length);
    await wait(9000);
    await press();
    await until(() => $(".dm-ng-brief").length);
    await wait(2500);
    step = "done";
  };
  addEventListener("load", () => ({ drama: play, "drama-read": read, "drama-ng": oneTake })[drive]().catch((e) => (step = `! ${e.message}`)));
})();
