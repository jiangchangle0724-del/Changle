import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Play } from "../../../data/kingKit";
import { GAME_BY_ID } from "../../../games/registry";
import type { Lang } from "../../../i18n";
import { Art } from "../../../ui/Art";
import crownPic from "../art/crown.webp";
import type { Cloth } from "./useSwap";
import "./play.css";

/**
 * The curtain between the court and the game it borrows for a turn: red velvet from both sides, with what's on written
 * across it (the game's toy, its name, who plays); on the way back, only the crown. `tv`: inside the TV's picture.
 */
export function Curtain({ at, game, who, going, lang, tv = false, back = <img className="kp-crown" src={crownPic} alt="" draggable={false} /> }: { /** what's on it on the way back */ back?: ReactNode; at: Cloth; game: Play["game"]; /** who plays, in a line */ who?: ReactNode; /** to the other game, or back */ going: boolean; lang: Lang; tv?: boolean }) {
  // (it comes on from the wings: where it starts has to be there before it moves)
  const ref = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState<Cloth>("open");
  useLayoutEffect(() => {
    ref.current?.getBoundingClientRect();
    setNow(at);
  }, [at]);
  if (at === "open") return null;
  const cloth = (
    <div ref={ref} className={`kp-cloth${tv ? " is-tv" : ""}`} data-at={now} data-going={going ? "on" : "back"} aria-hidden="true">
      <i className="is-l" />
      <i className="is-r" />
      <i className="is-top" />
      <div className="kp-card">
        {going ? (
          <>
            <Art name={game} eager />
            <b lang={lang === "zh" ? "zh-CN" : "en"}>{GAME_BY_ID[game].name[lang]}</b>
            {who && <span>{who}</span>}
          </>
        ) : (
          back
        )}
      </div>
    </div>
  );
  // (over the whole phone, whatever it sits in)
  return tv ? cloth : createPortal(cloth, document.body);
}
