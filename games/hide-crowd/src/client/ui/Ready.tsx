// A round opens with a few seconds to get ready (engine READY_MS): the place's name and what happens
// there as the camera comes down, then three, two, one. On a phone the count stays small and high, so
// the eyes stay on the crowd: this is when you find which body is yours (marker.ts shows it diving in).
import { useEffect, useState } from "preact/hooks";
import type { GameView } from "../../room/protocol";
import { t } from "../i18n";
import { wallNow } from "../now";
import { sfx } from "../sound";
import { ARENA_SHORT } from "./Lobby";

/** how long 开始！ stays after the count */
const GO_MS = 900;

/** The time left to get ready, on this screen's clock: more than nothing before the start, less after it (null: long since on). */
export function useReady(game: GameView, receivedAt: number): number | null {
  const [, tick] = useState(0);
  const left = game.readyMs > 0 ? game.readyMs - Math.max(0, wallNow() - receivedAt) : null;
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const waiting = left !== null && left > 0 && game.phase === "playing";
  useEffect(() => {
    if (!waiting) return;
    // (on each second's edge, so the count changes when it should)
    const timer = window.setTimeout(() => tick((n) => n + 1), Math.max(16, (left % 1_000) + 8));
    return () => window.clearTimeout(timer);
  });
  useEffect(() => {
    if (!waiting) return;
    return () => {
      setStartedAt(wallNow());
    };
  }, [waiting]);
  useEffect(() => {
    if (startedAt === null) return;
    const timer = window.setTimeout(() => setStartedAt(null), GO_MS);
    return () => window.clearTimeout(timer);
  }, [startedAt]);
  if (waiting) return left;
  return startedAt !== null && wallNow() - startedAt < GO_MS && game.phase === "playing" ? startedAt - wallNow() : null;
}

export function Ready(props: { game: GameView; left: number | null; tv?: boolean }) {
  const { game, left } = props;
  const count = left === null ? null : left > 0 ? Math.ceil(left / 1_000) : 0;
  useEffect(() => {
    if (count !== null && count > 0 && count <= 3) sfx.tick(false);
  }, [count]);
  if (count === null) return null;
  const extra = props.tv ? " is-tv" : "";
  return (
    <>
      {count > 0 && (
        <div class={`ready-place${extra}`} role="status">
          <strong>{t(game.arena)}</strong>
          <span>{t(ARENA_SHORT[game.arena])}</span>
        </div>
      )}
      {count <= 3 && (
        <p class={`ready-count${count === 0 ? " is-go" : ""}${extra}`} key={count} aria-hidden="true">
          {count === 0 ? t("go") : count}
        </p>
      )}
    </>
  );
}
