import { useEffect, useMemo, useRef, useState, type AnimationEvent, type CSSProperties, type ReactNode } from "react";
import { reduced } from "../../lib/anim";
import { confetti } from "../../lib/confetti";
import { haptic, sfx } from "../../lib/sfx";
import type { DramaView, SeatView } from "../../shared/protocol";
import { useStore } from "../../store";
import { awardCount, HOUSE, ranking, tonightsParts, type Award } from "./awards";
import { Backdrop, Cast, Curtain, TrophyArt, useSweep, type Actor, type Face } from "./parts";
import { ActorFigure } from "./Puppet";
import { hash, type Mood } from "./puppetArt";
import { dramaSfx } from "./sound";
import "./gala.css";

/*
 * 谢幕, in costume (Dec 22). Everyone comes to the awards dressed as the part they were best in tonight,
 * on the stage they played on: the awards, the bows and the poster (poster.ts) all have their people
 * from here, on a phone and on the big screen alike.
 */

/** Everyone at the table, dressed for the curtain call: the plaque has their own name, and the part under it. */
export function useGuests(v: Pick<DramaView, "acts">, ids: string[], nameOf: (pid: string) => string, seatOf: (pid: string) => SeatView | undefined, face: Face): (pid: string) => Actor {
  const { lang } = useStore();
  const parts = useMemo(() => tonightsParts(v), [v.acts]);
  return useMemo(() => {
    const all = new Map<string, Actor>();
    return (pid: string) => {
      const had = all.get(pid);
      if (had) return had;
      const p = parts[pid] ?? HOUSE;
      const name = nameOf(pid);
      const one: Actor = { pid, role: { zh: name, en: name }, name: lang === "zh" ? p.role.zh : p.role.en, face: (size) => face(pid, size), seat: seatOf(pid) ?? { id: name, name, on: true, c: Math.max(0, ids.indexOf(pid)) }, dress: p.wears, palace: p.palace };
      all.set(pid, one);
      return one;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parts, lang, ids.join(","), ids.map(nameOf).join(",")]);
}

/** Names in a row: 小美、阿强 / Mia & Jay. */
export const named = (pids: string[], nameOf: (pid: string) => string, zh: boolean) => pids.map(nameOf).join(zh ? "、" : " & ");

/** the gold of the trophy, the cream of the spotlight, the rose, the moon */
export const CHAMPAGNE = ["#ffcf6b", "#fff1c9", "#ff9cc5", "#f5f4fd"];

/** Nobody says whose shadow that is. */
const unnamed = (a: Actor): Actor => ({ ...a, role: { zh: "?", en: "?" }, dress: a.dress ?? a.role, name: "" });

/** The most who step out for the last bow: every phone at the biggest table. */
const COMPANY = 15;

/**
 * Before the awards: the curtain comes down, and tonight's cast steps out in front of it, in costume, to
 * take a bow; then (`intro`) the trophy comes up where they stood. The curtain opens on the first award
 * (AwardScene's `rise`): from here to the bows it's one stage, and nothing on the screen jumps.
 */
export function Opening({ v, ids, guest, intro, sound }: { v: DramaView; ids: string[]; guest: (pid: string) => Actor; intro: boolean; sound: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const parts = useMemo(() => tonightsParts(v), [v.acts]);
  const cast = ids.filter((pid) => parts[pid]).slice(0, COMPANY).map(guest);
  // (whoever comes in late finds it down already)
  const [down, setDown] = useState(intro);
  useEffect(() => {
    const id = window.setTimeout(() => setDown(true), 80);
    // (the house claps as they bow: gala.css has them lean out 2.15 s in)
    const clap = sound && !intro ? window.setTimeout(() => sfx.applause(3.2, 0.75), reduced() ? 300 : 2300) : 0;
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(clap);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (intro && sound) dramaSfx.chimes();
  }, [intro]); // eslint-disable-line react-hooks/exhaustive-deps
  const moods = Object.fromEntries(cast.map((a, i) => [a.pid, (["proud", "laugh", "love"] as const)[i % 3]])) as Record<string, Mood>;
  return (
    <div className={`dm-gala side-picture is-opening ${intro ? "is-intro" : ""}`}>
      <Backdrop>
        <Curtain open={!down} sound={sound} />
        <div className="dm-gala-title" key={intro ? "intro" : "pre"}>
          <small>{intro ? (zh ? "戏精大赏" : "Drama Queens") : zh ? "谢幕" : "Curtain call"}</small>
          <strong>{intro ? (zh ? "颁奖典礼" : "The Awards") : zh ? "今晚的演出到此结束" : "That's the show"}</strong>
        </div>
        {intro ? (
          <span className="dm-gala-trophy" aria-hidden="true">
            <i />
            <TrophyArt />
          </span>
        ) : (
          <Cast actors={cast} moods={moods} />
        )}
      </Backdrop>
    </div>
  );
}

/**
 * One award, on the stage: whoever is up for it, the light running along them; then it stops on whoever
 * takes it. With only one name in the running that would give it away, so there they're a shadow (whose
 * costume is that?) until it opens. `cheer` (a phone, which has no screen-wide confetti of its own): a
 * handful for whoever wins; when it's this phone's own player ("mine"), a lot of it, and a buzz. `rise`:
 * the curtain opens on this one (the first of the night, after Opening).
 */
export function AwardScene({ a, i, n, open, guest, icon, cheer, rise = false, sound = false }: { a: Award; i: number; n: number; open: boolean; guest: (pid: string) => Actor; icon: ReactNode; cheer?: "table" | "mine"; rise?: boolean; sound?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const secret = a.nominees.length <= a.winners.length;
  // (they come best first: in that order the winner would always be on the left)
  const people = a.nominees
    .slice()
    .sort((x, y) => hash(x + a.key) - hash(y + a.key))
    .map(guest);
  const swept = useSweep(people, !open && !secret, a.key);
  const paper = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!open || !cheer) return;
    if (cheer === "mine") haptic([30, 60, 30, 60, 140]);
    if (!reduced()) confetti(paper.current, { x: 0.5, y: 0.55, count: cheer === "mine" ? 220 : 60, spread: 110, power: 15, colors: CHAMPAGNE });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // (nobody is proud of the most tomatoes)
  const won: Mood = a.key === "tomato" ? "sad" : "proud";
  const moods = Object.fromEntries(people.map((p) => [p.pid, open ? (a.winners.includes(p.pid) ? won : "sly") : "shy"])) as Record<string, Mood>;
  return (
    <div className={`dm-gala side-picture ${open ? "is-open" : ""} ${secret && !open ? "is-secret" : ""} ${rise ? "is-rising" : ""}`} data-award={a.key}>
      <Backdrop live>
        <div className="dm-gala-title">
          <small>{awardCount(i, n, zh)}</small>
          <strong>{zh ? a.title.zh : a.title.en}</strong>
        </div>
        <Cast actors={secret && !open ? people.map(unnamed) : people} speaking={open ? (a.winners.length === 1 ? a.winners[0] : undefined) : swept} talking={false} best={open ? a.winners : []} prize={icon} moods={moods} />
        <Curtain open sound={rise && sound} rise={rise} />
        {cheer && <canvas className="dm-gala-paper" ref={paper} aria-hidden="true" />}
      </Backdrop>
    </div>
  );
}

/** When each of the three lands on the blocks, and when the picture is taken (s). */
const LANDS = { third: 0.5, second: 0.95, first: 1.5 };
const FLASH_S = 4.4;

/**
 * The bows: the first three on the blocks in their costumes, the winner with the trophy beside them and
 * whoever there's room for either side (`beside`; a phone lists the rest under it); then a picture of
 * them all is taken, and this is it. `title`: over their heads (the big screen has it underneath).
 * `onLand`: the winner has landed (the big screen's confetti).
 */
export function Bows({ v, ids, guest, beside, sound, title, onLand }: { v: DramaView; ids: string[]; guest: (pid: string) => Actor; beside: number; sound: boolean; title?: string; onLand?: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const { ranked, place, score } = ranking(v, ids);
  const [first, second, third] = ranked;
  const rest = ranked.slice(3, 3 + beside);
  useEffect(() => {
    if (sound) {
      if (reduced()) sfx.cheer(2.6);
      else sfx.drumroll(1.5);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // the cheer and the camera go by the picture, not a clock of their own (a slow TV starts moving late)
  const moved = (e: AnimationEvent) => {
    if (e.animationName === "dm-bow-land" && (e.target as Element).closest(".is-first")) {
      // (a moment to come down)
      window.setTimeout(() => {
        onLand?.();
        if (sound) sfx.cheer(2.6);
      }, 260);
    } else if (e.animationName === "dm-gala-flash" && sound) sfx.shutter();
  };
  const one = (pid: string, slot: "first" | "second" | "third" | "side", k = 0) => {
    const a = guest(pid);
    const p = place(pid);
    return (
      <div key={pid} className={`dm-bow is-${slot}`} style={{ ["--at" as string]: `${slot === "side" ? 0.2 + k * 0.08 : LANDS[slot]}s` } as CSSProperties}>
        <span className="dm-bow-figure">
          <ActorFigure seat={a.seat} role={a.dress ?? a.role} palace={a.palace} mood={p === 1 ? "proud" : k % 2 ? "love" : "laugh"} />
          {p === 1 && (
            <span className="dm-bow-trophy" aria-hidden="true">
              <TrophyArt />
            </span>
          )}
        </span>
        <span className="dm-bow-block">
          <b className="tabular">{p}</b>
          <strong>{zh ? a.role.zh : a.role.en}</strong>
          <small className="tabular">{zh ? `${score(pid)} 分` : `${score(pid)} pts`}</small>
        </span>
      </div>
    );
  };
  return (
    <div className="dm-gala side-picture is-bows" style={{ ["--flash" as string]: `${FLASH_S}s` } as CSSProperties} onAnimationStart={moved}>
      <Backdrop live>
        {title && (
          <div className="dm-gala-title">
            <strong>{title}</strong>
          </div>
        )}
        <Curtain open sound={false} />
        <div className="dm-bows">
          {rest.map((pid, k) => (k % 2 ? one(pid, "side", k) : null)).reverse()}
          {second && one(second, "second", 1)}
          {first && one(first, "first")}
          {third && one(third, "third", 2)}
          {rest.map((pid, k) => (k % 2 ? null : one(pid, "side", k)))}
        </div>
        <span className="dm-gala-flash" aria-hidden="true" />
      </Backdrop>
    </div>
  );
}
