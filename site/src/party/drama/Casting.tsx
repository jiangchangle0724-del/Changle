import { useEffect, useRef, useState } from "react";
import { reduced } from "../../lib/anim";
import { haptic, sfx } from "../../lib/sfx";
import type { DramaView } from "../../shared/protocol";
import { useStore } from "../../store";
import { PuppetFace } from "./CueCard";
import { dressOf, stageOf, type Actor, type Face } from "./parts";
import { hash } from "./puppetArt";
import { dramaSfx } from "./sound";

/*
 * 抽签 (Dec 21): nobody volunteered, so the light goes round the room and stops on whoever is on.
 * They turn into their part there and then. The rules have already drawn the cast; this is the
 * half-dozen seconds of "please not me", on every screen at the same moment.
 */

/** before the light settles on the first */
const LEAD = 800;
/** how long it stays on a face as it goes round */
const HOP = 90;
/** a look at who it is, at the end */
const TAIL = 1100;
const stepOf = (n: number) => (n > 4 ? 420 : 720);
const castingMs = (n: number) => LEAD + n * stepOf(n) + TAIL;

/** Someone on stage didn't ask to be: lots were drawn. (Everyone up, or all volunteers: nothing to draw.) */
const drawn = (v: DramaView, players: number) => !v.ng && v.cast.length > 0 && v.cast.length < players && v.cast.some((c) => v.want?.[c.pid] !== "act");

/** Whether the lots are still being drawn for this act; `skip` is a tap that has seen enough. */
export function useCasting(v: DramaView, players: number, startedAt: number, now: () => number): { on: boolean; skip: () => void } {
  const key = `${v.round}|${v.cast.map((c) => c.pid).join(",")}`;
  const [skipped, setSkipped] = useState("");
  const [, tick] = useState(0);
  const left = v.phase === "brief" && v.ready.length === 0 && drawn(v, players) && !reduced() && skipped !== key ? startedAt + castingMs(v.cast.length) - now() : 0;
  useEffect(() => {
    if (left <= 0) return;
    const id = window.setTimeout(() => tick((n) => n + 1), left + 20);
    return () => window.clearTimeout(id);
  }, [key, left > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  // (the second tap of a double tap on 开演 lands here: it hasn't seen anything yet)
  return { on: left > 0 && left <= castingMs(8), skip: () => now() - startedAt > 900 && setSkipped(key) };
}

/** Who the light has stopped on so far (while the lots are `on`): on a phone they step out in front of the curtain. */
export function useLanded(v: DramaView, startedAt: number, now: () => number, on: boolean): string[] {
  const n = v.cast.length;
  const [, tick] = useState(0);
  const landed = on ? landedAt(now() - startedAt, n) : n;
  useEffect(() => {
    if (landed >= n) return;
    const id = window.setTimeout(() => tick((k) => k + 1), Math.max(20, startedAt + LEAD + landed * stepOf(n) - now() + 20));
    return () => window.clearTimeout(id);
  });
  return v.cast.slice(0, landed).map((c) => c.pid);
}
/** How many the light has stopped on, this long (ms) after it set off. */
const landedAt = (t: number, n: number) => Math.max(0, Math.min(n, Math.floor((t - LEAD) / stepOf(n)) + (t >= LEAD ? 1 : 0)));

/** What's going on, over the lots. */
export function LotsTitle({ n, done }: { n: number; done: boolean }) {
  const zh = useStore().lang === "zh";
  return <h2 className="dm-lots-title">{!done ? (zh ? "抽签：谁上台？" : "Drawing lots: who's on?") : zh ? (n > 1 ? "就是你们！" : "就是你！") : "You're on!"}</h2>;
}

/** How long the narrator waits before the story: until the lots are drawn. */
export const castingWait = (v: DramaView, players: number) => (drawn(v, players) && !reduced() ? castingMs(v.cast.length) : 0);

/**
 * Everyone's faces, the light going round them, and the ones it has stopped on, in costume. `staged`: under
 * a stage that has the title, and where whoever's drawn steps out (a phone).
 */
export function Casting({ v, ids, actors, nameOf, face, startedAt, now, sound, onSkip, size = 56, staged = false }: { v: DramaView; ids: string[]; actors: Actor[]; nameOf: (pid: string) => string; face: Face; startedAt: number; now: () => number; sound: boolean; onSkip?: () => void; size?: number; staged?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), HOP);
    return () => window.clearInterval(id);
  }, []);
  const n = v.cast.length;
  const t = now() - startedAt;
  const landed = landedAt(t, n);
  const on = v.cast.slice(0, landed).map((c) => c.pid);
  const rest = ids.filter((p) => !on.includes(p));
  const hop = Math.floor(t / HOP);
  const lit = landed < n && rest.length ? rest[hash(`${v.round}|${hop}`) % rest.length] : null;
  const heard = useRef(landed);
  const ticked = useRef(hop);
  useEffect(() => {
    if (landed > heard.current) {
      heard.current = landed;
      if (sound) {
        dramaSfx.spotlight();
        sfx.pop();
      }
      haptic(14);
    } else if (sound && lit && hop !== ticked.current && hop % 2 === 0) sfx.tap();
    ticked.current = hop;
  });
  const palace = stageOf(v).kind === "palace";
  // (a crowd stands smaller: twenty of them in three rows on a phone, in two on the TV)
  const crowd = ids.length > (staged ? 12 : 16);
  const big = crowd && staged ? (ids.length > 15 ? 36 : 42) : size;
  return (
    <section className={`dm-casting ${staged ? "is-staged" : ""}`} aria-live="polite" onClick={onSkip}>
      {!staged && <LotsTitle n={n} done={landed >= n} />}
      <ul className={crowd ? "is-many is-crowd" : ids.length > 8 ? "is-many" : ""}>
        {ids.map((pid) => {
          const a = on.includes(pid) ? actors.find((x) => x.pid === pid) : undefined;
          return (
            <li key={pid} className={a ? "is-in" : lit === pid ? "is-lit" : landed >= n ? "is-out" : ""}>
              <span className="dm-casting-face">{a ? <PuppetFace actor={a} palace={palace} dress={dressOf(v)} size={big} mood="scared" /> : face(pid, big)}</span>
              <strong>{nameOf(pid)}</strong>
              <small>{a ? (zh ? a.role.zh : a.role.en) : ""}</small>
            </li>
          );
        })}
      </ul>
      {onSkip && <p className="dm-casting-skip">{zh ? "点一下跳过" : "Tap to skip"}</p>}
    </section>
  );
}
