// Paints the travelers' faces and puts them into their files: node faces.cjs <raw dir> <out dir>
// (raw dir: what build.mjs wrote with RAW set; needs playwright and esbuild)
const { chromium } = require("playwright");
const esbuild = require("esbuild");
const fs = require("node:fs");
const path = require("node:path");

(async () => {
  const [raw, out] = process.argv.slice(2);
  const { outputFiles } = await esbuild.build({ entryPoints: [path.join(__dirname, "page.ts")], bundle: true, write: false, format: "iife", logLevel: "error" });
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader"] });
  const page = await browser.newPage();
  await page.setContent("<!doctype html><body></body>");
  await page.addScriptTag({ content: outputFiles[0].text });
  const sheets = await page.evaluate(() => window.sheets(256, 0.9));
  await browser.close();
  fs.mkdirSync(out, { recursive: true });
  for (const [key, url] of Object.entries(sheets)) {
    const file = path.join(raw, `${key}.toy`);
    if (!fs.existsSync(file)) continue;
    const buf = fs.readFileSync(file);
    const len = buf.readUInt32LE(4);
    const head = JSON.parse(buf.subarray(8, 8 + len).toString());
    let body = buf.subarray(8 + len);
    // (a file that has its faces already loses them first)
    if (head.at.face) body = body.subarray(0, head.at.face[0]);
    const face = Buffer.from(url.split(",")[1], "base64");
    head.at.face = [body.length, face.length];
    let h = Buffer.from(JSON.stringify(head));
    h = Buffer.concat([h, Buffer.alloc((4 - (h.length % 4)) % 4, 32)]);
    const size = Buffer.alloc(8);
    size.write("BTT1", 0, "latin1");
    size.writeUInt32LE(h.length, 4);
    const all = Buffer.concat([size, h, body, face, Buffer.alloc((4 - (face.length % 4)) % 4)]);
    fs.writeFileSync(path.join(out, `${key}.toy`), all);
    if (process.env.SHEETS) fs.writeFileSync(path.join(process.env.SHEETS, `${key}.webp`), face);
    console.log(`${key} ${Math.round(all.length / 1024)} KB (faces ${Math.round(face.length / 1024)} KB)`);
  }
})();
