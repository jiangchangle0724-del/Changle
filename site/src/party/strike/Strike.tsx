import { Minus, Plus, RotateCcw, Users } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGameRun } from "../../games/GameRun";
import { GameShell, usePenalty } from "../../games/GameShell";
import { NextUp } from "../../games/NextUp";
import { GAME_BY_ID } from "../../games/registry";
import { Toggle } from "../../games/Setup";
import { refreshAudio, unlockAudio } from "../../lib/audio/engine";
import { reduced } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { sfx } from "../../lib/sfx";
import { track } from "../../lib/track";
import { bestOf, END_MAX, LEAD, middleOut, MODES, TOGETHER, type StrikeMode } from "../../shared/strike/rules";
import { usePenaltyText, useStore } from "../../store";
import { enableSensors, sensorStatus, useWakeLock } from "../sensors";
import { Alone } from "./play";
import { Facts, SharePicture } from "./Result";
import { endLine, HOUSE, modeLine, MODE_NAME, rulesText, sideName, sizeName, TITLE, VERDICT } from "./say";
import type { Ears } from "./scene";
import { sizes, type Laid } from "./sim";
import { Blind, Plate, Said, useTable } from "./Table";
import { outcomeOf } from "./together";
import { CLIPS } from "./voice";

/** What was chosen the last time, on this phone. */
type Settings = { mode: StrikeMode; n: number; who: number; sky: boolean; calm: boolean; tilt: boolean };
const KEPT = "changle.strike";
function kept(): Settings {
  const d: Settings = { mode: "duel", n: 1, who: 0, sky: false, calm: reduced(), tilt: false };
  try {
    const x = JSON.parse(localStorage.getItem(KEPT) ?? "{}") as Partial<Settings>;
    return {
      mode: MODES.find((m) => m === x.mode) ?? d.mode,
      n: Number.isInteger(x.n) ? Math.min(END_MAX, Math.max(1, x.n!)) : d.n,
      who: x.who === 1 || x.who === 2 ? x.who : 0,
      sky: x.sky === true,
      calm: typeof x.calm === "boolean" ? x.calm || d.calm : d.calm,
      tilt: false, // (the sensor is asked for with a tap, every visit)
    };
  } catch {
    return d;
  }
}
const ALL: Ears = { own: 1, table: 1, hall: 1 };
const seed = () => 1 + Math.floor(Math.random() * 0x7ffffff);
const INTRO: Record<StrikeMode, string> = { duel: "inDuel", mill: "inMill", lamp: "inLamp", nian: "inNian", five: "inFive" };
/** The ways of playing the smith has explained on this visit: after that he only counts. */
const told = new Set<StrikeMode>();

