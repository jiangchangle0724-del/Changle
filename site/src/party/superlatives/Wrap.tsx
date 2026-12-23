import { Camera } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { Tick } from "../../lib/tick";
import { GAME_BY_ID } from "../../games/registry";
import { Art } from "../../ui/Art";

/**
 * 收场: the photograph before the last award, for a table that has had enough (Steve, 2026-12-23). It is wherever
 * such a table would look: beside the button that goes on (`onward`), in the sheet behind 换题库 and ⋯ (`WrapRow`),
 * and in the one that comes up on the way out (`Parting`): whoever left there used to leave without the picture.
 */

type Button = (label: ReactNode, run: () => void, o?: { off?: boolean; ghost?: boolean; cls?: string }) => ReactNode;
type Onward = {
  btn: Button;
  zh: boolean;
  /** 收场 has been tapped: which is it to be? */
  sure: boolean;
  ask: () => void;
  /** the button that goes on: its words, what it does, and whether it still has to wait */
  go: ReactNode;
  next: () => void;
  off?: boolean;
  /** what going on is called once 收场 has asked (接着玩) */
  stay?: ReactNode;
  wrap: () => void;
  /** envelopes everybody has voted on, still to be opened: they are, for the photograph */
  sealed?: number;
  /** the host's other button here */
  before?: ReactNode;
};

/**
 * The foot between two awards: 收场, and the button that goes on. A thumb at a party is quick, so the first tap only
 * asks, and whoever hit it by mistake goes on from there: the answer that does no harm comes up under that thumb
 * (and, the buttons being the same two, under the keyboard's focus).
 */
export function onward({ btn, zh, sure, ask, go, next, off, stay, wrap, sealed = 0, before }: Onward): ReactNode {
  const camera = <Camera size={18} aria-hidden="true" />;
  return (
    <>
      {sure ? null : before}
      {sure
        ? btn(stay ?? (zh ? "接着玩" : "Keep going"), next, { ghost: true, off, cls: "aw-sure" })
        : btn(
            <>
              {camera} {zh ? "收场" : "Wrap up"}
            </>,
            ask,
            { ghost: true, cls: "aw-wrap" },
          )}
      {sure
        ? btn(
            <>
              {camera} {sealed ? (zh ? "全拆了，拍合照" : "Open all, then photo") : zh ? "拍大合照" : "Group photo"}
            </>,
            wrap,
            { cls: "aw-sure is-photo" },
          )
        : btn(go, next, { off })}
    </>
  );
}

/** How far the night is, for whoever is about to end it. */
const soFar = (zh: boolean, given: number, left: number, sealed: number) =>
  sealed
    ? zh
      ? `还有 ${sealed} 个信封没拆，会一起拆开`
      : `${sealed} envelope${sealed > 1 ? "s" : ""} still sealed: opened for the photo`
    : zh
      ? `颁了 ${given} 个奖，还有 ${left} 个没颁`
      : `${given} award${given > 1 ? "s" : ""} given, ${left} to go`;

export type Wrapping = { given: number; left: number; sealed?: number; go: () => void };

/** At the end of the sheet with the packs and the way to play: reached from anywhere in the night. */
export function WrapRow({ zh, given, left, sealed = 0, go }: Wrapping & { zh: boolean }) {
  return (
    <div className="aw-wrap-row">
      <button type="button" className="btn btn-ghost btn-block" onClick={go}>
        <Camera size={18} aria-hidden="true" />
        {zh ? "收场，拍大合照" : "Wrap up with the photo"}
        <Tick />
      </button>
      <p className="set-note">{soFar(zh, given, left, sealed)}</p>
    </div>
  );
}

/** On the way out in the middle of the night: the picture everybody would have gone home with. */
export function Parting({ zh, given, left, sealed = 0, go }: Wrapping & { zh: boolean }) {
  return (
    <div className="aw-parting" style={{ "--gel": GAME_BY_ID.superlatives.gel } as CSSProperties}>
      <Art name="superlatives" />
      <p>
        <strong>{zh ? "还没拍大合照" : "No group photo yet"}</strong>
        <small>{soFar(zh, given, left, sealed)}</small>
      </p>
      <button type="button" className="btn btn-primary" onClick={go}>
        <Camera size={18} aria-hidden="true" />
        {zh ? "拍了再走" : "Take it first"}
        <Tick />
      </button>
    </div>
  );
}
