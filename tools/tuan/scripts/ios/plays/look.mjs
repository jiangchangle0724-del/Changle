/**
 * What becomes of each way out of the page, in the app opened by its icon on an iPhone's home screen: a table, a picture, a day for
 * the calendar, a map. Pressed one after the other, with a picture of the glass after each, and whether the page is still there.
 */
const LEADER = "test-session-leader-000000";

export default async (h) => {
  const made = JSON.parse(process.env.MADE);
  await h.open("/tuan/my", { store: { "changle.session": LEADER } });
  await h.app("温村好物商家");
  h.say("standalone:", await h.js("navigator.standalone"), await h.js("location.href"));
  await h.js(`(localStorage.setItem("changle.session", "${LEADER}"), 1)`);
  const go = async (path) => {
    await h.js(`(setTimeout(() => location.assign(${JSON.stringify(path)}), 0), 1)`).catch(() => {});
    await h.wait(1500);
    await h.until(`location.pathname + location.hash === ${JSON.stringify(path)} && document.querySelector("#app")?.childElementCount > 0`, 30000);
    await h.wait(1500);
    await h.calm();
  };
  const back = async (name) => {
    const here = await h.js("location.href").catch((e) => `gone: ${String(e).split("\n")[0]}`);
    h.say(name, "→ the page:", here);
    return !String(here).startsWith("gone");
  };
  /** the words on each button on the way, one after the other; after the last, a picture of the glass */
  const press = async (name, path, ...steps) => {
    h.say(`-- ${name}`);
    try {
      await go(path);
      // (an order is opened by the last four of its phone)
      if (await h.js("!!document.querySelector('main input[inputmode=numeric]') && /打开订单/.test(document.body.innerText)")) {
        await h.tap("main input[inputmode=numeric]");
        await h.wait(1500);
        await h.shot(`${name}-keyboard`);
        await h.type("main input[inputmode=numeric]", "0101");
        await h.wait(500);
        await h.js("(document.querySelector('main form button[type=submit], main form .btn-primary').click(), 1)");
        await h.wait(3000);
      }
      for (const [at, words] of steps.entries()) {
        const find = `(() => { const all = [...document.querySelectorAll("a, button")].filter((one) => one.checkVisibility() && !one.disabled && ${typeof words === "string" ? `one.matches(${JSON.stringify(words)})` : `${words}.test(one.textContent)`}); document.querySelector("[data-press]")?.removeAttribute("data-press"); all.at(-1)?.setAttribute("data-press", "1"); return all.map((one) => one.textContent.trim().slice(0, 30)); })()`;
        await h.until(`${find}.length > 0`, 20000);
        h.say("found", JSON.stringify(await h.js(find)));
        await h.tap("[data-press]");
        await h.wait(at === steps.length - 1 ? 7000 : 2500);
      }
      await h.shot(name);
      if (!(await back(name))) await h.app("温村好物商家");
      else if (await h.js("document.hasFocus()").catch(() => true) === false) h.say(name, "→ something of the phone's is over it");
      // (whatever the phone put over the page is put away: a press above it)
      await h.glass({ do: "tap", x: 200, y: 90 });
      await h.wait(1500);
      await h.shot(`${name}-after`);
    } catch (e) {
      h.say(name, "stopped:", String(e).split("\n")[0]);
      await h.shot(`${name}-stopped`).catch(() => {});
      await h.app("温村好物商家").catch(() => {});
    }
  };
  await go("/tuan/my");
  await h.shot("home");
  const buy = `/tuan/my/t/${made.group}`, order = `/tuan/o/${made.order}`;
  await press("csv", buy, /更多工具/, /导出表格/);
  await press("poster", buy, /更多工具/, /生成海报/, /保存图片/);
  await press("poster-send", buy, /更多工具/, /生成海报/, /发给…/);
  await press("calendar", order, /加到日历/);
  await press("map", order, /怎么去/);
  await press("bill", buy, "[aria-expanded].icon-btn", /开账单|账单|收据/, /存图/);
  await press("report", `/tuan/my/s/${made.slug}/report`, /导出商品销量/);
  await press("labels", buy, /更多工具/, /标签/, /PDF/);
  // a finger from the edge
  await go(buy);
  await go(`/tuan/my`);
  await h.glass({ do: "pull", x: 2, y: 420, tx: 330, ty: 425, s: 0.02, speed: 900, end: 0 });
  await h.wait(3000);
  await h.shot("edge");
  await back("edge");
};
