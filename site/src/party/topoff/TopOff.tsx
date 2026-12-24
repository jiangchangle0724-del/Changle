import { ArrowLeftRight, Hand, RotateCcw, Shuffle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useGameRun } from "../../games/GameRun";
import { GameShell, usePenalty } from "../../games/GameShell";
import { GameToy } from "../../games/GameToy";
import { NextUp } from "../../games/NextUp";
import { GAME_BY_ID } from "../../games/registry";
import { Resume, useKeepProgress } from "../../games/Resume";
import { Choice, Stepper } from "../../games/Setup";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { shuffle } from "../../lib/random";
import { haptic, sfx } from "../../lib/sfx";
import { track } from "../../lib/track";
import { refreshAudio, unlockAudio } from "../../lib/audio/engine";
import { awards, COUNT_MS, GLASSES, other, runnerAt, SIDES, tripsOf, tub, winner, type Side, type Trip } from "../../shared/topoff/rules";
import { usePenaltyText, useStore } from "../../store";
import { primeVoice } from "../dj/announce";
import { enableSensors, sensorStatus, useSensorStatus, useWakeLock } from "../sensors";
import { Trouble } from "../spill/Parts";
import { sensorTrouble } from "../spill/say";
import { Carry } from "./Carry";
import { AwardList, awardLines, PillowRow, Safety, SettingsRows, settingsSay, SharePoster, Steps, type Settings } from "./Parts";
import { END, homeTitle, mlSay, rulesText, sideName } from "./say";
import { Tubs, useTubs } from "./Tubs";

type Teams = Record<Side, string[]>;
type Kept = { set: Settings; pillow: boolean; solo: boolean; teams: Teams | null; each: number; first: Side; log: Trip[] };
const split = (ids: string[]): Teams => ({ pink: ids.filter((_, i) => i % 2 === 0), mint: ids.filter((_, i) => i % 2) });
const NONE = { pink: 0, mint: 0 };

/* the most anybody got there on this phone, by glass and way up */
const BEST = "changle.topoff.best";
const readBest = (): Record<string, number> => {
  try {
    const x = JSON.parse(localStorage.getItem(BEST) ?? "{}") as unknown;
    return x && typeof x === "object" ? (x as Record<string, number>) : {};
  } catch {
    return {};
  }
};

