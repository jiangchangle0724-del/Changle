import { useEffect, useMemo, useRef, useState } from "react";
import { audioRunning } from "../../lib/audio/core";
import { haptic, sfx } from "../../lib/sfx";
import { ClubStage, type ClubGuest, type Show } from "../../party/freeze/club/ClubStage";
import { atEase, gotcha, woodWave } from "../../party/freeze/club/noise";
import { startFreezeGroove, type FreezeGroove } from "../../party/freeze/groove";
import { cutSign, HoldBar, litSign, Splash } from "../../party/freeze/parts";
import { poseName } from "../../party/freeze/poses";
import { kickAudio } from "../../party/freeze/sound";
import { usePart, type Tempo } from "../../party/freeze/usePart";
import { loadVoice, roundLead, say, sayRound } from "../../party/freeze/voice";
import { useWakeLock } from "../../party/sensors";
import { drawSong, planRound, songBpm, type Trick } from "../../shared/engine/games/freezeRound";
import { mulberry32 } from "../../shared/straightface/rng";
import { BitTop, type BitProps } from "./GuestStage";
import "../../styles/party.css";
import "../../party/freeze/freeze.css";
import "../../styles/tv-freeze.css";

/** how many times the music stops: a plain one, one with a pose, one that has them fooled first */
const STOPS = 3;
/** between a hold and the music again */
const EASE_MS = 1300;
const END_MS = 2200;

type Tune = Tempo & { song: string; stop: number; hold: number; fresh: Trick | null; pose: number };

