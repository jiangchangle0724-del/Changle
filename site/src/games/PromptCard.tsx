import { motion, type MotionStyle } from "motion/react";
import { Fragment, type CSSProperties, type ReactNode, type Ref } from "react";
import { CATS, deedIn, FAMILY, FESTS, HOT, isFamily, leadIn, type Cat, type Fest, type Mode, type Way } from "../data/prompts";
import type { Lang, T } from "../i18n";
import { art } from "../lib/art";
import { Tick } from "../lib/tick";
import type { PromptsTally } from "../shared/protocol";
import { awardsOf, fillWho, WHO, type Twist } from "../shared/prompts";
import { useStore } from "../store";
import { PromptSay } from "./PromptSay";
import { TwistTag } from "./PromptTwist";
import { Toggle } from "./Setup";
import "./PromptCard.css";

/*
 * 我从来没有's table, the same on one phone (PromptDecks.tsx), on every phone online
 * (online/games/NetPrompts.tsx) and on the big screen (TvPrompts.tsx): the cards, the 分类 to pick
 * and the titles at the end. Every 分类 is a color and a toy of its own, so the
 * whole room knows what's coming before anyone has read a word; 辣 is the black one, 特辣 the deep red one.
 */

/** What a card reads on from (`season`: one of 限定's). */
const lead = (mode: Way, lang: Lang, season?: Fest) => (mode === "who" ? deedIn(season) : leadIn(mode, season))[lang];
export const leadOf = (mode: Way, lang: Lang, season?: Fest) => `${lead(mode, lang, season)}${lang === "zh" ? "……" : "…"}`;

/** The whole card as said out loud, in `lang`, with the named player's name in a 点名卡. */
export function sayOf(mode: Way, card: T & { season?: Fest }, lang: Lang, name = "") {
  const text = fillWho(lang === "zh" ? card.zh : card.en, name || (lang === "zh" ? "TA" : "them"), lang);
  return `${lead(mode, lang, card.season)}${lang === "zh" ? "" : " "}${text}`;
}

/** Chinese words that hang on the one before: no line starts with one (nor with a comma). */
const HANGS = /^(了|的|过|着|地|得|们|吗|呢|吧|[，。！？、；：”’）…]+)$/;
/** And the ones that lead into the next: no line ends with one (nor with an opening quote, nor a number without what it counts: 一逛, 两小时). */
const LEADS = /^(第[一二三四五六七八九十]*|不|没|很|太|最|更|再|又|也|都|就|还|才|被|把|跟|和|在|对|为|给|从|让|替|用|连|只|[一两三四五六七八九十几半]|[“‘（])$/;
/** (opening the word list takes longer than looking anything up in it) */
let cutter: Intl.Segmenter | undefined;
/**
 * A Chinese line in pieces that shouldn't be cut in half: at this size a break inside 同学 or 第一个
 * reads as a mistake. (Browsers cut Chinese anywhere; with these and `word-break: keep-all`, between
 * words only. One without a word list for Chinese gets the line whole, and cuts it as before.)
 */
export function words(text: string): string[] {
  if (typeof Intl === "undefined" || !("Segmenter" in Intl)) return [text];
  cutter ??= new Intl.Segmenter("zh", { granularity: "word" });
  const out: string[] = [];
  let open = "";
  for (const { segment } of cutter.segment(text)) {
    if (LEADS.test(segment)) open += segment;
    // (刚认识的人: the one word 的 leads to stays with it)
    else if (out.length && !open && (HANGS.test(segment) || (segment.length === 1 && out[out.length - 1].endsWith("的")))) out[out.length - 1] += segment;
    else {
      out.push(open + segment);
      open = "";
    }
  }
  if (open) out.push(open);
  return out;
}

/**
 * The same with a named player in it. The name never breaks, and neither the one character that leads
 * into it (跟, 被, 帮) nor what hangs on it (的, 了) is left alone on a line.
 */
