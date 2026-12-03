import { Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Sheet } from "../components/Sheet";
import { sliceLabel, type Slice } from "../data/wheel";
import { usePenaltyText, useStore } from "../store";

/*
 * What the wheel's two screens share (one phone: WheelOfFate.tsx; online: NetWheel.tsx): the slice
 * colours, how a label is fitted onto its slice, and the editor that rewrites the slices.
 */

/* deep fills only, so night text reads at 4.5:1 or better on every slice */
export const WHEEL_COLORS = ["#ff5fa2", "#ffb82e", "#31b9ff", "#4be38f", "#b072ff", "#ff8c42", "#2ed3d9", "#f5df3b", "#8c86ff", "#ff6b5e"];

/** Less than this and the hand only nudged the wheel: a nudge decides nothing (the same rule online). */
export const MIN_TRAVEL = 270;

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

type EditableSlice = Pick<Slice, "id" | "kind" | "label">;

/**
 * The sheet that rewrites the wheel. Typing changes a slice's words only: a built-in slice keeps
 * what it does (data/wheel.ts, `untouched`). Blank slices are dropped on save; a wheel keeps at
 * least two slices and holds at most twelve. Closing without saving changes nothing.
 */
export function SliceEditor<S extends EditableSlice>({
  open,
  onClose,
  slices,
  onSave,
  onReset,
  newSlice,
}: {
  open: boolean;
  onClose: () => void;
  slices: S[];
  onSave: (list: S[]) => void;
  onReset: () => void;
  /** A fresh slice for 加一格 (each screen names its ids its own way). */
  newSlice: () => S;
}) {
  const { ui, tr, lang } = useStore();
  const custom = usePenaltyText().isCustom;
  const [draft, setDraft] = useState<S[]>(slices);
  useEffect(() => {
    if (open) setDraft(slices);
  }, [open, slices]);
  const kept = draft.filter((s) => tr(s.label).trim());
  const zh = lang === "zh";
  return (
    <Sheet open={open} onClose={onClose} title={zh ? "改转盘" : "Edit the wheel"}>
      <div className="stack" style={{ gap: 8 }}>
        <p className="hint" style={{ margin: 0 }}>
          {zh ? "改字不改效果：改过的「喝一杯」还是喝一杯，「真心话」还是出题。加的格子是普通惩罚。" : "Rewording keeps the effect: a renamed Finish it still costs a glass, Truth still deals a card. Added slices are plain penalties."}
        </p>
        {draft.map((s, i) => (
          // keyed by place, not id: a slice stays the same field while its words change, so the keyboard stays with it
          <div key={i} className="field">
            <span className="wedge-dot" style={{ background: WHEEL_COLORS[i % WHEEL_COLORS.length] }} />
            <input
              value={tr(sliceLabel(s, custom))}
              maxLength={16}
              aria-label={zh ? `第 ${i + 1} 格` : `Slice ${i + 1}`}
              onChange={(e) => {
                const text = e.target.value;
                setDraft((all) => all.map((x, k) => (k === i ? { ...x, label: { zh: text, en: text } } : x)));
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
            onSave(kept);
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
