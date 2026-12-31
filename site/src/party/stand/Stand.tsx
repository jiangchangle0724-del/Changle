import { ArrowLeftRight, Shuffle } from "lucide-react";
import { useId, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { landing } from "../../lib/flight";
import { EASE, play } from "../../lib/motion";
import { Guest, type Mood } from "../../online/table/Guest";
import { Sitter, type Sits } from "../../online/table/Sitter";
import { sfx } from "../../lib/sfx";
import { SEAT_COLORS, type Hat } from "../../shared/looks";
import { places } from "./places";
import "./stand.css";

/** What the newer games put on people (docs/ART.md, stand): the pictures of site/scripts/art/stand.py. */
export type Wear = "glass" | "glass-over" | "bowl" | "bowl-over" | "bowl-gold" | "bomb" | "camera" | "hat-red" | "hat-blue" | "cap-red" | "cap-blue" | "crown";
export type Look = "face-stone" | "face-hold" | "face-burst";
export const worn = (name: Wear | Look | "bang") => (name === "crown" ? "/art/v1/guest/hat-crown.webp" : `/art/v1/stand/${name}.webp`);

/** Somebody at a table (their seat), or one of the people on this phone (their colour and hat). */
export type Stander = { id: string; name: string } & ({ seat: Sits } | { c: number; h?: Hat | null });
/** The people of this phone as they stand: in the colour and the hat they have all over the site tonight. */
export const standers = (people: readonly { id: string; name: string; c?: number; h?: Hat }[]): Stander[] => people.map((p, i) => ({ id: p.id, name: p.name, c: p.c ?? i % SEAT_COLORS.length, h: p.h }));

/** One person as the game has them now: what they carry, the face they make. As big as its box. */
export function Someone({ who, wear, look, mood = "idle" }: { who: Stander; wear?: Wear; look?: Look; mood?: Mood }) {
  const on = wear && worn(wear);
  const face = look && worn(look);
  if ("seat" in who) return <Sitter seat={who.seat} mood={mood} on={on} face={face} later />;
  return <Guest c={who.c} hat={who.h} mood={mood} on={on} face={face} later />;
}

/** The drum they stand on, its top in `--team`: twice as wide as it is high. */
export const Drum = () => (
  <span className="stand-drum" aria-hidden="true">
    <img src="/art/v1/stand/round.webp" alt="" width={960} height={480} draggable={false} />
    <i />
  </span>
);

/**
 * A team on its stand: a drum in the team's colour with bulbs round it (docs/ART.md, stand), and everybody on it as
 * themselves, name and all. On a phone, on the big screen, before a game and in the middle of one.
 */
export function Stand({ people, color, name, wear, look, mood, is: state, me, tag, onPerson, label, join, lit = true, children }: {
  people: Stander[];
  /** the team's colour (none: the game's own) */
  color?: string;
  /** its name, in neon over their heads */
  name?: ReactNode;
  wear?: (id: string) => Wear | undefined;
  look?: (id: string) => Look | undefined;
  mood?: (id: string) => Mood | undefined;
  /** what the game's own styles need to know of somebody (data-is) */
  is?: (id: string) => string | undefined;
  /** whose phone this is, and what they are called on it: 你 */
  me?: { id: string; name: string };
  /** a word beside somebody's name (队长) */
  tag?: (id: string) => ReactNode;
  /** a finger on somebody, and what that does, said for a screen reader; no label: nothing for them */
  onPerson?: (id: string) => void;
  label?: (who: Stander) => string | undefined;
  /** 我去这队 */
  join?: { says: string; go: () => void };
  /** whose turn it isn't stands in the dark */
  lit?: boolean;
  children?: ReactNode;
}) {
  const at = places(people.length);
  const id = useId();
  return (
    <section className="stand" role="group" aria-labelledby={name ? id : undefined} data-full={people.length > 12 || undefined} data-dark={lit ? undefined : ""} style={color ? ({ ["--team" as string]: color } as CSSProperties) : undefined}>
      {name && (
        <p className="stand-name" id={id}>
          {name}
        </p>
      )}
      <div className="stand-box">
        <i className="stand-beam" aria-hidden="true" />
        <Drum />
        <ul>
          {people.map((p, i) => {
            const { x, y, s, w, back, off } = at[i];
            const says = onPerson && label?.(p);
            const is = tag?.(p.id);
            const inside = (
              <>
                <span className="stand-who">
                  <Someone who={p} wear={wear?.(p.id)} look={look?.(p.id)} mood={mood?.(p.id)} />
                </span>
                <span className="stand-tag">
                  {is}
                  <b>{me && p.id === me.id ? me.name : p.name}</b>
                </span>
              </>
            );
            return (
              <li key={p.id} data-back={back || undefined} data-off={off || undefined} data-is={state?.(p.id)} data-me={(me && p.id === me.id) || undefined} style={{ ["--x" as string]: x.toFixed(3), ["--y" as string]: y, ["--s" as string]: s.toFixed(3), ["--w" as string]: w.toFixed(3), ["--i" as string]: i, zIndex: back ? 1 : 2 } as CSSProperties}>
                {says ? (
                  <button type="button" aria-label={says} onClick={() => onPerson!(p.id)}>
                    {inside}
                  </button>
                ) : (
                  inside
                )}
              </li>
            );
          })}
        </ul>
        {children}
      </div>
      {join && (
        <button type="button" className="stand-join" aria-describedby={id} onClick={join.go}>
          <ArrowLeftRight size={16} aria-hidden="true" /> {join.says}
        </button>
      )}
    </section>
  );
}

/** The game's toy over them. On one phone it comes over from the home page's table, as it does everywhere else (games/GameToy.tsx). */
function Toy({ src }: { src: string }) {
  const toy = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    const from = landing();
    const to = toy.current?.getBoundingClientRect();
    if (!from || !to?.width) return;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    play(toy.current!, [{ transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width})` }, { transform: "none" }], { duration: 520, easing: EASE.settle });
  }, []);
  return <img ref={toy} src={src} alt="" width={560} height={560} draggable={false} />;
}

/**
 * The stands side by side with the game's own toy over them, as large as the room there is: the screen keeps to one
 * page, the scene gives way first. `hero`: its picture's address, or anything drawn there.
 */
export function Stands({ hero, children, className = "" }: { hero?: ReactNode; children: ReactNode; className?: string }) {
  return (
    // (side-picture: on a phone held sideways it has the left of the screen, styles/landscape.css)
    <div className={`stands side-picture ${className}`}>
      {hero && <div className="stands-hero">{typeof hero === "string" ? <Toy src={hero} /> : hero}</div>}
      <div className="stands-row">{children}</div>
    </div>
  );
}

/** Under two teams on one phone: how somebody changes sides, and 重新分队. */
export function Teaming({ zh, onMix, says }: { zh: boolean; onMix: () => void; says?: string }) {
  return (
    <div className="stand-teaming">
      <span>{says ?? (zh ? "点谁，谁就换队" : "Tap somebody to move them over")}</span>
      <button type="button" className="stand-mix" onClick={() => (sfx.shuffle(), onMix())}>
        <Shuffle size={16} aria-hidden="true" /> {zh ? "重新分队" : "Shuffle"}
      </button>
    </div>
  );
}