/** 顶住了 with one phone: it goes from forehead to forehead, and each trip into a tub. */
export function TopOff({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="topoff" version={1}>
      {(saved) => <TopOffGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function TopOffGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, lang, sound } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const penalty = usePenalty();
  const run = useGameRun();
  const sensors = useSensorStatus();
  useEffect(() => holdBackground(), []);

  const [set, setSet] = useState<Settings>(saved?.set ?? { glass: "large", pose: "lie", limit: 60 });
  const [pillow, setPillow] = useState(saved?.pillow ?? false);
  const [solo, setSolo] = useState(saved?.solo ?? players.length === 1);
  const [teams, setTeams] = useState<Teams | null>(() => saved?.teams ?? (players.length >= 2 ? split(shuffle(players).map((p) => p.id)) : null));
  const [each, setEach] = useState(saved?.each ?? 2);
  const [first, setFirst] = useState<Side>(saved?.first ?? "pink");
  const [log, setLog] = useState<Trip[]>(saved?.log ?? []);
  const [phase, setPhase] = useState<"setup" | "call" | "carry" | "result" | "end">(saved?.log.length ? "call" : "setup");
  const [goAt, setGoAt] = useState(0);
  const [asking, setAsking] = useState(false);
  const [record, setRecord] = useState(false);
  useKeepProgress<Kept>({ set, pillow, solo, teams, each, first, log }, log.length > 0 && phase !== "end" && !solo);
  useWakeLock(phase !== "setup" && phase !== "end");
  useEffect(() => void window.scrollTo(0, 0), [phase]);

  const full = GLASSES[set.glass].ml;
  const trips = solo ? 1 : teams ? tripsOf([teams.pink.length, teams.mint.length]) : each;
  const all = solo ? 1 : trips * 2;
  const nameOf = (id: string | null) => players.find((p) => p.id === id)?.name ?? "";
  const turn = (k: number): { side: Side; pid: string | null } => {
    if (solo) return { side: "mint", pid: players.length === 1 ? players[0].id : null };
    const side = k % 2 ? other(first) : first;
    return { side, pid: teams ? runnerAt(teams[side], k >> 1) : null };
  };
  const last = log[log.length - 1];
  const up = turn(phase === "result" || phase === "end" ? Math.max(0, log.length - 1) : log.length);
  const who = (t: { side: Side; pid: string | null }, i: number) => nameOf(t.pid) || (solo ? "" : zh ? `第 ${(i >> 1) + 1} 个` : `Runner ${(i >> 1) + 1}`);

  /* ---- a trip ---- */
  const lie = () => {
    haptic(12);
    unlockAudio();
    void refreshAudio();
    primeVoice();
    const go = () => {
      setAsking(false);
      setGoAt(0);
      setPhase("carry");
    };
    // (an iPhone gives the sensor only to a tap; a phone without one plays with the others' eyes)
    if (sensorStatus() === "on" || sensorStatus() === "none") return go();
    setAsking(true);
    void enableSensors().then((ok) => (ok || sensorStatus() === "none" ? go() : setAsking(false)));
  };
  const ended = (t: Pick<Trip, "end" | "ml" | "ms">) => {
    const next = [...(solo ? [] : log), { ...up, ...t }];
    setLog(next);
    setGoAt(0);
    if (solo) {
      const key = `${set.glass}-${set.pose}`;
      const best = readBest();
      const beat = t.ml > (best[key] ?? 0);
      setRecord(beat);
      if (beat)
        try {
          localStorage.setItem(BEST, JSON.stringify({ ...best, [key]: t.ml }));
        } catch {
          /* a phone that keeps nothing */
        }
    }
    setPhase(next.length >= all ? "end" : "result");
  };
  const undo = () => {
    sfx.tap();
    setLog(log.slice(0, -1));
    setPhase("call");
  };
  const caught = () => {
    haptic([60, 60, 60]);
    setLog([...log.slice(0, -1), { ...last, end: "hand", ml: 0 }]);
  };
  const start = () => {
    if (phase === "end") {
      track("again", "topoff", "one");
      setFirst(other(first));
    } else if (!solo) setFirst(Math.random() < 0.5 ? "pink" : "mint");
    setLog([]);
    setPhase("call");
  };

  /* ---- the end: once the water is in ---- */
  const win = phase === "end" && !solo ? winner(log) : null;
  const [shown, setShown] = useState(false);
  const paper = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (phase !== "end") return setShown(false);
    const id = window.setTimeout(() => {
      setShown(true);
      if (solo ? !last?.ml : !win) return;
      if (sound) sfx.win();
      if (!reduced()) confetti(paper.current, { x: 0.5, y: 0.5, angle: -90, spread: 90, count: 120 });
      if (win) {
        const names = teams?.[other(win)].map(nameOf).filter(Boolean) ?? [];
        window.setTimeout(() => penalty.show({ who: names.length ? names : [sideName(other(win), zh)], kind: "sip", note: zh ? "你们的桶浅" : "Your tub came up short" }), 1500);
      }
    }, last?.ml ? 2100 : 500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const trouble = sensorTrouble(sensors, zh, zh ? "躺好了" : "I'm down");
  const shell = { title: GAME_BY_ID.topoff.name, rules: rulesText(lang, custom).map((r) => <p key={r}>{r}</p>), onBack, penalty: penalty.call, onPenaltyDone: penalty.done };
  const status = solo ? undefined : ({ kind: "round", current: Math.min(all, phase === "result" ? log.length : log.length + 1), total: all } as const);

  if (phase === "setup")
    return (
      <GameShell
        {...shell}
        setup={{
          says: [solo ? (zh ? "一个人" : "Solo") : zh ? "两队接力" : "Relay", ...settingsSay(set, zh), pillow && (zh ? "抱枕" : "Pillow")],
          children: (
            <>
              <Choice
                label={zh ? "怎么玩" : "How"}
                value={solo}
                options={[
                  { value: false, label: zh ? "两队接力" : "Two teams" },
                  { value: true, label: zh ? "一个人破纪录" : "Solo record" },
                ]}
                onPick={setSolo}
              />
              {!solo && !teams && <Stepper label={zh ? "每队几趟" : "Trips a team"} value={each} min={1} max={5} onChange={setEach} />}
              <SettingsRows zh={zh} value={set} onChange={(s) => setSet({ ...set, ...s })} />
              <PillowRow zh={zh} on={pillow} onChange={setPillow} />
            </>
          ),
        }}
        actions={
          <button type="button" className="btn btn-primary btn-lg" onClick={start}>
            {zh ? "开始" : "Start"}
          </button>
        }
      >
        <GameToy id="topoff">{zh ? "手机就是一杯水。顶在头上，不许扶，走到终点倒进桶里" : "Your phone is a glass of water. Balance it on your head, no hands, and pour it out at the finish"}</GameToy>
        <Safety zh={zh} pose={set.pose} pillow={pillow} />
        {!solo && teams && (
          <div className="tio-teams">
            {SIDES.map((side) => (
              <section key={side} data-side={side}>
                <h3>{sideName(side, zh)}</h3>
                <ul>
                  {teams[side].map((id) => (
                    <li key={id}>
                      <button
                        type="button"
                        disabled={teams[side].length < 2}
                        aria-label={zh ? `${nameOf(id)}换到${sideName(other(side), true)}` : `Move ${nameOf(id)} to ${sideName(other(side), false)}`}
                        onClick={() => {
                          sfx.tap();
                          setTeams({ ...teams, [side]: teams[side].filter((x) => x !== id), [other(side)]: [...teams[other(side)], id] });
                        }}
                      >
                        {nameOf(id)}
                        <ArrowLeftRight size={14} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <button type="button" className="sp-quiet" onClick={() => (sfx.shuffle(), setTeams(split(shuffle(players).map((p) => p.id))))}>
              <Shuffle size={16} aria-hidden="true" /> {zh ? "重新分队" : "Shuffle the teams"}
            </button>
          </div>
        )}
      </GameShell>
    );

  if (phase === "call" || phase === "carry")
    return (
      <GameShell
        {...shell}
        status={status}
        actions={
          <button type="button" className="btn btn-primary btn-lg" disabled={asking} onClick={lie}>
            {asking ? (zh ? "等手机点头…" : "Asking the phone…") : set.pose === "lie" ? (zh ? "躺好了" : "I'm down") : zh ? "坐好了" : "I'm seated"}
          </button>
        }
      >
        <div className="tio-call" data-side={up.side}>
          <img src="/art/v1/topoff/lie.webp" alt="" width={560} height={560} draggable={false} />
          <h2>
            {!solo && <i>{sideName(up.side, zh)}</i>}
            {who(up, log.length) || (zh ? "该你了" : "You're up")}
          </h2>
          <Steps zh={zh} pose={set.pose} />
          {trouble && sensors === "denied" ? (
            <>
              <Trouble trouble={trouble} zh={zh} />
              <button type="button" className="sp-quiet" onClick={() => (setGoAt(0), setPhase("carry"))}>
                {zh ? "不用感应，大家用眼睛判" : "Play without it: everybody judges by eye"}
              </button>
            </>
          ) : (
            trouble && <p className="sp-note">{zh ? "这部手机感应不到动作，剩多少由大家说了算。" : "This phone can't feel itself move, so everybody says how much is left."}</p>
          )}
        </div>
        {phase === "carry" && (
          <Carry
            key={log.length}
            zh={zh}
            glass={set.glass}
            side={up.side}
            team={!solo}
            name={who(up, log.length)}
            limit={set.limit}
            goAt={goAt}
            sound={sound}
            onSettle={(on) => setGoAt(on ? performance.now() + COUNT_MS + 500 : 0)}
            onEnd={ended}
            onAway={(on) => on && setPhase("call")}
            onQuit={() => setPhase("call")}
          />
        )}
      </GameShell>
    );

  /* ---- a trip is in, or all of them ---- */
  const over = phase === "end";
  const a = awards(log, full);
  const lines = solo ? [] : awardLines(a, (id) => nameOf(id), zh);
  const share = last.ml / full;
  const title = over && !solo ? (win ? (zh ? `${sideName(win, true)}赢了` : `${sideName(win, false)} wins`) : zh ? "一样多，平手" : "Dead level") : last.end === "home" ? homeTitle(share)[zh ? "zh" : "en"] : END[last.end].title[zh ? "zh" : "en"];
  const best = readBest()[`${set.glass}-${set.pose}`] ?? 0;
  return (
    <GameShell
      {...shell}
      status={over ? undefined : status}
      actions={
        <button type="button" className="btn btn-primary btn-lg" onClick={over ? start : () => setPhase("call")}>
          {over ? (
            <>
              <RotateCcw size={20} aria-hidden="true" /> {solo ? (zh ? "再走一趟" : "Go again") : zh ? "再来一局" : "Play again"}
            </>
          ) : zh ? (
            "下一个"
          ) : (
            "Next up"
          )}
        </button>
      }
    >
      <canvas ref={paper} className="sp-confetti" aria-hidden="true" />
      <Landing key={log.length} zh={zh} log={log} most={trips * full} win={over && shown ? win : null} solo={solo ? "mint" : undefined} sound={sound}>
        {(landed) => (
          <>
            <h2 data-hide={(over && !solo && !shown) || (last.end === "home" && !landed) || undefined}>{title}</h2>
            {(!over || solo) && (
              <p>
                {last.end === "home" ? (zh ? `送到 ${mlSay(last.ml)}，用了 ${(last.ms / 1000).toFixed(1)} 秒` : `${mlSay(last.ml)} in ${(last.ms / 1000).toFixed(1)}s`) : END[last.end].line[zh ? "zh" : "en"]}
              </p>
            )}
            {solo && <p className="tio-best">{record && last.ml > 0 ? (zh ? "新纪录！" : "New record!") : best ? (zh ? `这部手机的纪录：${mlSay(best)}` : `Best on this phone: ${mlSay(best)}`) : zh ? "还没有纪录" : "No record yet"}</p>}
            {over && !solo && shown && <AwardList lines={lines} />}
          </>
        )}
      </Landing>
      {!solo && (!over || !win) && (
        <div className="tio-fix">
          {last.end === "home" && (
            <button type="button" className="sp-quiet" onClick={caught}>
              <Hand size={16} aria-hidden="true" /> {zh ? "刚才扶了" : "That was held"}
            </button>
          )}
          <button type="button" className="sp-quiet" onClick={undo}>
            <RotateCcw size={16} aria-hidden="true" /> {zh ? "这趟重走" : "Redo this trip"}
          </button>
        </div>
      )}
      {over && shown && (!solo || last.ml > 0) && (
        <SharePoster
          zh={zh}
          make={() => ({ lang, title: solo ? mlSay(last.ml) : title, sub: solo ? (zh ? `${settingsSay(set, true)[0]}顶到终点，用了 ${(last.ms / 1000).toFixed(1)} 秒` : `${settingsSay(set, false)[0]} glass, ${(last.ms / 1000).toFixed(1)}s, no hands`) : zh ? "谁的桶更满" : "the fuller tub", ml: solo ? { ...NONE, mint: last.ml } : { pink: tub(log, "pink"), mint: tub(log, "mint") }, most: trips * full, win, solo: solo ? "mint" : undefined, lines })}
        />
      )}
      {over && shown && !solo && run && <NextUp after="topoff" onStart={run.next} onAll={onBack} />}
    </GameShell>
  );
}

/** The last trip goes into its tub while everybody watches. */
function Landing({ zh, log, most, win, solo, sound, children }: { zh: boolean; log: Trip[]; most: number; win: Side | null; solo?: Side; sound: boolean; children: (landed: boolean) => React.ReactNode }) {
  const before = useRef(log.slice(0, -1));
  const { ml, pouring } = useTubs({ pink: tub(log, "pink"), mint: tub(log, "mint") }, sound, most, { pink: tub(before.current, "pink"), mint: tub(before.current, "mint") });
  const landed = ml.pink === tub(log, "pink") && ml.mint === tub(log, "mint");
  const last = log[log.length - 1];
  return (
    <div className="tio-land">
      {last.end === "drop" && <img src="/art/v1/topoff/drop.webp" alt="" width={560} height={560} draggable={false} />}
      <Tubs zh={zh} ml={ml} most={most} pouring={pouring} win={win} solo={solo} />
      {children(landed)}
    </div>
  );
}
