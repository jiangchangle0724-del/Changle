import { Play, SkipForward } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useGameRun } from "../../games/GameRun";
import { GameShell, usePenalty } from "../../games/GameShell";
import { NextUp } from "../../games/NextUp";
import { Resume, useKeepProgress } from "../../games/Resume";
import { GAME_BY_ID } from "../../games/registry";
import { holdBackground } from "../../lib/music";
import { sfx } from "../../lib/sfx";
import { track } from "../../lib/track";
import { BRIEF_MS } from "../../shared/dramaTimes";
import { drama as rules } from "../../shared/engine/games/drama";
import type { T } from "../../i18n";
import type { DramaView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { NameFace, PassCurtain } from "../common";
import { useWakeLock } from "../sensors";
import { Rules } from "./Rules";
import { DramaActionHost, useSettle } from "./ShellActions";
import { useUpright } from "./upright";
import { useBook } from "./book";
import { Ideas, nextWritten, WriteButton, Writing } from "./Own";
import { Posters, showConfig, showOf, Tonight } from "./Setup";
import { useSceneWriter } from "./writerAi";
import { WhosOn } from "./StageCall";
import { useLocalGame, type LocalEvent, type LocalKept } from "./local";
import { twistFaces } from "./moods";
import { Spill } from "./living";
import { lookOf, stepOf, useFoley, useStaging } from "./scape";
import { useDramaMusic } from "./score";
import { loadLibrary, onNext, SceneWriter, TableScenes, writeFull, type Draft } from "./writer";
import { scriptFor } from "./script";
import { Casting, castingWait, LotsTitle, useCasting, useLanded } from "./Casting";
import { extraAt } from "./cues";
import { ActorFigure } from "./Puppet";
import { NextButton, StageBill, StageCut, useActCue, useLate, useTalking, useTopOf, useTwistHold } from "./Act";
import { BallotForm, Hands } from "./Ballot";
import { CueButtons, CueCard } from "./CueCard";
import { useAlong, useEarOpen } from "./along";
import { Reader, ReaderButtons, ReaderWay } from "./Reader";
import { Backdrop, Cast, Curtain, ReadingCard, Reveal, RoleCard, SceneClock, useStampDue, Slate, stageOf, StoryCard, creditOf, dressIn, dressOf, TwistBanner, useStartle, type Actor, type Face } from "./parts";
import { usePicture } from "./PictureSheet";
import { Press } from "./press";
import { useNarration, useStepsAloud } from "./narrator";
import { FamousHere, FamousRow, useFamous } from "./film";
import { ClassicWay, NgBrief, NgDock, NgPlay, Teams, type ActorOf } from "./Ng";
import { useNgShow } from "./ngSound";
import { dramaSfx } from "./sound";
import { PhoneFinale, SkipCeremony } from "./ceremony";

/** Scenes written on this phone and not played yet: kept, so leaving the game doesn't lose them. */
const WAITING = "changle.drama.waiting";
type Waiting = { id: string; scene: Draft; by: string };
type Step = { k: "intro" } | { k: "pass"; i: number } | { k: "card"; i: number };
type DramaState = Parameters<typeof drama.act>[0];
type Kept = { local: LocalKept<DramaState>; step: Step; waiting: Waiting[] };

function keepDrama(raw: LocalKept<DramaState>): LocalKept<DramaState> {
  const state = { ...raw.state, endsAt: 0, twistAt: 0 };
  // (不 NG 挑战: the team that was on starts its go again)
  if (state.ng) state.ng = { ...state.ng, ready: [] };
  const pending = raw.pending.filter((p) => p.key.startsWith("pen:"));
  if (state.phase === "brief" || state.phase === "act") {
    if (state.phase === "act") { state.ready = []; state.twisted = false; }
    state.phase = "brief";
    pending.push({ key: "g:brief", wait: BRIEF_MS });
  } else if (state.phase === "vote") {
    const vote = raw.pending.find((p) => p.key === "g:vote");
    if (vote) pending.push(vote);
  }
  return { state, pending };
}

function restoreDrama(kept: LocalKept<DramaState>): LocalKept<DramaState> {
  const restored = JSON.parse(JSON.stringify(kept)) as LocalKept<DramaState>;
  const key = restored.state.phase === "brief" ? "g:brief" : "g:vote";
  const waiting = restored.pending.find((p) => p.key === key);
  if (waiting) restored.state.endsAt = Date.now() + waiting.wait;
  return restored;
}

function loadWaiting(): Waiting[] {
  try {
    const list = JSON.parse(localStorage.getItem(WAITING) ?? "[]") as Waiting[];
    if (!Array.isArray(list)) return [];
    return list.filter((w) => w && typeof w.by === "string" && w.scene && typeof w.scene.title === "string" && Array.isArray(w.scene.roles));
  } catch {
    return [];
  }
}

function saveWaiting(list: Waiting[]) {
  try {
    if (list.length) localStorage.setItem(WAITING, JSON.stringify(list));
    else localStorage.removeItem(WAITING);
  } catch {
    /* storage can be unavailable: the scene still plays tonight */
  }
}

/**
 * The rules as online but for the two clocks a table of phones needs: online everyone reads and
 * votes at once, and the clocks stop the night waiting on a phone that went to sleep. Here the one
 * phone goes round, so the act starts when the last actor has read their card and the reveal
 * comes when the last ballot is in, however long the phone takes to get round. The act's own
 * clock and the twist stay.
 */
const drama: typeof rules = {
  ...rules,
  timer: (s, key, data, api) => {
    if (key !== "brief" && key !== "vote") rules.timer?.(s, key, data, api);
  },
};

/**
 * One phone: the same rules as online, run on this phone. The phone goes round the actors so
 * each reads their card in private, sits on the table while they act, then goes round the
 * audience for a secret ballot.
 */
export function Drama({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="drama" version={1}>
      {(saved) => <DramaGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function DramaGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, lang, tr, sound, family } = useStore();
  const zh = lang === "zh";
  const penalty = usePenalty();
  const run = useGameRun();
  // 客厅日报's whole page: here, so that it's still open when the paper it came from is gone
  const [openPage, pageSheet] = usePicture();
  const ids = useMemo(() => players.map((p) => p.id), [players]);
  const name = useMemo(() => Object.fromEntries(players.map((p) => [p.id, p.name])), [players]);
  const nameOf = useCallback((pid: string) => name[pid] ?? "?", [name]);
  const host = ids[0] ?? "";

  const onEvent = useCallback(
    (e: LocalEvent) => {
      if (e.k !== "penalty") return;
      penalty.show({ who: e.p.who.map((pid) => name[pid] ?? "?"), kind: e.p.kind, note: e.p.note ? tr(e.p.note) : undefined, say: e.p.say ? tr(e.p.say) : undefined });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [name, tr],
  );
  const custom = usePenaltyText().isCustom;
  const [firstGame] = useState(() => saved ? restoreDrama(saved.local) : null);
  const game = useLocalGame<DramaState, DramaView>(drama, ids, onEvent, custom, firstGame);
  const v = game.view(host);
  const act = (pid: string, x: string, data: Record<string, unknown> = {}) => game.act(pid, { x, ...data });

  // 全家模式: nothing spicy, a table from before included (its button is hidden)
  useEffect(() => {
    if (family && v.level === "spicy" && host) act(host, "config", { level: "all" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [family, v.level, v.phase]);

  // a scene written here waits on the phone until it's played: leaving the game doesn't lose it
  const waiting = useRef<Waiting[]>(saved?.waiting ?? []);
  const write = (scene: Draft, by?: string) => {
    const who = by && ids.includes(by) ? by : host;
    const before = new Set(game.view(host).mine.map((w) => w.id));
    act(who, "write", { scene });
    const added = game.view(host).mine.find((w) => !before.has(w.id));
    if (!added) return;
    waiting.current = [...waiting.current, { id: added.id, scene, by: who }];
    saveWaiting(waiting.current);
  };
  // once there's a table: the scenes written last time and never played come back, first in line
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || !host) return;
    restored.current = true;
    if (saved) { saveWaiting(waiting.current); return; }
    for (const w of loadWaiting()) write(w.scene, w.by);
    saveWaiting(waiting.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host]);
  // played, or taken back: no longer waiting
  const mineKey = v.mine.map((w) => `${w.id}${w.played ? "+" : ""}`).join(",");
  useEffect(() => {
    if (!restored.current) return;
    const mine = game.view(host).mine;
    const left = waiting.current.filter((w) => mine.some((m) => m.id === w.id && !m.played));
    if (left.length === waiting.current.length) return;
    waiting.current = left;
    saveWaiting(left);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mineKey]);

  // who holds the phone right now, inside a phase: the card readers and the voters take turns
  const [step, setStep] = useState<Step>(saved?.step ?? { k: "intro" });
  const [slate, setSlate] = useState(false);
  const [writing, setWriting] = useState(false);
  const credit = creditOf(v, nameOf, zh, false);
  // 现编一出: the AI writes the next act from the table's ideas
  const ai = useSceneWriter({ v, send: (x, data) => act(host, x, data), zh, family, on: !!v.own, only: true });
  // a dozen scenes from the public library, whenever the setup screen has none
  const libAsked = useRef(-1);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryFailed, setLibraryFailed] = useState(false);
  const [libraryAttempt, setLibraryAttempt] = useState(0);
  useEffect(() => {
    if (v.phase !== "setup" || v.lib > 0 || libAsked.current === v.round) return;
    libAsked.current = v.round;
    const ctl = new AbortController();
    let settled = false;
    setLibraryLoading(true);
    setLibraryFailed(false);
    void loadLibrary(zh ? "zh" : "en", [], ctl.signal).then(
      (chunks) => { if (!ctl.signal.aborted) chunks.forEach((scenes) => act(host, "lib", { scenes })); },
      () => { if (!ctl.signal.aborted) setLibraryFailed(true); },
    ).finally(() => { settled = true; if (!ctl.signal.aborted) setLibraryLoading(false); });
    return () => { ctl.abort(); if (!settled) libAsked.current = -1; setLibraryLoading(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, v.lib, v.round, libraryAttempt]);
  const tableScenes = (leave: (then: () => void) => void) => <TableScenes v={v} me={host} isHost nameOf={nameOf} onWrite={() => leave(() => setWriting(true))} onRemove={(id) => act(host, "unwrite", { id })} library={{ loading: libraryLoading, failed: libraryFailed, retry: () => { libAsked.current = -1; setLibraryAttempt((n) => n + 1); } }}  full={writeFull(v, null, zh)} />;
  const round = `${v.round}-${v.phase}`;
  const last = useRef(saved ? round : "");
  useEffect(() => {
    if (last.current === round) return;
    last.current = round;
    setStep({ k: "intro" });
    if (v.phase === "brief") {
      dramaSfx.chimes();
      dramaSfx.deal();
    }
    if (v.phase === "act") setSlate(true);
    if (v.phase === "vote") sfx.applause(1.8, 0.7);
    if (v.phase === "end") sfx.win();
  }, [round, v.phase]);
  useEffect(() => holdBackground(), []);
  useUpright();
  // the scene's lines, and how to play each role: they come as it's dealt
  useBook(v, true);
  // the phone lies on the table through the scene: the screen stays on until the curtain call
  useWakeLock(v.phase !== "setup" && v.phase !== "end");
  // the buttons all sit in one spot at the bottom: a double tap's second tap would press the next
  // screen's (the next actor's card, the next line, the vote before the scene, the next act before the reveal)
  const cue = useActCue(v);
  const hold = useTwistHold(v, cue, Date.now);
  const talking = useTalking(v, cue, Date.now);
  const settle = useSettle(`${v.round}|${v.phase}|${v.mode === "read" ? "" : (cue?.i ?? "")}|${hold.holding}|${step.k}|${"i" in step ? step.i : ""}|${v.ready.length}|${v.voted.length}|${v.ng?.act ? `${v.ng.act.turn}${v.ng.act.stage}` : ""}|${v.cast.map((c) => c.pid).join(",")}`);
  // 朗读: the phone is in the reader's hand, and goes along with them (their voice, or at a pace)
  const along = useAlong(v, cue, true, zh, Date.now, (to) => act(host, "cue", { at: v.cue?.i ?? 0, to }), () => act(host, "cut"));
  const listening = useEarOpen() && (v.phase === "brief" || v.phase === "act");
  // the game's theme off stage, the scene's own music on it (a phone that's listening makes no sound of its own)
  // 看原片, on this phone (the game is quiet while it plays); and the steps read out
  const famous = useFamous(v, false, (rest) => act(host, "film", rest), { steps: (on) => act(host, "steps", { on }), say: () => act(host, "cue", { at: v.cue?.i ?? 0, again: true }) });
  // 现场声 and 活的布景: the place, the effects, the music, and how the set is lit
  const staging = useStaging(v);
  useDramaMusic(v, sound && !listening && !famous.watching, undefined, { st: staging, cue, alone: true });
  useFoley(v, staging, cue, sound && !listening && !famous.watching, Date.now, along?.speed);
  // 抽签: when nobody volunteered, the light goes round the names before the story
  const briefAt = v.dealtAt ?? v.endsAt - BRIEF_MS;
  const casting = useCasting(v, ids.length, briefAt, Date.now);
  const landed = useLanded(v, briefAt, Date.now, casting.on);
  // the act whose mask came off under a held thumb: its drum has rolled already
  const heldFor = useRef(0);
  // 旁白: the phone tells the room what it's about, what to do and who did it
  useNarration(v, sound && !listening && !famous.watching && v.voice !== false && v.phase !== "end", zh, nameOf, castingWait(v, ids.length), { hands: true, quick: heldFor.current === v.round });
  useStepsAloud(v, sound, zh);
  // 不 NG 挑战: the phone lies with the judge, who is all the judges there are
  const ng = v.ng?.act ?? null;
  useNgShow(v, ng, sound && !famous.watching, v.voice !== false, zh, Date.now);
  const ngSend = (x: string, data: Record<string, unknown> = {}) => {
    if (x === "ng" || x === "why") for (const pid of ng?.judges ?? []) act(pid, x, data);
    else {
      act(host, x, data);
      if (x === "done") for (const pid of ng?.judges ?? []) act(pid, "ok");
    }
  };

  const face: Face = (pid, size) => <NameFace name={nameOf(pid)} size={size} />;
  // each a puppet, in the colour the player's face has everywhere else (it goes by their name here)
  const actors: Actor[] = v.cast.map((c) => ({ pid: c.pid, role: c.role, name: nameOf(c.pid), face: (size: number) => face(c.pid, size), seat: { id: nameOf(c.pid), name: nameOf(c.pid), on: true, c: Math.max(0, players.findIndex((p) => p.id === c.pid)) }, ...dressIn(c) }));
  const startled = useStartle(v.phase === "act" ? v.twist : null);
  const audience = ids.filter((pid) => !v.cast.some((c) => c.pid === pid));
  // the phone goes round the audience to vote; with nobody watching, round the actors
  const voters = v.peer ? v.cast.map((c) => c.pid) : audience;
  // who acts next: the phone taps their names (nobody tapped: picked at random)
  const blocked = v.next ? !v.next.ok : false;
  const stampDue = useStampDue(v.stampAt, Date.now);
  // the awards are on: how to skip them
  const [gala, setGala] = useState<(() => void) | null>(null);
  const actorOf: ActorOf = (pid, role) => ({ pid, role, name: nameOf(pid), face: (size) => face(pid, size), seat: { id: nameOf(pid), name: nameOf(pid), on: true, c: Math.max(0, players.findIndex((p) => p.id === pid)) } });
  const whosOn = v.ng ? <Teams v={v} host nameOf={nameOf} face={face} send={ngSend} /> : <WhosOn v={v} ids={ids} nameOf={nameOf} face={face} onWant={(want, who) => act(host, "want", { who, want })} />;

  // a scene with lines has no clock to race: only its free minute
  const clocked = !cue || cue.free || cue.kind === "beat";
  const onStage = v.phase === "act";
  const late = useLate(onStage && clocked ? v.endsAt - 30_000 : null);
  const stage = (open: boolean, live: boolean, extra?: ReactNode) => (
    <div className={`dm-stagebox ${v.phase === "brief" ? "is-brief" : ""}`}>
      <Spill look={live ? lookOf(staging, stepOf(v, cue), v.cast.length) : null} />
      <Backdrop {...stageOf(v)} live={live} twist={onStage && !!v.twist} late={onStage && late} look={lookOf(staging, stepOf(v, cue), v.cast.length)}>
        <Cast actors={actors} moods={onStage && hold.holding && v.twist ? twistFaces(v.cast) : undefined} speaking={onStage && !hold.holding ? cue?.who : undefined} talking={talking} dress={dressOf(v)} palace={stageOf(v).kind === "palace"} startled={startled} waiting={v.phase === "brief" && casting.on ? v.cast.map((c) => c.pid).filter((pid) => !landed.includes(pid)) : undefined} />
        <Curtain open={open} rise={onStage && Date.now() - (v.endsAt - v.actMs) < 4000} />
        {onStage && <StageBill v={v} credit={credit} nameOf={nameOf} face={face} onScape={(on) => act(host, "scape", { on })} />}
        {extra}
        {/* (its own moment on the card, unless it came on the clock) */}
        {onStage && cue && v.cue?.twist != null && cue.i < v.cue.twist && <TwistBanner twist={v.twist} />}
      </Backdrop>
    </div>
  );
  useTopOf(`${round}|${step.k}|${"i" in step ? step.i : ""}|${!!v.own?.writing}`);

  const [actionHost, setActionHost] = useState<HTMLDivElement | null>(null);
  const privateActions = <div className="dm-dock-row" ref={setActionHost} />;
  let body: ReactNode = null;
  let actions: ReactNode = null;
  let turn: string | undefined;
  const ideas = (between: boolean) => <Ideas v={v} me={host} host ai={ai} between={between} onIdea={(text) => act(host, "idea", { text })} onTake={(n) => act(host, "unidea", { n })} />;
  if (v.own?.writing) {
    actions = (
      <button type="button" className="btn btn-ghost btn-lg" onClick={ai.stop}>
        {zh ? "先不写了" : "Never mind"}
      </button>
    );
    body = <Writing v={v} sound={sound} />;
  } else if (v.phase === "setup") {
    actions = v.own && ids.length >= 3 ? (
      <WriteButton v={v} ai={ai} blocked={blocked} onBook={() => act(host, "start")} />
    ) : (
      <button type="button" className="btn btn-primary btn-lg" disabled={ids.length < 3 || blocked} onClick={settle(() => act(host, "start"))}>
        <Play size={18} />
        {ids.length < 3 ? (zh ? "至少三个人才能开演（先加名字）" : "Needs at least three players (add names)") : blocked && v.ng ? (zh ? "不 NG 挑战要 4 个人（先加名字）" : "It takes four of you (add names)") : blocked ? (zh ? "还没人上台" : "Nobody's on stage yet") : zh ? "开演" : "Curtain up"}
      </button>
    );
    body = (
      <>
        <Posters mode={showOf(v)} onMode={(show) => act(host, "config", showConfig(show))} />
        <ClassicWay v={v} onWay={(way) => act(host, "config", { way })} />
        {v.own && ideas(false)}
        {!v.own && !v.ng && <Tonight cfg={v} onChange={(c) => act(host, "config", c)} first={onNext(v)} more={tableScenes} />}
        {ids.length >= 3 && whosOn}
        {(v.own || v.ng) && <Tonight cfg={v} onChange={(c) => act(host, "config", c)} />}
      </>
    );
  } else if (v.phase === "brief" && ng) {
    actions = (
      <>
        <button type="button" className="btn btn-ghost btn-lg" onClick={settle(() => act(host, "skip"))}>
          <SkipForward size={16} aria-hidden="true" />
          {zh ? "换一段" : "Another"}
        </button>
        <button type="button" className="btn btn-primary btn-lg dm-main" onClick={settle(() => act(host, "go"))}>
          {zh ? "对好词了，开拍" : "Lines learned. Let's roll"}
        </button>
      </>
    );
    body = <NgBrief v={v} a={ng} nameOf={nameOf} actorOf={actorOf} send={ngSend} />;
  } else if (v.phase === "act" && ng) {
    actions = <NgDock v={v} a={ng} host now={Date.now} send={ngSend} settle={settle} />;
    body = (
      <>
        <div className="dm-ra-set" aria-hidden="true">
          <Backdrop {...stageOf(v)} live look={lookOf(staging, 0, v.cast.length)} />
        </div>
        <NgPlay v={v} a={ng} host nameOf={nameOf} face={face} actorOf={actorOf} now={Date.now} send={ngSend} settle={settle} />
      </>
    );
  } else if (v.phase === "brief") {
    const readers = v.cast.map((c) => c.pid).filter((pid) => !v.ready.includes(pid));
    const reading = v.mode === "read";
    if (step.k === "intro") {
      // nobody volunteered: the light goes round the names (a tap has seen enough), and whoever it stops on
      // steps out on the stage the story is then told under
      actions = casting.on ? null : (
        <>
          <button type="button" className="btn btn-ghost btn-lg" onClick={settle(() => act(host, "skip"))}>
            <SkipForward size={16} aria-hidden="true" />
            {reading ? (zh ? "换一段" : "Another piece") : zh ? "换一个" : "Another"}
          </button>
          <button type="button" className="btn btn-primary btn-lg dm-main" onClick={settle(() => setStep({ k: "card", i: 0 }))}>
            {reading ? (zh ? `把手机给 ${nameOf(readers[0] ?? "")}` : `Hand it to ${nameOf(readers[0] ?? "")}`) : zh ? "发身份牌" : "Deal the cards"}
          </button>
        </>
      );
      body = (
        <>
          {stage(false, false, casting.on && <LotsTitle n={v.cast.length} done={landed.length >= v.cast.length} />)}
          {casting.on ? <Casting staged v={v} ids={ids} actors={actors} nameOf={nameOf} face={face} startedAt={briefAt} now={Date.now} sound={sound} onSkip={casting.skip} /> : <StoryCard v={v} credit={credit} />}
        </>
      );
    } else {
      const pid = readers[0];
      const c = v.cast.find((x) => x.pid === pid);
      const card = pid ? game.view(pid).me : null;
      if (!pid || !c || !card) body = null;
      else {
        // (the card's back says whom to hand it to: one tap turns it over, and that's them)
        if (reading && v.read) {
          // the reader keeps the phone: they read from it
          actions = privateActions;
          body = (
            <ReadingCard
              inShell
              key={`${v.round}-${pid}`}
              r={game.view(pid).read ?? v.read}
              onDone={() => {
                act(pid, "ready");
                setStep({ k: "intro" });
              }}
              doneLabel={zh ? "准备好了，开始读！" : "Ready. Here goes!"}
              scape={v.scape !== false}
              onScape={(on) => act(host, "scape", { on })}
            />
          );
        } else {
          actions = privateActions;
          body = (
            <RoleCard
              inShell
              key={`${v.round}-${pid}`}
              role={c.role}
              brief={c.brief}
              card={card}
              culprit={v.scene?.culprit ?? null}
              pk={v.mode === "pk"}
              line={v.pk?.line}
              sceneId={v.scene?.id}
              first={c.first ?? null}
              see={v.classic ?? null}
              script={scriptFor(v, pid)}
              figure={<ActorFigure seat={{ id: nameOf(pid), name: nameOf(pid), on: true, c: Math.max(0, ids.indexOf(pid)) }} role={v.mode === "pk" ? card.secret : (dressIn(c).dress ?? c.role)} palace={stageOf(v).kind === "palace"} />}
              solo={!!v.options}
              // (the lines come up on this phone, on the table: these two are only for whoever is reading now)
              extras={scriptFor(v, pid) && v.scene ? [1, 2].map((k) => extraAt(game.view(pid), k, card.culprit)).filter((x): x is T => !!x) : undefined}
              holder={nameOf(pid)}
              onDone={() => {
                act(pid, "ready");
                setStep({ k: "card", i: step.i + 1 });
              }}
              doneLabel={readers.length > 1 ? (zh ? `看好了，给 ${nameOf(readers[1])}` : `Got it. To ${nameOf(readers[1])}`) : zh ? "看好了，开演！" : "Got it. Action!"}
            />
          );
        }
      }
    }
  } else if (v.phase === "act" && cue && along) {
    // (the reader holds the phone and reads from it: all words, no stage, and nothing to tap)
    turn = cue.who ?? undefined;
    actions = <ReaderButtons a={along} settle={settle} />;
    body = (
      <>
        <div className="dm-ra-set" aria-hidden="true">
          <Backdrop {...stageOf(v)} live look={lookOf(staging, stepOf(v, cue), 1)} />
        </div>
        <Reader a={along} v={v} c={cue} />
        <ReaderWay a={along} scape={v.scape !== false} onScape={listening ? undefined : (on) => act(host, "scape", { on })} />
      </>
    );
  } else if (v.phase === "act" && cue) {
    // 跟读: the phone lies on the table with the line on it, or goes from hand to hand; a tap, the next
    const next = (back?: boolean) => act(host, "cue", { at: cue.i, ...(back ? { back: true } : {}) });
    turn = cue.who ?? undefined;
    actions = <CueButtons c={cue} role="table" talking={talking || Date.now() < cue.starts} crowd={!!v.crowd} nextName={cue.next ? nameOf(cue.next) : undefined} onNext={settle(() => next())} onBack={() => next(true)} onCut={settle(() => act(host, "cut"))} onSkip={hold.holding ? hold.skip : undefined} />;
    body = (
      <>
        {stage(
          true,
          true,
          <>
            {cue.kind === "beat" && !cue.free && <SceneClock endsAt={v.endsAt} total={v.actMs} now={Date.now} />}
            {!cue.free && <StageCut clock={cue.kind === "beat"} onCut={settle(() => act(host, "cut"))} />}
            {slate && <Slate onDone={() => setSlate(false)} />}
          </>,
        )}
        <CueCard v={v} c={cue} actors={actors} now={Date.now} hold={hold} />
      </>
    );
  } else if (v.phase === "vote") {
    const left = voters.filter((pid) => !v.voted.includes(pid));
    const pid = left[0];
    if (step.k === "intro" || !pid) {
      // everyone points at once: the phone stays on the table
      actions = privateActions;
      body = (
        <Hands
          key={v.round}
          v={v}
          actors={actors}
          voters={left}
          onVote={(ballots) => {
            heldFor.current = v.mode === "show" ? v.round : 0;
            for (const [who, b] of Object.entries(ballots)) act(who, "vote", b);
          }}
          onSecret={() => setStep({ k: "pass", i: 0 })}
        />
      );
    } else {
      turn = pid;
      if (step.k === "pass") {
        actions = (
          <button type="button" className="btn btn-primary btn-lg" onClick={settle(() => setStep({ k: "card", i: 0 }))}>
            {zh ? `我是 ${nameOf(pid)}` : `I'm ${nameOf(pid)}`}
          </button>
        );
        body = <PassCurtain name={nameOf(pid)} note={zh ? "偷偷投，别让人看到" : "Vote in secret"} />;
      } else {
        actions = privateActions;
        body = (
          <BallotForm
            inShell
            key={`${v.round}-${pid}`}
            v={game.view(pid)}
            actors={actors}
            me={v.peer ? pid : undefined}
            onSubmit={(b) => {
              act(pid, "vote", b);
              setStep({ k: "pass", i: 0 });
            }}
          />
        );
      }
    }
  } else if (v.phase === "reveal" && v.result) {
    actions = (
      <>
        <button type="button" className="btn btn-lg btn-ghost" disabled={stampDue} onClick={settle(() => act(host, "setup"))}>
          {zh ? "换玩法" : "Change it"}
        </button>
        <NextButton
          v={v}
          now={Date.now}
          disabled={v.round < v.total && blocked}
          label={v.round >= v.total ? (zh ? "去颁奖" : "On to the awards") : blocked && v.ng ? (zh ? "不 NG 挑战要 4 个人" : "It takes four of you") : blocked ? (zh ? "还没人上台" : "Nobody's on stage yet") : v.own ? nextWritten(v, ai, zh) : zh ? "下一幕" : "Next act"}
          onClick={settle(() => (v.own && !ai.shut && v.round < v.total ? void ai.write() : act(host, "next")))}
        />
      </>
    );
    body = (
      <>
        <Reveal v={v} actors={actors} face={face} nameOf={nameOf} quick={heldFor.current === v.round} paper={<Press key={v.round} v={v} actors={actors} nameOf={nameOf} sound={sound} voice={sound && v.voice !== false} early={heldFor.current === v.round ? 1500 : 0} onOpen={openPage} />}>
          {v.classic && <FamousRow c={v.classic} again />}
          {v.round < v.total && v.own && ideas(true)}
          {v.round < v.total && whosOn}
        </Reveal>
      </>
    );
  } else if (v.phase === "end") {
    actions = gala ? (
      <SkipCeremony onSkip={gala} />
    ) : (
      <>
        <button type="button" className="btn btn-lg btn-ghost" disabled={stampDue} onClick={settle(() => act(host, "setup"))}>
          {zh ? "换玩法" : "Change it"}
        </button>
        <NextButton v={v} now={Date.now} disabled={blocked} label={blocked ? (zh ? "还没人上台" : "Nobody's on stage yet") : v.own ? (zh ? "再编几出" : "Write some more") : zh ? "再演三幕" : "Three more acts"} onClick={settle(() => { track("again", "drama", "one"); act(host, v.own ? "setup" : "more"); })} />
      </>
    );
    // the curtain call: the awards one by one on this phone, then the podium, the credits and the poster
    body = (
      <PhoneFinale v={v} ids={ids} nameOf={nameOf} face={face} sound={sound} hold={stampDue || (v.stampAt ?? 0) > Date.now() || !!penalty.call} onLive={(skip) => setGala(() => skip)}>
        {whosOn}
        {/* another game, with the same people */}
        {run && <NextUp after="drama" onStart={run.next} onAll={onBack} />}
      </PhoneFinale>
    );
  }

  useKeepProgress<Kept>({ local: keepDrama(game.keep()), step: v.phase === "act" ? { k: "intro" } : step.k === "card" ? { k: "pass", i: step.i } : step, waiting: waiting.current }, v.phase !== "setup" && v.phase !== "end");
  return (
    <FamousHere.Provider value={famous.here}>
    <DramaActionHost.Provider value={actionHost}>
      <GameShell
        title={GAME_BY_ID.drama.name}
        rules={<Rules />}
        onBack={onBack}
        penalty={penalty.call}
        onPenaltyDone={penalty.done}
        // the row of names only while the phone goes from hand to hand: at the setup everyone's face is on
        // the page, and on stage the light says who has the line
        roster={turn && v.phase !== "act" ? { turn } : undefined}
        status={v.round > 0 && v.phase !== "end" ? { kind: "round", current: v.round, total: v.total, label: { zh: "第 {n} 幕", en: "Act {n}" } } : undefined}
        actions={actions}
      >
        <div className={`dm ${v.phase === "act" ? "is-acting" : v.phase === "setup" ? `is-setup ${v.own ? "is-own" : v.ng ? "is-ng" : ""}` : ""}`}>{body}</div>
        <SceneWriter open={writing} onClose={() => setWriting(false)} level={v.level} writers={players.map((p) => ({ id: p.id, name: p.name }))} onAdd={write} full={(by) => writeFull(v, by && ids.includes(by) ? by : host, zh)} />
        {pageSheet}
        {famous.sheet}
      </GameShell>
    </DramaActionHost.Provider>
    </FamousHere.Provider>
  );
}
