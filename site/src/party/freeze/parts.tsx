/**
 * 木头人蹦迪 · the pieces its screens share (one phone, everyone's own phone, and the big screen):
 * the three rules as pictures, the big word at the cut, a round's new trick, the hold running out,
 * the settings, and the demo that plays itself behind the start screen.
 */
import { Camera, Hand, Music, OctagonPause, Snail, VenetianMask } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Choice, Toggle } from "../../games/Setup";
import type { T } from "../../i18n";
import { reduced } from "../../lib/anim";
import { sfx } from "../../lib/sfx";
import type { Trick } from "../../shared/engine/games/freezeRound";
import { usePenaltyText, useStore } from "../../store";
import type { Show, Sign } from "./club/ClubStage";
import { FreezeCamera } from "./camera";
import { poseName, PosePic } from "./poses";
import { MusicChoice } from "./Music";
import { musicSays, songName } from "./songs";

/* ------------------------------------------------------------------ the words */

/** The tricks: their names, and what to do about each in one breath. */
export const TRICKS: Record<Trick, { name: T; line: T }> = {
  pose: { name: { zh: "定格造型", en: "Strike a pose" }, line: { zh: "音乐一停，摆出画面上的造型", en: "When it stops, strike the pose on the screen" } },
  slow: { name: { zh: "慢动作", en: "Slow motion" }, line: { zh: "音乐变慢时，只许慢慢跳", en: "When the music slows, dance slowly" } },
  fake: { name: { zh: "假停", en: "Fake stop" }, line: { zh: "有时音乐停一下又回来，骗你的", en: "It may stop and come right back. Gotcha" } },
};

/** What the screen on the wall says while they dance. */
export function litSign(o: { zh: boolean; round: number; pose: number; part: "wait" | "play" | "slow" | "fake"; fresh: Trick | null; fooled: boolean; song?: string }): Sign {
  const { zh } = o;
  const name = songName(o.song);
  const song = name ? `♪ ${zh ? name.zh : name.en}` : undefined;
  if (o.part === "wait") return { word: zh ? `第 ${o.round} 轮` : `Round ${o.round}`, sub: o.fresh ? (zh ? `新花样：${TRICKS[o.fresh].name.zh}` : `New: ${TRICKS[o.fresh].name.en}`) : song };
  if (o.part === "slow") return { word: zh ? "慢动作" : "Slow\nmotion", sub: zh ? "慢慢跳" : "Easy does it" };
  if (o.fooled) return { word: zh ? "骗你的！" : "Gotcha!" };
  if (o.pose >= 0) return { pose: o.pose, word: poseName(o.pose, zh) };
  return { word: zh ? "跳！" : "Dance!", sub: song };
}
/** And what is cut into the boards once it's all wood. */
export const cutSign = (zh: boolean, pose: number): Sign => (pose >= 0 ? { pose, word: poseName(pose, zh) } : { word: zh ? "木头人" : "Freeze" });
/** The same for the phone that judges, which has no wall: only what has to be seen (the pose, slow motion, gotcha). */
export function mirrorSign(o: { zh: boolean; pose: number; part: "wait" | "play" | "slow" | "fake"; fooled: boolean; wood: boolean }): Sign | null {
  const { zh, pose } = o;
  if (o.wood) return pose >= 0 ? cutSign(zh, pose) : null;
  return o.part === "slow" || o.fooled || pose >= 0 ? litSign({ zh, round: 0, pose, part: o.part === "wait" ? "play" : o.part, fresh: null, fooled: o.fooled }) : null;
}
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

/** The phone standing up as the judge, before the game: how to put it, and what to try. */
export function MirrorHint({ here }: { here: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className="fz-mirror-hint" role="status">
      <p className="fz-line">{here ? (zh ? "看到你们了" : "I can see you") : zh ? "手机立起来，对着大家" : "Stand the phone up, facing everyone"}</p>
      <p className="hint">
        {here
          ? zh
            ? "身上有光边才算看到，没有就走近一点；人多把手机横过来。变木头时试试别动"
            : "No glowing edge on you? Come a bit closer. Lots of you? Lay it sideways. When it turns to wood, try not to move"
          : zh
            ? "离手机两三步，全身进画面，灯别太暗。画面只留在这部手机上，变木头那几秒玩完能存"
            : "Two or three steps away, all of you in the picture, not too dark. It stays on this phone; the seconds in wood can be saved at the end"}
      </p>
    </div>
  );
}

