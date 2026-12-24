import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { T } from "../../i18n";
import { reduced } from "../../lib/motion";
import { feelOn, type Feel } from "../../lib/tick";
import { paperRgb, type PaperColor } from "./art";
import { BUZZ, buzz, paper as sound } from "./feel";
import { markerReady } from "./paper/marker";
import { Pad } from "./paper/pad";

/** how far the sheet comes up while it's held: the whole word is seen under it, and the roll of it still over the top */
const UP = 0.68;
/** looked at for this long, it has been seen */
const SEEN_MS = 260;

/**
 * The word on somebody else's forehead, under a sheet of paper: held, the sheet comes up; let go, it falls back.
 * So a phone that changes hands never shows a word by itself.
 */
export function Peek({ word, of, paper, zh, onSeen }: { word: T; /** whose word it is */ of: string; paper: PaperColor; zh: boolean; onSeen: () => void }) {
  const root = useRef<HTMLButtonElement>(null);
  const holder = useRef<HTMLSpanElement>(null);
  const pad = useRef<Pad | null>(null);
  const [open, setOpen] = useState(false);
  const seen = useRef(onSeen);
  seen.current = onSeen;
  const text = JSON.stringify(word);

  useLayoutEffect(() => {
    const at = holder.current;
    if (!at) return;
    const canvas = document.createElement("canvas");
    at.append(canvas);
    const p = new Pad(canvas, paperRgb(paper), reduced(), /[?&]paper=flat\b/.test(location.href));
    pad.current = p;
    const measure = () => at.clientWidth && p.size(at.clientWidth, at.clientHeight, 0, zh);
    measure();
    p.deal([{ k: "peek", big: zh ? `${of}头上是什么` : `What is ${of}?`, small: zh ? "按住看，松手就盖上" : "Hold to look, let go to cover" }, { k: "word", t: JSON.parse(text) as T }]);
    const ro = new ResizeObserver(measure);
    ro.observe(at);
    let live = true;
    void markerReady().then(() => live && p.rewrite());
    return () => {
      live = false;
      ro.disconnect();
      pad.current = null;
      p.end();
      canvas.remove();
    };
  }, [paper, of, zh, text]);

  // an iPhone's finger feels the sheet come up and lie down (lib/tick)
  const feel = useRef<Feel | null>(null);
  useEffect(() => {
    const it = (feel.current = root.current && feelOn(root.current));
    it?.mode("drag");
    return () => it?.stop();
  }, []);

  const lift = () => {
    if (open) return;
    setOpen(true);
    pad.current?.hold("up", UP);
    sound.flip();
    buzz(BUZZ.notch);
    feel.current?.tick(1);
  };
  const cover = () => {
    if (!open) return;
    setOpen(false);
    pad.current?.hold("up", 0);
    sound.stick();
    buzz(BUZZ.tick);
    feel.current?.tick(1);
  };
  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => seen.current(), SEEN_MS);
    // (whatever takes the phone away covers it: a call, another app)
    const away = () => document.visibilityState === "hidden" && cover();
    document.addEventListener("visibilitychange", away);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("visibilitychange", away);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <button
      type="button"
      className={`pi-peek-pad ${open ? "is-open" : ""}`}
      ref={root}
      aria-label={zh ? `按住，看${of}头上是什么` : `Hold to see what ${of} is`}
      onPointerDown={(e) => {
        if (!e.isPrimary) return;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* it goes on without */
        }
        lift();
      }}
      onPointerUp={cover}
      onPointerCancel={cover}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== " " && e.key !== "Enter") return;
        e.preventDefault();
        lift();
      }}
      onKeyUp={(e) => (e.key === " " || e.key === "Enter") && cover()}
      onBlur={cover}
    >
      <span className="pi-peek-sheet" ref={holder} aria-hidden="true" />
      <span className="ui-visually-hidden" role="status">
        {open ? `${zh ? word.zh : word.en}` : ""}
      </span>
    </button>
  );
}
