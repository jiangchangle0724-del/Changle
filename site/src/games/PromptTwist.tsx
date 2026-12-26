/*
 * 加料卡 in words, for one phone, a table of phones and the big screen: the flag on the card (what changes), and
 * what whoever it lands on does, once it's known who (what each is: shared/prompts.ts, TWISTS).
 */
import { toDo, type Mode } from "../data/prompts";
import type { Lang, T } from "../i18n";
import type { Twist } from "../shared/prompts";
import { usePenaltyText } from "../store";

/** What the switch says there is. */
export const TWISTS_SAY: T = { zh: "偶尔来一张带花样的：追问、替罪羊、反转、对视……", en: "Now and then a card comes with more: a question, a scapegoat, eye contact…" };

/** 替罪羊, while the light goes round. */
export const LOT_SAYS: Record<"drink" | "custom", T> = { drink: { zh: "谁来替大家喝……", en: "And the scapegoat is…" }, custom: { zh: "谁来替大家受罚……", en: "And the scapegoat is…" } };

/** The flag over the card's edge: its name and what it changes. */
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
    one: [zh ? "替罪羊" : "Scapegoat", pen.line({ zh: "抽一个，替大家喝两口", en: "one of you drinks for all" }, { zh: "抽一个，替大家受罚", en: "one of you pays for all" })],
    last: [zh ? "最慢" : "Too slow", pen.line({ zh: "最后一个选的也喝", en: "last to choose drinks too" }, { zh: "最后一个选的也罚", en: "last to choose pays too" })],
    ask: [zh ? "追问" : "Question", pen.line({ zh: "答一题，不答再喝", en: "answer, or drink again" }, { zh: "答一题，不答再罚", en: "answer, or pay again" })],
    words: [zh ? "三个词" : "Three words", never ? (zh ? "只用三个词讲完" : "that's all you get") : zh ? "只用三个词说理由" : "say why in just three"],
    eyes: [zh ? "对视" : "Eye contact", pen.line({ zh: "十秒，先笑的再喝", en: "first to laugh drinks" }, { zh: "十秒，先笑的再罚", en: "first to laugh pays" })],
    arms: [zh ? "交杯" : "Arms linked", zh ? "挑个人一起喝" : "drink it with somebody"],
    seat: [zh ? "换座" : "New seat", zh ? "跟一个人换座位" : "swap seats with somebody"],
  };
  // (a phone that's a version behind the room)
  if (!says[twist]) return null;
  return (
    <p className="pd-twist">
      <em>{says[twist][0]}</em> {says[twist][1]}
    </p>
  );
}

/**
 * What it comes to, once it's known who: the line under the card, and beside it on the big screen. Null for those that only
 * change who drinks and how much. `names`: whoever it landed on, said in a row (`some` instead, when there are too many).
 */
export function useTwistSays(lang: Lang) {
  const pen = usePenaltyText();
  const zh = lang === "zh";
  return ({ twist, mode, names, some, ask, slow }: { twist: Twist | null; mode: Mode; names: string; some?: string; ask?: T; slow?: string }): string | null => {
    if (twist === "one") return pen.line({ zh: `抽到 ${names}，替大家喝两口`, en: `It's ${names}: two sips for everyone` }, { zh: `抽到 ${names}，替大家受罚`, en: `It's ${names}: the penalty for everyone` });
    if (twist === "last") {
      const too = names ? { zh: "也", en: " too" } : { zh: "", en: "" };
      return slow ? pen.line({ zh: `最慢的是 ${slow}，${too.zh}喝一口`, en: `Last to choose: ${slow} drinks${too.en}` }, { zh: `最慢的是 ${slow}，${too.zh}受罚`, en: `Last to choose: ${slow} pays${too.en}` }) : null;
    }
    // (谁最有可能's three words are for whoever did the pointing)
    if (twist === "words" && mode === "likely") return zh ? `指 ${names} 的，用三个词说理由` : `Whoever picked ${names}: why, in three words`;
    const does = toDo(twist, mode, ask, pen.isCustom);
    if (!does) return null;
    const who = some ?? names;
    return zh ? `${who}，${does.zh}` : `${who}: ${twist === "ask" ? does.en : does.en[0].toLowerCase() + does.en.slice(1)}`;
  };
}
