import { Clapperboard, House, Play, SkipForward, SlidersHorizontal, VenetianMask } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { holdBackground } from "../../lib/music";
import { haptic, sfx } from "../../lib/sfx";
import { NetFrame } from "../../online/NetFrame";
import { SeatFace } from "../../online/People";
import { useCue, useReached, useRoom } from "../../online/RoomContext";
import { GameExitSheet } from "../../online/TableSheet";
import { HostButton, HostRow, Waiting } from "../../online/games/common";
import type { DramaView } from "../../shared/protocol";
import { useWakeLock } from "../sensors";
import { useDramaMusic, useHeld } from "./score";
import { loadLibrary, SceneWriter, TableScenes, writeFull } from "./writer";
import { useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { Dock, StageBill, StageCut, useActCue, useTalking, useTopOf, useTwistHold } from "./Act";
import { CueButtons, CueCard } from "./CueCard";
import { Backdrop, BallotForm, Cast, Curtain, FirstTimeTips, Marquee, Playbill, ReadingCard, Reveal, RoleCard, Roster, Rules, SceneClock, useStampDue, SetupPanel, Slate, stageOf, dressOf, TwistBanner, useStartle, type Actor, type Face } from "./parts";
import { useSettle } from "./ShellActions";
import { StageCall } from "./StageCall";
import { CallBanner, FromTheHouse, lockedText, moodTags, useLiveCalls } from "./calls";
import { moodFaces } from "./moods";
import { ScriptBook, scriptFor } from "./script";
import { dramaSfx } from "./sound";
import { CheerPill, SayStrip, TossLayer, TossPad, TossRow, type Kind } from "./toss";
import { PhoneFinale } from "./ceremony";
import { useNarration } from "./narrator";

export function NetDrama({ v, onLeave }: { v: DramaView; onLeave: () => void }) {
  const { room, me, isHost, g, act, nameOf, now } = useRoom();
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  const seats = room?.seats ?? [];
  const [writing, setWriting] = useState(false);
  const [exiting, setExiting] = useState(false);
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
        return { pid: c.pid, role: c.role, name: nameOf(c.pid), face: (size: number) => face(c.pid, size), seat: s ?? { id: c.pid, name: nameOf(c.pid), on: false } };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [v.cast, seats],
  );
  const [slate, setSlate] = useState(false);
  const [peek, setPeek] = useState(false);
  const credit = v.credit ? (v.credit.pid ? nameOf(v.credit.pid) : v.credit.name) : null;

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
  // who's on stage next: each player says for themselves
  const stageCall = player && <StageCall v={v} ids={players.map((s) => s.id)} nameOf={nameOf} face={face} me={me} onWant={(want) => g("want", { want })} />;
  const blocked = v.next ? !v.next.ok : false;
  const stampDue = useStampDue(v.stampAt, now);
  // one person at the table: monologues and readings, the room guessing out loud
  const alone = players.length === 1;
  const tableScenes = player && <TableScenes v={v} me={me} isHost={isHost} nameOf={nameOf} onWrite={() => setWriting(true)} onRemove={(id) => g("unwrite", { id })} library={{ loading: libraryLoading, failed: libraryFailed, retry: () => { libAsked.current = false; setLibraryAttempt((n) => n + 1); } }} few={players.length < 3} full={writeFull(v, me, zh)} />;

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
  const settle = useSettle(`${v.round}|${v.phase}|${cue?.i ?? ""}|${hold.holding}|${v.voted.length > 0}|${!!v.myVote}|${v.ready.includes(me)}|${v.cast.map((c) => c.pid).join(",")}`);
  useCue(v.phase === "brief", () => {
    dramaSfx.chimes();
    dramaSfx.deal();
  });
  // the game's theme off stage, the scene's own music on it, every phone on the same beat; with a
  // big screen at the table, the music plays there instead
  const screen = useHeld((room?.screens ?? 0) > 0, 5000);
  useDramaMusic(v, sound && !screen, now);
  // 旁白: with no big screen, the host's phone reads the premise, the twist, the calls, the culprit
  useNarration(v, sound && !screen && isHost && v.voice !== false && v.phase !== "end", zh, nameOf);
  useCue(v.phase === "act", () => {
    setSlate(true);
    setPeek(false);
  });
  useCue(v.phase === "vote", () => sfx.applause(1.8, 0.7));
  useCue(v.phase === "end", () => sfx.win());
  // after an act, or at the curtain call: play it another way (the setup, scores kept), or back to
  // the lobby for another game (mid-show it asks first, as the back arrow does)
  const elsewhere = (
    <HostRow>
      <HostButton disabled={stampDue} onClick={settle(() => g("setup"))}>
        <SlidersHorizontal size={14} />
        {zh ? "换个玩法" : "Change the setup"}
      </HostButton>
      <HostButton onClick={settle(() => (v.phase === "end" ? act({ a: "end" }) : setExiting(true)))}>
        <House size={14} />
        {zh ? "回大厅" : "To the lobby"}
      </HostButton>
    </HostRow>
  );

  // 台下喊一嗓子: the calls still up (a mood stays on its actor a while), the newest on its banner
  const { live, fresh } = useLiveCalls(v.calls, now);
  const startled = useStartle(v.phase === "act" ? v.twist : null);
  // 新手: this actor's lines, under the card (on stage, 跟读 puts them up one at a time)
  const myRole = v.cast.find((c) => c.pid === me);
  const myScript = scriptFor(v, myRole?.role);
  const solo = !!v.options;
  const book = myScript && v.scene ? <ScriptBook sceneId={v.scene.id} script={myScript} culprit={!!v.me?.culprit} solo={solo} /> : undefined;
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
    <div className="dm-stagebox">
      <Backdrop {...stageOf(v)} live={lit} twist={act_ && !!v.twist} late={act_ && late}>
        <Cast
          actors={actors}
          tags={act_ ? moodTags(live, zh) : undefined}
          moods={act_ ? moodFaces(live) : undefined}
          speaking={act_ && !hold.holding ? cue?.who : undefined}
          talking={talking}
          dress={dressOf(v)}
          palace={stageOf(v).kind === "palace"}
          startled={startled}
          onPick={act_ && house ? pick : undefined}
          aimed={act_ && house ? target?.pid : undefined}
        />
        {act_ && <TossLayer v={v} sound={sound && !screen} zh={zh} />}
        <Curtain open={open} rise={rising} />
        {act_ && <StageBill v={v} credit={credit} nameOf={nameOf} face={face} />}
        {extra}
        {/* (its own moment on the card, unless it came on the clock) */}
        {act_ && cue && v.cue?.twist != null && cue.i < v.cue.twist && <TwistBanner twist={v.twist} />}
        {act_ && <CallBanner call={fresh} nameOf={nameOf} me={me} acting={acting} sound={sound && !screen} />}
      </Backdrop>
    </div>
  );
  useTopOf(`${v.round}|${v.phase}`);

  return (
    // (its own buttons at the bottom while an act plays: the reactions row would sit on them)
    <NetFrame title={GAME_BY_ID.drama.name} rules={<Rules />} onLeave={onLeave} dock={!act_} follow={!act_}>
      <div className={`dm ${act_ ? "is-acting" : ""}`}>
        {v.phase === "setup" && (
          <>
            <div className="dm-stagebox">
              <Marquee />
            </div>
            <SetupPanel cfg={v} disabled={!isHost} onChange={(c) => g("config", c)} />
            {stageCall}
            {tableScenes}
            {isHost ? (
              <button type="button" className="btn btn-primary btn-lg btn-block" disabled={blocked} onClick={settle(() => g("start"))}>
                <Play size={18} />
                {blocked
                  ? alone && (v.mode === "pk" || v.mode === "classic")
                    ? zh
                      ? "一个人只能演独角戏和朗读"
                      : "On your own: monologues and readings"
                    : zh
                      ? "还没人上台"
                      : "Nobody's on stage yet"
                  : zh
                    ? "开演"
                    : "Curtain up"}
              </button>
            ) : (
              <Waiting>{zh ? "等主人选好剧本" : "Waiting for the host to pick the show"}</Waiting>
            )}
            {alone && (
              <p className="dm-wait-note">
                {zh
                  ? "一个人也能演：独角戏或者朗读。屋里的人一起喊答案，你点揭晓，不计分。"
                  : "On your own you can still play: monologues or readings. The room shouts its guesses, you reveal the answer, and nobody scores."}
              </p>
            )}
          </>
        )}

        {v.phase === "brief" && v.mode === "read" && v.read && (
          <>
            {!acting && stage(false, false)}
            {acting ? (
              v.ready.includes(me) ? (
                <Waiting>{zh ? "马上开始，先酝酿一下情绪" : "Starting any second. Get into the mood."}</Waiting>
              ) : (
                <ReadingCard key={`${v.round}-${me}`} r={v.read} onDone={() => g("ready")} doneLabel={zh ? "准备好了，开始读" : "Ready to read"} />
              )
            ) : (
              <>
                <Playbill v={v} credit={null} />
                <Roster v={v} nameOf={nameOf} face={face} />
                <Waiting>{zh ? `${nameOf(v.cast[0]?.pid ?? "")} 在默读，准备好就开始` : `${nameOf(v.cast[0]?.pid ?? "")} is reading it over, and starts when ready`}</Waiting>
              </>
            )}
            <FirstTimeTips read />
            <HostRow>
              <HostButton onClick={settle(() => g("go"))}>
                <Clapperboard size={14} />
                {zh ? "直接开始" : "Start now"}
              </HostButton>
              <HostButton onClick={settle(() => g("skip"))}>
                <SkipForward size={14} />
                {zh ? "换一段" : "Another piece"}
              </HostButton>
            </HostRow>
          </>
        )}

        {v.phase === "brief" && v.mode !== "read" && (
          <>
            {!acting && stage(false, false)}
            <Playbill v={v} credit={credit} />
            {acting && v.me ? (
              v.ready.includes(me) ? (
                <Waiting>{zh ? "其他演员还在看牌，准备好就开演" : "The others are still reading. Get into character."}</Waiting>
              ) : (
                <RoleCard
                  key={`${v.round}-${me}`}
                  role={v.cast.find((c) => c.pid === me)!.role}
                  brief={v.cast.find((c) => c.pid === me)!.brief}
                  card={v.me}
                  culprit={v.scene?.culprit ?? null}
                  pk={v.mode === "pk"}
                  line={v.pk?.line}
                  sceneId={v.scene?.id}
                  first={v.cast.find((c) => c.pid === me)!.first ?? null}
                  see={v.classic ?? null}
                  book={book}
                  script={myScript}
                  onDone={() => g("ready")}
                  doneLabel={zh ? "记住了，准备开演" : "Got it. Ready"}
                />
              )
            ) : (
              <>
                <Roster v={v} nameOf={nameOf} face={face} />
                <Waiting>{zh ? `演员在偷偷看身份牌（${v.ready.length}/${v.cast.length}）` : `The actors are reading their cards (${v.ready.length}/${v.cast.length})`}</Waiting>
              </>
            )}
            {v.mode !== "pk" && <FirstTimeTips classic={v.mode === "classic"} starter={v.mode === "show" && v.diff === "starter"} />}
            <HostRow>
              <HostButton onClick={settle(() => g("go"))}>
                <Clapperboard size={14} />
                {zh ? "直接开演" : "Start now"}
              </HostButton>
              <HostButton onClick={settle(() => g("skip"))}>
                <SkipForward size={14} />
                {zh ? "换个剧本" : "Another scene"}
              </HostButton>
            </HostRow>
          </>
        )}

        {act_ && cue && (
          <>
            {/* (the reader's phone is all words: the stage is everyone else's) */}
            {!(acting && v.mode === "read") &&
              stage(true, true, (
                <>
                  {cue.kind === "beat" && !cue.free && <SceneClock endsAt={v.endsAt} total={v.actMs} now={now} />}
                  {(acting || isHost) && !cue.free && <StageCut clock={cue.kind === "beat"} onCut={settle(() => g("cut"))} />}
                  {slate && <Slate onDone={() => setSlate(false)} />}
                </>
              ))}
            <CueCard v={v} c={cue} actors={actors} me={me} now={now} culprit={!!v.me?.culprit} mood={asked} hold={hold} onTap={turn === "mine" ? () => next() : undefined} />
            {house && <SayStrip onSay={say} />}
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
              {acting ? (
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
                <RoleCard key={`peek-${v.round}-${peek}`} role={myRole.role} brief={myRole.brief} card={v.me} culprit={v.scene?.culprit ?? null} pk={v.mode === "pk"} line={v.pk?.line} sceneId={v.scene?.id} first={myRole.first ?? null} see={v.classic ?? null} script={myScript} />
              </Sheet>
            )}
          </>
        )}

        {v.phase === "vote" && v.crowd && (
          <>
            {stage(false, false)}
            {/* nobody here can vote: the room shouts its guess, the host reveals it */}
            <div className="dm-crowd">
              <p className="dm-crowd-ask">
                {zh ? `屋里的人一起喊：${v.scene?.ask.zh ?? "是哪一个？"}` : `Everyone in the room, shout it out: ${v.scene?.ask.en ?? "which one?"}`}
              </p>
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
            </div>
            {isHost ? (
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={settle(() => g("reveal"))}>
                {zh ? "猜好了，揭晓答案" : "Reveal the answer"}
              </button>
            ) : (
              <Waiting>{zh ? "大家在猜，主人揭晓" : "The room is guessing. The host reveals it."}</Waiting>
            )}
          </>
        )}

        {v.phase === "vote" && !v.crowd && (
          <>
            {stage(false, false)}
            {voter ? (
              <BallotForm key={`${v.round}`} v={v} actors={actors.filter((a) => !!seat(a.pid))} submitted={v.myVote} onSubmit={(b) => g("vote", b)} me={v.peer ? me : undefined} />
            ) : v.peer ? (
              <Waiting>{zh ? `演员在互相打分（${v.voted.length}/${voters}）` : `The actors are rating each other (${v.voted.length}/${voters})`}</Waiting>
            ) : (
              <Waiting>{zh ? `观众在投票（${v.voted.length}/${voters}）` : `The audience is voting (${v.voted.length}/${voters})`}</Waiting>
            )}
            {voter && v.myVote && <p className="dm-wait-note">{zh ? `已交卷，等其他人（${v.voted.length}/${voters}）` : `Sent. Waiting for the rest (${v.voted.length}/${voters})`}</p>}
            <HostRow>
              {v.voted.length > 0 && <HostButton onClick={settle(() => g("reveal"))}>{zh ? "现在揭晓" : "Reveal now"}</HostButton>}
            </HostRow>
          </>
        )}

        {v.phase === "reveal" && v.result && (
          <>
            <Reveal v={v} actors={actors} me={me} face={face} nameOf={nameOf} />
            {player && !acting && on.length > 0 && <TossPad v={v} actors={on} onToss={toss} onSay={say} />}
            {isHost ? (
              <>
                <button type="button" className="btn btn-primary btn-lg btn-block" disabled={(v.round < v.total && blocked) || stampDue} onClick={settle(() => g("next"))}>
                  {v.round >= v.total ? (zh ? "颁奖" : "On to the awards") : blocked ? (zh ? "还没人上台" : "Nobody's on stage yet") : zh ? "下一幕" : "Next act"}
                </button>
                {elsewhere}
              </>
            ) : (
              <Waiting>{zh ? "等主人拉开下一幕" : "Waiting for the host"}</Waiting>
            )}
            {v.round < v.total && stageCall}
            {tableScenes}
          </>
        )}

        {v.phase === "end" && (
          <>
            <PhoneFinale v={v} ids={players.map((s) => s.id)} nameOf={nameOf} face={face} me={me} sound={sound && !screen} />
            {stageCall}
            {isHost ? (
              <>
                <button type="button" className="btn btn-primary btn-lg btn-block" disabled={blocked || stampDue} onClick={settle(() => g("more"))}>
                  {blocked ? (zh ? "还没人上台" : "Nobody's on stage yet") : zh ? "再演三幕" : "Three more acts"}
                </button>
                {elsewhere}
              </>
            ) : (
              <Waiting>{zh ? "等主人决定：再演三幕、换个玩法，还是回大厅" : "Waiting for the host: three more acts, another setup, or the lobby"}</Waiting>
            )}
          </>
        )}
      </div>
      <SceneWriter open={writing} onClose={() => setWriting(false)} level={v.level} onAdd={(scene) => g("write", { scene })} full={() => writeFull(v, me, zh)} />
      <GameExitSheet open={exiting} onClose={() => setExiting(false)} onLeave={onLeave} />
    </NetFrame>
  );
}
