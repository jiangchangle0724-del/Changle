import { useEffect, useRef, useState } from "react";
import { haptic } from "../../lib/sfx";
import { afterTap, Tick } from "../../lib/tick";
import { REACTIONS, type SeatView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Art } from "../../ui/Art";
import { warmLoud } from "../loud/door";
import { useMay } from "../may";
import { useReactionLabel } from "../reactions";
import { useRoom } from "../RoomContext";
import { Sitter } from "./Sitter";

/** Things to shout across the table: yourself in the corner; tap it and they line up beside it, and stay while you use them. Above them, 放烟花 (`onFire`) and 闹一闹 (`onLoud`). */
export function Emotes({ seat, onFire, onLoud }: { seat: SeatView; onFire?: () => void; onLoud?: () => void }) {
  const { act } = useRoom();
  const { lang } = useStore();
  const label = useReactionLabel();
  const { quiet } = useMay();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [used, setUsed] = useState(0);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    const id = window.setTimeout(() => setOpen(false), 7000);
    return () => {
      document.removeEventListener("pointerdown", away);
      window.clearTimeout(id);
    };
  }, [open, used]);
  return (
    <div className="emotes" data-open={open || undefined} data-quiet={quiet || undefined} ref={box}>
      <div className="emotes-row" role="group" aria-label={lang === "zh" ? "喊一声" : "Shout"} inert={!open}>
        {REACTIONS.map((r, i) => (
          <button
            key={r}
            type="button"
            className={`emote emote-${r}`}
            aria-disabled={quiet || undefined}
            style={{ ["--i" as string]: REACTIONS.length - i }}
            onClick={() => {
              act({ a: "react", r });
              haptic(8);
              setUsed((n) => n + 1);
            }}
          >
            {label(r)}
            <Tick />
          </button>
        ))}
        {onFire && (
          <button
            type="button"
            className="emote emote-fire"
            style={{ ["--i" as string]: REACTIONS.length + 1 }}
            onClick={() => {
              haptic(8);
              afterTap(() => {
                setOpen(false);
                onFire();
              });
            }}
          >
            <Art name="rocket" />
            {lang === "zh" ? "庆祝" : "Celebrate"}
            <Tick />
          </button>
        )}
        {onLoud && (
          <button
            type="button"
            className="emote emote-fire emote-loud"
            style={{ ["--i" as string]: REACTIONS.length + 2 }}
            onPointerDown={warmLoud}
            onClick={() => {
              haptic(8);
              afterTap(() => {
                setOpen(false);
                onLoud();
              });
            }}
          >
            <Art name="megaphone" />
            {lang === "zh" ? "闹一闹" : "Make some noise"}
            <Tick />
          </button>
        )}
      </div>
      <button type="button" className="corner-btn emotes-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Sitter seat={seat} mood={open ? "happy" : "idle"} />
        <span>{lang === "zh" ? "喊一声" : "Shout"}</span>
        <Tick />
      </button>
    </div>
  );
}
