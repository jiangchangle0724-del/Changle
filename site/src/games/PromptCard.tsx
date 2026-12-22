import { Flame, Hand, Pointer } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { CATS, type Cat, type Mode } from "../data/prompts";
import type { Lang, T } from "../i18n";
import type { PromptsTally } from "../shared/protocol";
import { awardsOf, FINGERS, fillWho, fingersLeft, WHO, type Fingers } from "../shared/prompts";
import { useStore } from "../store";
import { prop } from "../ui/props";
import "./PromptCard.css";

/*
 * 我从来没有's table, the same on one phone (PromptDecks.tsx) and every phone online
 * (online/games/NetPrompts.tsx): the deck, its cards, the 分类 chips, the 数手指 switch, everyone's
 * fingers, the game-over line and the titles at the end.
 */

/** The line a card reads on from. */
export function leadOf(mode: Mode, lang: Lang) {
  if (mode === "never") return lang === "zh" ? "我曾经……" : "Never have I ever…";
  return lang === "zh" ? "在座谁最有可能……" : "Who's most likely to…";
}

/** The whole card as said out loud, in `lang`, with the named player's name in a 点名卡. */
export function sayOf(mode: Mode, card: T, lang: Lang, name = "") {
  const text = fillWho(lang === "zh" ? card.zh : card.en, name || (lang === "zh" ? "TA" : "them"), lang);
  if (mode === "never") return lang === "zh" ? `我曾经${text}` : `Never have I ever ${text}`;
  return lang === "zh" ? `在座谁最有可能${text}` : `Who's most likely to ${text}`;
}

/** A card's line with the named player's name lit up (Chinese spaces a Latin name). */
function Named({ text, name, lang }: { text: string; name: string; lang: Lang }) {
  const at = text.indexOf(WHO);
  if (at < 0) return <>{text}</>;
  const before = text.slice(0, at);
  const after = text.slice(at + WHO.length);
  const spaced = lang === "zh" && /^[\x20-\x7e]/.test(name) && /[\x20-\x7e]$/.test(name);
  return (
    <>
      {before}
      {spaced && before ? " " : ""}
      <span className="pd-who">{name}</span>
      {spaced && after ? " " : ""}
      {after}
    </>
  );
}

/** The glove on a card's back: all five up for 我从来没有, one pointing for 谁最有可能. */
function Emblem({ mode }: { mode: Mode }) {
  return <img className={`pd-emblem is-${mode}`} src={prop(mode === "never" ? "hand-5" : "hand-1")} alt="" width={288} height={288} draggable={false} />;
}

const pipOf = (mode: Mode, spicy: boolean) => (spicy ? Flame : mode === "never" ? Hand : Pointer);
export const catName = (cat: Cat, lang: Lang) => {
  const k = CATS.find((x) => x.id === cat);
  return k ? (lang === "zh" ? k.zh : k.en) : "";
};

/** A short card reads bigger. */
const isShort = (text: string, lang: Lang) => (lang === "zh" ? [...text].length <= 9 : text.length <= 26);

/**
 * The deck on the table: the cards still under the top one (fewer as it runs out; red backs when 辣
 * is in the mix) and, on top, `children`: a card face up, or the deck face down.
 */
export function PromptDeck({ spicy, left, compact = false, children }: { spicy: boolean; left: number; compact?: boolean; children: ReactNode }) {
  const under = Math.min(2, Math.max(0, left));
  return (
    <div className={`pd-deck side-picture${spicy ? " is-spicy" : ""}${compact ? " is-compact" : ""}`}>
      {under > 1 && <span className="pd-back pd-under is-2" aria-hidden="true" />}
      {under > 0 && <span className="pd-back pd-under" aria-hidden="true" />}
      {children}
    </div>
  );
}

/**
 * The card face up, its 分类 in the corner (辣 prints in Stop Red). It turns over when it arrives
 * (`turn`); with reduced motion it fades in.
 */
