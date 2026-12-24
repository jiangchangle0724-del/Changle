// The game is played sideways. On a phone whose page is upright as a round starts, the round's picture lies on its
// side in it (turned.ts), and a word says to hold the phone sideways. A phone that turns its page by itself is
// then as if it had been held so from the start.
import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import { UPRIGHT } from "../device";
import { t } from "../i18n";
import { turnPicture } from "../turned";

/** This phone has turned its page sideways by itself while it was open here: it isn't locked upright. */
let turnsItself = false;

/** Is this a phone whose page is upright? Follows it as it turns. */
export function useUpright(): boolean {
  const [upright, setUpright] = useState(() => typeof matchMedia === "function" && matchMedia(UPRIGHT).matches);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const list = matchMedia(UPRIGHT);
    const update = () => {
      if (!list.matches) turnsItself = true;
      setUpright(list.matches);
    };
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, []);
  return upright;
}

/**
 * The round's picture on its side, for as long as the page is upright: all through a round, and on its results too on
 * a phone that never turns its page (it's still held sideways; one that does shows them the way it's held).
 */
export function useTurned(stage: "round" | "results" | null): boolean {
  const upright = useUpright();
  const on = upright && (stage === "round" || (stage === "results" && !turnsItself));
  useLayoutEffect(() => {
    turnPicture(on);
    return () => turnPicture(false);
  }, [on]);
  return on;
}

/** how long the word on holding the phone stays (ms) */
const HINT_MS = 3_200;
let hinted = false;

/** How to hold the phone, as the picture first turns on its side (once a visit). */
export function TurnHint() {
  const [up, setUp] = useState(!hinted);
  useEffect(() => {
    if (!up) return;
    hinted = true;
    const timer = window.setTimeout(() => setUp(false), HINT_MS);
    return () => window.clearTimeout(timer);
  }, []);
  if (!up) return null;
  return (
    <p class="turn-hint" role="status">
      <span class="turn-phone" aria-hidden="true" />
      {t("turnHint")}
    </p>
  );
}
