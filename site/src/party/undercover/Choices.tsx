import { SlidersHorizontal } from "lucide-react";
import type { Words } from "../../data/undercover";
import { Stepper, Toggle, Ways } from "../../games/Setup";
import type { T } from "../../i18n";
import { QUICK_FROM, type Pace } from "../../shared/engine/games/undercover";
import { Sheet } from "../../ui/Sheet";
import "../../games/GameShell.css";

/** What can be chosen before the words are dealt, on one phone and online. */
export type Chosen = { people: number; uc: number; blank: boolean; words: Words; pace?: Pace };

const t = (zh: string, en: string): T => ({ zh, en });

/** Where the words come from, by name: on the settings line, in the sheet, and (short) on the table from the second game on. */
const NAME: Record<Words, { line: T; name: T; short: T }> = {
  daily: { line: t("日常词", "Everyday words"), name: t("日常", "Everyday"), short: t("日常", "Everyday") },
  van: { line: t("温哥华的词", "Vancouver words"), name: t("温哥华", "Vancouver"), short: t("温哥华", "Vancouver") },
  own: { line: t("自己出题", "Your own words"), name: t("自己出题", "Write your own"), short: t("自己出题", "Our own") },
  adult: { line: t("成人档", "Adults-only words"), name: t("成人档", "Adults only"), short: t("成人档", "Adults") },
};
const ORDER: Words[] = ["daily", "van", "own", "adult"];

/** Four play and one writes: 自己出题 needs one more than the rest. */
export const OWN_MIN = 5;

/** What there is to choose from: nothing for grown-ups at a family table (全家模式). */
const offered = (family: boolean) => ORDER.filter((w) => w !== "adult" || !family);

/** The words a table can have now: what was picked, unless it has got too small for it, or turned into a family's. */
export function wordsFor(picked: Words, people: number, family: boolean): Words {
  return (picked === "own" && people < OWN_MIN) || (picked === "adult" && family) ? "daily" : picked;
}

/**
 * About how long a game on one phone takes, for so many players: 9 seconds each to look at a word, 12 for
 * a line, 45 to point and see who it was, played through a few thousand times (2026-12-25; from 4 to 15).
 */
const FULL_MIN = [3, 4, 5, 7, 8, 9, 12, 13, 15, 16, 18, 19];
const minutes = (people: number, pace: Pace) => (pace === "quick" ? Math.round((21 * people + 60) / 60) : FULL_MIN[Math.max(0, Math.min(FULL_MIN.length - 1, people - 4))]);

/** All of it in a line, the words first (on a small phone the end of the line is cut off): 温哥华的词 · 7 人，2 个卧底 · 加一个白板 */
export function saysOf({ people, uc, blank, words, pace }: Chosen, zh: boolean): (string | false | undefined)[] {
  return [
    NAME[words].line[zh ? "zh" : "en"],
    zh ? `${people} 人，${uc} 个卧底` : `${people} players, ${uc} undercover${uc > 1 ? "s" : ""}`,
    // (a small table's game is a full one anyway: not worth the room)
    pace === "quick" ? (zh ? "快局" : "Quick game") : pace && people >= QUICK_FROM && (zh ? "整局" : "Full game"),
    blank && (zh ? "加一个白板" : "One blank"),
  ];
}

