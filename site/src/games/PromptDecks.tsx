import { Hand } from "lucide-react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { usePenaltyText, useStore } from "../store";
import { shuffle } from "../lib/random";
import { haptic, sfx } from "../lib/sfx";
import { confetti } from "../lib/confetti";
import { CARDS, MILD, type Cat, type Mode } from "../data/prompts";
import { GameShell, usePenalty } from "./GameShell";
import { Resume, useKeepProgress } from "./Resume";
import { PlayerPicker } from "../components/PlayerPicker";
import { UI } from "../i18n";
import type { PromptsTally } from "../shared/protocol";
import {
  counted,
  deal,
  fold,
  hasWho,
  leftIn,
  pickWho,
  WHO_MIN,
  type Fingers,
} from "../shared/prompts";
import { Sheet } from "../ui";
import { tokenMs } from "../ui/tokenTime";
import {
  CatChips,
  FingersSwitch,
  Hands,
  OutLine,
  PromptBack,
  PromptCard,
  PromptDeck,
  PromptsRecap,
  sayOf,
  toggled,
} from "./PromptCard";
import { freshFirst, markSeen } from "./promptsRules";
import "./PromptDecks.css";

// `at`: the card that's up, by its place in CARDS[mode]. `piles`: per game, the places not dealt
// yet (every 分类; dealt from the end). `guilty`: who takes the penalty, picked after 谁做过
// (everyone who has) or 指完了 (the most pointed-at: on a tie, all of them). 数手指: `lost` is the
// fingers each has folded, `out` who folded their last one (this game is over until 再来一局).
// `tally` is for the titles at the end.
type Kept = {
  mode: Mode;
  packs: Cat[];
  fingers: Fingers;
  at: number | null;
  n: number;
  picking: boolean;
  guilty: string[];
  piles: Record<Mode, number[]>;
  lost: Record<string, number>;
  out: string[];
  tally: Record<string, PromptsTally>;
  paid: boolean;
  /** 点名卡: the player the card that's up names */
  who: string | null;
};

/** Each game's pile: where it was, or this phone's unseen cards first. */
function piled(saved: Kept | null): Record<Mode, number[]> {
  const pile = (m: Mode) =>
    saved?.piles[m]?.length ? [...saved.piles[m]] : freshFirst(m, CARDS[m]);
  return { never: pile("never"), likely: pile("likely") };
}

/** The box that scrolls the names: the game's column on a phone held sideways, the page otherwise. */
function scrollerOf(el: HTMLElement): Element {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const y = getComputedStyle(p).overflowY;
    if ((y === "auto" || y === "scroll") && p.scrollHeight > p.clientHeight)
      return p;
  }
  return document.scrollingElement ?? document.documentElement;
}

/** 3·2·1: each beat, and the last word held a little longer (game choreography, not a token). */
const COUNT_BEAT = 650;
const COUNT_GO = 800;

/**
 * 3·2·1 before anyone answers: on the last beat everyone drinks (or points) at once, so nobody can
 * wait to see the others first. A tap anywhere skips to the names.
 */
