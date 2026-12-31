/**
 * What hangs under the round table on the front page is whole on an iPhone (../ios_touch.mjs): the balloons of the New Year's
 * skin ended in a straight line on Steve's (2026-12-30). An iPhone cuts a box that may only be cut at its sides
 * (`overflow: clip visible`) off at its foot as well, once there are layers in it; no other browser here does. So this one
 * takes pictures: each season's table, turned once, and the New Year's again as it was (`-was`), to see that this
 * iPhone still does it. (`-balloons`: scrolled a little, the bar at the foot away from it.)
 */
const old = `(() => { const s = document.createElement("style"); s.id = "was"; s.textContent = ".lazy-susan{overflow:clip visible!important}"; document.head.append(s); return 1; })()`;
const box = `(() => { const t = document.querySelector(".lazy-susan").getBoundingClientRect(), b = document.querySelector(".susan-base").getBoundingClientRect(); return { table: Math.round(t.bottom), picture: Math.round(b.bottom), wide: document.documentElement.scrollWidth - innerWidth }; })()`;

export default async (h) => {
  for (const skin of ["newyear", "cny", "xmas", "none"]) {
    await h.open(`/?skin=${skin}`, { players: 4 });
    await h.seen(".dock", 30000);
    await h.calm();
    await h.wait(6000);
    const at = await h.js(box);
    h.say(skin, JSON.stringify(at));
    h.check(at.wide <= 0, `${skin}: the page is no wider than the screen`);
    await h.shot(`${skin}-1`);
    await h.js(`(document.querySelectorAll("[data-walk]").forEach((e) => e.removeAttribute("data-walk")), [...document.querySelectorAll(".pick-side, .pick button")].find((e) => /随便转/.test(e.innerText))?.setAttribute("data-walk", ""), 1)`);
    await h.tap("[data-walk]");
    await h.wait(6000);
    await h.shot(`${skin}-2-turned`);
    if (skin !== "newyear") continue;
    await h.js(old);
    await h.wait(1200);
    await h.shot("newyear-3-was");
    await h.js(`(document.querySelector("#was").remove(), 1)`);
    await h.wait(800);
    await h.shot("newyear-4-again");
  }
};
