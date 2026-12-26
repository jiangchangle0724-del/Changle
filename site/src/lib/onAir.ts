/**
 * What this page is playing, on <html data-radio>: "xmas:jingle" for a season's own songs, "station:<song>" for the everyday
 * station, nothing while it is quiet. Only checks read it: tests/visual/season-sound.spec.ts before a change goes out, and
 * scripts/patrol.mjs on changle.ca every day (Steve, 2026-12-25: the TV had played the everyday music at Christmas,
 * 「保证以后也不要犯同样的错误」).
 */
export function onAir(what?: string) {
  const { dataset } = document.documentElement;
  if (what) dataset.radio = what;
  else delete dataset.radio;
}
