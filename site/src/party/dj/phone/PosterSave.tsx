/**
 * 今晚回顾海报 on a phone (Steve on Dec 2): the night's poster (poster.ts, the TV's numbers) drawn as a
 * picture on this phone, with the photos this phone put on the wall, to keep or share (the phone's own
 * share sheet where it has one, else a download). Drawn here: nothing goes anywhere.
 */
import { Download } from "lucide-react";
import { useState } from "react";
import { useRoom } from "../../../online/RoomContext";
import type { DjView } from "../../../shared/protocol";
import { haptic } from "../../../lib/sfx";
import { trackShare } from "../../../lib/track";
import { useDjNames } from "../names";
import { posterOf, type Poster } from "../poster";
import { myPhotos } from "./SendPhotos";

const W = 1080;
const H = 1350;

/** the page's colors (tokens.css), read off the page so the picture matches it */
function colors(el: Element | null) {
  const cs = getComputedStyle(el ?? document.documentElement);
  const v = (name: string, or: string) => cs.getPropertyValue(name).trim() || or;
  return { night: v("--night", "#0e0c22"), dusk: v("--dusk-2", "#221f44"), moon: v("--moon", "#f5f4fd"), haze: v("--haze", "#b6b4d0"), gel: v("--gel", "#ff5fa2"), paper: v("--color-paper", "#ffffff") };
}

const DISPLAY = '"Unbounded Variable", "Unbounded", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif';
const TEXT = '"Figtree Variable", "Figtree", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif';

/** a color with some of it showing through (the page's colors are #rrggbb) */
function alpha(hex: string, a: number): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  return m ? `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${a})` : hex;
}

function round(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h);
}

async function draw(p: Poster, names: { star: string | null; asker: string | null }, zh: boolean, el: Element | null): Promise<Blob | null> {
  const k = colors(el);
  await Promise.all([document.fonts.load(`900 100px ${DISPLAY}`), document.fonts.load(`700 40px ${TEXT}`)]).catch(() => undefined);
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d");
  if (!c) return null;
  // the night, lit from a corner in the room's light
  c.fillStyle = k.night;
  c.fillRect(0, 0, W, H);
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, 900);
  glow.addColorStop(0, alpha(k.gel, 0.45));
  glow.addColorStop(1, alpha(k.gel, 0));
  c.fillStyle = glow;
  c.fillRect(0, 0, W, H);
  c.textBaseline = "alphabetic";
  c.fillStyle = k.moon;
  c.font = `900 44px ${DISPLAY}`;
  c.fillText("changle.", 72, 110);
  c.fillStyle = k.haze;
  c.font = `700 30px ${TEXT}`;
  c.fillText(zh ? "打碟 · DJ Booth" : "DJ Booth · 打碟", 72, 156);
  c.fillStyle = k.moon;
  c.font = `900 104px ${DISPLAY}`;
  c.fillText(zh ? "今晚回顾" : "Tonight", 72, 300);
  c.fillStyle = k.gel;
  c.font = `800 40px ${DISPLAY}`;
  c.fillText(p.date, 72, 360);
  // the numbers, two by two
  const tiles: [number, string][] = [
    [p.songs, zh ? "首歌" : p.songs === 1 ? "song" : "songs"],
    [p.minutes, zh ? "分钟" : p.minutes === 1 ? "minute" : "minutes"],
    [p.fires, zh ? "次 🔥" : "🔥"],
    p.cheers > 0 ? [p.cheers, zh ? "次喝彩" : "cheers"] : [p.photos, zh ? "张照片" : "photos"],
  ];
  tiles.forEach(([n, label], i) => {
    const x = 72 + (i % 2) * 480;
    const y = 410 + Math.floor(i / 2) * 200;
    round(c, x, y, 456, 176, 36);
    c.fillStyle = alpha(k.moon, 0.08);
    c.fill();
    c.fillStyle = k.moon;
    c.font = `900 84px ${DISPLAY}`;
    c.fillText(String(n), x + 36, y + 106);
    c.fillStyle = k.haze;
    c.font = `700 34px ${TEXT}`;
    c.fillText(label, x + 36, y + 150);
  });
  // the honors
  let y = 880;
  const line = (icon: string, tag: string, who: string) => {
    c.font = `800 30px ${TEXT}`;
    const tw = c.measureText(tag).width + 40;
    round(c, 118, y - 40, tw, 54, 27);
    c.fillStyle = k.gel;
    c.fill();
    c.fillStyle = k.night;
    c.fillText(tag, 138, y - 3);
    c.font = `900 40px ${DISPLAY}`;
    c.fillStyle = k.moon;
    c.fillText(icon, 64, y);
    c.fillText(who, 138 + tw, y);
    y += 82;
  };
  if (names.star) line("🎤", zh ? "今晚麦霸" : "Star of the mic", names.star);
  if (names.asker && y < 1080) line("🎵", zh ? "点歌王" : "Most songs", names.asker);
  if (p.bdays.length && y < 1080) line("🎂", zh ? "生日快乐" : "Happy birthday", p.bdays.join(zh ? "、" : ", "));
  // this phone's photos, as polaroids along the bottom
  const pics = myPhotos.slice(-3);
  for (let i = 0; i < pics.length; i++) {
    const bmp = await createImageBitmap(pics[i]).catch(() => null);
    if (!bmp) continue;
    c.save();
    const px = 600 + i * 80;
    const py = 860 + i * 36;
    c.translate(px + 150, py + 180);
    c.rotate(((i % 2 ? 7 : -6) * Math.PI) / 180);
    c.fillStyle = k.paper;
    c.shadowColor = alpha(k.night, 0.7);
    c.shadowBlur = 30;
    c.fillRect(-150, -180, 300, 360);
    c.shadowBlur = 0;
    const s = Math.max(276 / bmp.width, 300 / bmp.height);
    const sw = 276 / s;
    const sh = 300 / s;
    c.drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sh) / 2, sw, sh, -138, -168, 276, 300);
    bmp.close();
    c.restore();
  }
  c.fillStyle = k.haze;
  c.font = `700 32px ${TEXT}`;
  c.fillText("changle.ca/dj", 72, H - 64);
  return new Promise((ok) => cv.toBlob(ok, "image/png"));
}

