// The weekend's picks as pictures to post (/go/weekly): a cover with the city at dusk, the picks as
// tickets, four to a page, and a last one with a code to scan. 1080 × 1440, what 小红书 and a WeChat
// group show whole. Drawn on the phone from the page's own data (src/weekly.ts), and again whenever
// a pick is ticked in or out; the caption follows. Each shows as a picture to long-press and save
// (WeChat's browser and Safari both offer it); all at once where the phone can share files.
import { ART, cityAt, frameAt } from "../view/sky";
import { code, cover, fit, font, H, lifted, lines, load, round, sheet, sky, ticketPath, toyBox, W, type Pic, type X } from "./draw";

/** A pick as the page's data has it (src/weekly.ts WeeklyPick). */
interface Pick {
  s: string;
  t: string;
  w: string;
  p: string;
  $: string;
  f: boolean;
  /** Its kind: whose toy and colour it has. */
  c: string;
  img: string | null;
  cap: string;
  /** How good it is: 0 the best. */
  r: number;
}
interface Data {
  lang: "zh" | "en";
  title: string;
  span: string;
  weather: string;
  total: number;
  picks: Pick[];
  more: Pick[];
  qr: string[];
  capHead: string;
  capTail: string;
}

const NIGHT = "#0e0c22";
const MOON = "#f5f4fd";
const AMBER = "#ffb82e";
const PAPER = "#fffbf3";
const INK_2 = "#5a5870";
const GEL_INK = "#8a5200";

const D = JSON.parse(document.getElementById("weekly-data")?.textContent ?? "null") as Data | null;
const zh = D?.lang === "zh";
const t = (a: string, b: string) => (zh ? a : b);
const cache = new Map<string, Promise<Pic>>();
const once = (src: string | null) => {
  if (!src) return Promise.resolve(null);
  if (!cache.has(src)) cache.set(src, load(src));
  return cache.get(src)!;
};
const toyOf = (kind: string) => once(`${ART}/toy/${kind}.webp`);
/** One pose out of the strip 团子's are packed in (art/sprites.py). */
const pose = (x: X, strip: Pic, i: number, n: number, l: number, top: number, size: number) => {
  if (!strip) return;
  const cell = strip.width / n;
  x.drawImage(strip, i * cell, 0, cell, strip.height, l, top, size, size);
};

/** Words standing out over a picture. */
function over(x: X, words: string, l: number, y: number, blur = 26) {
  x.save();
  x.shadowColor = "rgba(14,12,34,.55)";
  x.shadowBlur = blur;
  x.shadowOffsetY = 4;
  x.fillText(words, l, y);
  x.restore();
}

/** Stars in the upper sky, always the same ones. */
function stars(x: X, to: number) {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) {
    x.fillStyle = `rgba(255,255,255,${(0.25 + next() * 0.6).toFixed(2)})`;
    x.beginPath();
    x.arc(next() * W, next() * to, 1 + next() * 2.2, 0, 7);
    x.fill();
  }
}

/** The best few as small tickets, leaning on each other. */
function fan(x: X, best: { q: Pick; im: Pic; toy: Pic }[]) {
  const at = [
    [212, 694, -7],
    [868, 688, 7],
    [540, 672, -1],
  ];
  best.slice(0, 3).forEach((_, i, all) => {
    // the best last: on top, in the middle
    const { q, im, toy } = all[all.length - 1 - i];
    const [cx, cy, turn] = at[at.length - all.length + i];
    const [w, h] = i === all.length - 1 ? [342, 392] : [304, 350];
    x.save();
    x.translate(cx, cy);
    x.rotate((turn * Math.PI) / 180);
    const [l, top] = [-w / 2, -h / 2];
    const ph = h - 96;
    const path = () => ticketPath(x, l, top, w, h, 34, 15, ph);
    lifted(x, path, "#fff", 44, 20);
    x.save();
    path();
    x.clip();
    x.beginPath();
    x.rect(l, top, w, ph);
    x.clip();
    if (im) cover(x, im, im.width, im.height, l, top, w, ph);
    else toyBox(x, q.c, toy, l, top, w, ph);
    x.restore();
    x.fillStyle = NIGHT;
    font(x, 29, 800);
    lines(x, q.t, w - 36, 2).forEach((s, k, a) => x.fillText(s, l + 20, top + ph + (a.length > 1 ? 40 : 58) + k * 36));
    // its kind's toy, stuck on the corner
    if (im && toy) x.drawImage(toy, w / 2 - 78, top - 34, 108, 108);
    x.restore();
  });
}

