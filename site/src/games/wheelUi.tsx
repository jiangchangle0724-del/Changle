import { Plus, Sparkles, X } from "lucide-react";
import type { MotionValue } from "motion/react";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { PorcelainDefs } from "../components/Dish";
import { Sheet } from "../components/Sheet";
import { DEFAULT_SLICES, sliceLabel, type Slice } from "../data/wheel";
import type { Heat } from "../data/truthDare";
import type { T } from "../i18n";
import { polar } from "../lib/geom";
import { usePenaltyText, useStore } from "../store";
import "./wheel.css";

/*
 * What the wheel's two screens share (one phone: WheelOfFate.tsx; online: NetWheel.tsx): the disc
 * itself (wedges, pegs, the flapper that the pegs kick, the slice that lights up when it lands),
 * how a label is fitted onto its slice, the ready-made wheels, and the editor that rewrites the
 * slices and sets the heat of the truth and dare cards.
 */

/* deep fills only, so night text reads at 4.5:1 or better on every slice */
export const WHEEL_COLORS = ["#ff5fa2", "#ffb82e", "#31b9ff", "#4be38f", "#b072ff", "#ff8c42", "#2ed3d9", "#f5df3b", "#8c86ff", "#ff6b5e"];

/** Less than this and the hand only nudged the wheel: a nudge decides nothing (the same rule online). */
export const MIN_TRAVEL = 270;

export type WheelSliceLike = Pick<Slice, "id" | "kind" | "label">;

/* ------------------------------------------------------------------ labels */