export function PosterSave({ v, zh }: { v: DjView; zh: boolean }) {
  const { now } = useRoom();
  const nameOf = useDjNames(zh);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const save = async (el: Element | null) => {
    setBusy(true);
    setSaid(null);
    const p = posterOf(v, now(), zh);
    const blob = await draw(p, { star: p.star ? nameOf(p.star.pid) : null, asker: p.asker ? `${nameOf(p.asker.pid)} · ${p.asker.n}` : null }, zh, el).catch(() => null);
    setBusy(false);
    if (!blob) return setSaid(zh ? "这台手机画不了海报" : "This phone couldn't draw the poster");
    haptic(15);
    const file = new File([blob], `changle-dj-${p.date.replace(/\s+/g, "")}.png`, { type: "image/png" });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: zh ? "今晚回顾" : "Tonight's recap" });
        trackShare("dj");
        return setSaid(zh ? "海报好了" : "Poster ready");
      }
    } catch {
      /* the share sheet closed: the download below instead */
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    a.click();
    trackShare("dj");
    window.setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
    setSaid(zh ? "海报存好了" : "Poster saved");
  };
  return (
    <div className="djp-poster">
      <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={(e) => void save(e.currentTarget.closest(".djp"))}>
        <Download size={18} aria-hidden="true" />
        {busy ? (zh ? "正在画…" : "Drawing…") : zh ? "存下今晚的海报" : "Keep tonight's poster"}
      </button>
      <p className="djp-recap-note" aria-live="polite">
        {said ?? (zh ? "和电视上那张一样的数字，加上你上墙的照片" : "The TV's numbers, with the photos you put on the wall")}
      </p>
    </div>
  );
}
