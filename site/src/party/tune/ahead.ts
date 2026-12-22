/** 猜歌名 while its card is still up (games/ahead.ts): its own file, and the pictures its first screens stand on. */
export function ahead() {
  for (const part of ["base", "arm", "vinyl"]) new Image().src = `/art/v1/deck/${part}.webp`;
  return import("./Tune");
}
