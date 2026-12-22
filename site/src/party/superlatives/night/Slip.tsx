import type { CSSProperties } from "react";
import { Sitter } from "../../../online/table/Sitter";
import { armArt, winArt } from "../art";
import { ownOf, widthOf, type Star } from "./Cast";
import { HatOn } from "./Hat";
import { Words } from "./Words";
import "./night.css";

/** What is printed on the winner's card: the trophy comes over the edge first, then their colour, their face, and the name last. */
export function SlipWinner({ stars, names }: { stars: Star[]; names: string }) {
  const few = stars.slice(0, 4);
  return (
    <div className="aw-slip-face">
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
