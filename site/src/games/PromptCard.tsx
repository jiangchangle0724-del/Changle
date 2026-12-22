import { motion, type MotionStyle } from "motion/react";
import { Fragment, type CSSProperties, type ReactNode, type Ref } from "react";
import { CATS, type Cat, type Mode } from "../data/prompts";
import type { Lang, T } from "../i18n";
import { art } from "../lib/art";
import type { PromptsTally } from "../shared/protocol";
import { awardsOf, fillWho, fingersLeft, WHO, type Fingers, type Twist } from "../shared/prompts";
import { usePenaltyText, useStore } from "../store";
import { prop } from "../ui/props";
import "./PromptCard.css";

/*
 * 我从来没有's table, the same on one phone (PromptDecks.tsx), on every phone online
 * (online/games/NetPrompts.tsx) and on the big screen (TvPrompts.tsx): the cards, the 分类 to pick,
 * everyone's fingers and the titles at the end. Every 分类 is a color and a toy of its own, so the
 * whole room knows what's coming before anyone has read a word; 辣 is the black one.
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

/** Chinese words that hang on the one before: no line starts with one (nor with a comma). */
const HANGS = /^(了|的|过|着|地|得|们|吗|呢|吧|[，。！？、；：”’）…]+)$/;
/** And the ones that lead into the next: no line ends with one (nor with an opening quote). */
const LEADS = /^(第|不|没|很|太|最|更|再|又|也|都|就|还|才|被|把|跟|和|在|对|为|给|从|让|替|用|连|只|[“‘（])$/;
/**
 * A Chinese line in pieces that shouldn't be cut in half: at this size a break inside 同学 or 第一个
 * reads as a mistake. (Browsers cut Chinese anywhere; with these and `word-break: keep-all`, between
 * words only. One without a word list for Chinese gets the line whole, and cuts it as before.)
 */
export function words(text: string): string[] {
  if (typeof Intl === "undefined" || !("Segmenter" in Intl)) return [text];
  const out: string[] = [];
  let open = "";
  for (const { segment } of new Intl.Segmenter("zh", { granularity: "word" }).segment(text)) {
    if (LEADS.test(segment)) open += segment;
    else if (out.length && !open && HANGS.test(segment)) out[out.length - 1] += segment;
    else {
      out.push(open + segment);
      open = "";
    }
  }
  if (open) out.push(open);
  return out;
}

const Words = ({ text, lang }: { text: string; lang: Lang }) =>
  lang === "zh"
    ? words(text).map((w, i) => (
        <Fragment key={i}>
          {i > 0 && <wbr />}
          {w}
        </Fragment>
      ))
    : text;

/** A card's line with the named player's name lit up (Chinese spaces a Latin name). */
export function Named({ text, name, lang }: { text: string; name: string; lang: Lang }) {
  const at = text.indexOf(WHO);
  if (at < 0) return <Words text={text} lang={lang} />;
  const before = text.slice(0, at);
  const after = text.slice(at + WHO.length);
  const spaced = lang === "zh" && /^[\x20-\x7e]/.test(name) && /[\x20-\x7e]$/.test(name);
  return (
    <>
      <Words text={before} lang={lang} />
      {spaced && before ? " " : <wbr />}
      <span className="pd-who">{name}</span>
      {spaced && after ? " " : ""}
      <Words text={after} lang={lang} />
    </>
  );
}

export const catName = (cat: Cat, lang: Lang) => {
  const k = CATS.find((x) => x.id === cat);
  return k ? (lang === "zh" ? k.zh : k.en) : "";
};

/** What a card looks like: its 分类, the table's own, the AI's, the deck's cover, or the gold one with the titles. */
export type Look = Cat | "own" | "ai" | "cover" | "titles";
/** The toy standing on each (public/art/v1, docs/ART.md). */
export const TOY: Record<Look, string> = {
  spicy: "fire",
  life: "cozy",
  awk: "fail",
  love: "heart",
  party: "popper",
  abroad: "abroad",
  work: "desk",
  own: "pencil",
  ai: "oracle",
  cover: "prompts",
  titles: "superlatives",
};

/** How big a line prints, from 1 (a word or two) to 5: by how much room it takes, a Latin letter being about half a Chinese one. */
export function sizeOf(text: string) {
  const w = [...text].reduce((n, c) => n + (/[⺀-￯“”…—]/.test(c) ? 1 : 0.5), 0);
  return w <= 4 ? 1 : w <= 8 ? 2 : w <= 13 ? 3 : w <= 19 ? 4 : 5;
}

