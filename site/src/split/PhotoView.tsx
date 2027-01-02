/** The photo owns its full-screen layer; the sheet below it always stays a grid of tiles. */
import { FileText, ImageOff, Trash2, X } from "lucide-react";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { createPortal } from "react-dom";
import type { Lang } from "../i18n";
import { reduced } from "../lib/motion";
import { useBackCloses } from "../router";
import { Button } from "../ui/Button";
import { useScreenAnchor } from "../ui/screenAnchor";
import { tokenMs } from "../ui/tokenTime";
import { axis, banded, coast, leaves, SLOP, trail } from "./gesture";
import { leave, settle, type Moving } from "./move";
import { PDF } from "./photos";
import { photoOf } from "./syncing";
import { say } from "./words";
import { doubleTap, FIT, fitted, MAX, pinch, settled, shown, zoomAt, type Box, type Grip, type View } from "./zoom";

type Picture = { url: string; type: string } | null | undefined;

/** How near the screen's edge a swipe starts for Safari to take it as back or forward. */
const EDGE = 24;

/** undefined while fetching, null when missing. Do not show a previous file during a fetch. */
export function usePicture(ledger: string, file: string | undefined): Picture {
  const [got, setGot] = useState<{ ledger: string; file: string; picture: Picture }>();
  useEffect(() => {
    if (!file) return;
    let gone = false;
    void photoOf(ledger, file).then((picture) => !gone && setGot({ ledger, file, picture }));
    return () => { gone = true; };
  }, [ledger, file]);
  return got?.ledger === ledger && got.file === file ? got.picture : undefined;
}

export type PhotoViewHandle = { show: (file: string) => void };
type Props = {
  ref: Ref<PhotoViewHandle>;
  enabled: boolean;
  ledger: string;
  files: string[];
  lang: Lang;
  /** without it, a photo is only to look at */
  onRemove?: (file: string) => void;
  onReturn: (file: string) => void;
  /** where a photo's tile is on the screen: it opens out of it, and goes back into it */
  tileOf?: (file: string) => DOMRect | null;
};

