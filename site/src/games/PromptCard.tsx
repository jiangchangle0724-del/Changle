import { Flame, Hand, Pointer } from "lucide-react";
import type { ReactNode } from "react";
import type { Heat, Mode } from "../data/prompts";
import type { Lang, T } from "../i18n";
import type { PromptsTally } from "../shared/protocol";
import { awardsOf, FINGERS, fingersLeft, type Fingers } from "../shared/prompts";
import { useStore } from "../store";
import "./PromptCard.css";

/*
 * 我从来没有's table, the same on one phone (PromptDecks.tsx) and every phone online
 * (online/games/NetPrompts.tsx): the deck, its cards, the 尺度 and 数手指 switches, everyone's
 * fingers, the game-over line and the titles at the end.
 */

/** The line a card reads on from. */
export function leadOf(mode: Mode, lang: Lang) {
  if (mode === "never") return lang === "zh" ? "我曾经……" : "Never have I ever…";
  return lang === "zh" ? "在座谁最有可能……" : "Who's most likely to…";
}

/** The whole card as said out loud, in `lang`. */
export function sayOf(mode: Mode, card: T, lang: Lang) {
  if (mode === "never") return lang === "zh" ? `我曾经${card.zh}` : `Never have I ever ${card.en}`;
  return lang === "zh" ? `在座谁最有可能${card.zh}` : `Who's most likely to ${card.en}`;
}

const pipOf = (mode: Mode, heat: Heat) => (heat === 2 ? Flame : mode === "never" ? Hand : Pointer);

/** A short card reads bigger. */
const isShort = (text: string, lang: Lang) => (lang === "zh" ? [...text].length <= 9 : text.length <= 26);

/**
 * The deck on the table: the cards still under the top one (fewer as it runs out) and, on top,
 * `children`: a card face up, or the deck face down.
 */
export function PromptDeck({ heat, left, compact = false, children }: { heat: Heat; left: number; compact?: boolean; children: ReactNode }) {
  const under = Math.min(2, Math.max(0, left));
  return (
    <div className={`pd-deck${heat === 2 ? " is-spicy" : ""}${compact ? " is-compact" : ""}`}>
      {under > 1 && <span className="pd-back pd-under is-2" aria-hidden="true" />}
      {under > 0 && <span className="pd-back pd-under" aria-hidden="true" />}
      {children}
    </div>
  );
}

