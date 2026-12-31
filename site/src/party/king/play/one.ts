import { useEffect, useState } from "react";
import type { Play } from "../../../data/kingKit";
import type { OneDraw } from "./OneDraw";
import type { OneTune } from "./OneTune";

/** On one phone, the borrowed games' screens (each with a game's worth of code behind it): fetched once an order wants one. */
const here: { draw?: typeof OneDraw; tune?: typeof OneTune } = {};
const FILES = {
  draw: () => import("./OneDraw").then((m) => void (here.draw = m.OneDraw)),
  tune: () => import("./OneTune").then((m) => void (here.tune = m.OneTune)),
};

/** The screen for this game, once it's in; `lost`: it isn't coming (no network, and this phone has never had it). */
export function useOne(game: Play["game"] | undefined) {
  const [, came] = useState(0);
  const [lost, setLost] = useState(false);
  const ready = !game || !!here[game];
  useEffect(() => {
    if (!game || here[game]) return;
    let live = true;
    let id = 0;
    const fetch = (n: number) =>
      FILES[game]().then(
        () => live && (setLost(false), came((x) => x + 1)),
        () => {
          if (!live) return;
          if (n >= 2) setLost(true);
          id = window.setTimeout(fetch, 1500, n + 1);
        },
      );
    void fetch(0);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [game]);
  return { ...here, ready, lost: lost && !ready };
}
