/**
 * What comes out when what Copy in an iPhone's share sheet copied is pasted: a link alone, and a link with words beside it
 * (navigator.share's `text`). Into a field on a page, and into Messages, whose field is a phone app's own, as WeChat's is.
 * An experiment of 你画我猜's (2026-12-31): not to be merged.
 */
import { execFileSync } from "node:child_process";

const url = "https://changle.ca/t/ABCD?from=friend";
const run = (cmd, a, input) => {
  try {
    return execFileSync(cmd, a, { encoding: "utf8", timeout: 90_000, input, stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"] });
  } catch (e) {
    return `(${String(e.stderr || e).trim().split("\n")[0].slice(0, 200)})`;
  }
};
const simctl = (...a) => run("xcrun", ["simctl", ...a], a[0] === "pbcopy" ? "nothing yet" : undefined);

export default async (h) => {
  for (const [name, data] of [
    ["words-and-link", { title: "changle", text: "来坐 ABCD 这桌，点开就能玩", url }],
    ["link-alone", { title: "来坐 ABCD 这桌", url }],
  ]) {
    await h.open("/g/draw-and-guess/guess");
    h.check(await h.seen(".draw-choice", 20000), `${name}: a page to share from`);
    await h.wait(2500);
    await h.js(`(() => {
      const b = document.createElement("button");
      b.className = "share-it";
      b.textContent = "share";
      b.style.cssText = "position:fixed;left:100px;top:300px;width:200px;height:80px;z-index:99999;background:#fff;color:#000";
      b.onclick = () => navigator.share(${JSON.stringify(data)}).then(() => (window.shared = "done"), (e) => (window.shared = String(e)));
      const f = document.createElement("textarea");
      f.className = "paste-in";
      f.style.cssText = "position:fixed;left:30px;top:150px;width:330px;height:110px;z-index:99999;background:#fff;color:#000;font-size:18px";
      document.body.append(b, f);
      return 1;
    })()`);
    simctl("pbcopy", "booted");
    await h.tap(".share-it");
    await h.wait(16000);
    await h.shot(`${name}-1-sheet`);
    for (const y of [777, 760, 795, 740, 812]) {
      await h.press(68, y);
      await h.wait(5000);
      const got = simctl("pbpaste", "booted");
      h.say(`${name}: pressed at ${y}, the clipboard as plain words:`, JSON.stringify(got));
      if (!/nothing yet/.test(got)) break;
    }
    h.say(`${name}: the page heard:`, await h.js("window.shared ?? 'nothing yet'").catch((e) => String(e).slice(0, 80)));
    h.say(`${name}: pbinfo:`, simctl("pbinfo", "booted").replace(/\s+/g, " ").slice(0, 900));
    await h.finger({ do: "types" });
    h.say(`${name}: to the Mac:`, simctl("pbsync", "booted", "host").trim(), "|", run("osascript", ["-e", "clipboard info"]).trim(), "|", JSON.stringify(run("pbpaste", [])));
    // into a field on a page
    await h.tap(".paste-in");
    await h.wait(5000);
    await h.finger({ do: "key", key: "v" });
    await h.wait(5000);
    h.say(`${name}: PASTED INTO A PAGE'S FIELD:`, JSON.stringify(await h.js("document.querySelector('.paste-in').value").catch((e) => String(e).slice(0, 80))));
    await h.shot(`${name}-2-page`);
    if (name !== "link-alone") continue;
    // into a phone app's own field, as a person does it: a long press, then Paste; and a line of plain words after it, to
    // know that pasting there works at all
    h.say(`${name}: Messages:`, simctl("openurl", "booted", "sms:6045550123").trim() || "asked for");
    await h.wait(20000);
    await h.finger({ do: "native", note: "the link" }, 300_000);
    await h.shot(`${name}-3-messages`);
    simctl("openurl", "booted", "sms:6045550199");
    await h.wait(12000);
    run("xcrun", ["simctl", "pbcopy", "booted"], "plain words");
    await h.finger({ do: "native", note: "plain words" }, 300_000);
    await h.shot(`${name}-4-plain`);
  }
};
