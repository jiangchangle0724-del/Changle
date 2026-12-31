import { Check, Clapperboard, Eye, Feather, Film, Hand, Mic, Sparkles, Star } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { GROUPS, KINDS, pkStyle } from "../../data/dramaKit";
import { READ_PASS, readKind } from "../../data/dramaReadingKinds";
import { Clauses } from "../../home/wish/Clauses";
import { gsap, reduced } from "../../lib/anim";
import { sfx } from "../../lib/sfx";
import { SeatFace } from "../../online/People";
import { useCue, useReached, useRoom } from "../../online/RoomContext";
import { BRIEF_MS, NG_REHEARSE } from "../../shared/dramaTimes";
import type { DramaView } from "../../shared/protocol";
import { usePenaltyText } from "../../store";
import { Bi, FacesIn, RoundTag, TvClock, TvShow, useArrivals, useConfetti, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { Backdrop, billed, Cast, clockText, Curtain, eagleLine, headlineOf, MiniMask, ngPoints, quietNote, readBar, stageOf, creditOf, dressIn, dressOf, TwistBanner, useStartle, useSweep, type Actor } from "./parts";
import { Press } from "./press";
import { useBook } from "./book";
import { Spill } from "./living";
import { lookOf, stepOf, useFoley, useStaging, type Look } from "./scape";
import { useDramaMusic } from "./score";
import { CallBanner, lockedText, moodTags, useLiveCalls } from "./calls";
import { moodFaces, revealMoods, twistFaces, useReaderFace } from "./moods";
import { useActCue, useTalking, useTwistHold } from "./Act";
import { Casting, castingWait, useCasting } from "./Casting";
import { Slips, Writing } from "./Own";
import { Posters, showOf, summary } from "./Setup";
import { ASK_GAP_MS, type LiveCue } from "./cues";
import { Ktv, ktvMs } from "./Ktv";
import { colorOfSeat } from "./Puppet";
import { narrate, useNarration, useStepsAloud } from "./narrator";
import { TvFilm } from "./film";
import { NgBoard } from "./NgBoard";
import { useNgShow } from "./ngSound";
import { TvNgAct, TvNgBrief, TvTeams } from "./TvNg";
import { TossLayer } from "./toss";
import { CHAMPAGNE } from "./Gala";
import { TvCeremony } from "./TvCeremony";
import type { Clip } from "./replay";
import { CameraPanel, RecLight, useCamera, useFilming, VoteReplay, type Camera } from "./TvReplay";
import { dramaSfx } from "./sound";
import "../../styles/drama.css";
import "../../styles/tv-drama.css";

const VOTE_MS = 50_000;

/**
 * 戏精大赏 on the big screen: the theatre. The playbill and who plays whom while the actors read
 * their cards; the curtain opens on the set with the cast on stage, the slate, the clock, the plot
 * twist slamming in; the curtain closes for the vote (who has voted shows, never for whom); the
 * spotlight and the mask come down on the culprit, every card turns over, the best actor takes
 * the trophy; the curtain call on the podium. Nobody's card is on this screen before the reveal.
 */
export default function TvDrama({ v, sound }: TvViewProps<DramaView>) {
  const { zh } = useLang();
  const { seat, name, players } = useSeats();
  const { now, g } = useRoom();
  // the scene's lines: they come as it's dealt
  useBook(v);
  // everyone on stage is a puppet in their role's costume (or their own drawn figure)
  const actors: Actor[] = v.cast.map((c) => {
    const s = seat(c.pid);
    return { pid: c.pid, role: c.role, name: name(c.pid), face: (size: number) => <SeatFace seat={s} size={size} />, seat: s ?? { id: c.pid, name: name(c.pid), on: false }, ...dressIn(c) };
  });

  // the house bells, then the game's theme off stage and the scene's own music on it, on the
  // same beat as any phone that plays it too
  useCue(v.phase === "brief", () => {
    if (!sound) return;
    dramaSfx.chimes();
    dramaSfx.deal();
  });
  // 名场面录像回放: this screen's camera, when someone turns it on here; the music rests while a replay plays
  const cam = useCamera();
  useFilming(v, cam, name);
  const [replaying, setReplaying] = useState(false);
  const clips = useMemo(() => {
    const reel = cam.reel.current;
    if (v.phase !== "end" || !reel) return [];
    // (不 NG 挑战: an act is several teams' goes, so two from each, in the order they happened)
    return cam.acts.current.slice(-5).flatMap((a) =>
      reel
        .best(a.key, v.way === "ng" ? 2 : 1)
        .sort((x, y) => x.moment.at - y.moment.at)
        .map((clip): { clip: Clip; title: string } => ({ clip, title: billed(a.title, zh) })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase === "end", v.round, cam.state]);
  // 跟读: the line the act is on, and the twist's own moment before the next one
  const cue = useActCue(v);
  const hold = useTwistHold(v, cue, now);
  // 现场声 and 活的布景: the place, the effects, the music, and how the set is lit
  const staging = useStaging(v);
  useDramaMusic(v, sound && !replaying && !v.film, now, { st: staging, cue, alone: true });
  useFoley(v, staging, cue, sound && !v.film, now);
  // 旁白: the premise, the twist, the calls, the culprit (the awards: TvCeremony)
  useNarration(v, sound && v.voice !== false && v.phase !== "end" && !v.film, zh, name, castingWait(v, players.length));
  useStepsAloud(v, sound, zh);
  // 不 NG 挑战: the buzzer, the slate, the director
  const ng = v.ng?.act ?? null;
  useNgShow(v, ng, sound && !v.film, v.voice !== false, zh, now);
  // 看原片: 「先看一眼原片！」, and it has the screen (and the sound) to itself
  useEffect(() => {
    if (!v.film || !sound || v.voice === false || v.phase !== "brief") return;
    const id = window.setTimeout(() => narrate(zh ? "zh" : "en", [{ show: "original" }]), 260);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!v.film]);
  useCue(v.phase === "vote", () => {
    if (sound) sfx.applause(1.8, 0.7);
  });

  // a scene runs five minutes or more: its clock reads 5:00, a size smaller to fit the ring, and
  // just the seconds in the last minute
  const clock =
    v.film ? null : v.phase === "brief" ? (
      <TvClock key={`b${v.round}`} endsAt={v.endsAt} total={ng ? NG_REHEARSE : BRIEF_MS} sound={sound} />
    ) : v.phase === "act" && v.cue && (v.cue.kind === "line" || v.cue.kind === "read" || v.cue.kind === "turn") && v.cue.i < v.cue.n ? null : v.phase === "act" && !ng ? (
      // (an act with lines goes at the actors' pace: a clock only for its free minute)
      <TvClock key={`a${v.round}`} endsAt={v.endsAt} total={v.actMs} sound={sound} label={(secs) => (secs >= 60 ? <span className="tvd-clock-long">{clockText(secs)}</span> : secs)} />
    ) : v.phase === "vote" ? (
      <TvClock key={`v${v.round}`} endsAt={v.endsAt} total={VOTE_MS} sound={sound} />
    ) : null;
  const tag =
    v.phase === "setup" ? null : v.phase === "end" ? (
      <RoundTag>{zh ? "谢幕" : "Curtain call"}</RoundTag>
    ) : (
      <RoundTag>
        {zh ? `第 ${v.round} 幕` : `Act ${v.round}`}
        <small>{zh ? ` / 共 ${v.total} 幕` : ` of ${v.total}`}</small>
      </RoundTag>
    );

  // 抽签: when nobody volunteered, the light goes round the names before the story
  const briefAt = v.dealtAt ?? v.endsAt - BRIEF_MS;
  const casting = useCasting(v, players.length, briefAt, now);
  // (不 NG 挑战 has a stage of its own, till the bows)
  const staged = !ng && (v.phase === "brief" || v.phase === "act" || v.phase === "vote" || v.phase === "reveal");
  return (
    <TvShow game="drama" className={`tvd is-${v.phase}`} phase={v.phase} round={tag} clock={clock}>
      {v.own?.writing && <Writing v={v} sound={sound} big />}
      {v.phase === "setup" && !v.own?.writing && <Setup v={v} cam={cam} />}
      {staged && !v.own?.writing && <Theatre v={v} cue={cue} holding={hold.holding} actors={casting.on ? [] : actors} sound={sound} filming={cam.state === "on"} look={lookOf(staging, stepOf(v, cue), v.cast.length)} />}
      {v.phase === "brief" && ng && <TvNgBrief v={v} a={ng} sound={sound} />}
      {v.phase === "act" && ng && <TvNgAct v={v} a={ng} actors={actors} sound={sound} look={lookOf(staging, 0, v.cast.length)} filming={cam.state === "on"} />}
      {v.phase === "brief" && !ng &&
        (casting.on ? (
          <div className="tvd-casting">
            <Casting v={v} ids={players.map((s) => s.id)} actors={actors} nameOf={name} face={(pid, size) => <SeatFace seat={seat(pid)} size={size} />} startedAt={briefAt} now={now} sound={sound} size={104} />
          </div>
        ) : (
          <Brief v={v} sound={sound} />
        ))}
      {v.phase === "act" && cue && <NowPlaying v={v} c={cue} />}
      {v.phase === "act" && cue && <Subtitles v={v} c={cue} actors={actors} holding={hold.holding} sound={sound} />}
      {v.phase === "vote" && <Vote v={v} sound={sound} />}
      {v.phase === "reveal" && v.result && !v.own?.writing && <Truths v={v} actors={actors} />}
      {v.phase === "vote" && cam.state === "on" && <VoteReplay v={v} cam={cam} onPlaying={setReplaying} />}
      {v.phase === "end" && <TvCeremony v={v} sound={sound} clips={clips} onReplay={setReplaying} />}
      {v.film && v.classic && <TvFilm v={v} zh={zh} now={now} say={(rest) => g("film", rest)} />}
    </TvShow>
  );
}

/** Who wrote the scene on now: someone at the table, a name from the public library, or the AI and whose ideas it had. */
function useCredit(v: DramaView) {
  const { name } = useSeats();
  const { zh } = useLang();
  return creditOf(v, name, zh, true);
}

/* ------------------------------------------------------------------ the theatre */

/**
 * One theatre for the whole act, so the curtain is seen to open and close: narrow beside the
 * playbill, the full width while the scene plays. At the reveal the light picks out the culprit.
 */
function Theatre({ v, cue, holding, actors, sound, filming, look }: { v: DramaView; cue: LiveCue | null; holding: boolean; actors: Actor[]; sound: boolean; filming: boolean; look: Look | null }) {
  const r = v.result;
  const reveal = v.phase === "reveal" && !!r;
  const step = useSteps(reveal ? [1.6, 2.9, 3.9] : [], reveal ? `${v.round}-${v.scene?.id ?? v.classic?.id ?? v.read?.id ?? v.pk?.line.zh}` : "");
  const burst = useConfetti();
  const show = v.mode === "show";
  // the reveal's beats, sounded here when this screen plays the show
  useEffect(() => {
    if (!reveal || !r || step === 0) return;
    if (step === 1 && sound) {
      dramaSfx.spotlight();
      // (no votes to count: nobody was caught or fooled, the truth just comes out)
      if (show && !r.quiet) dramaSfx.culprit(r.caught);
      else sfx.versus();
    }
    if (step === 2 && sound) sfx.flip();
    if (step === 3 && r.best.length) {
      if (sound) {
        sfx.crown();
        sfx.applause(2.4, 0.9);
      }
      burst({ x: 0.32, y: 0.4, count: 200, colors: CHAMPAGNE });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  const open = v.phase === "act" || reveal;
  // 台下喊一嗓子: a mood stays on its actor a while, the newest call on its banner; 当场识破: how many
  const { zh } = useLang();
  const { name } = useSeats();
  const { now } = useRoom();
  const { live, fresh } = useLiveCalls(v.calls, now);
  // 朗读: the reader's face goes with the words
  const reader = useReaderFace(v);
  const acting = v.phase === "act";
  const startled = useStartle(acting ? v.twist : null);
  const talking = useTalking(v, cue, now);
  // the reveal's drum roll: the light runs along the cast
  const swept = useSweep(actors, reveal && step === 0 && v.mode !== "read", `${v.round}`);
  // 舞台灯光: the last half minute (a scene with lines has no clock to race: only its free minute)
  const late = useReached(acting && (!cue || cue.free || cue.kind === "beat") ? v.endsAt - 30_000 : null);
  return (
    <div className={`tvd-theatre is-${v.phase} ${!actors.length ? "is-lots" : ""}`}>
      <Spill look={open ? look : null} />
      <Backdrop {...stageOf(v)} live={acting || reveal} twist={acting && !!v.twist} late={acting && late} look={look}>
        {reveal && <div className={`dm-spot-culprit ${step >= 1 && show ? "is-on" : ""}`} aria-hidden="true" />}
        <Cast actors={actors} culprit={reveal && step >= 1 && show ? r!.culprit : null} best={reveal && step >= 3 ? r!.best : []} tags={acting ? moodTags(live, zh) : undefined} moods={acting ? { ...reader, ...(holding && v.twist ? twistFaces(v.cast) : {}), ...moodFaces(live) } : reveal ? revealMoods(v, step) : undefined} speaking={reveal ? swept : acting && !holding ? cue?.who : undefined} talking={acting && talking} dress={dressOf(v)} palace={stageOf(v).kind === "palace"} startled={startled} />
        {/* 台下送花、扔番茄、飘弹幕: the scene's, then the bows' (a fresh stage for them) */}
        {(acting || reveal) && <TossLayer key={v.phase} v={v} sound={sound} zh={zh} big />}
        <Curtain open={open} sound={sound} />
        {acting && <Slate key={v.round} sound={sound} />}
        {/* the twist: its own moment under the stage (Subtitles), then a note on the valance; on the clock
            (a table that isn't using the lines) it slams across the set */}
        {acting && v.twist && !holding && cue && v.cue?.twist != null && cue.i >= v.cue.twist && (
          <p className="tvd-turned">
            <b>{zh ? "剧情反转" : "Plot twist"}</b>
            {zh ? v.twist.zh : v.twist.en}
          </p>
        )}
        {acting && !(cue && v.cue?.twist != null && cue.i >= v.cue.twist) && <TwistBanner twist={v.twist} sound={sound} />}
      </Backdrop>
      {/* above the set, clear of the actors and the twist */}
      {acting && <CallBanner call={fresh} nameOf={name} sound={sound} />}
      {acting && filming && <RecLight />}
      {reveal && r && <Verdict v={v} actors={actors} step={step} />}
      {reveal && r && <Press key={v.round} v={v} actors={actors} nameOf={name} sound={sound} voice={sound && v.voice !== false} big />}
    </div>
  );
}

/** Steps of a moment, on this screen's clock from when it arrived (timers, so a busy screen keeps time). */
function useSteps(marks: number[], key: string) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!marks.length) return setStep(0);
    if (reduced()) return setStep(marks.length);
    setStep(0);
    const timers = marks.map((m, i) => window.setTimeout(() => setStep(i + 1), m * 1000));
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return step;
}

/** The slate that opens every scene: clap, "Action!". */
function Slate({ sound }: { sound: boolean }) {
  const { zh } = useLang();
  const ref = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(false);
  useLayoutEffect(() => {
    if (sound) {
      dramaSfx.clapper();
      window.setTimeout(() => sfx.showtime(0.8), 260);
    }
    const el = ref.current;
    if (!el || reduced()) {
      const id = window.setTimeout(() => setGone(true), 900);
      return () => window.clearTimeout(id);
    }
    const tl = gsap.timeline({ onComplete: () => setGone(true) });
    tl.fromTo(el, { scale: 0.5, opacity: 0, rotate: -8 }, { scale: 1, opacity: 1, rotate: -3, duration: 0.4, ease: "back.out(2)" })
      .fromTo(el.querySelector(".tvd-slate-top"), { rotate: -28 }, { rotate: 0, duration: 0.18, ease: "power4.in" }, 0.12)
      .to(el, { scale: 1.25, opacity: 0, duration: 0.45, ease: "power2.in" }, 1.3);
    return () => {
      tl.kill();
    };
    // once per scene
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (gone) return null;
  return (
    <div className="tvd-slate" ref={ref} aria-hidden="true">
      <span className="tvd-slate-top">
        <Clapperboard size={40} strokeWidth={2.2} />
      </span>
      <strong>{zh ? "开拍！" : "Action!"}</strong>
    </div>
  );
}

/* ------------------------------------------------------------------ before the show */

function Setup({ v, cam }: { v: DramaView; cam: Camera }) {
  const { zh } = useLang();
  const pen = usePenaltyText();
  const { players } = useSeats();
  // one person at the table: monologues and readings, the room guessing out loud
  const alone = players.length === 1;
  const keen = players.filter((s) => v.want?.[s.id] === "act");
  return (
    <>
      <div className="tvd-theatre is-setup">
        <Posters mode={showOf(v)} big line={v.ng ? { zh: "不 NG 挑战：和原片一模一样，最快的队赢", en: "One take: just like the original, and fast" } : undefined} />
      </div>
      <aside className="tvd-side tvd-bill">
        <p className="tvd-act">{zh ? "今晚上演" : "Tonight"}</p>
        <ul className="tvd-chips">
          {summary(v, pen, zh).map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        {v.own && <Slips v={v} />}
        <TvTeams v={v} />
        {keen.length > 0 && !v.ng && (
          <div className="tvd-keen">
            <p>
              <Hand size={26} strokeWidth={2.4} aria-hidden="true" />
              {zh ? "要上台的" : "Going on stage"}
            </p>
            <FacesIn seats={keen} size={64} />
          </div>
        )}
        {/* (ideas are coming in: nobody needs telling, and the slips want the room) */}
        {!v.own?.ideas.length && !v.ng && (
          <p className="tvd-note">
            <Clauses>
              {v.own
                ? zh
                  ? "拿出手机，丢一个点子：一个人、一件怪事、一句话。"
                  : "Phones out: throw in an idea. A person, a mishap, a sentence."
                : alone
                  ? zh
                    ? "一个人也能演：独角戏或者朗读，大家看着大屏幕一起喊答案。"
                    : "One person can play too: monologues or readings. Everyone shouts the answer at the screen."
                  : keen.length
                    ? zh ? "还想上台的，在手机上点「我要上台」" : "Want in? Tap “I'll act” on your phone"
                    : zh ? "想上台的，在手机上点「我要上台」。没人点就抽签！" : "Tap “I'll act” on your phone to go on. Nobody? We'll draw lots!"}
            </Clauses>
          </p>
        )}
        <CameraPanel cam={cam} />
        <p className="tvd-wait">{v.own ? (zh ? "点子够了，主人就开写" : "Ideas in? The host gets it written") : zh ? "等主人开演" : "Waiting for the host to raise the curtain"}</p>
      </aside>
    </>
  );
}

/* ------------------------------------------------------------------ reading the cards */

function Brief({ v, sound }: { v: DramaView; sound: boolean }) {
  const { zh, tr } = useLang();
  const { seat } = useSeats();
  const credit = useCredit(v);
  useArrivals(v.ready, sound);
  return (
    <aside className="tvd-side tvd-bill">
      <Bill v={v} credit={credit} />
      {v.mode === "pk" ? (
        // a duel: how each style is played, for the room to watch for (and the duelists to check)
        <ul className="tvd-roster">
          {v.cast.map((c) => (
            <li key={c.pid} className={v.ready.includes(c.pid) ? "is-ready" : ""}>
              <SeatFace seat={seat(c.pid)} size={46} />
              <span className="tvd-roster-main">
                <strong>{tr(c.role)}</strong>
                <small>{seat(c.pid)?.name ?? "?"}</small>
                <em className="tvd-roster-how">{tr(pkStyle(c.role)?.how ?? c.role)}</em>
              </span>
            </li>
          ))}
        </ul>
      ) : v.options ? null : (
        // (the stage already says who plays whom: here, only who has read their card)
        <div className="tvd-ready">
          <ul>
            {v.cast.map((c) => (
              <li key={c.pid} className={v.ready.includes(c.pid) ? "is-ready" : ""}>
                <SeatFace seat={seat(c.pid)} size={52} />
                <i>
                  <Check size={18} strokeWidth={4} aria-hidden="true" />
                </i>
              </li>
            ))}
          </ul>
          <p>{v.mode === "read" ? (zh ? "正在默读……" : "Reading it over...") : zh ? "演员在看身份牌……" : "The actors are peeking at their cards..."}</p>
        </div>
      )}
    </aside>
  );
}

/** The scene's title, who wrote it, its set-up and what the audience is hunting for. */
function Bill({ v, credit }: { v: DramaView; credit: string | null }) {
  const { zh, tr } = useLang();
  const kind = KINDS.find((k) => k.key === v.scene?.kind);
  const group = GROUPS.find((x) => x.key === v.scene?.group);
  return (
    <>
      <p className="tvd-act">
        {v.mode === "pk"
          ? zh
            ? "演技 PK"
            : "Acting duel"
          : v.mode === "classic"
            ? zh
              ? "名场面"
              : "Famous scene"
            : v.read
              ? `${zh ? "朗读" : "Read aloud"} · ${tr(readKind(v.read.kind)?.name ?? { zh: "", en: "" })}`
              : kind
                ? tr(kind.name)
                : zh
                  ? "本幕"
                  : "This act"}
        {group && ` · ${tr(group.name)}`}
      </p>
      {v.read && (
        <>
          <h1 className="tvd-title">
            <Bi t={v.read.title} />
          </h1>
          <p className="tvd-setup">{tr(readKind(v.read.kind)?.how ?? v.read.how)}</p>
          <p className="tvd-hunt">
            <Mic size={26} strokeWidth={2.4} aria-hidden="true" />
            {tr(v.read.how)}
          </p>
        </>
      )}
      {v.scene && (
        <>
          <h1 className="tvd-title">
            <Bi t={v.scene.title} />
          </h1>
          {credit && (
            <p className="tvd-credit">
              <Feather size={24} strokeWidth={2.4} />
              {zh ? `编剧：${credit}` : `Written by ${credit}`}
            </p>
          )}
          <p className="tvd-setup">{tr(v.scene.setup)}</p>
          <p className="tvd-hunt">
            <MiniMask />
            {v.options ? (zh ? "台上的人藏着一个秘密，是下面哪一个？" : "The actor is hiding one of these. Which?") : zh ? `台上有一个人是「${v.scene.culprit.zh}」` : `One of them is secretly ${v.scene.culprit.en.replace(/^The /, "the ")}`}
          </p>
          {v.options && <SecretList v={v} />}
        </>
      )}
      {v.pk && (
        <>
          <h1 className="tvd-title">
            <Bi t={{ zh: `「${v.pk.line.zh}」`, en: `"${v.pk.line.en}"` }} />
          </h1>
          <p className="tvd-setup">{zh ? "同一句台词，两种演法。观众打星，分低的受罚。" : "Same line, two ways. The audience gives stars; the lower score pays."}</p>
        </>
      )}
      {v.classic && (
        <>
          <h1 className="tvd-title">
            <Bi t={v.classic.title} />
          </h1>
          <p className="tvd-credit">
            <Film size={24} strokeWidth={2.4} />
            <span>{`${tr(v.classic.show)} · ${v.classic.year}`}</span>
          </p>
          <p className="tvd-setup">{tr(v.classic.setup)}</p>
        </>
      )}
    </>
  );
}

/** A monologue's three secrets; at the reveal, the votes for each and the real one marked. */
function SecretList({ v, counts, answer }: { v: DramaView; counts?: Record<string, number>; answer?: number | null }) {
  const { zh, tr } = useLang();
  return (
    <ol className="dm-secret-results tvd-secrets">
      {(v.options ?? []).map((o, i) => (
        <li key={i} className={answer === i ? "is-true" : ""}>
          <span className="dm-secret-mark" aria-hidden="true">
            {String.fromCharCode(65 + i)}
          </span>
          <span>
            {tr(o)}
            {answer === i && <strong>{zh ? "（真的）" : " (the real one)"}</strong>}
          </span>
          {counts && <small className="tabular">{zh ? `${counts[String(i)] ?? 0} 票` : `${counts[String(i)] ?? 0} ${counts[String(i)] === 1 ? "vote" : "votes"}`}</small>}
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------------------------------------------ the scene */

/**
 * 跟读 on the big screen (Dec 21): whoever has the line, and their words as they say them, the way a TV
 * drama's subtitles go: the line, then the question it ends on. A scene in the actors' own words
 * shows the story's step instead, and a reading its lines, the last one fading above. (The words
 * come up as they're said, never before: no joke is read out early.) 剧情反转 has the place to itself
 * while it's read out, so nobody's face is covered.
 */
function Subtitles({ v, c, actors, holding, sound }: { v: DramaView; c: LiveCue; actors: Actor[]; holding: boolean; sound: boolean }) {
  const { tr, zh } = useLang();
  const { now } = useRoom();
  const who = actors.find((a) => a.pid === c.who);
  const to = actors.find((a) => a.pid === c.to);
  const key = `${v.round}|${c.i}|${c.at}`;
  // how long the words had been going when this screen got them (less than nothing: in a moment)
  const since = useRef({ key: "", ms: 0 });
  if (since.current.key !== key) since.current = { key, ms: now() - c.starts };
  const at = since.current.ms;
  const say = c.say ? tr(c.say) : "";
  // the question takes the line's place once the line is said
  const askAt = c.ask ? c.starts + ktvMs(say, zh) + ASK_GAP_MS : 0;
  const asking = useReached(askAt || null) && !!askAt;
  if (holding && v.twist) return <Twist twist={tr(v.twist)} zh={zh} sound={sound} fresh={now() - c.at < 2500} />;
  if (c.free)
    return (
      <div className="tvd-sub is-free">
        <strong>{zh ? "自由发挥！" : "Your own words!"}</strong>
        <span>{v.mode === "show" ? (zh ? "台词念完了，看他们怎么收场。谁是坏人，想好了吗？" : "The script's done. Watch them talk their way out. Got your suspect?") : zh ? "再演一会儿，然后打星" : "A little more, then the stars"}</span>
      </div>
    );
  if (c.kind === "beat")
    return (
      <div className="tvd-sub" key={c.i}>
        <span className="tvd-sub-who is-step">
          <strong>{zh ? `第 ${c.i + 1} 步` : `Step ${c.i + 1}`}</strong>
        </span>
        <span className="tvd-sub-words">
          <span className="tvd-sub-say is-beat">{c.beat && tr(c.beat)}</span>
        </span>
      </div>
    );
  const above = c.kind === "read" ? (c.i > 0 && v.read ? tr(v.read.lines[c.i - 1]) : "") : c.kind === "turn" ? (c.trait ? tr(c.trait) : "") : asking ? say : "";
  return (
    <div className="tvd-sub" key={key}>
      {who && (
        <span className="tvd-sub-who" style={{ ["--who" as string]: colorOfSeat(who.seat) } as CSSProperties}>
          <strong>{who.name}</strong>
          <small>{tr(who.role)}</small>
        </span>
      )}
      <span className="tvd-sub-words">
        {above && <span className="tvd-sub-above">{above}</span>}
        {asking && c.ask ? (
          <span className="tvd-sub-say is-ask" key="ask">
            {to && <b>{zh ? `问 ${to.name}` : `To ${to.name}`}</b>}
            <Ktv text={tr(c.ask)} zh={zh} mode="reveal" since={now() - askAt} />
          </span>
        ) : (
          <span className="tvd-sub-say" key="say">
            <Ktv text={c.kind === "turn" ? (zh ? `「${say}」` : `“${say}”`) : say} zh={zh} mode="reveal" since={at} />
          </span>
        )}
      </span>
    </div>
  );
}

/** 剧情反转！, where the subtitles go, curtain red; the actors above it jump. */
function Twist({ twist, zh, sound, fresh }: { twist: string; zh: boolean; sound: boolean; fresh: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!fresh) return;
    let gasp = 0;
    if (sound) {
      dramaSfx.sting();
      gasp = window.setTimeout(() => dramaSfx.gasp(), 900);
    }
    if (ref.current && !reduced()) gsap.fromTo(ref.current, { scale: 1.5, rotate: -4, opacity: 0 }, { scale: 1, rotate: -0.6, opacity: 1, duration: 0.5, ease: "back.out(2)" });
    return () => window.clearTimeout(gasp);
    // once as it lands
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="tvd-turn" ref={ref} role="status">
      <strong>{zh ? "剧情反转！" : "Plot twist!"}</strong>
      <span>{twist}</span>
    </div>
  );
}

/** Along the top while an act plays: the scene, what the room is hunting for, and where the story has got to. */
function NowPlaying({ v, c }: { v: DramaView; c: LiveCue }) {
  const { tr, zh } = useLang();
  const credit = useCredit(v);
  const kind = v.read ? readKind(v.read.kind) : undefined;
  const title = v.scene?.title ?? v.classic?.title ?? v.read?.title;
  const hunt = v.options ? (zh ? "TA 藏着哪个秘密？" : "What are they hiding?") : v.scene ? (zh ? `台上有一个人是「${v.scene.culprit.zh}」` : `One of them is ${v.scene.culprit.en.replace(/^The /, "the ")}`) : null;
  const steps = c.kind === "line" || c.kind === "beat" ? 4 : Math.min(c.n, 16);
  const on = c.kind === "line" || c.kind === "beat" ? c.step : c.i;
  return (
    <div className="tvd-now">
      <p className="tvd-script-head">
        <span>{title ? tr(title) : v.pk ? (zh ? "演技 PK" : "Acting duel") : ""}</span>
        {credit && <small>{zh ? `编剧：${credit}` : `by ${credit}`}</small>}
      </p>
      <p className="tvd-now-hunt">
        {hunt && (
          <small>
            <MiniMask />
            {hunt}
          </small>
        )}
        {kind && (
          <small>
            <Mic size={24} strokeWidth={2.4} aria-hidden="true" />
            {tr(kind.name)}
          </small>
        )}
        {v.classic && <small>{`${tr(v.classic.show)} · ${v.classic.year}`}</small>}
        {v.mode === "show" && (v.locked ?? 0) > 0 && (
          <small className="tvd-locked" key={v.locked}>
            <Eye size={22} aria-hidden="true" />
            {lockedText(v.locked ?? 0, zh, false, true)}
          </small>
        )}
        {steps > 1 && (
          <span className="tvd-sub-steps" aria-hidden="true">
            {Array.from({ length: steps }, (_, i) => (
              <i key={i} className={c.free || i < on ? "is-done" : i === on ? "is-on" : ""} />
            ))}
          </span>
        )}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ the vote */

function Vote({ v, sound }: { v: DramaView; sound: boolean }) {
  const { zh, tr } = useLang();
  const { seat, players } = useSeats();
  useArrivals(v.voted, sound);
  // nobody at the table can vote (one person, on stage): the room shouts, the host's phone reveals
  if (v.crowd)
    return (
      <aside className="tvd-side tvd-ballot">
        <h1 className="tvd-ask">
          <Bi t={{ zh: "大家一起喊", en: "Shout it out" }} />
        </h1>
        {v.scene && (
          <p className="tvd-q">
            <MiniMask />
            {tr(v.scene.ask)}
          </p>
        )}
        {v.options && <SecretList v={v} />}
        <p className="tvd-q">{zh ? "猜好了，在手机上点揭晓" : "Then reveal it on the phone"}</p>
      </aside>
    );
  // the audience votes; with nobody watching, the actors vote on each other
  const audience = v.peer ? players.filter((s) => v.cast.some((c) => c.pid === s.id)) : players.filter((s) => !v.cast.some((c) => c.pid === s.id));
  const voted = audience.filter((s) => v.voted.includes(s.id));
  return (
    <aside className="tvd-side tvd-ballot">
      <h1 className="tvd-ask">
        <Bi t={v.peer ? { zh: "演员互投", en: "The actors vote" } : { zh: "观众投票", en: "The audience votes" }} />
      </h1>
      {v.mode === "show" && v.scene && (
        <p className="tvd-q">
          <MiniMask />
          {tr(v.scene.ask)}
        </p>
      )}
      {v.mode === "show" && v.options && <SecretList v={v} />}
      <p className="tvd-q">
        <Star size={30} strokeWidth={2.4} />
        {v.mode === "show"
          ? zh
            ? "再给每个演员的演技打星"
            : "Then stars for every actor"
          : v.mode === "classic"
            ? zh
              ? "给每个演员打星：谁最像原片？"
              : "Stars for every actor: who got closest to the original?"
            : v.mode === "read" && v.read
              ? tr(readKind(v.read.kind)?.ask ?? { zh: "读得怎么样？", en: "How was that?" })
              : zh
                ? "给两个人打星"
                : "Stars for both of them"}
      </p>
      <p className="tvd-count tabular">
        <b>{voted.length}</b>/{audience.length}
        <small>{zh ? " 交了" : " voted"}</small>
      </p>
      <FacesIn seats={v.voted.map((pid) => seat(pid))} size={58} />
      {/* (a monologue's three secrets take its place) */}
      {v.twist && !v.options && (
        <p className="tvd-twist-note">
          <span>{zh ? "剧情反转" : "Plot twist"}</span>
          {tr(v.twist)}
        </p>
      )}
    </aside>
  );
}

/* ------------------------------------------------------------------ the truth */

function Verdict({ v, actors, step }: { v: DramaView; actors: Actor[]; step: number }) {
  const { zh } = useLang();
  const r = v.result!;
  const readStars = v.mode === "read" ? (r.stars[v.cast[0]?.pid ?? ""] ?? 0) : 0;
  const headline = headlineOf(v, actors, step, zh);
  return (
    <div className="tvd-verdict" data-step={step}>
      {step === 0 && !(r.quiet && v.mode === "read") ? (
        <p className="tvd-drum">{r.ng ? (zh ? "最快的一队是……" : "And the fastest team is…") : v.mode === "read" ? (zh ? "评委打分中……" : "The judges are scoring…") : zh ? "真相是……" : "And the truth is…"}</p>
      ) : (
        <h2 className={`tvd-headline ${r.caught || (v.mode === "read" && readStars >= READ_PASS) ? "is-caught" : ""}`}>{headline}</h2>
      )}
    </div>
  );
}

function Truths({ v, actors }: { v: DramaView; actors: Actor[] }) {
  const { zh, tr } = useLang();
  const { name } = useSeats();
  const r = v.result!;
  const step = useSteps([1.6, 2.9, 3.9], `${v.round}-${v.scene?.id ?? v.classic?.id ?? v.read?.id ?? v.pk?.line.zh}`);
  return (
    <aside className="tvd-side tvd-truths">
      {step >= 1 && v.mode === "show" && v.options && <SecretList v={v} counts={r.quiet ? undefined : r.counts} answer={r.answer ?? null} />}
      {step >= 1 && v.mode === "show" && !v.options && !r.quiet && (
        <p className="tvd-counts">
          {actors.map((a) => (
            <span key={a.pid}>
              {a.name}
              <b className="tabular">{r.counts[a.pid] ?? 0}</b>
            </span>
          ))}
          <small>{zh ? "票" : "votes"}</small>
        </p>
      )}
      {step >= 2 && r.ng ? (
        <NgBoard end={r.ng} losers={step >= 3 ? r.losers : []} nameOf={name} />
      ) : step >= 2 ? (
        <ul className={`tvd-cards n${actors.length}`}>
          {actors.map((a, i) => {
            const c = r.cards[a.pid];
            const st = r.stars[a.pid] ?? 0;
            return (
              <li key={a.pid} className={`${c?.culprit ? "is-culprit" : ""} ${step >= 3 && r.best.includes(a.pid) ? "is-best" : ""}`} style={{ ["--i" as string]: i }}>
                {a.face(54)}
                <span className="tvd-card-main">
                  <strong>
                    {tr(a.role)}
                    <small>{a.name}</small>
                  </strong>
                  {c && v.mode === "show" && (
                    <span className="tvd-card-secret">
                      {c.culprit && <MiniMask />}
                      {tr(c.secret)}
                    </span>
                  )}
                  {c && tr(c.task) && (
                    <span className="tvd-card-task">
                      <Eye size={20} strokeWidth={2.4} />
                      {tr(c.task)}
                    </span>
                  )}
                </span>
                {!r.quiet && (
                  <span className="tvd-card-stars tabular">
                    <Star size={24} strokeWidth={2.4} />
                    {step >= 3 ? st.toFixed(1) : "?"}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="tvd-wait">{r.ng ? (zh ? "成绩马上公布" : "The times are coming up") : v.mode === "show" ? (zh ? "每个人的牌马上翻开" : "Every card turns over in a moment") : r.quiet ? (zh ? "这一幕不打星" : "No stars this act") : zh ? "星星马上揭晓" : "The stars are coming up"}</p>
      )}
      {step >= 3 && <Outcome v={v} actors={actors} />}
    </aside>
  );
}

function Outcome({ v, actors }: { v: DramaView; actors: Actor[] }) {
  const { zh, tr } = useLang();
  const { name } = useSeats();
  const r = v.result!;
  const best = actors.filter((a) => r.best.includes(a.pid));
  const lines: ReactNode[] = [];
  if (r.ng)
    lines.push(
      <p key="ng" className="tvd-note">
        {ngPoints(r, zh)}
      </p>,
    );
  else if (best.length)
    lines.push(
      <p key="best" className="tvd-best">
        <Sparkles size={26} strokeWidth={2.4} />
        {zh ? `本幕${best.length > 1 ? "影帝影后" : "最佳演员"}：` : "Best actor: "}
        <strong>{best.map((a) => a.name).join(zh ? "、" : ", ")}</strong>
      </p>,
    );
  if (r.quiet)
    lines.push(
      <p key="quiet" className="tvd-note">
        {quietNote(v.mode, !!v.crowd, zh, r.left)}
      </p>,
    );
  else if (v.mode === "show")
    lines.push(
      <p key="right" className="tvd-note">
        {r.right.length ? (zh ? `猜对的 ${r.right.length} 人，每人 +1` : `${r.right.length} guessed right: +1 each`) : zh ? "没有人猜对" : "Nobody guessed right"}
        {!r.caught && (zh ? "；坏人逍遥法外 +3" : "; the culprit walks free: +3")}
      </p>,
    );
  if (!r.quiet && v.mode === "show" && r.early?.length)
    lines.push(
      <p key="eagle" className="tvd-note tvd-eagle">
        {eagleLine(r.early, name, zh)}
      </p>,
    );
  const readStars = v.mode === "read" ? (r.stars[v.cast[0]?.pid ?? ""] ?? 0) : 0;
  if (readStars > 0)
    lines.push(
      <p key="bar" className="tvd-note">
        {readBar(readStars, zh)}
      </p>,
    );
  if (r.losers.length && r.penalty)
    lines.push(
      <p key="pen" className="tvd-penalty">
        {zh ? "受罚：" : "Penalty: "}
        <strong>{tr(r.penalty)}</strong>
      </p>,
    );
  return <div className="tvd-outcome">{lines}</div>;
}
