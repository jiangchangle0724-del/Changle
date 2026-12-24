import { Camera, RotateCcw, Shuffle } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
import { Arrange, AwardList, awardLines, Board, CamNote, JudgePics, Lineup, Private, Safety, SettingsRows, settingsSay, SharePoster, Shoot, useJudged, useShotCam, Wall, wallShots, type Shot } from "../../party/shot/Parts";
import { rulesText, squadGel, squadName } from "../../party/shot/say";
import type { ShotView } from "../../shared/protocol";
import { losers, PICS, scoreOf } from "../../shared/shot/rules";
import { usePenaltyText, useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { NetFrame } from "../NetFrame";
import { SeatFace } from "../People";
import { usePlayers, useWatching } from "../players";
import { useRoom } from "../RoomContext";
import { HostButton, HostRow, Waiting } from "./common";

/** 追着镜头跑 at a table (rules: shared/engine/games/shot.ts): the others set the line together, and one phone is the camera. */
export function NetShot({ v, onLeave }: { v: ShotView; onLeave: () => void }) {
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
  const [settings, setSettings] = useState(false);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [phase, v.turns.length]);

  const mine = v.squads.findIndex((s) => s.includes(me));
  const up = mine === v.up && phase !== "ready" && phase !== "end";
  const rival = !up && !watching;
  const holding = v.cam === me;
  const gel = squadGel(v.up);
  const team = squadName(v.up, zh);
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
    <HostRow>
      <HostButton onClick={() => g("stop")}>{zh ? "不玩这局了" : "End this game"}</HostButton>
    </HostRow>
  );

  /* ================================================================ before it */
  if (phase === "ready") {
    const short = 4 - players.length;
    return (
      <NetFrame {...frame}>
        <div className="sh-floor">
          <img src="/art/v1/shot/squad.webp" alt="" width={560} height={560} draggable={false} />
          <h2>{zh ? "对手拿着手机到处走，全队追着跑" : "They carry the camera. You stay in the picture"}</h2>
          <div className="sh-squads">
            {v.squads.map((s, i) => (
              <section key={i} style={{ ["--sh" as string]: squadGel(i) }}>
                <h3>{squadName(i, zh)}</h3>
                <ul>
                  {s.map((p) => {
                    const seat = players.find((x) => x.id === p);
                    return (
                      seat && (
                        <li key={p}>
                          <SeatFace seat={seat} size={28} />
                          <span>{seat.name}</span>
                        </li>
                      )
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
          {isHost ? (
            <>
              <div className="sh-row">
                <button type="button" className="sp-quiet" onClick={() => (sfx.shuffle(), g("mix"))}>
                  <Shuffle size={16} aria-hidden="true" /> {zh ? "重新分队" : "Shuffle the squads"}
                </button>
                <button type="button" className="sp-quiet" onClick={() => (sfx.tap(), setSettings(true))}>
                  {settingsSay({ squads: v.squads.length, rounds: v.rounds, still: v.still }, zh).filter(Boolean).join(zh ? "，" : ", ")}
                </button>
              </div>
              <button type="button" className="btn btn-primary btn-lg btn-block" disabled={short > 0} onClick={() => g("go")}>
                {short > 0 ? (zh ? `还差 ${short} 个人` : `${short} more to go`) : zh ? "开始" : "Start"}
              </button>
              <Sheet open={settings} onClose={() => setSettings(false)} lang={lang} title={zh ? "怎么拍" : "This game"}>
                <SettingsRows zh={zh} range={v.range} value={{ squads: v.squads.length, rounds: v.rounds, still: v.still }} onChange={(s) => g("set", s)} />
              </Sheet>
            </>
          ) : (
            <Waiting>{zh ? `等主人 ${hostName} 开始` : `Waiting for ${hostName} to start`}</Waiting>
          )}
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
          <img src="/art/v1/shot/squad.webp" alt="" width={560} height={560} draggable={false} />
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
          <img src={`/art/v1/shot/${last.score > 0 ? "squad" : "gone"}.webp`} alt="" width={560} height={560} draggable={false} />
          <h2>{zh ? `${team}拿了 ${last.score} 分` : `${last.score} for ${team}`}</h2>
          <Board rows={v.table} zh={zh} uneven={uneven} />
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
          <h2>{mayMark ? (zh ? "看照片，点名字能改" : "Look at the photos. Tap a name to change it") : zh ? `去看 ${call(v.cam)} 手机上的照片` : `The photos are on ${call(v.cam)}'s phone. Go and look`}</h2>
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
          <h2>{holding ? (zh ? "这部手机的画面断了" : "This phone lost its camera") : up ? (zh ? "放下手机，追镜头！" : "Put this down and run!") : zh ? `${call(v.cam)}在拍${team}` : `${call(v.cam)} is after ${team}`}</h2>
          <p className="sh-clock tabular">{Math.max(0, inLeft)}</p>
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
  if (phase === "learn")
    return (
      <NetFrame {...frame}>
        <div className="sh-floor" data-learn style={{ ["--sh" as string]: gel }}>
          <h2>{up ? (zh ? "记住你的位置和动作" : "Learn your spot and your pose") : zh ? `${team}在记动作` : `${team} is learning it`}</h2>
          <p className="sh-clock tabular">{Math.max(0, inLeft)}</p>
          <Lineup line={line} name={call} zh={zh} gel={gel} big />
          <p className="sp-note">{v.still ? (zh ? "人站着不走，镜头会转" : "Stay on the spot. The camera turns") : zh ? "只横着走，不倒退" : "Sideways only, never backwards"}</p>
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
              {zh ? `给${team}排队形` : `Line up ${team}`}
              <i>{zh ? `别让${team}看见。谁拿手机拍，谁点下面` : `Don't let ${team} see. Whoever films taps below`}</i>
            </h2>
            <CamNote cam={cam} zh={zh}>
              <button type="button" className="sp-quiet" onClick={() => void show(false)}>
                {zh ? "不用摄像头，大家来判" : "Go without. We'll judge"}
              </button>
            </CamNote>
            <Arrange line={line} name={call} zh={zh} gel={gel} onPose={(i, pose) => g("pose", { i, pose })} onMove={(i, by) => g("move", { pid: line[i].pid, by })} onRandom={() => g("random")} />
            <button type="button" className="btn btn-primary btn-lg btn-block" disabled={opening} onClick={() => void show(true)}>
              <Camera size={20} aria-hidden="true" /> {opening ? (zh ? "正在开摄像头…" : "Opening the camera…") : down ? (zh ? "再开一次" : "Try again") : zh ? "我来拍，给他们看" : "I'll film. Show them"}
            </button>
            <p className="sp-note">{v.still ? (zh ? "拍的时候只转镜头，人不走" : "While it shoots, only turn the camera") : zh ? "屏幕朝着他们，慢慢横着走，也可以举高放低" : "Screen towards them. Walk sideways, slowly. Up and down is fine too"}</p>
          </>
        ) : (
          <>
            <img src="/art/v1/shot/gone.webp" alt="" width={560} height={560} draggable={false} />
            <h2>{up ? (zh ? `${team}准备，他们在给你们挑动作` : `${team}, get ready. They're picking your poses`) : zh ? `在给${team}排队形` : `${team} is being lined up`}</h2>
            <Safety zh={zh} />
          </>
        )}
        {stop}
      </div>
    </NetFrame>
  );
}
