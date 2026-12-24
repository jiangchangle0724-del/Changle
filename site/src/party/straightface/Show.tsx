/**
 * The reveal: everyone's dictionary stands in a row, and they open one by one. Out of a blank one pops a
 * bluffer, moustache and all. The one the judge named comes forward and fills the stage, its cover lifts a
 * crack and falls shut again, and then it opens; if that is blank too, it goes back and the honest one's
 * comes, in gold. Then what the word means, the bars running off it, and what the round was worth. One
 * phone, a table's phones and the TV play the same show (shared/straightface/show.ts has the running order).
 */
import { motion } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { reduced } from "../../lib/anim";
import { haptic, sfx } from "../../lib/sfx";
import { Tick } from "../../lib/tick";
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
/** In its place in the row, in the middle of the stage, or back from there. */
type Stand = "row" | "up" | "back";

export type Verdict = { judge: Who; accused: Who; honest: Who; speakers: Who[] };

/** The light behind the golden one: drawn once, and from then on only turned (a gradient under a mask would be worked out again for every picture). */
function Rays() {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    const r = c.width / 2;
    const turn = Math.PI / 180;
    g.translate(r, r);
    g.fillStyle = getComputedStyle(c).color;
    for (let a = -90; a < 270; a += 20) {
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, r, a * turn, (a + 9) * turn);
      g.fill();
    }
    const fade = g.createRadialGradient(0, 0, 0, 0, 0, r);
    fade.addColorStop(0.2, "rgba(0, 0, 0, 0.55)");
    fade.addColorStop(0.92, "rgba(0, 0, 0, 0)");
    g.globalCompositeOperation = "destination-in";
    g.fillStyle = fade;
    g.fillRect(-r, -r, 2 * r, 2 * r);
  }, []);
  return <canvas ref={ref} className="show-rays" width={760} height={760} aria-hidden="true" />;
}

