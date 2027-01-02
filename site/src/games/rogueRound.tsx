/**
 * The three rounds a card can start, run by the one phone (Dec 22): it used to ask "who lost?" after
 * the table had played them out loud; now it keeps the time and the count and knows who lost.
 *
 *   逛三园  the light goes round the table; whoever it is on names one, and a tap passes it on. It goes
 *           faster every time, and when it runs out it is on whoever lost.
 *   抢数字  the phone lies in the middle. On 抢 everyone slaps their own 团子; the last one left loses,
 *           and so does anyone who couldn't wait.
 *   逢七过  the count goes round, the number or a 过; the phone knows which it should have been.
 *
 * `useSoloRound` hands the screen what the table shows (who the light is on, marks over heads, who can
 * be touched) and what goes in its middle and by the thumb.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ROGUE_NOTES } from "../data/rogue13";
import type { T } from "../i18n";
import { haptic, sfx } from "../lib/sfx";
import { useStore, type Player } from "../store";
import { ROGUE_ART, type Mood } from "./rogueArt";
import { hostSays, type Call } from "./rogueHost";

export const GARDENS: { name: T; one: T; art: string }[] = [
  { name: { zh: "蔬菜园", en: "Vegetables" }, one: { zh: "一种蔬菜", en: "a vegetable" }, art: "veg" },
  { name: { zh: "水果园", en: "Fruits" }, one: { zh: "一种水果", en: "a fruit" }, art: "fruit" },
  { name: { zh: "动物园", en: "Animals" }, one: { zh: "一种动物", en: "an animal" }, art: "zoo" },
];
export const gardenArt = (kind: number) => `${ROGUE_ART}/garden/${GARDENS[kind]?.art ?? "veg"}.webp`;

export const isSeven = (n: number) => n % 7 === 0 || String(n).includes("7");
/** Somewhere to start counting from, 1 to 20, that isn't itself a 过. */
export const sevensStart = () => {
  for (;;) {
    const n = 1 + Math.floor(Math.random() * 20);
    if (!isSeven(n)) return n;
  }
};

/** How long each has, in ms: it tightens as the round goes on. */
/** (`k`: a table that takes its time, 慢慢来, has half as long again) */
const GARDEN = (said: number, k: number) => Math.max(4000, 8500 - said * 350) * k;
const SEVENS = (streak: number, k: number) => Math.max(2800, 5600 - streak * 130) * k;
const SLAP_MS = 7000;

type Round =
  | { play: "garden"; kind: number; at: number; said: number; last: number | null; from: number; ends: number }
  | { play: "sevens"; n: number; at: number; streak: number; called: { who: number; n: number; pass: boolean } | null; from: number; ends: number }
  | { play: "grab"; step: "ready" | "go"; got: string[]; from: number; ends: number };

export type RoundView = {
  /** whom the light is on */
  turn: string | null;
  marks: Record<string, ReactNode>;
  /** faces for as long as the round has a reason for them */
  moods: Record<string, Mood>;
  pick: string[] | null;
  onPick: (id: string) => void;
  say: ReactNode;
  middle: ReactNode;
  actions: ReactNode;
};

/** The words for a loser: the note under the stamp. */
type Lose = (who: Player[], note: T) => void;