/** What every card is made of: its color, the light behind its toy, and the toy, which stands out over the top edge. */
export function Stock({ look, toy, toyStyle, children }: { look: Look; toy?: string; toyStyle?: MotionStyle; children: ReactNode }) {
  return (
    <div className={`pd-card is-${look}`}>
      <span className="pd-rays" aria-hidden="true" />
      <motion.img className="pd-toy" style={toyStyle} src={art("hero", toy ?? TOY[look])} alt="" width={640} height={640} decoding="async" draggable={false} />
      {children}
    </div>
  );
}

/** A card to read: the lead line, the line itself as big as it goes, and the other language small under it. */
export function PromptCard({
  mode,
  card,
  lang,
  name = "",
  from = "deck",
  twist = null,
  toyStyle,
  children,
}: {
  mode: Mode;
  card: T & { cat?: Cat };
  lang: Lang;
  /** 点名卡: who it names */
  name?: string;
  from?: "deck" | "own" | "ai";
  twist?: Twist | null;
  toyStyle?: MotionStyle;
  /** laid over it: the stamp */
  children?: ReactNode;
}) {
  const zh = lang === "zh";
  const look: Look = from === "deck" ? (card.cat ?? "life") : from;
  const text = zh ? card.zh : card.en;
  const label = name || (zh ? "TA" : "them");
  const kind = from === "own" ? (zh ? "你们写的" : "Yours") : from === "ai" ? (zh ? "AI 出的" : "From AI") : card.cat ? catName(card.cat, lang) : "";
  return (
    <Stock look={look} toyStyle={toyStyle}>
      <div className="pd-face">
        {kind && <span className="pd-cat">{kind}</span>}
        {twist && <TwistTag mode={mode} twist={twist} lang={lang} />}
        <p className="pd-lead">{leadOf(mode, lang)}</p>
        <p className="pd-text" data-size={sizeOf(text.replace(WHO, label))} lang={zh ? "zh-CN" : "en"}>
          <Named text={text} name={label} lang={lang} />
        </p>
        {/* (what the table wrote is in one language only) */}
        {card.zh !== card.en && (
          <p className="pd-other" lang={zh ? "en" : "zh-CN"}>
            {sayOf(mode, card, zh ? "en" : "zh", name)}
          </p>
        )}
      </div>
      {children}
    </Stock>
  );
}

/** The deck's cover, before the first card: the game's name, and how it goes in a line. */
export function CoverCard({ mode, lang, how, toyStyle }: { mode: Mode; lang: Lang; how?: ReactNode; toyStyle?: MotionStyle }) {
  const zh = lang === "zh";
  const never = mode === "never";
  return (
    <Stock look="cover" toy={never ? "prompts" : "count-1"} toyStyle={toyStyle}>
      <div className={`pd-face is-cover${never ? "" : " is-likely"}`}>
        <p className="pd-title">{never ? (zh ? "我从来没有" : "Never have I ever") : zh ? "谁最有可能" : "Most likely to"}</p>
        <p className="pd-title-2" lang={zh ? "en" : "zh-CN"}>
          {never ? (zh ? "Never Have I Ever" : "我从来没有") : zh ? "Most Likely To" : "谁最有可能"}
        </p>
        {how && <p className="pd-how">{how}</p>}
      </div>
    </Stock>
  );
}

/** 中场战报, and the end of a game of 数手指: the titles so far, on gold. */
export function TitlesCard({ lang, head, people, tally, toyStyle }: { lang: Lang; head: ReactNode; people: { id: string; name: string; color?: string }[]; tally: Record<string, PromptsTally>; toyStyle?: MotionStyle }) {
  return (
    <Stock look="titles" toyStyle={toyStyle}>
      <div className="pd-face is-titles">
        <p className="pd-title">{head}</p>
        <PromptsRecap lang={lang} people={people} tally={tally} />
      </div>
    </Stock>
  );
}

/** 加料卡: the flag over the card's edge, its name and what it changes. */
export function TwistTag({ mode, twist, lang }: { mode: Mode; twist: Twist; lang: Lang }) {
  const pen = usePenaltyText();
  const zh = lang === "zh";
  const never = mode === "never";
  const says: Record<Twist, [string, string]> = {
    double: [zh ? "双倍" : "Double", pen.line({ zh: "喝两口", en: "two sips" }, { zh: "罚两次", en: "twice the penalty" })],
    flip: [
      zh ? "反转" : "Flipped",
      never ? pen.line({ zh: "没做过的喝", en: "whoever hasn't drinks" }, { zh: "没做过的受罚", en: "whoever hasn't pays" }) : zh ? "指最不可能的" : "point at the least likely",
    ],
    pair: [zh ? "连坐" : "Take one with you", pen.line({ zh: "再拉一个人陪喝", en: "pick someone to drink too" }, { zh: "再拉一个人陪罚", en: "pick someone to pay too" })],
  };
  return (
    <p className="pd-twist">
      <em>{says[twist][0]}</em> {says[twist][1]}
    </p>
  );
}

