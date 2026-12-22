import type { Kind } from "../units";
import type { Gel } from "./book";
import { Jars, tokenColor } from "./jars";

/** The picture's size, in CSS pixels: a jar 78 wide and 92 tall, its foot 8 from the bottom, with room for the light that falls through it. */
export const JAR = { w: 144, h: 112 };
const made = new Map<string, string>();

/** One jar on its own as a picture, drawn the first time it is asked for: what stands on 记价本's shelves. */
export function jarPicture(kind: Kind, gel: Gel, full = true): string {
  const key = `${kind} ${gel} ${full}`;
  let url = made.get(key);
  if (!url) {
    const canvas = document.createElement("canvas");
    const jars = new Jars(canvas, { ink: tokenColor("--night"), amber: tokenColor("--gel-amber"), font: "", faces: {}, still: true, bare: true, dpr: Math.min(3, Math.max(2, window.devicePixelRatio || 1)) });
    const pose = { floor: JAR.h - 8, tall: 92 };
    jars.resize(JAR.w, JAR.h);
    jars.show({ jars: [{ id: "0", x: JAR.w / 2, w: 78, color: tokenColor(gel), kind, fill: full ? 0.8 : 0 }], win: null, face: "idle", shut: pose, open: pose });
    jars.stop();
    made.set(key, (url = canvas.toDataURL("image/png")));
  }
  return url;
}
