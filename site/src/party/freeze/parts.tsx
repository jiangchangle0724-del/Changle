/**
 * 木头人蹦迪 · the pieces its screens share (one phone, everyone's own phone, and the big screen):
 * the three rules as pictures, the big word at the cut, a round's new trick, the hold running out,
 * the settings, and the demo that plays itself behind the start screen.
 */
import { Camera, Hand, Music, OctagonPause, Snail, VenetianMask } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { T } from "../../i18n";
import { reduced } from "../../lib/anim";
import type { Trick } from "../../shared/engine/games/freezeRound";
import { usePenaltyText, useStore } from "../../store";
import type { Show, Sign } from "./club/ClubStage";
import { FreezeCamera } from "./camera";
import { poseName, PosePic } from "./poses";
import { TRACKS } from "./songs";

/* ------------------------------------------------------------------ the words */

/** The tricks: their names, and what to do about each in one breath. */
export const TRICKS: Record<Trick, { name: T; line: T }> = {
  pose: { name: { zh: "定格造型", en: "Strike a pose" }, line: { zh: "音乐一停，摆出墙上这个造型", en: "When it stops, strike the pose on the wall" } },
  slow: { name: { zh: "慢动作", en: "Slow motion" }, line: { zh: "音乐变慢时，只许慢慢跳", en: "When the music slows, dance slowly" } },
  fake: { name: { zh: "假停", en: "Fake stop" }, line: { zh: "有时音乐停一下又回来，骗你的", en: "It may stop and come right back. Gotcha" } },
};

/** What the screen on the wall says while they dance. */
export function litSign(o: { zh: boolean; round: number; pose: number; part: "wait" | "play" | "slow" | "fake"; fresh: Trick | null; fooled: boolean }): Sign {
  const { zh } = o;
  if (o.part === "wait") return { word: zh ? `第 ${o.round} 轮` : `Round ${o.round}`, sub: o.fresh ? (zh ? `新花样：${TRICKS[o.fresh].name.zh}` : `New: ${TRICKS[o.fresh].name.en}`) : undefined };
  if (o.part === "slow") return { word: zh ? "慢动作" : "Slow\nmotion", sub: zh ? "慢慢跳" : "Easy does it" };
  if (o.fooled) return { word: zh ? "骗你的！" : "Gotcha!" };
  if (o.pose >= 0) return { pose: o.pose, word: poseName(o.pose, zh) };
  return { word: zh ? "跳！" : "Dance!" };
}
/** And what is cut into the boards once it's all wood. */
export const cutSign = (zh: boolean, pose: number): Sign => (pose >= 0 ? { pose, word: poseName(pose, zh) } : { word: zh ? "木头人" : "Freeze" });
export const titleSign = (zh: boolean): Sign => ({ word: zh ? "木头人\n蹦迪" : "Freeze\nDance" });

/* ------------------------------------------------------------------ on the screen */

/** The whole game in three pictures: the music plays, it stops, whoever moved goes over. `step` follows the demo behind them. */
export function HowTo({ step }: { step: number }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const steps: { icon: ReactNode; when: string; then: string }[] = [
    { icon: <Music />, when: zh ? "音乐响" : "Music on", then: zh ? "跳起来" : "Dance" },
    { icon: <OctagonPause />, when: zh ? "音乐停" : "Music off", then: zh ? "变木头" : "Turn to wood" },
    { icon: <Hand />, when: zh ? "谁动了" : "Moved?", then: zh ? "推倒他" : "Over you go" },
  ];
  return (
    <ol className="fz-how">
      {steps.map((s, i) => (
        <li key={i} className={step === i ? "is-now" : ""}>
          <span className="fz-how-icon" aria-hidden="true">
            {s.icon}
          </span>
          <span className="fz-how-when">{s.when}</span>
          <strong>{s.then}</strong>
        </li>
      ))}
    </ol>
  );
}

