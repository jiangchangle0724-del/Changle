import qrcode from "qrcode-generator";
import { cardText, type CardInput, type CardText } from "../shared/card";
import { el, tr } from "./common";

// party.css's night colours, kept here for the standalone canvas.
const bg = "#0e0c22", panel = "#18153a", line = "#2f2a5c", ink = "#f5f4fd";
const muted = "#b6b4d0", accent = "#ff7aa8", beat = "#7ad7ff", gold = "#ffd84a";
const teams = ["#ff6170", beat] as const;
const fonts = '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", system-ui, -apple-system, sans-serif';
type Winner = 0 | 1 | null;

/** A rounded rectangle's path, also where the canvas has no roundRect (iOS before 16, older WebViews). */
function rounded(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  if (typeof c.roundRect === "function") return c.roundRect(x, y, w, h, r);
  r = Math.min(r, w / 2, h / 2);
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export function drawCard(t: CardText, { winner = null }: { winner?: Winner } = {}): HTMLCanvasElement {
  const canvas = el("canvas");
  canvas.width = 1080;
  canvas.height = 1440;
  const c = canvas.getContext("2d")!;
  const gradient = c.createLinearGradient(0, 0, 0, 1440);
  gradient.addColorStop(0, "#1b1446");
  gradient.addColorStop(1, bg);
  c.fillStyle = gradient;
  c.fillRect(0, 0, 1080, 1440);
  function glow(x: number, y: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, 520);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    c.fillStyle = g;
    c.fillRect(0, 0, 1080, 1440);
  }
  glow(900, 120, accent + "40");
  glow(160, 1300, beat + "2e");

  function box(x: number, y: number, w: number, h: number, radius: number, fill?: string, border?: string) {
    c.beginPath();
    rounded(c, x, y, w, h, radius);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (border) {
      c.strokeStyle = border;
      c.lineWidth = 3;
      c.stroke();
    }
  }
  c.beginPath();
  rounded(c, 36, 36, 1008, 1368, 48);
  c.lineWidth = 2;
  c.strokeStyle = line;
  c.stroke();

  function fit(value: string, size: number, weight: number, width: number, min = 24) {
    c.font = `${weight} ${size}px ${fonts}`;
    while (size > min && c.measureText(value).width > width) {
      c.font = `${weight} ${--size}px ${fonts}`;
    }
    if (c.measureText(value).width <= width) return value;
    let short = "";
    for (const char of value) {
      if (c.measureText(short + char + "…").width > width) break;
      short += char;
    }
    return short + "…";
  }
  function label(value: string, y: number, size: number, weight: number, color: string,
    x = 540, align: CanvasTextAlign = "center", width = 912, min = 24) {
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(fit(value, size, weight, width, min), x, y);
  }
  label(t.brand, 110, 34, 800, ink, 84, "left", 600);
  label(t.date, 110, 30, 400, muted, 996, "right", 300);
  label(t.dance, 220, 44, 700, beat, 84, "left");
  label(t.name, 360, 96, 900, ink, 84, "left", 912, 56);

  for (let i = 0; i < 5; i++) {
    c.beginPath();
    for (let j = 0; j < 10; j++) {
      const a = j * Math.PI / 5;
      const r = j % 2 ? 29 : 60;
      c.lineTo(540 + (i - 2) * 144 + r * Math.sin(a), 510 - r * Math.cos(a));
    }
    c.closePath();
    c.fillStyle = i < t.stars ? gold : line;
    c.shadowColor = gold;
    c.shadowBlur = i < t.stars ? 30 : 0;
    c.fill();
  }
  c.shadowBlur = 0;
  if (t.superstar) {
    const title = fit(t.superstar, 40, 900, 840);
    const w = c.measureText(title).width + 72;
    box(540 - w / 2, 602, w, 68, 34, undefined, gold);
    label(title, 650, 40, 900, gold, 540, "center", 840);
  }
  label(t.score, 740, 56, 800, ink);
  c.font = `700 36px ${fonts}`;
  if (c.measureText(t.caption).width > 912) {
    const chars = Array.from(t.caption);
    const middle = Math.floor(chars.length / 2);
    const space = chars.indexOf(" ", middle);
    const split = space < 0 ? middle : space;
    label(chars.slice(0, split).join(""), 810, 38, 700, accent);
    label(chars.slice(split).join("").trim(), 852, 38, 700, accent);
  } else {
    label(t.caption, 820, 44, 700, accent);
  }
  t.lines.forEach((s, i) => label(s, 900 + i * 50, 34, 400, muted));
  if (t.team) {
    const color = winner === null ? line : teams[winner];
    // (with this player's team, a second line inside the panel)
    const h = t.teamMine ? 124 : 100;
    box(84, 1024, 912, h, 28, panel, color);
    const outcome = fit(t.team.outcome, 40, 900, 380);
    const left = c.measureText(outcome).width;
    const score = fit(t.team.score, 34, 400, 860 - left);
    const x = 540 - (left + 24 + c.measureText(score).width) / 2;
    const y = t.teamMine ? 1074 : 1086;
    label(outcome, y, 40, 900, winner === null ? muted : color, x, "left", left);
    label(score, y, 34, 400, ink, x + left + 24, "left", 860 - left);
    if (t.teamMine) label(t.teamMine, 1122, 28, 400, muted, 540, "center", 860);
  }

  const qr = qrcode(0, "M");
  qr.addData(t.qr);
  qr.make();
  box(84, 1170, 230, 230, 18, "white");
  c.fillStyle = "black";
  const n = qr.getModuleCount();
  // Round shared edges so adjacent modules have no antialiasing seams.
  const edge = (i: number) => Math.round(i * 202 / n);
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      if (qr.isDark(row, col)) c.fillRect(98 + edge(col), 1184 + edge(row),
        edge(col + 1) - edge(col), edge(row + 1) - edge(row));
    }
  }
  label(t.cta, 1255, 44, 800, ink, 350, "left", 646);
  label(t.site, 1320, 38, 700, beat, 350, "left", 646);
  return canvas;
}

