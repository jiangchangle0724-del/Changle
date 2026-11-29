import { SlidersHorizontal } from "lucide-react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePenaltyText, useStore } from "../store";
import { Deck } from "../lib/random";
import { haptic, sfx } from "../lib/sfx";
import { DECKS, type Heat, type Mode } from "../data/prompts";
import { GameShell, usePenalty } from "./GameShell";
import { Resume, useKeepProgress } from "./Resume";
import { PlayerPicker } from "../components/PlayerPicker";
import { UI, type T } from "../i18n";
import type { PromptsTally } from "../shared/protocol";
import { counted, fold, type Fingers } from "../shared/prompts";
import { Sheet } from "../ui";
import { tokenMs } from "../ui/tokenTime";
import { DeckSettings, Hands, OutLine, PromptBack, PromptCard, PromptDeck, PromptsRecap, sayOf } from "./PromptCard";
import { freshFirst, markSeen } from "./promptsRules";
import "./PromptDecks.css";

type DeckKey = `${Mode}${Heat}`;
const KEYS: readonly DeckKey[] = ["never1", "never2", "likely1", "likely2"];
const keyOf = (m: Mode, h: Heat): DeckKey => `${m}${h}`;
const partsOf = (k: DeckKey): [Mode, Heat] => [k.startsWith("never") ? "never" : "likely", k.endsWith("2") ? 2 : 1];

// `guilty`: who takes the penalty, picked after 谁做过 (everyone who has) or 指完了 (the most
// pointed-at: on a tie, all of them). 数手指: `lost` is the fingers each has folded, `out` who folded
// their last one (this game is over until 再来一局). `tally` is for the titles at the end.
type Kept = {
  mode: Mode;
  heat: Heat;
  fingers: Fingers;
  card: T | null;
  n: number;
  picking: boolean;
  guilty: string[];
  decks: Partial<Record<DeckKey, number[]>>;
  lost: Record<string, number>;
  out: string[];
  tally: Record<string, PromptsTally>;
  paid: boolean;
};

/** One deck per game and 尺度, dealing on from where it was, or this phone's unseen cards first. */
function dealer(saved: Kept | null): Record<DeckKey, Deck<T>> {
  const decks = {} as Record<DeckKey, Deck<T>>;
  for (const k of KEYS) {
    const [m, h] = partsOf(k);
    const d = new Deck<T>(DECKS[m][h]);
    const kept = saved?.decks[k];
    d.restore(kept?.length ? kept : freshFirst(m, DECKS[m][h]));
    decks[k] = d;
  }
  return decks;
}