export function PromptCard({ mode, card, lang, name = "", turn = true }: { mode: Mode; card: T & { cat?: Cat }; lang: Lang; name?: string; turn?: boolean }) {
  const zh = lang === "zh";
  const spicy = card.cat === "spicy";
  const Pip = pipOf(mode, spicy);
  const text = zh ? card.zh : card.en;
  return (
    <div className={`pd-card${spicy ? " is-spicy" : ""}`}>
      <div className={`pd-turn${turn ? " is-new" : ""}`}>
        <div className="pd-face">
          <Pip className="pd-pip" aria-hidden="true" />
          {card.cat && <span className="pd-cat">{catName(card.cat, lang)}</span>}
          <p className="pd-lead">{leadOf(mode, lang)}</p>
          <p className={`pd-text${isShort(text, lang) ? " is-short" : ""}`} lang={zh ? "zh-CN" : "en"}>
            <Named text={text} name={name || (zh ? "TA" : "them")} lang={lang} />
          </p>
          <p className="pd-other" lang={zh ? "en" : "zh-CN"}>
            {sayOf(mode, card, zh ? "en" : "zh", name)}
          </p>
          <Pip className="pd-pip is-end" aria-hidden="true" />
        </div>
        <div className="pd-back pd-back-face" aria-hidden="true">
          <Emblem mode={mode} />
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
export function PromptBack({ mode, hint, onDraw }: { mode: Mode; hint: string; onDraw?: () => void }) {
  return (
    <div className={`pd-back pd-down${onDraw ? " is-tap" : ""}`} onClick={onDraw}>
      <Emblem mode={mode} />
      <span className="pd-down-hint" aria-hidden={onDraw ? true : undefined}>
        {hint}
      </span>
    </div>
  );
}

/**
 * 分类: one chip each, 辣 first. With `strip` they stay on one line and scroll sideways (while a
 * card is up, so it keeps the room); otherwise they wrap. The last chip on can't go off.
 */
export function CatChips({ packs, onToggle, disabled = false, strip = false }: { packs: readonly Cat[]; onToggle: (c: Cat) => void; disabled?: boolean; strip?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className={`pd-cats${strip ? " is-strip" : ""}`} role="group" aria-label={zh ? "分类" : "Categories"}>
      {CATS.map((k) => {
        const on = packs.includes(k.id);
        return (
          <button
            key={k.id}
            type="button"
            className={`pd-chip${k.id === "spicy" ? " is-spicy" : ""}`}
            aria-pressed={on}
            disabled={disabled}
            onClick={() => {
              if (!(on && packs.length === 1)) onToggle(k.id);
            }}
          >
            {k.id === "spicy" && <Flame aria-hidden="true" />}
            {zh ? k.zh : k.en}
          </button>
        );
      })}
    </div>
  );
}

/** The chosen 分类 with `c` turned on or off, in the chips' order. */
export const toggled = (packs: readonly Cat[], c: Cat): Cat[] => CATS.map((k) => k.id).filter((id) => (id === c ? !packs.includes(c) : packs.includes(id)));

/** 数手指. */
export function FingersSwitch({ fingers, onFingers }: { fingers: Fingers; onFingers: (f: Fingers) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const label = zh ? "数手指" : "Fingers";
  return (
    <div className="pd-settings">
      <span className="pd-set">
        <span className="hint">{label}</span>
        <span className="lang-tab heat-tab" role="group" aria-label={label}>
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

/**
 * 数手指: everyone's glove with as many fingers up as they have left (two gloves while there are more
 * than five). One folds as its owner is caught (`hot`).
 */
export function Hands({ people, fingers, lost, lang, hot = [] }: { people: { id: string; name: string; color?: string }[]; fingers: number; lost: Record<string, number>; lang: Lang; hot?: string[] }) {
  const zh = lang === "zh";
  return (
    <ul className="pd-hands" aria-label={zh ? "每人还剩几根手指" : "Fingers still up"}>
      {people.map((p) => {
        const n = fingersLeft(fingers, lost, p.id);
        return (
          <li key={p.id} className={`pd-hand${n === 0 ? " is-out" : n === 1 ? " is-last" : ""}${hot.includes(p.id) ? " is-hot" : ""}`} style={p.color ? ({ "--who": p.color } as CSSProperties) : undefined}>
            <span key={n} className="pd-gloves" aria-hidden="true">
              {fingers > 5 && <img src={prop(`hand-${Math.max(0, n - 5)}`)} alt="" width={288} height={288} />}
              <img src={prop(`hand-${Math.min(5, n)}`)} alt="" width={288} height={288} />
            </span>
            <span className="pd-hand-line">
              <span className="pd-hand-name">{p.name}</span>
              <span className="pd-hand-n tabular">
                {n}
                <span className="ui-visually-hidden">{zh ? " 根" : n === 1 ? " finger" : " fingers"}</span>
              </span>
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
      {awards.map((a, i) => (
        <li key={a.key} style={{ "--i": i } as CSSProperties}>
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