/** The card face up. It turns over when it arrives (`turn`); with reduced motion it fades in. */
export function PromptCard({ mode, heat, card, lang, turn = true }: { mode: Mode; heat: Heat; card: T; lang: Lang; turn?: boolean }) {
  const zh = lang === "zh";
  const Pip = pipOf(mode, heat);
  const text = zh ? card.zh : card.en;
  return (
    <div className="pd-card">
      <div className={`pd-turn${turn ? " is-new" : ""}`}>
        <div className="pd-face">
          <Pip className="pd-pip" aria-hidden="true" />
          <p className="pd-lead">{leadOf(mode, lang)}</p>
          <p className={`pd-text${isShort(text, lang) ? " is-short" : ""}`} lang={zh ? "zh-CN" : "en"}>
            {text}
          </p>
          <p className="pd-other" lang={zh ? "en" : "zh-CN"}>
            {sayOf(mode, card, zh ? "en" : "zh")}
          </p>
          <Pip className="pd-pip is-end" aria-hidden="true" />
        </div>
        <div className="pd-back pd-back-face" aria-hidden="true">
          <span className="pd-emblem">
            <Pip />
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * The deck face down, before the first card. With `onDraw` a tap on it draws, the same as the 抽一张
 * button under it, which is the one a screen reader or a keyboard uses (so the deck stays out of
 * their way).
 */
export function PromptBack({ mode, heat, hint, onDraw }: { mode: Mode; heat: Heat; hint: string; onDraw?: () => void }) {
  const Pip = pipOf(mode, heat);
  return (
    <div className={`pd-back pd-down${onDraw ? " is-tap" : ""}`} onClick={onDraw}>
      <span className="pd-emblem" aria-hidden="true">
        <Pip />
      </span>
      <span className="pd-down-hint" aria-hidden={onDraw ? true : undefined}>
        {hint}
      </span>
    </div>
  );
}

/** 尺度 and 数手指. */
export function DeckSettings({ heat, fingers, onHeat, onFingers }: { heat: Heat; fingers: Fingers; onHeat: (h: Heat) => void; onFingers: (f: Fingers) => void }) {
  const { ui, lang } = useStore();
  const zh = lang === "zh";
  const fingersLabel = zh ? "数手指" : "Fingers";
  return (
    <div className="pd-settings">
      <span className="pd-set">
        <span className="hint">{ui("heat")}</span>
        <span className="lang-tab heat-tab" role="group" aria-label={ui("heat")}>
          <button type="button" aria-pressed={heat === 1} onClick={() => onHeat(1)}>
            {ui("mild")}
          </button>
          <button type="button" aria-pressed={heat === 2} onClick={() => onHeat(2)} className="heat-spicy">
            {ui("spicy")}
          </button>
        </span>
      </span>
      <span className="pd-set">
        <span className="hint">{fingersLabel}</span>
        <span className="lang-tab heat-tab" role="group" aria-label={fingersLabel}>
          {FINGERS.map((f) => (
            <button key={f} type="button" aria-pressed={fingers === f} onClick={() => onFingers(f)}>
              {f === 0 ? (zh ? "不数" : "Off") : f}
            </button>
          ))}
        </span>
      </span>
    </div>
  );
}

/** Everyone's fingers still up. `hot`: who just folded one. */
export function Hands({ people, fingers, lost, lang, hot = [] }: { people: { id: string; name: string }[]; fingers: number; lost: Record<string, number>; lang: Lang; hot?: string[] }) {
  const zh = lang === "zh";
  return (
    <ul className="pd-hands" aria-label={zh ? "每人还剩几根手指" : "Fingers still up"}>
      {people.map((p) => {
        const n = fingersLeft(fingers, lost, p.id);
        return (
          <li key={p.id} className={`pd-hand${n === 0 ? " is-out" : n === 1 ? " is-last" : ""}${hot.includes(p.id) ? " is-hot" : ""}`}>
            <span className="pd-hand-name">{p.name}</span>
            <span key={n} className="pd-hand-n tabular">
              <Hand aria-hidden="true" />
              {n}
              <span className="ui-visually-hidden">{zh ? " 根" : n === 1 ? " finger" : " fingers"}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Who just folded their last finger: this game is over. */
export function OutLine({ names, fingers, lang }: { names: string[]; fingers: number; lang: Lang }) {
  const zh = lang === "zh";
  return (
    <div className="pd-out" role="status">
      <p className="pd-out-kicker">{zh ? `${fingers} 根手指都弯下去了` : `All ${fingers} fingers down`}</p>
      <p className="pd-out-who">{zh ? `${names.join("、")} 输了` : `${names.join(", ")} ${names.length > 1 ? "are" : "is"} out`}</p>
    </div>
  );
}

/** 这局小结 (the game's recap): only what happened, ties name everyone tied. */
export function PromptsRecap({ lang, people, tally }: { lang: Lang; people: { id: string; name: string }[]; tally: Record<string, PromptsTally> }) {
  const zh = lang === "zh";
  const awards = awardsOf(
    people.map((p) => p.id),
    tally,
  );
  const name = (id: string) => people.find((p) => p.id === id)?.name ?? "";
  if (!awards.length) return <p className="pd-recap-empty">{zh ? "还没玩几张，玩一会儿再来看。" : "Not much to tell yet. Play a few cards."}</p>;
  return (
    <ul className="pd-recap" aria-label={zh ? "这局的称号" : "This game's titles"}>
      {awards.map((a) => (
        <li key={a.key}>
          <span className="pd-recap-title">{zh ? a.zh : a.en}</span>
          <span className="pd-recap-who">
            {a.who.map(name).join(zh ? "、" : ", ")}
            <span className="pd-recap-n tabular">{zh ? ` ${a.n} 次` : ` ×${a.n}`}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
