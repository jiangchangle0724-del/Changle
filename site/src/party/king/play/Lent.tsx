import { Crown } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { T } from "../../../i18n";
import { loadScreen, screenOf } from "../../../online/games/screens";
import { Within } from "../../../online/NetFrame";
import { RoomAs, useRoom } from "../../../online/RoomContext";
import { useStore } from "../../../store";
import { OrderWords, type Named } from "../Edict";
import { COURT, useLast, useLent, type Home, type On } from "./lending";
import "./play.css";

/** Its screen for this phone, fetched as soon as the order says it will be wanted. */
export function useLentScreen(game: On["game"] | undefined) {
  const [, came] = useState(0);
  const here = !game || !!screenOf(game);
  useEffect(() => {
    if (!game || here) return;
    let live = true;
    let id = 0;
    const fetch = () =>
      loadScreen(game).then(
        () => live && came((n) => n + 1),
        () => {
          if (live) id = window.setTimeout(fetch, 1500);
        },
      );
    void fetch();
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [game, here]);
  return here;
}

/**
 * 你画我猜 or 猜歌名 itself, on this phone, for the turn the king ordered (KingView.play): the game's own screen, told it's
 * at a table of the ones in it. Whoever isn't in it looks on, with the king's order over it.
 */
export function Lent({ play, runs, order, home = COURT, onLeave }: { home?: Home; play: On | null | undefined; /** this phone may stop it: the king's, or the host's */ runs: boolean; /** the king's order, with its numbers and who holds them */ order: { words: T; nums: number[]; who: (Named | undefined)[] } | null; onLeave: () => void }) {
  const { me, g } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const last = useLast(play);
  const { view, as } = useLent(last, runs);
  const mine = !!last?.p.who.includes(me);
  // (the round may be gone while the curtain is still shutting on this)
  const kept = useRef(order);
  if (order) kept.current = order;
  const said = kept.current;
  const picking = view?.id === "draw" && view.phase === "pick";
  const within = useMemo(
    () => ({
      back: home.back,
      strip:
        said && (!mine || picking) ? (
          <div className="kp-strip" role="note">
            <p lang={zh ? "zh-CN" : "en"}>
              <OrderWords text={said.words} lang={lang} nums={said.nums} who={said.who} />
            </p>
            {runs && (
              <button type="button" onClick={() => g("play", { off: true })}>
                {zh ? "收场" : "Stop"}
              </button>
            )}
          </div>
        ) : null,
      way: runs
        ? (close: () => void) => (
            <button
              type="button"
              className="btn btn-primary btn-block exit-way"
              onClick={() => {
                g("play", { off: true });
                close();
              }}
            >
              <Crown size={24} aria-hidden="true" />
              <span>
                {home.exit[lang]}
                <small>{home.drop[lang]}</small>
              </span>
            </button>
          )
        : undefined,
    }),
    [mine, picking, runs, said, lang, zh, g, home],
  );
  const Game = view && screenOf(view.id);
  if (!Game || !view) return null;
  return (
    <Within.Provider value={within}>
      <RoomAs as={as}>
        <Game key={last!.p.at} v={view} onLeave={onLeave} />
      </RoomAs>
    </Within.Provider>
  );
}
