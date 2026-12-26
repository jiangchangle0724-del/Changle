import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { clearConfetti } from "../../../lib/confetti";
import { holdBackground, seasonBed, startGroove, type GrooveId } from "../../../lib/music";
import type { PunchView } from "../../../shared/protocol";
import { perfAt } from "../../sensors";
import "../../../styles/show.css";
import { Backstage } from "./Backstage";
import { Duel } from "./Duel";
import { Ending } from "./Ending";
import { Final } from "./Final";
import { useBox } from "./fit";
import { Race } from "./Race";
import { useShowPictures, type StageProps, type Tx } from "./pieces";
import { useVoice } from "./voice";

export type { StageProps, Who } from "./pieces";

/**
 * Punchline as a show. One component draws every moment of the game (the round's title, who is still
 * writing, each head-to-head, the final, the scores, the prizes) across a TV or on a phone, from the
 * same pieces. Every animation counts from the room's phase clock, so all screens in the room land on
 * the same beat, and a screen that joins halfway jumps to the right moment.
 */
export function Stage(p: StageProps) {
  const { v, mode, lang, sound } = p;
  const tx: Tx = (zh, en) => (lang === "zh" ? zh : en);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useBox(root, mode === "phone", [v.phase]);
  useShowPictures(lang);
  useShowMusic(v, sound, p.now);
  useVoice(v, !!p.voice, lang);
  // the show brings its own soundtrack: the lounge music waits outside
  useEffect(() => (sound ? holdBackground() : undefined), [sound]);
  useEffect(() => () => clearConfetti(canvas.current), []);
  // between the answers the room is dark again (Duel and Final say when it is lit)
  useLayoutEffect(() => {
    if (v.phase === "write" || v.phase === "scores" || v.phase === "end") root.current?.setAttribute("data-lit", "0");
  }, [v.phase]);
  const m = v.match;

  let scene: ReactNode = null;
  if (!box.ready) scene = null;
  else if (m && (v.phase === "present" || v.phase === "vote" || v.phase === "result"))
    scene = m.final ? <Final key={`f${v.round}`} {...p} m={m} tx={tx} box={box} canvas={canvas} /> : <Duel key={`m${v.round}-${m.k}`} {...p} m={m} tx={tx} box={box} canvas={canvas} />;
  else if (v.phase === "write") scene = <Backstage key={`w${v.round}`} {...p} tx={tx} box={box} />;
  else if (v.phase === "scores") scene = <Race key={`s${v.round}`} {...p} tx={tx} box={box} />;
  else if (v.phase === "end") scene = <Ending key="end" {...p} tx={tx} box={box} canvas={canvas} />;

  return (
    <div className={`pn-stage is-${mode}`} data-phase={v.phase} ref={root} style={{ ["--head" as string]: `${box.top}px` } as React.CSSProperties}>
      <div className="pn-room" aria-hidden="true" />
      {scene}
      <canvas className="pn-confetti" ref={canvas} aria-hidden="true" />
    </div>
  );
}

function useShowMusic(v: PunchView, on: boolean, now: () => number) {
  const want: GrooveId | null = !on ? null : v.phase === "write" ? "lounge" : v.phase === "scores" ? "funk" : v.phase === "end" ? "disco" : null;
  const key = want ? `${want}:${v.round}:${v.phaseAt}` : "";
  useEffect(() => {
    if (!want) return;
    // (in a season with songs of its own, those: the same as on every other screen in the room)
    const bed = seasonBed(now());
    if (bed) return bed;
    // every screen in the room starts on the same downbeat
    const h = startGroove(want, { startPerf: perfAt(v.phaseAt, now()), volume: want === "lounge" ? 0.65 : 0.8 });
    return () => h?.stop(0.8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