function pieces(text: string, lang: Lang): string[] {
  if (lang !== "zh") return text.split(" ");
  const at = text.indexOf(WHO);
  if (at < 0) return words(text);
  const before = words(text.slice(0, at)).filter(Boolean);
  const after = words(text.slice(at + WHO.length)).filter(Boolean);
  const lead = before.length && before[before.length - 1].length === 1 ? before.pop() : "";
  const hang = after.length && HANGS.test(after[0]) ? after.shift() : "";
  return [...before, `${lead}${WHO}${hang}`, ...after];
}

/** A card's line with the named player's name lit up (Chinese spaces a Latin name). */
export function Named({ text, name, lang }: { text: string; name: string; lang: Lang }) {
  const spaced = lang === "zh" && /^[\x20-\x7e]/.test(name) && /[\x20-\x7e]$/.test(name);
  const list = pieces(text, lang);
  return (
    <>
      {list.map((piece, i) => {
        const [lead, hang] = piece.split(WHO);
        const beside = hang === undefined ? list[i - 1]?.endsWith(WHO) : !lead;
        return (
          <Fragment key={i}>
            {i > 0 && (lang !== "zh" || (spaced && beside) ? " " : <wbr />)}
            {hang === undefined ? (
              piece
            ) : (
              <>
                {lead}
                {spaced && lead && "\u00a0"}
                <span className="pd-who">{name}</span>
                {spaced && hang && "\u00a0"}
                {hang}
              </>
            )}
          </Fragment>
        );
      })}
    </>
  );
}

export const catName = (cat: Cat, lang: Lang) => {
  const k = [...CATS, ...FAMILY].find((x) => x.id === cat);
  return k ? (lang === "zh" ? k.zh : k.en) : "";
};

/** What a card looks like: its 分类, 限定's, the table's own, the AI's, the deck's cover, the gold one with the titles, 全家版's stage, or whoever did it with a bag over their head (谁干的). */
export type Look = Cat | Fest | "own" | "ai" | "cover" | "titles" | "show" | "who";
/** The toy standing on each (public/art/v1, docs/ART.md). */
export const TOY: Record<Look, string> = {
  spicy: "fire",
  extreme: "imp",
  life: "cozy",
  awk: "fail",
  love: "heart",
  party: "popper",
  abroad: "abroad",
  work: "desk",
  home: "family",
  kid: "rocket",
  feast: "gift",
  out: "trip",
  school: "desk",
  nye: "nye",
  cny: "cny",
  own: "pencil",
  ai: "oracle",
  cover: "prompts",
  titles: "superlatives",
  show: "star",
  who: "bag-left",
};