function drawCover(picks: Pick[], imgs: Pic[], toys: Pic[], city: Pic): HTMLCanvasElement {
  const { c, x } = sheet();
  sky(x, 17.8, 0.8);
  stars(x, 420);
  if (city) x.drawImage(city, (W - 1420) / 2, H - 994 + 52, 1420, 994);
  x.textAlign = "center";
  // whose it is, then what it is, large
  const who = t("玩什么 · 大温哥华", "What's On · Greater Vancouver");
  font(x, 34, 700);
  const ww = x.measureText(who).width + 60;
  x.fillStyle = AMBER;
  round(x, (W - ww) / 2, 62, ww, 62, 31);
  x.fill();
  x.fillStyle = NIGHT;
  x.fillText(who, W / 2, 105);
  x.fillStyle = MOON;
  font(x, zh ? 158 : 128, 900);
  over(x, fit(x, D!.title, W - 80), W / 2, zh ? 292 : 276);
  font(x, 58, 750);
  over(x, D!.span, W / 2, 380);
  if (D!.weather) {
    font(x, 34, 600);
    over(x, fit(x, D!.weather, W - 120), W / 2, 436, 18);
  }
  x.textAlign = "left";
  fan(
    x,
    picks
      .map((q, i) => ({ q, im: imgs[i], toy: toys[i] }))
      .sort((a, b) => Number(!a.im) - Number(!b.im) || a.q.r - b.q.r)
      .slice(0, 3),
  );
  const n = t(`精选 ${picks.length} 个，往后翻`, `${picks.length} picks inside`);
  font(x, 44, 800);
  const nw = x.measureText(n).width + 118;
  x.save();
  x.shadowColor = "rgba(14,12,34,.4)";
  x.shadowBlur = 30;
  x.fillStyle = PAPER;
  round(x, (W - nw) / 2, H - 146, nw, 92, 46);
  x.fill();
  x.restore();
  x.fillStyle = NIGHT;
  x.fillText(n, (W - nw) / 2 + 42, H - 84);
  // an arrow, on to the next picture
  x.strokeStyle = GEL_INK;
  x.lineWidth = 7;
  x.lineCap = x.lineJoin = "round";
  x.beginPath();
  x.moveTo((W + nw) / 2 - 58, H - 118);
  x.lineTo((W + nw) / 2 - 38, H - 100);
  x.lineTo((W + nw) / 2 - 58, H - 82);
  x.stroke();
  return c;
}