/** The word that lands across the screen at the cut, and goes. */
export function Splash({ k, children, tone = "wood" }: { k: string | number; children: ReactNode; tone?: "wood" | "bad" | "slow" }) {
  return (
    <span className={`fz-splash is-${tone}`} role="alert" key={k}>
      <span>{children}</span>
    </span>
  );
}

/** A round's new trick, or its pose: what's different this time, over the buttons. */
export function RoundNote({ fresh, pose }: { fresh: Trick | null; pose: number }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  if (fresh)
    return (
      <p className="fz-fresh" role="status">
        <span className="fz-fresh-tag">{zh ? "新花样" : "New trick"}</span>
        <strong>{zh ? TRICKS[fresh].name.zh : TRICKS[fresh].name.en}</strong>
        <span>{zh ? TRICKS[fresh].line.zh : TRICKS[fresh].line.en}</span>
      </p>
    );
  return pose >= 0 ? (
    <p className="fz-line">
      {zh ? "音乐一停，摆：" : "When it stops, strike: "}
      <strong className="fz-pose-name">{poseName(pose, zh)}</strong>
    </p>
  ) : null;
}

/** How long to hold, draining away. */
export function HoldBar({ endsPerf, ms }: { endsPerf?: number; ms: number }) {
  const late = useMemo(() => (endsPerf == null ? 0 : Math.round(endsPerf - ms - performance.now())), [endsPerf, ms]);
  return (
    <span className="fz-hold" aria-hidden="true">
      <i key={endsPerf} style={{ animationDuration: `${ms}ms`, animationDelay: `${late}ms` }} />
    </span>
  );
}

/* ------------------------------------------------------------------ the settings */

export type Setup = { mode: "out" | "drink"; track?: string; poses: boolean; slowmo: boolean; fakes: boolean; cam?: boolean };

