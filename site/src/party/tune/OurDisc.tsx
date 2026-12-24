import type { ReactNode, RefObject } from "react";
import { REC } from "../../data/records";
import type { SeatView, TuneView } from "../../shared/protocol";
import type { Look } from "./looks";
import { ScoreDisc, type Cut } from "./ScoreDisc";
import "./gather.css";

/** everyone's stretch of the record so far, in their colours, and the places still empty */
export function cutsFrom(colors: (string | undefined)[], all: number): Cut[] {
  return Array.from({ length: Math.max(all, colors.length) }, (_, i) => (colors[i] ? { pts: 3, colors: [colors[i]!] } : { pts: 0, colors: [] }));
}
/** the same at a table of phones: whose songs are in, in seat order */
export const cutsOfTable = (people: SeatView[], looks: Map<string, Look>, o: NonNullable<TuneView["ours"]>) =>
  cutsFrom(
    people.flatMap((s) => Array.from({ length: o.count[s.id] ?? 0 }, () => looks.get(s.id)?.color)),
    people.length * o.each,
  );

/** 一人一首: the record they're making, a stretch of its groove for every song that has gone in. */
export function OurDisc({ cuts, n, of, zh, discRef, children }: { cuts: Cut[]; n: number; of: number; zh: boolean; discRef?: RefObject<HTMLDivElement | null>; children?: ReactNode }) {
  return (
    <div className="ga-disc" ref={discRef}>
      <ScoreDisc cuts={cuts} gel={REC.ours.gel} deep={REC.ours.deep}>
        <strong className="tabular">{n}</strong>
        <small className="tabular">{zh ? `共 ${of} 首` : `of ${of}`}</small>
      </ScoreDisc>
      {children}
    </div>
  );
}
