import QRCode from "qrcode";
import { guestPics, inks, load, mix, pen, person } from "../games/posterKit";
import { t, type Lang } from "../i18n";
import { ART } from "../lib/art";
import { SEAT_COLORS } from "../shared/looks";
import { prop } from "../ui/props";
import { burst } from "./nyePoster";
import { nye } from "./nyeText";
import { SIGNS } from "./signs";

const W = 1080;
const H = 1440;
const GOLD = "#ffd36b";

/** 新年签 as a picture to send: the slip over the city, the jar it came from, somebody glad about it, and where to draw one. */
export async function signPicture(lang: Lang, n: number, year: string): Promise<File> {
  const sign = SIGNS[n];
  const zh = lang === "zh";
  const { ink, moon, soft, paper, display, body } = inks();
  const who = { c: (n * 7) % SEAT_COLORS.length, h: "party" as const, mood: "cheer" as const };
  const [city, cup, stick, pic, qr] = await Promise.all([
    load(`${ART}/tv/city.webp`),
    load(prop("cup")),
    load(prop("stick")),
    guestPics([who]),
    QRCode.toCanvas("https://changle.ca/nye?from=sign", { margin: 3, scale: 7, errorCorrectionLevel: "M", color: { dark: ink, light: paper } }),
    document.fonts.ready,
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  const { text, fit, glow } = pen(ctx, body);

  const night = ctx.createLinearGradient(0, 0, 0, H);
  night.addColorStop(0, ink);
  night.addColorStop(0.6, mix(ink, SEAT_COLORS[0], 0.34));
  night.addColorStop(0.9, ink);
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, W, H);
  // (the city comes up out of the night, and goes down into its water: no edge of a picture)
  const high = 470;
  const far = document.createElement("canvas");
  far.width = W;
  far.height = high;
  const f = far.getContext("2d")!;
  f.drawImage(city, W / 2 - (high * 2160) / 640 / 2, 0, (high * 2160) / 640, high);
  f.globalCompositeOperation = "destination-in";
  const edge = f.createLinearGradient(0, 0, 0, high);
  edge.addColorStop(0, "#00000000");
  edge.addColorStop(0.3, "#000000");
  edge.addColorStop(0.8, "#000000");
  edge.addColorStop(1, "#00000000");
  f.fillStyle = edge;
  f.fillRect(0, 0, W, high);
  ctx.drawImage(far, 0, 860);
  burst(ctx, 150, 250, 190, SEAT_COLORS[4], "ball", 11, 1205);
  burst(ctx, 930, 210, 210, GOLD, "willow", 23, 1205);
  burst(ctx, 950, 640, 150, SEAT_COLORS[3], "ring", 5, 1205);

  /* ---------- the slip ---------- */
  const [sx, sy, sw, sh] = [170, 118, 740, 912];
  ctx.save();
  ctx.shadowColor = `${GOLD}88`;
  ctx.shadowBlur = 90;
  ctx.fillStyle = "#fff4dd";
  ctx.beginPath();
  ctx.roundRect(sx, sy, sw, sh, 46);
  ctx.fill();
  ctx.restore();
  const RED = "#c3172f";
  ctx.strokeStyle = RED;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(sx + 26, sy + 26, sw - 52, sh - 52, 28);
  ctx.stroke();
  ctx.textAlign = "center";
  const mid = sx + sw / 2;
  text(zh ? `${year} · 第 ${n + 1} 签` : `${year} · No. ${n + 1}`, mid, sy + 116, 36, RED, sw - 120, body, 800);
  text(sign.name[lang], mid, sy + 268, fit(sign.name[lang], zh ? 122 : 92, sw - 130, display, 900), RED, sw - 130, display, 900);
  const lines = sign.q[lang].split("\n");
  const size = Math.min(...lines.map((l) => fit(l, zh ? 56 : 46, sw - 130, body, 800)));
  lines.forEach((l, i) => text(l, mid, sy + 408 + i * size * 1.62, size, ink, sw - 120, body, 800));
  const two = [
    { head: t(lang, nye.signDo), says: sign.do[lang], color: RED },
    { head: t(lang, nye.signDont), says: sign.dont[lang], color: ink },
  ];
  two.forEach(({ head, says, color }, i) => {
    const y = sy + 640 + i * 118;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(sx + 70, y - 58, zh ? 80 : 124, 80, 22);
    ctx.fill();
    text(head, sx + 70 + (zh ? 40 : 62), y - 3, zh ? 44 : 36, "#fff4dd", 110, body, 900);
    ctx.textAlign = "left";
    const x = sx + 70 + (zh ? 108 : 148);
    text(says, x, y - 3, fit(says, 44, sx + sw - 60 - x, body, 700), ink, sx + sw - 60 - x, body, 700);
    ctx.textAlign = "center";
  });

  /* ---------- the jar, and who drew it ---------- */
  const jar = 330;
  for (const [dx, r] of [[-58, -9], [-20, -3], [24, 4], [62, 10]] as const) {
    ctx.save();
    ctx.translate(250 + dx, 1176);
    ctx.rotate((r * Math.PI) / 180);
    ctx.drawImage(stick, -jar * 0.42, -jar * 0.74, jar * 0.84, jar * 0.84);
    ctx.restore();
  }
  ctx.drawImage(cup, 250 - jar / 2, 1186 - jar / 2, jar, jar);
  glow(830, 1262, 120, ink, 0.75, 0.22);
  person(ctx, pic, who, who.mood, false, 830, 1262, 280);

  const q = 132;
  const foot = H - 30 - q;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(W - 52 - q, foot, q, q, 20);
  ctx.clip();
  ctx.drawImage(qr, W - 52 - q, foot, q, q);
  ctx.restore();
  ctx.textAlign = "left";
  text("changle.ca/nye", 52, foot + 66, 50, moon, 760, display, 900);
  text(zh ? "扫一下，你也抽一支" : "Scan to draw yours", 54, foot + 114, 30, soft, 760, body, 700);
  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/jpeg", 0.92));
  return new File([blob], `changle-${year}-sign.jpg`, { type: "image/jpeg" });
}
