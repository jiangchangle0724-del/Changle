import { Clapperboard, Play, SkipForward, SlidersHorizontal, Undo2, VenetianMask } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { holdBackground } from "../../lib/music";
import { haptic, sfx } from "../../lib/sfx";
import { track } from "../../lib/track";
import { NetFrame } from "../../online/NetFrame";
import { SeatFace } from "../../online/People";
import { useMay } from "../../online/may";
import { useCue, useReached, useRoom } from "../../online/RoomContext";
import { GameExitSheet } from "../../online/TableSheet";
import { Waiting } from "../../online/games/common";
import { BRIEF_MS } from "../../shared/dramaTimes";
import type { DramaView } from "../../shared/protocol";
import { useWakeLock } from "../sensors";
import { Spill } from "./living";
import { lookOf, stepOf, useFoley, useStaging } from "./scape";
import { useDramaMusic, useHeld } from "./score";
import { loadLibrary, onNext, SceneWriter, TableScenes, writeFull } from "./writer";
import { useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { Dock, HoldButton, NextButton, StageBill, StageCut, useActCue, useTalking, useTopOf, useTwistHold } from "./Act";
import { BallotForm } from "./Ballot";
import { CueButtons, CueCard } from "./CueCard";
import { useAlong, useEarOpen } from "./along";
import { Reader, ReaderButtons, ReaderWay } from "./Reader";
import { Backdrop, Cast, Curtain, ReadingCard, Reveal, RoleCard, SceneClock, useStampDue, Slate, stageOf, StoryCard, creditOf, dressIn, dressOf, TwistBanner, useStartle, type Actor, type Face } from "./parts";
import { usePicture } from "./PictureSheet";
import { Press } from "./press";
import { Rules } from "./Rules";
import { DramaActionHost, useSettle } from "./ShellActions";
import { useBook } from "./book";
import { Casting, castingWait, LotsTitle, useCasting, useLanded } from "./Casting";
import { ActorFigure } from "./Puppet";
import { Ideas, nextWritten, WriteButton, Writing } from "./Own";
import { Posters, showConfig, showOf, Tonight } from "./Setup";
import { useSceneWriter } from "./writerAi";
import { WhosOn } from "./StageCall";
import { CallBanner, FromTheHouse, lockedText, moodTags, useLiveCalls } from "./calls";
import { moodFaces, twistFaces, useReaderFace } from "./moods";
import { scriptFor } from "./script";
import { dramaSfx } from "./sound";
import { CheerPill, SayStrip, TossLayer, TossPad, TossRow, type Kind } from "./toss";
import { PhoneFinale, SkipCeremony } from "./ceremony";
import { useNarration, useStepsAloud } from "./narrator";
import { FamousHere, FamousRow, FilmRemote, useFamous } from "./film";
import { ClassicWay, NgBrief, NgDock, NgPlay, Teams, type ActorOf } from "./Ng";
import { useNgShow } from "./ngSound";

export function NetDrama({ v, onLeave }: { v: DramaView; onLeave: () => void }) {
  const { room, me, isHost, g, act, nameOf, now } = useRoom();
  const may = useMay();
  const { lang, sound, family } = useStore();
  const zh = lang === "zh";
  const seats = room?.seats ?? [];
  const [writing, setWriting] = useState(false);
  const [exiting, setExiting] = useState(false);
  // 客厅日报's whole page: here, so that it's still open when the host has moved on
  const [openPage, pageSheet] = usePicture();
  const seat = (id: string) => seats.find((s) => s.id === id);
  const mine = seat(me);
  const player = !!mine && !mine.watch;
  const players = seats.filter((s) => !s.watch);
  const acting = v.cast.some((c) => c.pid === me);
  const face: Face = (pid, size) => <SeatFace seat={seat(pid)} size={size} />;
  // on stage, everyone is a puppet in their role's costume (or their own drawn figure)
  const actors: Actor[] = useMemo(
    () =>
      v.cast.map((c) => {
        const s = seat(c.pid);
        return { pid: c.pid, role: c.role, name: nameOf(c.pid), face: (size: number) => face(c.pid, size), seat: s ?? { id: c.pid, name: nameOf(c.pid), on: false }, ...dressIn(c) };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [v.cast, seats],
  );
  const [slate, setSlate] = useState(false);
  const [peek, setPeek] = useState(false);
  // a ballot sent, taken back to change it
  const [again, setAgain] = useState(false);
  // a card's own button belongs at the bottom, under the thumb (ShellActions.tsx)
  const [actionHost, setActionHost] = useState<HTMLDivElement | null>(null);
  const actionRow = <div className="dm-dock-row" ref={setActionHost} />;
  const credit = creditOf(v, nameOf, zh, true);
  // 现编一出: the AI writes the next act from everyone's ideas; the host's phone does the asking
  const ai = useSceneWriter({ v, send: g, zh, family, on: isHost && !!v.own, only: !!v.own?.only && v.own.only === lang });
  // what this phone reads, for the writer (a room from before this doesn't ask)
  const tongue = v.own?.tongue;
  useEffect(() => {
    if (player && tongue !== undefined && tongue !== lang) g("speak", { lang });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player, tongue, lang]);
  const ideas = (between: boolean) => player && <Ideas v={v} me={me} host={isHost} face={face} ai={isHost ? ai : undefined} between={between} onIdea={(text) => g("idea", { text })} onTake={(n) => g("unidea", { n })} />;

  // 全家模式 on the host's phone: nothing spicy at their table
  useEffect(() => {
    if (family && isHost && v.level === "spicy") g("config", { level: "all" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [family, isHost, v.level, v.phase]);

  // the host's phone brings a dozen scenes from the public library, once
  const libAsked = useRef(false);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryFailed, setLibraryFailed] = useState(false);
  const [libraryAttempt, setLibraryAttempt] = useState(0);
  useEffect(() => {
    if (!isHost || v.lib > 0 || libAsked.current) return;
    libAsked.current = true;
    const ctl = new AbortController();
    let settled = false;
    setLibraryLoading(true);
    setLibraryFailed(false);
    void loadLibrary(zh ? "zh" : "en", seats, ctl.signal).then(
      (chunks) => { if (!ctl.signal.aborted) chunks.forEach((scenes) => g("lib", { scenes })); },
      () => { if (!ctl.signal.aborted) setLibraryFailed(true); },
    ).finally(() => { settled = true; if (!ctl.signal.aborted) setLibraryLoading(false); });
    return () => { ctl.abort(); if (!settled) libAsked.current = false; setLibraryLoading(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHost, v.lib, libraryAttempt]);
  // 不 NG 挑战: the teams, and the act on now
  const ng = v.ng?.act ?? null;
  const actorOf: ActorOf = (pid, role) => ({ pid, role, name: nameOf(pid), face: (size) => face(pid, size), seat: seat(pid) ?? { id: pid, name: nameOf(pid), on: false } });
  // who's on stage next: each player says for themselves
  const whosOn = v.ng ? player && <Teams v={v} me={me} host={isHost} nameOf={nameOf} face={face} send={g} /> : player && <WhosOn v={v} ids={players.map((s) => s.id)} nameOf={nameOf} face={face} me={me} onWant={(want) => g("want", { want })} />;
  const blocked = v.next ? !v.next.ok : false;
  const stampDue = useStampDue(v.stampAt, now);
  // the awards are on: how to skip them
  const [gala, setGala] = useState<(() => void) | null>(null);
  // one person at the table: monologues and readings, the room guessing out loud
  const alone = players.length === 1;
  const tableScenes = (leave: (then: () => void) => void) => player && <TableScenes v={v} me={me} isHost={isHost} nameOf={nameOf} onWrite={() => leave(() => setWriting(true))} onRemove={(id) => g("unwrite", { id })} library={{ loading: libraryLoading, failed: libraryFailed, retry: () => { libAsked.current = false; setLibraryAttempt((n) => n + 1); } }} few={players.length < 3} full={writeFull(v, me, zh)} />;

  // the scene's lines, and how to play each role: they come as it's dealt
  useBook(v);
  // the scene has its own sound: the lounge music waits
  useEffect(() => holdBackground(), []);
  // phones that sleep through the scene make the vote wait for them: the screens stay on
  useWakeLock(v.phase !== "setup" && v.phase !== "end");
  // 跟读: the line the act is on, and the twist's own moment before the next one
  const cue = useActCue(v);
  const hold = useTwistHold(v, cue, now);
  const talking = useTalking(v, cue, now);
  // a double tap's second tap would press what comes up in the same place (交卷, then 现在揭晓 before
  // the others have voted; 说完了, then the next line gone too)
  const settle = useSettle(`${v.round}|${v.phase}|${v.mode === "read" ? "" : (cue?.i ?? "")}|${hold.holding}|${v.voted.length > 0}|${!!v.myVote}|${v.ready.includes(me)}|${ng ? `${ng.turn}${ng.stage}` : ""}|${v.cast.map((c) => c.pid).join(",")}`);
  useCue(v.phase === "brief", () => {
    dramaSfx.chimes();
    dramaSfx.deal();
  });
  // the game's theme off stage, the scene's own music on it, every phone on the same beat; with a
  // big screen at the table, the music plays there instead
  const screen = useHeld((room?.screens ?? 0) > 0, 5000);
  // 朗读: the reader's phone goes along with them (their voice, or at a pace), and makes no sound while it listens
  const along = useAlong(v, cue, acting, zh, now, (to) => g("cue", { at: v.cue?.i ?? 0, to }), () => g("cut"));
  const listening = useEarOpen() && (v.phase === "brief" || v.phase === "act");
  // 看原片: on the big screen when there is one, with this phone as its remote; else on this phone
  const famous = useFamous(v, screen, (rest) => g("film", rest), acting || isHost ? { steps: (on) => g("steps", { on }), say: () => g("cue", { at: v.cue?.i ?? 0, again: true }) } : null);
  // (the big screen has gone with the original on it: the host's phone lets the table go on)
  const lost = !!v.film && !screen && isHost;
  useEffect(() => {
    if (lost) g("film", { do: "close" });
  }, [lost, g]);
  // 现场声: every phone has the music, on the same beat; the place and the effects come from the host's
  const staging = useStaging(v);
  // 朗读: the reader's face goes with the words
  const reader = useReaderFace(v);
  const quiet = !sound || screen || listening || famous.watching;
  useDramaMusic(v, !quiet, now, { st: staging, cue });
  // (朗读: from a phone that isn't being read from, which may be listening, and then can't make a sound)
  const plays = v.mode === "read" ? players.find((p) => p.on && !v.cast.some((c) => c.pid === p.id))?.id : undefined;
  useFoley(v, staging, cue, !quiet && (plays ? plays === me : isHost), now);
  // 抽签: when nobody volunteered, the light goes round the names before the story, on every screen
  const briefAt = v.dealtAt ?? v.endsAt - BRIEF_MS;
  const casting = useCasting(v, players.length, briefAt, now);
  const landed = useLanded(v, briefAt, now, casting.on);
  // 旁白: with no big screen, the host's phone reads the premise, the twist, the calls, the culprit
  useNarration(v, sound && !screen && !listening && !famous.watching && isHost && v.voice !== false && v.phase !== "end", zh, nameOf, castingWait(v, players.length));
  useStepsAloud(v, sound && !screen && isHost, zh);
  useNgShow(v, ng, sound && !screen && !famous.watching && isHost, v.voice !== false, zh, now);
  useCue(v.phase === "act", () => {
    setSlate(true);
    setPeek(false);
  });
  useCue(v.phase === "vote", () => sfx.applause(1.8, 0.7));
  useCue(v.phase === "end", () => sfx.win());
  // after an act, or at the curtain call: play it another way (the setup, scores kept), or back to
  // the lobby for another game (mid-show it asks first, as the back arrow does)
  const elsewhere = (
    <div className="dm-two">
      <button type="button" className="dm-act-link" disabled={stampDue} onClick={settle(() => g("setup"))}>
        <SlidersHorizontal size={16} aria-hidden="true" />
        {zh ? "换个玩法" : "Change the setup"}
      </button>
      <button type="button" className="dm-act-link" onClick={settle(() => (v.phase === "end" ? act({ a: "end" }) : setExiting(true)))}>
        <Undo2 size={16} aria-hidden="true" />
        {zh ? "回到桌上" : "To the table"}
      </button>
    </div>
  );

  // 台下喊一嗓子: the calls still up (a mood stays on its actor a while), the newest on its banner
  const { live, fresh } = useLiveCalls(v.calls, now);
  const startled = useStartle(v.phase === "act" ? v.twist : null);
  // 新手: this actor's lines, under the card (on stage, 跟读 puts them up one at a time)
  const myRole = v.cast.find((c) => c.pid === me);
  const myScript = scriptFor(v, me);
  const audience = players.filter((s) => !v.cast.some((c) => c.pid === s.id)).length;
  // the audience votes; with nobody watching, the actors do, on each other
  const voter = player && (v.peer ? acting : !acting);
  const voters = v.peer ? v.cast.length : audience;
  // 台下送花、扔番茄、飘弹幕: anyone watching, at whoever is still on stage
  const on = actors.filter((a) => !!seat(a.pid));
  const toss = (kind: "rose" | "tomato", to: string) => g("toss", { kind, to });
  const say = (line: { p: number } | { t: string }) => g("say", line);
  const house = player && !acting && on.length > 0;
  // what this phone can do about the line the act is on
  const turn = !cue || !acting ? null : cue.free || cue.kind === "beat" || cue.who === me ? "mine" : cue.next === me ? "next" : "cast";
  const next = (back?: boolean) => cue && g("cue", { at: cue.i, ...(back ? { back: true } : {}) });
  // what the house has just called for from whoever has the line
  const asked = [...live].reverse().find((c) => c.kind === "mood" && c.to === (cue?.who ?? me)) ?? null;
  // whom the house throws at: whoever has the line, until they tap someone else on the stage
  const [held, setHeld] = useState<Kind>("rose");
  const [aim, setAim] = useState<{ pid: string; at: number } | null>(null);
  const target = on.find((a) => aim && a.pid === aim.pid && (aim.at === cue?.i || !cue?.who)) ?? on.find((a) => a.pid === cue?.who) ?? on[0];
  const thrown = useRef(0);
  const pick = (pid: string) => {
    setAim({ pid, at: cue?.i ?? 0 });
    if (performance.now() - thrown.current < 260) return;
    thrown.current = performance.now();
    haptic(8);
    toss(held, pid);
  };
  // 舞台灯光: the last half minute (a scene with lines has no clock to race: only its free minute)
  const clocked = !cue || cue.free || cue.kind === "beat";
  const late = useReached(v.phase === "act" && clocked ? v.endsAt - 30_000 : null);
  const act_ = v.phase === "act";
  // the act has only just begun: the curtain is seen to open
  const rising = act_ && now() - (v.endsAt - v.actMs) < 4000;
  const stage = (open: boolean, lit: boolean, extra?: ReactNode) => (
    <div className={`dm-stagebox ${v.phase === "brief" ? "is-brief" : ""}`}>
      <Spill look={lit ? lookOf(staging, stepOf(v, cue), v.cast.length) : null} />
      <Backdrop {...stageOf(v)} live={lit} twist={act_ && !!v.twist} late={act_ && late} look={lookOf(staging, stepOf(v, cue), v.cast.length)}>
        <Cast
          actors={actors}
          tags={act_ ? moodTags(live, zh) : undefined}
          moods={act_ ? { ...reader, ...(hold.holding && v.twist ? twistFaces(v.cast) : {}), ...moodFaces(live) } : undefined}
          speaking={act_ && !hold.holding ? cue?.who : undefined}
          talking={talking}
          dress={dressOf(v)}
          palace={stageOf(v).kind === "palace"}
          startled={startled}
          onPick={act_ && house ? pick : undefined}
          aimed={act_ && house ? target?.pid : undefined}
          waiting={v.phase === "brief" && casting.on ? v.cast.map((c) => c.pid).filter((pid) => !landed.includes(pid)) : undefined}
        />
        {act_ && <TossLayer v={v} sound={sound && !screen} zh={zh} />}
        <Curtain open={open} rise={rising} />
        {act_ && <StageBill v={v} credit={credit} nameOf={nameOf} face={face} onScape={acting || isHost ? (on) => g("scape", { on }) : undefined} />}
        {extra}
        {/* (its own moment on the card, unless it came on the clock) */}
        {act_ && cue && v.cue?.twist != null && cue.i < v.cue.twist && <TwistBanner twist={v.twist} />}
        {act_ && <CallBanner call={fresh} nameOf={nameOf} me={me} acting={acting} sound={sound && !screen} />}
      </Backdrop>
    </div>
  );
  useTopOf(`${v.round}|${v.phase}|${!!v.own?.writing}`);

  const myCard = (look: boolean) => v.me && myRole && (
    <RoleCard
      key={`${v.round}-${me}`}
      inShell
      role={myRole.role}
      brief={myRole.brief}
      card={v.me}
      culprit={v.scene?.culprit ?? null}
      pk={v.mode === "pk"}
      line={v.pk?.line}
      sceneId={v.scene?.id}
      first={myRole.first ?? null}
      see={v.classic ?? null}
      script={myScript}
      solo={!!v.options}
      figure={<ActorFigure seat={mine ?? { id: me, name: nameOf(me), on: true }} role={v.mode === "pk" ? v.me.secret : (dressIn(myRole).dress ?? myRole.role)} palace={stageOf(v).kind === "palace"} />}
      onDone={look ? undefined : () => g("ready")}
      doneLabel={zh ? "看好了，准备上台" : "Got it. Ready"}
    />
  );
  // the host's two ways out of the cards: on with it, or another scene
  const hurry = isHost && (
    <div className="dm-two">
      <button type="button" className="dm-act-link" onClick={settle(() => g("skip", { tv: screen }))}>
        <SkipForward size={16} aria-hidden="true" />
        {v.mode === "read" || ng ? (zh ? "换一段" : ng ? "Another scene" : "Another piece") : zh ? "换个剧本" : "Another scene"}
      </button>
      <button type="button" className="dm-act-link" onClick={settle(() => g("go"))}>
        <Clapperboard size={16} aria-hidden="true" />
        {ng ? (zh ? "不等了，开拍" : "Start without waiting") : zh ? "不等了，直接开演" : "Start without waiting"}
      </button>
    </div>
  );
  return (
    <FamousHere.Provider value={famous.here}>
    <DramaActionHost.Provider value={actionHost}>
    {/* (its own button at the bottom, under the thumb, in place of the reactions row) */}
    <NetFrame title={GAME_BY_ID.drama.name} rules={<Rules />} onLeave={onLeave} dock={false} follow={false}>
      <div className={`dm ${act_ ? "is-acting" : v.phase === "setup" ? `is-setup ${v.own ? "is-own" : v.ng ? "is-ng" : ""}` : ""}`}>
        {screen && <FilmRemote v={v} send={(rest) => g("film", rest)} now={now} />}
        {famous.sheet}
        {v.own?.writing && (
          <>
            <Writing v={v} sound={sound && !screen && isHost} />
            <Dock>
              {isHost ? (
                <button type="button" className="btn btn-ghost btn-lg" onClick={ai.stop}>
                  {zh ? "先不写了" : "Never mind"}
                </button>
              ) : (
                <Waiting>{zh ? "写好马上开演" : "On stage as soon as it's done"}</Waiting>
              )}
            </Dock>
          </>
        )}

        {v.phase === "setup" && !v.own?.writing && (
          <>
            <Posters mode={showOf(v)} onMode={isHost ? (show) => g("config", showConfig(show)) : undefined} />
            <ClassicWay v={v} onWay={isHost ? (way) => g("config", { way }) : undefined} />
            {v.own ? ideas(false) : !v.ng && <Tonight cfg={v} onChange={isHost ? (c) => g("config", c) : undefined} first={onNext(v)} more={tableScenes} />}
            {whosOn}
            {v.ng && <Tonight cfg={v} onChange={isHost ? (c) => g("config", c) : undefined} />}
            {v.own && <Tonight cfg={v} onChange={isHost ? (c) => g("config", c) : undefined} />}
            {alone && !v.ng && (
              <p className="dm-wait-note">
                {zh ? "一个人也能演：独角戏或者朗读，屋里的人一起喊答案。" : "On your own you can still play: monologues or readings, and the room shouts its guesses."}
              </p>
            )}
            {!isHost && player && !v.own && !v.ng && tableScenes((then) => then())}
            <Dock>
              {isHost && v.own ? (
                <WriteButton v={v} ai={ai} blocked={blocked} onBook={() => g("start")} />
              ) : isHost ? (
                <button type="button" className="btn btn-primary btn-lg" disabled={blocked} onClick={settle(() => g("start", { tv: screen }))}>
                  <Play size={18} aria-hidden="true" />
                  {blocked && v.ng ? (zh ? "不 NG 挑战要 4 个人" : "It takes four of you") : blocked ? (alone && (v.mode === "pk" || v.mode === "classic") ? (zh ? "一个人只能演独角戏和朗读" : "On your own: monologues and readings") : zh ? "还没人上台" : "Nobody's on stage yet") : zh ? "开演" : "Curtain up"}
                </button>
              ) : (
                <Waiting>{v.own ? (zh ? "点子够了，主人就开写" : "Ideas in? The host gets it written") : zh ? "等主人开演" : "Waiting for the host to start"}</Waiting>
              )}
            </Dock>
          </>
        )}

        {v.phase === "brief" && ng && (
          <>
            <NgBrief v={v} a={ng} me={me} nameOf={nameOf} actorOf={actorOf} send={g} />
            {hurry}
            <Dock>
              {v.ng!.teams.some((t, k) => t.includes(me) && !ng.ready.includes(k)) ? (
                <button type="button" className="btn btn-primary btn-lg" disabled={!!v.film} onClick={settle(() => g("ready"))}>
                  {v.film ? (zh ? "先看原片" : "Watch the original first") : zh ? "我们准备好了" : "Our team's ready"}
                </button>
              ) : (
                <Waiting>{zh ? `等别的队（${ng.ready.length}/${v.ng!.teams.length}）` : `Waiting for the others (${ng.ready.length}/${v.ng!.teams.length})`}</Waiting>
              )}
            </Dock>
          </>
        )}

        {v.phase === "brief" && !ng &&
          (acting && !casting.on && !v.ready.includes(me) ? (
            <>
              {v.mode === "read" && v.read ? <ReadingCard key={`${v.round}-${me}`} r={v.read} inShell onDone={() => g("ready")} doneLabel={zh ? "准备好了，开始读" : "Ready to read"} scape={v.scape !== false} onScape={(on) => g("scape", { on })} /> : myCard(false)}
              {hurry}
              <Dock>{actionRow}</Dock>
            </>
          ) : (
            <>
              {stage(false, false, casting.on && <LotsTitle n={v.cast.length} done={landed.length >= v.cast.length} />)}
              {casting.on ? <Casting staged v={v} ids={players.map((s) => s.id)} actors={actors} nameOf={nameOf} face={face} startedAt={briefAt} now={now} sound={sound && !screen} onSkip={casting.skip} /> : <StoryCard v={v} credit={credit} />}
              {!casting.on && hurry}
              {!casting.on && <Dock>
                <Waiting>
                  {v.mode === "read"
                    ? zh
                      ? `${nameOf(v.cast[0]?.pid ?? "")} 在默读，准备好就开始`
                      : `${nameOf(v.cast[0]?.pid ?? "")} is reading it over`
                    : zh
                      ? `演员在偷偷看牌（${v.ready.length}/${v.cast.length}）`
                      : `The actors are peeking at their cards (${v.ready.length}/${v.cast.length})`}
                </Waiting>
              </Dock>}
            </>
          ))}

        {act_ && ng && (
          <>
            <div className="dm-ra-set" aria-hidden="true">
              <Backdrop {...stageOf(v)} live look={lookOf(staging, 0, v.cast.length)} />
            </div>
            <NgPlay v={v} a={ng} me={me} host={isHost} face={face} actorOf={actorOf} now={now} send={g} settle={settle} />
            <Dock>{ng.stage === "run" && ng.judges.includes(me) && target ? <TossRow shh={may.quiet} to={target} held={held} onToss={(kind, to) => { setHeld(kind); toss(kind, to); }} /> : <NgDock v={v} a={ng} me={me} host={isHost} send={g} settle={settle} />}</Dock>
          </>
        )}

        {act_ && cue && (
          <>
            {/* (the reader's phone is all words: the stage is everyone else's) */}
            {!along &&
              stage(true, true, (
                <>
                  {cue.kind === "beat" && !cue.free && <SceneClock endsAt={v.endsAt} total={v.actMs} now={now} />}
                  {(acting || isHost) && !cue.free && <StageCut clock={cue.kind === "beat"} onCut={settle(() => g("cut"))} />}
                  {slate && <Slate onDone={() => setSlate(false)} />}
                </>
              ))}
            {along ? (
              <>
                <div className="dm-ra-set" aria-hidden="true">
                  <Backdrop {...stageOf(v)} live look={lookOf(staging, stepOf(v, cue), 1)} />
                </div>
                <Reader a={along} v={v} c={cue} />
                <ReaderWay a={along} scape={v.scape !== false} onScape={(on) => g("scape", { on })} />
              </>
            ) : (
              <CueCard v={v} c={cue} actors={actors} me={me} now={now} culprit={!!v.me?.culprit} mood={asked} hold={hold} />
            )}
            {house && <SayStrip onSay={say} shh={!may.say} />}
            {house && v.mode === "show" && <FromTheHouse v={v} actors={on} me={me} aim={target?.pid} now={now} onCall={(c) => g("call", c)} onLock={(guess) => g("lock", { guess })} />}
            {acting && (
              <div className="dm-act-notes">
                <CheerPill v={v} me={me} />
                {(v.locked ?? 0) > 0 && <p>{lockedText(v.locked ?? 0, zh, true)}</p>}
              </div>
            )}
            {/* the host, watching: on a line for an actor whose phone is in their pocket */}
            {!acting && isHost && !cue.free && !hold.holding && (
              <button type="button" className="dm-act-link" onClick={settle(() => next())}>
                <SkipForward size={16} aria-hidden="true" />
                {zh ? "替他们翻到下一句" : "Move them on a line"}
              </button>
            )}
            {!acting && isHost && cue.free && (
              <button type="button" className="btn btn-ghost btn-lg btn-block" onClick={settle(() => g("cut"))}>
                <Clapperboard size={18} aria-hidden="true" />
                {v.crowd ? (zh ? "演完了，让大家猜" : "That's a wrap: let them guess") : zh ? "演完了，去投票" : "That's a wrap: vote"}
              </button>
            )}
            <Dock>
              {along ? (
                <ReaderButtons a={along} settle={settle} />
              ) : acting ? (
                <>
                  {v.me && v.mode !== "read" && (
                    <button type="button" className={`btn btn-ghost btn-lg ${turn === "cast" ? "" : "dm-dock-icon"}`} onClick={() => setPeek(true)} aria-label={zh ? "看我的牌" : "My card"}>
                      <VenetianMask size={20} aria-hidden="true" />
                      {turn === "cast" && (zh ? "看我的牌" : "My card")}
                    </button>
                  )}
                  {turn !== "cast" && <CueButtons c={cue} role={turn === "next" ? "next" : "mine"} talking={talking || now() < cue.starts} crowd={!!v.crowd} nextName={cue.next && cue.next !== me ? nameOf(cue.next) : undefined} onNext={settle(() => next())} onBack={() => next(true)} onCut={settle(() => g("cut"))} onSkip={hold.holding ? hold.skip : undefined} />}
                </>
              ) : house && target ? (
                <TossRow
                  shh={may.quiet}
                  to={target}
                  held={held}
                  onToss={(kind, to) => {
                    setHeld(kind);
                    toss(kind, to);
                  }}
                />
              ) : null}
            </Dock>
            {acting && v.me && myRole && (
              <Sheet open={peek} onClose={() => setPeek(false)} lang={lang} title={zh ? "我的牌" : "My card"} gel="var(--gel-honey)">
                <div className="dm">{peek && myCard(true)}</div>
              </Sheet>
            )}
          </>
        )}

        {v.phase === "vote" && v.crowd && (
          <>
            {stage(false, false)}
            {/* nobody here can vote: the room shouts its guess, the host reveals it */}
            <section className="dm-story">
              <h2>{zh ? "大家一起喊！" : "Shout it out!"}</h2>
              <p className="dm-story-text">{zh ? (v.scene?.ask.zh ?? "是哪一个？") : (v.scene?.ask.en ?? "Which one?")}</p>
              {v.options && (
                <ol className="dm-secret-results">
                  {v.options.map((o, i) => (
                    <li key={i}>
                      <span className="dm-secret-mark" aria-hidden="true">
                        {String.fromCharCode(65 + i)}
                      </span>
                      <span>{zh ? o.zh : o.en}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
            <Dock>{isHost ? <HoldButton label={zh ? "按住，揭晓答案" : "Hold to reveal it"} onDone={() => g("reveal")} /> : <Waiting>{zh ? "主人来揭晓" : "The host reveals it"}</Waiting>}</Dock>
          </>
        )}

        {v.phase === "vote" && !v.crowd && (
          <>
            {voter && !(v.myVote && !again) ? (
              <BallotForm
                key={`${v.round}`}
                v={v}
                actors={actors.filter((a) => !!seat(a.pid))}
                submitted={v.myVote}
                onSubmit={(b) => {
                  g("vote", b);
                  setAgain(false);
                }}
                me={v.peer ? me : undefined}
                inShell
              />
            ) : (
              <>
                {stage(false, false)}
                <section className="dm-story">
                  <h2>{voter ? (zh ? "交卷了！" : "Sent!") : v.peer ? (zh ? "演员在互相指认" : "The actors are judging each other") : v.mode === "show" ? (zh ? "台下在投票" : "The audience is voting") : zh ? "台下在打星" : "The stars are coming in"}</h2>
                  <p className="dm-story-text">{waitingLine(v, acting, zh)}</p>
                  <ul className="dm-in" aria-label={zh ? "已经投了" : "Votes in"}>
                    {(v.peer ? players.filter((s) => v.cast.some((c) => c.pid === s.id)) : players.filter((s) => !v.cast.some((c) => c.pid === s.id))).map((s) => (
                      <li key={s.id} className={v.voted.includes(s.id) ? "is-in" : ""}>
                        {face(s.id, 40)}
                      </li>
                    ))}
                  </ul>
                </section>
              </>
            )}
            <Dock>
              {voter && !(v.myVote && !again) ? (
                actionRow
              ) : (
                <>
                  {voter && (
                    <button type="button" className="btn btn-ghost btn-lg" onClick={() => setAgain(true)}>
                      {zh ? "改一下" : "Change it"}
                    </button>
                  )}
                  {isHost && v.voted.length > 0 ? (
                    <button type="button" className="btn btn-primary btn-lg dm-main" onClick={settle(() => g("reveal"))}>
                      {zh ? `不等了，揭晓（${v.voted.length}/${voters}）` : `Reveal now (${v.voted.length}/${voters})`}
                    </button>
                  ) : (
                    <Waiting>{zh ? `已经投了 ${v.voted.length}/${voters}` : `${v.voted.length} of ${voters} in`}</Waiting>
                  )}
                </>
              )}
            </Dock>
          </>
        )}

        {v.phase === "reveal" && v.result && !v.own?.writing && (
          <>
            <Reveal v={v} actors={actors} me={me} face={face} nameOf={nameOf} paper={<Press key={v.round} v={v} actors={actors} nameOf={nameOf} sound={sound && !screen} voice={sound && !screen && isHost && v.voice !== false} onOpen={openPage} />}>
              {player && !acting && on.length > 0 && isHost && <TossPad v={v} actors={on} onToss={toss} onSay={say} shh={{ toss: may.quiet, say: !may.say }} />}
              {player && !acting && on.length > 0 && !isHost && <SayStrip onSay={say} shh={!may.say} />}
              {v.classic && <FamousRow c={v.classic} again />}
              {v.round < v.total && v.own && ideas(true)}
              {v.round < v.total && whosOn}
              {isHost && elsewhere}
            </Reveal>
            <Dock>
              {isHost ? (
                <NextButton
                  v={v}
                  now={now}
                  disabled={v.round < v.total && blocked}
                  label={v.round >= v.total ? (zh ? "去颁奖" : "On to the awards") : blocked && v.ng ? (zh ? "不 NG 挑战要 4 个人" : "It takes four of you") : blocked ? (zh ? "还没人上台" : "Nobody's on stage yet") : v.own ? nextWritten(v, ai, zh) : zh ? "下一幕" : "Next act"}
                  onClick={settle(() => (v.own && !ai.shut && v.round < v.total ? void ai.write() : g("next", { tv: screen })))}
                />
              ) : player && !acting && target ? (
                <TossRow shh={may.quiet} to={target} held={held} onToss={(kind, to) => { setHeld(kind); toss(kind, to); }} />
              ) : (
                <Waiting>{zh ? "等主人拉开下一幕" : "Waiting for the host"}</Waiting>
              )}
            </Dock>
          </>
        )}

        {v.phase === "end" && (
          <>
            <PhoneFinale v={v} ids={players.map((s) => s.id)} nameOf={nameOf} face={face} me={me} sound={sound && !screen} onLive={(skip) => setGala(() => skip)}>
              {whosOn}
              {isHost && elsewhere}
            </PhoneFinale>
            <Dock>
              {gala ? (
                <SkipCeremony onSkip={gala} />
              ) : isHost ? (
                <NextButton v={v} now={now} disabled={blocked} label={blocked ? (zh ? "还没人上台" : "Nobody's on stage yet") : v.own ? (zh ? "再编几出" : "Write some more") : zh ? "再演三幕" : "Three more acts"} onClick={settle(() => { track("again", "drama", room?.screens ? "tv" : "net"); g(v.own ? "setup" : "more", { tv: screen }); })} />
              ) : (
                <Waiting>{zh ? "等主人决定接下来玩什么" : "Waiting for the host"}</Waiting>
              )}
            </Dock>
          </>
        )}
      </div>
      <SceneWriter open={writing} onClose={() => setWriting(false)} level={v.level} onAdd={(scene) => g("write", { scene })} full={() => writeFull(v, me, zh)} />
      <GameExitSheet open={exiting} onClose={() => setExiting(false)} onLeave={onLeave} />
      {pageSheet}
    </NetFrame>
    </DramaActionHost.Provider>
    </FamousHere.Provider>
  );
}

/** While the votes come in: what's on the actors' minds, or what the audience is waiting for. */
function waitingLine(v: DramaView, acting: boolean, zh: boolean): string {
  if (!acting || v.peer) return zh ? "等大家都投完，就揭晓。" : "The truth comes out when everyone's in.";
  if (v.mode === "read") return zh ? "你能拿几颗星？" : "How many will you get?";
  if (v.mode === "classic") return zh ? "像不像原片，马上知道。" : "How close was it? Nearly there.";
  if (v.mode === "pk") return zh ? "谁演得更像，马上知道。" : "Who sold it? Nearly there.";
  return v.me?.culprit ? (zh ? "稳住，别让人看出来。" : "Hold your nerve.") : zh ? "他们会怀疑谁呢？" : "Whom will they suspect?";
}
