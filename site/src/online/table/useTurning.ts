import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GAME_BY_ID, type GameId } from "../../games/registry";
import { mod } from "../../home/round";
import type { TableHandle } from "../../home/Table";
import { setLight } from "../../lib/motion";
import { ONLINE_GAMES } from "../../shared/protocol";
import { useRoom, useRoomEvent } from "../RoomContext";
import { dishes } from "./menu";

/**
 * The lazy Susan every phone at a table (and the TV) sees turn together: the host's hand, a spin that
 * stops on the same game everywhere, somebody's 想玩 (it turns to that game by itself), and catching up
 * after a dropped line. `own`: a guest has turned their own table to look at another dish; it goes back as
 * soon as the host's moves (somebody else's 想玩 leaves them to it). `load`: fetches what this screen shows
 * once a game starts.
 */
export function useTurning(landed: () => void, load: (id: GameId) => Promise<unknown>) {
  const { room, me } = useRoom();
  const table = useRef<TableHandle>(null);
  const front = ONLINE_GAMES[room?.front ?? 0] ?? "truth";
  // (only a hidden game coming up, or going, changes what is on the table)
  const guest = GAME_BY_ID[front].hidden ? front : null;
  const games = useMemo(() => dishes(guest ?? "truth"), [guest]);
  const place = useCallback((id: GameId) => Math.max(0, games.findIndex((g) => g.id === id)), [games]);
  const [at, setAt] = useState(() => place(front));
  const [still, setStill] = useState(true);
  const [own, setOwn] = useState(false);
  const spun = useRef(0);
  const cheer = useRef(landed);
  cheer.current = landed;

  useRoomEvent((e) => {
    if (e.k === "turn" && e.by !== me) {
      setOwn(false);
      setStill(false);
      table.current?.follow(place(e.g), e.f, e.v);
    } else if (e.k === "spin" && e.scope === "lobby") {
      const wish = e.by !== room?.host;
      if (wish && own && e.by !== me) return;
      spun.current = Date.now();
      const long = e.duration > 0.5;
      if (e.by !== me || wish) {
        setOwn(false);
        const i = place(ONLINE_GAMES[e.index]);
        if (long) table.current?.whirlTo(i);
        else table.current?.go(i);
      }
      if (long) window.setTimeout(() => cheer.current(), e.duration * 1000 + 60);
    }
  });
  // the table changed while this phone wasn't listening (a dropped line, a new host): go to where it is now
  useEffect(() => {
    const id = window.setTimeout(() => Date.now() - spun.current > 4000 && !own && table.current?.go(place(front)), 160);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [front]);
  useEffect(() => setLight(GAME_BY_ID[front].gel, 0.6), []); // eslint-disable-line react-hooks/exhaustive-deps

  // the game everyone is looking at: its file comes now, so it's there when the host starts it
  useEffect(() => {
    if (!still) return;
    const id = window.setTimeout(() => void load(front).catch(() => {}), 350);
    return () => window.clearTimeout(id);
  }, [front, still, load]);

  const onFront = (i: number, stopped: boolean) => {
    setAt(i);
    setStill(stopped);
    if (stopped) setLight(games[i].gel, 0.6);
  };
  return { table, games, front, place, at, game: games[mod(at, games.length)], still, setStill, own, setOwn, onFront };
}
