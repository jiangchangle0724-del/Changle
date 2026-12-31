/** 国王游戏 · 一起跳: every dance there is, by its cover, for a king to pick one from. */
import { Dices, Music, RotateCcw } from "lucide-react";
import { DANCES, type Dance, type DanceKind } from "../../data/kingDance";
import { seasonOf } from "../../data/king";
import type { Lang, T } from "../../i18n";
import { haptic } from "../../lib/sfx";
import { Tick } from "../../lib/tick";
import { Sheet } from "../../ui/Sheet";
import { flow } from "./Edict";

/** A dance's cover, drawn by its own stage. */
export const coverOf = (id: string) => `/party/covers/${id}.webp`;

/** Over an order that's a dance: it's taught here and now. */
export function DanceMark({ lang }: { lang: Lang }) {
  return (
    <span className="kg-from is-dance">
      <Music size={17} aria-hidden="true" />
      <span>
        <b>{lang === "zh" ? "一起跳" : "Dance"}</b> {lang === "zh" ? "不会没关系，现场教" : "with a coach"}
      </span>
    </span>
  );
}

/** They liked it: once more, straight to the music. */
export function DanceAgain({ lang, onClick }: { lang: Lang; onClick: () => void }) {
  return (
    <button type="button" className="kg-clock kg-again" onClick={onClick}>
      <RotateCcw size={18} aria-hidden="true" />
      <span>{lang === "zh" ? "再跳一遍" : "Dance it again"}</span>
      <Tick />
    </button>
  );
}

const SHELVES: Record<DanceKind, T> = {
  hot: { zh: "全网都在跳", en: "Viral right now" },
  famous: { zh: "一放歌大家都会", en: "The ones everybody knows" },
  video: { zh: "跳 MV 里的招牌动作", en: "Straight from the video" },
  festive: { zh: "过年过节", en: "For the holidays" },
  steps: { zh: "真舞步，我们自己的曲子", en: "Real steps, to our own tunes" },
};
const ORDER: DanceKind[] = ["hot", "famous", "video", "festive", "steps"];

export function DanceSheet({ open, lang, onClose, onPick }: { open: boolean; lang: Lang; onClose: () => void; onPick: (d: Dance) => void }) {
  const zh = lang === "zh";
  // (at New Year, 春节 and Christmas theirs come first)
  const shelves = seasonOf(Date.now()) ? ["festive" as const, ...ORDER.filter((k) => k !== "festive")] : ORDER;
  const pick = (d: Dance) => {
    haptic(8);
    onPick(d);
  };
  return (
    <Sheet open={open} onClose={onClose} lang={lang} title={zh ? "点一支舞" : "Pick a dance"} gel="var(--gel-honey)">
      <div className="kg-dances">
        <p className="kg-dances-lead">{zh ? "盖了章，老师当场教两个动作，歌一放就一起跳。" : "Once it's sealed, a coach shows them two moves, the song plays, and they dance."}</p>
        <button type="button" className="btn btn-quiet kg-dances-any" onClick={() => pick(DANCES[Math.floor(Math.random() * DANCES.length)])}>
          <Dices size={20} aria-hidden="true" />
          {zh ? "随便来一支" : "Surprise me"}
          <Tick />
        </button>
        {shelves.map((kind) => (
          <section key={kind}>
            <h3>{SHELVES[kind][lang]}</h3>
            <ul>
              {DANCES.filter((d) => d.kind === kind).map((d) => (
                <li key={d.id}>
                  <button type="button" onClick={() => pick(d)}>
                    <img src={coverOf(d.id)} alt="" width="480" height="600" loading="lazy" decoding="async" draggable={false} />
                    <b lang={/[\u4e00-\u9fff]/.test(d.name[lang]) ? "zh-CN" : "en"}>{flow(d.name[lang], lang, 0)}</b>
                    <span>{d.by[lang]}</span>
                    <Tick />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Sheet>
  );
}
