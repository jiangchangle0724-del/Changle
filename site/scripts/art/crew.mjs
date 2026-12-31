// Five of the site's own minis side by side (public/art/v1/people/crew.webp): the sheet that comes up on somebody's
// third visit has them (src/account/ThirdTime.tsx). They are photographed by the site itself (src/account/toy/studio.ts),
// so they are the toys anyone can put together at /me/toy, and a new hat or a better light is a run away:
//   npm run dev -- --port 5173 &   node scripts/art/crew.mjs [http://127.0.0.1:5173] [out.webp]
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";

const [site = "http://127.0.0.1:5173", out = "public/art/v1/people/crew.webp"] = process.argv.slice(2);
const mini = (over) => ({ v: 2, iris: 0, cheek: "blush", beard: "none", topColor: -1, specs: "none", move: "wave", ...over });
/** who, what they are doing, where they stand from the left and how tall they are: the one in the middle is in front */
const CREW = [
  [mini({ skin: 1, hair: "long", hairColor: 1, eye: "dot", brow: "soft", mouth: "tongue", cheek: "freckles", wear: "jersey", color: 6, top: "duck", frame: 3 }), "wave", 0, 268],
  [mini({ skin: 3, hair: "slick", hairColor: 7, eye: "sharp", iris: 3, brow: "thick", mouth: "o", wear: "tang", color: 15, top: "cat", specs: "square", frame: 6 }), "cheers", 168, 300],
  [mini({ skin: 5, hair: "bob", hairColor: 8, eye: "dot", iris: 3, brow: "none", mouth: "fang", wear: "hoodie", color: 0, top: "cat", frame: 5 }), "heart", 487, 300],
  [mini({ skin: 2, hair: "buns", hairColor: 12, eye: "dot", brow: "thick", mouth: "fang", cheek: "freckles", wear: "chef", color: 10, top: "bow", topColor: 2, frame: 7 }), "wave", 647, 270],
  [mini({ skin: 0, hair: "bob", hairColor: 4, eye: "dot", brow: "thick", mouth: "smile", cheek: "lines", wear: "dress", color: 5, top: "party", topColor: 14, specs: "hearts", frame: 2 }), "cheer", 330, 340],
];
const [WIDE, TALL] = [831, 340];

const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await (await browser.newContext({ viewport: { width: 800, height: 700 }, deviceScaleFactor: 2 })).newPage();
await page.goto(`${site}/ui-preview.html`);
const picture = await page.evaluate(
  async ([crew, wide, tall]) => {
    const { stillOf } = await import("/src/account/toy/studio.ts");
    const all = Object.assign(document.createElement("canvas"), { width: wide, height: tall });
    const to = all.getContext("2d");
    for (const [toy, move, x, height] of crew) {
      const one = await stillOf(toy, move);
      // (a still has air around it: they stand by what is drawn)
      const { data, width } = one.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, one.width, one.height);
      const box = [width, one.height, 0, 0];
      for (let i = 3; i < data.length; i += 4)
        if (data[i] > 8) {
          const [px, py] = [((i - 3) / 4) % width, Math.floor((i - 3) / 4 / width)];
          box[0] = Math.min(box[0], px); box[1] = Math.min(box[1], py); box[2] = Math.max(box[2], px + 1); box[3] = Math.max(box[3], py + 1);
        }
      const [w, h] = [box[2] - box[0], box[3] - box[1]];
      to.drawImage(one, box[0], box[1], w, h, x, tall - height, (w * height) / h, height);
    }
    return all.toDataURL("image/webp", 0.9);
  },
  [CREW, WIDE, TALL],
);
writeFileSync(out, Buffer.from(picture.split(",")[1], "base64"));
console.log(`${out}: ${Math.round(Buffer.from(picture.split(",")[1], "base64").length / 1024)} KB`);
await browser.close();
