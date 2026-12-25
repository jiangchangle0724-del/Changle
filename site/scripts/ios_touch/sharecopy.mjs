/**
 * What Copy in an iPhone's share sheet copies: a link alone, and a link with words beside it (navigator.share's `text`).
 * An experiment of 你画我猜's (2026-12-25): not to be merged.
 */
import { execFileSync } from "node:child_process";

const url = "https://changle.ca/t/ABCD?from=friend";
const simctl = (...a) => {
  try {
    return execFileSync("xcrun", ["simctl", ...a], { encoding: "utf8", timeout: 90_000, input: a[0] === "pbcopy" ? "nothing yet" : undefined });
  } catch (e) {
    return `(${String(e).split("\n")[0].slice(0, 120)})`;
  }
};

export default async (h) => {
  for (const [name, data] of [
    ["link-alone", { title: "来坐 ABCD 这桌", url }],
    ["words-and-link", { title: "changle", text: "来坐 ABCD 这桌，点开就能玩", url }],
  ]) {
    await h.open("/g/draw-and-guess/guess");
    h.check(await h.seen(".draw-choice", 20000), `${name}: a page to share from`);
    await h.wait(2500);
    await h.js(`(() => {
      const b = document.createElement("button");
      b.className = "share-it";
      b.textContent = "share";
      b.style.cssText = "position:fixed;left:100px;top:280px;width:200px;height:80px;z-index:99999;background:#fff;color:#000";
      b.onclick = () => navigator.share(${JSON.stringify(data)}).then(() => (window.shared = "done"), (e) => (window.shared = String(e)));
      document.body.append(b);
      return 1;
    })()`);
    simctl("pbcopy", "booted");
    h.say("the clipboard before:", JSON.stringify(simctl("pbpaste", "booted")));
    await h.tap(".share-it");
    await h.wait(16000);
    await h.shot(`${name}-1-sheet`);
    for (const y of [777, 760, 795, 740, 812]) {
      await h.press(68, y);
      await h.wait(5000);
      const got = simctl("pbpaste", "booted");
      h.say(`${name}: pressed at ${y}, the clipboard:`, JSON.stringify(got));
      if (!/nothing yet/.test(got)) break;
    }
    await h.shot(`${name}-2-after`);
    h.say(`${name}: the page heard:`, await h.js("window.shared ?? 'nothing yet'").catch((e) => String(e).slice(0, 80)));
  }
};
