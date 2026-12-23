import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { T } from "../../i18n";
import { usePenaltyText, useStore } from "../../store";
import type { RuleFrame } from "./frames";
import { Piece, Players } from "./kit";
import "./rules.css";

/** How long each frame shows while the strip steps by itself (once, 1 → 3). */
export const STEP_MS = 2600;

const words = {
  how: { zh: "怎么玩", en: "How to play" },
  step: { zh: "第 {n} 步，共 3 步", en: "Step {n} of 3" },
} satisfies Record<string, T>;

/** Whether a picture can be shown at once: the page has it already (a shared card's own first picture: scripts/cards.ts, where it always can). */
function cached(src: string) {
  if (typeof Image === "undefined") return true;
  const img = new Image();
  img.src = src;
  return img.complete;
}

/** 看图就会: a game's rules as three pictures with a short line each. */
export function RuleStrip({ id, frames, gel }: { id: string; frames: readonly [RuleFrame, RuleFrame, RuleFrame]; gel: string }) {
  const { tr, family } = useStore();
  const { isCustom } = usePenaltyText();
  const still = useRef(typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches).current;
  const [at, setAt] = useState(0);
  const [dir, setDir] = useState(1);
  const [auto, setAuto] = useState(!still);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  // a card that opens (or changes game) starts at frame 1 and steps again
  useEffect(() => {
    setAt(0);
    setDir(1);
    setAuto(!still);
  }, [id, still]);

  useEffect(() => {
    if (!auto) return;
    if (at >= 2) {
      setAuto(false);
      return;
    }
    let timer = 0;
    const arm = () => {
      clearTimeout(timer);
      if (document.visibilityState === "visible")
        timer = window.setTimeout(() => {
          setDir(1);
          setAt((n) => Math.min(n + 1, 2));
        }, STEP_MS);
    };
    arm();
    document.addEventListener("visibilitychange", arm);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", arm);
    };
  }, [auto, at]);

  const take = (n: number, d: number) => {
    setAuto(false);
    setDir(d);
    setAt((n + 3) % 3);
  };

  const shown = (f: RuleFrame) => {
    const dry = (family && f.family) || (isCustom && f.custom);
    return dry ? { say: dry.say, scene: dry.scene ?? f.scene, photo: dry.photo ?? f.photo } : f;
  };
  const { scene, photo: shot } = shown(frames[at]);
  // the first frame is there with the card; only from the first step on does one come in
  const stepped = useRef(false);
  if (at) stepped.current = true;

  // photographs of the game: all three are asked for as the card opens, so a step seldom waits for one
  const [here, setHere] = useState<readonly string[]>(() => frames.flatMap((f) => shown(f).photo ?? []).map(tr).filter(cached));
  useEffect(() => {
    let open = true;
    for (const { photo } of frames.map(shown)) {
      if (!photo) continue;
      const src = tr(photo);
      const img = new Image();
      img.onload = () => open && setHere((all) => (all.includes(src) ? all : [...all, src]));
      img.src = src;
    }
    return () => {
      open = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frames, isCustom, family, tr]);
  const asked = shot && tr(shot);
  const photo = asked && here.includes(asked) ? asked : undefined;
  // a frame that came on before its photograph shows its drawing, and keeps it under the photograph
  // while that fades in
  const early = useRef<{ at: number; id: string; yes: boolean }>({ at: -1, id: "", yes: false });
  if (early.current.at !== at || early.current.id !== id) early.current = { at, id, yes: !photo };
  const drawn = !photo || early.current.yes;

  return (
    <section className={stepped.current ? "rule-strip" : "rule-strip is-first"} aria-label={tr(words.how)} style={{ ["--gel" as string]: gel }}>
      <div
        className="rs-stage"
        aria-hidden="true"
        onPointerDown={(e) => {
          swipe.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const from = swipe.current;
          swipe.current = null;
          if (!from) return;
          const dx = e.clientX - from.x;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - from.y)) {
            swiped.current = true;
            take(at + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
          }
        }}
        onClick={() => {
          if (swiped.current) swiped.current = false;
          else take(at + 1, 1);
        }}
      >
        <div
          key={at}
          className={`rs-scene${scene.players && drawn ? " has-players" : ""}`}
          style={{ "--rs-from": dir < 0 ? "calc(-1 * var(--space-3))" : "var(--space-3)" } as CSSProperties}
        >
          {drawn && (
            <>
              {scene.left && (
                <span className="rs-slot rs-left">
                  <Piece actor={scene.left} />
                </span>
              )}
              {scene.center && (
                <span className="rs-slot rs-center">
                  <Piece actor={scene.center} />
                </span>
              )}
              {scene.right && (
                <span className="rs-slot rs-right">
                  <Piece actor={scene.right} />
                </span>
              )}
              {scene.players && <Players n={scene.players} />}
            </>
          )}
          {photo && <img className={drawn ? "rs-photo is-late" : "rs-photo"} src={photo} alt="" width={1080} height={454} decoding="sync" draggable={false} />}
        </div>
      </div>
      {/* all three captions share one cell, so the strip is as tall as the longest and never jumps */}
      <div className="rs-says" aria-hidden="true">
        {frames.map((f, i) => (
          <p key={i} className={i === at ? "rs-say is-on" : "rs-say"}>
            {tr(shown(f).say)}
          </p>
        ))}
      </div>
      <ol className="ui-visually-hidden">
        {frames.map((f, i) => (
          <li key={i}>{tr(shown(f).say)}</li>
        ))}
      </ol>
      <div className="rs-steps">
        {frames.map((_, i) => (
          <button
            key={i}
            type="button"
            className="rs-step"
            aria-label={tr(words.step).replace("{n}", String(i + 1))}
            aria-current={i === at ? "step" : undefined}
            onClick={() => take(i, i < at ? -1 : 1)}
          >
            <span />
          </button>
        ))}
      </div>
    </section>
  );
}
