import { useLayoutEffect, useRef, useState } from "react";
import { reduced } from "../../../lib/anim";
import { paperRgb, type PaperColor } from "../art";
import type { Turn } from "../head";
import type { Face } from "./faces";
import { markerReady } from "./marker";
import { Pad } from "./pad";

/** Paper drawn by the graphics chip where there is one (and `?paper=flat` for the tests, and to compare). */
const plainPaper = () => typeof location !== "undefined" && /[?&]paper=flat\b/.test(location.href);

/**
 * A pad as big as the screen, for a phone on a forehead: how big the stage is, which way it is turned so the words
 * read upright, and the pad on it. `root` is the whole screen, `band` what the pad is bound with, `holder` where its
 * canvas goes.
 */
export function usePadStage({ paper, zh, faces, step }: { paper: PaperColor; zh: boolean; /** what the sheets say, the top one first */ faces: Face[]; /** (the band is another height at another step) */ step: string }) {
  const root = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const band = useRef<HTMLDivElement>(null);
  const pad = useRef<Pad | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [held, setHeld] = useState<Turn>(0);
  // the page is wide: the browser has turned it with the phone already
  const turn: Turn = box.w > box.h ? 0 : held;
  const side = turn === 90 || turn === -90;
  const [w, h] = side ? [box.h, box.w] : [box.w, box.h];

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // the pad lives as long as the stage, on a canvas of its own (a canvas can't be used again once let go)
  useLayoutEffect(() => {
    const at = holder.current;
    if (!at) return;
    const canvas = document.createElement("canvas");
    at.append(canvas);
    const p = new Pad(canvas, paperRgb(paper), reduced(), plainPaper());
    pad.current = p;
    let live = true;
    void markerReady().then(() => live && p.rewrite());
    return () => {
      live = false;
      pad.current = null;
      p.end();
      canvas.remove();
    };
  }, [paper]);

  useLayoutEffect(() => {
    if (w && band.current) pad.current?.size(w, h, band.current.offsetHeight, zh);
  }, [w, h, zh, paper, step]);
  const says = JSON.stringify(faces);
  useLayoutEffect(() => {
    pad.current?.deal(JSON.parse(says) as Face[]);
  }, [says, paper]);

  return { root, holder, band, pad, turn, setHeld, w, h };
}
