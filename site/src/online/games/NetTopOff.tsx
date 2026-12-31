import { Hand, RotateCcw, SkipForward } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { Toggle } from "../../games/Setup";
import { ownEar, refreshAudio, unlockAudio } from "../../lib/audio/engine";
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
import { END, mlSay, rulesText, SIDE_COLOR, sideName } from "../../party/topoff/say";
import { LobbyFoot, seated } from "../../party/stand/LobbyFoot";
import { Stand, Stands } from "../../party/stand/Stand";
import { farGlasses, useFar } from "../../party/topoff/FarGlass";
import { Runner } from "../../party/topoff/Runner";
import { Tubs, useTubs } from "../../party/topoff/Tubs";
import type { TopoffView } from "../../shared/protocol";
import { GLASSES, other, SIDES, type Side } from "../../shared/topoff/rules";
import { usePenaltyText, useStore } from "../../store";
import { NetFrame } from "../NetFrame";
import { usePlayers, useWatching } from "../players";
import { useRoom } from "../RoomContext";
import { HostButton, HostRow, Waiting } from "./common";

/** the table hasn't answered in this long: what this phone has to say is said again */
const AGAIN_MS = 1500;

/** 顶住了 at a table (rules: shared/engine/games/topoff.ts): your own phone is your glass, and the rest watch two tubs. */
export function NetTopOff({ v, onLeave }: { v: TopoffView; onLeave: () => void }) {
  const { room, me, isHost, g, nameOf, now, status } = useRoom();
  const { lang, sound, tvSound } = useStore();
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
  const on = carrying && down === v.heat && !(v.phase === "run" && mine?.st !== "run");
  const over = v.phase === "end";
  const [shown, setShown] = useState(false);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [v.phase, carrying, shown]);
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

  // (from before 躺好了: the tap that wakes this phone's sound is that one)
  useEffect(() => (tvSound && carrying ? ownEar() : undefined), [tvSound, carrying]);

  // a line can go down just as they lie still, or just as they get there: said again until the table has it
  const lies = useRef(false);
  const ended = useRef<Record<string, unknown> | null>(null);
  const state = `${v.phase} ${mine?.st}`;
  useEffect(() => {
    if (state !== "run run") ended.current = null;
    if (!on) lies.current = false;
    if (!on || (state !== "run run" && v.phase !== "place")) return;
    let missed = 0;
    const id = window.setInterval(() => {
      if (ended.current) return g("end", ended.current);
      missed = v.phase === "place" && lies.current !== (mine?.st === "set") ? missed + 1 : 0;
      if (missed > 1) g("settle", { on: lies.current });
    }, AGAIN_MS);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, on, g]);

  const { ml, pouring } = useTubs(v.tubs, sound && !on, most);
  const far = useFar(v);
  // (the last ones are still to be poured: who has won is said when they are in)
  const paper = useRef<HTMLCanvasElement>(null);
  const won = over && !!v.winner && v.teams[v.winner].includes(me);
  useEffect(() => {
    if (!over) return setShown(false);
    const id = window.setTimeout(() => setShown(true), 2600);
    return () => window.clearTimeout(id);
  }, [over]);
  useEffect(() => {
    if (!shown || !won) return;
    if (sound) sfx.win();
    haptic([20, 40, 60]);
    if (!reduced()) confetti(paper.current, { x: 0.5, y: 0.5, angle: -90, spread: 90, count: 130 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);
  const nextIn = useSecondsLeft(v.phase === "result" && v.nextAt ? v.nextAt : null, now);

  const hostName = nameOf(room?.host);
  const call = (p: string | null) => (p === me ? (zh ? "你" : "You") : nameOf(p ?? "")) || (zh ? "走了的人" : "someone who left");
  const mySide = SIDES.find((s) => v.teams[s].includes(me)) ?? null;
  const canFoul = (side: Side) => isHost || mySide === other(side);
  const frame = { title: GAME_BY_ID.topoff.name, rules: rulesText(lang, custom).map((r) => <p key={r}>{r}</p>), onLeave };

  /* ================================================================ before it */
  if (v.phase === "ready")
    return (
      <NetFrame {...frame}>
        <div className="stand-lobby">
          <h2>{zh ? "顶着手机走到终点，不许扶" : "Phone on your head, all the way there. No hands"}</h2>
          <Stands hero="/art/v1/topoff/carry.webp">
            {SIDES.map((side) => (
              <Stand key={side} color={SIDE_COLOR[side]} name={sideName(side, zh)} people={seated(players, v.teams[side])} wear={() => "glass"} me={{ id: me, name: zh ? "你" : "You" }} join={!watching && mySide !== side ? { says: zh ? "我去这队" : "Join", go: () => (sfx.tap(), g("side", { side })) } : undefined} />
            ))}
          </Stands>
          <LobbyFoot
            zh={zh}
            says={settingsSay(v, zh)}
            settings={
              <>
                <SettingsRows zh={zh} value={v} onChange={(s) => g("set", s)} />
                <Toggle label={zh ? "两队同时走" : "Both at once"} note={zh ? "关掉就一队一个轮着来，人手不够看护时用" : "Off: one after the other, when there aren't enough people to walk alongside"} on={v.both} onChange={(both) => g("set", { both })} />
              </>
            }
            onMix={() => g("mix")}
            start={players.length < 2 ? (zh ? "还差 1 个人" : "One more to go") : zh ? "开始" : "Start"}
            ready={players.length >= 2}
            onStart={() => g("go")}
            waiting={zh ? `等主人 ${hostName} 开始` : `Waiting for ${hostName} to start`}
          >
            <Safety zh={zh} pose={v.pose} />
          </LobbyFoot>
        </div>
      </NetFrame>
    );

  /* ================================================================ how it ended */
  if (over && shown) {
    const lines = v.awards ? awardLines(v.awards, call, zh) : [];
    const title = v.winner ? (zh ? `${sideName(v.winner, true)}赢了` : `${sideName(v.winner, false)} wins`) : zh ? "一样多，平手" : "Dead level";
    const poster = (): Poster => ({ lang, title, sub: zh ? "谁的桶更满" : "the fuller tub", ml: v.tubs, most, win: v.winner, lines: v.awards ? awardLines(v.awards, (p) => nameOf(p ?? "") || (zh ? "走了的人" : "someone"), zh) : [] });
    return (
      <NetFrame {...frame}>
        <canvas ref={paper} className="sp-confetti" aria-hidden="true" />
        <div className="tio-land tio-watch">
          <h2>{title}</h2>
          <Tubs zh={zh} ml={ml} most={most} pouring={pouring} win={v.winner} />
          {isHost ? (
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("again")}>
              {zh ? "再来一局" : "Play again"}
            </button>
          ) : (
            <Waiting>{zh ? `等主人 ${hostName} 再开一局` : `Waiting for ${hostName} to go again`}</Waiting>
          )}
          <AwardList lines={lines} />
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
      ear={sound || tvSound}
      onSettle={(x) => ((lies.current = x), g("settle", { on: x }))}
      onNews={(x) => status === "open" && g("w", x)}
      onEnd={(x) => ((ended.current = { ...x, heat: v.heat }), g("end", ended.current))}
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
        <Runner seat={room?.seats.find((x) => x.id === pid)} end={t?.end} going={v.phase === "run"} />
        <strong>{call(pid)}</strong>
        {t ? (
          <em>{t.end === "home" ? `+${mlSay(t.ml)}` : END[t.end].title[zh ? "zh" : "en"]}</em>
        ) : v.phase === "place" ? (
          <em>{r!.st === "set" ? (zh ? "放稳了" : "Steady") : zh ? "正在躺下" : "Getting down"}</em>
        ) : away ? (
          <em>{zh ? "掉线了，等 8 秒" : "Away: 8 seconds"}</em>
        ) : null}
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
          {over
            ? zh ? "谁的桶更满？" : "Whose tub is fuller?"
            : v.phase === "result"
              ? heatLog.some((t) => t.end === "home") ? (zh ? "倒进桶里" : "Into the tubs") : zh ? "这趟没送到" : "Nothing got there"
              : v.phase === "place"
                ? zh ? `${mates.map((r) => call(r.pid)).join("、")} 躺下放手机` : `${mates.map((r) => call(r.pid)).join(" & ")} getting down`
                : zh ? "护着点，别碰手机" : "Walk alongside. Don't touch the phone"}
        </h2>
        <Tubs zh={zh} ml={ml} most={most} pouring={pouring} far={farGlasses({ far, v, ml, pouring, zh, name: call, none: on })} under={{ pink: tellTrip("pink"), mint: tellTrip("mint") }} />
        {v.phase === "result" && (
          <>
            <p className="sp-note">{zh ? `下一趟：${nexts}` : `Next: ${nexts}`}</p>
            {isHost ? (
              // (it goes on by itself: a small phone stays with the tubs, and doesn't scroll down to this)
              <button type="button" className="btn btn-primary btn-lg btn-block" data-follow="no" onClick={() => g("next")}>
                {zh ? "下一趟" : "Next trip"}
                {nextIn > 0 && <span className="tabular"> {nextIn}</span>}
              </button>
            ) : (
              <Waiting>{zh ? `${nextIn} 秒后下一趟` : `Next trip in ${nextIn}`}</Waiting>
            )}
          </>
        )}
        {!over && (
          <HostRow later>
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
        )}
      </div>
      {carry}
    </NetFrame>
  );
}