/** One of the row: shut, all eyes on it, or open with somebody standing out of its page. */
function ShowBook({ who, look, stand, picked, i }: { who: Who; look: Look; stand: Stand; picked: boolean; i: number }) {
  const say = useSay();
  const { p, to } = useOpening(0, { stiffness: 150, damping: 19, mass: 0.8 });
  const open = look === "blank" || look === "true";
  useEffect(() => {
    to(open ? 1 : 0);
    if (look !== "roll" || !picked || reduced()) return;
    // the judge's: its cover lifts a crack, and falls shut again (there is nothing to see in it yet, for anybody)
    const tease = [window.setTimeout(() => to(0.2), 740), window.setTimeout(() => to(0), 980)];
    return () => tease.forEach((t) => window.clearTimeout(t));
  }, [look]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <li data-book={who.id} className={`show-book is-${look} ${stand === "row" ? "" : `is-${stand}`} ${picked ? "is-picked" : ""}`} style={vars({ "--i": i })}>
      <span className="show-lift">
        <span className="show-hold">
          {look === "true" && <Rays />}
          <DictBook p={p} color={who.color} face={who.face(60)} title={who.name} fade>
            <span className={`show-page ${look === "true" ? "is-true" : ""}`} />
          </DictBook>
          {open && (
            <motion.img
              className="show-pop"
              src={look === "true" ? CAST.honest : CAST.bluffer}
              alt=""
              draggable={false}
              initial={reduced() ? false : { scale: 0, y: "10%", rotate: look === "true" ? 0 : -16 }}
              animate={{ scale: 1, y: "0%", rotate: 0 }}
              transition={{ type: "spring", stiffness: 340, damping: 15, delay: 0.14 }}
            />
          )}
        </span>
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
export function BookShow({ verdict, onEnd, onTruth, settled = false, quiet = false, solo = false }: { verdict: Verdict; onEnd: () => void; onTruth?: (at: { x: number; y: number }) => void; settled?: boolean; quiet?: boolean; /** the judge is the one with the phone, and nobody else is there (SoloStraightFace.tsx) */ solo?: boolean }) {
  const say = useSay();
  const { judge, accused, honest, speakers } = verdict;
  const right = accused.id === honest.id;
  // (by who they are, not by the objects: a table's phones get new ones whenever anything happens in the
  // room, a cheer or somebody coming in, and the show must not start over for that)
  const cast = [...speakers.map((x) => x.id), accused.id, honest.id].join("|");
  const beats = useMemo(() => running(speakers.map((x) => x.id), accused.id, honest.id, solo), [cast]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = (): Record<string, Look> => Object.fromEntries(speakers.map((x) => [x.id, x.id === honest.id ? "true" : "blank"]));
  const [looks, setLooks] = useState<Record<string, Look>>(() => (settled ? all() : {}));
  const [line, setLine] = useState<"said" | "is-it" | "right" | "wrong" | "then-who" | "honest">(settled ? (right ? "right" : "honest") : "said");
  const fns = useRef({ onEnd, onTruth });
  fns.current = { onEnd, onTruth };
  // whose book is in the middle of the stage, and whose was there before it
  const [front, setFront] = useState<{ id: string | null; was: string | null }>({ id: settled ? honest.id : null, was: null });
  const forward = (id: string) => setFront((f) => (f.id === id ? f : { id, was: f.id }));
  // (home again, it is a small one like the others: kept at the size it had on the stage it would weigh on the
  // graphics chip through the best part of the show. show.css: `show-back` takes 460)
  useEffect(() => {
    if (!front.was) return;
    const id = window.setTimeout(() => setFront((f) => ({ ...f, was: null })), 520);
    return () => window.clearTimeout(id);
  }, [front.was]);
  const over = useRef(settled);
  const timers = useRef<number[]>([]);

  // (who stands out of the books: unpacked before the first one opens, or a phone shows an empty page for a moment)
  const pops = useRef<HTMLImageElement[]>([]);
  useEffect(() => {
    pops.current = [CAST.bluffer, CAST.honest].map((src) => {
      const img = new Image();
      img.src = src;
      void img.decode?.().catch(() => undefined);
      return img;
    });
  }, []);

  // how far each of them has to come to the middle, and how much bigger it is there (show.css: --hero)
  const stage = useRef<HTMLButtonElement>(null);
  const row = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    const el = stage.current;
    const books = row.current;
    if (!el || !books) return;
    const measure = () => {
      const hero = el.querySelector<HTMLElement>(".show-size")!.offsetWidth;
      const x = el.offsetWidth / 2;
      const y = books.offsetTop + books.offsetHeight / 2;
      for (const li of books.children as unknown as HTMLElement[]) {
        const lift = li.firstElementChild as HTMLElement;
        const dx = x - li.offsetLeft - li.offsetWidth / 2;
        li.style.setProperty("--tx", `${dx}px`);
        li.style.setProperty("--ty", `${y - li.offsetTop - lift.offsetHeight / 2}px`);
        li.style.setProperty("--big", String(hero / Math.max(1, lift.offsetWidth)));
        // it leans into the way it goes
        li.style.setProperty("--lean", `${Math.max(-12, Math.min(12, dx / 12))}deg`);
      }
    };
    measure();
    const eye = new ResizeObserver(measure);
    eye.observe(el);
    return () => eye.disconnect();
  }, [cast]);

  // where the golden book is on the screen, for the confetti
  const whereIs = (id: string) => {
    const r = row.current?.querySelector(`[data-book="${CSS.escape(id)}"] .show-hold`)?.getBoundingClientRect();
    // (on the big screen, of its stage: that is what its confetti is drawn over)
    const of = row.current?.closest(".tvx")?.getBoundingClientRect() ?? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    return r ? { x: (r.left + r.width / 2 - of.left) / of.width, y: (r.top + r.height * 0.4 - of.top) / of.height } : { x: 0.5, y: 0.5 };
  };

  const finish = () => {
    if (over.current) return;
    over.current = true;
    timers.current.forEach((t) => window.clearTimeout(t));
    setLooks(all());
    forward(honest.id);
    setLine(right ? "right" : "honest");
    fns.current.onEnd();
  };

  useEffect(() => {
    if (settled) return;
    let blanks = 0;
    const play = (b: (typeof beats)[number]) => {
      if (b.k === "roll") {
        setLooks((l) => ({ ...l, [b.id]: "roll" }));
        forward(b.id);
        setLine(b.id === accused.id ? "is-it" : "then-who");
        if (!quiet) {
          sfx.whoosh(0.5);
          // (as long as it takes until that one opens)
          sfx.drumroll((b.id === accused.id ? 1.55 : 0.95) - (solo ? (b.id === accused.id ? 0.45 : 0.15) : 0), 0.75);
          if (b.id === accused.id) timers.current.push(window.setTimeout(() => cue.openBook(), 740));
        }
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
    said: solo ? say(S.soloSaid, { name: accused.name }) : say(S.showSaid, { judge: judge.name, name: accused.name }),
    "is-it": say(S.showIsIt, { name: accused.name }),
    right: solo ? say(S.soloRight) : say(S.showRight, { judge: judge.name }),
    wrong: say(S.showWrong, { name: accused.name }),
    "then-who": say(S.showThenWho),
    honest: say(S.showHonest, { name: honest.name }),
  };
  return (
    // a tap anywhere shows the rest at once
    <button ref={stage} type="button" style={vars({ "--n": speakers.length })} className={`show n-${speakers.length} ${settled ? "is-settled" : ""}`} onClick={finish} aria-label={say(S.skip)}>
      <i className="show-size" aria-hidden="true" />
      <span className="show-line" role="status" key={line} data-line={line}>
        {(line === "said" || line === "is-it") && <Worn who={judge} as="judge" size={40} />}
        <span>{words[line]}</span>
      </span>
      <ol className="show-row" ref={row}>
        {speakers.map((x, i) => (
          <ShowBook key={x.id} who={x} look={looks[x.id] ?? "shut"} stand={front.id === x.id ? "up" : front.was === x.id ? "back" : "row"} picked={x.id === accused.id} i={i} />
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
                <Tick />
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
