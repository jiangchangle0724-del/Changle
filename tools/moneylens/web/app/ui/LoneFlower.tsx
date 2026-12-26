// One flower by itself, for the eye only: what was just imported (Import.tsx), and the lines of a sort (Sort.tsx).
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { stage, type Stage } from "./bloomstage";
import { inksOf } from "./petals";
import { onStage } from "./stagecraft";

/** `petals`: from the outside in, the category of each (null, not filed). One that changes takes its colour before the eyes. `without`: what is there where flowers cannot be drawn. */
export function LoneFlower({ petals, class: name, without = null }: { petals: readonly (string | null)[]; class: string; without?: ComponentChildren }) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<Stage | null>(null);
  const ink = useRef<ReturnType<typeof inksOf>>();
  const [flat, setFlat] = useState(false);
  const now = useRef(petals);
  now.current = petals;
  const plant = (): void => scene.current?.plant([{ tall: 1, look: { petals: now.current.map((category) => ({ ink: ink.current!(category), group: 0 })), seeds: 0 } }], 0);
  useLayoutEffect(() => {
    ink.current = inksOf(host.current!);
    const off = onStage(host.current!, (canvas) => {
      scene.current = stage(canvas, { grown: false, bed: null, tapped: () => {}, over: () => {}, failed: () => setFlat(true) });
      if (scene.current) plant(); else setFlat(true);
      return scene.current;
    });
    return () => { off(); scene.current = null; };
  }, []);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false; else plant();
  }, [petals.join()]);
  return flat ? <>{without}</> : <div class={name} ref={host} aria-hidden="true" />;
}
