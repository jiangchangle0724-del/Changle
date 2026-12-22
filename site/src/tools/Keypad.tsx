import { Delete } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Lang } from "../i18n";
import { haptic, sfx } from "../lib/sfx";
import { keyOf, type Key } from "./sum";

const NAMES: Partial<Record<Key, { zh: string; en: string }>> = {
  back: { zh: "删除", en: "Delete" },
  clear: { zh: "清空", en: "Clear" },
  ".": { zh: "小数点", en: "Point" },
  "+": { zh: "加", en: "Plus" },
  "×": { zh: "乘", en: "Times" },
};

/** Held this long, delete goes on deleting; then this often, then faster (as on 两清's keypad). */
const HOLD = 420;
const AGAIN = 90;

/** (React has no word for a switch: the attribute is put on by hand) */
const asSwitch = (el: HTMLInputElement | null) => el?.setAttribute("switch", "");

/**
 * 汇率's own keypad, always under the thumb: no waiting for the phone's keyboard, and it never
 * covers the answer. A key goes in as the finger comes down, so two thumbs typing fast lose nothing;
 * held, delete goes on deleting. An iPhone gives a page no vibration, but ticks when a finger flips a
 * switch: an unseen one lies over each key and takes the finger (found for 两清, split/parts.tsx), and
 * the key itself is there for a keyboard and a screen reader. A computer's keys work too, whenever no
 * field or sheet has them.
 */
export function Keypad({ keys, lang, onKey, off }: { keys: Key[]; lang: Lang; onKey: (k: Key) => void; off?: Key[] }) {
  const press = useRef(onKey);
  press.current = onKey;
  const again = useRef(0);
  const stop = () => window.clearTimeout(again.current);
  useEffect(() => stop, []);

  useEffect(() => {
    /** a field or a sheet has the keyboard (a key's own unseen switch isn't a field) */
    const taken = (e: Event) => {
      const at = e.target as HTMLElement | null;
      return !!document.querySelector(".sheet") || (!at?.closest(".keypad") && !!at?.closest("input, textarea, select, [contenteditable]"));
    };
    const typed = (e: KeyboardEvent) => {
      if (e.defaultPrevented || taken(e)) return;
      const k = keyOf(e);
      if (!k) return;
      e.preventDefault();
      press.current(k);
    };
    const pasted = (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData("text").replace(/[,，\s]/g, "") ?? "";
      if (taken(e) || !/\d/.test(text)) return;
      press.current("clear");
      for (const c of text.match(/\d+(?:\.\d+)?/)?.[0] ?? "") press.current(c as Key);
    };
    window.addEventListener("keydown", typed);
    window.addEventListener("paste", pasted);
    return () => {
      window.removeEventListener("keydown", typed);
      window.removeEventListener("paste", pasted);
    };
  }, []);

  /** when a finger last came down: a click that follows it is the same press */
  const touched = useRef(-Infinity);
  const go = (k: Key) => {
    haptic(6);
    sfx.tick(0.35);
    press.current(k);
  };
  return (
    // (data-copy-off: held by the site's owner, a key is still a key, not words to edit: account/CopyEditor.tsx)
    <div className="keypad" role="group" aria-label={lang === "zh" ? "数字键盘" : "Keypad"} data-copy-off="">
      {keys.map((k) => {
        const dead = !!off?.includes(k);
        return (
          <span
            key={k}
            className="key-cell"
            onPointerDown={(e) => {
              if (e.button || dead) return;
              touched.current = performance.now();
              go(k);
              if (k !== "back") return;
              stop();
              const more = (n: number) => {
                again.current = window.setTimeout(
                  () => {
                    go(k);
                    more(n + 1);
                  },
                  n === 0 ? HOLD : n < 6 ? AGAIN : AGAIN / 2,
                );
              };
              more(0);
            }}
            onPointerUp={stop}
            onPointerCancel={stop}
            onPointerLeave={stop}
            onContextMenu={(e) => e.preventDefault()}
          >
            {/* (a finger never reaches the key itself: a click on it is a keyboard's or a screen reader's) */}
            <button type="button" className={`key ${/^[\d.]+$/.test(k) ? "key-figure" : "key-sign"}${k === "clear" ? " key-word" : ""}`} data-key={k} aria-label={NAMES[k]?.[lang]} disabled={dead} onClick={() => performance.now() - touched.current > 900 && go(k)}>
              {k === "back" ? <Delete aria-hidden="true" /> : k === "clear" ? NAMES.clear![lang] : k}
            </button>
            <label className="key-tick" aria-hidden="true">
              <input type="checkbox" tabIndex={-1} ref={asSwitch} />
            </label>
          </span>
        );
      })}
    </div>
  );
}
