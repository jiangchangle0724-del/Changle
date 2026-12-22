import { Pencil } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { usePenaltyText, useStore } from "../store";
import { Deck } from "../lib/random";
import { haptic, sfx } from "../lib/sfx";
import { useSpinSound } from "../lib/useSpinSound";
import { useTurntable } from "../lib/useTurntable";
import { DEFAULT_SLICES, sliceLabel, type Slice } from "../data/wheel";
import { DARES, promptText, TRUTHS, type Heat, type Prompt } from "../data/truthDare";
import { GameShell, usePenalty, useTurnOrder } from "./GameShell";
import { Resume, useKeepProgress } from "./Resume";
import { DareTimer } from "../components/DareTimer";
import { durationOf } from "../lib/duration";
import { PlayerPicker } from "../components/PlayerPicker";
import { UI } from "../i18n";
import { countLanding, emptyStats, FateButton, fatePick, HeatMark, liftWhenShown, MIN_TRAVEL, SliceEditor, WHEEL_COLORS, WheelDisc, WheelPulse, WheelRecap, type WheelStats } from "./wheelUi";

const KEY = "lazysusan.wheel.v2";
const HEAT_KEY = "lazysusan.wheel.heat";
const TAUGHT_KEY = "lazysusan.wheel.taught";

function loadSlices(): Slice[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Slice[];
      if (Array.isArray(parsed) && parsed.length >= 2) return parsed;
    }
  } catch {
    /* defaults */
  }
  return DEFAULT_SLICES;
}

function loadHeat(): Heat {
  try {
    return localStorage.getItem(HEAT_KEY) === "2" ? 2 : 1;
  } catch {
    return 1;
  }
}

/** The mild cards, or the spicy ones: a deck each for truths and dares. */
function decksFor(heat: Heat) {
  return { truths: new Deck(TRUTHS.filter((p) => p.heat === heat)), dares: new Deck(DARES.filter((p) => p.heat === heat)) };
}

type Kept = {
  slices: Slice[];
  heat?: Heat;
  stats?: WheelStats;
  result: Slice | null;
  picking: boolean;
  prompt: Prompt | null;
  turn: number;
  front: number;
  truths: number[];
  dares: number[];
};

