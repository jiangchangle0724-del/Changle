import { Hand, RotateCcw, Shuffle, SkipForward } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { Toggle } from "../../games/Setup";
import { refreshAudio, unlockAudio } from "../../lib/audio/engine";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { haptic, sfx } from "../../lib/sfx";
import { useSecondsLeft } from "../../party/common";
import { primeVoice } from "../../party/dj/announce";
import { enableSensors, perfAt, sensorStatus, useSensorStatus, useWakeLock } from "../../party/sensors";
import { Trouble } from "../../party/spill/Parts";
import { sensorTrouble } from "../../party/spill/say";
import { Carry } from "../../party/topoff/Carry";
import { AwardList, awardLines, Safety, SettingsRows, settingsSay, SharePoster, Steps } from "../../party/topoff/Parts";
import type { Poster } from "../../party/topoff/poster";
import { END, mlSay, rulesText, sideName } from "../../party/topoff/say";
import { Tubs, useTubs } from "../../party/topoff/Tubs";
import type { TopoffView } from "../../shared/protocol";
import { GLASSES, other, SIDES, type Side } from "../../shared/topoff/rules";
import { usePenaltyText, useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { NetFrame } from "../NetFrame";
import { SeatFace } from "../People";
import { usePlayers, useWatching } from "../players";
import { useRoom } from "../RoomContext";
import { HostButton, HostRow, Waiting } from "./common";

/** 顶住了 at a table (rules: shared/engine/games/topoff.ts): your own phone is your glass, and the rest watch two tubs. */
export function NetTopOff({ v, onLeave }: { v: TopoffView; onLeave: () => void }) {
  const { room, me, isHost, g, nameOf, now } = useRoom();
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const players = usePlayers();
  const watching = useWatching();
  const sensors = useSensorStatus();
  useEffect(() => holdBackground(), []);
  useWakeLock(v.phase !== "end");
  const full = GLASSES[v.glass].ml;
  const most = Math.max(1, v.trips) * full;

  const mine = v.up.find((r) => r.pid === me);
  const carrying = !!mine && mine.st !== "done" && (v.phase === "place" || v.phase === "run");
  /** which heat I lay down for (a reload in the middle: the button again) */
  const [down, setDown] = useState(-1);
  const [eyes, setEyes] = useState(false);
  const [asking, setAsking] = useState(false);
  const [settings, setSettings] = useState(false);
  const on = carrying && down === v.heat && !(v.phase === "run" && mine?.st !== "run");
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [v.phase, carrying]);
  // a trip being done again is a new one
  const tries = useRef(0);
  const was = useRef(v.phase);
  if (was.current !== v.phase) {
    if (v.phase === "place") tries.current += 1;
    was.current = v.phase;
  }
  const attempt = tries.current;
  useEffect(() => {
    setDown(-1);
  }, [attempt]);

  const start = useMemo(() => (v.goAt ? perfAt(v.goAt, now()) : 0), [v.goAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const lie = () => {
    haptic(12);
    unlockAudio();
    void refreshAudio();
    primeVoice();
    const go = () => (setAsking(false), setDown(v.heat));
    if (sensorStatus() === "on" || sensorStatus() === "none") return go();
    setAsking(true);
    void enableSensors().then((ok) => (ok || sensorStatus() === "none" ? go() : setAsking(false)));
  };
  // reloaded in the middle of a trip: the glass is on its way without this phone knowing; the table counts it out
  const lost = v.phase === "run" && mine?.st === "run" && !on;
  useEffect(() => {
    if (lost) g("away", { on: true });
  }, [lost, g]);

  const stale = v.phase === "place" && mine?.st === "set" && !on;
  useEffect(() => {
    if (stale) g("settle", { on: false });
  }, [stale, g]);

  const { ml, pouring } = useTubs(v.tubs, sound && !on && !room?.screens, most);
  const over = v.phase === "end";
  const [shown, setShown] = useState(false);
  const paper = useRef<HTMLCanvasElement>(null);
  const won = over && !!v.winner && v.teams[v.winner].includes(me);
  useEffect(() => {
    if (!over) return setShown(false);
    const id = window.setTimeout(() => {
      setShown(true);
      if (!won) return;
      if (sound) sfx.win();
      haptic([20, 40, 60]);
      if (!reduced()) confetti(paper.current, { x: 0.5, y: 0.5, angle: -90, spread: 90, count: 130 });
    }, 2600);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  const nextIn = useSecondsLeft(v.phase === "result" && v.nextAt ? v.nextAt : null, now);

  const hostName = nameOf(room?.host);
  const call = (p: string | null) => (p === me ? (zh ? "你" : "You") : nameOf(p ?? "")) || (zh ? "走了的人" : "someone who left");
  const seat = (p: string, size: number) => {
    const s = room?.seats.find((x) => x.id === p);
    return s && <SeatFace seat={s} size={size} />;
  };
  const mySide = SIDES.find((s) => v.teams[s].includes(me)) ?? null;
  const canFoul = (side: Side) => isHost || mySide === other(side);
  const frame = { title: GAME_BY_ID.topoff.name, rules: rulesText(lang, custom).map((r) => <p key={r}>{r}</p>), onLeave };

  /* ================================================================ before it */
  if (v.phase === "ready")
    return (
      <NetFrame {...frame}>
        <div className="tio-lobby">
          <img className="tio-pic" src="/art/v1/topoff/carry.webp" alt="" width={560} height={560} draggable={false} />
          <h2>{zh ? "顶着手机走到终点，不许扶" : "Phone on your head, all the way there. No hands"}</h2>
          <div className="tio-teams">
            {SIDES.map((side) => (
              <section key={side} data-side={side}>
                <h3>{sideName(side, zh)}</h3>
                <ul>
                  {v.teams[side].map((p) => {
                    const s = players.find((x) => x.id === p);
                    return (
                      s && (
                        <li key={p}>
                          <SeatFace seat={s} size={28} />
                          <span>{s.name}</span>
                        </li>
                      )
                    );
                  })}
                </ul>
                {!watching && mySide !== side && (
                  <button type="button" className="sp-quiet" onClick={() => (sfx.tap(), g("side", { side }))}>
                    {zh ? "我去这队" : "Join this team"}
                  </button>
                )}
              </section>
            ))}
          </div>
          <Safety zh={zh} pose={v.pose} />
          {isHost ? (
            <>
              <div className="tio-fix">
                <button type="button" className="sp-quiet" onClick={() => (sfx.shuffle(), g("mix"))}>
                  <Shuffle size={16} aria-hidden="true" /> {zh ? "重新分队" : "Shuffle the teams"}
                </button>
                <button type="button" className="sp-quiet" onClick={() => (sfx.tap(), setSettings(true))}>
                  {settingsSay(v, zh).join(zh ? "，" : ", ")}
                </button>
              </div>
              <button type="button" className="btn btn-primary btn-lg btn-block" disabled={players.length < 2} onClick={() => g("go")}>
                {players.length < 2 ? (zh ? "还差 1 个人" : "One more to go") : zh ? "开始" : "Start"}
              </button>
              <Sheet open={settings} onClose={() => setSettings(false)} lang={lang} title={zh ? "这局怎么走" : "This relay"}>
                <SettingsRows zh={zh} value={v} onChange={(s) => g("set", s)} />
                <Toggle label={zh ? "两队同时走" : "Both at once"} note={zh ? "关掉就一队一个轮着来，人手不够看护时用" : "Off: one after the other, when there aren't enough people to walk alongside"} on={v.both} onChange={(both) => g("set", { both })} />
              </Sheet>
            </>
          ) : (
            <Waiting>{zh ? `等主人 ${hostName} 开始` : `Waiting for ${hostName} to start`}</Waiting>
          )}
        </div>
      </NetFrame>
    );

  /* ================================================================ how it ended */
  if (over) {
    const lines = v.awards ? awardLines(v.awards, call, zh) : [];
    const title = v.winner ? (zh ? `${sideName(v.winner, true)}赢了` : `${sideName(v.winner, false)} wins`) : zh ? "一样多，平手" : "Dead level";
    const poster = (): Poster => ({ lang, title, sub: zh ? "谁的桶更满" : "the fuller tub", ml: v.tubs, most, win: v.winner, lines: v.awards ? awardLines(v.awards, (p) => nameOf(p ?? "") || (zh ? "走了的人" : "someone"), zh) : [] });
    return (
      <NetFrame {...frame}>
        <canvas ref={paper} className="sp-confetti" aria-hidden="true" />
        <div className="tio-land">
          <Tubs zh={zh} ml={ml} most={most} pouring={pouring} win={shown ? v.winner : null} />
          <h2 data-hide={!shown || undefined}>{title}</h2>
          {isHost ? (
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("again")}>
              {zh ? "再来一局" : "Play again"}
            </button>
          ) : (
            <Waiting>{zh ? `等主人 ${hostName} 再开一局` : `Waiting for ${hostName} to go again`}</Waiting>
          )}
          {shown && <AwardList lines={lines} />}
          <SharePoster zh={zh} make={poster} />
        </div>
      </NetFrame>
    );
  }

  const trouble = sensorTrouble(sensors, zh, zh ? "躺好了" : "I'm down");
  // (the same place in the page while it is laid down and while it is carried: it has to stay the same glass)
  const carry = on && (
    <Carry
      key={attempt}
      zh={zh}
      glass={v.glass}
      side={mine!.side}
      team
      name={nameOf(me)}
      limit={v.limit}
      goAt={start}
      sound={sound}
      onSettle={(x) => g("settle", { on: x })}
      onLeft={(left) => g("w", { left })}
      onEnd={(x) => g("end", { ...x, heat: v.heat })}
      onAway={(x) => g("away", { on: x })}
      onQuit={() => (v.phase === "run" ? g("end", { end: "away", ml: 0, ms: 0, heat: v.heat }) : (g("settle", { on: false }), setDown(-1)))}
    />
  );
  const mates = v.up.filter((r) => r.pid !== me);
  /* ================================================================ my turn on the mat */
  if (carrying && v.phase === "place")
    return (
      <NetFrame {...frame}>
        <div className="tio-call" data-side={mine!.side}>
          <img src="/art/v1/topoff/lie.webp" alt="" width={560} height={560} draggable={false} />
          <h2>
            <i>{sideName(mine!.side, zh)}</i>
            {zh ? "该你了" : "You're up"}
          </h2>
          <Steps zh={zh} pose={v.pose} />
          {trouble && sensors === "denied" && !eyes && <Trouble trouble={trouble} zh={zh} />}
          <button type="button" className="btn btn-primary btn-lg btn-block" disabled={asking} onClick={lie}>
            {asking ? (zh ? "等手机点头…" : "Asking the phone…") : v.pose === "lie" ? (zh ? "躺好了" : "I'm down") : zh ? "坐好了" : "I'm seated"}
          </button>
          {sensors === "denied" && (
            <button type="button" className="sp-quiet" onClick={() => (setEyes(true), setDown(v.heat))}>
              {zh ? "不用感应，大家用眼睛判" : "Play without it: everybody judges by eye"}
            </button>
          )}
        </div>
        {carry}
      </NetFrame>
    );

  /* ================================================================ watching a heat, or between two */
  const heatLog = v.log.filter((t) => t.heat === v.heat);
  const tellTrip = (side: Side) => {
    const r = v.up.find((x) => x.side === side);
    const t = heatLog.find((x) => x.side === side);
    if (!r && !t) return null;
    const pid = (t?.pid ?? r?.pid)!;
    const away = v.away[pid];
    return (
      <div className="tio-lane">
        {seat(pid, 40)}
        <strong>{call(pid)}</strong>
        {t ? (
          <em>{t.end === "home" ? `+${mlSay(t.ml)}` : END[t.end].title[zh ? "zh" : "en"]}</em>
        ) : v.phase === "place" ? (
          <em>{r!.st === "set" ? (zh ? "放稳了" : "Steady") : zh ? "正在躺下" : "Getting down"}</em>
        ) : away ? (
          <em>{zh ? "掉线了，等 8 秒" : "Away: 8 seconds"}</em>
        ) : (
          <>
            <i className="tio-cup" style={{ "--left": r!.left } as React.CSSProperties} />
            <em className="tabular">{mlSay(Math.round(r!.left * full))}</em>
          </>
        )}
        {!watching && canFoul(side) && ((v.phase === "run" && r?.st === "run") || (v.phase === "result" && t?.end === "home")) && (
          <button type="button" className="tio-foul" onClick={() => (haptic(20), g("foul", { side }))}>
            <Hand size={18} aria-hidden="true" /> {zh ? "扶了！" : "Hands!"}
          </button>
        )}
      </div>
    );
  };
  const nexts = v.next.map((r) => call(r.pid)).join(zh ? "、" : " & ");
  return (
    <NetFrame {...frame} dock={!on}>
      <div className="tio-watch" data-phase={v.phase}>
        <h2>
          {v.phase === "result"
            ? zh ? "倒进桶里" : "Into the tubs"
            : v.phase === "place"
              ? zh ? `${mates.map((r) => call(r.pid)).join("、")} 躺下放手机` : `${mates.map((r) => call(r.pid)).join(" & ")} getting down`
              : zh ? "护着点，别碰手机" : "Walk alongside. Don't touch the phone"}
        </h2>
        <Tubs zh={zh} ml={ml} most={most} pouring={pouring} under={{ pink: tellTrip("pink"), mint: tellTrip("mint") }} />
        {v.phase === "result" && (
          <>
            <p className="sp-note">{zh ? `下一趟：${nexts}` : `Next: ${nexts}`}</p>
            {isHost ? (
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("next")}>
                {zh ? "下一趟" : "Next trip"}
                {nextIn > 0 && <span className="tabular"> {nextIn}</span>}
              </button>
            ) : (
              <Waiting>{zh ? `${nextIn} 秒后下一趟` : `Next trip in ${nextIn}`}</Waiting>
            )}
          </>
        )}
        <HostRow>
          {v.phase === "result" ? (
            <HostButton onClick={() => g("redo")}>
              <RotateCcw size={16} aria-hidden="true" /> {zh ? "这趟重走" : "Redo this trip"}
            </HostButton>
          ) : (
            <HostButton onClick={() => g("skip")}>
              <SkipForward size={16} aria-hidden="true" /> {zh ? "跳过这趟" : "Skip this trip"}
            </HostButton>
          )}
          <HostButton onClick={() => g("stop")}>{zh ? "不玩这局了" : "End this game"}</HostButton>
        </HostRow>
      </div>
      {carry}
    </NetFrame>
  );
}
