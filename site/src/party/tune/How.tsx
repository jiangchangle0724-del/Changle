import { Check, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { sfx } from "../../lib/sfx";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import { Tabs } from "../../ui/Tabs";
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
  { id: "hard", zh: "难", en: "Hard", say: { zh: "只写歌名，多半是同一个歌手的四首", en: "Titles only, mostly four by the same singer." } },
  { id: "snap", zh: "一秒猜歌", en: "One second", say: { zh: "先放一秒，猜不出再放三秒，再不行一直放", en: "One second first. Stuck? Three. Still stuck? The rest." } },
];
export const levelName = (l: Level, zh: boolean) => {
  const x = LEVELS.find((k) => k.id === l)!;
  return zh ? x.zh : x.en;
};
export const songsWord = (n: number, zh: boolean) => (zh ? `${n} 首` : `${n} songs`);

/** at a table of phones: everyone answers, or whoever's first */
const ANSWERS: { race: boolean; zh: string; en: string; say: { zh: string; en: string } }[] = [
  { race: false, zh: "一起选", en: "Everyone picks", say: { zh: "四个歌名一直在手机上，各选各的，越早越值钱", en: "Four titles on every phone from the start. Sooner scores more." } },
  { race: true, zh: "抢答", en: "Buzz in", say: { zh: "谁先拍谁答，答错这首就不能再抢", en: "First to slap answers. Wrong, and you're out for that song." } },
];

/**
 * How it's played, all in one line; a tap opens the rest. `level`: false where there's none to choose
 * (the music box). `race`: at a table of phones, whether it's a race to answer or everyone picks.
 */
export function HowPill({ how, onHow, level = true, disabled = false, gel, race, onRace }: { how: How; onHow: (h: How) => void; level?: boolean; disabled?: boolean; gel?: string; race?: boolean; onRace?: (race: boolean) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [open, setOpen] = useState(false);
  const answer = ANSWERS.find((a) => a.race === race);
  const words = [level && levelName(how.level, zh), answer && (zh ? answer.zh : answer.en), songsWord(how.total, zh)].filter(Boolean).join(" · ");
  if (disabled) return <span className="hw-pill is-still">{words}</span>;
  return (
    <>
      <button type="button" className="hw-pill" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <SlidersHorizontal size={17} aria-hidden="true" />
        {words}
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        lang={lang}
        title={zh ? "怎么玩" : "How to play"}
        gel={gel}
        footer={
          <Button size="lg" block onClick={() => setOpen(false)}>
            {zh ? "好了" : "Done"}
          </Button>
        }
      >
        <div className="hw">
          {level && (
            <div className="hw-levels" role="radiogroup" aria-label={zh ? "难度" : "Level"}>
              {LEVELS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={how.level === l.id}
                  className="hw-level"
                  onClick={() => {
                    sfx.tick(0.8);
                    onHow({ ...how, level: l.id });
                  }}
                >
                  <span>
                    <strong>{zh ? l.zh : l.en}</strong>
                    <small>{zh ? l.say.zh : l.say.en}</small>
                  </span>
                  <i aria-hidden="true">{how.level === l.id && <Check size={18} strokeWidth={3.2} />}</i>
                </button>
              ))}
            </div>
          )}
          {answer && (
            <div className="hw-levels" role="radiogroup" aria-label={zh ? "怎么答" : "How to answer"}>
              {ANSWERS.map((a) => (
                <button
                  key={a.en}
                  type="button"
                  role="radio"
                  aria-checked={race === a.race}
                  className="hw-level"
                  onClick={() => {
                    sfx.tick(0.8);
                    onRace?.(a.race);
                  }}
                >
                  <span>
                    <strong>{zh ? a.zh : a.en}</strong>
                    <small>{zh ? a.say.zh : a.say.en}</small>
                  </span>
                  <i aria-hidden="true">{race === a.race && <Check size={18} strokeWidth={3.2} />}</i>
                </button>
              ))}
            </div>
          )}
          <div className="hw-count">
            <strong>{zh ? "放几首" : "How many"}</strong>
            <Tabs variant="segmented" label={zh ? "放几首" : "How many songs"} items={COUNTS.map((n) => ({ key: String(n), label: String(n) }))} value={String(how.total)} onChange={(n) => onHow({ ...how, total: Number(n) })} />
          </div>
        </div>
      </Sheet>
    </>
  );
}