export function shareButton(input: CardInput, winner: Winner): HTMLButtonElement {
  const button = el("button", "btn", tr("保存战报", "Save my card"));
  button.onclick = () => {
    const t = cardText(input);
    const canvas = drawCard(t, { winner });
    const dialog = el("dialog", "share-card");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", button.textContent!);
    const sheet = el("div", "sheet");
    const image = el("img");
    image.src = canvas.toDataURL("image/png");
    image.alt = `${t.dance} · ${t.name}`;
    const hint = el("p", "hint", tr("长按图片可以保存，或者发给朋友", "Long-press the picture to save it or send it to someone"));
    const actions = el("div", "share-actions");
    const close = el("button", "btn", tr("关闭", "Close"));
    actions.append(close);
    sheet.append(image, hint, actions);
    dialog.append(sheet);
    document.body.append(dialog);

    function dismiss() {
      removeEventListener("popstate", dismiss);
      dialog.close();
      dialog.remove();
    }
    function back() {
      dismiss();
      history.back();
    }
    close.onclick = back;
    dialog.onclick = (e) => { if (e.target === dialog) back(); };
    dialog.oncancel = (e) => {
      e.preventDefault();
      back();
    };
    history.pushState({ shareCard: true }, "");
    addEventListener("popstate", dismiss);
    dialog.showModal();
    close.focus();

    if (typeof navigator.canShare === "function" && typeof navigator.share === "function") canvas.toBlob((blob) => {
      if (!blob || !dialog.open) return;
      const files = [new File([blob], "dance-along.png", { type: "image/png" })];
      if (!navigator.canShare({ files })) return;
      const share = el("button", "btn primary", tr("分享", "Share"));
      share.onclick = async () => {
        try {
          await navigator.share({ files });
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return;
          hint.textContent = tr("分享失败，请长按图片保存", "Sharing failed. Long-press the picture to save it.");
        }
      };
      actions.prepend(share);
    }, "image/png");
  };
  return button;
}
