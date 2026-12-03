import { Eraser, Trash2, Undo2 } from "lucide-react";
import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from "react";
import { INK_COLORS, INK_ERASER } from "../shared/protocol";
import { drawLine, eraserWidth } from "../party/draw/ink";
import { useStore } from "../store";
import { BRUSHES, BRUSH_NAMES, INK_NAMES, PLATE_LABELS } from "./plateLabels";

/** A line: its points as 0..1 of the plate (x, y, x, y, …) and its width as a fraction of the plate. */
type Stroke = { color: string; width: number; points: number[] };

export type DrawingPlateHandle = { clear: () => void; /** a copy of the drawing's lines, to keep (replays, the lap's gallery) */ ink: () => { c: string; w: number; p: number[] }[] };

/**
 * A dark board you draw on with a finger in bright inks. Strokes are kept in memory so undo works,
 * as fractions of the board: turn the phone and the board changes size, the drawing with it.
 */
export const DrawingPlate = forwardRef<DrawingPlateHandle, { disabled?: boolean }>(function DrawingPlate({ disabled }, ref) {
  const { tr } = useStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const current = useRef<Stroke | null>(null);
  const [color, setColor] = useState(INK_COLORS[0]);
  const [width, setWidth] = useState(BRUSHES[1]);
  const [erasing, setErasing] = useState(false);
  const [, bump] = useState(0);

  const redraw = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = c.width / dpr;
    const h = c.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    // (the board is square: one size for both directions)
    const all = current.current ? [...strokes.current, current.current] : strokes.current;
    for (const s of all) drawLine(ctx, s.points, s.color, s.width, w);
  };

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const fit = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = c.getBoundingClientRect();
      c.width = Math.round(rect.width * dpr);
      c.height = Math.round(rect.height * dpr);
      redraw();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useImperativeHandle(ref, () => ({
    ink: () => strokes.current.map((l) => ({ c: l.color, w: l.width, p: [...l.points] })),
    clear: () => {
      strokes.current = [];
      current.current = null;
      redraw();
      bump((n) => n + 1);
    },
  }));

  const pos = (e: React.PointerEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return [clamp((e.clientX - rect.left) / rect.width), clamp((e.clientY - rect.top) / rect.height)];
  };

  return (
    <div className="plate-draw">
      <div className={`plate-surface ${disabled ? "plate-disabled" : ""}`}>
        <canvas
          ref={canvasRef}
          className="plate-canvas"
          style={{ touchAction: "none" }}
          onPointerDown={(e) => {
            if (disabled) return;
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            current.current = erasing ? { color: INK_ERASER, width: eraserWidth(width), points: pos(e) } : { color, width, points: pos(e) };
            redraw();
          }}
          onPointerMove={(e) => {
            if (!current.current) return;
            // coalesced events keep a fast stroke smooth on phones that batch touch input
            const list = typeof e.nativeEvent.getCoalescedEvents === "function" ? e.nativeEvent.getCoalescedEvents() : [];
            const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
            if (list.length) for (const q of list) current.current.points.push(clamp((q.clientX - rect.left) / rect.width), clamp((q.clientY - rect.top) / rect.height));
            else current.current.points.push(...pos(e));
            redraw();
          }}
          onPointerUp={() => {
            if (!current.current) return;
            strokes.current.push(current.current);
            current.current = null;
            redraw();
            bump((n) => n + 1);
          }}
          onPointerCancel={() => {
            current.current = null;
            redraw();
          }}
        />
      </div>
      {/* (locked with the board: when time is up, or while the drawer picks who got it, nothing here changes the picture) */}
      <div className={`plate-tools ${disabled ? "plate-disabled" : ""}`}>
        <div className="inks" role="radiogroup" aria-label={tr(PLATE_LABELS.inks)}>
          {INK_COLORS.map((ink, i) => (
            <button
              key={ink}
              type="button"
              role="radio"
              aria-checked={!erasing && color === ink}
              disabled={disabled}
              className={`swatch ${!erasing && color === ink ? "ink-on" : ""}`}
              style={{ "--swatch": ink } as React.CSSProperties}
              onClick={() => {
                setColor(ink);
                setErasing(false);
              }}
              aria-label={tr(INK_NAMES[i])}
            />
          ))}
        </div>
        <div className="inks" role="radiogroup" aria-label={tr(PLATE_LABELS.brushes)}>
          {BRUSHES.map((w, i) => (
            <button
              key={w}
              type="button"
              role="radio"
              aria-checked={width === w}
              disabled={disabled}
              className={`brush ${width === w ? "ink-on" : ""}`}
              onClick={() => setWidth(w)}
              aria-label={tr(BRUSH_NAMES[i])}
            >
              <span>
                <i style={{ width: 6 + i * 5, height: 6 + i * 5 }} />
              </span>
            </button>
          ))}
        </div>
        <button type="button" className={`icon-btn plate-eraser ${erasing ? "ink-on" : ""}`} aria-label={tr(PLATE_LABELS.eraser)} aria-pressed={erasing} disabled={disabled} onClick={() => setErasing((x) => !x)}>
          <Eraser size={18} />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label={tr(PLATE_LABELS.undo)}
          disabled={disabled}
          onClick={() => {
            strokes.current.pop();
            redraw();
            bump((n) => n + 1);
          }}
        >
          <Undo2 size={18} />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label={tr(PLATE_LABELS.clear)}
          disabled={disabled}
          onClick={() => {
            strokes.current = [];
            redraw();
            bump((n) => n + 1);
          }}
        >
          <Trash2 size={18} />
        </button>
      </div>
    </div>
  );
});

const clamp = (n: number) => Math.min(1, Math.max(0, n));
