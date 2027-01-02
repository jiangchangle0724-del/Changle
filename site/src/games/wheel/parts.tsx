import { Flag, Image as Picture, SlidersHorizontal } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { DareTimer } from "../../components/DareTimer";
import { SAY_NO, saysNo, type Heat } from "../../data/truthDare";
import type { Slice } from "../../data/wheel";
import type { Lang, T } from "../../i18n";
import { durationOf } from "../../lib/duration";
import { useStore } from "../../store";
import type { Wheel } from "./engine";
import type { ReadyId } from "../../data/wheelReady";
import { wheelName } from "./presets";
import { wheelSfx } from "./sound";
import "../GameShell.css";
import "./parts.css";

/*
 * What stands round the wheel and is the same on one phone and online: the big button (a tap spins,
 * holding it winds the wheel up), the card a truth or a dare comes on, the panel that asks who.
 */

/** How hard a spin from the button is (deg/s): a tap is somewhere in the middle, a full wind-up the hardest. Never quite the same twice. */
const tapSpeed = () => 1080 + 620 * Math.random();
const heldSpeed = (power: number) => (880 + 1120 * power) * (0.93 + 0.14 * Math.random());

export function GoButton({ wheel, disabled, sound, onGo, children }: { wheel: Wheel; disabled?: boolean; sound: boolean; onGo: (speed: number) => void; children: ReactNode }) {
  const [winding, setWinding] = useState(false);
  const press = useRef<{ timer: number; hum: (() => void) | null } | null>(null);
  /** a wind-up was let go: the click that follows it is the same finger */
  const spent = useRef(false);
  const end = (go: boolean) => {
    const p = press.current;
    if (!p) return;
    press.current = null;
    window.clearTimeout(p.timer);
    p.hum?.();
    if (!p.hum) return;
    const power = wheel.power;
    wheel.hold(false, performance.now());
    setWinding(false);
    spent.current = true;
    window.setTimeout(() => (spent.current = false), 80);
    if (go) onGo(heldSpeed(power));
  };
  const drop = useRef(end);
  drop.current = end;
  useEffect(() => () => drop.current(false), []);
  return (
    <button
      type="button"
      className={`btn btn-primary btn-lg wheel-go ${winding ? "is-winding" : ""}`}
      disabled={disabled}
      onPointerDown={(e) => {
        if (disabled || press.current || (e.pointerType === "mouse" && e.button)) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        press.current = {
          hum: null,
          timer: window.setTimeout(() => {
            if (!press.current) return;
            wheel.hold(true, performance.now());
            press.current.hum = sound ? wheelSfx.charge() : () => {};
            setWinding(true);
          }, 170),
        };
      }}
      onPointerUp={() => end(true)}
      onPointerCancel={() => end(false)}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (!spent.current) onGo(tapSpeed());
      }}
    >
      <span className="wheel-go-words">{children}</span>
    </button>
  );
}

/**
 * What's on, in the line every game has over its button (GameShell `setup`): the wheel's name and what
 * isn't as usual. It opens the shelf; without `onOpen` (online, someone else's table) it only says it.
 */
