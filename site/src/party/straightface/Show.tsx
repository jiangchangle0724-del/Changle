/**
 * The reveal: everyone's dictionary stands in a row, and they open one by one. Out of a blank one pops a
 * bluffer, moustache and all; out of the one with the meaning, the honest one, in gold. Then what the word
 * means, the bars running off it, and what the round was worth. One phone, a table's phones and the TV play
 * the same show (shared/straightface/show.ts has the running order).
 */
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { reduced } from "../../lib/anim";
import { haptic, sfx } from "../../lib/sfx";
import { running } from "../../shared/straightface/show";
import { DictBook, useOpening } from "./Dictionary";
import { num, points, useSay } from "./say";
import { cue } from "./sounds";
import { S } from "./text";
import { CAST, THING } from "./things";
import { Worn, type Who } from "./who";
import "./show.css";

const vars = (v: Record<string, string | number>) => v as CSSProperties;
type Look = "shut" | "roll" | "blank" | "true";

export type Verdict = { judge: Who; accused: Who; honest: Who; speakers: Who[] };

/** One of the row: shut, all eyes on it, or open with somebody standing out of its page. */
function ShowBook({ who, look, picked, i }: { who: Who; look: Look; picked: boolean; i: number }) {
  const say = useSay();
  const { p, to } = useOpening(0, { stiffness: 150, damping: 19, mass: 0.8 });
  const open = look === "blank" || look === "true";
  useEffect(() => to(open ? 1 : 0), [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <li data-book={who.id} className={`show-book is-${look} ${picked ? "is-picked" : ""}`} style={vars({ "--i": i })}>
      {look === "true" && <span className="show-rays" aria-hidden="true" />}
      <span className="show-lift">
        <DictBook p={p} color={who.color} face={who.face(60)} title={who.name} fade>
          <span className={`show-page ${look === "true" ? "is-true" : ""}`} />
        </DictBook>
        {open && (
          <motion.img
            className="show-pop"
            src={look === "true" ? CAST.honest : CAST.bluffer}
            alt=""
            draggable={false}
            initial={reduced() ? false : { scale: 0, y: "38%", rotate: look === "true" ? 0 : -16 }}
            animate={{ scale: 1, y: "0%", rotate: 0 }}
            transition={{ type: "spring", stiffness: 340, damping: 15, delay: 0.14 }}
          />
        )}
      </span>
      <span className="show-name">
        <strong>
          {picked && <img className="show-gavel" src={THING.gavel} alt={say(S.judgePicked)} draggable={false} />}
          {who.name}
        </strong>
        {open && <small>{say(look === "true" ? S.honest : S.blufferShort)}</small>}
      </span>
    </li>
  );
}

/**
 * The row and its show. `onEnd` once, when the last book is open and has been seen (a tap goes straight
 * there); `settled`: it has been on already (a phone that came back), so every book is open.
 */
export function BookShow({ verdict, onEnd, onTruth, settled = false, quiet = false }: { verdict: Verdict; onEnd: () => void; onTruth?: (at: { x: number; y: number }) => void; settled?: boolean; quiet?: boolean }) {
  const say = useSay();
  const { judge, accused, honest, speakers } = verdict;
  const right = accused.id === honest.id;
  // (by who they are, not by the objects: a table's phones get new ones whenever anything happens in the
  // room, a cheer or somebody coming in, and the show must not start over for that)
  const cast = [...speakers.map((x) => x.id), accused.id, honest.id].join("|");
  const beats = useMemo(() => running(speakers.map((x) => x.id), accused.id, honest.id), [cast]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = (): Record<string, Look> => Object.fromEntries(speakers.map((x) => [x.id, x.id === honest.id ? "true" : "blank"]));
  const [looks, setLooks] = useState<Record<string, Look>>(() => (settled ? all() : {}));
  const [line, setLine] = useState<"said" | "is-it" | "right" | "wrong" | "then-who" | "honest">(settled ? (right ? "right" : "honest") : "said");
  const fns = useRef({ onEnd, onTruth });
  fns.current = { onEnd, onTruth };
  const over = useRef(settled);
  const timers = useRef<number[]>([]);

  // where the golden book is on the screen, for the confetti
  const row = useRef<HTMLOListElement>(null);
  const whereIs = (id: string) => {
    const r = row.current?.querySelector(`[data-book="${CSS.escape(id)}"]`)?.getBoundingClientRect();
    // (on the big screen, of its stage: that is what its confetti is drawn over)
    const of = row.current?.closest(".tvx")?.getBoundingClientRect() ?? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    return r ? { x: (r.left + r.width / 2 - of.left) / of.width, y: (r.top + r.height * 0.4 - of.top) / of.height } : { x: 0.5, y: 0.5 };
  };

  const finish = () => {
    if (over.current) return;
    over.current = true;
    timers.current.forEach((t) => window.clearTimeout(t));
    setLooks(all());
    setLine(right ? "right" : "honest");
    fns.current.onEnd();
  };

  useEffect(() => {
    if (settled) return;
    let blanks = 0;
    const play = (b: (typeof beats)[number]) => {
      if (b.k === "roll") {
        setLooks((l) => ({ ...l, [b.id]: "roll" }));
        setLine(b.id === accused.id ? "is-it" : "then-who");
        if (!quiet) sfx.drumroll(b.id === accused.id ? 1.35 : 0.7, 0.75);
      } else if (b.k === "open") {
        setLooks((l) => ({ ...l, [b.id]: b.true ? "true" : "blank" }));
        if (b.true) {
          setLine(right ? "right" : "honest");
          if (!quiet) cue.truth();
          if (!quiet && right) window.setTimeout(() => sfx.applause(1.4, 0.5), 260);
          haptic([20, 40, 60]);
          window.setTimeout(() => fns.current.onTruth?.(whereIs(honest.id)), 180);
        } else if (b.id === accused.id) {
          setLine("wrong");
          if (!quiet) {
            cue.blank(3);
            sfx.sadTrombone(0.7);
          }
          haptic([60, 40, 60]);
        } else {
          if (!quiet) cue.blank(blanks);
          blanks += 1;
          haptic(8);
        }
      } else if (b.k === "end") finish();
    };
    timers.current = beats.map((b) => window.setTimeout(() => play(b), reduced() ? b.at * 0.7 : b.at));
    return () => timers.current.forEach((t) => window.clearTimeout(t));
    // one show per verdict
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beats]);

  const words: Record<typeof line, ReactNode> = {
    said: say(S.showSaid, { judge: judge.name, name: accused.name }),
    "is-it": say(S.showIsIt, { name: accused.name }),
    right: say(S.showRight, { judge: judge.name }),
    wrong: say(S.showWrong, { name: accused.name }),
    "then-who": say(S.showThenWho),
    honest: say(S.showHonest, { name: honest.name }),
  };
  return (
    // a tap anywhere shows the rest at once
    <button type="button" style={vars({ "--n": speakers.length })} className={`show n-${speakers.length} ${looks[honest.id] === "true" ? "has-truth" : ""}`} onClick={finish} aria-label={say(S.skip)}>
      <span className="show-line" role="status" key={line} data-line={line}>
        {(line === "said" || line === "is-it") && <Worn who={judge} as="judge" size={40} />}
        <span>{words[line]}</span>
      </span>
      <ol className="show-row" ref={row}>
        {speakers.map((x, i) => (
          <ShowBook key={x.id} who={x} look={looks[x.id] ?? "shut"} picked={x.id === accused.id} i={i} />
        ))}
      </ol>
    </button>
  );
}

/* ---------- what it was worth ---------- */

export type Standing = { who: Who; part: "judge" | "honest" | "bluffer"; tagged: boolean; delta: number; total: number };

/**
 * Everyone after a round, in what they had on: what it brought them, and what they have. On one phone those
 * who pointed at the honest one tap their own face (`onPoint`), and it counts.
 */
export function Standings({ rows, pointed, onPoint }: { rows: Standing[]; pointed?: string[]; onPoint?: (id: string) => void }) {
  const say = useSay();
  const best = Math.max(1, ...rows.map((r) => r.total));
  // the first time, one after another; a point added by a tap shows at once
  const [dealt, setDealt] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setDealt(true), 1600);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <ul className={`standings n-${rows.length} ${dealt ? "is-dealt" : ""}`}>
      {rows.map((r, i) => {
        const can = !!onPoint && r.part === "bluffer";
        const on = !!pointed?.includes(r.who.id);
        const inner = (
          <>
            <span className="standings-face">
              <Worn who={r.who} as={r.part} size={52} tagged={r.tagged} />
              {r.delta !== 0 && (
                <b key={r.delta} className={`standings-delta tabular ${r.delta > 0 ? "is-up" : "is-down"}`}>
                  {r.delta > 0 ? `+${r.delta}` : num(r.delta)}
                </b>
              )}
            </span>
            <span className="standings-name">{r.who.name}</span>
            <small>
              <span className="tabular">{points(say, r.total)}</span>
              <i aria-hidden="true" style={{ width: `${Math.max(0, (r.total / best) * 100)}%` }} />
            </small>
          </>
        );
        return (
          <li key={r.who.id} style={vars({ "--i": i })} className={`is-${r.part} ${on ? "is-on" : ""}`}>
            {can ? (
              <button type="button" aria-pressed={on} aria-label={say(S.pointedMe, { name: r.who.name })} onClick={() => onPoint!(r.who.id)}>
                {inner}
              </button>
            ) : (
              <span>{inner}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
