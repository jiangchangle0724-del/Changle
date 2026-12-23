/**
 * 国王杯's cup (Dec 22): a golden goblet that stands on 流氓十三张's table, behind the deck, while the table
 * plays the K that way (data/rogue13.ts). It is as full as the kings have made it: once a king has been
 * read and its card has gone back, a bottle tips over the cup and it rises, a new colour every time; and
 * when the deck's last king has drunk it, it lies there on its side. With one king to go it glows. A table with a penalty of its own
 * has nothing poured: a +1 drops in, and a tag counts them.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { haptic, sfx } from "../lib/sfx";
import type { T } from "../i18n";
import { usePenaltyText, useStore } from "../store";
import { ROGUE_ART, warm } from "./rogueArt";
import "../styles/rogue-cup.css";

/** The card is on its way back to the pile; then it pours, and the cup is seen to rise a moment later. */
const BACK_MS = 340;
const RISE_MS = 330;
/** From the king being done with to the cup having settled: how long one phone's table waits before the next player is up. */
export const POUR_MS = 1500;

export function KingsCup({ holds, drunk, per = 4, next = false, sound = false, wait = false }: { /** how many kings have poured into it (cupNow) */ holds: number; drunk: boolean; /** how many kings the deck began with: one of two (快局) pours more than one of four */ per?: number; /** one king is left in the deck: whoever turns it has all of this */ next?: boolean; /** this screen is the one to be heard */ sound?: boolean; /** something covers the table: the cup is seen to go over afterwards */ wait?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  // (a table that is come back to finds it as it was)
  const [seen, setSeen] = useState({ holds, drunk });
  const [pouring, setPouring] = useState(0);
  useEffect(() => {
    if (!custom) warm(`${ROGUE_ART}/pour.webp`);
  }, [custom]);
  const heard = useRef(sound);
  heard.current = sound;
  useEffect(() => {
    if (wait || (holds === seen.holds && drunk === seen.drunk)) return;
    if (holds > seen.holds) {
      const a = window.setTimeout(() => {
        setPouring(holds);
        if (!heard.current) return;
        haptic(12);
        if (custom) sfx.pop();
        else sfx.pour(0.62, 0.9);
      }, BACK_MS);
      const b = window.setTimeout(() => setSeen({ holds, drunk }), BACK_MS + RISE_MS);
      return () => {
        window.clearTimeout(a);
        window.clearTimeout(b);
      };
    }
    const id = window.setTimeout(() => {
      setSeen({ holds, drunk });
      if (drunk && heard.current) sfx.clink(0.6);
    }, 160);
    return () => window.clearTimeout(id);
  }, [holds, drunk, wait, seen, custom]);
  useEffect(() => {
    if (!pouring) return;
    const id = window.setTimeout(() => setPouring(0), 1150);
    return () => window.clearTimeout(id);
  }, [pouring]);

  const deep = (kings: number) => (kings ? Math.min(3, kings + (per < 4 ? 1 : 0)) : 0);
  const level = deep(seen.holds);
  const label = zh
    ? `国王杯：${seen.drunk ? (custom ? "清空了" : "喝光了") : !seen.holds ? "空的" : custom ? `攒了 ${seen.holds} 次` : `倒了 ${seen.holds} 次`}`
    : `King's Cup: ${seen.drunk ? (custom ? "paid off" : "drunk dry") : !seen.holds ? "empty" : custom ? `${seen.holds} saved up` : `${seen.holds} poured in`}`;
  return (
    <div className={`rgk ${seen.drunk ? "is-drunk" : ""} ${pouring ? "is-pouring" : ""} ${next && seen.holds > 0 && !pouring ? "is-next" : ""}`} data-level={pouring ? deep(pouring) : level} role="img" aria-label={label}>
      <i className="rgk-glow" />
      <span className="rgk-body">
        {/* (one over the other: a fuller one fades in on top of the last) */}
        {[0, 1, 2, 3].map((i) => (
          <img key={i} className={i <= level && !seen.drunk ? "is-on" : ""} src={`${ROGUE_ART}/goblet-${i}.webp`} alt="" draggable={false} />
        ))}
        <img className={`is-over ${seen.drunk ? "is-on" : ""}`} src={`${ROGUE_ART}/goblet-over.webp`} alt="" draggable={false} />
      </span>
      {pouring > 0 && (
        <span className="rgk-pour" key={`pour${pouring}`} aria-hidden="true">
          {custom ? (
            <em className="tabular" data-t="+1" />
          ) : (
            <>
              <i className="rgk-stream" />
              <img src={`${ROGUE_ART}/pour.webp`} alt="" draggable={false} />
            </>
          )}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <b key={i} />
          ))}
        </span>
      )}
      {custom && seen.holds > 0 && <span className="rgk-n tabular" key={`n${seen.holds}`} data-t={`×${seen.holds}`} aria-hidden="true" />}
    </div>
  );
}

/** What the rules sheet adds, on one phone and online alike. */
export const CUP_HOW: T = { zh: "屏幕上的杯子替大家数着。桌上真放一个，更好玩。", en: "The cup on the screen keeps count. A real one in the middle is more fun." };

/**
 * What a K's card says while the cup is out, in place of the rule's own line: how many kings are still to
 * come, or what the last one has coming to them. `poured`: the kings in the cup, not this one.
 */
export function cupLine(zh: boolean, custom: boolean, kings: number, poured: number, who: string, you = false): ReactNode {
  if (kings > 0)
    return zh ? (
      <>
        <span>{custom ? "往杯子里攒一次罚，" : "往杯子里倒一点，"}</span>
        <span>{kings > 1 ? <>还有 {kings} 张 K</> : custom ? "下一张 K 全包了" : "下一张 K 全喝掉"}</span>
      </>
    ) : (
      <>
        <span>{custom ? "Save one up in the cup." : "Pour some into the cup."}</span> <span>{kings > 1 ? `${kings} kings to go.` : custom ? "The next king pays them all." : "The next king drinks it all."}</span>
      </>
    );
  const name = <strong>{who}</strong>;
  return zh ? (
    <>
      <span>最后一张 K，</span>
      {/* (a name stands clear of the words round it; 你 is one of them) */}
      <span>{!poured ? <>{name}{you ? "" : " "}{custom ? "受罚" : "干一杯"}</> : custom ? <>攒的 {poured} 次全归{you ? "" : " "}{name}</> : <>{name}{you ? "" : " "}整杯喝掉</>}</span>
    </>
  ) : (
    <>
      <span>The last king.</span>{" "}
      <span>
        {name} {!poured ? (custom ? (you ? "pay up." : "pays up.") : you ? "finish your drink." : "finishes theirs.") : custom ? `${you ? "take" : "takes"} all ${poured}.` : `${you ? "drink" : "drinks"} the whole cup.`}
      </span>
    </>
  );
}
