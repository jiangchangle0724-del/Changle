import { useEffect, useLayoutEffect, useRef, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { Delete } from "lucide-react";
import { Tick } from "../../lib/tick";
import type { Key } from "./keys";
import { say, type Lang } from "./words";

/** A buzz under the finger, on phones that have one (an iPhone's buttons have a `<Tick />` in them instead: lib/tick.tsx). */
export function buzz(pattern: number | number[] = 8) {
  try {
    if ("vibrate" in navigator && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(pattern);
  } catch {
    /* no haptics on this device */
  }
}

/** Buttons act as the finger lands, not as it leaves: two thumbs can type as fast as they like. A click
 *  still works by itself, for a keyboard or a screen reader; one that follows a finger is the same press. */
function usePress(act: (key: string) => void) {
  const by = useRef(0);
  const hold = useRef(0);
  const run = useRef(act);
  run.current = act;
  const lift = (el: HTMLElement) => {
    window.clearTimeout(hold.current);
    // a quick tap is still seen
    window.setTimeout(() => delete el.dataset.down, 90);
  };
  useEffect(() => () => window.clearTimeout(hold.current), []);
  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      const el = (e.target as Element).closest<HTMLElement>("[data-key]");
      if (!el || e.button > 0) return;
      by.current = Date.now();
      el.dataset.down = "";
      buzz(6);
      run.current(el.dataset.key!);
      window.clearTimeout(hold.current);
      if (el.dataset.key === "back")
        hold.current = window.setTimeout(() => {
          buzz([10, 30, 10]);
          run.current("clear");
        }, 480);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const el = (e.target as Element).closest<HTMLElement>("[data-key]");
      if (el) lift(el);
      else window.clearTimeout(hold.current);
    },
    onPointerOut: (e: PointerEvent<HTMLElement>) => {
      const el = (e.target as Element).closest<HTMLElement>("[data-key]");
      if (el && !el.contains(e.relatedTarget as Node | null)) lift(el);
    },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => {
      const el = (e.target as Element).closest<HTMLElement>("[data-key]");
      if (el) lift(el);
    },
    onClick(e: MouseEvent<HTMLElement>) {
      const el = (e.target as Element).closest<HTMLElement>("[data-key]");
      if (el && Date.now() - by.current > 900) run.current(el.dataset.key!);
    },
    // a long press on a number is a slow press, not a menu
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
  };
}

/** `more`: what a screen reader says after the label ("US$ USD", US dollar). */
export type Chip = { id: string; label: string; more?: string };

/** The row of choices above the keys, the picked one in sight. */
export function Chips({ label, options, value, onPick }: { label: string; options: Chip[]; value: string; onPick: (id: string) => void }) {
  const row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = row.current;
    const on = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!box || !on) return;
    const from = on.offsetLeft - box.offsetLeft;
    if (from < box.scrollLeft + 24 || from + on.offsetWidth > box.scrollLeft + box.clientWidth - 24) box.scrollLeft = from - (box.clientWidth - on.offsetWidth) / 2;
  }, [value, options.length]);
  return (
    <div className="pad-chips" role="group" aria-label={label} ref={row}>
      {options.map((o) => (
        <button key={o.id} type="button" className="pad-chip" aria-pressed={o.id === value} onClick={() => (buzz(6), onPick(o.id))}>
          {o.label}
          {o.more && <span className="ui-visually-hidden"> {o.more}</span>}
          <Tick />
        </button>
      ))}
    </div>
  );
}

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

/**
 * The tool's own number keys, big enough to hit while pushing a cart, and out of the way of what they
 * change (a phone's keyboard covers half the screen, and has no × or .99). `strip` is the row above them:
 * the currencies for a price, the units for a size. `last` is the key a size has instead of .99.
 * (`data-copy-off`: held by the site's owner, a key is still a key, not words to edit: account/CopyEditor.tsx)
 */
export function Keypad({ lang, last, strip, side, go, onKey, onGo }: { lang: Lang; last: ".99" | "×"; strip: ReactNode; side: ReactNode; go: string; onKey: (key: Key) => void; onGo: () => void }) {
  const press = usePress((key) => onKey(key as Key));
  return (
    <>
      <div className="pad-strip">{strip}</div>
      <div className="pad-keys" role="group" aria-label={say(lang, "keypad")} {...press}>
        {DIGITS.map((d) => (
          <button key={d} type="button" className="pad-key" data-key={d} data-copy-off style={{ gridArea: `k${d}` }}>
            {d}
            <Tick />
          </button>
        ))}
        <button type="button" className="pad-key is-dot" data-key="." data-copy-off style={{ gridArea: "dot" }} aria-label={say(lang, "point")}>
          .
          <Tick />
        </button>
        <button type="button" className="pad-key" data-key="0" data-copy-off style={{ gridArea: "k0" }}>
          0
          <Tick />
        </button>
        <button type="button" className="pad-key is-small" data-key={last} data-copy-off style={{ gridArea: "last" }} aria-label={say(lang, last === "×" ? "times" : "cents")}>
          {last}
          <Tick />
        </button>
        <button type="button" className="pad-key" data-key="back" data-copy-off style={{ gridArea: "back" }} aria-label={say(lang, "erase")}>
          <Delete aria-hidden="true" />
          <Tick />
        </button>
        {side}
        {/* (this one waits for the finger to lift: what it does moves the keys away from under it) */}
        <button type="button" className="pad-key pad-go" style={{ gridArea: "go" }} onClick={onGo}>
          {go}
          <Tick />
        </button>
      </div>
    </>
  );
}