export function PhotoView(props: Props) {
  const [chosen, setChosen] = useState<string | null>(null);
  const file = chosen && props.files.includes(chosen) ? chosen : null;
  const open = props.enabled && !!file;
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const entry = useRef(0);
  const latest = useRef(props);
  latest.current = props;
  const close = () => setChosen(null);
  // (opened from its tile: it grows out of it; closed, it goes back into it while its tile is there)
  const grows = useRef<string | null>(null);
  const goesBack = useRef<(() => boolean) | null>(null);
  const shut = () => {
    if (!goesBack.current?.()) close();
  };
  useImperativeHandle(props.ref, () => ({ show: (id) => { entry.current = 0; grows.current = id; setChosen(id); } }), []);
  useBackCloses(open, shut);
  useScreenAnchor(dialog, open);
  const picture = usePicture(props.ledger, open ? file! : undefined);
  const [broken, setBroken] = useState<string | null>(null);
  const returning = useRef<string | null>(null);
  returning.current = file ?? returning.current;

  // Keep one history entry while paging. Native dialog focus containment sits above the sheet's.
  useEffect(() => {
    const node = dialog.current!;
    if (!open) { setChosen(null); return; }
    node.showModal();
    node.focus();
    return () => {
      node.close();
      if (returning.current) latest.current.onReturn(returning.current);
      returning.current = null;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !file) return;
    const node = dialog.current!;
    const area = frame.current!;
    const content = stage.current!;
    const dim = shade.current!;
    const bar = top.current!;
    let box: Box = { fw: 0, fh: 0, pw: 0, ph: 0 };
    let view = { ...FIT };
    let moving: Moving[] = [];
    let arriving: Animation[] = [];
    let exiting = false;
    let wheelTimer: ReturnType<typeof setTimeout> | undefined;
    let lastTap: { x: number; y: number; t: number } | null = null;
    const points = new Map<number, { x: number; y: number }>();
    const path = trail();
    let base = { ...view };
    let start = { x: 0, y: 0 };
    let grip: Grip | null = null;
    let about = { x: 0, y: 0 };
    let direction: "x" | "y" | null = null;
    let many = false;
    let dragged = false;
    let downAt = 0;
    let mouse = false;

    const draw = (v: View, opacity = 1) => {
      view = v;
      content.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.scale})`;
      dim.style.opacity = String(opacity);
    };
    const down = (y: number) => {
      const progress = Math.min(1, Math.max(0, y / Math.max(1, box.fh / 2)));
      draw({ scale: 1 - 0.15 * progress, x: 0, y }, 1 - progress);
    };
    const stop = (stopArrival = true) => {
      for (const m of moving) m.stop();
      moving = [];
      if (stopArrival) { for (const a of arriving) a.cancel(); arriving = []; }
      clearTimeout(wheelTimer);
    };
    const home = (to: View, speed = { x: 0, y: 0 }, fade = false) => {
      stop();
      const from = { ...view };
      if (fade) {
        moving.push(settle(from.y, speed.y, down));
        return;
      }
      // Scale uses a thousandth as its spring unit; move.ts's half-pixel stop stays invisible.
      moving.push(settle((from.scale - to.scale) * 1000, 0, (at) => draw({ ...view, scale: to.scale + at / 1000 })));
      moving.push(settle(from.x - to.x, speed.x, (at) => draw({ ...view, x: to.x + at })));
      moving.push(settle(from.y - to.y, speed.y, (at) => draw({ ...view, y: to.y + at })));
    };
    const measure = () => {
      const img = image.current;
      const next = { fw: area.clientWidth, fh: area.clientHeight, ...fitted(img?.naturalWidth ?? 0, img?.naturalHeight ?? 0, area.clientWidth, area.clientHeight) };
      if (Object.keys(next).every((k) => next[k as keyof Box] === box[k as keyof Box])) return;
      const resized = next.fw !== box.fw || next.fh !== box.fh;
      box = next;
      if (img) {
        img.style.width = `${box.pw}px`;
        img.style.height = `${box.ph}px`;
      }
      // (a finger still on it carries on with the new size, which its next move draws; one on its way
      // out goes on out: stopping that would leave the viewer stuck, neither gone nor answering.
      // DeepSeek's reading, 12-12)
      if (exiting || points.size) return;
      stop(resized);
      draw(settled(view, box));
      if (growing && box.pw) grow();
    };
    // Out of its tile and back into it (as a phone's own photos do): the photo, cut to the tile's
    // square, moves and grows to where it is shown whole, the dark coming up behind it; going back,
    // the other way. Its tile must be in sight, and motion allowed; otherwise it is simply there, or
    // goes as it went before (straight away; pulled down, on down).
    const inSight = (r: DOMRect | null | undefined): r is DOMRect => !!r && r.width > 0 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
    const toTile = (r: DOMRect) => {
      const f = area.getBoundingClientRect();
      const s = Math.max(r.width / box.pw, r.height / box.ph);
      const round = parseFloat(getComputedStyle(node).getPropertyValue("--r-small")) || 0;
      return {
        transform: `translate(${r.left + r.width / 2 - (f.left + f.width / 2)}px, ${r.top + r.height / 2 - (f.top + f.height / 2)}px) scale(${s})`,
        clip: `inset(${Math.max(0, (box.ph - r.height / s) / 2)}px ${Math.max(0, (box.pw - r.width / s) / 2)}px round ${round / s}px)`,
      };
    };
    // (growing, nothing is held once it has grown: what the fingers do next is drawn as before; going
    // back, it stays at its tile until the viewer is gone)
    const timing = (ms: number, fill: FillMode): KeyframeAnimationOptions => ({ duration: ms, easing: getComputedStyle(node).getPropertyValue("--ease-out").trim(), fill });
    let growing = grows.current === file && !reduced();
    grows.current = null;
    let waited: ReturnType<typeof setTimeout> | undefined;
    const grow = () => {
      growing = false;
      clearTimeout(waited);
      for (const a of arriving) a.cancel();
      const img = image.current;
      const tile = latest.current.tileOf?.(file);
      content.style.opacity = "";
      if (!img || !box.pw || !inSight(tile)) {
        // (its tile gone, or no photo to grow: the dark and the bar come up, the photo with them)
        arriving = [dim, bar, content].map((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], timing(tokenMs("--dur-enter"), "backwards")));
        return;
      }
      const from = toTile(tile);
      const ms = tokenMs("--dur-emphasis");
      arriving = [
        content.animate([{ transform: from.transform }, { transform: "translate(0px, 0px) scale(1)" }], timing(ms, "backwards")),
        img.animate([{ clipPath: from.clip }, { clipPath: "inset(0px 0px round 0px)" }], timing(ms, "backwards")),
        dim.animate([{ opacity: 0 }, { opacity: 1 }], timing(ms, "backwards")),
        bar.animate([{ opacity: 0 }, { opacity: 1 }], timing(ms, "backwards")),
      ];
    };
    goesBack.current = () => {
      const img = image.current;
      const tile = latest.current.tileOf?.(file);
      if (exiting || reduced() || !img || !box.pw || !inSight(tile)) return false;
      exiting = true;
      stop();
      const to = toTile(tile);
      const ms = tokenMs("--dur-emphasis");
      const now = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
      const dark = getComputedStyle(dim).opacity;
      const back = content.animate([{ transform: now }, { transform: to.transform }], timing(ms, "forwards"));
      arriving = [
        back,
        img.animate([{ clipPath: "inset(0px 0px round 0px)" }, { clipPath: to.clip }], timing(ms, "forwards")),
        dim.animate([{ opacity: dark }, { opacity: 0 }], timing(ms, "forwards")),
        bar.animate([{ opacity: getComputedStyle(bar).opacity }, { opacity: 0 }], timing(ms, "forwards")),
      ];
      back.onfinish = close;
      return true;
    };
    const point = (e: { clientX: number; clientY: number }) => {
      const r = area.getBoundingClientRect();
      return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 };
    };
    const middle = (): Grip => {
      const [a, b] = [...points.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
    };
    const rebase = (t: number) => {
      base = { ...view };
      start = points.values().next().value ?? { x: 0, y: 0 };
      grip = points.size >= 2 ? middle() : null;
      about = grip ?? start;
      direction = null;
      path.clear();
      path.add(t, start.x, start.y);
    };
    const canZoom = () => !!image.current?.naturalWidth && box.pw > 0 && box.ph > 0;
    const change = (way: number, swipe = false, speed = 0) => {
      const files = latest.current.files;
      const next = files[files.indexOf(file) + way];
      if (!next || exiting) return false;
      stop();
      const go = () => { entry.current = way; setChosen(next); };
      if (swipe) {
        exiting = true;
        moving.push(leave(view.x, -way * box.fw, speed, (x) => draw({ ...FIT, x }), go));
      } else go();
      return true;
    };
    const onDown = (e: PointerEvent) => {
      if (exiting || (e.pointerType === "mouse" && e.button !== 0) || (e.target as Element).closest("button")) return;
      e.preventDefault();
      stop();
      if (!points.size) {
        many = false;
        dragged = false;
        downAt = e.timeStamp;
        mouse = e.pointerType === "mouse";
      }
      points.set(e.pointerId, point(e));
      area.setPointerCapture(e.pointerId);
      if (points.size > 1) { many = true; lastTap = null; dragged = true; }
      rebase(e.timeStamp);
    };
    const onMove = (e: PointerEvent) => {
      if (!points.has(e.pointerId)) return;
      e.preventDefault();
      points.set(e.pointerId, point(e));
      if (points.size >= 2 && grip) {
        if (canZoom()) { about = middle(); draw(shown(pinch(base, grip, about as Grip), box)); }
        return;
      }
      const p = point(e);
      const dx = p.x - start.x;
      const dy = p.y - start.y;
      path.add(e.timeStamp, p.x, p.y);
      if (Math.hypot(dx, dy) >= SLOP) dragged = true;
      if (base.scale > 1 || many) {
        if (canZoom()) draw(shown({ ...base, x: base.x + dx, y: base.y + dy }, box));
      } else {
        direction ??= axis(dx, dy);
        if (direction === "y") down(dy >= 0 ? dy : banded(dy, 0, 0, box.fh / 2));
        if (direction === "x") {
          const at = latest.current.files.indexOf(file);
          const allowed = dx < 0 ? at < latest.current.files.length - 1 : at > 0;
          draw({ ...FIT, x: allowed ? dx : banded(dx, 0, 0, box.fw / 2) });
        }
      }
    };
    const tap = (p: { x: number; y: number }, t: number) => {
      if (!canZoom()) return;
      if (lastTap && t - lastTap.t <= 300 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) <= 24) {
        home(doubleTap(view, p, box));
        lastTap = null;
      } else lastTap = { ...p, t };
    };
    const end = (e: PointerEvent) => {
      if (!points.has(e.pointerId)) return;
      const cancelled = e.type !== "pointerup";
      const p = point(e);
      const last = points.get(e.pointerId)!;
      if (!cancelled && (p.x !== last.x || p.y !== last.y)) onMove(e);
      const speed = cancelled ? { x: 0, y: 0 } : path.speed(e.timeStamp);
      points.delete(e.pointerId);
      if (area.hasPointerCapture(e.pointerId)) area.releasePointerCapture(e.pointerId);
      if (points.size) { rebase(e.timeStamp); return; }
      if (cancelled) { lastTap = null; home(settled(view, box, about), { x: 0, y: 0 }, !many && base.scale === 1 && direction === "y"); return; }
      if (!dragged && !many && e.timeStamp - downAt <= 300) {
        if (e.pointerType !== "mouse") tap(p, e.timeStamp);
        // (caught by the tap on its way back from past an edge: let go, it goes on back)
        if (!moving.length) home(settled(view, box, about));
        return;
      }
      lastTap = null;
      if (many || base.scale > 1) {
        const momentum = reduced() || many ? { x: 0, y: 0 } : speed;
        const to = settled({ ...view, x: view.x + coast(momentum.x), y: view.y + coast(momentum.y) }, box, about);
        home(to, momentum);
      } else if (direction === "y") {
        if (view.y > 0 && leaves(view.y, speed.y, box.fh / 2)) {
          if (!goesBack.current?.()) {
            exiting = true;
            moving.push(leave(view.y, box.fh * 1.5, speed.y, down, close));
          }
        } else home(FIT, speed, true);
      } else if (direction === "x") {
        const way = view.x < 0 ? 1 : -1;
        if (!leaves(Math.abs(view.x), -way * speed.x, box.fw / 2) || !change(way, true, -way * speed.x)) home(FIT, speed);
      } else home(settled(view, box, about));
    };
    const onDoubleClick = (e: MouseEvent) => {
      e.preventDefault();
      if (mouse && !points.size && canZoom() && !exiting) home(doubleTap(view, point(e), box));
    };
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      if (!canZoom() || points.size || exiting) return;
      stop();
      about = point(e);
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? box.fh : 1);
      draw(shown(zoomAt(view, view.scale * Math.exp(-Math.max(-100, Math.min(100, delta)) / 300), about), box));
      wheelTimer = setTimeout(() => home(settled(view, box, about)), 100);
    };
    const onKey = (e: KeyboardEvent) => {
      if (exiting || points.size || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault(); change(e.key === "ArrowLeft" ? -1 : 1); return;
      }
      if (!canZoom() || !["+", "=", "-", "0"].includes(e.key)) return;
      e.preventDefault();
      home(e.key === "0" ? FIT : settled(zoomAt(view, Math.max(1, Math.min(MAX, view.scale * (e.key === "-" ? 0.8 : 1.25)))), box));
    };
    if (growing) {
      // (hidden until it grows: not a moment's flash of it whole first; a photo slow to come is simply shown)
      content.style.opacity = "0";
      arriving = [dim, bar].map((el) => el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: "forwards" }));
      waited = setTimeout(() => growing && grow(), tokenMs("--dur-emphasis"));
    }
    measure();
    if (entry.current && !reduced()) {
      arriving = [content.animate([{ transform: `translateX(${entry.current * box.fw}px)` }, { transform: "translateX(0)" }], { duration: tokenMs("--dur-enter"), easing: getComputedStyle(node).getPropertyValue("--ease-out").trim() })];
    }
    entry.current = 0;
    const resize = new ResizeObserver(measure);
    resize.observe(area);
    area.addEventListener("load", measure, true);
    area.addEventListener("pointerdown", onDown);
    area.addEventListener("pointermove", onMove);
    area.addEventListener("pointerup", end);
    area.addEventListener("pointercancel", end);
    area.addEventListener("lostpointercapture", end);
    area.addEventListener("dblclick", onDoubleClick);
    area.addEventListener("wheel", onWheel, { passive: false });
    node.addEventListener("keydown", onKey);
    // An iPhone: the page's own zoom never takes a pinch or a double tap here, and a swipe from the
    // screen's edge goes to the next photo instead of being Safari's back or forward (豆包's reading,
    // 12-12: touch-action alone leaves WebKit its double tap, and the edge's swipe tells the page
    // nothing). Pointer events go on as they are; a tap on a button (a PDF's) keeps its click.
    const noZoom = (e: Event) => e.preventDefault();
    const edges = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t && e.cancelable && (t.clientX < EDGE || t.clientX > window.innerWidth - EDGE)) e.preventDefault();
    };
    const noDoubleTap = (e: TouchEvent) => {
      if (e.cancelable && !(e.target as Element).closest("button")) e.preventDefault();
    };
    node.addEventListener("gesturestart", noZoom);
    node.addEventListener("gesturechange", noZoom);
    area.addEventListener("touchstart", edges, { passive: false });
    area.addEventListener("touchend", noDoubleTap, { passive: false });
    return () => {
      clearTimeout(waited);
      goesBack.current = null;
      content.style.opacity = "";
      for (const a of arriving) a.cancel();
      node.removeEventListener("gesturestart", noZoom);
      node.removeEventListener("gesturechange", noZoom);
      area.removeEventListener("touchstart", edges);
      area.removeEventListener("touchend", noDoubleTap);
      stop();
      resize.disconnect();
      area.removeEventListener("load", measure, true);
      area.removeEventListener("pointerdown", onDown);
      area.removeEventListener("pointermove", onMove);
      area.removeEventListener("pointerup", end);
      area.removeEventListener("pointercancel", end);
      area.removeEventListener("lostpointercapture", end);
      area.removeEventListener("dblclick", onDoubleClick);
      area.removeEventListener("wheel", onWheel);
      node.removeEventListener("keydown", onKey);
    };
  }, [open, file]);

  const at = file ? props.files.indexOf(file) : -1;
  return createPortal(
    <dialog ref={dialog} className="split-view" tabIndex={-1} aria-modal="true" aria-label={say(props.lang, "photoViewLabel")}
      onCancel={(e) => { e.preventDefault(); shut(); }}>
      <div ref={shade} className="split-view-shade" aria-hidden="true" />
      <div ref={top} className="split-view-bar">
        <Button tone="icon" icon={X} label={say(props.lang, "photoViewClose")} onClick={shut} />
        <span aria-hidden="true">{props.files.length > 1 ? `${at + 1} / ${props.files.length}` : ""}</span>
        {props.onRemove && <Button tone="icon" icon={Trash2} label={say(props.lang, "photoRemove")} onClick={() => { if (file) { close(); props.onRemove?.(file); } }} />}
      </div>
      <p className="ui-visually-hidden" role="status" aria-live="polite" aria-atomic="true">{open ? say(props.lang, "photoNth", { n: at + 1, of: props.files.length }) : ""}</p>
      <div ref={frame} className="split-view-frame" data-no-drag>
        <div ref={stage} className="split-view-content">
          {picture === undefined ? <span className="split-thumb is-loading" /> : picture === null || broken === file ? (
            <p className="split-note"><ImageOff aria-hidden="true" />{say(props.lang, "photoMissing")}</p>
          ) : picture.type === PDF ? (
            <Button tone="quiet" icon={FileText} onClick={() => window.open(picture.url, "_blank", "noopener")}>{say(props.lang, "photoOpen")}</Button>
          ) : <img key={file} ref={image} src={picture.url} alt={say(props.lang, "photos")} draggable={false} onError={() => setBroken(file)} />}
        </div>
      </div>
    </dialog>, document.body,
  );
}
