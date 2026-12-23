// The picture a sent link shows (media/3d/share.jpg, 1200 × 630), from the table's wide photograph
// (photo.cjs), the photographs themselves at the sizes the pages use, and their tiny stand-ins inside the
// first screen the page carries (src/client/boot.html).
//   node scripts/share.cjs tall.png wide.png
const { chromium } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const [, , tall, wide] = process.argv;
const media = path.join(__dirname, "../src/client/media/3d");
const logo = JSON.parse(fs.readFileSync(path.join(__dirname, "../src/client/art/logo.json"), "utf8"));
const png = (f) => `data:image/png;base64,${fs.readFileSync(f).toString("base64")}`;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(`<!doctype html><style>
    body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #0e0d24; font-family: "Noto Sans SC", "Noto Sans CJK SC", sans-serif; }
    img { position: absolute; left: -22px; top: -72px; width: 1348px; }
    .dark { position: absolute; inset: 0; background: linear-gradient(90deg, transparent 46%, rgba(14, 13, 36, 0.94) 62%, #0e0d24 76%); }
    .words { position: absolute; left: 680px; top: 144px; width: 460px; text-align: center; color: #fff; }
    svg { width: 460px; display: block; fill: #ffcb55; }
    p { margin: 26px 0 28px; font-size: 29px; font-weight: 700; }
    b { display: inline-block; padding: 12px 27px 14px; border-radius: 40px; background: #ff8a6b; color: #15132f; font-size: 28px; }
  </style><img src="${png(wide)}"><div class="dark"></div><div class="words">
    <svg viewBox="0 0 330 142"><path d="${logo.zh.d}" transform="translate(${(330 - logo.zh.w) / 2} 0)"/><path d="${logo.enSmall.d}" transform="translate(${(330 - logo.enSmall.w) / 2} 105)" opacity=".82"/></svg>
    <p>掷骰子 · 买城市 · 收租金</p><b>changle.ca/trip</b></div>`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(media, "share.jpg"), type: "jpeg", quality: 84 });
  // (the browser makes the small webp files too)
  const small = (f, w, h, quality) =>
    page.evaluate(async ([src, w, h, quality]) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d");
      g.imageSmoothingQuality = "high";
      g.drawImage(img, 0, 0, w, h);
      return c.toDataURL("image/webp", quality);
    }, [png(f), w, h, quality]);
  for (const [f, name, w, h] of [[tall, "table-tall", 860, 1504], [wide, "table-wide", 1600, 900]]) {
    fs.writeFileSync(path.join(media, `${name}.webp`), Buffer.from((await small(f, w, h, 0.8)).split(",")[1], "base64"));
  }
  const first = path.join(__dirname, "../src/client/boot.html");
  const tiny = [await small(tall, 18, 32, 0.6), await small(wide, 30, 17, 0.6)];
  fs.writeFileSync(first, fs.readFileSync(first, "utf8").replace(/data:image\/webp;base64,[^)]+/g, () => tiny.shift()));
  await browser.close();
  for (const f of ["share.jpg", "table-tall.webp", "table-wide.webp"]) console.log(f, Math.round(fs.statSync(path.join(media, f)).size / 1024), "KB");
})();