function drawList(picks: Pick[], imgs: Pic[], toys: Pic[], k: number, n: number, walk: Pic): HTMLCanvasElement {
  const { c, x } = sheet();
  x.fillStyle = PAPER;
  x.fillRect(0, 0, W, H);
  const g = x.createRadialGradient(W * 0.8, -60, 0, W * 0.8, -60, 1100);
  g.addColorStop(0, "rgba(255,184,46,.34)");
  g.addColorStop(1, "rgba(255,184,46,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  x.fillStyle = NIGHT;
  font(x, 66, 850);
  x.fillText(D!.title, 60, 128);
  const tw0 = x.measureText(D!.title).width;
  font(x, 38, 650);
  x.fillStyle = GEL_INK;
  x.fillText(fit(x, D!.span, W - 60 - tw0 - 200), 60 + tw0 + 26, 126);
  if (n > 1) {
    x.textAlign = "right";
    x.fillStyle = INK_2;
    x.fillText(`${k + 1}/${n}`, W - 60, 126);
    x.textAlign = "left";
  }
  const h = 266;
  const left = 60;
  const wide = W - left * 2;
  const pw = 296;
  picks.forEach((q, i) => {
    const top = 178 + i * (h + 24);
    const path = () => ticketPath(x, left, top, wide, h, 38, 16, pw, true);
    lifted(x, path, "#fff", 34, 12, 0.2);
    x.save();
    path();
    x.clip();
    x.beginPath();
    x.rect(left, top, pw, h);
    x.clip();
    const im = imgs[i];
    if (im) cover(x, im, im.width, im.height, left, top, pw, h);
    else toyBox(x, q.c, toys[i], left, top, pw, h);
    x.restore();
    x.fillStyle = "rgba(14,12,34,.2)";
    for (let y = top + 30; y < top + h - 28; y += 22) x.fillRect(left + pw - 2, y, 4, 12);
    const tx = left + pw + 34;
    const room = wide - pw - 66;
    font(x, 33, 750);
    x.fillStyle = GEL_INK;
    x.fillText(fit(x, q.w, room), tx, top + 56);
    font(x, 43, 800);
    x.fillStyle = NIGHT;
    const name = lines(x, q.t, x.measureText(q.t).width <= room ? room : room - 24, 2);
    name.forEach((s, j) => x.fillText(s, tx, top + 114 + j * 54));
    // the place, then what it costs, in a pill of its own
    const y = top + h - 34;
    let px = tx;
    if (q.$) {
      font(x, 28, 750);
      const w = x.measureText(q.$).width + 32;
      x.fillStyle = q.f ? "#c9f7dc" : "#efeef5";
      round(x, tx, y - 34, w, 46, 23);
      x.fill();
      x.fillStyle = q.f ? "#1d6b42" : INK_2;
      x.fillText(q.$, tx + 16, y - 1);
      px += w + 16;
    }
    font(x, 31, 500);
    x.fillStyle = INK_2;
    const place = x.measureText(q.p).width <= tx + room - 84 - px ? q.p : q.p.split(" · ")[0];
    x.fillText(fit(x, place, tx + room - 84 - px), px, y);
    if (im && toys[i]) x.drawImage(toys[i]!, left + wide - 104, top + h - 100, 88, 88);
  });
  foot(x, walk, false);
  return c;
}

/** 团子 on its way, and where the rest is. */
function foot(x: X, walk: Pic, night: boolean) {
  pose(x, walk, 8, 10, 26, H - 122, 116);
  font(x, 36, 800);
  x.fillStyle = night ? MOON : NIGHT;
  x.fillText("changle.ca/go", 148, H - 50);
  font(x, 30, 500);
  x.fillStyle = night ? "rgba(245,244,253,.82)" : INK_2;
  x.textAlign = "right";
  x.fillText(t("每天早上 6 点更新", "Updated every morning"), W - 60, H - 50);
  x.textAlign = "left";
}

function drawEnd(city: Pic, roll: Pic): HTMLCanvasElement {
  const { c, x } = sheet();
  sky(x, 22);
  stars(x, 620);
  if (city) x.drawImage(city, (W - 1420) / 2, H - 994 + 236, 1420, 994);
  x.textAlign = "center";
  x.fillStyle = MOON;
  font(x, zh ? 100 : 88, 900);
  over(x, t("这个周末还有更多", "There's plenty more"), W / 2, 186);
  font(x, 40, 600);
  over(x, fit(x, t(`一共 ${D!.total} 个活动，每天早上 6 点更新`, `${D!.total} events this weekend, updated every morning`), W - 120), W / 2, 256, 18);
  // the code on a ticket, 团子 glad on top of it
  const w = 620;
  const h = 786;
  const l = (W - w) / 2;
  const top = 356;
  const path = () => ticketPath(x, l, top, w, h, 48, 24, 618);
  lifted(x, path, "#fff");
  code(x, D!.qr.length, (r, k) => D!.qr[r].charAt(k) === "1", l + 24, top + 24, w - 48, 30);
  x.fillStyle = "rgba(14,12,34,.2)";
  for (let i = l + 46; i < l + w - 44; i += 26) x.fillRect(i, top + 616, 14, 4);
  x.fillStyle = NIGHT;
  font(x, zh ? 42 : 38, 800);
  x.fillText(t("微信长按识别，看全部", "Scan for the whole weekend"), W / 2, top + 690);
  x.fillStyle = GEL_INK;
  font(x, 42, 800);
  x.fillText("changle.ca/go", W / 2, top + 746);
  pose(x, roll, 12, 13, l + w - 128, top - 128, 210);
  x.textAlign = "left";
  return c;
}

function run(d: Data) {
  const box = document.querySelector<HTMLElement>(".imgs");
  const save = document.querySelector<HTMLButtonElement>(".save-all");
  const cap = document.querySelector<HTMLTextAreaElement>(".cap textarea");
  if (!box) return;
  const all = [...d.picks, ...d.more];
  let chosen = d.picks.map((p) => p.s);
  let turn = 0;
  /** The pictures on the page, to save. */
  let drawn: HTMLCanvasElement[] = [];
  const caption = (picks: Pick[]) => `${d.capHead}\n\n${picks.map((q, i) => `${i + 1}. ${q.cap}`).join("\n")}\n\n${d.capTail}`;

  const draw = async () => {
    const mine = ++turn;
    const picks = all.filter((q) => chosen.includes(q.s));
    if (cap) cap.value = caption(picks);
    box.setAttribute("aria-busy", "true");
    const [imgs, toys, dusk, late, walk, roll] = await Promise.all([Promise.all(picks.map((q) => once(q.img))), Promise.all(picks.map((q) => toyOf(q.c))), once(cityAt(frameAt(17.8))), once(cityAt(frameAt(22))), once(`${ART}/mascot/walk-scarf.webp`), once(`${ART}/mascot/roll.webp`)]);
    if (mine !== turn) return;
    const per = 4;
    const n = Math.ceil(picks.length / per);
    const pages = [drawCover(picks, imgs, toys, dusk)];
    for (let k = 0; k < n; k++) {
      const part = <T>(a: T[]) => a.slice(k * per, k * per + per);
      pages.push(drawList(part(picks), part(imgs), part(toys), k, n, walk));
    }
    pages.push(drawEnd(late, roll));
    drawn = pages;
    box.replaceChildren(
      ...pages.map((c, i) => {
        const f = document.createElement("figure");
        const im = document.createElement("img");
        const words = document.createElement("figcaption");
        im.src = c.toDataURL("image/jpeg", 0.9);
        im.alt = t(`第 ${i + 1} 张`, `Picture ${i + 1}`);
        im.width = 540;
        im.height = 720;
        words.textContent = i === 0 ? t("封面", "Cover") : i === pages.length - 1 ? t("二维码（发微信用，小红书可以不发）", "QR code (for WeChat)") : t(`第 ${i} 页`, `Page ${i}`);
        f.append(im, words);
        return f;
      }),
    );
    box.removeAttribute("aria-busy");
    if (save) save.hidden = !(typeof navigator.canShare === "function" && "File" in window);
  };

  document.addEventListener("change", (e) => {
    const el = e.target as HTMLInputElement;
    if (el.name !== "pick") return;
    if (el.checked) {
      if (!chosen.includes(el.value)) chosen.push(el.value);
    } else chosen = chosen.filter((s) => s !== el.value);
    // one at least
    if (!chosen.length) {
      el.checked = true;
      chosen.push(el.value);
      return;
    }
    void draw();
  });
  save?.addEventListener("click", async () => {
    // (from the canvases: the page's policy lets nothing fetch a data: address)
    const blobs = await Promise.all(drawn.map((c) => new Promise<Blob | null>((done) => c.toBlob(done, "image/jpeg", 0.9))));
    const files = blobs.flatMap((b, i) => (b ? [new File([b], `changle-weekend-${i + 1}.jpg`, { type: b.type })] : []));
    if (navigator.canShare?.({ files })) navigator.share({ files }).catch(() => undefined);
  });
  const copy = document.querySelector<HTMLButtonElement>(".copy-cap");
  copy?.addEventListener("click", async () => {
    if (!cap) return;
    try {
      await navigator.clipboard.writeText(cap.value);
    } catch {
      cap.select();
      document.execCommand("copy");
    }
    const was = copy.textContent;
    copy.textContent = t("已复制", "Copied");
    setTimeout(() => (copy.textContent = was), 2000);
  });
  void draw();
}
if (D) run(D);
