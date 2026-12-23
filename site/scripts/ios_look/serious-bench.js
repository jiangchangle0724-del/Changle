/** (for one look only, not to be merged) What takes an iPhone seconds in drawing tonight's picture. */
(() => {
  if (sessionStorage.getItem("ios.drive") !== "serious-bench") return;
  sessionStorage.removeItem("ios.drive");
  const out = document.createElement("pre");
  out.style.cssText = "position:fixed;inset:0;z-index:99999;margin:0;padding:8px;background:#000;color:#7dffb0;font:700 7.5px/1.2 ui-monospace,monospace;white-space:pre-wrap;columns:2;column-gap:8px";
  document.documentElement.append(out);
  const say = (s) => (out.textContent += `${s}\n`);
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const time = async (name, f) => {
    const t = performance.now();
    let r = "";
    try {
      r = (await f()) ?? "";
    } catch (e) {
      r = `! ${e.message}`;
    }
    say(`${Math.round(performance.now() - t)}ms ${name}${typeof r === "string" ? ` ${r}` : ""}`);
    await wait(60);
    return r;
  };
  // every canvas method, how often and how long
  let sums = {};
  const watch = (proto, key) => {
    const d = Object.getOwnPropertyDescriptor(proto, key);
    const note = (t) => {
      const s = (sums[key] ??= [0, 0]);
      s[0]++;
      s[1] += performance.now() - t;
    };
    if (d.set) Object.defineProperty(proto, key, { ...d, set(v) { const t = performance.now(); d.set.call(this, v); note(t); } });
    else proto[key] = function (...a) { const t = performance.now(); const r = d.value.apply(this, a); note(t); return r; };
  };
  const C = CanvasRenderingContext2D.prototype;
  for (const k of ["font", "fillText", "measureText", "drawImage", "fillRect", "fill", "strokeRect", "getImageData"]) watch(C, k);
  for (const k of ["toBlob", "toDataURL"]) watch(HTMLCanvasElement.prototype, k);
  for (const k of ["width", "height"]) watch(HTMLCanvasElement.prototype, k);
  const told = () => {
    const s = Object.entries(sums).filter(([, v]) => v[1] >= 1).sort((a, b) => b[1][1] - a[1][1]).map(([k, v]) => ` ${k} ${v[0]}x ${Math.round(v[1])}`).join("\n");
    sums = {};
    return s;
  };
  const SERIF = '"Iowan Old Style", "Palatino Linotype", Georgia, "Songti SC", STSong, "Noto Serif SC", "Noto Serif CJK SC", "Source Han Serif SC", SimSun, serif';
  const people = ["阿强", "小美", "老王", "Kelly"].map((name, i) => ({ name, kind: "动", means: "看你一眼，就知道你在编。", use: `例 别编了，他已经${name}你了。`, score: `${2 - (i > 1 ? 2 : i)} 分`, color: ["#a06bff", "#2be07a", "#ffb12b", "#32b4ff"][i], first: i === 0 }));
  const words = [{ main: "美拉德反应", sub: "Maillard reaction", means: "糖和蛋白质在高温下发生的反应，让牛排、面包皮、烤咖啡变成棕色并产生香气。1912年法国化学家发现。" }];
  const page = { lang: "zh", game: "一本正经", title: "今晚词典", date: "2026年12月23日", people, words, wordsHeading: "今晚学到的 1 个词", scan: "扫码来玩", about: "每人一本词典，只有一本印了释义。", url: "https://changle.ca/g/in-all-seriousness?from=poster", site: "changle.ca", gel: "#a06bff" };
  const jpeg = (c) => new Promise((r) => c.toBlob(r, "image/jpeg", 0.92));
  const fresh = (w, h, more) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return [c, c.getContext("2d", more)];
  };
  // the longest the page stood still while f ran
  const still = async (f) => {
    let worst = 0;
    let last = performance.now();
    let on = true;
    const ch = new MessageChannel();
    ch.port1.onmessage = () => {
      const n = performance.now();
      worst = Math.max(worst, n - last);
      last = n;
      if (on) ch.port2.postMessage(0);
    };
    ch.port2.postMessage(0);
    await wait(30);
    worst = 0;
    const r = await f();
    await wait(0);
    on = false;
    return [Math.round(worst), r];
  };
  const run = async () => {
    await wait(6000);
    const { file } = await (await fetch("/ios-picture.json")).json();
    const now = (await import(file)).drawNight;
    const old = (await import("/ios-old-picture.js")).drawNight;
    for (const [name, draw] of [["NEW cold", now], ["NEW again", now], ["OLD cold", old], ["OLD again", old]]) {
      await time(`${name}`, async () => {
        const [w, c] = await still(() => draw(page));
        window.__c = c;
        return `${c.width}x${c.height} STILL ${w}`;
      });
      say(told());
    }
    await time("a pixel back", () => void window.__c.getContext("2d").getImageData(0, 0, 1, 1));
    await time("toBlob", async () => `${Math.round((await jpeg(window.__c)).size / 1024)}KB`);
    told();
    // each family by itself, a size nobody has had: Latin, Chinese, and the same again with other characters
    const [, g] = fresh(1080, 10);
    const ms = (f) => { const t = performance.now(); f(); return (performance.now() - t).toFixed(1); };
    const body = getComputedStyle(document.documentElement).getPropertyValue("--font-text").trim();
    const display = getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim();
    say("family: set / latin / zh / other zh");
    let size = 131;
    const family = async (name, weight, stack) => {
      size += 1;
      const a = ms(() => (g.font = `${weight} ${size}px ${stack}`));
      const b = ms(() => g.measureText("Amber"));
      const c = ms(() => g.measureText("彳亍"));
      const d = ms(() => g.measureText("魑魅魍魉饕餮"));
      say(` ${a} / ${b} / ${c} / ${d} ${weight} ${name}`);
      await wait(20);
    };
    for (const f of SERIF.split(", ")) await family(f, 900, f === "serif" ? f : `${f}, sans-serif`);
    for (const w of [900, 900, 900, 700, 400]) await family("the serif list", w, SERIF);
    await family("the serif list, italic", "italic 500", SERIF);
    for (const w of [900, 600, 600, 400]) await family("text", w, body);
    await family("display", 800, display);
    await family("system-ui", 600, "system-ui");
    await family("PingFang SC", 600, '"PingFang SC"');
    await family("Songti SC only", 900, '"Songti SC"');
    // many characters of one size: together, and each by itself
    const many = "糖和蛋白质在高温下发生的反应让牛排面包皮烤咖啡变成棕色并产生香气法国化学家发现指小步慢走走停明代正字通说左脚迈步叫右脚迈步叫一种中药菊科草本相传南朝宋武帝刘裕小名寄奴用它治好了箭伤后人就用他的小名叫它";
    g.font = `400 171px ${body}`;
    say(`${ms(() => { for (const ch of many) g.measureText(ch); })} one by one, ${many.length} characters`);
    g.font = `400 172px ${body}`;
    say(`${ms(() => g.measureText(many))} the same at once, another size`);
    say(`${ms(() => { for (let i = 1; i < 60; i++) g.measureText(many.slice(0, i)); })} 60 growing lines`);
    g.font = `900 173px ${SERIF}`;
    say(`${ms(() => g.measureText(many))} at once, serif`);
    // the same on the page: laid out, then painted
    for (const [name, css] of [["serif 900", `900 SIZE ${SERIF}`], ["serif 900 again", `900 SAME ${SERIF}`], ["serif 900 other size", `900 SIZE ${SERIF}`], ["serif 400", `400 SIZE ${SERIF}`], ["text 900", `900 SIZE ${body}`], ["text 600", `600 SIZE ${body}`], ["display 800", `800 SIZE ${display}`]]) {
      if (!css.includes("SAME")) size += 1;
      const el = document.createElement("p");
      el.style.cssText = `position:fixed;left:0;top:0;opacity:.02;white-space:nowrap;font:${css.replace(/SIZE|SAME/, `${size / 2}px`)}`;
      el.textContent = "正字通说左脚迈步叫";
      const a = ms(() => { document.documentElement.append(el); void el.offsetWidth; });
      const t = performance.now();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      say(` ${a} laid out, ${Math.round(performance.now() - t)} till shown: ${name}`);
      el.remove();
    }
    // the pictures the word, the open book and the reveal bring: fetched, decoded, shown
    for (const name of ["dict-cover", "dict-page", "lectern", "part-judge", "part-honest-big", "part-bluffer-big"]) {
      const im = new Image();
      im.src = `/art/v1/prop/${name}.webp?bench`;
      await new Promise((r) => (im.onload = im.onerror = r));
      im.style.cssText = "position:fixed;left:0;top:0;width:300px;opacity:.02";
      let t = performance.now();
      const [w] = await still(() => im.decode());
      const a = Math.round(performance.now() - t);
      t = performance.now();
      const [v] = await still(async () => { document.documentElement.append(im); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
      say(` ${a} decoded (still ${w}), ${Math.round(performance.now() - t)} shown (still ${v}) ${name} ${im.naturalWidth}x${im.naturalHeight}`);
      im.remove();
    }
    // the parts of the picture, each on a canvas of its own, till a pixel comes back
    const paper = new Image();
    paper.src = "/art/v1/prop/dict-page.webp";
    await paper.decode();
    for (const [name, more] of [["gpu", {}], ["cpu", { willReadFrequently: true }]]) {
      const back = (x) => void x.getImageData(0, 0, 1, 1);
      const [c, x] = fresh(1080, 1640, more);
      await time(`${name} fill`, () => { x.fillStyle = "#a06bff"; x.fillRect(0, 0, 1080, 1640); back(x); });
      await time(`${name} shadow 30`, () => { x.save(); x.shadowColor = "rgba(12,6,34,0.55)"; x.shadowBlur = 30; x.shadowOffsetY = 10; x.fillStyle = "#fdf3dc"; x.fillRect(44, 44, 992, 1552); x.restore(); back(x); });
      await time(`${name} multiply`, () => { x.globalCompositeOperation = "multiply"; x.drawImage(paper, 44, 44, 992, 1552); x.globalCompositeOperation = "source-over"; back(x); });
      await time(`${name} 60 texts, 100px scaled`, () => { x.fillStyle = "#2b2140"; for (let i = 0; i < 60; i++) { x.font = `${i % 2 ? 600 : 400} 100px ${body}`; x.save(); x.translate(60, 60 + i * 25); x.scale(0.3, 0.3); x.fillText(`第${i}行 让牛排、面包皮、烤咖啡变成棕色`, 0, 0); x.restore(); } back(x); });
      await time(`${name} jpeg`, async () => `${Math.round((await jpeg(c)).size / 1024)}KB`);
    }
    say("done");
  };
  void run().catch((e) => say(`stopped ${e.message}`));
})();
