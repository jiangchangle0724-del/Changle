// The picture of a ticket to send: the city at the event's hour, the ticket over it, and a code that
// opens the event. 1080 × 1440, the shape WeChat and 小红书 show whole. Drawn on the phone; the event's
// picture comes through our own address (/go/img/<slug>), so the canvas may be saved.
import qrcode from "qrcode-generator";
import type { World } from "../view/days";
import { dayOf, type Ev } from "../view/ev";
import { dayName, pick2, placeOf, priceOf, whenOf } from "../view/parts";
import { ART, cityAt, frameAt, isNight, onTable } from "../view/sky";
import { code, fit, font, H, lifted, lines, load, round, sheet, sky, ticketPath, toyBox, W, whole } from "./draw";

export async function poster(e: Ev, day: string, w: World): Promise<Blob> {
  const lang = w.lang;
  const t = pick2(lang);
  const h = onTable(e.k || dayOf(e.a) < day ? 13 : +e.a.slice(11, 13) + +e.a.slice(14, 16) / 60);
  const night = isNight(h);
  const kind = e.c ?? "all";
  const [city, pic, toy] = await Promise.all([load(cityAt(frameAt(h), "s")), load(e.g ? `/go/img/${e.s}` : null), load(`${ART}/toy/${kind}.webp`)]);
  const { c, x } = sheet();
  sky(x, h);
  if (city) x.drawImage(city, (W - 1290) / 2, H - 903 + 34, 1290, 903);

  // the ticket: its poster as tall as the picture wants (a wide banner less)
  const m = 60;
  const tw = W - m * 2;
  const ph = pic ? Math.round(Math.min(430, Math.max(280, (tw * pic.height) / pic.width))) : 430;
  const by = 74;
  const ty = by + ph;
  font(x, 56, 800);
  const name = lines(x, e.t, tw - 96, 2);
  const th = ph + 60 + name.length * 72 + 128;
  const path = () => ticketPath(x, m, by, tw, th, 44, 22, ph);
  lifted(x, path, "#fff");
  x.save();
  path();
  x.clip();
  x.beginPath();
  x.rect(m, by, tw, ph);
  x.clip();
  if (pic) whole(x, pic, m, by, tw, ph);
  else toyBox(x, kind, toy, m, by, tw, ph);
  x.restore();
  x.fillStyle = "rgba(14,12,34,.2)";
  for (let i = m + 44; i < W - m - 40; i += 26) x.fillRect(i, ty - 2, 14, 4);
  if (pic && toy) x.drawImage(toy, W - m - 208, ty - 96, 176, 176);
  x.fillStyle = "#0e0c22";
  let y = ty + 82;
  for (const l of name) {
    font(x, 56, 800);
    x.fillText(l, m + 48, y);
    y += 72;
  }
  const { big } = whenOf(e, day, lang);
  x.fillStyle = "#9a5b00";
  font(x, 38, 750);
  x.fillText(fit(x, `${dayName(day, w)} ${big}`, tw - 96), m + 48, y + 6);
  x.fillStyle = "#5a5870";
  font(x, 34, 500);
  x.fillText(fit(x, [placeOf(e, lang), priceOf(e, lang)].filter(Boolean).join(" · "), tw - 96), m + 48, y + 60);

  // the code, and whose it is
  const q = qrcode(0, "M");
  q.addData(`https://changle.ca/go/e/${e.s}?lang=${lang}&from=poster`);
  q.make();
  const box = 214;
  code(x, q.getModuleCount(), (r, k) => q.isDark(r, k), W - 48 - box, H - 48 - box, box, 26);
  const words = [t("扫一扫，一起去", "Scan to come along"), "changle.ca/go"];
  font(x, 40, 800);
  const ww = Math.max(...words.map((s) => x.measureText(s).width)) + 56;
  x.fillStyle = night ? "rgba(14,12,34,.72)" : "rgba(255,255,255,.86)";
  round(x, 48, H - 48 - 128, ww, 128, 30);
  x.fill();
  x.fillStyle = night ? "#f5f4fd" : "#0e0c22";
  x.fillText(words[0], 76, H - 48 - 74);
  font(x, 32, 650);
  x.fillStyle = night ? "#ffcf6b" : "#9a5b00";
  x.fillText(words[1], 76, H - 48 - 28);
  return new Promise((done, fail) => c.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/jpeg", 0.9));
}