/** The choices themselves, for the sheet. `blankFits`: enough people that a blank may take the place of one undercover. */
export function Choices({
  now,
  max,
  blankFits,
  zh,
  family = false,
  net = false,
  onUc,
  onBlank,
  onWords,
  onPace,
}: {
  now: Chosen;
  max: number;
  blankFits: boolean;
  zh: boolean;
  /** 全家模式: nothing for grown-ups */
  family?: boolean;
  /** everyone on their own phone */
  net?: boolean;
  onUc: (n: number) => void;
  onBlank: (on: boolean) => void;
  onWords: (w: Words) => void;
  /** (none from a rooms server that knows no quick game) */
  onPace?: (p: Pace) => void;
}) {
  const own = now.people >= OWN_MIN;
  const note: Record<Words, string> = zh
    ? {
        daily: "吃的、用的、身边的人和事，谁都能玩",
        van: "大温的地方、吃的和日子，住在这儿才懂",
        own: `${net ? "每人写一对词，抽到谁的，谁当法官" : "一个人写两个词当法官，其他人玩"}${own ? "" : "。5 个人起才能选"}`,
        adult: "性、约会、夜生活和喝酒，只给成年人玩",
      }
    : {
        daily: "Food, things and people. Anyone can play",
        van: "Places, food and life around Vancouver. You have to live here",
        own: `${net ? "Everyone writes a pair. If yours is drawn, you're the judge" : "One of you writes two words and judges; the rest play"}${own ? "" : ". Needs 5 or more players"}`,
        adult: "Sex, dating, nights out and drinking. Strictly for grown-ups",
      };
  return (
    <>
      <Ways label={zh ? "词从哪来" : "The words"} value={now.words} options={offered(family).map((w) => ({ value: w, label: NAME[w].name[zh ? "zh" : "en"], note: note[w], off: w === "own" && !own }))} onPick={onWords} />
      {now.pace && onPace && (
        <Ways<Pace>
          label={zh ? "玩多久" : "How long"}
          value={now.pace}
          options={[
            {
              value: "quick",
              label: zh ? "快局" : "Quick game",
              note: net
                ? zh
                  ? "大家同时写一句，投一次票，当场揭晓。没人提前出局"
                  : "Everyone writes at once, one vote, and the truth. Nobody is out early"
                : zh
                  ? `说一圈，一起指一次，当场揭晓。没人提前出局。大约 ${minutes(now.people, "quick")} 分钟`
                  : `Once round the table, point once, and the truth. Nobody is out early. About ${minutes(now.people, "quick")} minutes`,
            },
            {
              value: "full",
              label: zh ? "整局" : "Full game",
              note: net
                ? zh
                  ? "轮流写，一轮抓一个，抓完为止"
                  : "In turn, one out each round, until one side has won"
                : zh
                  ? `一轮抓一个，抓完为止。大约 ${minutes(now.people, "full")} 分钟`
                  : `One out each round, until one side has won. About ${minutes(now.people, "full")} minutes`,
            },
          ]}
          onPick={onPace}
        />
      )}
      <Stepper label={zh ? "卧底人数" : "Undercovers"} value={now.uc} min={1} max={max} onChange={onUc} />
      <Toggle
        label={zh ? "加一个白板" : "Add a blank"}
        note={
          blankFits
            ? zh
              ? "没有词，跟卧底一伙，全靠听和演。被投出去时能猜一次平民的词，猜中就一个人赢"
              : "Gets no word and sides with the undercover: listen and bluff. Voted out, it gets one guess at the civilians' word and wins alone if it's right"
            : zh
              ? now.words === "own"
                ? "8 个人起才能加"
                : "7 个人起才能加"
              : now.words === "own"
                ? "Needs 8 or more players"
                : "Needs 7 or more players"
        }
        on={now.blank}
        onChange={onBlank}
        disabled={!blankFits}
      />
    </>
  );
}

/** From the second game on nobody needs the rules under the heading any more: the words to play with are there instead, a tap away. */
export function WordsRow({ now, people, family = false, zh, onPick }: { now: Words; people: number; family?: boolean; zh: boolean; onPick: (w: Words) => void }) {
  return (
    <div className="uc-packs" role="group" aria-label={zh ? "词从哪来" : "The words"}>
      {offered(family)
        .filter((w) => w !== "own" || people >= OWN_MIN)
        .map((w) => (
          <button key={w} type="button" className="chip" aria-pressed={now === w} onClick={() => onPick(w)}>
            {NAME[w].short[zh ? "zh" : "en"]}
          </button>
        ))}
    </div>
  );
}

/** Online, on the host's phone: the same line and the same sheet as a game on one phone has over its buttons (GameShell `setup`). */
export function ChoicesLine({ says, lang, onOpen }: { says: (string | false | undefined)[]; lang: "zh" | "en"; onOpen: () => void }) {
  return (
    <button type="button" className="game-setup" aria-haspopup="dialog" onClick={onOpen}>
      <SlidersHorizontal aria-hidden="true" />
      <span className="game-setup-says">{says.filter(Boolean).join(" · ")}</span>
      <span className="game-setup-change">{lang === "zh" ? "换" : "Change"}</span>
    </button>
  );
}
/** The sheet isn't part of the line: a choice can change what is on the screen under it, the line too. */
export function ChoicesSheet({ open, onClose, lang, children }: { open: boolean; onClose: () => void; lang: "zh" | "en"; children: React.ReactNode }) {
  const zh = lang === "zh";
  return (
    <Sheet open={open} onClose={onClose} lang={lang} title={zh ? "这局怎么玩" : "This game"}>
      <div className="game-setup-body">{children}</div>
      <div className="game-setup-done">
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={onClose}>
          {zh ? "好了" : "Done"}
        </button>
      </div>
    </Sheet>
  );
}
