import { Check, X } from "lucide-react";
import { useRef, type CSSProperties } from "react";
import { afterTap, Tick } from "../../lib/tick";
import { useStore } from "../../store";
import { under, useSaid } from "./letters";
import type { QuizChoice } from "./parts";
import "../../ui/base.css";
import "./four.css";

/** Each title's own letter and colour: "是 C！" works across a table. */
const LETTERS = ["A", "B", "C", "D"];
const BLANK: QuizChoice[] = LETTERS.map((_, id) => ({ id, t: "", a: "", ae: "" }));
const HUES = ["#ff5fa2", "#31b9ff", "#ffb82e", "#4be38f"];

/**
 * The four titles. Right lights up and the rest step back; wrong shakes, says so and keeps its place
 * (nothing under a thumb ever moves).
 */
export function Four({ choices, tried = [], right = null, mine = null, disabled = false, onPick, small = false, blank = false }: { choices: QuizChoice[]; tried?: number[]; right?: number | null; mine?: number | null; disabled?: boolean; onPick?: (id: number) => void; small?: boolean; /** the titles aren't out yet: only their places */ blank?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const say = useSaid();
  const done = right !== null;
  // (two fingers in the same instant are one answer)
  const going = useRef(false);
  const tap = (id: number) => {
    if (going.current) return;
    going.current = true;
    afterTap(() => {
      going.current = false;
      onPick?.(id);
    });
  };
  return (
    <div className={`fo ${done ? "is-done" : ""} ${small ? "is-small" : ""} ${blank ? "is-blank" : ""}`} role="group" aria-label={zh ? "四个歌名" : "Four titles"}>
      {(blank && !choices.length ? BLANK : choices).map((c, i) => {
        const missed = tried.includes(c.id) && c.id !== right;
        const is = done && c.id === right ? "is-right" : missed || (done && mine === c.id) ? "is-wrong" : mine === c.id ? "is-mine" : done ? "is-off" : "";
        const said = say(c.id, c.t);
        const by = under(said, zh ? c.a : c.ae);
        const long = [...said.t].reduce((n, ch) => n + (/[⺀-鿿가-힯぀-ヿ]/.test(ch) ? 2 : 1), 0) > 24;
        return blank ? (
          <span key={i} className="fo-one" style={{ ["--hue" as string]: HUES[i], ["--n" as string]: i } as CSSProperties} aria-hidden="true">
            <span className="fo-letter">{LETTERS[i]}</span>
          </span>
        ) : (
          <button key={c.id} type="button" className={`fo-one ${is}`} style={{ ["--hue" as string]: HUES[i], ["--n" as string]: i } as CSSProperties} disabled={disabled || done || missed || mine !== null} aria-pressed={mine === c.id || undefined} onClick={() => tap(c.id)}>
            <span className="fo-letter" aria-hidden="true">
              {is === "is-right" ? <Check size={20} strokeWidth={3.4} /> : is === "is-wrong" ? <X size={20} strokeWidth={3.4} /> : LETTERS[i]}
            </span>
            <span className="fo-words">
              <strong className={long ? "is-long" : ""}>{said.t}</strong>
              {by && <small>{by}</small>}
            </span>
            {is === "is-right" && <span className="ui-visually-hidden">{zh ? "对了" : "Right"}</span>}
            {is === "is-wrong" && <span className="ui-visually-hidden">{zh ? "不是这首" : "Not this one"}</span>}
            {/* (a label with a switch is something to press too, whatever its button says: Table's `lifting`) */}
            {!disabled && <Tick />}
          </button>
        );
      })}
    </div>
  );
}
