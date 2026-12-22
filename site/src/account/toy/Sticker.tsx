import { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "../../i18n";
import { reduced } from "../../lib/motion";
import { sfx } from "../../lib/sfx";
import { glOf } from "../../party/dj/robot3d";
import type { MoveId, Toy } from "../../shared/toy";
import { MOVE } from "./moves";
import "../../styles/toy.css";

const chip = () => (import.meta.env.DEV && (window as unknown as { __toyChip?: boolean }).__toyChip ? "chip" : glOf());

// (the stage they come alive on, once one has)
let theatre: typeof import("./theatre") | null = null;
/** leaving the chat: whatever is playing stops */
export const curtain = () => theatre?.dark();

/** what a move is called, for whoever can't see it */
export const moveName = (m: MoveId, lang: Lang) => MOVE[m][lang];

/**
 * A toy doing something, in a chat. It stands still as a picture until it's tapped (or has just come:
 * `fresh`); then it's the real thing, once through. No 3D here: the move's name, in words.
 */
export function Sticker({ toy, move, lang, fresh }: { toy: Toy; move: MoveId; lang: Lang; fresh?: boolean }) {
  const box = useRef<HTMLButtonElement>(null);
  const pic = useRef<HTMLSpanElement>(null);
  const [is, setIs] = useState<"waiting" | "here" | "live" | "none">("waiting");
  const name = moveName(move, lang);

  const play = useCallback(() => {
    if (!box.current || reduced() || chip() === "none") return;
    const host = box.current;
    void import("./theatre").then((t) => {
      theatre = t;
      if (host.isConnected) void t.perform(host, toy, move, chip() === "software", () => setIs("live"), () => setIs("here"));
    }, () => {});
  }, [toy, move]);

  // its picture, when it's about to be seen
  useEffect(() => {
    if (chip() === "none") return setIs("none");
    let off = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        void import("./studio")
          .then((s) => s.stillOf(toy, move))
          .then(
            (c) => {
              if (off) return;
              // (the same picture may be in the chat more than once)
              const mine = document.createElement("canvas");
              mine.width = c.width;
              mine.height = c.height;
              mine.getContext("2d")!.drawImage(c, 0, 0);
              pic.current?.replaceChildren(mine);
              setIs((x) => (x === "live" ? x : "here"));
            },
            () => !off && setIs("none"),
          );
      },
      { rootMargin: "300px" },
    );
    io.observe(box.current!);
    return () => {
      off = true;
      io.disconnect();
    };
  }, [toy, move]);

  const first = useRef(fresh);
  useEffect(() => {
    if (first.current && is === "here") {
      first.current = false;
      play();
    }
  }, [is, play]);

  if (is === "none") return <span className="sticker-words">{name}</span>;
  return (
    <button ref={box} type="button" className={`sticker is-${is}`} aria-label={lang === "zh" ? `公仔：${name}，点一下再看一遍` : `Mini: ${name}. Tap to see it again`} onClick={() => (sfx.pop(), play())}>
      <span ref={pic} className="sticker-pic" aria-hidden="true" />
    </button>
  );
}
