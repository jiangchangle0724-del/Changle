import "./marker.css";

/**
 * The marker pen the notes are written with: 霞鹜漫黑 LXGW Marker Gothic (OFL 1.1), cut down to the
 * characters the decks and this game's screens use (scripts/marker_font.py). What people write
 * themselves may need the rest: marker-more.css, loaded with the online screens.
 */
export const MARKER = "Changle Marker";
export const INK = "#17132e";
/** the pen's own width on top of the letter's, in ems: a fat, round-ended marker */
export const NIB = 0.036;
export const marker = (px: number) => `400 ${px}px "${MARKER}", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif`;

let loading: Promise<unknown> | null = null;
/** The pen, fetched once. It never holds the game up: after a second and a half the phone's own font writes instead. */
export function markerReady(): Promise<unknown> {
  loading ??= typeof document === "undefined" || !document.fonts ? Promise.resolve() : Promise.race([document.fonts.load(marker(40), "字a").catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
  return loading;
}
