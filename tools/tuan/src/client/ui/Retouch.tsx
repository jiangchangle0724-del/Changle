// 调照片 (T178): a picture of the goods in a square frame, moved about, made larger, turned, made lighter: what's in the frame
// is what its tile shows. One finger moves it and two make it larger (a wheel, on a computer; the arrows, + and − on a
// keyboard), and two sliders do it for anybody. It's drawn on a canvas, the lighter one over the plain one (src/engine/tone.ts),
// so a slider answers at once; what's sent is the same drawing, larger. The frame's rules: src/engine/framing.ts. A script
// of its own, from the good's sheet (Editor.tsx PhotoField).
import { useEffect, useRef, useState } from "preact/hooks";
import { type Framing, given, middleOf, moved, settled, sideOf, type Size, turnedOn, turnedSize, ZOOM_MAX, zoomed } from "../../engine/framing";
import { toned, toneOf } from "../../engine/tone";
import { photoUrl } from "../api";
import { t } from "../i18n";
import { Sheet } from "./common";
import { IconTurn } from "./icons-my";
import { canvasOf } from "./photos";
import { photoProblem, sendFramed, sentAs } from "./photos-my";

/** What it's drawn from, across at most; and what's sent. */
const DRAWN = 1600;
const SENT = 1200;
/** Where the slider stands for one that was made lighter as it came. */
const LIT = 0.75;
/** How long it takes to come back from past an edge (--dur-enter). */
const BACK_MS = 200;

interface Picture {
  file: Blob;
  size: Size;
  plain: HTMLCanvasElement;
  bright: HTMLCanvasElement;
}

/** A picture ready to be drawn: as it is, and as light as it can well be. */
async function pictureOf(file: Blob): Promise<Picture> {
  const from = await createImageBitmap(file);
  const plain = canvasOf(from, DRAWN, false);
  from.close();
  const bright = canvasOf(plain, DRAWN, false);
  const small = canvasOf(plain, 64, false);
  const pen = bright.getContext("2d")!;
  const all = pen.getImageData(0, 0, bright.width, bright.height);
  toned(all.data, toneOf(small.getContext("2d")!.getImageData(0, 0, small.width, small.height).data, true));
  pen.putImageData(all, 0, 0);
  return { file, size: { width: plain.width, height: plain.height }, plain, bright };
}

/** What's `across` wide and `down` high around the middle of the frame, on this canvas, lighter by `light` (0 to 1). */
function draw(canvas: HTMLCanvasElement, { size, plain, bright }: Picture, { turn, x, y }: Framing, across: number, light: number): void {
  const pen = canvas.getContext("2d")!;
  const { width, height } = turnedSize(size, turn);
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, canvas.width, canvas.height);
  pen.imageSmoothingQuality = "high";
  pen.translate(canvas.width / 2, canvas.height / 2);
  pen.scale(canvas.width / across, canvas.width / across);
  pen.translate(width / 2 - x, height / 2 - y);
  pen.rotate((turn * Math.PI) / 2);
  pen.translate(-size.width / 2, -size.height / 2);
  pen.drawImage(plain, 0, 0);
  if (light) {
    pen.globalAlpha = light;
    pen.drawImage(bright, 0, 0);
    pen.globalAlpha = 1;
  }
}