/** The ink stamp on a card that's been paid for. */
export function Stamp({ still, children }: { still: boolean; children: ReactNode }) {
  return (
    <motion.span
      className="pd-stamp"
      aria-hidden="true"
      initial={still ? { opacity: 0, rotate: -13 } : { opacity: 0, scale: 2.6, rotate: -26 }}
      animate={{ opacity: 1, scale: 1, rotate: -13 }}
      transition={{ type: "spring", stiffness: 900, damping: 40, mass: 0.9, opacity: { duration: 0.06 } }}
    >
      {children}
    </motion.span>
  );
}

/** Where a card lies: everything on it is sized by this box. */
export function PromptDeck({ ref, children }: { ref?: Ref<HTMLDivElement>; children: ReactNode }) {
  return (
    <div ref={ref} className="pd-deck side-picture">
      <span className="pd-base" aria-hidden="true" />
      {children}
    </div>
  );
}

/**
 * 分类: a little toy each, in the color of its cards, 辣 first. The last one on can't go off. A phone
 * that can't change them (online, everyone but the host) sees which are on. `onWrite`: the eighth
 * tile, the table's own cards (`own`: how many so far).
 */
export function CatTiles({ packs, onToggle, disabled = false, own = 0, onWrite }: { packs: readonly Cat[]; onToggle: (c: Cat) => void; disabled?: boolean; own?: number; onWrite?: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className="pd-cats" role="group" aria-label={zh ? "分类" : "Categories"}>
      {CATS.map((k) => {
        const on = packs.includes(k.id);
        return (
          <button
            key={k.id}
            type="button"
            className={`pd-pick is-${k.id}`}
            aria-pressed={on}
            disabled={disabled}
            onClick={() => {
              if (!(on && packs.length === 1)) onToggle(k.id);
            }}
          >
            <img src={art("thumb", TOY[k.id])} alt="" width={288} height={288} loading="lazy" decoding="async" draggable={false} />
            <span>{zh ? k.zh : k.en}</span>
          </button>
        );
      })}
      {onWrite && (
        <button type="button" className="pd-pick is-write" onClick={onWrite}>
          <img src={art("thumb", TOY.own)} alt="" width={288} height={288} loading="lazy" decoding="async" draggable={false} />
          <span>{zh ? "自己出题" : "Write your own"}</span>
          {own > 0 && <em className="tabular">{own}</em>}
        </button>
      )}
    </div>
  );
}

/** The chosen 分类 with `c` turned on or off, in the order they're shown in. */
export const toggled = (packs: readonly Cat[], c: Cat): Cat[] => CATS.map((k) => k.id).filter((id) => (id === c ? !packs.includes(c) : packs.includes(id)));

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
export function OutLine({ names, fingers, lang }: { names: string[]; fingers: Fingers; lang: Lang }) {
  const zh = lang === "zh";
  return (
    <div className="pd-out" role="status">
      <p className="pd-out-kicker">{zh ? `${fingers} 根手指都弯下去了` : `All ${fingers} fingers down`}</p>
      <p className="pd-out-who">{zh ? `${names.join("、")} 输了` : `${names.join(", ")} ${names.length > 1 ? "are" : "is"} out`}</p>
    </div>
  );
}

/** 这局小结 (the game's recap, and the gold card): only what happened, ties name everyone tied. */
export function PromptsRecap({ lang, people, tally }: { lang: Lang; people: { id: string; name: string; color?: string }[]; tally: Record<string, PromptsTally> }) {
  const zh = lang === "zh";
  const awards = awardsOf(
    people.map((p) => p.id),
    tally,
  );
  const of = (id: string) => people.find((p) => p.id === id);
  if (!awards.length) return <p className="pd-recap-empty">{zh ? "还没玩几张，玩一会儿再来看。" : "Not much to tell yet. Play a few cards."}</p>;
  return (
    <ul className="pd-recap" aria-label={zh ? "这局的称号" : "This game's titles"}>
      {awards.map((a, i) => (
        <li key={a.key} style={{ "--i": i } as CSSProperties}>
          <span className="pd-recap-title">{zh ? a.zh : a.en}</span>
          <span className="pd-recap-who">
            {a.who.map((id) => of(id)?.name ?? "").join(zh ? "、" : ", ")}
          </span>
          <span className="pd-recap-n tabular">{zh ? `${a.n} 次` : `×${a.n}`}</span>
        </li>
      ))}
    </ul>
  );
}
