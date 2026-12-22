/**
 * Somebody in this game, wherever they sit: on one phone a letter on their colour, online their seat's own
 * face. Every piece of the stage takes a `Who`, so the phone, the table's phones and the TV share it all.
 */
import type { CSSProperties, ReactNode } from "react";
import { useMemo } from "react";
import { personColor } from "../../lib/people";
import { useStore } from "../../store";
import { NameFace } from "../common";
import { THING, type Costume } from "./things";

export type Who = { id: string; name: string; color: string; face: (size: number) => ReactNode };

export const nobody = (id: string): Who => ({ id, name: "?", color: personColor(0), face: () => null });

/** Tonight's people on this phone. */
export function usePhonePeople(): (id: string | null | undefined) => Who {
  const { players } = useStore();
  return useMemo(() => {
    const all = new Map<string, Who>(players.map((p, i) => [p.id, { id: p.id, name: p.name, color: personColor(i), face: (size) => <NameFace name={p.name} size={size} /> }]));
    return (id) => all.get(id ?? "") ?? nobody(id ?? "");
  }, [players]);
}

/**
 * A face with what it has on: the judge's wig, the honest one's halo, a bluffer's moustache, the judge's
 * tag. The pictures are drawn round a head, so each one's middle is the face's (or a set way off it).
 */
export function Worn({ who, size, as, tagged = false, className = "" }: { who: Who; size: number; as?: Costume | null; tagged?: boolean; className?: string }) {
  return (
    <span className={`worn ${as ? `is-${as}` : ""} ${className}`} style={{ ["--ws" as string]: `${size}px` } as CSSProperties}>
      {who.face(size)}
      {as && as !== "suspect" && <img key={as} className="worn-on" src={as === "judge" ? THING.wig : as === "honest" ? THING.halo : THING.moustache} alt="" draggable={false} />}
      {(tagged || as === "suspect") && <img className="worn-tag" src={THING.suspect} alt="" draggable={false} />}
    </span>
  );
}
