import { Pencil } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePenaltyText, useStore } from "../store";
import { Deck } from "../lib/random";
import { haptic, sfx } from "../lib/sfx";
import { useSpinSound } from "../lib/useSpinSound";
import { useTurntable } from "../lib/useTurntable";
import { DEFAULT_SLICES, sliceLabel, type Slice } from "../data/wheel";
import { DARES, TRUTHS, type Prompt } from "../data/truthDare";
import { GameShell, usePenalty, useTurnOrder } from "./GameShell";
import { Resume, useKeepProgress } from "./Resume";
import { DareTimer } from "../components/DareTimer";
import { durationOf } from "../lib/duration";
import { PlayerPicker } from "../components/PlayerPicker";
import { PorcelainDefs } from "../components/Dish";
import { polar } from "../lib/geom";
import { UI } from "../i18n";
import { fitLabel, liftWhenShown, MIN_TRAVEL, SliceEditor, WHEEL_COLORS } from "./wheelUi";

const KEY = "lazysusan.wheel.v2";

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

type Kept = {
  slices: Slice[];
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
  const [editing, setEditing] = useState(false);
  const [result, setResult] = useState<Slice | null>(saved?.result ?? null);
  const [picking, setPicking] = useState(saved?.picking ?? false);
  const [prompt, setPrompt] = useState<Prompt | null>(saved?.prompt ?? null);
  /** each card drawn gets a fresh countdown */
  const [drawn, setDrawn] = useState(0);
  const [decks] = useState(() => {
    const truths = new Deck(TRUTHS.filter((p) => p.heat === 1));
    const dares = new Deck(DARES.filter((p) => p.heat === 1));
    if (saved) {
      truths.restore(saved.truths);
      dares.restore(saved.dares);
    }
    return { truths, dares };
  });
  const turn = useTurnOrder(saved?.turn ?? 0);
  const [played, setPlayed] = useState(!!saved);
  const [front, setFront] = useState(saved?.front ?? 0);
  const penalty = usePenalty();
  const custom = usePenaltyText().isCustom;
  const still = useReducedMotion() ?? false;
  // a built-in drinking slice reads as the penalty set in settings, when there is one
  const label = (s: Slice) => tr(sliceLabel(s, custom));

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(slices));
    } catch {
      /* fine */
    }
  }, [slices]);

  /*
   * Only a real spin decides anything. A spin is armed when the hand (or the button) sends the
   * wheel at least MIN_TRAVEL round; a tap, a slow drag or a nudge settles the wheel back onto a
   * slice and says nothing, except 再用力一点. While an armed spin is in flight, and while a result,
   * the names or a card are on the screen, the wheel doesn't answer the hand at all: a finger can't
   * stop it on a slice, and a nudge can't swap the result.
   */
  const armed = useRef(false);
  const [inFlight, setInFlight] = useState(false);
  const [weak, setWeak] = useState(0);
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
    },
    onTick: () => {
      if (sound) sfx.tick(0.7);
      haptic(5);
    },
    onSettle: (i) => {
      setFront(i);
      if (!armed.current) return;
      armed.current = false;
      setInFlight(false);
      setResult(slices[i]);
      if (sound) sfx.settle();
      haptic([12, 40, 18]);
    },
  });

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
    result: inFlight || stamped ? null : result,
    picking: !inFlight && !stamped && picking,
    prompt: inFlight || stamped ? null : prompt,
    turn: stamped ? (turn.index + 1) % Math.max(1, players.length) : turn.index,
    front: inFlight ? 0 : front,
    truths: decks.truths.keep(),
    dares: decks.dares.keep(),
  }, played);

  const wheelRef = useRef<SVGGElement>(null);
  useEffect(() => {
    const apply = (r: number) => wheelRef.current?.setAttribute("transform", `rotate(${r} 180 180)`);
    apply(table.rotation.get());
    return table.rotation.on("change", apply);
  }, [table.rotation]);
  useSpinSound(table.rotation);

  const step = table.step;
  const wedges = useMemo(() => {
    const R = 150;
    return slices.map((s, i) => {
      const a0 = 90 + i * step - step / 2;
      const a1 = a0 + step;
      const p0 = polar(180, 180, R, a0);
      const p1 = polar(180, 180, R, a1);
      const mid = 90 + i * step;
      return { s, i, d: `M 180 180 L ${p0.x} ${p0.y} A ${R} ${R} 0 ${step > 180 ? 1 : 0} 1 ${p1.x} ${p1.y} Z`, mid, color: WHEEL_COLORS[i % WHEEL_COLORS.length] };
    });
  }, [slices, step]);

  const me = turn.current;

  // 再转一次: the next spin starts once the result has cleared and the wheel answers again
  const latest = useRef(table);
  latest.current = table;
  const [again, setAgain] = useState(0);
  useEffect(() => {
    if (!again) return;
    const id = window.setTimeout(() => latest.current.flick(), 250);
    return () => window.clearTimeout(id);
  }, [again]);

  // on a short screen the card, or the names, come out under the wheel and behind the buttons
  const under = useRef<HTMLDivElement>(null);
  const lift = liftWhenShown(() => under.current, !still);

  const act = () => {
    if (!result) return;
    const note = label(result);
    const finish = () => {
      setResult(null);
      setPicking(false);
      setPrompt(null);
      turn.next();
    };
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
        // a slice the table wrote itself
        penalty.show({ who: [me.name], kind: "sip", note }, finish);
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
        ? "轮到谁谁转：按「转一个」，或者用手指把转盘甩起来。转盘停在指针上的那一格就是惩罚；轻轻一碰、慢慢拨，都不算。点右上角的铅笔（手机上在「⋯」里，叫「改转盘」）可以改成你们桌上自己的规矩。"
        : "Whoever's turn it is spins: tap Spin, or fling the wheel with a finger. The slice that stops at the pointer is the penalty; a tap or a slow turn doesn't count. Tap the pencil at the top right (on a phone it's Edit the wheel, behind ⋯) to write your own table rules into the wheel."}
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
    >
      <div className="turn-line">
        <span className="hint">{ui("yourTurn")}</span>
        <span className="turn-name">{me?.name}</span>
      </div>

      <svg viewBox="0 0 360 380" className="wheel-svg" {...table.handlers} style={{ touchAction: "none", cursor: inFlight || result ? "default" : "grab" }}>
        <PorcelainDefs />
        <circle cx={180} cy={180} r={172} fill="url(#lampPool)" />
        <circle cx={180} cy={180} r={160} fill="var(--dusk-2)" filter="url(#dishShadow)" />
        <g ref={wheelRef}>
          {wedges.map((w) => {
            const fit = fitLabel(label(w.s), slices.length);
            const right = Math.cos((w.mid * Math.PI) / 180) >= 0;
            return (
              <g key={w.s.id + w.i}>
                <path d={w.d} fill={w.color} stroke="var(--night)" strokeWidth={2.5} />
                {/* labels run along the radius; on the left half they are flipped so nothing reads upside down */}
                <text
                  transform={right ? `rotate(${w.mid} 180 180) translate(${180 + 54} 180)` : `rotate(${w.mid + 180} 180 180) translate(${180 - 54} 180)`}
                  textAnchor={right ? "start" : "end"}
                  dominantBaseline="central"
                  fontSize={fit.size}
                  fontWeight={800}
                  fill="var(--night)"
                >
                  {fit.text}
                </text>
              </g>
            );
          })}
        </g>
        <circle cx={180} cy={180} r={30} fill="url(#plate)" filter="url(#softShadow)" />
        <circle cx={180} cy={180} r={10} fill="var(--moon)" />
        <circle cx={180} cy={180} r={160} fill="none" stroke="var(--moon)" strokeWidth={3} opacity={0.9} />
        <path d="M 180 330 L 166 362 Q 180 356 194 362 Z" fill="var(--moon)" filter="url(#softShadow)" />
      </svg>

      <AnimatePresence mode="wait">
        {prompt && result ? (
          <motion.div ref={under} key="prompt" className="porcelain rule-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onAnimationComplete={lift}>
            <p className="hint-ink">{label(result)}</p>
            <p className="prompt-text">{tr(prompt)}</p>
            <p className="hint-ink prompt-other">{lang === "zh" ? prompt.en : prompt.zh}</p>
            {durationOf(prompt) !== null && <DareTimer seconds={durationOf(prompt)!} lang={lang} resetKey={drawn} />}
          </motion.div>
        ) : picking ? (
          <motion.div ref={under} key="pick" className="stack" style={{ gap: 10 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onAnimationComplete={lift}>
            <p className="hint" style={{ textAlign: "center" }}>
              {ui("chooseTarget")}
            </p>
            <PlayerPicker
              players={players}
              exclude={players.length > 1 ? [me.id] : undefined}
              onPick={(p) =>
                penalty.show({ who: [p.name], kind: "sip", note: result ? label(result) : undefined }, () => {
                  setResult(null);
                  setPicking(false);
                  turn.next();
                })
              }
            />
          </motion.div>
        ) : result ? (
          <motion.div key="result" className="stack" style={{ gap: 10, alignItems: "center" }} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <p className={`wheel-result ${lang === "zh" ? "zh-display" : "en-display"}`}>{label(result)}</p>
          </motion.div>
        ) : nudged ? (
          <motion.p key="nudge" className="hint" style={{ textAlign: "center" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="status">
            {lang === "zh" ? "再用力一点" : "Harder than that"}
          </motion.p>
        ) : null}
      </AnimatePresence>

      <SliceEditor
        open={editing}
        onClose={() => setEditing(false)}
        slices={slices}
        onSave={setSlices}
        onReset={() => setSlices(DEFAULT_SLICES)}
        newSlice={() => ({ id: `custom-${Date.now()}`, kind: "custom", label: { zh: "新惩罚", en: "New penalty" } })}
      />
    </GameShell>
  );
}