export function WheelOfFate({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="wheel" version={1}>
      {(saved) => <WheelGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function WheelGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, ui, tr, lang, sound } = useStore();
  const [slices, setSlices] = useState<Slice[]>(() => saved?.slices ?? loadSlices());
  const [heat, setHeat] = useState<Heat>(() => saved?.heat ?? loadHeat());
  const [editing, setEditing] = useState(false);
  const [result, setResult] = useState<Slice | null>(saved?.result ?? null);
  const [picking, setPicking] = useState(saved?.picking ?? false);
  const [prompt, setPrompt] = useState<Prompt | null>(saved?.prompt ?? null);
  /** each card drawn gets a fresh countdown */
  const [drawn, setDrawn] = useState(0);
  const [decks, setDecks] = useState(() => {
    const d = decksFor(saved?.heat ?? loadHeat());
    if (saved) {
      d.truths.restore(saved.truths);
      d.dares.restore(saved.dares);
    }
    return d;
  });
  const turn = useTurnOrder(saved?.turn ?? 0);
  const [played, setPlayed] = useState(!!saved);
  const [front, setFront] = useState(saved?.front ?? 0);
  const [stats, setStats] = useState<WheelStats>(saved?.stats ?? emptyStats());
  // the first time on this phone: an arrow round the rim until the first real spin
  const [taught, setTaught] = useState(() => {
    try {
      return !!saved || localStorage.getItem(TAUGHT_KEY) === "1";
    } catch {
      return true;
    }
  });
  const penalty = usePenalty();
  const custom = usePenaltyText().isCustom;
  const still = useReducedMotion() ?? false;
  const me = turn.current;
  // a built-in drinking slice reads as the penalty set in settings, when there is one
  const label = (s: Slice) => tr(sliceLabel(s, custom));
  /** the landed slice's colour, for the result line, the card's edge and the screen's breath */
  const tint = result ? WHEEL_COLORS[front % WHEEL_COLORS.length] : undefined;

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(slices));
      localStorage.setItem(HEAT_KEY, String(heat));
    } catch {
      /* fine */
    }
  }, [slices, heat]);

  /*
   * Only a real spin decides anything. A spin is armed when the hand (or the button) sends the
   * wheel at least MIN_TRAVEL round; a tap, a slow drag or a nudge settles the wheel back onto a
   * slice and says nothing, except 再用力一点. While an armed spin is in flight, and while a result,
   * the names or a card are on the screen, the wheel doesn't answer the hand at all: a finger can't
   * stop it on a slice, and a nudge can't swap the result. With reduced motion the wheel doesn't
   * run for seconds: it goes to its slice after a beat.
   */
  const armed = useRef(false);
  const [inFlight, setInFlight] = useState(false);
  const [weak, setWeak] = useState(0);
  const land = (i: number) => {
    setFront(i);
    setInFlight(false);
    const s = slices[i];
    setResult(s);
    setStats((st) => countLanding(st, me.name, s));
    if (sound) {
      sfx.settle();
      if (s.id === "all") sfx.gong("small", 0.8);
      else if (s.kind === "again") sfx.pop();
    }
    haptic(s.kind === "safe" ? [12, 40, 18, 40, 24] : [12, 40, 18]);
  };
  const table = useTurntable({
    count: slices.length,
    friction: 1.2,
    disabled: inFlight || !!result || picking || !!prompt,
    onPlan: (p) => {
      if (Math.abs(p.delta) < MIN_TRAVEL) {
        armed.current = false;
        setWeak(Date.now());
        return;
      }
      armed.current = true;
      setInFlight(true);
      setPlayed(true);
      if (!taught) {
        setTaught(true);
        try {
          localStorage.setItem(TAUGHT_KEY, "1");
        } catch {
          /* fine */
        }
      }
      if (sound) sfx.whoosh(0.5, true);
      if (still) {
        window.setTimeout(() => {
          if (!armed.current) return;
          armed.current = false;
          latest.current.jump(p.index);
          land(p.index);
        }, 420);
      }
    },
    onTick: () => {
      if (sound) sfx.tick(0.7);
      haptic(5);
    },
    onSettle: (i) => {
      setFront(i);
      if (!armed.current) return;
      armed.current = false;
      land(i);
    },
  });
  const latest = useRef(table);
  latest.current = table;

  const [nudged, setNudged] = useState(false);
  useEffect(() => {
    if (!weak) return;
    setNudged(true);
    const id = window.setTimeout(() => setNudged(false), 1800);
    return () => window.clearTimeout(id);
  }, [weak]);

  // Restore a settled slice silently; a spin in flight comes back before the spin.
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    if (saved) table.jump(saved.front);
  }, [saved, table.jump]);

  // A stamp has already counted its penalty. Resume after it, without counting it twice.
  const stamped = !!penalty.call;
  useKeepProgress<Kept>({
    slices,
    heat,
    stats,
    result: inFlight || stamped ? null : result,
    picking: !inFlight && !stamped && picking,
    prompt: inFlight || stamped ? null : prompt,
    turn: stamped ? (turn.index + 1) % Math.max(1, players.length) : turn.index,
    front: inFlight ? 0 : front,
    truths: decks.truths.keep(),
    dares: decks.dares.keep(),
  }, played);

  useSpinSound(table.rotation);

  // 再转一次: the next spin starts once the result has cleared and the wheel answers again
  const [again, setAgain] = useState(0);
  useEffect(() => {
    if (!again) return;
    const id = window.setTimeout(() => latest.current.flick(), 250);
    return () => window.clearTimeout(id);
  }, [again]);

  // on a short screen the card, or the names, come out under the wheel and behind the buttons
  const under = useRef<HTMLDivElement>(null);
  const lift = liftWhenShown(() => under.current, !still);

  const finish = () => {
    setResult(null);
    setPicking(false);
    setPrompt(null);
    turn.next();
  };
  /** 指定一人喝: everyone but the spinner (alone, the spinner) */
  const targets = players.length > 1 ? players.filter((p) => p.id !== me.id) : players;
  const pickOne = (name: string) => penalty.show({ who: [name], kind: "sip", note: result ? label(result) : undefined }, finish);

  const act = () => {
    if (!result) return;
    const note = label(result);
    switch (result.id) {
      case "sip":
        penalty.show({ who: [me.name], kind: "sip", note }, finish);
        return;
      case "full":
        penalty.show({ who: [me.name], kind: "full", note }, finish);
        return;
      case "two":
        penalty.show({ who: [me.name], kind: "two", note }, finish);
        return;
      case "neighbors":
        penalty.show({ who: [turn.left.name, turn.right.name].filter((n, i, a) => a.indexOf(n) === i), kind: "sip", note }, finish);
        return;
      case "all":
        penalty.show({ who: [], kind: "everyone", note }, finish);
        return;
      case "safe":
        penalty.show({ who: [me.name], kind: "safe", note }, finish);
        return;
      case "pick":
        if (players.length < 2) {
          // alone at the table: nobody to point at, so it's yours
          penalty.show({ who: [me.name], kind: "sip", note }, finish);
          return;
        }
        setPicking(true);
        return;
      case "truth":
        setPrompt(decks.truths.draw().card);
        setDrawn((n) => n + 1);
        return;
      case "dare":
        setPrompt(decks.dares.draw().card);
        setDrawn((n) => n + 1);
        return;
      case "again":
        setResult(null);
        setAgain((n) => n + 1);
        return;
      default:
        // a slice the table wrote itself is a thing to do: the stamp says it, in its own words
        penalty.show({ who: [me.name], kind: "sip", say: note }, finish);
    }
  };

  const actions =
    prompt && result ? (
      <>
        <button
          type="button"
          className="btn btn-ghost btn-lg"
          style={{ color: "var(--haze)" }}
          onClick={() =>
            penalty.show({ who: [me.name], kind: "sip" }, () => {
              setResult(null);
              setPrompt(null);
              turn.next();
            })
          }
        >
          {ui("pass")}
        </button>
        <button
          type="button"
          className="btn btn-jade btn-lg"
          onClick={() => {
            setResult(null);
            setPrompt(null);
            turn.next();
          }}
        >
          {lang === "zh" ? "做完了" : "Done"}
        </button>
      </>
    ) : picking ? undefined : result ? (
      <button type="button" className={`btn btn-lg ${result.kind === "safe" ? "btn-jade" : result.kind === "drink" || result.kind === "custom" ? "btn-penalty" : "btn-primary"}`} onClick={act}>
        {result.kind === "again" ? ui("spin") : ui("continue")}
      </button>
    ) : (
      <button type="button" className="btn btn-primary btn-lg" onClick={() => table.flick()} disabled={inFlight}>
        {inFlight ? ui("spinning") : ui("spin")}
      </button>
    );

  const rules = (
    <p>
      {lang === "zh"
        ? "轮到谁谁转：按「转一个」，或者用手指把转盘甩起来。转盘停在指针上的那一格就是惩罚；轻轻一碰、慢慢拨，都不算。点右上角的铅笔（手机上在「⋯」里，叫「改转盘」）可以换一套现成的转盘（经典、清醒局、猛局）、改每一格的字，或者把真心话大冒险调辣一点。"
        : "Whoever's turn it is spins: tap Spin, or fling the wheel with a finger. The slice that stops at the pointer is the penalty; a tap or a slow turn doesn't count. The pencil at the top right (on a phone it's Edit the wheel, behind ⋯) swaps in a ready-made wheel (Classic, Sober, Heavy), rewrites any slice, or turns the truth and dare cards spicy."}
    </p>
  );

  return (
    <GameShell
      title={UI.gameWheel}
      rules={rules}
      onBack={onBack}
      penalty={penalty.call}
      onPenaltyDone={penalty.done}
      roster={{ turn: me?.id }}
      actions={actions}
      right={{ icon: Pencil, label: lang === "zh" ? "改转盘" : "Edit the wheel", onClick: () => setEditing(true) }}
      recap={<WheelRecap stats={stats} lang={lang} />}
    >
      <WheelPulse color={tint ?? ""} on={!!result && result.id === "all" && !still} />
      <div className="turn-line">
        <span className="hint">{ui("yourTurn")}</span>
        <span className="turn-name">{me?.name}</span>
        {slices.some((x) => x.kind === "truth" || x.kind === "dare") && <HeatMark heat={heat} lang={lang} />}
      </div>

      <WheelDisc
        slices={slices}
        labelOf={label}
        rotation={table.rotation}
        step={table.step}
        handlers={table.handlers}
        rest={front}
        hit={result ? front : null}
        grab={!inFlight && !result && !picking && !prompt}
        spinning={inFlight}
        hint={!taught && !inFlight && !result}
      />

      {/* (one line's room is always kept, so the wheel stays put while it spins) */}
      <div className="wheel-under">
        <AnimatePresence mode="wait">
          {prompt && result ? (
            <motion.div ref={under} key="prompt" className="porcelain rule-card wheel-card" style={{ "--slice": tint } as CSSProperties} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onAnimationComplete={lift}>
              <p className="hint-ink">{label(result)}</p>
              <p className="prompt-text">{tr(promptText(prompt, custom))}</p>
              <p className="hint-ink prompt-other">{lang === "zh" ? promptText(prompt, custom).en : promptText(prompt, custom).zh}</p>
              {durationOf(prompt) !== null && <DareTimer seconds={durationOf(prompt)!} lang={lang} resetKey={drawn} />}
            </motion.div>
          ) : picking ? (
            <motion.div ref={under} key="pick" className="stack" style={{ gap: 10 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onAnimationComplete={lift}>
              <p className="hint" style={{ textAlign: "center" }}>
                {ui("chooseTarget")}
              </p>
              <PlayerPicker players={players} exclude={players.length > 1 ? [me.id] : undefined} onPick={(p) => pickOne(p.name)} />
              {targets.length > 1 && (
                <FateButton
                  lang={lang}
                  onPick={() => {
                    const p = fatePick(targets);
                    if (p) pickOne(p.name);
                  }}
                />
              )}
            </motion.div>
          ) : result ? (
            <motion.div
              key="result"
              className="stack"
              style={{ gap: 10, alignItems: "center" }}
              initial={{ opacity: 0, y: 10, scale: still ? 1 : 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={still ? { duration: 0.2 } : { type: "spring", stiffness: 420, damping: 26 }}
            >
              <p className={`wheel-result is-tinted ${lang === "zh" ? "zh-display" : "en-display"}`} style={{ "--slice": tint } as CSSProperties} role="status">
                {label(result)}
              </p>
            </motion.div>
          ) : nudged ? (
            <motion.p key="nudge" className="hint" style={{ textAlign: "center" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="status">
              {lang === "zh" ? "再用力一点" : "Harder than that"}
            </motion.p>
          ) : !taught && !inFlight ? (
            <motion.p key="teach" className="hint" style={{ textAlign: "center" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {lang === "zh" ? "用手指把转盘甩起来，或者按下面的按钮" : "Fling the wheel with a finger, or tap the button below"}
            </motion.p>
          ) : null}
        </AnimatePresence>
      </div>

      <SliceEditor
        open={editing}
        onClose={() => setEditing(false)}
        slices={slices}
        heat={heat}
        onSave={(list, h) => {
          setSlices(list);
          if (h !== heat) {
            setHeat(h);
            setDecks(decksFor(h));
          }
        }}
        onReset={() => setSlices(DEFAULT_SLICES)}
        toSlice={(s) => s}
        newSlice={() => ({ id: `custom-${Date.now()}`, kind: "custom", label: { zh: "新惩罚", en: "New penalty" } })}
      />
    </GameShell>
  );
}
