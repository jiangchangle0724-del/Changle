/** 戏精大赏 while its card is still up (games/ahead.ts): its own files, and the first poster's picture. */
export function ahead() {
  for (const pic of ["bill-show", "mask-culprit"]) new Image().src = `/drama/${pic}.webp`;
  return import("./Drama");
}
