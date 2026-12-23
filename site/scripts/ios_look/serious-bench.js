/** (for one look only, not to be merged) What an iPhone's first Chinese letters cost, typeface by typeface, and tonight's picture. */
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
    const ms = (f) => { const t = performance.now(); f(); return (performance.now() - t).toFixed(1); };
    const css = getComputedStyle(document.documentElement);
    const body = css.getPropertyValue("--font-text").trim();
    const display = css.getPropertyValue("--font-display").trim();
    const song = css.getPropertyValue("--sf-serif").trim();
    // a word on the page: laid out for the first time, then shown
    const word = async (name, font, text) => {
      const el = document.createElement("p");
      el.style.cssText = `position:fixed;left:0;top:0;opacity:.02;white-space:nowrap;font:${font}`;
      el.textContent = text;
      const a = ms(() => { document.documentElement.append(el); void el.offsetWidth; });
      const t = performance.now();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      say(`${a} + ${Math.round(performance.now() - t)} ${name}`);
      el.remove();
      await wait(30);
    };
    say("laid out + shown, ms");
    await word("NEW list 900 40 zh", `900 40px ${song}`, "胡兀鹫");
    await word("NEW list 900 40 latin", `900 40px ${song}`, "Kelly");
    await word("NEW list 500 16 〔动〕", `500 16px ${song}`, "〔动〕");
    await word("NEW list 900 43 zh", `900 43px ${song}`, "胡兀鹫");
    await word("one missing name A, zh", '900 41px "Nobody Has This A", sans-serif', "魑魅魍魉");
    await word("one missing name B, zh", '900 41px "Nobody Has This B", sans-serif', "魑魅魍魉");
    await word("name A again, other size", '900 42px "Nobody Has This A", sans-serif', "魑魅魍魉");
    await word("name A again, italic", 'italic 400 42px "Nobody Has This A", sans-serif', "魑魅魍魉");
    await word("no missing name", "900 44px sans-serif", "魑魅魍魉");
    await word("Songti SC alone", '900 45px "Songti SC", sans-serif', "魑魅魍魉");
    await word("Songti SC, other size", '900 46px "Songti SC", sans-serif', "魑魅魍魉");
    await word("Songti SC, italic", 'italic 400 46px "Songti SC", sans-serif', "魑魅魍魉");
    await word("STSong alone", '900 45px "STSong", sans-serif', "魑魅魍魉");
    await word("Noto Serif SC alone", '900 45px "Noto Serif SC", sans-serif', "魑魅魍魉");
    await word("SimSun alone", '900 45px "SimSun", sans-serif', "魑魅魍魉");
    await word("OLD list 900 40 latin", `900 40px ${SERIF}`, "Kelly");
    await word("OLD list 900 40 zh", `900 40px ${SERIF}`, "胡兀鹫");
    await word("OLD the same again", `900 40px ${SERIF}`, "胡兀鹫");
    await word("OLD other characters", `900 40px ${SERIF}`, "正字通说左脚");
    await word("OLD other size", `900 47px ${SERIF}`, "胡兀鹫");
    await word("OLD italic 16 latin", `italic 400 16px ${SERIF}`, "Bearded");
    await word("OLD italic 16 〔动〕", `italic 400 16px ${SERIF}`, "〔动〕");
    await word("OLD italic 17 〔动〕", `italic 400 17px ${SERIF}`, "〔动〕");
    const line = "欧亚非高山上的大型猛禽，是已知唯一以骨头为主食的脊椎动物，骨头占它食物的70%到90%。";
    for (const [w, px] of [[600, 17.3], [600, 18.7], [400, 13.3], [800, 15.7], [600, 17.3]]) await word(`text ${w} ${px}, 40 zh`, `${w} ${px}px ${body}`, line);
    const less = body.split(", ").filter((f) => f !== '"Figtree"').join(", ");
    for (const [w, px] of [[600, 19.3], [600, 20.7], [400, 14.3], [800, 16.7]]) await word(`text without "Figtree" ${w} ${px}`, `${w} ${px}px ${less}`, line);
    for (const [w, px] of [[600, 19.9], [400, 14.9]]) await word(`-apple-system ${w} ${px}`, `${w} ${px}px -apple-system`, line);
    for (const [w, px] of [[600, 19.9], [400, 14.9]]) await word(`PingFang SC ${w} ${px}`, `${w} ${px}px "PingFang SC"`, line);
    await word("display 800 30 zh", `800 30.3px ${display}`, "小美骗过了裁判");
    await word("display 800 33 zh", `800 33.3px ${display}`, "小美骗过了裁判");
    // the picture
    const { file } = await (await fetch("/ios-picture.json")).json();
    const draw = (await import(file)).drawNight;
    for (const name of ["picture cold", "picture again"]) {
      await time(name, async () => {
        const [w, c] = await still(() => draw(page));
        window.__c = c;
        return `${c.width}x${c.height} STILL ${w}`;
      });
      say(told());
    }
    await time("toBlob", async () => `${Math.round((await jpeg(window.__c)).size / 1024)}KB`);
    told();
    for (const name of ["dict-page", "part-honest-big", "part-bluffer-big"]) {
      const im = new Image();
      im.src = `/art/v1/prop/${name}.webp?bench`;
      await new Promise((r) => (im.onload = im.onerror = r));
      im.style.cssText = "position:fixed;left:0;top:0;width:300px;opacity:.02";
      let t = performance.now();
      const [w] = await still(() => im.decode());
      const a = Math.round(performance.now() - t);
      t = performance.now();
      const [v] = await still(async () => { document.documentElement.append(im); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
      say(`${a} decoded (still ${w}), ${Math.round(performance.now() - t)} shown (still ${v}) ${name}`);
      im.remove();
    }
    const paper = new Image();
    paper.src = "/art/v1/prop/dict-page.webp";
    await paper.decode();
    for (const [name, more] of [["gpu", {}], ["cpu", { willReadFrequently: true }]]) {
      const back = (x) => void x.getImageData(0, 0, 1, 1);
      const [c, x] = fresh(1080, 1640, more);
      await time(`${name} fill`, () => { x.fillStyle = "#a06bff"; x.fillRect(0, 0, 1080, 1640); back(x); });
      await time(`${name} shadow 30`, () => { x.save(); x.shadowColor = "rgba(12,6,34,0.55)"; x.shadowBlur = 30; x.shadowOffsetY = 10; x.fillStyle = "#fdf3dc"; x.fillRect(44, 44, 992, 1552); x.restore(); back(x); });
      await time(`${name} multiply`, () => { x.globalCompositeOperation = "multiply"; x.drawImage(paper, 44, 44, 992, 1552); x.globalCompositeOperation = "source-over"; back(x); });
      await time(`${name} jpeg`, async () => `${Math.round((await jpeg(c)).size / 1024)}KB`);
    }
    say("done");
  };
  void run().catch((e) => say(`stopped ${e.message}`));
})();