export function Retouch({ slug, photo, onClose, onDone }: { slug: string; photo: string; onClose: () => void; onDone: (photo: string) => void }) {
  const [picture, setPicture] = useState<Picture | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  /** as it was when this was opened, and as it is (`asked`: where the fingers would have it; `now`: where it's drawn, which gives at the edges) */
  const was = useRef<{ framing: Framing; light: number }>({ framing: { turn: 0, zoom: 1, x: 0, y: 0 }, light: 0 });
  const asked = useRef(was.current.framing);
  const now = useRef(was.current.framing);
  const [zoom, setZoom] = useState(1);
  const [light, setLight] = useState(0);
  const lit = useRef(0);
  const coming = useRef(0);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const held = useRef<{ from: Framing; x: number; y: number; apart: number } | null>(null);

  const paint = () => {
    const [to, from] = [canvas.current, picture];
    if (to && from) draw(to, from, now.current, sideOf(from.size, now.current), lit.current);
  };
  /** Drawn at the next frame, however often it's asked for till then. */
  const later = (step: () => void) => {
    cancelAnimationFrame(coming.current);
    coming.current = requestAnimationFrame(step);
  };
  const put = (framing: Framing) => {
    asked.current = framing;
    now.current = framing;
    setZoom(framing.zoom);
    later(paint);
  };
  /** Let go: back to where nothing of the frame is empty. (Caught on the way, it goes on from there.) */
  const settle = () => {
    if (!picture) return;
    const [from, to] = [now.current, settled(picture.size, now.current)];
    const far = Math.abs(from.zoom - to.zoom) + Math.abs(from.x - to.x) + Math.abs(from.y - to.y);
    if (far < 0.01 || matchMedia("(prefers-reduced-motion: reduce)").matches) return put(to);
    const began = performance.now();
    const step = () => {
      const share = (performance.now() - began) / BACK_MS;
      if (share >= 1) return put(to);
      const on = 1 - (1 - share) ** 3;
      now.current = { turn: to.turn, zoom: from.zoom + (to.zoom - from.zoom) * on, x: from.x + (to.x - from.x) * on, y: from.y + (to.y - from.y) * on };
      paint();
      later(step);
    };
    later(step);
  };

  useEffect(() => {
    let gone = false;
    const from = sentAs(photo);
    void (async () => {
      const file = from?.file ?? (await (await fetch(photoUrl(photo, false))).blob());
      const got = await pictureOf(file);
      if (gone) return;
      was.current = from?.framed ?? { framing: middleOf(got.size), light: from?.lit ? LIT : 0 };
      put(was.current.framing);
      lit.current = was.current.light;
      setLight(was.current.light);
      setPicture(got);
    })().catch(() => !gone && setProblem(t("retouchFailed")));
    return () => {
      gone = true;
      cancelAnimationFrame(coming.current);
    };
  }, []);
  // (as many dots as the screen has, up to what's sent)
  useEffect(() => {
    const el = canvas.current;
    if (!el || !picture) return;
    el.width = el.height = Math.min(SENT, Math.round(el.clientWidth * (window.devicePixelRatio || 1)));
    paint();
    // (a wheel makes it larger, and the page behind stays: that has to be said ahead)
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const box = el.getBoundingClientRect();
      put(settled(picture.size, zoomed(picture.size, now.current, now.current.zoom * Math.exp(event.deltaY * -0.002), { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height })));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [picture]);

  /** From where the fingers are now: how far they go from here counts. */
  const grab = () => {
    const all = [...fingers.current.values()];
    const mid = { x: all.reduce((sum, one) => sum + one.x, 0) / all.length, y: all.reduce((sum, one) => sum + one.y, 0) / all.length };
    held.current = all.length ? { from: asked.current, ...mid, apart: all.length > 1 ? Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0 } : null;
  };
  const down = (event: PointerEvent) => {
    if (!picture || (event.pointerType === "mouse" && event.button !== 0) || fingers.current.size > 1) return;
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    cancelAnimationFrame(coming.current);
    asked.current = now.current;
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    (event.currentTarget as HTMLElement).dataset.held = "";
    grab();
  };
  const move = (event: PointerEvent) => {
    const start = held.current;
    if (!picture || !start || !fingers.current.has(event.pointerId)) return;
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const all = [...fingers.current.values()];
    const box = (event.currentTarget as Element).getBoundingClientRect();
    const mid = { x: all.reduce((sum, one) => sum + one.x, 0) / all.length, y: all.reduce((sum, one) => sum + one.y, 0) / all.length };
    let next = start.from;
    if (start.apart) next = zoomed(picture.size, next, (next.zoom * Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y)) / start.apart, { x: (start.x - box.left) / box.width, y: (start.y - box.top) / box.height });
    asked.current = moved(picture.size, next, (mid.x - start.x) / box.width, (mid.y - start.y) / box.width);
    now.current = given(picture.size, asked.current);
    if (start.apart) setZoom(settled(picture.size, asked.current).zoom);
    later(paint);
  };
  const up = (event: PointerEvent) => {
    if (!fingers.current.delete(event.pointerId)) return;
    grab();
    if (fingers.current.size) return;
    delete (event.currentTarget as HTMLElement).dataset.held;
    settle();
  };
  const key = (event: KeyboardEvent) => {
    if (!picture) return;
    const by = { ArrowLeft: [0.05, 0], ArrowRight: [-0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[event.key];
    const larger = { "+": 1.1, "=": 1.1, "-": 1 / 1.1 }[event.key];
    if (!by && !larger) return;
    event.preventDefault();
    put(settled(picture.size, by ? moved(picture.size, now.current, by[0], by[1]) : zoomed(picture.size, now.current, now.current.zoom * larger!)));
  };
  const shine = (share: number) => {
    lit.current = share;
    setLight(share);
    later(paint);
  };

  async function done(shut: () => void) {
    if (!picture) return;
    const framing = settled(picture.size, now.current);
    const same = (["turn", "zoom", "x", "y"] as const).every((one) => Math.abs(framing[one] - was.current.framing[one]) < 0.01);
    if (same && lit.current === was.current.light) return shut();
    setBusy(true);
    setProblem(null);
    try {
      // (not moved, only turned or made lighter: all of the picture, not the square of it)
      const middle = middleOf(picture.size, framing.turn);
      const whole = framing.zoom < 1.01 && Math.abs(framing.x - middle.x) < 1 && Math.abs(framing.y - middle.y) < 1;
      const { width, height } = whole ? turnedSize(picture.size, framing.turn) : { width: sideOf(picture.size, framing), height: sideOf(picture.size, framing) };
      const scale = Math.min(1, SENT / Math.max(width, height));
      const to = document.createElement("canvas");
      to.width = Math.round(width * scale);
      to.height = Math.round(height * scale);
      draw(to, picture, framing, width, lit.current);
      onDone(await sendFramed(slug, to, picture.file, { framing, light: lit.current }));
      shut();
    } catch (e) {
      setProblem(photoProblem(e));
      setBusy(false);
    }
  }

  return (
    <Sheet
      title={t("retouchTitle")}
      onClose={onClose}
      footer={(shut) => (
        <button type="button" class="btn btn-primary btn-block" disabled={!picture || busy} aria-busy={busy ? "true" : undefined} onClick={() => void done(shut)}>
          {t(busy ? "editPhotoBusy" : "retouchDone")}
        </button>
      )}
    >
      <div class="stack">
        <div class="retouch">
          <canvas ref={canvas} role="img" aria-label={t("retouchView")} tabIndex={0} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key} />
          <span class="retouch-thirds" aria-hidden="true" />
          <button type="button" class="icon-btn retouch-turn" aria-label={t("retouchTurn")} disabled={!picture} onClick={() => picture && put(turnedOn(picture.size, settled(picture.size, now.current)))}>
            <IconTurn />
          </button>
        </div>
        <div class="row-between">
          <p class="hint">{t("retouchHint")}</p>
          <button
            type="button"
            class="link-btn"
            disabled={!picture}
            onClick={() => {
              put(was.current.framing);
              shine(was.current.light);
            }}
          >
            {t("retouchBack")}
          </button>
        </div>
        {problem && (
          <p class="problem" role="alert">
            {problem}
          </p>
        )}
        <Slide label={t("retouchLight")} name="retouch-light" value={light} onSlide={shine} disabled={!picture} />
        <Slide label={t("retouchZoom")} name="retouch-zoom" value={(zoom - 1) / (ZOOM_MAX - 1)} onSlide={(share) => picture && put(settled(picture.size, zoomed(picture.size, now.current, 1 + share * (ZOOM_MAX - 1))))} disabled={!picture} />
      </div>
    </Sheet>
  );
}

/** A slider, from nothing to all of it (0 to 1). */
function Slide({ label, name, value, disabled, onSlide }: { label: string; name: string; value: number; disabled: boolean; onSlide: (value: number) => void }) {
  const at = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <label class="slide">
      <span class="field-label">{label}</span>
      <input type="range" name={name} min={0} max={100} value={at} disabled={disabled} style={{ "--at": `${at}%` }} onInput={(event) => onSlide(Number(event.currentTarget.value) / 100)} />
    </label>
  );
}
