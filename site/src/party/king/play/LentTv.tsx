import { useEffect, useState } from "react";
import { RoomAs } from "../../../online/RoomContext";
import { hasTvView, loadTvView, TvView } from "../../../tv/views";
import { useLast, useLent, type On } from "./lending";

/** The same on the big screen: the other game's own TV view. */
export function useLentTv(game: On["game"] | undefined) {
  const [here, setHere] = useState("");
  useEffect(() => {
    if (!game || !hasTvView(game)) return;
    let live = true;
    void loadTvView(game).then(
      () => live && setHere(game),
      () => live && setHere(game),
    );
    return () => {
      live = false;
    };
  }, [game]);
  return !game || here === game;
}

export function LentTv({ play, sound }: { play: On | null | undefined; sound: boolean }) {
  const last = useLast(play);
  const { view, as } = useLent(last, false);
  if (!view) return null;
  return (
    <RoomAs as={as}>
      <TvView key={last!.p.at} v={view} sound={sound} />
    </RoomAs>
  );
}
