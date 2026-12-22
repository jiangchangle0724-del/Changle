/**
 * 名片: one picture with someone's toy (or their face), their name and a QR code that leads to their
 * page. The same picture is what a friend scans off the screen, what a long press saves in WeChat, and
 * what the share sheet sends.
 */
import QRCode from "qrcode";
import type { Lang } from "../../i18n";
import { API } from "../../config";
import { colorOfUser, cutOf, setWidth } from "./ToyHero";
import { initialOf } from "../../lib/people";
import type { PublicUser } from "../AccountContext";

export const myLink = (id: string) => `https://changle.ca/u/${id}?from=friend`;
export const CARD = { w: 1080, h: 1440 };

async function picture(url: string): Promise<ImageBitmap | null> {
  try {
    const r = await fetch(url);
    return r.ok ? await createImageBitmap(await r.blob()) : null;
  } catch {
    return null;
  }
}

/** `toy`: the toy as it stands right now, when it's alive on the page; otherwise its saved picture, or the face they show */
export async function drawCard(me: PublicUser, lang: Lang, toy?: HTMLCanvasElement | null): Promise<HTMLCanvasElement> {
  const { w, h } = CARD;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  const style = getComputedStyle(document.documentElement);
  const token = (k: string) => style.getPropertyValue(`--${k}`).trim();
  const night = token("color-bg");
  const moon = token("color-text");
  const display = token("font-display");
  const body = token("font-text");
  await document.fonts.ready;
  const color = colorOfUser(me);

  // the wall in their colour, lit in the middle
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  const light = g.createRadialGradient(w / 2, 560, 0, w / 2, 620, 900);
  light.addColorStop(0, "rgba(255,255,255,.5)");
  light.addColorStop(0.45, "rgba(255,255,255,.08)");
  light.addColorStop(1, "rgba(14,12,34,.34)");
  g.fillStyle = light;
  g.fillRect(0, 0, w, h);

  // the name behind its head
  const size = Math.min(300, (w - 128) / setWidth(me.name));
  g.fillStyle = night;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = `900 ${size}px ${display}`;
  const wide = g.measureText(me.name).width;
  if (wide > w - 112) g.font = `900 ${(size * (w - 112)) / wide}px ${display}`;
  g.fillText(me.name, w / 2, 92 + Math.min(size, 260) * 0.84);

  // whoever it is
  const floor = 966;
  const top = 92 + Math.min(size, 260) * 0.72;
  const cut = toy ?? (cutOf(me) ? await picture(cutOf(me)!) : null);
  if (cut) {
    const shade = g.createRadialGradient(w / 2, 0, 0, w / 2, 0, 330);
    shade.addColorStop(0, "rgba(14,12,34,.5)");
    shade.addColorStop(1, "rgba(14,12,34,0)");
    g.save();
    g.translate(0, floor - 6);
    g.scale(1, 0.15);
    g.fillStyle = shade;
    g.fillRect(0, -400, w, 800);
    g.restore();
    const k = Math.min((floor - top) / cut.height, (w - 160) / cut.width);
    g.drawImage(cut, w / 2 - (cut.width * k) / 2, floor - cut.height * k + 14, cut.width * k, cut.height * k);
  } else {
    const r = Math.min(300, (floor - top) / 2 - 20);
    const y = floor - r - 24;
    const face = me.av > 0 ? await picture(`${API}/avatar/${me.id}?v=${me.av}`) : null;
    g.save();
    g.beginPath();
    g.arc(w / 2, y, r, 0, 7);
    g.fillStyle = night;
    g.shadowColor = "rgba(14,12,34,.5)";
    g.shadowBlur = 60;
    g.shadowOffsetY = 24;
    g.fill();
    g.shadowColor = "transparent";
    g.clip();
    if (face) g.drawImage(face, w / 2 - r, y - r, r * 2, r * 2);
    else {
      g.fillStyle = color;
      g.font = `900 ${r}px ${display}`;
      g.textBaseline = "middle";
      g.fillText(initialOf(me.name), w / 2, y + r * 0.05);
    }
    g.restore();
    g.lineWidth = 12;
    g.strokeStyle = night;
    g.beginPath();
    g.arc(w / 2, y, r + 2, 0, 7);
    g.stroke();
  }

  // what to do with it, and the code
  const box = { x: 40, y: 1000, w: w - 80, h: 400, r: 64 };
  g.fillStyle = night;
  g.beginPath();
  g.roundRect(box.x, box.y, box.w, box.h, box.r);
  g.fill();
  const side = 340;
  const qx = box.x + box.w - side - 30;
  const qy = box.y + (box.h - side) / 2;
  g.fillStyle = token("color-paper") || "#fff";
  g.beginPath();
  g.roundRect(qx, qy, side, side, 40);
  g.fill();
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, myLink(me.id), { margin: 0, width: side - 56, errorCorrectionLevel: "M", color: { dark: night, light: "#0000" } });
  g.imageSmoothingEnabled = false;
  g.drawImage(qr, qx + 28, qy + 28, side - 56, side - 56);
  g.imageSmoothingEnabled = true;
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  const line = (text: string, y: number, px: number, fill: string, font: string, weight = 800) => {
    const room = qx - box.x - 56 - 36;
    g.font = `${weight} ${px}px ${font}`;
    const m = g.measureText(text).width;
    if (m > room) g.font = `${weight} ${(px * room) / m}px ${font}`;
    g.fillStyle = fill;
    g.fillText(text, box.x + 56, y);
  };
  const zh = lang === "zh";
  line(zh ? "扫一扫" : "Scan me", box.y + 142, 84, moon, display, 900);
  line(zh ? "加我，下次一桌玩" : "Add me. Let's play", box.y + 212, 44, moon, body, 700);
  line(zh ? `好友码 ${me.handle}` : `Friend code ${me.handle}`, box.y + 290, 38, token("color-text-2"), body, 700);
  line("changle.ca", box.y + 342, 38, color, display, 800);
  return c;
}

export const pngOf = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("png"))), "image/png"));
export const dataUrlOf = (b: Blob): Promise<string> =>
  new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => no(r.error);
    r.readAsDataURL(b);
  });