/** Three, two, one: time to get back in front of the phone that judges. Nothing when the music is about to start anyway. `quiet`: the voice is saying something. */
export function CountIn({ to, quiet = false }: { to: number; quiet?: boolean }) {
  const left = () => Math.ceil((to - performance.now()) / 1000);
  const [n, setN] = useState(left);
  useEffect(() => {
    if (n <= 0 || n > 9) return;
    if (!quiet && n <= 3) sfx.countdown(n);
    const id = window.setTimeout(() => setN(left()), Math.max(16, to - (n - 1) * 1000 - performance.now() + 8));
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  return n >= 1 && n <= 3 ? (
    <span className="fz-count tabular" aria-hidden="true" key={n}>
      {n}
    </span>
  ) : null;
}

/** The word that lands across the screen at the cut, and goes. */
export function Splash({ k, children, tone = "wood" }: { k: string | number; children: ReactNode; tone?: "wood" | "bad" | "slow" | "good" }) {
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

export type Setup = { mode: "out" | "drink"; /** "mix", a kind of music, or one song (songs.ts) */ music: string; poses: boolean; slowmo: boolean; fakes: boolean; cam?: boolean };

/** What's chosen now, in a few words for the line above the button (淘汰赛 · 随机换歌 · 花样全开). */
export function setupSays(s: Setup, zh: boolean, custom: boolean): string[] {
  const on = [s.poses && TRICKS.pose.name, s.slowmo && TRICKS.slow.name, s.fakes && TRICKS.fake.name].filter((x): x is T => !!x).map((x) => (zh ? x.zh : x.en));
  return [
    modeName(s.mode, zh, custom),
    musicSays(s.music, zh),
    ...(on.length === 3 ? [zh ? "花样全开" : "All the tricks"] : on.length ? on : [zh ? "没有花样" : "No tricks"]),
    ...(s.cam ? [zh ? "手机当裁判" : "Phone judges"] : []),
  ].filter(Boolean);
}
const modeName = (mode: Setup["mode"], zh: boolean, custom: boolean) => (mode === "out" ? (zh ? "淘汰赛" : "Knockout") : custom ? (zh ? "惩罚版" : "Penalty") : zh ? "喝酒版" : "Drinking");

/** What can be chosen, in the settings sheet. At a table there's no camera to choose here (`cam` left out). */
export function Options({ setup, onChange, camNote }: { setup: Setup; onChange: (next: Partial<Setup>) => void; camNote?: string | null }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const tr = (x: T) => (zh ? x.zh : x.en);
  const canSee = FreezeCamera.supported();
  return (
    <>
      <Choice
        label={zh ? "玩法" : "Mode"}
        value={setup.mode}
        onPick={(mode) => onChange({ mode })}
        note={
          setup.mode === "out"
            ? zh
              ? "动了就出局，最后站着的人赢"
              : "Move and you're out. Last one standing wins"
            : custom
              ? zh
                ? "动了就受罚，罚完接着跳"
                : "Move and take the penalty, then keep dancing"
              : zh
                ? "动了喝一口，喝完接着跳"
                : "Move and drink, then keep dancing"
        }
        options={(["out", "drink"] as const).map((value) => ({ value, label: modeName(value, zh, custom) }))}
      />
      <MusicChoice music={setup.music} onPick={(music) => onChange({ music })} />
      <section className="set-item">
        <h3 className="set-label">{zh ? "花样" : "Tricks"}</h3>
        <p className="set-note">{zh ? "第一轮只有跳和停，之后每轮加一个" : "Round 1 is just dance and freeze. Each round after adds one"}</p>
      </section>
      <Toggle icon={<PosePic pose={6} />} label={tr(TRICKS.pose.name)} note={tr(TRICKS.pose.line)} on={setup.poses} onChange={(poses) => onChange({ poses })} />
      <Toggle icon={<Snail aria-hidden="true" />} label={tr(TRICKS.slow.name)} note={tr(TRICKS.slow.line)} on={setup.slowmo} onChange={(slowmo) => onChange({ slowmo })} />
      <Toggle icon={<VenetianMask aria-hidden="true" />} label={tr(TRICKS.fake.name)} note={tr(TRICKS.fake.line)} on={setup.fakes} onChange={(fakes) => onChange({ fakes })} />
      {setup.cam !== undefined && (
        <Toggle
          icon={<Camera aria-hidden="true" />}
          label={zh ? "手机当裁判" : "Phone judges"}
          note={!canSee ? (zh ? "这个浏览器打不开摄像头" : "This browser can't open a camera") : (camNote ?? (zh ? "手机立起来对着大家：音乐一停，画面里的人全变木雕，框出谁动了。画面只在这部手机上，玩完能把变木头那几秒存成小视频" : "Stand it up facing everyone: when the music stops you all turn to wood, and it boxes whoever moves. The picture stays on this phone; at the end you can keep those few seconds as a video"))}
          on={setup.cam}
          disabled={!canSee}
          onChange={(cam) => onChange({ cam })}
        />
      )}
    </>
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