/** 木头人蹦迪 for a dare: its club with everybody at this table in it, one song that stops three times, and back to the card. */
export default function FreezeBit({ lang, people, tv, sound, seed, onOver }: BitProps) {
  const zh = lang === "zh";
  useWakeLock(true);
  const [n, setN] = useState(1);
  const [phase, setPhase] = useState<"dance" | "freeze" | "ease" | "end">("dance");
  const [tune, setTune] = useState<Tune | null>(null);
  const [cutAt, setCutAt] = useState(0);
  /** (whoever holds the phone tips over anyone who moved: they judge, the club only shows it) */
  const [moved, setMoved] = useState<string[]>([]);
  const view = useRef<HTMLDivElement>(null);
  const done = useRef(onOver);
  done.current = onOver;
  const loud = useRef(sound);
  loud.current = sound;

  useEffect(() => {
    const int = (() => {
      const rng = mulberry32(seed >>> 0);
      return (k: number) => rng.int(k);
    })();
    const song = drawSong("mix", [], new Date(), int);
    let groove: FreezeGroove | null = null;
    let last = -1;
    let gone = false;
    const ids: number[] = [];
    const at = (ms: number, f: () => void) => void ids.push(window.setTimeout(() => !gone && f(), Math.max(0, ms - performance.now())));
    if (loud.current) loadVoice(lang);

    const dance = (round: number) => {
      const plan = planRound(round, { poses: true, slowmo: false, fakes: true }, { pose: last }, int, song);
      if (plan.pose >= 0) last = plan.pose;
      const start = performance.now() + Math.max(audioRunning() ? 700 : 260, loud.current ? roundLead(plan) : 700);
      const when = (ms: number) => (ms ? start + ms : undefined);
      const r: Tune = { song, bpm: songBpm(song), start, fakeAt: when(plan.fakeAt), fakeEnd: when(plan.fakeEnd), stop: start + plan.stop, hold: plan.hold, fresh: plan.fresh, pose: plan.pose };
      setN(round);
      setMoved([]);
      setTune(r);
      setPhase("dance");
      if (loud.current) {
        const play = () => {
          if (gone) return;
          groove = startFreezeGroove(song, { startPerf: r.start, fakeAtPerf: r.fakeAt, fakeEndPerf: r.fakeEnd, round });
          sayRound(plan, lang, 0.1);
        };
        // (an iPhone can have lost the sound without a word: stopped and started it is back)
        if (audioRunning()) void kickAudio().then(play);
        else play();
      }
      if (r.fakeEnd) at(r.fakeEnd, () => loud.current && (gotcha(), say("gotcha", lang)));
      at(r.stop, () => cut(round, r));
    };
    const cut = (round: number, r: Tune) => {
      groove?.stop(0.02);
      groove = null;
      if (loud.current) {
        sfx.scratch();
        woodWave();
        say("freeze", lang, 0.16);
      }
      haptic([60, 40, 60]);
      const now = performance.now();
      setCutAt(now);
      setPhase("freeze");
      at(now + r.hold, () => {
        if (loud.current) atEase();
        setPhase(round < STOPS ? "ease" : "end");
        if (round < STOPS) return at(performance.now() + EASE_MS, () => dance(round + 1));
        if (loud.current) sfx.win();
        at(performance.now() + END_MS, () => done.current("done"));
      });
    };
    dance(1);
    return () => {
      gone = true;
      ids.forEach((id) => window.clearTimeout(id));
      groove?.stop(0.05);
    };
    // once: it goes by itself from here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { part, fooled } = usePart(tune, phase === "dance");
  const pose = tune?.pose ?? -1;
  const wood = phase !== "dance";
  const show: Show = useMemo(() => (!tune ? { kind: "idle" } : phase === "dance" ? { kind: "dance", tempo: tune, round: n } : { kind: "freeze", at: cutAt, pose: tune.pose, round: n }), [tune, phase, n, cutAt]);
  const guests: ClubGuest[] = people.map((p) => ({ id: p.id, name: p.name, color: p.color, hat: p.hat, out: false, moved: moved.includes(p.id) }));
  const push = (id: string) => setMoved((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  const club = (
    <ClubStage
      wide={tv}
      guests={guests}
      show={show}
      lit={litSign({ zh, round: n, pose, part, fresh: tune?.fresh ?? null, fooled, song: tune?.song })}
      cut={cutSign(zh, wood ? pose : -1)}
      label={zh ? "舞池里的每个人" : "Everyone on the dance floor"}
      view={view}
      onPush={!tv && wood ? push : undefined}
      sound={sound}
    />
  );
  const line =
    phase === "end"
      ? zh ? "三次都停完了，谁动了？" : "That was the third stop. Who moved?"
      : wood
        ? tv ? (zh ? "别动！" : "Don't move!") : zh ? "谁动了？点一下推倒他" : "Who moved? Tap to push them over"
        : pose >= 0
          ? `${zh ? "音乐一停，摆：" : "When it stops, strike: "}${poseName(pose, zh)}`
          : zh ? "跳！音乐一停就别动" : "Dance! When it stops, don't move";
  const stops = (
    <ol className="tg-stops" aria-label={zh ? `第 ${n} 次，一共 ${STOPS} 次` : `Stop ${n} of ${STOPS}`}>
      {Array.from({ length: STOPS }, (_, i) => (
        <li key={i} data-now={i === n - 1 || undefined} data-had={i < n - 1 || (i === n - 1 && wood) || undefined} />
      ))}
    </ol>
  );
  const splash = phase === "freeze" ? <Splash k={n}>{zh ? "木头人！" : "Freeze!"}</Splash> : phase === "end" ? <Splash k="end" tone="good">{zh ? "停！" : "Done!"}</Splash> : null;
  if (tv)
    return (
      <div className="tvx tvfz tg-club" data-phase={phase}>
        {club}
        <div className="tvfz-view" ref={view} />
        {splash}
        <div className="tvfz-foot">
          {stops}
          <p className="tvfz-line">{line}</p>
        </div>
      </div>
    );
  return (
    <div className="fz is-club tg-club" data-phase={phase}>
      {club}
      {splash}
      <BitTop lang={lang} onQuit={() => onOver("done")}>
        {stops}
      </BitTop>
      <div className="fz-view" ref={view} />
      <div className="fz-foot">
        <p className="fz-line is-ask">{line}</p>
        {phase === "freeze" ? <HoldBar endsPerf={cutAt + (tune?.hold ?? 0)} ms={tune?.hold ?? 1} /> : <span className="fz-hold is-done" />}
      </div>
    </div>
  );
}