/** How much room a line takes, in Chinese characters (a Latin letter is about half of one). */
const wide = (text: string) => [...text].reduce((n, c) => n + (/[⺀-￯“”…—]/.test(c) ? 1 : 0.55), 0);
/** And a name, letter by letter: it stays whole, and it can be all capitals, or an emoji. */
const nameWide = (name: string) =>
  [...name].reduce((n, c) => n + (c > "\uffff" ? 1.25 : /[⺀-￯MW@…]/.test(c) ? 1 : /[mw]/.test(c) ? 0.9 : /[A-Z0-9]/.test(c) ? 0.7 : /[fijltI' .]/.test(c) ? 0.4 : 0.58), 0);
/** Their name on the card. A very long one is cut, or the words have no room (it's whole in the other language's line). */
export function onCard(name: string) {
  if (nameWide(name) <= 9) return name;
  // (letters as they're seen: a flag or a family isn't cut in half)
  const letters = "Segmenter" in Intl ? Array.from(new Intl.Segmenter().segment(name), (s) => s.segment) : [...name];
  while (nameWide(letters.join("")) > 8) letters.pop();
  return `${letters.join("").trim()}…`;
}
/** A line with the named player in it. */
const wideOf = (text: string, name: string) => (text.includes(WHO) ? wide(text.replace(WHO, "")) + nameWide(name) : wide(text));
/** The same as printed: the name stands in a box of its own, and a Latin one between two spaces. */
const roomOf = (text: string, name: string) => wideOf(text, name) + (!text.includes(WHO) ? 0 : /^[\x20-\x7e]*$/.test(name) ? 0.8 : 0.4);
/** How big a line prints, from 1 (a word or two) to 5. */
export function sizeOf(text: string, name = "") {
  const w = wideOf(text, name);
  return w <= 4 ? 1 : w <= 8 ? 2 : w <= 13 ? 3 : w <= 19 ? 4 : 5;
}
/** What a line of two halves holds at each size, printed a little smaller than usual at the most; and on the big screen, whose cards are wide. */
const HALF = [0, 5, 8, 10.4, 13, 15];
const FAR = 16;
/**
 * A Chinese line of two halves (把快递藏起来，怕家里人说我又乱买) breaks at its comma, as it's said, and
 * prints small enough that the longer half stays whole (`w`: how wide that is). Null when it isn't one,
 * or a half is too long for that (`most`).
 */
function halves(text: string, name = "", most = HALF[sizeOf(text, name)]): { a: string; b: string; w: number } | null {
  const at = text.indexOf("，");
  if (at < 2 || at !== text.lastIndexOf("，") || text.length - at < 4) return null;
  const [a, b] = [text.slice(0, at + 1), text.slice(at + 1)];
  const w = Math.max(roomOf(a, name), roomOf(b, name));
  return w <= most ? { a, b, w } : null;
}
/** What a tall card's line holds at the three biggest sizes, printed a little smaller than usual at the most. */
const HOLDS = [0, 4, 6.2, 8.2];
/**
 * How big a line prints (`size`), and how wide what mustn't break is (`w`; null: nothing to keep to).
 * A short Chinese line stands on one line (酒后表白), a middling one on two (成为最年轻的 / 经理): `w` is how
 * wide that is at its best, for a tall card to print it that small and no smaller. Any other line runs as
 * it likes, with the named player's name whole on one line.
 */
function snug(text: string, name: string, lang: Lang): { size: number; w: number | null } {
  const size = sizeOf(text, name);
  const list = pieces(text, lang);
  const held = list.find((p) => p.includes(WHO));
  const whole = held ? roomOf(held, name) : null;
  // (English with a long name in it: a size down too, or it stands alone on the second of three lines)
  if (lang !== "zh") return { size: size === 3 && held && nameWide(name) > 4.5 ? 4 : size, w: whole };
  if (size > 3) return { size, w: whole };
  const parts = list.map((p) => roomOf(p, name));
  const sum = (from: number, to: number) => parts.slice(from, to).reduce((n, w) => n + w, 0);
  const w = size === 1 || parts.length < 2 ? sum(0, parts.length) : Math.min(...parts.slice(1).map((_, i) => Math.max(sum(0, i + 1), sum(i + 1, parts.length))));
  if (w <= HOLDS[size]) return { size, w };
  // (three lines with a name in its box between them: a size down, or a small card has no room)
  return { size: whole ? size + 1 : size, w: whole };
}

/** What every card is made of: its color, the light behind its toy, and the toy, which stands out over the top edge (`figure`: somebody instead of a picture). */
export function Stock({ look, toy, figure, toyStyle, children }: { look: Look; toy?: string; figure?: ReactNode; toyStyle?: MotionStyle; children: ReactNode }) {
  return (
    <div className={`pd-card is-${look}`}>
      <span className="pd-rays" aria-hidden="true" />
      {figure ? (
        <motion.span className="pd-toy" style={toyStyle} aria-hidden="true">
          {figure}
        </motion.span>
      ) : (
        <motion.img className="pd-toy" style={toyStyle} src={art("hero", toy ?? TOY[look])} alt="" width={640} height={640} decoding="async" draggable={false} />
      )}
      {children}
    </div>
  );
}

/** The line itself, as big as it goes (`name`: the player it names). */
export function Line({ text, name, lang }: { text: string; name: string; lang: Lang }) {
  const zh = lang === "zh";
  const two = zh ? halves(text, name) : null;
  // (halves too long for a phone still go on a line each on the big screen)
  const far = zh && !two ? halves(text, name, FAR) : null;
  const cut = two ?? far;
  const { size, w } = two ? { size: sizeOf(text, name), w: two.w } : snug(text, name, lang);
  return (
    <p className="pd-text" data-size={size} style={{ ...(w && { "--w": w }), ...(far && { "--far": far.w }) } as CSSProperties} lang={zh ? "zh-CN" : "en"}>
      {cut ? (
        <>
          <Named text={cut.a} name={name} lang={lang} />
          {far && <wbr />}
          <br className={far ? "pd-far" : undefined} />
          <Named text={cut.b} name={name} lang={lang} />
        </>
      ) : (
        <Named text={text} name={name} lang={lang} />
      )}
    </p>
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
  mode: Way;
  card: T & { cat?: Cat; season?: Fest };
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
  // (限定 has a look of its own, but not for its 辣 ones: a room should see those coming. On a family table they're among 过节's)
  const fest = from === "deck" ? card.season : undefined;
  const look: Look = from !== "deck" ? from : fest && card.cat === "party" ? fest : (card.cat ?? "life");
  const label = onCard(name || (zh ? "TA" : "them"));
  const cat = card.cat ? catName(card.cat, lang) : "";
  const kind = from === "own" ? (zh ? "你们写的" : "Yours") : from === "ai" ? (zh ? "AI 出的" : "From AI") : !fest ? cat : card.cat && HOT.includes(card.cat) ? `${FESTS[fest].short[lang]} · ${cat}` : FESTS[fest].name[lang];
  return (
    <Stock look={look} toyStyle={toyStyle}>
      <div className="pd-face">
        {kind && <span className="pd-cat">{kind}</span>}
        {twist && mode !== "who" && <TwistTag mode={mode} twist={twist} lang={lang} />}
        <p className="pd-lead">{leadOf(mode, lang, fest)}</p>
        <Line text={zh ? card.zh : card.en} name={label} lang={lang} />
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

/** What a cover says in its corner, when there's something to say: 全家版, and whose nights these are. */
export function CoverTag({ lang, family, fest }: { lang: Lang; family: boolean; fest?: Fest | null }) {
  const says = [family && (lang === "zh" ? "全家版" : "Family"), fest && FESTS[fest][family ? "short" : "name"][lang]].filter(Boolean);
  return says.length > 0 && <span className="pd-cat">{says.join(" · ")}</span>;
}

/** The deck's cover, before the first card: the game's name, and how it goes in a line (`family`: 全家版; `fest`: 限定's cards are in the deck tonight). */
export function CoverCard({ mode, lang, how, family = false, fest = null, toyStyle }: { mode: Mode; lang: Lang; how?: ReactNode; family?: boolean; fest?: Fest | null; toyStyle?: MotionStyle }) {
  const zh = lang === "zh";
  const never = mode === "never";
  return (
    <Stock look="cover" toy={never ? "prompts" : "count-1"} toyStyle={toyStyle}>
      <div className={`pd-face is-cover${never ? "" : " is-likely"}`}>
        <CoverTag lang={lang} family={family} fest={fest} />
        <p className="pd-title">{never ? (zh ? "我从来没有" : "Never have I ever") : zh ? "谁最有可能" : "Most likely to"}</p>
        <p className="pd-title-2" lang={zh ? "en" : "zh-CN"}>
          {never ? (zh ? "Never Have I Ever" : "我从来没有") : zh ? "Most Likely To" : "谁最有可能"}
        </p>
        {how && (
          <p className="pd-how">
            <PromptSay lang={lang}>{how}</PromptSay>
          </p>
        )}
      </div>
    </Stock>
  );
}

/** 小节目 (全家版): the lights go down, and whoever has no fingers left is on stage with a little act to do. */
export function ShowCard({ lang, who, act, toyStyle }: { lang: Lang; who: string; act: T; toyStyle?: MotionStyle }) {
  const zh = lang === "zh";
  return (
    <Stock look="show" toyStyle={toyStyle}>
      <div className="pd-face">
        <span className="pd-cat">{zh ? "小节目" : "Showtime"}</span>
        <p className="pd-lead">{fillWho(zh ? `有请${WHO}` : `Please welcome ${WHO}`, who, lang)}</p>
        <Line text={act[lang]} name="" lang={lang} />
        {/* (a penalty the table wrote is in one language only) */}
        {act.zh !== act.en && (
          <p className="pd-other" lang={zh ? "en" : "zh-CN"}>
            {act[zh ? "en" : "zh"]}
          </p>
        )}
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

/** The ink stamp on a card that's been paid for. (A Chinese ！ is half empty: that half goes, or the word sits off center.) */
export function Stamp({ still, children }: { still: boolean; children: string }) {
  const bang = children.endsWith("！");
  return (
    <motion.span
      className="pd-stamp"
      aria-hidden="true"
      initial={still ? { opacity: 0, rotate: -13 } : { opacity: 0, scale: 2.6, rotate: -26 }}
      animate={{ opacity: 1, scale: 1, rotate: -13 }}
      transition={{ type: "spring", stiffness: 900, damping: 40, mass: 0.9, opacity: { duration: 0.06 } }}
    >
      {bang ? children.slice(0, -1) : children}
      {bang && <span className="pd-bang">！</span>}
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
 * 分类: a little toy each, in the color of its cards, 辣 and 特辣 first. The last one on can't go off. A phone
 * that can't change them (online, everyone but the host) sees which are on. `onWrite`: the last
 * tile, the table's own cards (`own`: how many so far). A family table picks among its own.
 */
export function CatTiles({ packs, onToggle, disabled = false, own = 0, onWrite }: { packs: readonly Cat[]; onToggle: (c: Cat) => void; disabled?: boolean; own?: number; onWrite?: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const family = isFamily(packs);
  return (
    <div className={`pd-cats${family ? " is-family" : ""}`} role="group" aria-label={zh ? "分类" : "Categories"}>
      {(family ? FAMILY : CATS).map((k) => {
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
            <img src={art("thumb", TOY[k.id])} alt="" width={288} height={288} loading="lazy" decoding="sync" draggable={false} />
            <span>{zh ? k.zh : k.en}</span>
            {!disabled && <Tick />}
          </button>
        );
      })}
      {onWrite && (
        <button type="button" className="pd-pick is-write" onClick={onWrite}>
          <img src={art("thumb", TOY.own)} alt="" width={288} height={288} loading="lazy" decoding="sync" draggable={false} />
          <span>{zh ? "自己出题" : "Write your own"}</span>
          {own > 0 && <em className="tabular">{own}</em>}
          <Tick />
        </button>
      )}
    </div>
  );
}

/** How hot a table plays, for the line that says how it plays; nothing when it doesn't. */
export const hotSays = (packs: readonly Cat[], lang: Lang) =>
  packs.includes("extreme") ? (lang === "zh" ? "带特辣" : "Extreme included") : packs.includes("spicy") && (lang === "zh" ? "带辣" : "Spicy included");

/** Under the tiles once a hot 分类 is on: whom it's for; and for 特辣, that nobody has to own up to anything. */
export function HotNote({ packs }: { packs: readonly Cat[] }) {
  const zh = useStore().lang === "zh";
  if (packs.includes("extreme"))
    return <p className="set-note">{zh ? "特辣只给大人玩，床上的事直接说。认不认随自己，谁也别逼谁" : "Extreme is for adults only and doesn't hold back. Own up or don't: nobody pushes anybody"}</p>;
  return HOT.some((c) => packs.includes(c)) && <p className="set-note">{zh ? "辣是大胆的成人题" : "Spicy cards are bold, for adults only"}</p>;
}

/** 限定 (`fest`: whose nights these are), under the tiles: in or out. */
export function FestToggle({ fest, on, onChange }: { fest: Fest; on: boolean; onChange: (on: boolean) => void }) {
  const { lang } = useStore();
  const says: Record<Fest, { name: T; note: T }> = {
    nye: { name: { zh: "跨年限定", en: "New Year's cards" }, note: { zh: "三张来一张：盘点过去这一年，再猜猜新的一年。到 1 月 3 号", en: "One card in three: the year behind you and the one ahead. Until January 3" } },
    cny: { name: { zh: "过年限定", en: "Lunar New Year cards" }, note: { zh: "三张来一张：红包、年夜饭、亲戚。到元宵节", en: "One card in three: red envelopes, big dinners, relatives. Until the Lantern Festival" } },
  };
  return (
    <Toggle
      icon={<img className="pd-more-toy" src={art("thumb", TOY[fest])} alt="" width={288} height={288} draggable={false} />}
      label={says[fest].name[lang]}
      note={<PromptSay lang={lang}>{says[fest].note[lang]}</PromptSay>}
      on={on}
      onChange={onChange}
    />
  );
}

/** ...and how it goes, among the rules while the nights last. */
export function FestRule({ fest, lang }: { fest: Fest; lang: Lang }) {
  const says: Record<Fest, T> = {
    nye: {
      zh: "跨年这几天，三张里有一张是限定的：我从来没有回头看，读作“过去这一年，我……”；谁最有可能往前猜，读作“新的一年，在座谁最有可能……”。不想要，在设置里关掉。",
      en: "Until January 3 one card in three is New Year's own. Never Have I Ever looks back: “This past year, I have…” Most Likely To looks ahead: “In the new year, who's most likely to…” You can turn them off in the settings.",
    },
    cny: {
      zh: "过年这几天，三张里有一张是限定的，从“过年的时候……”念起。不想要，在设置里关掉。",
      en: "Until the Lantern Festival one card in three is Lunar New Year's own, and starts with “At Lunar New Year…” You can turn them off in the settings.",
    },
  };
  return <p>{says[fest][lang]}</p>;
}

/** The chosen 分类 with `c` turned on or off, in the order they're shown in. */
export const toggled = (packs: readonly Cat[], c: Cat): Cat[] => [...CATS, ...FAMILY].map((k) => k.id).filter((id) => (id === c ? !packs.includes(c) : packs.includes(id)));

/** 这局小结 (the game's recap, and the gold card): only what happened, ties name everyone tied. */
export function PromptsRecap({ lang, people, tally }: { lang: Lang; people: { id: string; name: string; color?: string }[]; tally: Record<string, PromptsTally> }) {
  return <Titles lang={lang} people={people} awards={awardsOf(people.map((p) => p.id), tally)} />;
}

/** Titles, one a line: what it is, who has it, how many times. */
export function Titles({ lang, people, awards }: { lang: Lang; people: { id: string; name: string }[]; awards: readonly { key: string; zh: string; en: string; who: string[]; n: number }[] }) {
  const zh = lang === "zh";
  const of = (id: string) => people.find((p) => p.id === id);
  if (!awards.length) return <p className="pd-recap-empty">{zh ? "还没玩几张，玩一会儿再来看。" : "Not much to tell yet. Play a few cards."}</p>;
  return (
    <ul className="pd-recap" aria-label={zh ? "这局的称号" : "This game's titles"}>
      {awards.map((a, i) => (
        <li key={a.key} style={{ "--i": i } as CSSProperties}>
          <span className="pd-recap-title">{zh ? a.zh : a.en}</span>
          <span className="pd-recap-who">{a.who.map((id) => of(id)?.name ?? "").join(zh ? "、" : ", ")}</span>
          <span className="pd-recap-n tabular">{zh ? `${a.n} 次` : `×${a.n}`}</span>
        </li>
      ))}
    </ul>
  );
}
