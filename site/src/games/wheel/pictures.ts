/** 命运转盘 · the pictures on the disc and on its hub (public/art/v1/wheel and /mascot), each fetched once. */

export type StageSlice = {
  label: string;
  color: string;
  /** the picture of its toy */
  pic: string | null;
  /** a few letters on a plate under the toy (how often a name has been picked) */
  plate?: string;
};

const pictures = new Map<string, Promise<HTMLImageElement | null>>();
/** the ones that have arrived */
export const here = new Map<string, HTMLImageElement>();
/** A picture, once: the same one is asked for by the disc, the toy that jumps off it and the little wheels in the editor. */
export function picture(src: string): Promise<HTMLImageElement | null> {
  let p = pictures.get(src);
  if (!p) {
    p = new Promise((done) => {
      const i = new Image();
      i.decoding = "async";
      i.onload = () => {
        here.set(src, i);
        done(i);
      };
      i.onerror = () => {
        pictures.delete(src);
        done(null);
      };
      i.src = src;
    });
    pictures.set(src, p);
  }
  return p;
}

/** The wheel's own toys (scripts/art/wheel.py). Every other one is the site's (docs/ART.md), and a game's or a rule's says where it is itself (data/wheelPlays.ts). */
const WHEELS = new Set(
  "me crowd sip two full pick next prev neighbors all safe truth dare again up upshut star sing dance joke mimic animal praise photo squat gift ghost frog melon radish".split(" "),
);
export const toyPic = (toy: string) => `/art/v1/${toy.includes("/") ? toy : `${toy === "fate" ? "thumb/wheel" : WHEELS.has(toy) ? `wheel/${toy}` : `thumb/${toy}`}`}.webp`;
export const hostPic = (mood: string) => `/art/v1/mascot/${mood}.webp`;
