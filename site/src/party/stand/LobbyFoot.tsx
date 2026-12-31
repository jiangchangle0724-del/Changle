import { Shuffle, SlidersHorizontal } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Waiting } from "../../online/games/common";
import { useRoom } from "../../online/RoomContext";
import { sfx } from "../../lib/sfx";
import type { SeatView } from "../../shared/protocol";
import { Sheet } from "../../components/Sheet";
import type { Stander } from "./Stand";
import "../../games/GameShell.css"; // (.game-setup, the line above the button)

/** These of the table's people, in this order (whoever has just left isn't among them). */
export const seated = (players: readonly SeatView[], ids: readonly string[]): Stander[] =>
  ids.flatMap((id) => {
    const seat = players.find((p) => p.id === id);
    return seat ? [{ id, name: seat.name, seat }] : [];
  });

/**
 * The foot of a game's first screen at a table: for the host, how it goes in a line (as before every other game) and the
 * button that starts it; for everyone else, whom they wait for.
 */
export function LobbyFoot({ zh, says, settings, onMix, start, ready = true, quiet, low = false, onStart, waiting, children }: {
  zh: boolean;
  /** how it goes now, a few words each */
  says?: (string | false | undefined)[];
  /** what can be changed */
  settings?: ReactNode;
  /** 重新分队 */
  onMix?: () => void;
  start: ReactNode;
  ready?: boolean;
  /** something else on this phone comes first: the start stands back */
  quiet?: boolean;
  /** more over it than a phone's screen holds: the host's button stays at the bottom, and the rest scrolls behind it */
  low?: boolean;
  onStart: () => void;
  waiting: ReactNode;
  /** above it all, for everybody */
  children?: ReactNode;
}) {
  const { isHost } = useRoom();
  const [open, setOpen] = useState(false);
  return (
    // (the screen needn't scroll to a button that comes along by itself: online/useActionsInView.ts)
    <div className="stand-foot" data-follow={low && isHost ? "no" : undefined}>
      {children}
      {isHost ? (
        <>
          {(settings || onMix) && (
            <div className="stand-two">
              {onMix && (
                <button type="button" className="game-setup" aria-label={zh ? "重新分队" : "Shuffle the teams"} onClick={() => (sfx.shuffle(), onMix())}>
                  <Shuffle aria-hidden="true" />
                  {zh ? "重新分队" : "Shuffle"}
                </button>
              )}
              {settings && (
                <button type="button" className="game-setup" aria-haspopup="dialog" onClick={() => (sfx.tap(), setOpen(true))}>
                  <SlidersHorizontal aria-hidden="true" />
                  <span className="game-setup-says">{(says ?? []).filter(Boolean).join(" · ")}</span>
                  <span className="game-setup-change">{zh ? "换" : "Change"}</span>
                </button>
              )}
            </div>
          )}
          <button type="button" className={`btn btn-lg btn-block ${quiet ? "btn-ghost" : "btn-primary"}`} disabled={!ready} onClick={onStart}>
            {start}
          </button>
          {settings && (
            <Sheet open={open} onClose={() => setOpen(false)} title={zh ? "这局怎么玩" : "This game"}>
              <div className="game-setup-body">{settings}</div>
              <div className="game-setup-done">
                <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => setOpen(false)}>
                  {zh ? "好了" : "Done"}
                </button>
              </div>
            </Sheet>
          )}
        </>
      ) : (
        <Waiting>{waiting}</Waiting>
      )}
    </div>
  );
}
