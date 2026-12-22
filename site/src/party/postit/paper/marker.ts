import url from "./marker.woff2?url";

/**
 * The marker pen the notes are written with: 霞鹜漫黑 LXGW Marker Gothic (OFL 1.1, LICENSES.md), cut down
 * to the characters the decks use (scripts/marker_font.py). A character it doesn't have falls to the
 * phone's own font, thickened the same.
 */
export const MARKER = "Changle Marker";
export const INK = "#17132e";
export const marker = (px: number) => `400 ${px}px "${MARKER}", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif`;

let loading: Promise<void> | null = null;
/** The pen, fetched once. It never holds the game up: after a second and a half the phone's own font writes instead. */
export function markerReady(): Promise<void> {
  loading ??= (async () => {
    try {
      const face = new FontFace(MARKER, `url(${url}) format("woff2")`);
      document.fonts.add(face);
      await Promise.race([face.load(), new Promise((r) => setTimeout(r, 1500))]);
    } catch {
      // (written in the phone's own font)
    }
  })();
  return loading;
}
