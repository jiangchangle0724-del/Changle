import { hush } from "../lib/audio/core";

/**
 * Whether this phone is quiet at its table. oneSound.ts says so, by the rule: with a big screen there, the phones are. But a game that
 * somebody has put on their own phone, because nobody can see the big screen, is heard from it for as long as it plays (`aloud`):
 * a dance, or 木头人, is nothing without its music (games/guest/GuestStage.tsx).
 */
let quiet = false;
let louds = 0;
const settle = () => hush(quiet && !louds);

export function quieten(on: boolean) {
  quiet = on;
  settle();
}

/** Call it in the tap that starts the game: an iPhone starts its sound nowhere else. Gives back the way to end it. */
export function aloud(): () => void {
  louds++;
  settle();
  let over = false;
  return () => {
    if (over) return;
    over = true;
    louds--;
    settle();
  };
}