/** 趁热打铁 on one phone: alone against the house, with a crew of it, or two people face to face over a phone laid flat. */
export function Strike({ onBack }: { onBack: () => void }) {
  const { lang, players } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const penalty = usePenalty();
  const run = useGameRun();
  const [set, setSet] = useState(kept);
  const { mode, n, who } = set;
  const together = TOGETHER[mode];
  const { box, scene, hud, blind } = useTable(set.calm, ALL);
  const [phase, setPhase] = useState<"menu" | "play" | "end">("menu");
  const [duo, setDuo] = useState(false);
  const [round, setRound] = useState(0);
  const [asking, setAsking] = useState(false);
  const [deaf, setDeaf] = useState(false);
  const table = useRef<Alone | null>(null);
  useEffect(() => holdBackground(), []);
  useWakeLock(phase === "play");
  useEffect(() => void window.scrollTo(0, 0), [phase]);

  const change = (s: Partial<Settings>) => {
    const next = { ...set, ...s };
    setSet(next);
    try {
      localStorage.setItem(KEPT, JSON.stringify(next));
    } catch {
      /* a phone that keeps nothing */
    }
  };

  /* ---- behind the menu the house plays by itself ---- */
  const title = useCallback(() => {
    if (!scene) return;
    const { innerWidth: w, innerHeight: h } = window;
    const wide = w > h * 0.95;
    const low = h < 560;
    const short = !low && !wide && h < 740;
    const lines = TITLE[lang][zh ? (wide || short || low ? 0 : 1) : low ? 0 : wide || short ? 1 : 2];
    scene.title(lines, { wide: low ? 0.5 : wide ? 0.5 : zh ? (short ? 0.86 : 0.74) : 0.8, tall: low ? 0.24 : short ? 0.24 : 0.36, y: low ? 0.52 : wide ? 0.5 : short ? 0.6 : 0.5 });
  }, [scene, lang, zh]);
  useEffect(() => {
    if (!scene || phase !== "menu") return;
    const lay = (): Laid => ({ seed: seed(), n, mode: MODES.indexOf(mode), level: 1 });
    scene.attract(new Alone(lay(), lay));
    title();
    scene.start();
    window.addEventListener("resize", title);
    return () => window.removeEventListener("resize", title);
  }, [scene, phase, mode, n, title]);
  useEffect(() => () => scene?.tilt(false), [scene]);

  const begin = (two: boolean) => {
    if (!scene) return;
    unlockAudio();
    void refreshAudio();
    const explain = !told.has(mode);
    told.add(mode);
    const lead = explain ? CLIPS[lang][INTRO[mode]][2] + 0.6 : n > 1 ? LEAD : 2.6;
    table.current = new Alone({ seed: seed(), n, mode: MODES.indexOf(mode), lead, level: who, sky: set.sky && n > 1 && !together });
    const mid = middleOut(n)[0];
    setDuo(two);
    setRound((r) => r + 1);
    if (phase === "end") track("again", "strike", "one");
    setPhase("play");
    scene.begin({ play: table.current, here: two ? [mid, n + mid] : [mid], duo: two, who, explain });
    scene.tilt(set.tilt && !two);
    scene.start();
  };
  const tilt = (on: boolean) => {
    if (!on) return change({ tilt: false });
    // (an iPhone gives the sensor only to a tap)
    setAsking(true);
    setDeaf(false);
    void (sensorStatus() === "on" ? Promise.resolve(true) : enableSensors()).then((ok) => {
      setAsking(false);
      setDeaf(!ok);
      if (ok) change({ tilt: true });
    });
  };

  /* ---- over ---- */
  const done = hud?.phase === "done";
  useEffect(() => {
    if (phase === "play" && done) setPhase("end");
  }, [phase, done]);
  const result = useMemo(() => {
    const g = phase === "end" ? table.current?.r.g : null;
    if (!g) return null;
    const { men, ...o } = outcomeOf(g);
    const deeds = men.map(([shots, hot, hits, goals, saves, lit]) => ({ shots, hot, hits, goals, saves, lit }));
    return { ...o, deeds, best: n > 1 ? bestOf(mode, deeds) : [] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, round]);
  const mine = middleOut(n)[0];
  useEffect(() => {
    if (!result || !scene) return;
    const top = result.best[0];
    if (top && result.over < 2) scene.praise(({ goals: "tgoal", saves: "tsave", hot: "thot", shots: "tshot", lit: "tgoal", hits: "tshot" } as const)[top.k]);
    if (!duo || result.over > 1) return;
    const t = window.setTimeout(() => penalty.show({ who: [sideName(result.over ? "gold" : "jade", zh)], kind: "sip", note: zh ? "炉子被端了" : "Your forge went up" }), 1800);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  const alone = !duo && n === 1 && !together;
  const names: [string, string] = alone ? [zh ? "你" : "You", HOUSE[who][zh ? "zh" : "en"]] : [sideName("gold", zh), sideName("jade", zh)];
  const placeName = (i: number) => (i === mine && !duo ? (zh ? "你" : "You") : `${sideName(i < n ? "gold" : "jade", zh)}${zh ? "" : " "}${(i % n) + 1}`);
  const won = result && !duo && result.over < 2 ? result.over === 0 : undefined;

  const shell = { title: GAME_BY_ID.strike.name, rules: rulesText(lang, custom).map((r) => <p key={r}>{r}</p>), onBack, penalty: penalty.call, onPenaltyDone: penalty.done };
  const actions =
    blind || phase === "play" ? undefined : phase === "end" ? (
      <>
        <button type="button" className="btn btn-ghost btn-lg" onClick={() => (sfx.tap(), setPhase("menu"))}>
          {zh ? "换个玩法" : "Change it"}
        </button>
        <button type="button" className="btn btn-primary btn-lg" onClick={() => begin(duo)}>
          <RotateCcw size={20} aria-hidden="true" /> {zh ? "再打一局" : "Play again"}
        </button>
      </>
    ) : (
      <>
        <button type="button" className="btn btn-ghost btn-lg" disabled={!scene} onClick={() => begin(true)}>
          <Users size={20} aria-hidden="true" /> {zh ? "两个人一起" : "2 players"}
        </button>
        <button type="button" className="btn btn-primary btn-lg" disabled={!scene} onClick={() => begin(false)}>
          {zh ? "开炉" : "Light up"}
        </button>
      </>
    );
  const says = [set.tilt && (zh ? "倾斜瞄准" : "Tilt to aim"), set.sky && n > 1 && !together && (zh ? "会变天" : "Weather"), set.calm && (zh ? "少闪" : "Fewer flashes")].filter((x) => !!x);

  return (
    <GameShell
      bleed
      {...shell}
      status={phase === "play" ? { kind: "round", current: round } : undefined}
      setup={
        phase !== "menu" || blind
          ? undefined
          : {
              says: says.length ? says : [zh ? "手指瞄准" : "Aim with a finger"],
              children: (
                <>
                  <Toggle label={zh ? "倾斜手机来瞄准" : "Tilt the phone to aim"} note={deaf ? (zh ? "这里读不到手机的倾斜。用手机自带的浏览器打开，再允许「动作与方向」" : "Can't read the tilt here. Open this in the phone's own browser and allow Motion & Orientation") : zh ? "一个人玩的时候，按住照样发射" : "When you play alone. Hold to fire as before"} on={set.tilt} disabled={asking} onChange={tilt} />
                  <Toggle label={zh ? "会变天" : "Weather"} note={zh ? "2 对 2 以上：下雪、下铁雨、熄灯" : "From 2 v 2: snow, iron rain, lights out"} on={set.sky} onChange={(sky) => change({ sky })} />
                  <Toggle label={zh ? "少闪一点" : "Fewer flashes"} note={zh ? "进球不闪、画面不晃" : "No flash at a goal, no shaking"} on={set.calm} onChange={(calm) => change({ calm })} />
                </>
              ),
            }
      }
      actions={actions}
    >
      <div className="sk" data-phase={phase} data-duo={(duo && phase !== "menu") || undefined}>
        <div className="sk-view" ref={box} role="img" aria-label={zh ? "石道两头各一座炉子，中间是要抢的东西" : "A stone lane with a forge at each end, and what they are fighting over between them"} />
        {blind && <Blind />}
        {hud && !blind && phase !== "menu" && (
          <>
            {!(duo && n === 1 && MODES.indexOf(mode) < 2) && <Plate hud={hud} names={names} mine={duo ? undefined : "gold"} />}
            <Said hud={hud} duo={duo} hold={sizes(n).hold} />
          </>
        )}
        {phase === "menu" && !blind && (
          <div className="sk-menu">
            <div className="sk-modes" role="radiogroup" aria-label={zh ? "怎么玩" : "How to play"}>
              {MODES.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={m === mode} onClick={() => (sfx.tap(), change({ mode: m }))}>
                  {MODE_NAME[m][lang]}
                </button>
              ))}
            </div>
            <p className="sk-what">{modeLine(mode, n, zh)}</p>
            <div className="sk-row">
              <Size n={n} zh={zh} together={together} onChange={(x) => change({ n: x })} />
              <div className="seg sk-who" role="group" aria-label={zh ? "对手多厉害" : "How good the house is"}>
                {HOUSE.map((h, i) => (
                  <button key={h.en} type="button" aria-pressed={i === who} onClick={() => (sfx.tap(), change({ who: i }))}>
                    {h[lang]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
        {phase === "end" && result && (
          <div className="sk-result">
            <h2>{alone ? VERDICT[won ? "win" : "lose"][who][lang] : endLine(result, zh, won)}</h2>
            <Facts zh={zh} result={result} name={placeName} jade={(i) => i >= n} mine={alone ? 0 : undefined} />
            <SharePicture
              make={() => ({
                lang,
                shot: scene?.photo() ?? null,
                title: duo || !alone ? undefined : won ? (zh ? `赢了${HOUSE[who].zh}` : `Beat the ${HOUSE[who].en.toLowerCase()}`) : undefined,
                result,
                mode,
                n,
                lines: result.best.map((b) => ({ k: b.k, who: placeName(b.i), v: b.v })),
              })}
            />
            {run && players.length > 1 && <NextUp after="strike" onStart={(id) => run.next(id)} />}
          </div>
        )}
      </div>
    </GameShell>
  );
}

/** How many at each end, with a finger on either side of it. */
export function Size({ n, min = 1, zh, together, onChange }: { n: number; min?: number; zh: boolean; together: boolean; onChange: (n: number) => void }) {
  const step = (d: number) => {
    sfx.tap();
    onChange(Math.min(END_MAX, Math.max(min, n + d)));
  };
  return (
    <div className="sk-size" role="group" aria-label={zh ? "几个人" : "How many"}>
      <button type="button" disabled={n <= min} aria-label={zh ? "少一点人" : "Fewer people"} onClick={() => step(-1)}>
        <Minus size={18} aria-hidden="true" />
      </button>
      <output className="tabular">{sizeName(n, together, zh)}</output>
      <button type="button" disabled={n >= END_MAX} aria-label={zh ? "多一点人" : "More people"} onClick={() => step(1)}>
        <Plus size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
