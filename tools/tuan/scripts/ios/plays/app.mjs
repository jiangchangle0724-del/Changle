/**
 * 温村好物商家 as a merchant has it: opened by its icon on an iPhone's home screen, with no Safari round it (T233). Every way
 * out of the page is pressed: a table, a poster, a day for the calendar, a list for the printer, a finger from the edge, a
 * map. What the phone puts over the page is its own, and differs from Safari's: each time the page has to be there still.
 *
 *   bash scripts/ios/hand.sh app          (in tools/tuan; README, "On an iPhone")
 */
const LEADER = "test-session-leader-000000";

export default async (h) => {
  const made = JSON.parse(process.env.MADE);
  const buy = `/tuan/my/t/${made.group}`, order = `/tuan/o/${made.order}`;
  await h.open("/tuan/my");
  await h.app("温村好物商家");
  h.check(await h.js("navigator.standalone === true"), "opened by its icon, with no Safari round it");
  // (signed in to apart from Safari, and in the phone's language: neither is what's tried here)
  await h.js(`(localStorage.setItem("changle.session", "${LEADER}"), localStorage.setItem("tuan.lang", "zh"), 1)`);

  const at = (path) => h.until(`location.pathname === ${JSON.stringify(path)}`, 4000);
  const go = async (path) => {
    await h.js(`(setTimeout(() => location.assign(${JSON.stringify(path)}), 0), 1)`).catch(() => {});
    await h.wait(1200);
    await h.until(`location.pathname === ${JSON.stringify(path.split("?")[0])} && document.readyState === "complete" && !document.querySelector(".skeleton")`, 20000);
    await h.wait(1200);
  };
  /** the words on a button, pressed once it's there */
  const press = async (words, after = 2000) => {
    const find = `(() => { const all = [...document.querySelectorAll("a, button")].filter((one) => one.checkVisibility() && !one.disabled && one.getAttribute("aria-disabled") !== "true" && ${words}.test(one.textContent)); document.querySelector("[data-press]")?.removeAttribute("data-press"); all.at(-1)?.setAttribute("data-press", "1"); return all.length; })()`;
    h.check(await h.until(`${find} > 0`, 15000), `there's a button for it: ${words}`);
    await h.tap("[data-press]");
    await h.wait(after);
  };
  /** what the phone has put over the page is put away: by a press above it, or where its tick is, and the page felt nothing of that */
  const away = async (name, where = { x: 200, y: 90 }) => {
    await h.glass({ do: "tap", ...where });
    await h.wait(2000);
    await h.shot(`${name}-put-away`);
  };
  const way = async (name, what) => {
    h.say(`-- ${name}`);
    try {
      await what();
    } catch (e) {
      h.check(false, `${name}: ${String(e).split("\n")[0]}`);
      await h.shot(`${name}-stopped`).catch(() => {});
    }
  };

  await go("/tuan/my");
  await h.shot("home");

  await way("table", async () => {
    await go(buy);
    await press(/更多工具/);
    await press(/导出表格/, 6000);
    await h.shot("table");
    h.check(await at(buy), "the table is taken by the phone's own sheet, and the page is there under it");
    await away("table");
  });
  await way("poster", async () => {
    await go(buy);
    await press(/更多工具/);
    await press(/生成海报/, 3000);
    await press(/保存图片/, 6000);
    await h.shot("poster");
    h.check(await at(buy), "so is a picture");
    await away("poster");
  });
  await way("calendar", async () => {
    await go(order);
    if (await h.js("!!document.querySelector('main input[inputmode=numeric]')")) {
      await h.type("main input[inputmode=numeric]", "0101");
      await h.js("(document.querySelector('main form .btn-primary').click(), 1)");
      await h.wait(3000);
    }
    await press(/加到日历/, 4000);
    await h.shot("calendar");
    await h.wait(8000);
    await h.shot("calendar-later");
    h.check(await at(order), "a day for the calendar leaves the page where it is");
    await away("calendar", { x: 364, y: 100 });
    h.check(await h.js("!!document.querySelector('.ticket')"), "and the order is there under it");
    // (and what the plain link does there, as it is in Safari: once it did nothing, ways.mjs)
    await h.js("(() => { const day = document.querySelector('a[href*=\".ics\"]'); day.replaceWith(day.cloneNode(true)); return 1; })()");
    await press(/加到日历/, 4000);
    await h.shot("calendar-by-link");
    await h.wait(8000);
    await h.shot("calendar-by-link-later");
    await away("calendar-by-link", { x: 364, y: 100 });
  });
  await way("printer", async () => {
    await go(buy);
    await press(/更多工具/);
    await press(/分拣单/);
    // (a PDF: what the app itself prints is an empty sheet, ways.mjs. Made in its own time, it may want a press of its own)
    await press(/^打印（PDF）/, 6000);
    if (await h.js("[...document.querySelectorAll('button')].some((one) => one.textContent.includes('做好了，点这里打印'))")) await press(/做好了，点这里打印/, 6000);
    await h.shot("printer");
    h.check(await at(buy), "what's printed leaves the page where it is");
    await away("printer");
  });
  await way("edge", async () => {
    await go(buy);
    await h.glass({ do: "pull", x: 2, y: 480, tx: 330, ty: 485, s: 0.02, speed: 900, end: 0 });
    await h.wait(3500);
    await h.shot("edge");
    h.say("a finger from the edge leads to:", await h.js("location.pathname + location.search"));
  });
  // (the last: it may be another app's that comes up)
  await way("map", async () => {
    await go(order);
    await press(/怎么去/, 8000);
    await h.shot("map");
  });
  const errors = await h.errors().catch(() => []);
  h.check(!errors.length, `no errors (${JSON.stringify(errors)})`);
};
