import { lazy, Suspense, useEffect, useState } from "react";
import { PageLoading } from "../../games/GameLoading";
import { GAME_BY_ID } from "../../games/registry";
import type { GameView } from "../../shared/protocol";
import { useStore } from "../../store";
import { watchable } from "../../tv/views";
import { Skeleton } from "../../ui/Skeleton";
import { NetFrame } from "../NetFrame";
import { useRoom } from "../RoomContext";
import { leaving } from "../table/menu";
import { loadScreen, screenOf } from "./screens";

// a phone that only watches shows the big screen's view (src/tv): loaded only when one does
const Watch = lazy(() => import("../../tv/Watch"));

/** The game the server says is on, rendered for this phone. */
export function NetGame({ view, onLeave }: { view: GameView; onLeave: () => void }) {
  const { room, me } = useRoom();
  const { lang } = useStore();
  // (what this phone has been playing, for the table it goes back to: 下一道)
  useEffect(() => () => void leaving(view.id), [view.id]);
  // a seat that only watches sees the game as the big screen does, to mirror to a TV (the game's
  // own phone screen doesn't run under it: its music and its jumps elsewhere are the screen's now);
  // not the host's, though: the game waits on the host's buttons (NetFrame says so)
  // (木头人蹦迪's camera is a watching phone that judges: it gets the game's own screen)
  if (watchable(view.id) && room?.host !== me && room?.seats.some((s) => s.id === me && s.watch) && !(view.id === "freeze" && view.cam === me))
    return (
      <Suspense fallback={<PageLoading lang={lang} />}>
        <Watch v={view} />
      </Suspense>
    );
  return <Screen view={view} onLeave={onLeave} />;
}

const AGAIN_MS = 1500;

/** The game's own screen: usually here already (screens.ts); otherwise its frame, while the file comes. */
function Screen({ view, onLeave }: { view: GameView; onLeave: () => void }) {
  const { lang } = useStore();
  const [, arrived] = useState(0);
  const Game = screenOf(view.id);
  useEffect(() => {
    // (it may have come in since it was looked for: the frame that is up doesn't know, and would wait for ever)
    if (Game) return;
    let live = true;
    let id = 0;
    const fetch = () =>
      loadScreen(view.id).then(
        () => live && arrived((n) => n + 1),
        () => {
          if (live) id = window.setTimeout(fetch, AGAIN_MS);
        },
      );
    void fetch();
    return () => {
      live = false;
      window.clearTimeout(id);
    };
    // (only whether it was there when this game began)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.id]);
  if (Game) return <Game v={view} onLeave={onLeave} />;
  return (
    <NetFrame title={GAME_BY_ID[view.id].name} onLeave={onLeave}>
      <Skeleton lang={lang} shape="block" height="calc(var(--tap) * 6)" slowText={lang === "zh" ? "网有点慢，马上就好" : "Slow connection, nearly there"} />
    </NetFrame>
  );
}
