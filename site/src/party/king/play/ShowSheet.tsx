/** 国王游戏 · 点个节目: what a king can call for besides an order: a drawing for them to guess, a race for songs, a dance. */
import { Dices } from "lucide-react";
import { useMemo } from "react";
import { DANCES, type Dance } from "../../../data/kingDance";
import { WAYS, WAY_NAMES, type Show, type Way } from "../../../data/kingShow";
import { isList, shelf } from "../../../data/records";
import type { Lang, T } from "../../../i18n";
import { haptic } from "../../../lib/sfx";
import { Tick } from "../../../lib/tick";
import { Art } from "../../../ui/Art";
import { Sheet } from "../../../ui/Sheet";
import { Sleeve } from "../../tune/Crate";
import { DanceShelves } from "../DanceSheet";
import "./play.css";

/** Each way to draw, by a toy of the site's own: the pencil, a bag over the head, both hands. */
const TOYS: Record<Way, string> = { plain: "draw", eyes: "bag-wow", hand: "clap" };
const HOW: Record<Way, T> = {
  plain: { zh: "画一分钟，大家来猜", en: "One minute, everyone guesses" },
  eyes: { zh: "睁眼就算输", en: "No peeking at all" },
  hand: { zh: "画得多丑都不许笑", en: "However bad it gets" },
};

export function ShowSheet({ open, lang, onClose, onPick }: { open: boolean; lang: Lang; onClose: () => void; onPick: (x: Dance | Show) => void }) {
  const zh = lang === "zh";
  // (the crate as this phone sees it: its own language's first, and the season's)
  const recs = useMemo(() => shelf(zh, new Date(), { daily: false, table: true, reads: navigator.languages }).flatMap((r) => (isList(r.id) ? [{ ...r, id: r.id }] : [])), [zh]);
  const pick = (x: Dance | Show) => {
    haptic(8);
    onPick(x);
  };
  const any = () => {
    const at = Math.random();
    const one = <X,>(a: readonly X[]) => a[Math.floor(Math.random() * a.length)];
    pick(at < 0.34 ? one(DANCES) : at < 0.67 ? { game: "draw", way: one(WAYS) } : { game: "tune", rec: one(recs.slice(0, 8)).id });
  };
  return (
    <Sheet open={open} onClose={onClose} lang={lang} title={zh ? "点个节目" : "Put on a show"} gel="var(--gel-honey)">
      <div className="kg-dances">
        <p className="kg-dances-lead">{zh ? "盖了章，画面当场切过去，玩完再回到大殿。" : "Seal it and the screen switches over, then comes back to the court when they're done."}</p>
        <button type="button" className="btn btn-quiet kg-dances-any" onClick={any}>
          <Dices size={20} aria-hidden="true" />
          {zh ? "随便来一个" : "Surprise me"}
          <Tick />
        </button>
        <section>
          <h3>{zh ? "画出来，让大家猜" : "Draw it, and they guess"}</h3>
          <ul className="kp-ways">
            {WAYS.map((way) => (
              <li key={way}>
                <button type="button" onClick={() => pick({ game: "draw", way })}>
                  <Art name={TOYS[way]} />
                  <b lang={zh ? "zh-CN" : "en"}>{WAY_NAMES[way][lang]}</b>
                  <span>{HOW[way][lang]}</span>
                  <Tick />
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3>{zh ? "放首歌，抢歌名" : "Three songs, name them first"}</h3>
          <ul className="kp-recs" tabIndex={-1}>
            {recs.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => pick({ game: "tune", rec: r.id })} aria-label={zh ? r.zh : r.en}>
                  <Sleeve rec={r} small />
                  <Tick />
                </button>
              </li>
            ))}
          </ul>
        </section>
        <DanceShelves lang={lang} onPick={pick} />
      </div>
    </Sheet>
  );
}
