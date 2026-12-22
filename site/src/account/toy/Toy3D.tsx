import { useEffect, useRef } from "react";
import { reduced } from "../../lib/motion";
import { glOf } from "../../party/dj/robot3d";
import type { Toy } from "../../shared/toy";
import type { ToyStage, Touch, View } from "./stage";

/** The checks' browsers draw in software: they may ask for the whole show anyway. */
const chipOf = () => (import.meta.env.DEV && (window as unknown as { __toyChip?: boolean }).__toyChip ? "chip" : glOf());

/** loading, alive, drawn but standing still (no graphics chip), or not at all */
export type ToyIs = "loading" | "on" | "still" | "none" | "failed";

/**
 * The toy in 3D (stage.ts). three.js and the parts come down only where this is shown. Swiping up and
 * down still scrolls the page; sideways turns the toy.
 */
export function Toy3D({
  toy,
  color,
  view = "full",
  quick,
  head,
  label,
  className,
  onReady,
  onIs,
  onTouch,
}: {
  toy: Toy;
  color: string;
  view?: View;
  /** wear the small version of a part at once, while the full one loads (the maker) */
  quick?: boolean;
  /** room above the picture to jump in (px): the canvas is that much taller than what it frames */
  head?: number;
  label: string;
  className?: string;
  onReady?: (s: ToyStage) => void;
  onIs?: (is: ToyIs) => void;
  onTouch?: (what: Touch) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<ToyStage | null>(null);
  const now = useRef({ toy, color, view, onReady, onIs, onTouch });
  now.current = { toy, color, view, onReady, onIs, onTouch };

  useEffect(() => {
    const c = canvas.current!;
    let dead = false;
    let s: ToyStage | null = null;
    const undo: (() => void)[] = [];
    const say = (is: ToyIs) => !dead && now.current.onIs?.(is);
    say("loading");
    const gl = chipOf();
    if (gl === "none") {
      say("none");
      return;
    }
    void (async () => {
      try {
        const { ToyStage } = await import("./stage");
        if (dead) return;
        const still = reduced();
        s = new ToyStage({ canvas: c, toy: now.current.toy, color: now.current.color, view: now.current.view, quick, head, still, slow: gl === "software", onTouch: (w) => now.current.onTouch?.(w) });
        stage.current = s;
        const live = s;
        // nobody's looking: nothing is drawn
        let seen = true;
        const run = () => (seen && document.visibilityState === "visible" ? live.start() : live.stop());
        const io = new IntersectionObserver(([e]) => ((seen = e.isIntersecting), live.loaded && run()));
        io.observe(c);
        const ro = new ResizeObserver(() => live.resize());
        ro.observe(c);
        document.addEventListener("visibilitychange", run);
        const lost = (e: Event) => {
          e.preventDefault();
          say("failed");
        };
        c.addEventListener("webglcontextlost", lost);
        undo.push(() => (io.disconnect(), ro.disconnect(), document.removeEventListener("visibilitychange", run), c.removeEventListener("webglcontextlost", lost)));
        await live.ready;
        if (dead) return;
        run();
        say(still ? "still" : "on");
        now.current.onReady?.(live);
        // (what was picked while it was on its way)
        void live.dress(now.current.toy);
      } catch (e) {
        console.error("toy", e);
        say("failed");
      }
    })();
    return () => {
      dead = true;
      undo.forEach((f) => f());
      s?.dispose();
      stage.current = null;
    };
    // (one stage for as long as this is shown; what changes goes to it below)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => void stage.current?.dress(toy).catch(() => {}), [toy]);
  useEffect(() => stage.current?.setView(view), [view]);
  useEffect(() => stage.current?.setColor(color), [color]);

  return <canvas ref={canvas} className={`toy-canvas ${className ?? ""}`} role="img" aria-label={label} />;
}
