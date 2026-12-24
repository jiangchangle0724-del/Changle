import { ArrowRight, Check, Crown, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { isOwner, useAccount } from "../../account/AccountContext";
import { DrawingPlate, type DrawingPlateHandle, type Tool } from "../../components/DrawingPlate";
import { BRUSHES, PLATE_LABELS } from "../../components/plateLabels";
import { EYE_WORDS } from "../../data/drawEye";
import { GameShell } from "../../games/GameShell";
import { reduced, setLight } from "../../lib/motion";
import { haptic, sfx } from "../../lib/sfx";
import { track } from "../../lib/track";
import { INK_COLORS } from "../../shared/protocol";
import { useStore } from "../../store";
import type { Line } from "./awards";
import { drawn, Eye } from "./eye";
import eyeFile from "./eye.bin?url";
import { LapEnd, type Alone, type Piece } from "./LapEnd";
import { SOLO_FOR_MEMBERS } from "./members";
import type { Neon } from "./neon/neon";
import { lightsOff, lit, mainColor, OFF_MS } from "./neon/show";
import { PadTools, Pens } from "./Pens";
import type { Ink } from "./Replay";
import { dayOf, dice, Guesser, LOOK_MS, ROUNDS, SECONDS, sixWords, todays } from "./soloRules";
import { drawSound } from "./sound";
import { useFuse } from "./useFuse";
import { sparks, useLights } from "./useLights";
import { hushVoice, say, wakeVoice } from "./voice";
import { Wall } from "./Wall";
import { Word } from "./Word";
import "../../styles/draw.css";
import "../../styles/draw-wall.css";
import "../../styles/draw-solo.css";

const GEL = "#ff5fa2";
/** the word is up before the minute starts, and how a round's end stays up (ms) */
const WORD_MS = 1700;
const YES_MS = 1900;
const NO_MS = 2100;
const DAY = "changle.draw.day";

type Phase = "hello" | "word" | "draw" | "yes" | "no" | "end";
type Mood = "idle" | "left" | "right" | "point" | "cheer" | "wow" | "dizzy" | "wave";
type Done = { word: number; ink: readonly Ink[]; ms: number | null; said: number[] };

let eye: Promise<Eye> | null = null;
/** 团子's eye, fetched once (150 KB). */
const loadEye = () =>
  (eye ??= fetch(eyeFile)
    .then((r) => {
      if (!r.ok) throw new Error(`eye ${r.status}`);
      return r.arrayBuffer();
    })
    .then((b) => new Eye(b))
    .catch((e: unknown) => {
      eye = null;
      throw e;
    }));

/** the letters of the longest word in it: how big it can be written on the board */
const longest = (text: string) => Math.max(...text.split(/[\s-]+/).map((w) => w.length));

function bestToday(): number | null {
  try {
    const k = JSON.parse(localStorage.getItem(DAY) ?? "null") as { day: number; got: number } | null;
    return k?.day === dayOf(new Date()) && typeof k.got === "number" ? k.got : null;
  } catch {
    return null;
  }
}

/**
 * 画给团子猜: 你画我猜 for one. Six words, twenty seconds each; 团子 watches the line as it is drawn and says
 * what it thinks it is, until it has it. Then the six of them hang on a street of their own. The first
 * six of a day are the same for everyone.
 */
export function Solo({ onBack, onMore }: { onBack: () => void; /** more people have come: the game's own page */ onMore: () => void }) {
  const { lang, tr, players, sound } = useStore();
  const zh = lang === "zh";
  const { me: account, status, openSignIn } = useAccount();
  const invited = !SOLO_FOR_MEMBERS || !!account?.member || isOwner(account);
  /** not for this account (while that is still being asked, the button waits) */
  const shut = !invited && status !== "loading";
  const [phase, setPhase] = useState<Phase>("hello");
  const [today, setToday] = useState(() => bestToday() === null);
  const [words, setWords] = useState<number[]>(() => (bestToday() === null ? todays(dayOf(new Date())) : sixWords(Math.random)));
  const [n, setN] = useState(0);
  const [done, setDone] = useState<Done[]>([]);
  const [round, setRound] = useState(0);
  const [net, setNet] = useState<Eye | null>(null);
  const [failed, setFailed] = useState(false);
  const word = words[n];

  const board = useRef<HTMLDivElement>(null);
  const pad = useRef<DrawingPlateHandle>(null);
  const [neon, setNeon] = useState<Neon | null>(null);
  const lights = useLights(neon, GEL);
  const { calm } = lights;
  const [tool, setTool] = useState<Tool>({ color: INK_COLORS[0], width: BRUSHES[1], erasing: false });
  const [inkNow, setInkNow] = useState({ empty: true, canUndo: false });
  const secs = useFuse(neon, { seconds: SECONDS, running: phase === "draw", round, gel: GEL, onEnd: () => finish(null) });

  /** what 团子 is saying, and what it said before that */
  const [says, setSays] = useState<{ key: number; text: string; right?: boolean } | null>(null);
  const [before, setBefore] = useState<number[]>([]);
  const [mood, setMood] = useState<Mood>("wave");

  const load = useCallback(() => {
    setFailed(false);
    loadEye().then(setNet, () => setFailed(true));
  }, []);
  useEffect(() => {
    if (!invited) return;
    load();
    for (const p of ["idle", "blink", "left", "right", "point", "cheer", "wow", "dizzy", "wave"]) new Image().src = `/art/v1/mascot/${p}.webp`;
  }, [invited, load]);
  useEffect(() => {
    const html = document.documentElement;
    html.dataset.portrait = "";
    return () => {
      delete html.dataset.portrait;
    };
  }, []);
  useEffect(() => {
    if (neon) calm();
  }, [neon, calm]);

  const state = useRef({ words, n, zh, phase, sound });
  state.current = { words, n, zh, phase, sound };
  /** 团子 says it: in the phone's own voice, or in so many squeaks. */
  const talk = (text: string, squeaks: number, low = false) => {
    const s = state.current;
    if (s.sound && !say(text, s.zh, low)) drawSound.babble(squeaks, !low);
  };
  useEffect(() => hushVoice, []);

  /* ------------------------------------------------------------ a round */

  const start = () => {
    // (that it was begun is counted by the shell round it, as for every game: games/GameShell.tsx)
    if (sound) wakeVoice();
    setN(0);
    setDone([]);
    setPhase("word");
  };

  // the word, big on the wall; then the board is theirs
  useEffect(() => {
    if (phase !== "word") return;
    calm();
    pad.current?.reset();
    setSays(null);
    setBefore([]);
    setMood("idle");
    sfx.countdown(1);
    // (read out too: nobody else is there to hear it, and not everyone can read yet)
    if (state.current.sound) say(state.current.zh ? EYE_WORDS[state.current.words[state.current.n]].zh : EYE_WORDS[state.current.words[state.current.n]].en, state.current.zh);
    const t = window.setTimeout(() => setPhase("draw"), WORD_MS);
    return () => window.clearTimeout(t);
  }, [phase, n, calm]);
  const began = useRef(0);
  const said = useRef<number[]>([]);

  // 团子 watches
  useEffect(() => {
    if (phase !== "draw") return;
    setRound((r) => r + 1);
    began.current = performance.now();
    said.current = [];
    drawSound.ready();
    if (!net) return;
    const guesser = new Guesser(state.current.words[state.current.n]);
    let first = 0;
    let had = -1;
    let sure: Float32Array | null = null;
    /** a slow phone looks less often: drawing comes first */
    let rest = 0;
    const look = window.setInterval(() => {
      if (rest-- > 0) return;
      rest = 0;
      const lines = pad.current?.all() ?? [];
      if (!drawn(lines)) return;
      const now = performance.now();
      first ||= now;
      const points = lines.reduce((k, l) => k + l.p.length, lines.length);
      if (points !== had) {
        had = points;
        sure = net.look(lines);
        rest = Math.min(3, Math.floor((performance.now() - now) / 15));
        // its eyes are on the pen
        const last = lines[lines.length - 1];
        const x = last.p[last.p.length - 2] ?? 0.5;
        setMood((m) => (m === "point" ? m : x < 0.36 ? "left" : x > 0.64 ? "right" : "idle"));
      }
      if (!sure) return;
      const heard = guesser.hear(sure, now - first);
      if (!heard) return;
      if (heard.right) {
        finish(Math.round(now - began.current));
        return;
      }
      const w = EYE_WORDS[heard.word];
      said.current.push(heard.word);
      setBefore([...said.current]);
      setSays({ key: heard.word + 1000 * said.current.length, text: state.current.zh ? `${w.zh}？` : `${w.en}?` });
      setMood("point");
      window.setTimeout(() => setMood((m) => (m === "point" ? "idle" : m)), 700);
      talk(state.current.zh ? `${w.zh}？` : `${w.en}?`, state.current.zh ? w.zh.length + 1 : Math.ceil(w.en.length / 2.4));
    }, LOOK_MS);
    return () => window.clearInterval(look);
    // (one watch a round: what it needs is read as it goes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, net]);

  /** The round is over: 团子 has it after so many ms, or the time is up (null). */
  const finish = (ms: number | null) => {
    if (state.current.phase !== "draw") return;
    // (it has it in the middle of a line: that line can still be finished, see `next`)
    if (ms === null) pad.current?.lift();
    const ink = pad.current?.all() ?? [];
    const w = EYE_WORDS[state.current.words[state.current.n]];
    const color = mainColor(ink, GEL);
    setDone((d) => [...d, { word: state.current.words[state.current.n], ink, ms, said: said.current }]);
    if (ms !== null) {
      setPhase("yes");
      setMood(ms < 5000 ? "wow" : "cheer");
      setSays({ key: -1, text: state.current.zh ? `我知道了，是${w.zh}！` : `I know! ${w.en}!`, right: true });
      drawSound.yes();
      talk(state.current.zh ? `我知道了，是${w.zh}！` : `I know! ${w.en}!`, 5);
      haptic([18, 30, 40]);
      setLight(color, 0.5);
      if (neon) {
        const t0 = performance.now();
        const on = lit(color);
        neon.tick = (now) => {
          const f = Math.min(1, (now - t0) / 620);
          Object.assign(neon.look, on, { lit: (on.lit ?? 1.4) + (reduced() ? 0 : 0.75 * (1 - f) ** 2), spill: (on.spill ?? 1.3) + 0.4 * (1 - f) });
          return f < 1;
        };
        neon.wake();
        if (!reduced()) sparks(neon, ink, 30);
      }
    } else {
      setPhase("no");
      setMood("dizzy");
      setSays({ key: -2, text: state.current.zh ? (drawn(ink) ? "看不出来……" : "你还没画呢") : drawn(ink) ? "I can't tell…" : "You haven't drawn it yet" });
      drawSound.short();
      talk(state.current.zh ? (drawn(ink) ? "看不出来" : "你还没画呢") : drawn(ink) ? "I can't tell" : "You haven't drawn it yet", 4, true);
      if (neon && !reduced()) {
        const t0 = performance.now();
        neon.tick = (now) => {
          const { look, going } = lightsOff(now - t0);
          Object.assign(neon.look, look);
          return going;
        };
        neon.wake(OFF_MS);
      } else if (neon) {
        Object.assign(neon.look, { lit: 0.12, frame: 0 });
        neon.wake();
      }
    }
  };

  // on to the next one, with the drawing as it is by now
  const next = useCallback(() => {
    pad.current?.lift();
    const ink = pad.current?.ink() ?? [];
    setDone((d) => d.map((x, i) => (i === d.length - 1 ? { ...x, ink } : x)));
    if (state.current.n + 1 < ROUNDS) {
      setN((k) => k + 1);
      setPhase("word");
    } else setPhase("end");
  }, []);
  useEffect(() => {
    if (phase !== "yes" && phase !== "no") return;
    // (nobody's line is cut off: it waits for the finger, but not for ever)
    let waits = 14;
    const go = () => {
      const p = pad.current;
      if (p && p.all().length > p.ink().length && waits-- > 0) t = window.setTimeout(go, 200);
      else next();
    };
    let t = window.setTimeout(go, phase === "yes" ? YES_MS : NO_MS);
    return () => window.clearTimeout(t);
  }, [phase, next]);

  const score = done.filter((d) => d.ms !== null).length;
  useEffect(() => {
    if (phase !== "end" || !today) return;
    try {
      localStorage.setItem(DAY, JSON.stringify({ day: dayOf(new Date()), got: score }));
    } catch {
      /* fine */
    }
  }, [phase, today, score]);

  const again = () => {
    track("again", "draw", "one");
    setToday(false);
    setWords((w) => sixWords(Math.random, w));
    setN(0);
    setDone([]);
    setPhase("word");
  };

  /* ------------------------------------------------------------ the screen */

  const rules = (
    <p>
      {zh
        ? "一个人也能玩。给你六个词，每个 20 秒，你画，团子一边看一边猜，猜出来就过关。每天的头六个词全世界都一样，画完可以存成图，叫朋友来比。团子是在你的手机上看画的，画不会发到别处。它认东西的本事，是看了 Google「Quick, Draw!」数据集（CC BY 4.0）里三百多万幅画学来的。"
        : "For one player. Six words, twenty seconds each: you draw, and Dumpling guesses out loud while it watches. The first six of each day are the same for everyone, so keep the picture and dare a friend. Dumpling looks at your drawing on this phone; it never leaves it. It learnt to see from over three million drawings in Google's Quick, Draw! dataset (CC BY 4.0)."}
    </p>
  );
  // (in English the bar has room for the game's own name only)
  const title = { zh: "画给团子猜", en: zh ? "Draw for Dumpling" : "Draw & Guess" };
  const me = players.length === 1 ? players[0].name : zh ? "你" : "you";

  const pieces = useMemo<Piece[]>(
    () => done.map((d, i) => ({ key: `${i}`, ink: d.ink, word: EYE_WORDS[d.word], by: me, got: d.ms !== null ? [zh ? "团子" : "Dumpling"] : [] })),
    [done, me, zh],
  );
  if (phase === "end") {
    const quick = done.filter((d) => d.ms !== null).sort((a, b) => (a.ms ?? 0) - (b.ms ?? 0))[0];
    const slow = done.filter((d) => d.ms !== null).sort((a, b) => b.said.length - a.said.length)[0];
    const lost = done.find((d) => d.ms === null);
    const lines: Line[] = [];
    if (quick) lines.push({ key: "quick", title: zh ? "一眼认出" : "At a glance", who: tr(EYE_WORDS[quick.word]), why: zh ? `${Math.max(1, Math.round((quick.ms ?? 0) / 1000))} 秒` : `in ${Math.max(1, Math.round((quick.ms ?? 0) / 1000))}s` });
    if (slow && slow.said.length > 1 && slow !== quick) lines.push({ key: "slow", title: zh ? "猜得最苦" : "Hardest won", who: tr(EYE_WORDS[slow.word]), why: zh ? `先猜了 ${slow.said.length} 次别的` : `after ${slow.said.length} wrong ones` });
    if (lost) lines.push({ key: "lost", title: zh ? "难倒团子" : "Beat Dumpling", who: tr(EYE_WORDS[lost.word]), why: lost.said.length ? (zh ? `以为是${EYE_WORDS[lost.said[lost.said.length - 1]].zh}` : `it saw: ${EYE_WORDS[lost.said[lost.said.length - 1]].en}`) : "" });
    const alone: Alone = { title: zh ? `团子认出 ${score} / ${ROUNDS}` : `Dumpling got ${score} of ${ROUNDS}`, pose: score === ROUNDS ? "wow" : score >= 3 ? "cheer" : score ? "wave" : "dizzy", score, of: ROUNDS, today };
    return (
      <GameShell title={title} rules={rules} onBack={onBack} penalty={null} onPenaltyDone={() => {}} roster={{ hidden: true }}>
        <LapEnd
          zh={zh}
          lap={1}
          top={[]}
          awards={lines}
          pieces={pieces}
          alone={alone}
          actions={
            <>
              <button type="button" className="btn btn-ghost btn-lg st-done" onClick={onMore}>
                {zh ? "叫人一起" : "With people"}
              </button>
              <button type="button" className="btn btn-lg btn-primary" onClick={again}>
                {zh ? "再来六个" : "Six more"}
              </button>
            </>
          }
        />
      </GameShell>
    );
  }

  const drawing = phase === "draw";
  const over = phase === "yes" || phase === "no";
  const last = done[done.length - 1];
  return (
    <GameShell title={title} rules={rules} onBack={onBack} penalty={null} onPenaltyDone={() => {}} roster={{ hidden: true }}>
      <Wall at={board} onNeon={setNeon} quiet={!shut && (phase === "hello" || over)} />
      <div className="dg is-solo" data-phase={phase} style={phase === "yes" && last ? ({ "--ink": mainColor(last.ink, GEL) } as CSSProperties) : undefined}>
        <div className="dg-top" key={`top-${drawing ? "draw" : over ? "over" : phase}`}>
          {phase === "hello" && <p className="dg-line">{shut ? (zh ? "团子猜画，会员才能玩" : "Dumpling plays with members") : today ? (zh ? "今天的六个词，大家都一样" : "Today's six: the same for everyone") : zh ? `今天的 ${ROUNDS} 个认出了 ${bestToday() ?? 0} 个，再来新的` : `${bestToday() ?? 0} of today's ${ROUNDS} so far. Now for new ones`}</p>}
          {phase === "word" && <p className="dg-line">{zh ? `第 ${n + 1} 个，共 ${ROUNDS} 个` : `${n + 1} of ${ROUNDS}`}</p>}
          {drawing && (
            <>
              <span className="dg-peek is-word">
                <Word text={tr(EYE_WORDS[word])} most={9} />
              </span>
              <span className="dg-clock tabular" data-last={secs <= 5 ? "" : undefined}>
                {secs}
              </span>
              <PadTools tool={tool} onTool={setTool} canUndo={inkNow.canUndo} empty={inkNow.empty} onUndo={() => pad.current?.undo()} onWipe={() => pad.current?.wipe()} />
            </>
          )}
          {over && (
            <p className="dg-answer" lang={zh ? "zh-CN" : "en"} data-lost={phase === "no" ? "" : undefined}>
              <Word as="b" text={tr(EYE_WORDS[word])} most={13} className={zh ? "zh-display" : "en-display"} />
              <small lang={zh ? "en" : "zh-CN"}>{zh ? EYE_WORDS[word].en : EYE_WORDS[word].zh}</small>
            </p>
          )}
        </div>
        <div className="dg-stage">
          <div ref={board} className="dg-board">
            <DrawingPlate ref={pad} neon={neon} tool={tool} disabled={!drawing && phase !== "yes"} label={tr(PLATE_LABELS.board)} onChange={setInkNow} />
            {phase === "hello" && (
              <div className="so-hello">
                <img src="/art/v1/mascot/wave.webp" alt="" width={360} height={360} />
                <h2 className={zh ? "zh-display" : "en-display"}>{zh ? "你画，我来猜" : "You draw, I guess"}</h2>
              </div>
            )}
            {phase === "word" && (
              <button type="button" className="so-word" onClick={() => setPhase("draw")} key={n}>
                <small>{zh ? "画一个" : "Draw"}</small>
                <b className={zh ? "zh-display" : "en-display"} style={{ "--n": longest(tr(EYE_WORDS[word])) } as CSSProperties}>
                  {tr(EYE_WORDS[word])}
                </b>
              </button>
            )}
            {drawing && secs <= 5 && secs > 0 && (
              <span className="dg-last" key={secs} aria-hidden="true">
                {secs}
              </span>
            )}
          </div>
        </div>
        <div className="dg-rack" key={`rack-${phase === "hello" ? "hello" : over ? "over" : "pens"}`}>
          {phase === "hello" && shut ? (
            <div className="so-gate">
              {!account && (
                <button type="button" className="btn btn-lg btn-ghost" onClick={() => openSignIn()}>
                  {zh ? "我是会员" : "Sign in"}
                </button>
              )}
              <a className="btn btn-lg btn-primary" href="/member">
                <Crown size={20} aria-hidden="true" />
                {zh ? "看看会员" : "Membership"}
              </a>
            </div>
          ) : phase === "hello" ? (
            failed ? (
              <button type="button" className="btn btn-lg btn-ghost" onClick={load}>
                {zh ? "团子没睡醒，再叫一次" : "Dumpling is asleep. Try again"}
              </button>
            ) : (
              <button type="button" className="btn btn-lg btn-primary" onClick={start} disabled={!net || !invited}>
                {net && invited ? (zh ? "开始" : "Start") : zh ? "团子在擦眼镜…" : "Dumpling is getting ready…"}
              </button>
            )
          ) : over ? (
            <button type="button" className="btn btn-lg btn-ghost" onClick={next}>
              {n + 1 < ROUNDS ? (zh ? "下一个" : "Next") : zh ? "看你的街" : "See your street"}
              <ArrowRight size={20} aria-hidden="true" />
            </button>
          ) : (
            <Pens tool={tool} onTool={setTool} />
          )}
        </div>
        <div className="so-foot">
          <Host mood={phase === "hello" ? "idle" : mood} hidden={phase === "hello"} />
          <div className="so-talk">
            {says ? (
              <p className="so-says" key={says.key} data-right={says.right ? "" : undefined} role="status">
                {says.text}
              </p>
            ) : (
              phase !== "hello" && <p className="so-says is-quiet">{phase === "word" ? (zh ? "准备好了？" : "Ready?") : inkNow.empty ? (zh ? "画吧，我看着呢" : "Draw! I'm watching") : zh ? "嗯……" : "Hmm…"}</p>
            )}
            <p className="so-before" aria-hidden="true">
              {before
                .slice(says && !says.right && !over ? 0 : -9, says && !says.right && !over ? -1 : undefined)
                .slice(-4)
                .reverse()
                .map((w) => (
                  <s key={w}>{tr(EYE_WORDS[w])}</s>
                ))}
            </p>
          </div>
          <ol className="so-lamps" aria-label={zh ? `已经认出 ${score} 个` : `${score} so far`}>
            {Array.from({ length: ROUNDS }, (_, i) => {
              const d = done[i];
              return (
                <li key={i} data-on={d?.ms != null ? "" : undefined} data-off={d && d.ms === null ? "" : undefined} data-now={i === n && !d ? "" : undefined} style={d ? ({ "--ink": mainColor(d.ink, GEL) } as CSSProperties) : undefined}>
                  {d ? d.ms !== null ? <Check size={13} strokeWidth={4} aria-hidden="true" /> : <X size={13} strokeWidth={4} aria-hidden="true" /> : null}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </GameShell>
  );
}

/** 团子, in one of its moods; it blinks when nothing is going on. */
function Host({ mood, hidden }: { mood: Mood; hidden?: boolean }) {
  const [blink, setBlink] = useState(false);
  useEffect(() => {
    if (mood !== "idle") return;
    const roll = dice(Date.now());
    let t = 0;
    const wait = () => {
      t = window.setTimeout(() => {
        setBlink(true);
        t = window.setTimeout(() => {
          setBlink(false);
          wait();
        }, 130);
      }, 1800 + roll() * 2600);
    };
    wait();
    return () => {
      window.clearTimeout(t);
      setBlink(false);
    };
  }, [mood]);
  return (
    <span className="so-host" data-mood={mood} data-hidden={hidden ? "" : undefined}>
      <img key={mood} src={`/art/v1/mascot/${blink && mood === "idle" ? "blink" : mood}.webp`} alt="" width={360} height={360} />
    </span>
  );
}