function Countdown({
  last,
  sound,
  still,
  onDone,
}: {
  last: string;
  sound: boolean;
  still: boolean;
  onDone: () => void;
}) {
  const [beat, setBeat] = useState(3);
  const finished = useRef(false);
  const done = useRef(onDone);
  done.current = onDone;
  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    done.current();
  };
  useEffect(() => {
    if (beat < 0) return finish();
    if (sound) {
      if (beat > 0) sfx.countdown(beat);
      else sfx.gong("small");
    }
    haptic(beat > 0 ? 12 : 40);
    const t = window.setTimeout(
      () => setBeat((b) => b - 1),
      beat > 0 ? COUNT_BEAT : COUNT_GO,
    );
    return () => window.clearTimeout(t);
    // finish only reads refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat, sound]);
  return (
    <button
      type="button"
      className="pd-count"
      onClick={finish}
      aria-label={last}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {beat >= 0 && (
          <motion.span
            key={beat}
            className={`pd-count-n${beat === 0 ? " is-go" : ""}`}
            aria-hidden="true"
            initial={still ? { opacity: 0 } : { opacity: 0, scale: 1.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={still ? { opacity: 0 } : { opacity: 0, scale: 0.55 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          >
            {beat > 0 ? beat : last}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

/** Bottom-button taps (and swipes) closer together than this are one press (a quick double tap). */
const TAP_GAP = 600;
/** How far, or how fast, a card has to be thrown sideways to deal the next one. */
const THROW_PX = 90;
const THROW_SPEED = 600;

export function PromptDecks({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="prompts" version={3}>
      {(saved) => <PromptGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

/**
 * The card on top, thrown off sideways for the next one (`dir`: the side it leaves by). It takes
 * the ref AnimatePresence gives it: that is how a card on its way out leaves the layout at once,
 * so the next one turns over in its place, not under it.
 */
function SwipeCard({
  ref,
  can,
  still,
  onThrow,
  children,
}: {
  ref?: Ref<HTMLDivElement>;
  can: boolean;
  still: boolean;
  onThrow: (dir: number) => void;
  children: ReactNode;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 0, 240], [-9, 0, 9]);
  const [ms] = useState(() => ({
    fling: tokenMs("--dur-emphasis") / 1000,
    fade: tokenMs("--dur-exit") / 1000,
  }));
  return (
    <motion.div
      ref={ref}
      className="pd-swipe"
      style={{ x, rotate }}
      drag={can ? "x" : false}
      dragSnapToOrigin
      dragElastic={0.7}
      onDragEnd={(_, info) => {
        if (
          Math.abs(info.offset.x) < THROW_PX &&
          Math.abs(info.velocity.x) < THROW_SPEED
        )
          return;
        onThrow((info.offset.x || info.velocity.x) > 0 ? 1 : -1);
      }}
      variants={{
        gone: (dir: number) =>
          still
            ? { opacity: 0, transition: { duration: ms.fade } }
            : {
                x: dir * 440,
                rotate: dir * 14,
                opacity: 0,
                transition: { duration: ms.fling, ease: [0.16, 1, 0.3, 1] },
              },
      }}
      exit="gone"
    >
      {children}
    </motion.div>
  );
}

function PromptGame({
  onBack,
  saved,
}: {
  onBack: () => void;
  saved: Kept | null;
}) {
  const { players, ui, lang, sound } = useStore();
  const still = useReducedMotion() ?? false;
  const [first] = useState(() => {
    const piles = piled(saved);
    // The stamp already counted its penalty: perform its pending draw once on return (unless it
    // ended the game).
    const pending = !!saved?.paid && !saved.out.length;
    let at = saved?.at ?? null;
    let who = saved?.who ?? null;
    if (saved && pending) {
      const ids = players.map((p) => p.id);
      at = deal(
        piles[saved.mode],
        CARDS[saved.mode],
        saved.packs,
        shuffle,
        at,
        (i) => ids.length >= WHO_MIN || !hasWho(CARDS[saved.mode][i]),
      );
      who = hasWho(CARDS[saved.mode][at]) ? pickWho(ids, who) : null;
      markSeen(saved.mode, CARDS[saved.mode][at]);
    }
    return { piles, at, pending, who };
  });
  const piles = useRef(first.piles);
  const [mode, setMode] = useState<Mode>(saved?.mode ?? "never");
  const [packs, setPacks] = useState<Cat[]>(
    saved?.packs?.length ? saved.packs : [...MILD],
  );
  const [fingers, setFingers] = useState<Fingers>(saved?.fingers ?? 0);
  const [at, setAt] = useState<number | null>(first.at);
  const card = at === null ? null : (CARDS[mode][at] ?? null);
  const [n, setN] = useState((saved?.n ?? 0) + (first.pending ? 1 : 0));
  const [picking, setPicking] = useState(
    !saved?.paid && (saved?.picking ?? false),
  );
  const [guilty, setGuilty] = useState<string[]>(
    saved?.paid ? [] : (saved?.guilty ?? []),
  );
  const [lost, setLost] = useState<Record<string, number>>(saved?.lost ?? {});
  const [out, setOut] = useState<string[]>(saved?.out ?? []);
  const [tally, setTally] = useState<Record<string, PromptsTally>>(
    saved?.tally ?? {},
  );
  // who just folded a finger (their count jumps), and the side the last card left by
  const [hot, setHot] = useState<string[]>([]);
  const [who, setWho] = useState<string | null>(first.who);
  const [counting, setCounting] = useState(false);
  const burst = useRef<HTMLCanvasElement>(null);
  const [dir, setDir] = useState(-1);
  const [setOpen, setSetOpen] = useState(false);
  const penalty = usePenalty();
  const pen = usePenaltyText();
  const left = leftIn(piles.current[mode], CARDS[mode], packs);
  const spicy = packs.includes("spicy");
  useKeepProgress<Kept>(
    {
      mode,
      packs,
      fingers,
      at,
      n,
      picking,
      guilty,
      piles: {
        never: [...piles.current.never],
        likely: [...piles.current.likely],
      },
      lost,
      out,
      tally,
      paid: !!penalty.call,
      who,
    },
    n > 0,
  );

  // picking: once the card has stepped back, every name should sit above the bottom buttons. On a
  // big table or a short screen, scroll just enough to bring the last one up, and never so far that
  // the line saying what to tap goes off the top.
  const pickRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!picking) return;
    const t = window.setTimeout(() => {
      const el = pickRef.current;
      const bar = el?.closest(".game-screen")?.querySelector(".game-actions");
      if (!el || !bar) return;
      const box = el.getBoundingClientRect();
      const under = box.bottom + 8 - bar.getBoundingClientRect().top;
      if (under <= 0) return;
      const scroller = scrollerOf(el);
      const top =
        scroller === document.scrollingElement
          ? 0
          : scroller.getBoundingClientRect().top;
      const by = Math.min(under, box.top - top - 8);
      if (by <= 0) return;
      scroller.scrollBy({ top: by, behavior: still ? "auto" : "smooth" });
    }, 260);
    return () => window.clearTimeout(t);
  }, [picking, mode, still]);

  const draw = (side = -1) => {
    const ids = players.map((p) => p.id);
    // 点名卡 only with three or more players: the one named sits the card out
    const next = deal(
      piles.current[mode],
      CARDS[mode],
      packs,
      shuffle,
      at,
      (i) => ids.length >= WHO_MIN || !hasWho(CARDS[mode][i]),
    );
    setWho(hasWho(CARDS[mode][next]) ? pickWho(ids, who) : null);
    markSeen(mode, CARDS[mode][next]);
    setDir(side);
    setAt(next);
    setN((k) => k + 1);
    setPicking(false);
    setGuilty([]);
    setHot([]);
    if (sound) {
      sfx.cardSlide();
      window.setTimeout(() => sfx.flip(), 140);
    }
    haptic(8);
  };

  const clear = () => {
    setAt(null);
    setWho(null);
    setCounting(false);
    setPicking(false);
    setGuilty([]);
    setHot([]);
  };
  const switchMode = (m: Mode) => {
    if (m === mode) return;
    setMode(m);
    clear();
  };
  // the card that's up stays; the next one comes from the new 分类
  const togglePack = (c: Cat) => setPacks((p) => toggled(p, c));
  // a new count starts a new game: everyone's fingers come back up
  const switchFingers = (f: Fingers) => {
    if (f === fingers) return;
    setFingers(f);
    setLost({});
    setOut([]);
    setHot([]);
  };
  const again = () => {
    setLost({});
    setOut([]);
    draw();
  };
  // the deck face down deals the next card, or starts the next game once this one is over
  const dealNext = () => (out.length ? again() : draw());

  const nameOf = (ids: string[]) =>
    players.filter((p) => ids.includes(p.id)).map((p) => p.name);
  const whoName = who ? (players.find((p) => p.id === who)?.name ?? "") : "";

  // 颁奖: once the stamp for the last finger has gone, the titles come up with a fanfare
  const crowned = useRef(false);
  useEffect(() => {
    if (!out.length) {
      crowned.current = false;
      return;
    }
    if (penalty.call || crowned.current) return;
    crowned.current = true;
    if (sound) sfx.crown();
    if (!still)
      confetti(burst.current, {
        x: 0.5,
        y: 0.22,
        count: 140,
        spread: 100,
        power: 16,
      });
  }, [out.length, penalty.call, sound, still]);
  const toggle = (id: string) =>
    setGuilty((g) => (g.includes(id) ? g.filter((x) => x !== id) : [...g, id]));

  // the stamp: a sip for each who has (or the most pointed-at), the whole table when everyone has;
  // with 数手指 each folds a finger, and whoever folds their last one finishes their drink after
  // the others' stamp, which ends this game
  const stamp = () => {
    if (!card) return;
    const ids = players
      .filter((p) => guilty.includes(p.id) && p.id !== who)
      .map((p) => p.id);
    if (!ids.length) return;
    const never = mode === "never";
    // (the player a 点名卡 names sits it out)
    const playing = players.length - (who ? 1 : 0);
    const solo = never && ids.length === 1 && playing >= 3;
    const all = never && ids.length === playing && playing >= 3;
    if (all && !still)
      confetti(burst.current, {
        x: 0.5,
        y: 0.3,
        count: 180,
        spread: 120,
        power: 18,
      });
    let next = counted(tally, ids, never ? "y" : "v");
    if (solo) next = counted(next, ids, "o");
    let gone: string[] = [];
    if (fingers) {
      const folded = fold(lost, ids, fingers);
      gone = folded.out;
      setLost(folded.lost);
      setHot(ids);
      if (gone.length) {
        next = counted(next, gone, "x");
        setOut(gone);
      }
    }
    setTally(next);
    const zh = lang === "zh";
    const say = sayOf(mode, card, lang, whoName);
    const story = solo
      ? zh
        ? `只有 ${nameOf(ids)[0]} 做过，讲讲吧`
        : `Only ${nameOf(ids)[0]} has. Story time.`
      : "";
    const note = all
      ? zh
        ? `全员沦陷：${say}`
        : `Everyone has: ${say}`
      : story
        ? `${say}${zh ? "。" : ". "}${story}`
        : say;
    const then = () => {
      if (!gone.length) return draw();
      // the game is over: the card stays up, the names go
      setPicking(false);
      setGuilty([]);
    };
    const last = () =>
      penalty.show(
        {
          who: nameOf(gone),
          kind: "full",
          note: zh
            ? `${fingers} 根手指都弯下去了，这局结束`
            : `All ${fingers} fingers down. Game over.`,
        },
        then,
      );
    const rest = ids.filter((id) => !gone.includes(id));
    if (!rest.length) return last();
    // the second stamp waits for the first to go, so a quick double tap on Continue can't skip it
    penalty.show(
      all && !gone.length && !who
        ? { who: [], kind: "everyone", note }
        : { who: nameOf(rest), kind: "sip", note },
      gone.length ? () => window.setTimeout(last, 400) : then,
    );
  };

  // the bottom buttons change under the finger (谁做过 becomes 没人做过, 指完了 becomes 再指一次, 下一张
  // stays 下一张): a quick double tap is one press, or its second half would skip the card nobody
  // has answered yet. A thrown card counts as a press too.
  const lastTap = useRef(Number.NEGATIVE_INFINITY);
  const settle = (fn: () => void) => () => {
    const now = performance.now();
    if (now - lastTap.current < TAP_GAP) return;
    lastTap.current = now;
    fn();
  };
  const thrown = (side: number) => settle(() => draw(side))();

  const zh = lang === "zh";
  const actions = out.length ? (
    <button
      type="button"
      className="btn btn-lg btn-primary"
      onClick={settle(again)}
    >
      {zh ? "再来一局" : "Play again"}
    </button>
  ) : picking ? (
    <>
      {mode === "never" ? (
        <button
          type="button"
          className="btn btn-lg btn-ghost"
          onClick={settle(() => draw())}
        >
          {zh ? "没人做过" : "Nobody has"}
        </button>
      ) : (
        // pointed too soon, or the tie is settled by pointing again: back to the card
        <button
          type="button"
          className="btn btn-lg btn-ghost"
          onClick={settle(() => {
            setPicking(false);
            setGuilty([]);
          })}
        >
          {zh ? "再指一次" : "Point again"}
        </button>
      )}
      <button
        type="button"
        className="btn btn-lg btn-penalty"
        disabled={guilty.length === 0}
        onClick={settle(stamp)}
      >
        {pen.isCustom ? ui("takePenalty") : ui("drink")}
      </button>
    </>
  ) : (
    <>
      {card && (
        <button
          type="button"
          className="btn btn-lg btn-penalty"
          onClick={settle(() => setCounting(true))}
        >
          {mode === "likely"
            ? zh
              ? "数到三"
              : "Count to three"
            : zh
              ? "谁做过"
              : "Who has?"}
        </button>
      )}
      <button
        type="button"
        className="btn btn-lg btn-primary"
        onClick={settle(() => draw())}
      >
        {card ? (zh ? "下一张" : "Next card") : zh ? "抽一张" : "Draw a card"}
      </button>
    </>
  );

  const rules = (
    <p>
      {pen.line(
        {
          zh: "我从来没有：念出卡片，做过这件事的人都喝；只有一个人做过，就请 TA 讲讲。谁最有可能：念出卡片，数到三大家一起指人，被指最多的喝，平手就一起喝。把卡片往左或往右滑，也能换下一张。点「谁做过」或「数到三」会先倒数，最后一下大家同时喝、同时指，谁也别看别人。有的卡会点到在座某人的名字，被点到的人这张不用答，也不能被选。上面一排选分类，辣是大胆的成人题，点上才会出。数手指（右上角 ⋯ 里）：每人五根或十根，喝一次弯一根，谁先弯完谁喝一杯，这局结束。",
          en: "Never Have I Ever: read the card. Anyone who has done it drinks; if only one person has, they tell the story. Most Likely To: read the card, count to three, everyone points. The most pointed-at drinks. On a tie, they all drink. Swipe the card left or right for the next one. Who has? and Count to three start a countdown: on the last beat everyone drinks or points at once, no peeking at the others. Some cards name someone at the table; they sit that card out and can't be picked. Pick the categories in the row at the top; Spicy is the bold, adults-only one, dealt only when it's on. Fingers (in the ⋯ menu): everyone starts with five or ten and folds one each time they drink. The first to run out finishes their drink and the game is over.",
        },
        {
          zh: "我从来没有：念出卡片，做过这件事的人都受罚；只有一个人做过，就请 TA 讲讲。谁最有可能：念出卡片，数到三大家一起指人，被指最多的受罚，平手就一起罚。把卡片往左或往右滑，也能换下一张。点「谁做过」或「数到三」会先倒数，最后一下大家同时举手、同时指，谁也别看别人。有的卡会点到在座某人的名字，被点到的人这张不用答，也不能被选。上面一排选分类，辣是大胆的成人题，点上才会出。数手指（右上角 ⋯ 里）：每人五根或十根，罚一次弯一根，谁先弯完谁受大罚，这局结束。",
          en: "Never Have I Ever: read the card. Anyone who has done it takes the penalty; if only one person has, they tell the story. Most Likely To: read the card, count to three, everyone points. The most pointed-at takes the penalty. On a tie, they all do. Swipe the card left or right for the next one. Who has? and Count to three start a countdown: on the last beat everyone raises a hand or points at once, no peeking at the others. Some cards name someone at the table; they sit that card out and can't be picked. Pick the categories in the row at the top; Spicy is the bold, adults-only one, dealt only when it's on. Fingers (in the ⋯ menu): everyone starts with five or ten and folds one for each penalty. The first to run out takes the big one and the game is over.",
        },
      )}
    </p>
  );

  return (
    <GameShell
      title={UI.gamePrompts}
      rules={rules}
      onBack={onBack}
      penalty={penalty.call}
      onPenaltyDone={penalty.done}
      status={n > 0 ? { kind: "round", current: n } : undefined}
      roster={{}}
      actions={actions}
      right={{
        icon: Hand,
        label: zh ? "数手指" : "Fingers",
        onClick: () => setSetOpen(true),
      }}
      recap={<PromptsRecap lang={lang} people={players} tally={tally} />}
    >
      <div
        className={`deck-stage pd-stage${picking ? " is-picking" : ""}${fingers ? " has-hands" : ""}`}
      >
        <div className="segmented-row" style={{ justifyContent: "center" }}>
          <div className="lang-tab heat-tab" role="group">
            <button
              aria-pressed={mode === "never"}
              onClick={() => switchMode("never")}
            >
              {zh ? "我从来没有" : "Never have I ever"}
            </button>
            <button
              aria-pressed={mode === "likely"}
              onClick={() => switchMode("likely")}
            >
              {zh ? "谁最有可能" : "Most likely to"}
            </button>
          </div>
        </div>
        {/* 分类 stay in view (on one line once a card is up, 辣 first); 数手指 sits on the table while
            the deck is face down, then moves to the bar's ⋯ so the card keeps the room */}
        {!picking && !out.length && (
          <CatChips packs={packs} onToggle={togglePack} strip={!!card} />
        )}
        {!card && !picking && !out.length && (
          <FingersSwitch fingers={fingers} onFingers={switchFingers} />
        )}
        {out.length > 0 && (
          <OutLine names={nameOf(out)} fingers={fingers} lang={lang} />
        )}
        {/* once the game is over the deck makes way: everyone's fingers and the titles are the news */}
        {!out.length && (
          <PromptDeck spicy={spicy} left={left} compact={picking}>
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              {card ? (
                <SwipeCard
                  key={n}
                  can={!picking && !out.length && !penalty.call}
                  still={still}
                  onThrow={thrown}
                >
                  <PromptCard
                    mode={mode}
                    card={card}
                    lang={lang}
                    name={whoName}
                  />
                </SwipeCard>
              ) : (
                <motion.div
                  key={`down-${mode}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <PromptBack
                    mode={mode}
                    spicy={spicy}
                    hint={
                      zh
                        ? "点一下抽一张，念出来"
                        : "Tap to draw a card, then read it out"
                    }
                    onDraw={settle(dealNext)}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </PromptDeck>
        )}
        {/* how many are left matters when drawing, not while picking (the names need the room), and
            with 数手指 everyone's fingers take its place */}
        {!picking && !fingers && (
          <p className="hint tabular pd-left" style={{ textAlign: "center" }}>
            {ui("remaining", { n: left })}
            {/* the first cards say they can be thrown aside */}
            {card && !out.length && n <= 2
              ? zh
                ? " · 左右滑换下一张"
                : " · Swipe for the next one"
              : ""}
          </p>
        )}
        {fingers > 0 && !picking && (
          <Hands
            people={players}
            fingers={fingers}
            lost={lost}
            lang={lang}
            hot={hot}
          />
        )}
        {out.length > 0 && !penalty.call && (
          <section
            className="pd-awards"
            aria-label={zh ? "这局的称号" : "This game's titles"}
          >
            <p className="pd-awards-title">
              {zh ? "这局的称号" : "This game's titles"}
            </p>
            <PromptsRecap lang={lang} people={players} tally={tally} />
          </section>
        )}
        <canvas ref={burst} className="pd-confetti" aria-hidden="true" />
        {counting && (
          <Countdown
            last={
              mode === "likely"
                ? zh
                  ? "指！"
                  : "Point!"
                : pen.line(
                    { zh: "做过的喝！", en: "Drink if you have!" },
                    { zh: "做过的举手！", en: "Hands up if you have!" },
                  )
            }
            sound={sound}
            still={still}
            onDone={() => {
              setCounting(false);
              setPicking(true);
            }}
          />
        )}

        <AnimatePresence mode="wait">
          {picking && (
            <motion.div
              key={mode}
              ref={pickRef}
              className="stack"
              style={{ gap: 10 }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <p className="hint" style={{ textAlign: "center" }}>
                {mode === "never"
                  ? zh
                    ? "点一下做过的人，可以多选"
                    : "Tap everyone who has. Pick as many as it takes."
                  : zh
                    ? "被指最多的是谁？平手就都点上"
                    : "Who got the most fingers? On a tie, tap them all."}
              </p>
              <PlayerPicker
                players={players.filter((p) => p.id !== who)}
                selected={guilty}
                onPick={(p) => toggle(p.id)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <Sheet
        open={setOpen}
        onClose={() => setSetOpen(false)}
        lang={lang}
        title={zh ? "数手指" : "Fingers"}
      >
        <div className="pd-sheet">
          <FingersSwitch fingers={fingers} onFingers={switchFingers} />
          <p className="hint">
            {pen.line(
              {
                zh: "每人五根或十根，喝一次弯一根，谁先弯完谁喝一杯，这局结束；换个数就重新开始。",
                en: "Everyone starts with five or ten and folds one each time they drink. The first to run out finishes their drink and the game is over. A new count starts a new game.",
              },
              {
                zh: "每人五根或十根，罚一次弯一根，谁先弯完谁受大罚，这局结束；换个数就重新开始。",
                en: "Everyone starts with five or ten and folds one for each penalty. The first to run out takes the big one and the game is over. A new count starts a new game.",
              },
            )}
          </p>
        </div>
      </Sheet>
    </GameShell>
  );
}