/** The box that scrolls the names: the game's column on a phone held sideways, the page otherwise. */
function scrollerOf(el: HTMLElement): Element {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const y = getComputedStyle(p).overflowY;
    if ((y === "auto" || y === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return document.scrollingElement ?? document.documentElement;
}

/** Bottom-button taps (and swipes) closer together than this are one press (a quick double tap). */
const TAP_GAP = 600;
/** How far, or how fast, a card has to be thrown sideways to deal the next one. */
const THROW_PX = 90;
const THROW_SPEED = 600;

export function PromptDecks({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="prompts" version={2}>
      {(saved) => <PromptGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

/** The card on top, thrown off sideways for the next one (`dir`: the side it leaves by). */
function SwipeCard({ can, still, onThrow, children }: { can: boolean; still: boolean; onThrow: (dir: number) => void; children: ReactNode }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 0, 240], [-9, 0, 9]);
  const [ms] = useState(() => ({ fling: tokenMs("--dur-emphasis") / 1000, fade: tokenMs("--dur-exit") / 1000 }));
  return (
    <motion.div
      className="pd-swipe"
      style={{ x, rotate }}
      drag={can ? "x" : false}
      dragSnapToOrigin
      dragElastic={0.7}
      onDragEnd={(_, info) => {
        if (Math.abs(info.offset.x) < THROW_PX && Math.abs(info.velocity.x) < THROW_SPEED) return;
        onThrow((info.offset.x || info.velocity.x) > 0 ? 1 : -1);
      }}
      variants={{
        gone: (dir: number) =>
          still ? { opacity: 0, transition: { duration: ms.fade } } : { x: dir * 440, rotate: dir * 14, opacity: 0, transition: { duration: ms.fling, ease: [0.16, 1, 0.3, 1] } },
      }}
      exit="gone"
    >
      {children}
    </motion.div>
  );
}

function PromptGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, ui, lang, sound } = useStore();
  const still = useReducedMotion() ?? false;
  const [first] = useState(() => {
    const decks = dealer(saved);
    // The stamp already counted its penalty: perform its pending draw once on return (unless it
    // ended the game).
    const pending = !!saved?.paid && !saved.out.length;
    let card = saved?.card ?? null;
    if (saved && pending) {
      card = decks[keyOf(saved.mode, saved.heat)].draw().card;
      markSeen(saved.mode, card);
    }
    return { decks, card, pending };
  });
  const decks = useRef(first.decks);
  const [mode, setMode] = useState<Mode>(saved?.mode ?? "never");
  const [heat, setHeat] = useState<Heat>(saved?.heat ?? 1);
  const [fingers, setFingers] = useState<Fingers>(saved?.fingers ?? 0);
  const [card, setCard] = useState<T | null>(first.card);
  const [n, setN] = useState((saved?.n ?? 0) + (first.pending ? 1 : 0));
  const [picking, setPicking] = useState(!saved?.paid && (saved?.picking ?? false));
  const [guilty, setGuilty] = useState<string[]>(saved?.paid ? [] : saved?.guilty ?? []);
  const [lost, setLost] = useState<Record<string, number>>(saved?.lost ?? {});
  const [out, setOut] = useState<string[]>(saved?.out ?? []);
  const [tally, setTally] = useState<Record<string, PromptsTally>>(saved?.tally ?? {});
  // who just folded a finger (their count jumps), and the side the last card left by
  const [hot, setHot] = useState<string[]>([]);
  const [dir, setDir] = useState(-1);
  const [setOpen, setSetOpen] = useState(false);
  const penalty = usePenalty();
  const pen = usePenaltyText();
  const deck = decks.current[keyOf(mode, heat)];
  const keep = () => Object.fromEntries(KEYS.map((k) => [k, decks.current[k].keep()])) as Kept["decks"];
  useKeepProgress<Kept>({ mode, heat, fingers, card, n, picking, guilty, decks: keep(), lost, out, tally, paid: !!penalty.call }, n > 0);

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
      const top = scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top;
      const by = Math.min(under, box.top - top - 8);
      if (by <= 0) return;
      scroller.scrollBy({ top: by, behavior: still ? "auto" : "smooth" });
    }, 260);
    return () => window.clearTimeout(t);
  }, [picking, mode, still]);

  const draw = (side = -1) => {
    const c = deck.draw().card;
    markSeen(mode, c);
    setDir(side);
    setCard(c);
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
    setCard(null);
    setPicking(false);
    setGuilty([]);
    setHot([]);
  };
  const switchMode = (m: Mode) => {
    if (m === mode) return;
    setMode(m);
    clear();
  };
  const switchHeat = (h: Heat) => {
    if (h === heat) return;
    setHeat(h);
    clear();
  };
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
  const deal = () => (out.length ? again() : draw());

  const nameOf = (ids: string[]) => players.filter((p) => ids.includes(p.id)).map((p) => p.name);
  const toggle = (id: string) => setGuilty((g) => (g.includes(id) ? g.filter((x) => x !== id) : [...g, id]));

  // the stamp: a sip for each who has (or the most pointed-at), the whole table when everyone has;
  // with 数手指 each folds a finger, and whoever folds their last one finishes their drink after
  // the others' stamp, which ends this game
  const stamp = () => {
    if (!card) return;
    const ids = players.filter((p) => guilty.includes(p.id)).map((p) => p.id);
    if (!ids.length) return;
    const never = mode === "never";
    const solo = never && ids.length === 1 && players.length >= 3;
    const all = never && ids.length === players.length && players.length >= 3;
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
    const say = sayOf(mode, card, lang);
    const story = solo ? (zh ? `只有 ${nameOf(ids)[0]} 做过，讲讲吧` : `Only ${nameOf(ids)[0]} has. Story time.`) : "";
    const note = all ? (zh ? `全员沦陷：${say}` : `Everyone has: ${say}`) : story ? `${say}${zh ? "。" : ". "}${story}` : say;
    const then = () => {
      if (!gone.length) return draw();
      // the game is over: the card stays up, the names go
      setPicking(false);
      setGuilty([]);
    };
    const last = () =>
      penalty.show({ who: nameOf(gone), kind: "full", note: zh ? `${fingers} 根手指都弯下去了，这局结束` : `All ${fingers} fingers down. Game over.` }, then);
    const rest = ids.filter((id) => !gone.includes(id));
    if (!rest.length) return last();
    // the second stamp waits for the first to go, so a quick double tap on Continue can't skip it
    penalty.show(all && !gone.length ? { who: [], kind: "everyone", note } : { who: nameOf(rest), kind: "sip", note }, gone.length ? () => window.setTimeout(last, 400) : then);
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
    <button type="button" className="btn btn-lg btn-primary" onClick={settle(again)}>
      {zh ? "再来一局" : "Play again"}
    </button>
  ) : picking ? (
    <>
      {mode === "never" ? (
        <button type="button" className="btn btn-lg btn-ghost" onClick={settle(() => draw())}>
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
      <button type="button" className="btn btn-lg btn-penalty" disabled={guilty.length === 0} onClick={settle(stamp)}>
        {pen.isCustom ? ui("takePenalty") : ui("drink")}
      </button>
    </>
  ) : (
    <>
      {card && (
        <button type="button" className="btn btn-lg btn-penalty" onClick={settle(() => setPicking(true))}>
          {mode === "likely" ? (zh ? "指完了" : "We pointed") : zh ? "谁做过" : "Who has?"}
        </button>
      )}
      <button type="button" className="btn btn-lg btn-primary" onClick={settle(() => draw())}>
        {card ? (zh ? "下一张" : "Next card") : zh ? "抽一张" : "Draw a card"}
      </button>
    </>
  );

  const rules = (
    <p>
      {pen.line(
        {
          zh: "我从来没有：念出卡片，做过这件事的人都喝；只有一个人做过，就请 TA 讲讲。谁最有可能：念出卡片，数到三大家一起指人，被指最多的喝，平手就一起喝。把卡片往左或往右滑，也能换下一张。数手指：每人五根或十根，喝一次弯一根，谁先弯完谁喝一杯，这局结束。尺度选辣，题目更大胆。",
          en: "Never Have I Ever: read the card. Anyone who has done it drinks; if only one person has, they tell the story. Most Likely To: read the card, count to three, everyone points. The most pointed-at drinks. On a tie, they all drink. Swipe the card left or right for the next one. Fingers: everyone starts with five or ten and folds one each time they drink. The first to run out finishes their drink and the game is over. Spicy deals bolder cards.",
        },
        {
          zh: "我从来没有：念出卡片，做过这件事的人都受罚；只有一个人做过，就请 TA 讲讲。谁最有可能：念出卡片，数到三大家一起指人，被指最多的受罚，平手就一起罚。把卡片往左或往右滑，也能换下一张。数手指：每人五根或十根，罚一次弯一根，谁先弯完谁受大罚，这局结束。尺度选辣，题目更大胆。",
          en: "Never Have I Ever: read the card. Anyone who has done it takes the penalty; if only one person has, they tell the story. Most Likely To: read the card, count to three, everyone points. The most pointed-at takes the penalty. On a tie, they all do. Swipe the card left or right for the next one. Fingers: everyone starts with five or ten and folds one for each penalty. The first to run out takes the big one and the game is over. Spicy deals bolder cards.",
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
      right={{ icon: SlidersHorizontal, label: zh ? "尺度和数手指" : "Heat and fingers", onClick: () => setSetOpen(true) }}
      recap={<PromptsRecap lang={lang} people={players} tally={tally} />}
    >
      <div className={`deck-stage pd-stage${picking ? " is-picking" : ""}${fingers ? " has-hands" : ""}`}>
        <div className="segmented-row" style={{ justifyContent: "center" }}>
          <div className="lang-tab heat-tab" role="group">
            <button aria-pressed={mode === "never"} onClick={() => switchMode("never")}>
              {zh ? "我从来没有" : "Never have I ever"}
            </button>
            <button aria-pressed={mode === "likely"} onClick={() => switchMode("likely")}>
              {zh ? "谁最有可能" : "Most likely to"}
            </button>
          </div>
        </div>
        {/* the switches sit on the table while the deck is face down; once cards are dealt they move
            to the bar's button, so the card keeps the room */}
        {!card && !picking && !out.length && <DeckSettings heat={heat} fingers={fingers} onHeat={switchHeat} onFingers={switchFingers} />}
        {out.length > 0 && <OutLine names={nameOf(out)} fingers={fingers} lang={lang} />}
        {/* once the game is over the card steps back too: everyone's fingers are the news */}
        <PromptDeck heat={heat} left={deck.remaining} compact={picking || out.length > 0}>
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            {card ? (
              <SwipeCard key={n} can={!picking && !out.length && !penalty.call} still={still} onThrow={thrown}>
                <PromptCard mode={mode} heat={heat} card={card} lang={lang} />
              </SwipeCard>
            ) : (
              <motion.div key={`down-${mode}-${heat}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <PromptBack mode={mode} heat={heat} hint={zh ? "点一下抽一张，念出来" : "Tap to draw a card, then read it out"} onDraw={settle(deal)} />
              </motion.div>
            )}
          </AnimatePresence>
        </PromptDeck>
        {/* how many are left matters when drawing, not while picking (the names need the room), and
            with 数手指 everyone's fingers take its place */}
        {!picking && !fingers && (
          <p className="hint tabular pd-left" style={{ textAlign: "center" }}>
            {ui("remaining", { n: deck.remaining })}
            {/* the first cards say they can be thrown aside */}
            {card && !out.length && n <= 2 ? (zh ? " · 左右滑换下一张" : " · Swipe for the next one") : ""}
          </p>
        )}
        {fingers > 0 && !picking && <Hands people={players} fingers={fingers} lost={lost} lang={lang} hot={hot} />}

        <AnimatePresence mode="wait">
          {picking && (
            <motion.div key={mode} ref={pickRef} className="stack" style={{ gap: 10 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="hint" style={{ textAlign: "center" }}>
                {mode === "never"
                  ? zh
                    ? "点一下做过的人，可以多选"
                    : "Tap everyone who has. Pick as many as it takes."
                  : zh
                    ? "被指最多的是谁？平手就都点上"
                    : "Who got the most fingers? On a tie, tap them all."}
              </p>
              <PlayerPicker players={players} selected={guilty} onPick={(p) => toggle(p.id)} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <Sheet open={setOpen} onClose={() => setSetOpen(false)} lang={lang} title={zh ? "尺度和数手指" : "Heat and fingers"}>
        <div className="pd-sheet">
          <DeckSettings heat={heat} fingers={fingers} onHeat={switchHeat} onFingers={switchFingers} />
          <p className="hint">
            {pen.line(
              {
                zh: "辣：题目更大胆。数手指：每人五根或十根，喝一次弯一根，谁先弯完谁喝一杯；换个数就重新开始。",
                en: "Spicy deals bolder cards. Fingers: everyone starts with five or ten and folds one each time they drink. The first to run out finishes their drink. A new count starts a new game.",
              },
              {
                zh: "辣：题目更大胆。数手指：每人五根或十根，罚一次弯一根，谁先弯完谁受大罚；换个数就重新开始。",
                en: "Spicy deals bolder cards. Fingers: everyone starts with five or ten and folds one for each penalty. The first to run out takes the big one. A new count starts a new game.",
              },
            )}
          </p>
        </div>
      </Sheet>
    </GameShell>
  );
}
