import { memo, useLayoutEffect, useRef, type CSSProperties } from "react";
import { AV_COLORS } from "../../account/Avatar";
import { UC_ART, type Member } from "./cast";
import type { Parts, Pose, StageEngine } from "./engine";
import { Face, type FaceName } from "./Face";

/** How someone is at the moment: everything but where they stand, which is the engine's. */
export type Look = {
  face?: FaceName;
  pose?: Pose;
  /** their side is known: an undercover puts on the hat and mask, a blank loses its face; whoever wrote the words has the wig */
  role?: "uc" | "civ" | "blank" | "judge" | null;
  /** voted out: behind bars */
  out?: boolean;
  /** a word or a number over the head: votes, ready, a mark of your own */
  badge?: { text: string; tone?: "vote" | "ok" | "doubt" | "plain" } | null;
  /** a line under the name */
  tag?: string | null;
  tone?: "uc" | "civ" | "blank" | "judge" | null;
  /** no name under them */
  nameless?: boolean;
};

const img = (path: string, className: string) => <img key={path} className={className} src={`${UC_ART}/${path}.webp`} alt="" draggable={false} decoding="async" />;

export const Puppet = memo(function Puppet({
  who,
  look,
  engine,
  onTap,
  tapLabel,
  index,
}: {
  who: Member;
  look: Look;
  engine: StageEngine;
  /** a tap on them; without it they're only a picture */
  onTap?: (id: string) => void;
  /** what a tap does, for a screen reader: their name goes in front */
  tapLabel?: string;
  index: number;
}) {
  const root = useRef<HTMLDivElement>(null);
  const fig = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLImageElement>(null);
  const right = useRef<HTMLImageElement>(null);
  const dim = useRef<HTMLImageElement>(null);
  const eyes = useRef<SVGGElement>(null);
  const name = useRef<HTMLSpanElement>(null);
  const shadow = useRef<HTMLSpanElement>(null);
  const { id, color, hat } = who;

  useLayoutEffect(() => {
    engine.bind(id, { root: root.current!, fig: fig.current!, left: left.current!, right: right.current!, dim: dim.current!, eyes: eyes.current, name: name.current!, shadow: shadow.current! } satisfies Parts);
    return () => engine.bind(id, null);
  }, [engine, id]);
  useLayoutEffect(() => engine.pose(id, look.pose ?? "rest"), [engine, id, look.pose]);

  const uc = look.role === "uc";
  const blank = look.role === "blank";
  const face: FaceName = blank ? "blank" : (look.face ?? "calm");
  const style = { "--c": AV_COLORS[color], "--i": index } as CSSProperties;
  return (
    <div ref={root} className="uc-p" data-id={id} data-out={look.out || undefined} data-role={look.role ?? undefined} data-pose={look.pose ?? "rest"} style={style}>
      <span ref={shadow} className="uc-p-shadow" />
      <div ref={fig} className="uc-p-fig">
        <div className="uc-p-idle">
          <div className="uc-p-skin">
            {look.out && img("wear/cage-back", "uc-wear uc-cage")}
            <img ref={left} className="uc-arm is-left" src={`${UC_ART}/arm/${color}.webp`} alt="" draggable={false} decoding="async" />
            <img ref={right} className="uc-arm is-right" src={`${UC_ART}/arm/${color}.webp`} alt="" draggable={false} decoding="async" />
            {img(`skin/${color}-lit`, "uc-body")}
            <img ref={dim} className="uc-body" src={`${UC_ART}/skin/${color}-dim.webp`} alt="" draggable={false} decoding="async" />
            {uc && img("wear/mask", "uc-wear uc-put-on")}
          </div>
          <Face face={face} eyes={eyes} />
          <div className="uc-p-skin">
            {uc ? img("wear/fedora", "uc-wear uc-put-on") : look.role === "judge" ? img("wear/wig", "uc-wear uc-put-on") : hat && !blank ? img(`wear/${hat}`, "uc-wear uc-hat") : null}
            {look.out && img("wear/cage-front", "uc-wear uc-cage")}
          </div>
        </div>
      </div>
      {onTap && <button type="button" className="uc-p-hit" data-copy-off onClick={() => onTap(id)} aria-label={tapLabel ? `${who.name}, ${tapLabel}` : who.name} />}
      {look.badge && (
        <span className={`uc-p-badge is-${look.badge.tone ?? "plain"}`} key={look.badge.text}>
          {look.badge.text}
        </span>
      )}
      <span ref={name} className={`uc-p-name${look.nameless ? " is-none" : ""}`}>
        <b>{who.name}</b>
        {look.tag && <small data-tone={look.tone ?? undefined}>{look.tag}</small>}
      </span>
    </div>
  );
});
