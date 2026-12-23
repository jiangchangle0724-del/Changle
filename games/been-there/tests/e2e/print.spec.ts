// The face in WebGL, measured against the page's own drawing, on a phone in the local demo.
import { devices, expect, test, type Browser, type Page } from "@playwright/test";
import { closeAll, newPhone } from "./phones";

test.afterEach(closeAll);

const ROLL = '.decide[data-kind="roll"]:not(.waiting) .btn.primary:not(.off)';
const { defaultBrowserType: _ignored, ...iphone } = devices["iPhone 13"];

interface Print {
  done: boolean;
  error?: string;
  times: { styles: number; load: number; draw: number; upload: number };
  angle: number;
  drawn: number;
  near?: { at: number; span: number } | null;
  labels: { at: number; angle: number }[];
}
type Probes = Window & {
  __w3dPrint?: Print;
  __w3dLook?: [number, number][];
  __w3dSeen?: number[][];
  __ridePrint?: { done: boolean; attributes: number; transforms: number; sample?: Print };
  __still?: { at: string; since: number };
};

async function game(browser: Browser, mode: "on" | "off" | "fail") {
  test.setTimeout(180_000);
  const p = await newPhone(browser, "印刷", { ...iphone, viewport: { width: 393, height: 852 }, locale: "zh-CN" });
  await p.ctx.addInitScript((mode) => {
    // From Departure to Istanbul. Hold the room at noon and use the lightest tier (software WebGL).
    Object.assign(window, { __demoTest: { dice: [6, 5] }, __w3dDebug: true, __w3dDay: 0 });
    localStorage.setItem("bt.w3d", "1");
    localStorage.setItem("bt.w3d.keep", "1");
    localStorage.setItem("bt.w3d.print", mode === "off" ? "0" : "1");
    localStorage.setItem("bt.map", "s");
    localStorage.setItem("bt.muted", "1");
    sessionStorage.setItem("bt.w3d.q", "2");
    if (mode === "fail") {
      const make = URL.createObjectURL;
      URL.createObjectURL = (blob) => {
        if (blob instanceof Blob && blob.type.startsWith("image/svg+xml")) throw new Error("test: SVG unavailable");
        return make(blob);
      };
    }
  }, mode);
  await p.page.goto("/trip/demo");
  test.skip(!(await p.page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"))), "no WebGL2");
  await p.page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(p.page.locator(".boardwrap.w3d")).toBeVisible({ timeout: 60_000 });
  return p;
}

// Two cities, two ordinary stops and two corners. Use the SVG to locate the open patch of paper
// just inside each label, including the page's tilt and turn, independently of the 3D camera.
const spaces = { Vancouver: 18, Mumbai: 13, Journey: 7, Postcard: 17, Immigration: 10, Lounge: 20 };
/** The table at rest: the opening shot over, the view where a card coming up or going has moved it. (What
 * the page says and the picture drawn a frame later are only the same place then.) */
const atRest = (page: Page) =>
  page.waitForFunction(
    () => {
      const w = window as Probes;
      const r = document.querySelector('.roundboard .sp[data-at="13"]')!.getBoundingClientRect();
      const at = [r.left, r.top, r.width, r.height].map((n) => n.toFixed(1)).join(" ");
      if (w.__still?.at !== at) w.__still = { at, since: performance.now() };
      return performance.now() - w.__still!.since > 700;
    },
    undefined,
    { polling: 100, timeout: 45_000 },
  );
/** `ours`: the space our traveler is on. It stands at 9 o'clock, and its head comes up over the paper of the
 * few spaces after its own: those aren't looked at. */
async function paper(page: Page, ours: number) {
  await atRest(page);
  const clear = Object.fromEntries(Object.entries(spaces).filter(([, at]) => (at - ours + 40) % 40 === 0 || (at - ours + 40) % 40 > 4));
  const spots = await page.evaluate((spaces) => {
    const box = document.querySelector("canvas.world3d")!.getBoundingClientRect();
    const spots = Object.entries(spaces).map(([name, at]) => {
      const space = document.querySelector(`.roundboard .sp[data-at="${at}"]`)!;
      const base = getComputedStyle(space.querySelector(".wedge")!).fill.match(/\d+/g)!.map(Number);
      const a = ((180 + 9 * at) * Math.PI) / 180;
      // rb-lamp is baked, too. Interpolate its three stops at this point, leaving
      // the tolerance for the room's separate wash and the pixel grid.
      const stops = [...document.querySelectorAll<SVGStopElement>("#rb-lamp stop")];
      const lamp = getComputedStyle(stops[0]).stopColor.match(/\d+/g)!.map(Number);
      const d = Math.min(1, Math.hypot(390 * Math.sin(a) + 199.2, -390 * Math.cos(a) + 278.88) / (996 * 0.85));
      const j = d > stops[1].offset.baseVal ? 1 : 0;
      const [s, t] = stops.slice(j);
      const k = (d - s.offset.baseVal) / (t.offset.baseVal - s.offset.baseVal);
      const alpha = (1 - k) * Number(getComputedStyle(s).stopOpacity) + k * Number(getComputedStyle(t).stopOpacity);
      const rgb = base.map((c, i) => Math.round(c + alpha * (lamp[i] - c)));
      const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      dot.setAttribute("cx", String(390 * Math.sin(a)));
      dot.setAttribute("cy", String(-390 * Math.cos(a)));
      dot.setAttribute("r", "0.01");
      space.appendChild(dot);
      const r = dot.getBoundingClientRect();
      dot.remove();
      return { name, rgb, x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    const w = window as Probes;
    delete w.__w3dSeen;
    w.__w3dLook = spots.map(({ x, y }) => [(x - box.left) / box.width, (y - box.top) / box.height]);
    return spots;
  }, clear);
  await page.waitForFunction(() => !!(window as Probes).__w3dSeen);
  const pixels = await page.evaluate(() => {
    delete (window as Probes).__w3dLook;
    return (window as Probes).__w3dSeen!;
  });
  console.log(spots.map(({ name, rgb }, i) => `${name} ${Math.max(...rgb.map((c, j) => Math.abs(c - pixels[i][j])))}`).join(", "));
  for (const [i, { name, rgb }] of spots.entries()) {
    const pixel = pixels[i];
    expect(pixel[3], name).toBe(255);
    expect(Math.max(...rgb.map((c, j) => Math.abs(c - pixel[j]))), `${name}: ${pixel} vs ${rgb}`).toBeLessThanOrEqual(20);
  }
  return spots.find((s) => s.name === "Mumbai");
}

test("印刷棋盘：两次转角的底色，移动时的字向和页面写入，点城市打开详情", async ({ browser }) => {
  const { page, errors } = await game(browser, "on");
  const wrap = page.locator(".boardwrap.w3d.printed");
  await expect(wrap).toBeVisible();
  await expect(wrap.locator(".roundboard .wedge")).toHaveCount(40);
  await expect(wrap.locator(".roundboard .wedge:visible")).toHaveCount(0);
  const read = () => page.evaluate(() => (window as Probes).__w3dPrint!);
  const first = await read();
  expect(first.done).toBe(true);
  for (const k of ["styles", "load", "draw", "upload"] as const) expect(first.times[k]).toBeGreaterThanOrEqual(0);
  expect(first.labels.find((l) => l.at === spaces.Mumbai)!.angle).toBeCloseTo(0);
  const city = (await paper(page, 0))!;
  expect(await page.evaluate(({ x, y }) =>
    document.elementFromPoint(x, y)?.closest(".sp")?.getAttribute("data-at"), city)).toBe(String(spaces.Mumbai));
  await page.touchscreen.tap(city.x, city.y);
  await expect(page.getByRole("dialog", { name: "孟买" }).locator(".citycard")).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press("Escape");
  await expect(page.locator(".sheet-bg:not([hidden])")).toHaveCount(0);

  // Watch before touching the dice, all the way through the handoff back to the resting table.
  await wrap.evaluate((wrap) => {
    const w = window as Probes;
    const trip: NonNullable<Probes["__ridePrint"]> = { done: false, attributes: 0, transforms: 0 };
    w.__ridePrint = trip;
    const observer = new MutationObserver((records) => {
      trip.attributes += records.length;
      for (const m of records) if (m.attributeName === "transform" && (m.target as Element).closest(".sp")) trip.transforms++;
    });
    observer.observe(wrap.querySelector(".roundboard")!, { subtree: true, attributes: true });
    let started = false;
    const frame = () => {
      const p = w.__w3dPrint!;
      if (wrap.classList.contains("on-ride")) {
        started = true;
        // Even on a software renderer that advances just a few degrees before
        // the pull-out, take the frame with the clearest separation.
        if (p.near && Math.abs(p.angle - p.drawn) > (trip.sample ? Math.abs(trip.sample.angle - trip.sample.drawn) : 0))
          trip.sample = structuredClone(p);
      } else if (started) {
        observer.disconnect();
        trip.done = true;
        return;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  await page.locator(ROLL).click({ timeout: 30_000 });
  await page.waitForFunction(() => (window as Probes).__ridePrint!.done, undefined, { timeout: 60_000 });
  const trip = await page.evaluate(() => (window as Probes).__ridePrint!);
  console.log("Board print (ms)", first.times, "ride attributes", trip.attributes, "space transforms", trip.transforms);
  expect(trip.transforms, `of ${trip.attributes} attribute writes`).toBe(0);
  expect(trip.sample).toBeDefined();
  const { labels, angle, drawn, near } = trip.sample!;
  const distance = (at: number) => Math.abs((((180 + at * 9 + angle - near!.at) % 360 + 540) % 360) - 180);
  expect(labels.find((l) => distance(l.at) < near!.span)!.angle).toBeCloseTo(0);
  expect(labels.find((l) => distance(l.at) > 135)!.angle).toBeCloseTo(angle - drawn);

  await expect(wrap).toBeVisible();
  await expect.poll(async () => Math.abs((await read()).angle - first.angle), { timeout: 45_000 }).toBeCloseTo(99, 0);
  const last = await read();
  expect(last.labels.find((l) => l.at === spaces.Mumbai)!.angle).toBeCloseTo(0);
  expect(last.times).toEqual(first.times);
  await paper(page, 11);
  expect(errors).toEqual([]);
});

for (const mode of ["off", "fail"] as const) {
  test(`印刷棋盘：${mode === "off" ? "开关关闭" : "印刷失败"}时保留页面的棋盘和立体旅行者`, async ({ browser }) => {
    const { page, errors } = await game(browser, mode);
    await expect(page.locator(".boardwrap.w3d")).not.toHaveClass(/\bprinted\b/);
    await expect(page.locator(".roundboard .wedge:visible")).toHaveCount(40);
    const print = await page.evaluate(() => (window as Probes).__w3dPrint);
    if (mode === "off") expect(print).toBeUndefined();
    else {
      expect(print?.error).toBeTruthy();
      expect(print?.done).toBeFalsy();
    }
    expect(errors).toEqual([]);
  });
}