export function WheelName({ slices, ready, heat, fate, wrote = false, away, disabled, onOpen, onKeep, onEnd }: { slices: readonly Slice[]; /** it's this ready-made one */ ready?: ReadyId | null; heat: Heat; /** a second spin picks who does it */ fate: boolean; /** everyone put a slice in */ wrote?: boolean; away: boolean; disabled?: boolean; onOpen?: () => void; /** a phone that can't change it can still take it home, as a picture */ onKeep?: () => void; /** 结束, for whoever runs the game, once there is something to sum up */ onEnd?: () => void }) {
  const { tr, ui, lang } = useStore();
  const zh = lang === "zh";
  const spicy = heat === 2 && slices.some((x) => x.kind === "truth" || x.kind === "dare");
  const says = [tr(wheelName(slices, wrote, ready)), spicy && ui("spicy"), fate && (zh ? "命运点名" : "fate picks who")];
  if (!spicy && !fate && !onEnd && ready && onOpen) says.push(zh ? "也能大家来写" : "or fill it together");
  const line = says.filter(Boolean).join(" · ");
  return (
    <div className={`wheel-pick ${away ? "is-away" : ""}`}>
      <button type="button" className="game-setup wheel-pick-name" aria-haspopup="dialog" disabled={disabled} onClick={onOpen ?? onKeep}>
        {onOpen ? <SlidersHorizontal aria-hidden="true" /> : <Picture aria-hidden="true" />}
        <span className="game-setup-says">{line}</span>
        <span className="game-setup-change">{onOpen ? (zh ? "换" : "Change") : zh ? "存图" : "Save"}</span>
      </button>
      {onEnd && (
        <button type="button" className="game-setup wheel-end" disabled={disabled} onClick={onEnd}>
          <Flag aria-hidden="true" />
          <span>{zh ? "结束" : "End"}</span>
        </button>
      )}
    </div>
  );
}

/** How long a card's words are (a Latin letter is about half a Chinese character), in three steps: the longest dares in smaller type, so that they fit a small phone and one held sideways. */
export const wordy = (text: string) => {
  const n = Array.from(text).reduce((sum, ch) => sum + (ch > "\u2e7f" ? 1 : 0.5), 0);
  return n > 46 ? 2 : n > 30 ? 1 : 0;
};

/** What the wheel dealt, a truth, a dare, a game, a rule: whose it is, what it says, and the countdown if it names a time. */
export function WheelCard({ kind, who, face, title, text, color, deal, foot }: { kind: "truth" | "dare" | "game" | "rule"; who: string; face: ReactNode; title: string; text: T; color: string; deal: string | number; foot?: ReactNode }) {
  const { tr, lang } = useStore();
  const seconds = durationOf(text);
  return (
    <motion.div
      className="wheel-over wheel-card"
      style={{ "--slice": color } as CSSProperties}
      initial={{ opacity: 0, y: 90, rotateX: -24, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
      exit={{ opacity: 0, y: 40 }}
      transition={{ type: "spring", stiffness: 300, damping: 27 }}
    >
      <p className="wheel-card-head">
        <span className="wheel-card-kind" data-long={wordy(title) > 0 || title.length > 13 || undefined}>
          {title}
        </span>
        <span className="wheel-card-who">
          <span>{who}</span>
          <span aria-hidden="true">{face}</span>
        </span>
      </p>
      <p className="wheel-card-text prompt-text" data-long={wordy(tr(text))}>
        {tr(text)}
      </p>
      {seconds !== null && <DareTimer seconds={seconds} lang={lang} resetKey={deal} />}
      {kind === "dare" && saysNo(text.zh) && <p className="wheel-card-no">{tr(SAY_NO)}</p>}
      {foot}
    </motion.div>
  );
}

/** Who? A panel over the foot of the wheel, with the names in it. */
export function WheelAsk({ title, color, children }: { title: string; color: string; children: ReactNode }) {
  return (
    <motion.div
      className="wheel-over wheel-ask"
      style={{ "--slice": color } as CSSProperties}
      initial={{ opacity: 0, y: 70 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 40 }}
      transition={{ type: "spring", stiffness: 320, damping: 30 }}
    >
      <p className="wheel-ask-title">{title}</p>
      {children}
    </motion.div>
  );
}

/** One line over the foot of the wheel: harder than that, or how it works the first time. */
export function WheelToast({ children }: { children: ReactNode }) {
  return (
    <motion.p className="wheel-toast" role="status" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
      {children}
    </motion.p>
  );
}

export const spinWords = (lang: Lang, name: string | undefined, again: boolean) =>
  lang === "zh" ? { who: name ?? "", say: again ? "再转一次！" : "转！" } : { who: name ?? "", say: again ? "Spin again!" : "Spin!" };