/** A full-width character: Chinese, Japanese, Korean, full-width punctuation. */
const WIDE = /[ᄀ-ᅟ⺀-〿ぁ-㏿㐀-䶿一-鿿ꀀ-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/;
/** How much of the slice's length a label may use: from the hub's edge to just short of the rim, in viewBox units. */
const ROOM = 90;

/**
 * A label sized and cut to its slice by what it says, not by the phone's language: a table's own
 * slice can be Chinese on an English phone or English on a Chinese one. Chinese runs at the larger
 * size and counts a full width per character; Latin at the smaller size and about half (0.52em,
 * measured on the rendered wheel). Whatever would run past the rim is cut and ends in an ellipsis.
 */
export function fitLabel(text: string, slices: number): { size: number; text: string } {
  const wide = WIDE.test(text);
  const size = wide ? (slices > 10 ? 13 : 15) : slices > 10 ? 11.5 : 13;
  const width = (ch: string) => (WIDE.test(ch) ? 1 : 0.52) * size;
  const chars = Array.from(text);
  if (chars.reduce((sum, ch) => sum + width(ch), 0) <= ROOM) return { size, text };
  const dots = width("…");
  let used = 0;
  let kept = "";
  for (const ch of chars) {
    if (used + width(ch) + dots > ROOM) break;
    kept += ch;
    used += width(ch);
  }
  return { size, text: kept.trimEnd() + "…" };
}

/* ------------------------------------------------------------------ the disc */

type Handlers = {
  onPointerDown: (e: ReactPointerEvent<Element>) => void;
  onPointerMove: (e: ReactPointerEvent<Element>) => void;
  onPointerUp: (e: ReactPointerEvent<Element>) => void;
  onPointerCancel: (e: ReactPointerEvent<Element>) => void;
};

const mod = (n: number, m: number) => ((n % m) + m) % m;
/** The flapper's pivot, under the disc. */
const PIVOT = { x: 180, y: 366 };
/** How far the flapper bends when a peg pushes it, and how close a peg has to be to touch it. */
const BEND = 26;
const TOUCH = 7;

/** Gradients the disc draws with (the shared PorcelainDefs give it the lamp pool, the plate and the shadows). */
function WheelDefs() {
  return (
    <defs>
      {/* the disc is a shallow dish: darker at the hub, a glint near the rim, and a lip at the edge */}
      <radialGradient id="wheelShade" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#05040f" stopOpacity={0.34} />
        <stop offset="42%" stopColor="#05040f" stopOpacity={0} />
        <stop offset="86%" stopColor="#ffffff" stopOpacity={0.05} />
        <stop offset="100%" stopColor="#05040f" stopOpacity={0.3} />
      </radialGradient>
      {/* the metal rim and the pegs, lit from the top left */}
      <linearGradient id="wheelRim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="45%" stopColor="#d9d6f0" />
        <stop offset="100%" stopColor="#8e8ab6" />
      </linearGradient>
    </defs>
  );
}

/**
 * The wheel: a dish of coloured slices that the hand drags and flicks (the handlers are the
 * turntable's), pegs between the slices that kick the flapper at the bottom as they pass, and the
 * slice that stopped under the flapper lit up once it has landed (`hit`). The disc's rotation and
 * the flapper's bend follow the turntable's motion value directly, without a render per frame.
 */
export function WheelDisc<S extends WheelSliceLike>({
  slices,
  labelOf,
  rotation,
  step,
  handlers,
  rest,
  hit,
  grab,
}: {
  slices: S[];
  /** a slice's words in this phone's language */
  labelOf: (s: S) => string;
  rotation: MotionValue<number>;
  step: number;
  handlers: Handlers;
  /**
   * The slice under the flapper while the wheel is still. Labels are turned to read the right way
   * up for that position (the ones on the left half are flipped), and keep that way through the
   * next spin, so nothing flips while it turns: they settle anew when the wheel does.
   */
  rest: number;
  /** the slice that has landed under the flapper, lit; null while nothing has */
  hit: number | null;
  /** the hand may spin it right now */
  grab: boolean;
}) {
  const wheelRef = useRef<SVGGElement>(null);
  const flapRef = useRef<SVGGElement>(null);

  useEffect(() => {
    const disc = wheelRef.current;
    const flap = flapRef.current;
    let prev = rotation.get();
    let dir = 1;
    const touch = Math.min(TOUCH, step / 2);
    const apply = (r: number) => {
      disc?.setAttribute("transform", `rotate(${r} 180 180)`);
      if (!flap) return;
      if (r !== prev) dir = r > prev ? 1 : -1;
      prev = r;
      // a peg sits half a slice from each slice's centre; how far the nearest one is from the flapper
      const d = mod(r + step / 2, step);
      const off = d < step / 2 ? d : d - step;
      const k = Math.max(0, 1 - Math.abs(off) / touch);
      // a peg passing under the flapper pushes it along with the motion (clockwise travel moves the bottom of the disc to the left)
      flap.setAttribute("transform", `rotate(${-dir * BEND * k * k} ${PIVOT.x} ${PIVOT.y})`);
    };
    apply(rotation.get());
    return rotation.on("change", apply);
  }, [rotation, step]);

  const wedges = useMemo(() => {
    const R = 150;
    return slices.map((s, i) => {
      const a0 = 90 + i * step - step / 2;
      const a1 = a0 + step;
      const p0 = polar(180, 180, R, a0);
      const p1 = polar(180, 180, R, a1);
      const mid = 90 + i * step;
      return { s, i, d: `M 180 180 L ${p0.x} ${p0.y} A ${R} ${R} 0 ${step > 180 ? 1 : 0} 1 ${p1.x} ${p1.y} Z`, mid, peg: p0, color: WHEEL_COLORS[i % WHEEL_COLORS.length] };
    });
  }, [slices, step]);

  const landed = hit !== null && hit >= 0 && hit < slices.length ? hit : null;
  // where each slice's middle sits on the screen while the wheel rests with `rest` at the front
  const atRest = -mod(rest, Math.max(1, slices.length)) * step;

  return (
    <svg viewBox="0 0 360 380" className={`wheel-svg ${landed !== null ? "is-landed" : ""}`} {...handlers} style={{ touchAction: "none", cursor: grab ? "grab" : "default" }}>
      <PorcelainDefs />
      <WheelDefs />
      <circle cx={180} cy={180} r={172} fill="url(#lampPool)" />
      <circle cx={180} cy={180} r={160} fill="var(--dusk-2)" filter="url(#dishShadow)" />
      <g ref={wheelRef}>
        {wedges.map((w) => {
          const fit = fitLabel(labelOf(w.s), slices.length);
          // labels run along the radius; the ones on the left half (at rest) are flipped so nothing reads upside down
          const right = Math.cos(((w.mid + atRest) * Math.PI) / 180) > -1e-9;
          return (
            <g key={w.s.id + w.i}>
              <path className={`wheel-wedge ${w.i === landed ? "is-hit" : ""}`} d={w.d} fill={w.color} stroke="var(--night)" strokeWidth={2.5} />
              <text
                transform={right ? `rotate(${w.mid} 180 180) translate(${180 + 54} 180)` : `rotate(${w.mid + 180} 180 180) translate(${180 - 54} 180)`}
                textAnchor={right ? "start" : "end"}
                dominantBaseline="central"
                fontSize={fit.size}
                fontWeight={800}
                fill="var(--night)"
              >
                {fit.text}
              </text>
            </g>
          );
        })}
        {/* the landed slice gets a bright edge, drawn over its neighbours' borders */}
        {landed !== null && <path className="wheel-hit-ring" d={wedges[landed].d} fill="none" stroke="var(--moon)" strokeWidth={3} strokeLinejoin="round" pointerEvents="none" />}
        {/* the pegs between the slices, on the rim: these are what the flapper ticks against */}
        {slices.length > 1 && wedges.map((w) => <circle key={`peg-${w.i}`} cx={w.peg.x} cy={w.peg.y} r={3.4} fill="url(#wheelRim)" stroke="var(--night)" strokeWidth={1} />)}
      </g>
      <circle cx={180} cy={180} r={150} fill="url(#wheelShade)" pointerEvents="none" />
      {landed !== null && <circle key={`flash-${landed}`} className="wheel-flash" cx={180} cy={180} r={150} fill={WHEEL_COLORS[landed % WHEEL_COLORS.length]} pointerEvents="none" />}
      <circle cx={180} cy={180} r={160} fill="none" stroke="url(#wheelRim)" strokeWidth={4} />
      <circle cx={180} cy={180} r={157} fill="none" stroke="var(--night)" strokeWidth={1} opacity={0.55} />
      <circle cx={180} cy={180} r={30} fill="url(#plate)" filter="url(#softShadow)" />
      <circle cx={180} cy={180} r={10} fill="var(--moon)" />
      {/* the flapper: pinned under the disc, its tip reaching the pegs */}
      <g ref={flapRef}>
        <path d={`M 180 327 L 167 ${PIVOT.y} Q 180 ${PIVOT.y - 5} 193 ${PIVOT.y} Z`} fill="var(--moon)" filter="url(#softShadow)" />
      </g>
      <circle cx={PIVOT.x} cy={PIVOT.y} r={5} fill="url(#plate)" stroke="var(--moon)" strokeWidth={1.5} />
    </svg>
  );
}

/* ------------------------------------------------------------------ bringing things up from under the buttons */

/** The box that scrolls: the game's column on a phone held sideways, the page otherwise. */
function scrollerOf(el: HTMLElement): Element {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const y = getComputedStyle(p).overflowY;
    if ((y === "auto" || y === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return document.scrollingElement ?? document.documentElement;
}

/**
 * Bring `el` up from under the bottom buttons: scroll just enough that its foot clears them, and
 * never so far that its head goes off the top. For the card and the names that come out under
 * the wheel on a short screen; called once their entrance has played (`onAnimationComplete`), since
 * with `AnimatePresence mode="wait"` they only mount after what was there has faded out.
 */
export function liftAboveActions(el: HTMLElement | null, smooth: boolean) {
  const bar = el?.closest(".game-screen, .net-screen")?.querySelector(".game-actions, .net-actions");
  if (!el) return;
  const box = el.getBoundingClientRect();
  const floor = bar ? bar.getBoundingClientRect().top : window.innerHeight;
  const under = box.bottom + 8 - floor;
  if (under <= 0) return;
  const scroller = scrollerOf(el);
  const top = scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top;
  const by = Math.min(under, box.top - top - 8);
  if (by <= 0) return;
  scroller.scrollBy({ top: by, behavior: smooth ? "smooth" : "auto" });
}

/** `onAnimationComplete` for the card or the names: lift them once they have arrived (not as they leave). */
export function liftWhenShown(el: () => HTMLElement | null, smooth: boolean) {
  return (definition: unknown) => {
    if ((definition as { opacity?: number } | undefined)?.opacity === 1) liftAboveActions(el(), smooth);
  };
}

/* ------------------------------------------------------------------ ready-made wheels */

const s = (id: string, zh: string, en: string, kind: Slice["kind"] = "custom"): Slice => ({ id, label: { zh, en }, kind });

export type Preset = { id: "classic" | "sober" | "heavy"; name: T; blurb: T; slices: Slice[] };

/**
 * Three wheels a table can put on with one tap and then change as it likes. A written slice is a
 * thing to do (it lands as its own stamp); the drinking ones are the built-in kinds, so a table that
 * plays for its own penalty (设置里的自定义惩罚) sees them in those words.
 */
export const PRESETS: Preset[] = [
  {
    id: "classic",
    name: { zh: "经典", en: "Classic" },
    blurb: { zh: "喝的、问的、做的都有，免罪一格。", en: "Drinks, questions and dares, one Safe." },
    slices: DEFAULT_SLICES,
  },
  {
    id: "sober",
    name: { zh: "清醒局", en: "Sober" },
    blurb: { zh: "不喝酒的桌：全是题和要做的事。想连认罚也不喝，去设置里写自己的惩罚。", en: "No drinks: questions and things to do. To make passing dry too, set your own penalty in Settings." },
    slices: [
      s("truth", "真心话", "Truth", "truth"),
      s("task-sing", "唱一句歌", "Sing a line"),
      s("dare", "大冒险", "Dare", "dare"),
      s("task-animal", "学动物叫", "Animal sound"),
      s("safe", "免罪", "Safe", "safe"),
      s("task-compliment", "夸左边的人", "Compliment left"),
      s("truth", "真心话", "Truth", "truth"),
      s("task-squats", "深蹲十个", "Ten squats"),
      s("again", "再转一次", "Spin again", "again"),
      s("task-impersonate", "模仿一个人", "Impersonate"),
      s("dare", "大冒险", "Dare", "dare"),
      s("task-joke", "讲个冷笑话", "Tell a bad joke"),
    ],
  },
  {
    id: "heavy",
    name: { zh: "猛局", en: "Heavy" },
    blurb: { zh: "酒多话少，免罪只有一格。", en: "More drinking, less talking, one Safe." },
    slices: [
      s("sip", "喝一口", "A sip", "drink"),
      s("two", "喝两口", "Two sips", "drink"),
      s("full", "喝一杯", "Finish it", "drink"),
      s("all", "全桌喝", "Everyone", "drink"),
      s("neighbors", "左右两人喝", "Neighbors", "drink"),
      s("pick", "指定一人喝", "Pick one", "drink"),
      s("dare", "大冒险", "Dare", "dare"),
      s("safe", "免罪", "Safe", "safe"),
      s("sip", "喝一口", "A sip", "drink"),
      s("again", "再转一次", "Spin again", "again"),
    ],
  },
];

/** Which ready-made wheel a list of slices still is, if any (the same ids and words, in order). */
export function presetOf(list: readonly WheelSliceLike[]): Preset["id"] | null {
  for (const p of PRESETS) {
    if (p.slices.length !== list.length) continue;
    if (p.slices.every((x, i) => x.id === list[i].id && x.kind === list[i].kind && x.label.zh === list[i].label.zh && x.label.en === list[i].label.en)) return p.id;
  }
  return null;
}

/* ------------------------------------------------------------------ the editor */

/**
 * The sheet that rewrites the wheel: a ready-made wheel with one tap, the heat of the truth and
 * dare cards, and every slice's words. Typing changes a slice's words only: a built-in slice keeps
 * what it does (data/wheel.ts, `untouched`). Blank slices are dropped on save; a wheel keeps at
 * least two slices and holds at most twelve. Closing without saving changes nothing.
 */
export function SliceEditor<S extends WheelSliceLike>({
  open,
  onClose,
  slices,
  heat,
  onSave,
  onReset,
  toSlice,
  newSlice,
}: {
  open: boolean;
  onClose: () => void;
  slices: S[];
  heat: Heat;
  onSave: (list: S[], heat: Heat) => void;
  onReset: () => void;
  /** a ready-made slice in this screen's own shape */
  toSlice: (s: Slice) => S;
  /** A fresh slice for 加一格 (each screen names its ids its own way). */
  newSlice: () => S;
}) {
  const { ui, tr, lang } = useStore();
  const custom = usePenaltyText().isCustom;
  const [draft, setDraft] = useState<S[]>(slices);
  const [draftHeat, setDraftHeat] = useState<Heat>(heat);
  useEffect(() => {
    if (open) {
      setDraft(slices);
      setDraftHeat(heat);
    }
  }, [open, slices, heat]);
  const kept = draft.filter((x) => tr(x.label).trim());
  const zh = lang === "zh";
  const chosen = presetOf(draft);
  const hasCards = draft.some((x) => x.kind === "truth" || x.kind === "dare");
  return (
    <Sheet open={open} onClose={onClose} title={zh ? "改转盘" : "Edit the wheel"}>
      <div className="stack" style={{ gap: 8 }}>
        <p className="hint" style={{ margin: 0 }}>
          {zh ? "现成的转盘" : "Ready-made wheels"}
        </p>
        <div className="row wheel-presets" role="group" aria-label={zh ? "现成的转盘" : "Ready-made wheels"}>
          {PRESETS.map((p) => (
            <button key={p.id} type="button" className={`chip ${chosen === p.id ? "chip-selected" : ""}`} aria-pressed={chosen === p.id} onClick={() => setDraft(p.slices.map(toSlice))}>
              {tr(p.name)}
            </button>
          ))}
        </div>
        <p className="hint" style={{ margin: 0 }}>
          {chosen ? tr(PRESETS.find((p) => p.id === chosen)!.blurb) : zh ? "这桌自己的转盘。改字不改效果：改过的「喝一杯」还是喝一杯，「真心话」还是出题；加的格子是要做的事。" : "This table's own wheel. Rewording keeps the effect: a renamed Finish it still costs a glass, Truth still deals a card; added slices are things to do."}
        </p>
        {hasCards && (
          <div className="heat-group wheel-heat">
            <span className="hint">{zh ? "真心话、大冒险的尺度" : "Truth and dare heat"}</span>
            <span className="lang-tab heat-tab" role="group" aria-label={ui("heat")}>
              <button type="button" aria-pressed={draftHeat === 1} onClick={() => setDraftHeat(1)}>
                {ui("mild")}
              </button>
              <button type="button" aria-pressed={draftHeat === 2} onClick={() => setDraftHeat(2)} className="heat-spicy">
                {ui("spicy")}
              </button>
            </span>
          </div>
        )}
        {draft.map((x, i) => (
          // keyed by place, not id: a slice stays the same field while its words change, so the keyboard stays with it
          <div key={i} className="field">
            <span className="wedge-dot" style={{ background: WHEEL_COLORS[i % WHEEL_COLORS.length] }} />
            <input
              value={tr(sliceLabel(x, custom))}
              maxLength={16}
              aria-label={zh ? `第 ${i + 1} 格` : `Slice ${i + 1}`}
              onChange={(e) => {
                const text = e.target.value;
                setDraft((all) => all.map((y, k) => (k === i ? { ...y, label: { zh: text, en: text } } : y)));
              }}
            />
            <button
              type="button"
              className="icon-btn"
              disabled={draft.length <= 2}
              onClick={() => setDraft((all) => all.filter((_, k) => k !== i))}
              aria-label={zh ? `删掉第 ${i + 1} 格` : `Remove slice ${i + 1}`}
              title={zh ? "删掉这格" : "Remove this slice"}
            >
              <X size={16} />
            </button>
          </div>
        ))}
        <div className="row" style={{ gap: 10, marginTop: 6, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-ghost" disabled={draft.length >= 12} onClick={() => setDraft((all) => [...all, newSlice()])}>
            <Plus size={16} /> {zh ? "加一格" : "Add a slice"}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              onReset();
              onClose();
            }}
          >
            {ui("reset")}
          </button>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-block"
          style={{ marginTop: 10 }}
          disabled={kept.length < 2}
          onClick={() => {
            onSave(kept, draftHeat);
            onClose();
          }}
        >
          {ui("save")}
        </button>
        {kept.length < 2 && <p className="hint" style={{ textAlign: "center", margin: 0 }}>{zh ? "至少留两格有字的" : "Keep at least two slices with words"}</p>}
      </div>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ small shared pieces */

/** Under the names when the wheel says pick someone: let the wheel's luck pick instead. */
export function FateButton({ onPick, lang }: { onPick: () => void; lang: "zh" | "en" }) {
  return (
    <button type="button" className="btn btn-quiet" onClick={onPick} style={{ alignSelf: "center" }}>
      <Sparkles size={16} aria-hidden="true" /> {lang === "zh" ? "让命运决定" : "Let fate pick"}
    </button>
  );
}

/** One of `ids` at random (the names the fate button may land on). */
export function fatePick<X>(list: readonly X[]): X | null {
  return list.length ? list[Math.floor(Math.random() * list.length)] : null;
}

/** A small mark by the turn line when the cards are spicy. */
export function HeatMark({ heat, lang }: { heat: Heat; lang: "zh" | "en" }) {
  if (heat !== 2) return null;
  return <span className="wheel-heat-mark">{lang === "zh" ? "辣" : "Spicy"}</span>;
}
