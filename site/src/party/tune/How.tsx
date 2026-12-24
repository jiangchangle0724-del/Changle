import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Sheet } from "../../components/Sheet";
import { Choice, Ways } from "../../games/Setup";
import "../../games/GameShell.css";
import { sfx } from "../../lib/sfx";
import { useStore } from "../../store";
import "./how.css";

/** easy: every title with its singer; hard: titles only, and all by the same singer; snap: a second at a time */
export type Level = "easy" | "hard" | "snap";
export type How = { level: Level; total: number };
export const COUNTS = [5, 8, 12, 20];
export const DEFAULT_HOW: How = { level: "easy", total: 8 };

const KEY = "changle.tune.how";
export function readHow(): How {
  try {
    const h = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<How> | null;
    if (h && (h.level === "easy" || h.level === "hard" || h.level === "snap") && COUNTS.includes(h.total ?? 0)) return h as How;
  } catch {
    /* private mode, or something else's: the usual */
  }
  return DEFAULT_HOW;
}
export function keepHow(h: How) {
  try {
    localStorage.setItem(KEY, JSON.stringify(h));
  } catch {
    /* private mode: fine */
  }
}

const LEVELS: { id: Level; zh: string; en: string; say: { zh: string; en: string } }[] = [
  { id: "easy", zh: "轻松", en: "Easy", say: { zh: "歌一直放，四个歌名都写着歌手", en: "The song plays on. Every title shows its singer." } },
  { id: "hard", zh: "难", en: "Hard", say: { zh: "只写歌名，常常四首都是同一个歌手的", en: "Titles only, often four by the same singer." } },
  { id: "snap", zh: "一秒猜歌", en: "One second", say: { zh: "先放一秒，猜不出再放三秒，再不行一直放", en: "One second first. Stuck? Three. Still stuck? The rest." } },
];
export const levelName = (l: Level, zh: boolean) => {
  const x = LEVELS.find((k) => k.id === l)!;
  return zh ? x.zh : x.en;
};
export const songsWord = (n: number, zh: boolean) => (zh ? `${n} 首` : `${n} songs`);

/** at a table of phones: everyone answers, or whoever's first */
const ANSWERS = [
  { key: "all", race: false, zh: "一起选", en: "Everyone picks", say: { zh: "四个歌名都在自己手机上，越早选对分越高", en: "Four titles on every phone from the start. Sooner scores more." } },
  { key: "race", race: true, zh: "抢答", en: "Buzz in", say: { zh: "谁先拍谁答，答错这首就歇着", en: "First to slap answers. Wrong, and you're out for that song." } },
] as const;

type Props = {
  how: How;
  onHow: (h: How) => void;
  /** false where there's none to choose (the music box) */
  level?: boolean;
  /** at a table of phones: whether it's a race to answer or everyone picks */
  race?: boolean;
  onRace?: (race: boolean) => void;
  /** 一人一首: how many songs each, in place of how many in all */
  each?: number;
  onEach?: (each: number) => void;
};

/** How it's played, in a few words: 轻松 · 8 首. */
export const howSays = ({ how, level = true, race, each }: Pick<Props, "how" | "level" | "race" | "each">, zh: boolean) => {
  const answer = ANSWERS.find((a) => a.race === race);
  return [level && levelName(how.level, zh), answer && (zh ? answer.zh : answer.en), each ? (zh ? `每人 ${each} 首` : each === 1 ? "1 song each" : `${each} songs each`) : songsWord(how.total, zh)];
};

/** What can be chosen, in the same sheet as every game's (GameShell `setup`). */
export function HowBody({ how, onHow, level = true, race, onRace, each, onEach }: Props) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const answer = ANSWERS.find((a) => a.race === race);
  return (
    <>
      {answer && (
        <Choice
          label={zh ? "怎么答" : "How to answer"}
          value={answer.key as string}
          options={ANSWERS.map((a) => ({ value: a.key as string, label: zh ? a.zh : a.en }))}
          onPick={(k) => onRace?.(k === "race")}
          note={zh ? answer.say.zh : answer.say.en}
        />
      )}
      {level && (
        <Ways<Level>
          label={zh ? "难度" : "Level"}
          value={how.level}
          options={LEVELS.map((l) => ({ value: l.id, label: zh ? l.zh : l.en, note: zh ? l.say.zh : l.say.en }))}
          onPick={(id) => {
            sfx.tick(0.8);
            onHow({ ...how, level: id });
          }}
        />
      )}
      {each ? (
        <Choice label={zh ? "每人放几首" : "Songs each"} value={each} options={[1, 2, 3].map((n) => ({ value: n, label: n }))} onPick={(n) => onEach?.(n)} />
      ) : (
        <Choice label={zh ? "放几首" : "How many songs"} value={how.total} options={COUNTS.map((n) => ({ value: n, label: n }))} onPick={(n) => onHow({ ...how, total: n })} />
      )}
    </>
  );
}

/** The line itself, at a table of phones (one phone has GameShell's): the host changes it, the others read it. */
export function HowLine({ gel, disabled = false, ...p }: Props & { gel?: string; disabled?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [open, setOpen] = useState(false);
  const says = howSays(p, zh).filter(Boolean).join(" · ");
  if (disabled) return <p className="hw-still">{says}</p>;
  return (
    <>
      <button type="button" className="game-setup" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <SlidersHorizontal aria-hidden="true" />
        <span className="game-setup-says">{says}</span>
        <span className="game-setup-change">{zh ? "换" : "Change"}</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={zh ? "这局怎么玩" : "This game"} gel={gel}>
        <div className="game-setup-body">
          <HowBody {...p} />
        </div>
        <div className="game-setup-done">
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => setOpen(false)}>
            {zh ? "好了" : "Done"}
          </button>
        </div>
      </Sheet>
    </>
  );
}
