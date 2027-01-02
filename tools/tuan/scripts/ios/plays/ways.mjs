/**
 * What an iPhone does with each way of handing something over (T233, T236, T239): a page printed, a day for the calendar.
 * In Safari, and in the app on its home screen, which has no downloads and no tabs. Nothing of ours is under it but the
 * server: one button for each way on an empty page, pressed by the finger, and a picture of what came up.
 *
 *   bash scripts/ios/hand.sh ways
 *
 * As it was on iOS 26.5 (2027-01-01): Safari prints a page (and asks first where it's printed a second time), and puts a day
 * for the calendar over the page, with a button that adds it. The app prints an empty sheet, whatever is on its page. A link to
 * a day did nothing there once, on an order's page (the file was asked for, and nothing came up), and came up over an empty
 * page another time. A day that the page has made a file of (`blob:`) came up each time, which is how 加到日历 goes there
 * (ui/ToCalendar.tsx). The sheet that takes a table or a picture takes a day as well, but only to keep its file.
 */
const LEADER = "test-session-leader-000000";

export default async (h) => {
  const { ics } = JSON.parse(process.env.MADE);

  /** the page anew (what one way left behind, a "blocked from printing", is none of the next one's), and on it `also` and the thing to press */
  const put = async (thing, also = "") => {
    await h.js(`(setTimeout(() => location.assign("/tuan/my"), 0), 1)`).catch(() => {});
    await h.wait(1500);
    await h.until(`location.pathname === "/tuan/my" && document.readyState === "complete"`, 20000);
    await h.wait(800);
    await h.js(`(() => {
      for (const one of document.querySelectorAll("link[rel=stylesheet], style")) one.remove();
      document.body.innerHTML = ${JSON.stringify(`${also}<p style="height:260px"></p>${thing}`)};
      return 1;
    })()`);
  };
  const LOOKS = 'id="x" style="display:block;margin:0 auto;width:220px;padding:24px;border:0;font:600 20px system-ui;background:#ddd;color:#000;text-align:center"';
  const button = async (words, act, also) => {
    await put(`<button ${LOOKS}>${words}</button>`, also);
    await h.js(`(document.querySelector("#x").onclick = () => { ${act} }, 1)`);
  };
  const link = (words, attrs) => put(`<a ${LOOKS} ${attrs}>${words}</a>`);
  /** pressed, and seen twice: some take their time. Then put away, by what's at the top left of most of them, or a press above them; a day for the calendar by its tick, at the top right */
  const DONE = { x: 364, y: 100 };
  const way = async (name, what, close = { x: 37, y: 100 }) => {
    h.say(`-- ${name}`);
    try {
      await what();
      await h.tap("#x");
      await h.wait(3000);
      await h.shot(name);
      await h.wait(5000);
      await h.shot(`${name}-later`);
      h.say("the page:", await h.js("location.pathname + ' ' + document.visibilityState + ' ' + (window.said ?? '')").catch((e) => String(e).split("\n")[0]));
      await h.glass({ do: "tap", ...close });
      await h.wait(2500);
      await h.shot(`${name}-after`);
    } catch (e) {
      h.say(`${name} stopped: ${String(e).split("\n")[0]}`);
      await h.shot(`${name}-stopped`).catch(() => {});
    }
  };
  const PAPER = `<style>.paper{display:none} @media print { body > :not(.paper) { display:none } .paper { display:block } }</style><div class="paper"><h1>On paper</h1><p>One line of it</p></div>`;

  for (const where of ["safari", "app"]) {
    await h.open("/tuan/my");
    if (where === "app") await h.app("温村好物商家");
    await h.wait(2000);
    await h.js(`(localStorage.setItem("changle.session", "${LEADER}"), localStorage.setItem("tuan.lang", "zh"), 1)`);
    h.say(`==== ${where}: standalone`, await h.js("String(navigator.standalone)"));
    await way(`${where}-print-page`, () => button("prints this page", "print()"));
    await way(`${where}-print-paper`, () => button("prints what's hidden", "print()", PAPER));
    await way(`${where}-ics-link`, () => link("a link to a day", `href="${ics}"`), DONE);
    await way(`${where}-ics-share`, () => button("by the sheet", `fetch("${ics}").then((r) => r.text()).then((words) => navigator.share({ files: [new File([words], "pickup.ics", { type: "text/calendar" })] })).then(() => { window.said = "shared"; }, (e) => { window.said = String(e); })`));
    await way(`${where}-ics-data`, () => button("as a file of the page's", `fetch("${ics}").then((r) => r.blob()).then((one) => { location.href = URL.createObjectURL(one); })`), DONE);
    // (the last ones: they may open something the finger doesn't come back from)
    // (in the app that's a browser of its own over it, with an X at its top left)
    await way(`${where}-ics-blank`, () => link("in a tab of its own", `href="${ics}" target="_blank"`), where === "app" ? { x: 37, y: 84 } : DONE);
    await way(`${where}-ics-webcal`, () => link("as a calendar", `href="webcal://127.0.0.1:8861${ics}"`));
  }
};
