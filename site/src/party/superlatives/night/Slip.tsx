import type { CSSProperties } from "react";
import { Sitter } from "../../../online/table/Sitter";
import { armArt, winArt } from "../art";
import { ownOf, widthOf, type Star } from "./Cast";
import { HatOn } from "./Hat";
import { Words } from "./Words";
import "./night.css";

/** a line's length in its own letters' heights: a Chinese character is as wide as it is high, a letter about half */
const ems = (line: string) => Array.from(line).reduce((n, c) => n + (c > "\u2e80" ? 1 : 0.5), 0);

/**
 * What is printed on the winner's card, in the order it comes over the edge: what the award is (whoever reads
 * the card out has all of it in one hand: held up, it covers the sign), the trophy, their colour, their face,
 * and the name last.
 */
export function SlipWinner({ stars, names, title }: { stars: Star[]; names: string; title: string }) {
  const few = stars.slice(0, 4);
  // (in hundredths of the card: on one line with a gold rule on either side, or smaller, on two, without)
  const long = ems(title);
  const size = Math.max(4.6, Math.min(6.4, 68 / long));
  return (
    <div className="aw-slip-face">
      <p className={`aw-slip-award ${long * size > 70 ? "is-long" : ""}`} style={{ "--size": size.toFixed(2) } as CSSProperties}>
        <span>
          <Words>{title}</Words>
        </span>
      </p>
      <div className="aw-slip-who" data-n={few.length}>
        {few.map((s) => {
          const own = ownOf(s);
          return (
            <span key={s.id}>
              <span>
                {own ? (
                  <Sitter seat={own} mood="cheer" />
                ) : (
                  <>
                    <img src={armArt(s.color)} alt="" draggable={false} />
                    <img src={winArt(s.color)} alt="" draggable={false} />
                    <HatOn hat={s.hat} />
                  </>
                )}
              </span>
            </span>
          );
        })}
      </div>
      <p className="aw-slip-name" style={{ "--wide": widthOf(names) } as CSSProperties}>
        {names}
      </p>
    </div>
  );
}

/** 偷偷问: the title, for whoever paid to see it. */
export function SlipTitle({ main, second }: { main: string; second?: string }) {
  return (
    <div className="aw-slip-face">
      <p className="aw-slip-title">
        <span className={main.length > 16 ? "is-long" : ""}>
          <Words>{main}</Words>
        </span>
        {second && second !== main && <small>{second}</small>}
      </p>
    </div>
  );
}