/** Knockout, or everyone stays and drinks: the one choice worth making before the music. */
export function ModePick({ mode, onMode, disabled = false }: { mode: "out" | "drink"; onMode: (m: "out" | "drink") => void; disabled?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  return (
    <div className="seg fz-mode" role="group" aria-label={zh ? "玩法" : "Mode"}>
      <button type="button" aria-pressed={mode === "out"} disabled={disabled} onClick={() => onMode("out")}>
        {zh ? "淘汰赛" : "Knockout"}
      </button>
      <button type="button" aria-pressed={mode === "drink"} disabled={disabled} onClick={() => onMode("drink")}>
        {custom ? (zh ? "惩罚版" : "Penalty") : zh ? "喝酒版" : "Drinking"}
      </button>
    </div>
  );
}

function Option({ icon, name, line, on, onToggle, disabled }: { icon: ReactNode; name: string; line: string; on: boolean; onToggle: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="fz-option" aria-pressed={on} disabled={disabled} onClick={onToggle}>
      {icon}
      <span className="fz-option-text">
        <strong>{name}</strong>
        <small>{line}</small>
      </span>
      <span className="fz-switch" aria-hidden="true" />
    </button>
  );
}

/** The music and the tricks, in the settings sheet. A phone at a table has no music or camera to choose. */
export function Options({ setup, onChange, camNote }: { setup: Setup; onChange: (next: Partial<Setup>) => void; camNote?: string | null }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const tr = (x: T) => (zh ? x.zh : x.en);
  return (
    <div className="fz-options">
      <h3 className="field-label">{zh ? "玩法" : "Mode"}</h3>
      <ModePick mode={setup.mode} onMode={(mode) => onChange({ mode })} />
      <p className="hint fz-options-note">
        {setup.mode === "out"
          ? zh
            ? "动了就出局，最后站着的人赢"
            : "Move and you're out. Last one standing wins"
          : custom
            ? zh
              ? "动了就受罚，罚完接着跳"
              : "Move and take the penalty, then keep dancing"
            : zh
              ? "动了喝一口，喝完接着跳"
              : "Move and drink, then keep dancing"}
      </p>
      {setup.track !== undefined && (
        <>
          <h3 className="field-label">{zh ? "音乐" : "Music"}</h3>
          <div className="picker">
            <button type="button" className="chip" aria-pressed={setup.track === "mix"} onClick={() => onChange({ track: "mix" })}>
              {zh ? "随机换" : "Mix it up"}
            </button>
            {TRACKS.map((t) => (
              <button key={t.id} type="button" className="chip" aria-pressed={setup.track === t.id} onClick={() => onChange({ track: t.id })}>
                {tr(t.name)}
              </button>
            ))}
          </div>
        </>
      )}
      <h3 className="field-label">{zh ? "花样" : "Tricks"}</h3>
      <p className="hint fz-options-note">{zh ? "第一轮只有跳和停，之后每轮加一个花样" : "Round 1 is just dance and freeze. Each round after adds one"}</p>
      <Option icon={<PosePic pose={6} />} name={tr(TRICKS.pose.name)} line={tr(TRICKS.pose.line)} on={setup.poses} onToggle={() => onChange({ poses: !setup.poses })} />
      <Option icon={<Snail className="fz-option-icon" aria-hidden="true" />} name={tr(TRICKS.slow.name)} line={tr(TRICKS.slow.line)} on={setup.slowmo} onToggle={() => onChange({ slowmo: !setup.slowmo })} />
      <Option icon={<VenetianMask className="fz-option-icon" aria-hidden="true" />} name={tr(TRICKS.fake.name)} line={tr(TRICKS.fake.line)} on={setup.fakes} onToggle={() => onChange({ fakes: !setup.fakes })} />
      {setup.cam !== undefined && (
        <>
          <h3 className="field-label">{zh ? "裁判" : "Judge"}</h3>
          <Option
            icon={<Camera className="fz-option-icon" aria-hidden="true" />}
            name={zh ? "摄像头当裁判" : "Camera judge"}
            line={
              !FreezeCamera.supported()
                ? zh
                  ? "这个浏览器打不开摄像头"
                  : "This browser can't open a camera"
                : (camNote ?? (zh ? "手机对着大家，框出谁动了。画面只在这部手机上" : "Point the phone at the floor: it boxes whoever moves. The picture stays on this phone"))
            }
            on={setup.cam}
            disabled={!FreezeCamera.supported()}
            onToggle={() => onChange({ cam: !setup.cam })}
          />
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ the demo */

/**
 * Behind the start screen the game plays itself, over and over: they dance, the music "stops", they
 * turn to wood, one can't help it and goes over. It says the rules without a word. `ids`: who's here.
 */
export function useDemo(on: boolean, ids: string[]): { show: Show; moved: string[]; step: number } {
  const [at, setAt] = useState<{ show: Show; moved: string[]; step: number }>({ show: { kind: "idle" }, moved: [], step: -1 });
  const key = ids.join();
  const list = useRef(ids);
  list.current = ids;
  useEffect(() => {
    if (!on || reduced()) {
      setAt({ show: { kind: "idle" }, moved: [], step: -1 });
      return;
    }
    let id = 0;
    let round = 0;
    const later = (f: () => void, ms: number) => {
      id = window.setTimeout(f, ms);
    };
    const dance = () => {
      round++;
      const start = performance.now() + (round === 1 ? 250 : 800);
      setAt({ show: { kind: "dance", round: 3, tempo: { bpm: 112, start } }, moved: [], step: 0 });
      later(freeze, 4900);
    };
    const freeze = () => {
      setAt({ show: { kind: "freeze", at: performance.now(), pose: (round * 5) % 12, round }, moved: [], step: 1 });
      later(over, 2700);
    };
    const over = () => {
      const who = list.current[(round * 2) % Math.max(1, list.current.length)];
      setAt((was) => ({ ...was, moved: who ? [who] : [], step: 2 }));
      later(dance, 2500);
    };
    later(dance, 500);
    return () => window.clearTimeout(id);
  }, [on, key]);
  return at;
}
