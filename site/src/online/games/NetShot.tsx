import { Camera, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { refreshAudio, unlockAudio } from "../../lib/audio/engine";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { haptic, sfx } from "../../lib/sfx";
import { camDown } from "../../party/camera/engine";
import { useSecondsLeft } from "../../party/common";
import { enableSensors, useWakeLock } from "../../party/sensors";
import { loadBodies } from "../../party/shot/bodies";
import { Arrange, AwardList, awardLines, Board, CamNote, JudgePics, Lineup, Private, Safety, SettingsRows, settingsSay, SharePoster, Shoot, useJudged, useShotCam, useVerdict, Wall, wallShots, type Shot } from "../../party/shot/Parts";
import { Filming, Who } from "../../party/shot/Poser";
import { FIRST_NOTE, holdNote, HOW_TO_PICK, nextTurnSay, othersGel, othersSay, placeSay, POINTS_NOTE, poseSay, rulesText, squadGel, squadName, waitSteps } from "../../party/shot/say";
import { hush, loadVoice, READY, saySoon, speaks, WIN } from "../../party/shot/voice";
import { Demo, Roles, Steps } from "../../party/shot/Who";
import { LobbyFoot, seated } from "../../party/stand/LobbyFoot";
import { Stand } from "../../party/stand/Stand";
import type { ShotView } from "../../shared/protocol";
import { losers, PICS, scoreOf } from "../../shared/shot/rules";
import { usePenaltyText, useStore } from "../../store";
import { NetFrame } from "../NetFrame";
import { usePlayers, useWatching } from "../players";
import { useRoom } from "../RoomContext";
import { HostButton, HostRow, Waiting } from "./common";

/** 追着镜头跑 at a table (rules: shared/engine/games/shot.ts): the others set the line together, and one phone is the camera. */
export function NetShot(props: { v: ShotView; onLeave: () => void }) {
  const { room } = useRoom();
  const seats = room?.seats;
  const who = useCallback((pid: string) => (seats ? seated(seats, [pid])[0] : undefined), [seats]);
  return (
    <Who.Provider value={who}>
      <Table {...props} />
    </Who.Provider>
  );
}
function Table({ v, onLeave }: { v: ShotView; onLeave: () => void }) {
  const { room, me, isHost, g, nameOf, now } = useRoom();
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const players = usePlayers();
  const watching = useWatching();
  const cam = useShotCam();
  useEffect(() => holdBackground(), []);
  const { phase } = v;
  useWakeLock(phase !== "ready" && phase !== "end");
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [phase, v.turns.length]);

  const mine = v.squads.findIndex((s) => s.includes(me));
  const up = mine === v.up && phase !== "ready" && phase !== "end";
  const rival = !up && !watching;
  const holding = v.cam === me;
  const gel = squadGel(v.up);
  const team = squadName(v.up, zh);
  const others = othersSay(v.up, v.squads.length, zh);
  const call = (p: string | null) => (p === me ? (zh ? "你" : "You") : nameOf(p ?? "")) || (zh ? "走了的人" : "someone who left");
  const inLeft = useSecondsLeft(v.until || null, now);

  /* ---- this phone as the camera ---- */
  // (a page that was reloaded has lost its camera and its pictures: it says so instead of going on blind)
  const [armed, setArmed] = useState(false);
  const [opening, setOpening] = useState(false);
  const [pics, setPics] = useState<(HTMLCanvasElement | null)[] | null>(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const line = v.line ?? [];
  const judged = useJudged(pics, line);
  /* ---- out loud: the phone that films says what it says on one phone (Parts.tsx); the rest is said once, by the big screen or else by the host's phone ---- */
  useVerdict(judged, pics, sound && holding, lang);
  const caller = sound && isHost && !room?.screens;
  useEffect(() => void (sound && loadVoice(lang)), [sound, lang]);
  useEffect(() => hush, []);
  useEffect(() => {
    if (caller && phase === "learn") return saySoon({ each: [READY[v.up], "copy"] }, lang, 0.2);
    if (caller && phase === "end") return saySoon(losers(v.table).length ? WIN[v.table[0].squad] : "level", lang, 1.2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  useEffect(() => {
    if (!holding && phase !== "judge") {
      setPics(null);
      setArmed(false);
      cam.stop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holding, phase]);
  useEffect(() => {
    if (phase === "judge" && holding) cam.stop();
    if (phase === "ready" || (phase === "arrange" && !v.turns.length)) setShots([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  const show = async (withCam: boolean) => {
    haptic(12);
    unlockAudio();
    void refreshAudio();
    void enableSensors();
    void loadBodies().catch(() => {});
    setPics(null);
    if (withCam) {
      setOpening(true);
      const on = await cam.start();
      setOpening(false);
      if (!on) return;
    } else cam.stop();
    setArmed(true);
    g("show");
  };
  // everybody sees the ticks as they stand on the phone with the pictures
  const told = useRef("");
  useEffect(() => {
    if (phase !== "judge" || !holding || !pics || judged.busy || judged.marks.length !== PICS) return;
    const s = JSON.stringify(judged.marks);
    if (s === told.current) return;
    told.current = s;
    g("marks", { marks: judged.marks });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, holding, pics, judged.busy, judged.marks]);
  const settle = () => {
    haptic(12);
    if (holding && pics) setShots((x) => [...x, ...judged.marks.map((marks, i) => ({ squad: v.up, line, pic: pics[i] ?? null, marks }))]);
    told.current = "";
    setPics(null);
    g("ok");
  };

  useEffect(() => {
    if (phase === "learn" && up) haptic([60, 40, 60]);
    if (phase === "shoot" && up) haptic(200);
  }, [phase, up]);
  const over = phase === "end";
  const won = over && mine >= 0 && v.table[0]?.squad === mine && losers(v.table).length > 0;
  const paper = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!won) return;
    const id = window.setTimeout(() => {
      if (sound) sfx.win();
      if (!reduced()) confetti(paper.current, { x: 0.5, y: 0.5, angle: -90, spread: 90, count: 130 });
    }, 800);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [won]);

  const hostName = nameOf(room?.host);
  const frame = { title: GAME_BY_ID.shot.name, rules: rulesText(lang, custom).map((r) => <p key={r}>{r}</p>), onLeave };
  const uneven = new Set(v.squads.map((s) => s.length)).size > 1;
  const stop = isHost && (
    <HostRow later>
      <HostButton onClick={() => g("stop")}>{zh ? "不玩这局了" : "End this game"}</HostButton>
    </HostRow>
  );

  /* ================================================================ before it */
  if (phase === "ready") {
    const short = 4 - players.length;
    return (
      <NetFrame {...frame}>
        <div className="sh-way">
          <h2>{zh ? "对手拿着手机走，你们摆着动作追" : "They walk off with the camera. Pose and chase it"}</h2>
          <Demo up={squadGel(0)} by={squadGel(1)} zh={zh} cast={v.squads[0]} />
          <Roles squads={v.squads} still={v.still} zh={zh} stand={(i, name) => <Stand color={squadGel(i)} name={name} people={seated(players, v.squads[i])} me={{ id: me, name: zh ? "你" : "You" }} />} />
          <p className="sp-note">{FIRST_NOTE[lang]}</p>
          <LobbyFoot
            low
            zh={zh}
            says={settingsSay({ squads: v.squads.length, rounds: v.rounds, still: v.still }, zh)}
            settings={<SettingsRows zh={zh} range={v.range} value={{ squads: v.squads.length, rounds: v.rounds, still: v.still }} onChange={(s) => g("set", s)} />}
            onMix={() => g("mix")}
            start={short > 0 ? (zh ? `还差 ${short} 个人` : `${short} more to go`) : zh ? "开始" : "Start"}
            ready={short <= 0}
            onStart={() => g("go")}
            waiting={zh ? `等主人 ${hostName} 开始` : `Waiting for ${hostName} to start`}
          />
          <Safety zh={zh} />
          <Private zh={zh} />
        </div>
      </NetFrame>
    );
  }

  /* ================================================================ how it ended */
  if (over) {
    const lines = v.awards ? awardLines(v.awards, call, zh) : [];
    const best = v.table[0];
    const level = losers(v.table).length === 0;
    const title = level ? (zh ? "打平了" : "Dead level") : zh ? `${squadName(best.squad, true)}赢了` : `${squadName(best.squad, false)} wins`;
    const names = (p: string | null) => nameOf(p ?? "") || (zh ? "走了的人" : "someone");
    return (
      <NetFrame {...frame}>
        <canvas ref={paper} className="sp-confetti" aria-hidden="true" />
        <div className="sh-floor" style={{ ["--sh" as string]: squadGel(best.squad) }}>
          {level ? <img src="/art/v1/shot/squad.webp" alt="" width={560} height={560} draggable={false} /> : <Stand color={squadGel(best.squad)} people={seated(players, v.squads[best.squad] ?? [])} mood={() => "cheer"} me={{ id: me, name: zh ? "你" : "You" }} />}
          <h2>{title}</h2>
          <Board rows={v.table} zh={zh} uneven={uneven} />
          {isHost ? (
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("again")}>
              <RotateCcw size={20} aria-hidden="true" /> {zh ? "再来一局" : "Play again"}
            </button>
          ) : (
            <Waiting>{zh ? `等主人 ${hostName} 再开一局` : `Waiting for ${hostName} to go again`}</Waiting>
          )}
          <AwardList lines={lines} />
          <Wall shots={shots} name={names} zh={zh} />
          <p className="sp-note">{shots.length ? (zh ? "这是这部手机拍的。别人拍的在他们自己手机里" : "These are the ones this phone took. The others are on the phones that took them") : zh ? "照片在拍照的那几部手机里" : "The photos are on the phones that took them"}</p>
          <SharePoster
            zh={zh}
            make={() => ({
              lang,
              title,
              sub: v.table.map((r) => `${squadName(r.squad, zh)} ${r.points}`).join(" · "),
              lines: v.awards ? awardLines(v.awards, names, zh) : [],
              shots: wallShots(shots.length ? shots : v.turns.flatMap((t) => t.pics.map((marks) => ({ squad: t.squad, line: t.line, pic: null, marks }))), zh),
            })}
          />
        </div>
      </NetFrame>
    );
  }
  if (phase === "board") {
    const last = v.turns[v.turns.length - 1];
    return (
      <NetFrame {...frame}>
        <div className="sh-floor" style={{ ["--sh" as string]: gel }}>
          <Stand color={squadGel(last.squad)} people={seated(players, v.squads[last.squad] ?? [])} mood={() => (last.score > 0 ? "cheer" : "dizzy")} me={{ id: me, name: zh ? "你" : "You" }} />
          <h2>{zh ? `${team}拿了 ${last.score} 分` : `${last.score} for ${team}`}</h2>
          <Board rows={v.table} zh={zh} uneven={uneven} />
          <p className="sh-next">{nextTurnSay(v.turns.length % v.squads.length, v.squads.length, zh)}</p>
          {isHost ? (
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("next")}>
              {zh ? "下一队" : "Next squad"}
              {inLeft > 0 && <span className="tabular"> {inLeft}</span>}
            </button>
          ) : (
            <Waiting>{zh ? `${inLeft} 秒后下一队` : `Next squad in ${inLeft}`}</Waiting>
          )}
          {stop}
        </div>
      </NetFrame>
    );
  }

  /* ================================================================ who was in them */
  if (phase === "judge") {
    // (the phone with the pictures has gone: the host says who was in them)
    const quiet = !!v.cam && !players.find((p) => p.id === v.cam)?.on;
    const mayMark = holding || (isHost && quiet);
    const own = holding && !!pics;
    const marks = own ? judged.marks : (v.marks ?? []);
    const busy = own && judged.busy;
    return (
      <NetFrame {...frame}>
        <div className="sh-floor" style={{ ["--sh" as string]: gel }}>
          <h2>
            {mayMark ? (zh ? "看照片算分" : "Who made it in?") : zh ? `去看 ${call(v.cam)} 手机上的照片` : `The photos are on ${call(v.cam)}'s phone. Go and look`}
            {mayMark && <i>{zh ? "手机看错了？点名字就能改" : "Did the phone get one wrong? Tap the name"}</i>}
          </h2>
          <p className="sp-note">{POINTS_NOTE[lang]}</p>
          {mayMark ? (
            <>
              <JudgePics pics={pics ?? Array.from({ length: PICS }, () => null)} line={line} marks={marks} busy={busy} name={call} zh={zh} gel={gel} onMarks={(m) => (own ? judged.setMarks(m) : g("marks", { marks: m }))} onPic={(i, pic) => setPics((p) => (p ?? Array.from({ length: PICS }, () => null)).map((x, k) => (k === i ? pic : x)))} />
              <button type="button" className="btn btn-primary btn-lg btn-block" disabled={busy} onClick={settle}>
                {busy ? (zh ? "手机在看…" : "Having a look…") : zh ? `就这样，${scoreOf(marks)} 分` : `That's it: ${scoreOf(marks)}`}
              </button>
            </>
          ) : (
            <>
              <div className="sh-seen">
                {marks.map((m, i) => (
                  <Lineup key={i} line={line} name={call} zh={zh} gel={gel} marks={m} />
                ))}
              </div>
              <Waiting>{zh ? `现在 ${scoreOf(marks)} 分，哪里不对跟 ${call(v.cam)} 说` : `${scoreOf(marks)} so far. Something wrong? Tell ${call(v.cam)}`}</Waiting>
            </>
          )}
          {stop}
        </div>
      </NetFrame>
    );
  }

  /* ================================================================ running */
  if (phase === "shoot")
    return (
      <NetFrame {...frame} dock={!holding}>
        {holding && armed && (
          <Shoot
            cam={cam}
            line={line}
            name={call}
            zh={zh}
            gel={gel}
            still={v.still}
            sound={sound}
            onSnap={() => g("snap")}
            onDone={(p) => {
              setPics(p);
              g("shot");
            }}
            onStop={() => g("back")}
          />
        )}
        <div className="sh-floor" style={{ ["--sh" as string]: gel }}>
          <h2>
            {holding ? (zh ? "这部手机的画面断了" : "This phone lost its camera") : up ? (v.still ? (zh ? "放下手机，摆好动作！" : "Put this down and pose!") : zh ? "放下手机，追镜头！" : "Put this down and run!") : zh ? `${call(v.cam)}在拍${team}` : `${call(v.cam)} is after ${team}`}
            {up && <i>{zh ? "人别出画，动作别散" : "Stay in the picture and hold that pose"}</i>}
          </h2>
          <div className="sh-now">
            {!holding && <Filming pid={v.cam} />}
            <p className="sh-clock tabular">{Math.max(0, inLeft)}</p>
          </div>
          <Lineup line={line} name={call} zh={zh} gel={gel} big />
          {holding && (
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("back")}>
              {zh ? "重拍这一轮" : "Shoot this one again"}
            </button>
          )}
          {stop}
        </div>
      </NetFrame>
    );
  const myPlace = line.findIndex((l) => l.pid === me);
  if (phase === "learn")
    return (
      <NetFrame {...frame}>
        <div className="sh-floor" data-learn style={{ ["--sh" as string]: gel }}>
          <h2>
            {myPlace >= 0
              ? zh ? `你站${placeSay(myPlace, line.length, true)}，摆「${poseSay(line[myPlace].pose, true)}」` : `You're ${placeSay(myPlace, line.length, false)}: ${poseSay(line[myPlace].pose, false)}`
              : holding
                ? zh ? `屏幕朝着${team}，先别动` : `Point the screen at ${team}. Don't move yet`
                : zh ? `${team}在记动作` : `${team} is learning it`}
            <i>
              {up
                ? v.still ? (zh ? "数到 0，放下手机，摆好站着别动" : "At zero, put this down, pose, and stay put") : zh ? "数到 0，放下手机，摆着动作追镜头" : "At zero, put this down, hold the pose and chase the camera"
                : holding
                  ? v.still ? (zh ? "数到 0，人别走，手机慢慢左右转" : "At zero, stay put and slowly turn the phone from side to side") : zh ? "数到 0 就走：慢慢横着走，也能举高、放低" : "At zero, move: slowly sideways, up and down too"
                  : zh ? `让开一点，别挡着${call(v.cam)}的镜头` : `Stand back, out of ${v.cam === me ? "your" : `${call(v.cam)}'s`} picture`}
            </i>
          </h2>
          <p className="sh-clock tabular">{Math.max(0, inLeft)}</p>
          <Lineup line={line} name={call} zh={zh} gel={gel} big />
          {holding && <p className="sp-note">{holdNote(v.still, sound ? (speaks(lang) ? "voice" : "music") : null, zh)}</p>}
          {stop}
        </div>
      </NetFrame>
    );

  /* ================================================================ the others set the line */
  const down = camDown(cam.status);
  return (
    <NetFrame {...frame}>
      <div className="sh-floor" style={{ ["--sh" as string]: gel }}>
        {rival && v.line ? (
          <>
            <h2>
              {zh ? `给${team}挑动作` : `Pick ${team}'s poses`}
              <i>{zh ? `${HOW_TO_PICK.zh}。他们现在看不到` : `${HOW_TO_PICK.en}. They can't see this yet`}</i>
            </h2>
            <CamNote cam={cam} zh={zh}>
              <button type="button" className="sp-quiet" onClick={() => void show(false)}>
                {zh ? "不用摄像头，大家来判" : "Go without. We'll judge"}
              </button>
            </CamNote>
            <Arrange line={line} name={call} zh={zh} gel={gel} onPose={(i, pose) => g("pose", { i, pose })} onMove={(i, by) => g("move", { pid: line[i].pid, by })} onRandom={() => g("random")} />
            <button type="button" className="btn btn-primary btn-lg btn-block" disabled={opening} onClick={() => void show(true)}>
              <Camera size={20} aria-hidden="true" /> {opening ? (zh ? "正在开摄像头…" : "Opening the camera…") : down ? (zh ? "再开一次" : "Try again") : zh ? "挑好了，我来拍" : "Done. I'll film"}
            </button>
            <p className="sp-note">{zh ? `谁拿手机拍谁点。点了，动作就亮给${team}看` : `Whoever films taps this. Then ${team} gets to see the poses`}</p>
          </>
        ) : (
          <>
            <h2>
              {up ? (zh ? `${others}在给你们挑动作` : `${others} is picking your poses`) : zh ? `${others}在给${team}挑动作` : `${others} is picking ${team}'s poses`}
              {up && <i>{zh ? "现在还看不到：亮出来只给 10 秒记，先看就太容易了" : "You can't see them yet. You'll get 10 seconds, and peeking makes it too easy"}</i>}
            </h2>
            <Demo up={gel} by={othersGel(v.up, v.squads.length)} zh={zh} cast={v.squads[v.up]} />
            {up && <Steps lines={waitSteps(v.still, zh)} gel={gel} />}
            <Safety zh={zh} />
          </>
        )}
        {stop}
      </div>
    </NetFrame>
  );
}
