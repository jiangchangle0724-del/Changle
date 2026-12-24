// The picture a chat shows with a link to 一个人当裁判 (/g/in-all-seriousness/play, where changle.ca/cidian leads): a word
// nobody knows, three who all say they do, and the judge, who is whoever opens it. The people and the paper are the game's.
// Run Vite dev (npm run dev -- --port 5173), then: node scripts/serious_og.mjs [http://127.0.0.1:5173]
// Writes public/og/in-all-seriousness-solo.jpg, 1200x630. A chat may show only the square in its middle: the question and
// the three are in it. (Chats keep a picture by its address: when it changes, so does the ?v= in scripts/postbuild.ts.)
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://127.0.0.1:5173";
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2, locale: "zh-CN" });
await page.goto(`${base}/g/in-all-seriousness/play?c=solo`);
await page.waitForSelector("#root .solo-hello");
await page.evaluate(async () => {
  const { person, guestPics } = await import("/src/games/posterKit.ts");
  const { THREE } = await import("/src/party/straightface/SoloHello.tsx");
  const { songReady } = await import("/src/party/straightface/song.ts");
  const style = document.createElement("style");
  style.textContent = `
    .og{position:fixed;inset:0;z-index:999;overflow:hidden;color:var(--color-text);background:
      radial-gradient(44% 66% at 50% 72%,rgba(150,110,255,.72),transparent 76%),
      linear-gradient(#24135f,#0d0b20 92%)}
    .og>*{position:absolute;margin:0}
    .og h1{left:66px;right:0;top:26px;text-align:center;font:900 136px/1.16 "Changle Song",serif;letter-spacing:.01em;text-shadow:0 3px 0 rgba(12,6,40,.5)}
    .og h1 em{font-style:normal;color:#ffd479}
    .og h2{left:0;right:0;top:196px;text-align:center;font:700 34px/1.2 var(--font-display);color:#cdbcff}
    .og canvas{width:370px;height:370px;filter:drop-shadow(0 14px 22px rgba(5,2,20,.5))}
    .og .bub{padding:11px 22px 13px;border-radius:22px;background:#f7f3ff;color:#120d26;font:900 27px/1.2 "Figtree Variable","Noto Sans CJK SC";white-space:nowrap;transform:translateX(-50%)}
    .og .bub::after{content:"";position:absolute;left:50%;bottom:-13px;width:26px;height:15px;margin-left:-13px;background:inherit;clip-path:polygon(0 0,100% 0,50% 100%)}
    .og .judge{left:-34px;top:262px;width:384px;height:384px;filter:drop-shadow(0 14px 26px rgba(5,2,20,.55))}
    .og .slip{left:876px;top:212px;width:310px;height:330px;padding:40px 0 0 54px;border-radius:16px;color:#2b2140;background:url(/art/v1/prop/dict-page.webp) 0 0/100% 100% #fdf3dc;background-blend-mode:multiply;box-shadow:0 20px 44px rgba(5,2,20,.6);transform:rotate(5deg)}
    .og .slip::before{content:"";position:absolute;left:30px;top:0;bottom:0;border-left:2px solid rgba(200,70,80,.42)}
    .og .slip b{display:block;font:900 54px/1.1 "Iowan Old Style","Palatino Linotype",Georgia,serif}
    .og .slip i{display:block;height:20px;margin:16px 40px 0 0;border-radius:3px;background:#2b2140}
    .og .slip i:last-child{width:120px}
    .og small{right:34px;bottom:18px;font:700 21px/1 "Figtree Variable";color:#cdbcff}`;
  const card = document.createElement("div");
  card.className = "og";
  card.innerHTML = `<h1>谁<em>没瞎编</em>？</h1><h2>Who isn’t making it up?</h2>
    <img class="judge" src="/art/v1/prop/part-judge.webp" alt="">
    <div class="slip"><b>Skookum</b><i></i><i></i></div><small>changle.ca/cidian</small>`;
  document.head.append(style);
  document.body.append(card);
  await songReady("谁没瞎编？");
  const crew = THREE.map((w) => ({ c: w.c, h: w.hat }));
  const pics = await guestPics(crew.map((w) => ({ ...w, mood: "cheer" })));
  const says = ["我知道！", "I know!", "我知道！"];
  // (the middle one in front)
  for (const i of [0, 2, 1]) {
    const c = Object.assign(document.createElement("canvas"), { width: 900, height: 900 });
    person(c.getContext("2d"), pics, crew[i], "cheer", false, 450, 780, 900);
    const x = 600 + (i - 1) * 200;
    c.style.left = `${x - 185}px`;
    c.style.top = `${i === 1 ? 304 : 292}px`;
    const b = Object.assign(document.createElement("div"), { className: "bub", textContent: says[i] });
    // (nor is a wide exclamation mark in the middle of itself)
    if (i !== 1) b.style.paddingRight = "9px";
    b.style.left = `${x}px`;
    b.style.top = `${i === 1 ? 336 : 318}px`;
    card.append(c, b);
  }
  // (the judge in front, with the gavel up)
  card.append(card.querySelector(".judge"));
  await document.fonts.ready;
  await Promise.all([...card.querySelectorAll("img")].map((i) => i.decode()));
});
await page.waitForTimeout(400);
const big = `data:image/png;base64,${(await page.screenshot({ clip: { x: 0, y: 0, width: 1200, height: 630 } })).toString("base64")}`;
const url = await page.evaluate(async (src) => {
  const pic = Object.assign(new Image(), { src });
  await pic.decode();
  const c = Object.assign(document.createElement("canvas"), { width: 1200, height: 630 });
  const ctx = c.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(pic, 0, 0, 1200, 630);
  return c.toDataURL("image/jpeg", 0.88);
}, big);
const bytes = Buffer.from(url.split(",")[1], "base64");
writeFileSync(fileURLToPath(new URL("../public/og/in-all-seriousness-solo.jpg", import.meta.url)), bytes);
console.log(`public/og/in-all-seriousness-solo.jpg: ${(bytes.length / 1024).toFixed(0)} KB`);
await browser.close();
