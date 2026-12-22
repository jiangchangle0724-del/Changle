/* The paper on its own (site/src/party/postit/paper): `lab.peel("down", 0.4)` draws that moment. */
import { Paper, rgb, type Sheet, type Shade } from "../src/party/postit/paper/engine";
import { sheetInk, writeWord } from "../src/party/postit/paper/ink";
import { markerReady } from "../src/party/postit/paper/marker";
import { peeling, resting, type Way } from "../src/party/postit/paper/peel";

const c = document.getElementById("c") as HTMLCanvasElement;
const paper = Paper.on(c)!;
const YELLOW = rgb("#f7df3c");
await markerReady();
const W = innerWidth;
const H = innerHeight;
paper.resize(W, H);
const w = W - 24;
const h = H - 96;
const word = (zh: string, en: string, marked?: string, lead = true) =>
  sheetInk(w, h, 2, (ctx) => writeWord(ctx, { x: w * 0.07, y: h * 0.13, w: w * 0.86, h: h * 0.8 }, { zh, en }, lead, marked));

function stack(top: Partial<Sheet> | null, ink: ReturnType<typeof word>, under: ReturnType<typeof word>, cast?: Sheet["cast"]) {
  const y = -28;
  const things: ({ shade: Shade } | { sheet: Sheet })[] = [{ shade: { x: 6, y: y - 16, w: w * 0.98, h: h * 0.98, soft: 16, dark: 0.55 } }];
  for (let i = 6; i > 0; i--) things.push({ sheet: { w, h, x: i * 0.7, y: y - i * 1.5, paper: YELLOW, dim: 0.72 + (i % 2) * 0.1, lamp: 0.3 } });
  things.push({ sheet: { w, h, y, paper: YELLOW, ink: under, ...resting(w, h), cast } });
  if (top) things.push({ sheet: { w, h, paper: YELLOW, ink, ...top, y: y + (top.y ?? 0) } });
  paper.draw(things);
}
const a = word("珍珠奶茶", "Bubble tea", "珍珠｜奶茶");
const b = word("孙悟空", "Sun Wukong");
const lab = {
  rest: () => stack({ ...resting(w, h) }, a, b),
  peel: (way: Way, p: number) => {
    const { sheet, cast } = peeling(w, h, way, p);
    stack(sheet, a, b, cast);
  },
  word: (zh: string, en: string, marked?: string, lead = true) => stack({ ...resting(w, h) }, word(zh, en, marked, lead), b),
};
Object.assign(window, { lab, ready: true });
lab.rest();
