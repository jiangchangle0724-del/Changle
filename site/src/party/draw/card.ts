import type { T } from "../../i18n";
import { trackShare } from "../../lib/track";
import { drawLine } from "./ink";
import type { Ink } from "./Replay";

/** A color from the design tokens (the card is drawn on a canvas, which can't read var(--…) itself). */
function token(name: string, fallback: string) {
  if (typeof document === "undefined") return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

/**
 * A drawing as a picture to keep or send: the board with the drawing on it, the word under it in both
 * languages, who drew it, and changle.ca. 1080 by 1350, the shape a phone's photos and chats show well.
 */
export async function drawingCard(ink: readonly Ink[], meta: { word: T; by: string; zh: boolean }): Promise<Blob | null> {
  const W = 1080;
  const H = 1350;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const night = token("--night", "#0d0b1f");
  const night2 = token("--night-2", "#17142e");
  const moon = token("--moon", "#f5f4fd");
  const haze = token("--haze", "#a9a6c9");
  const gel = token("--gel-pink", "#ff5fa2");
  const font = getComputedStyle(document.body).fontFamily || "sans-serif";
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, W, H);

  // the board: rounded, its dots, then the drawing (drawn apart first, so the eraser takes off only ink)
  const B = 900;
  const x0 = (W - B) / 2;
  const y0 = 150;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x0, y0, B, B, 48);
  ctx.fillStyle = night2;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = haze;
  ctx.globalAlpha = 0.16;
  for (let y = y0 + 30; y < y0 + B; y += 50) for (let x = x0 + 30; x < x0 + B; x += 50) ctx.fillRect(x, y, 3, 3);
  ctx.globalAlpha = 1;
  const art = document.createElement("canvas");
  art.width = art.height = B;
  const actx = art.getContext("2d");
  if (actx) for (const l of ink) drawLine(actx, l.p, l.c, l.w, B);
  ctx.drawImage(art, x0, y0);
  ctx.restore();

  ctx.textAlign = "center";
  ctx.fillStyle = haze;
  ctx.font = `700 40px ${font}`;
  ctx.fillText(meta.zh ? "你画我猜 · Draw & Guess" : "Draw & Guess · 你画我猜", W / 2, 96);
  ctx.fillStyle = gel;
  ctx.font = `900 92px ${font}`;
  ctx.fillText(meta.zh ? meta.word.zh : meta.word.en, W / 2, y0 + B + 118, W - 120);
  ctx.fillStyle = moon;
  ctx.font = `700 40px ${font}`;
  ctx.fillText(`${meta.zh ? meta.word.en : meta.word.zh} · ${meta.zh ? `${meta.by} 画` : `drawn by ${meta.by}`}`, W / 2, y0 + B + 186, W - 120);
  ctx.fillStyle = haze;
  ctx.font = `800 34px ${font}`;
  ctx.fillText("changle.ca", W / 2, H - 40);
  return new Promise((done) => c.toBlob((b) => done(b), "image/png"));
}

/** Hand the picture to the phone's share sheet (save to photos, send in a chat), or download it. */
export async function shareCard(blob: Blob, name: string) {
  const file = new File([blob], `${name}.png`, { type: "image/png" });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] });
      trackShare("draw");
      return;
    }
  } catch (e) {
    // (closing the share sheet isn't a failure)
    if ((e as Error)?.name === "AbortError") return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  trackShare("draw");
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
