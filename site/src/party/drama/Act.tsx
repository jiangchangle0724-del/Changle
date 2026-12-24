import { Clapperboard, Fingerprint, ScrollText } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { readKind } from "../../data/dramaReadingKinds";
import type { T } from "../../i18n";
import { haptic, sfx } from "../../lib/sfx";
import { cuePlan } from "../../shared/dramaCue";
import type { DramaView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { Switch } from "../../ui/Switch";
import { liveCue, spokenMs, type LiveCue } from "./cues";
import { Playbill, Roster, useStampDue, type Face } from "./parts";
import "./cards.css";

/*
 * What both the one phone and everyone's own phone share while an act plays (Dec 21): the cue it is
 * on, and the pill on the stage that opens the story.
 */

/**
 * The cue the act is on. (At a table whose server doesn't send one yet, the stage is free: the
 * actors play by the clock, as before.)
 */
export function useActCue(v: DramaView): LiveCue | null {
  // (不 NG 挑战 has no steps: the original is what they go by)
  if (v.phase !== "act" || v.ng?.act) return null;
  if (v.cue) return liveCue(v);
  const plan = cuePlan({ mode: v.mode, cast: v.cast.length, script: false, lines: v.read?.lines.length });
  return liveCue({ ...v, cue: { ...plan, i: plan.n, at: 0 } });
}

/**
 * 剧情反转 has the card to itself for a few seconds before the next line (`holding`); whoever has the
 * phone can cut it short (`skip`), on this phone.
 */
export function useTwistHold(v: DramaView, c: LiveCue | null, now: () => number): { holding: boolean; skip: () => void; skippedAt: number } {
  const key = `${v.round}|${c?.i ?? ""}`;
  const [skipped, setSkipped] = useState<{ key: string; at: number }>({ key: "", at: 0 });
  const [, tick] = useState(0);
  const left = c && v.twist && skipped.key !== key ? c.twistUntil - now() : 0;
  useEffect(() => {
    if (left <= 0) return;
    const id = window.setTimeout(() => tick((n) => n + 1), left + 20);
    return () => window.clearTimeout(id);
  }, [key, left > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  return { holding: left > 0, skip: () => setSkipped({ key, at: now() }), skippedAt: skipped.key === key ? skipped.at : 0 };
}

/** Whether the puppet with the line is still talking: until its words are up, then it waits, in the light. */
export function useTalking(v: DramaView, c: LiveCue | null, now: () => number): boolean {
  const { lang } = useStore();
  const [, tick] = useState(0);
  const from = c?.starts ?? 0;
  const till = c && !c.free && c.who ? from + spokenMs(c, lang === "zh") + 900 : 0;
  const t = now();
  const next = t < from ? from - t : t < till ? till - t : 0;
  useEffect(() => {
    if (next <= 0) return;
    const id = window.setTimeout(() => tick((n) => n + 1), next + 20);
    return () => window.clearTimeout(id);
  }, [v.round, c?.i, c?.at, next > 0, t < from]); // eslint-disable-line react-hooks/exhaustive-deps
  return t >= from && t < till;
}

/** What the room is watching for, in a few words. */
function huntOf(v: DramaView): T {
  if (v.options) return { zh: "TA 藏着哪个秘密？", en: "What are they hiding?" };
  // (「The one who took it」 asks its own question, and is short enough for the corner)
  if (v.scene) return { zh: `找出「${v.scene.culprit.zh}」`, en: /^The one who /.test(v.scene.culprit.en) ? `${v.scene.culprit.en.replace(/^The one who /, "Who ")}?` : `Find ${v.scene.culprit.en.replace(/^The /, "the ")}` };
  if (v.classic) return v.classic.title;
  if (v.read) return readKind(v.read.kind)?.name ?? v.read.title;
  return { zh: "同一句台词，两种演法", en: "Same line, two ways" };
}

/**
 * The pill in the corner of the stage: what to watch for, and a tap for the whole story (the set-up,
 * who plays whom, the steps, the twist once it has landed), for anyone who has lost the thread.
 */
export function StageBill({ v, credit, nameOf, face, onScape }: { v: DramaView; credit?: string | null; nameOf: (pid: string) => string; face: Face; /** 现场声 on or off, if this phone may say */ onScape?: (on: boolean) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [open, setOpen] = useState(false);
  const hunt = huntOf(v);
  return (
    <>
      <button type="button" className="dm-stage-bill" onClick={() => setOpen(true)}>
        <span>
          <ScrollText size={14} strokeWidth={2.4} aria-hidden="true" />
          <span className="dm-stage-hunt">{zh ? hunt.zh : hunt.en}</span>
        </span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} lang={lang} title={zh ? "这一幕在演什么" : "What's going on"} gel="var(--gel-honey)">
        <div className="dm dm-bill-sheet">
          <Playbill v={v} credit={credit} />
          {v.twist && (
            <p className="dm-bill-twist">
              <strong>{zh ? "剧情反转" : "Plot twist"}</strong>
              {zh ? v.twist.zh : v.twist.en}
            </p>
          )}
          <Roster v={v} nameOf={nameOf} face={face} />
          {onScape && (
            <Switch block on={v.scape !== false} onChange={onScape}>
              {zh ? "现场声：环境音、音效和配乐" : "Live sound: the place, effects and music"}
            </Switch>
          )}
        </div>
      </Sheet>
    </>
  );
}

/** 收场: out of an act that has gone on long enough, in the stage's other corner; for whoever is on it, or the host. */
export function StageCut({ onCut, clock }: { onCut: () => void; clock: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <button type="button" className={`dm-stage-bill is-cut ${clock ? "has-clock" : ""}`} onClick={onCut} aria-label={zh ? "收场，去投票" : "Cut: end the scene here and vote"}>
      <span>
        <Clapperboard size={14} strokeWidth={2.4} aria-hidden="true" />
        {zh ? "收场" : "Cut"}
      </span>
    </button>
  );
}

/** True once this phone's clock passes `at` (one phone has no room, so no `useReached`). */
export function useLate(at: number | null): boolean {
  const [, tick] = useState(0);
  useEffect(() => {
    if (at === null || at <= Date.now()) return;
    const id = window.setTimeout(() => tick((n) => n + 1), at - Date.now() + 20);
    return () => window.clearTimeout(id);
  }, [at]);
  return at !== null && Date.now() >= at;
}

/** Each new act, vote or reveal starts at the top of the page: its stage first. */
export function useTopOf(key: string) {
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector(".net-body, .game-body")?.scrollTo(0, 0);
  }, [key]);
}

/**
 * The one thing to press, at the bottom of the screen under the thumb (each player's own phone; on
 * one phone it's GameShell's `actions`). Sticky, so a long screen scrolls behind it.
 */
export function Dock({ children }: { children?: ReactNode }) {
  return children ? <div className="dm-dock">{children}</div> : null;
}

/** How long a truth takes to come out, held. */
const HOLD_MS = 1300;

/**
 * 按住揭晓: the truth takes a held thumb, the drum rolling under it; let go too soon and it goes back.
 * (A keyboard or a screen reader just presses it.)
 */
export function HoldButton({ label, onDone }: { label: string; onDone: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [held, setHeld] = useState(false);
  const [short, setShort] = useState(false);
  const timer = useRef(0);
  const beats = useRef<number[]>([]);
  const done = useRef(false);
  const stop = () => {
    window.clearTimeout(timer.current);
    beats.current.forEach((id) => window.clearTimeout(id));
    beats.current = [];
  };
  useEffect(() => stop, []);
  const start = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (done.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setHeld(true);
    setShort(false);
    // the drum comes faster as it nears
    beats.current = [0, 300, 560, 780, 960, 1100, 1200].map((ms) => window.setTimeout(() => { sfx.heartbeat(0.7); haptic(10); }, ms));
    timer.current = window.setTimeout(() => {
      done.current = true;
      haptic([20, 40, 60]);
      onDone();
    }, HOLD_MS);
  };
  const end = () => {
    if (done.current || !held) return;
    stop();
    setHeld(false);
    setShort(true);
  };
  return (
    <button
      type="button"
      className={`btn btn-primary btn-lg dm-hold ${held ? "is-held" : ""}`}
      style={{ ["--hold" as string]: `${HOLD_MS}ms` }}
      onPointerDown={start}
      onPointerUp={end}
      onPointerCancel={end}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        // (a click with no pointer behind it: Enter, or a screen reader)
        if (e.detail === 0 && !done.current) {
          done.current = true;
          onDone();
        }
      }}
    >
      <span className="dm-hold-fill" aria-hidden="true" />
      <Fingerprint size={20} aria-hidden="true" />
      <span aria-live="polite">{short ? (zh ? "再按久一点，别松手" : "A little longer. Don't let go") : label}</span>
    </button>
  );
}

/**
 * On to the next act, or the awards. The act's penalty is still on its way for a few seconds after
 * the reveal (it would land on the next act): the button says so, and fills up as it comes.
 */
export function NextButton({ v, now, label, disabled, onClick }: { v: Pick<DramaView, "stampAt">; now: () => number; label: string; disabled?: boolean; onClick: () => void }) {
  const { lang } = useStore();
  const due = useStampDue(v.stampAt, now);
  const total = useRef({ at: 0, ms: 0 });
  if (due && v.stampAt && total.current.at !== v.stampAt) total.current = { at: v.stampAt, ms: Math.max(300, v.stampAt - now()) };
  return (
    <button type="button" className={`btn btn-primary btn-lg dm-main ${due ? "is-wait" : ""}`} disabled={disabled || due} style={due ? { ["--wait" as string]: `${total.current.ms}ms` } : undefined} onClick={onClick}>
      {due && <span className="dm-wait-fill" key={v.stampAt} aria-hidden="true" />}
      <span>{due ? (lang === "zh" ? "先看谁受罚……" : "First, who pays…") : label}</span>
    </button>
  );
}