/** `name`: someone's name in their own colour. */
export function useSoloRound(players: Player[], drawer: number, name: (p: Player) => ReactNode, lose: Lose, slow = false) {
  const k = slow ? 1.5 : 1;
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  const [round, setRound] = useState<Round | null>(null);
  /** it has just landed on them: their faces, before the stamp */
  const [caught, setCaught] = useState<string[]>([]);
  const over = useRef(false);
  const n = players.length;
  const next = (i: number) => (i + 1) % n;
  const loseRef = useRef(lose);
  loseRef.current = lose;

  /** It is decided: a beat for the table to see on whom, then the stamp. */
  const end = useCallback(
    (who: Player[], note: T, word: Call, bang = true) => {
      if (over.current) return;
      over.current = true;
      setCaught(who.map((p) => p.id));
      if (bang && sound) sfx.timeUp();
      if (sound) hostSays(word, { lang, custom: false }, 0.18);
      haptic([30, 40, 60]);
      window.setTimeout(() => {
        setRound(null);
        loseRef.current(who, note);
      }, 950);
    },
    [sound, lang],
  );
  const begin = (r: Round) => {
    over.current = false;
    setCaught([]);
    setRound(r);
    haptic(12);
  };
  const clock = (ms: number) => ({ from: performance.now(), ends: performance.now() + ms });

  const startGarden = (kind: number) => begin({ play: "garden", kind, at: next(drawer), said: 0, last: null, ...clock(GARDEN(0, k) + 1500) });
  const startSevens = (start: number) => begin({ play: "sevens", n: start + 1, at: next(drawer), streak: 0, called: { who: drawer, n: start, pass: false }, ...clock(SEVENS(0, k) + 1200) });
  const startGrab = () => {
    begin({ play: "grab", step: "ready", got: [], ...clock(1500 + Math.random() * 2700) });
    if (sound) sfx.drumroll(1.2, 0.5);
  };
  const cancel = () => {
    over.current = true;
    setRound(null);
  };

  // time runs out: on whoever has the light, or on everyone who never slapped
  useEffect(() => {
    if (!round || over.current) return;
    const id = window.setTimeout(
      () => {
        if (round.play === "garden") end([players[round.at]], ROGUE_NOTES.gardenSlow, "time");
        else if (round.play === "sevens") end([players[round.at]], ROGUE_NOTES.sevensSlow, "slow");
        else if (round.step === "ready") {
          if (sound) {
            sfx.gong("small");
            hostSays("go", { lang, custom: false });
          }
          haptic([20, 30, 60]);
          setRound({ ...round, step: "go", ...clock(SLAP_MS) });
        } else end(players.filter((p) => !round.got.includes(p.id)), ROGUE_NOTES.grabNone, "time");
      },
      Math.max(0, round.ends - performance.now()),
    );
    // the last three seconds knock (not while the table is waiting for the word)
    const knocks =
      round.play === "grab"
        ? []
        : [3, 2, 1].map((s) => {
            const wait = round.ends - s * 1000 - performance.now();
            return wait > 0 ? window.setTimeout(() => sound && sfx.countdown(s), wait) : 0;
          });
    return () => {
      window.clearTimeout(id);
      knocks.forEach((k) => window.clearTimeout(k));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round]);

  const said = () => {
    if (round?.play !== "garden" || over.current) return;
    if (sound) sfx.pluck(Math.min(10, round.said + 2), 0.9);
    haptic(10);
    setRound({ ...round, at: next(round.at), last: round.at, said: round.said + 1, ...clock(GARDEN(round.said + 1, k)) });
  };
  const call = (pass: boolean) => {
    if (round?.play !== "sevens" || over.current) return;
    if (pass !== isSeven(round.n)) {
      setRound({ ...round, called: { who: round.at, n: round.n, pass }, ends: Infinity });
      if (sound) sfx.wrong();
      end([players[round.at]], ROGUE_NOTES.sevensWrong, "wrong", false);
      return;
    }
    if (sound) {
      if (pass) sfx.woodblock(1.3, 0.9);
      else sfx.pluck(round.n % 10, 0.8);
    }
    haptic(10);
    setRound({ ...round, called: { who: round.at, n: round.n, pass }, n: round.n + 1, at: next(round.at), streak: round.streak + 1, ...clock(SEVENS(round.streak + 1, k)) });
  };
  const slap = (id: string) => {
    if (round?.play !== "grab" || over.current || round.got.includes(id)) return;
    const who = players.find((p) => p.id === id);
    if (!who) return;
    if (round.step === "ready") {
      if (sound) sfx.wrong();
      setRound({ ...round, got: [], ends: Infinity });
      end([who], ROGUE_NOTES.grabEarly, "early", false);
      return;
    }
    const got = [...round.got, id];
    if (sound) sfx.pluck(Math.min(10, got.length + 1), 1);
    haptic(16);
    const left = players.filter((p) => !got.includes(p.id));
    setRound({ ...round, got, ...(left.length <= 1 ? { ends: Infinity } : {}) });
    if (left.length <= 1) end(left, ROGUE_NOTES.grabLast, "last");
  };

  let view: RoundView | null = null;
  const shocked = Object.fromEntries(caught.map((id) => [id, "wow" as Mood]));
  if (round?.play === "garden") {
    const g = GARDENS[round.kind];
    const now = players[round.at];
    const last = round.last === null ? null : players[round.last];
    view = {
      turn: now.id,
      marks: {},
      moods: shocked,
      pick: null,
      onPick: () => {},
      say: zh ? (
        <>
          {name(now)} 说{g.one.zh}
        </>
      ) : (
        <>
          {name(now)}, name {g.one.en}
        </>
      ),
      middle: (
        <Dial key={`${round.at}-${round.said}`} from={round.from} ends={round.ends} onTap={said} label={zh ? "说了，下一个" : "Said it, next"}>
          <img src={gardenArt(round.kind)} alt="" draggable={false} />
          <span>{zh ? "说了" : "Said it"}</span>
          <em className="tabular" data-t={round.said} />
        </Dial>
      ),
      actions: (
        <>
          {last && last.id !== now.id && (
            <button type="button" className="btn btn-lg btn-ghost rg-fault" onClick={() => end([last], ROGUE_NOTES.garden, "again")}>
              {zh ? `${last.name} 重复了` : `${last.name} repeated`}
            </button>
          )}
          <button type="button" className="btn btn-lg btn-ghost rg-fault is-now" onClick={() => end([now], ROGUE_NOTES.garden, "wrong")}>
            {zh ? `${now.name} 说错了` : `${now.name} fumbled`}
          </button>
        </>
      ),
    };
  } else if (round?.play === "sevens") {
    const now = players[round.at];
    const c = round.called;
    view = {
      turn: now.id,
      marks: c ? { [players[c.who].id]: c.pass ? (zh ? "过" : "pass") : c.n } : {},
      moods: shocked,
      pick: null,
      onPick: () => {},
      say: zh ? (
        <>
          到 {name(now)}，报数还是过？
        </>
      ) : (
        <>
          {name(now)}: the number, or pass?
        </>
      ),
      middle: (
        <Dial key={round.n} from={round.from} ends={round.ends}>
          <strong className={c?.pass ? "is-word" : "tabular"}>{c ? (c.pass ? (zh ? "过" : "pass") : c.n) : ""}</strong>
          <span>{zh ? "刚才说的" : "just said"}</span>
        </Dial>
      ),
      actions: (
        <>
          <button type="button" className="btn btn-lg btn-porcelain rg-count tabular" onClick={() => call(false)}>
            {round.n}
          </button>
          <button type="button" className="btn btn-lg btn-gold rg-count" onClick={() => call(true)}>
            {zh ? "过" : "Pass"}
          </button>
        </>
      ),
    };
  } else if (round?.play === "grab") {
    const go = round.step === "go";
    view = {
      turn: null,
      marks: Object.fromEntries(round.got.map((id, i) => [id, i + 1])),
      moods: { ...Object.fromEntries(round.got.map((id) => [id, "cheer" as Mood])), ...shocked },
      pick: players.filter((p) => !round.got.includes(p.id)).map((p) => p.id),
      onPick: slap,
      say: go ? (zh ? "拍自己的小人！" : "Slap your own!") : zh ? "手放好，喊抢再拍" : "Hands ready. Wait for it",
      middle: (
        <Dial key={round.step} from={round.from} ends={round.ends} hush={!go}>
          <strong className={go ? "is-go" : "is-wait"}>{go ? (zh ? "抢" : "GO") : zh ? "等" : "wait"}</strong>
        </Dial>
      ),
      actions: <p className="rg-tip">{go ? (zh ? "最后一个喝" : "Last one drinks") : zh ? "没喊就拍的也喝" : "Too early and you drink"}</p>,
    };
  }
  return { round, view, startGarden, startSevens, startGrab, cancel };
}

/** The clock in the middle of the table: a ring that burns down, red for its last third; as a button, the whole of it. */
export function Dial({ from, ends, children, onTap, onDown, label, hush = false }: { from: number; ends: number; children: ReactNode; onTap?: () => void; /** a race: it counts the moment the finger lands */ onDown?: () => void; label?: string; /** no telling when (waiting for the word) */ hush?: boolean }) {
  const ms = Number.isFinite(ends) ? ends - from : 0;
  const gone = performance.now() - from;
  const body = (
    <>
      {!hush && ms > 0 && (
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="46" className="rgl-track" />
          <circle cx="50" cy="50" r="46" className="rgl-burn" pathLength={100} style={{ animationDuration: `${ms}ms`, animationDelay: `${-gone}ms` }} />
        </svg>
      )}
      <span className="rgl-in">{children}</span>
    </>
  );
  return onTap || onDown ? (
    <button type="button" className="rgl is-button" onPointerDown={onDown} onClick={(e) => (onTap ? onTap() : e.detail === 0 && onDown?.())} aria-label={label}>
      {body}
    </button>
  ) : (
    <div className="rgl">{body}</div>
  );
}
