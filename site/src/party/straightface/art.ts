/**
 * The packs' pictures, drawn with ChatGPT's image generation (Steve's account, 2026-11-05 and -11); the
 * prompts and where each file came from are in art/README.md. Everything else on the screen is 3D
 * (things.ts, scripts/art/serious.py). They load with the game, never with the home page.
 */
import type { Pack } from "../../data/straightfacePacks";
import zi from "./art/packs/zi.webp";
import fangyan from "./art/packs/fangyan.webp";
import chengyu from "./art/packs/chengyu.webp";
import caiming from "./art/packs/caiming.webp";
import xiehouyu from "./art/packs/xiehouyu.webp";
import zhongyao from "./art/packs/zhongyao.webp";
import diming from "./art/packs/diming.webp";
import laowujian from "./art/packs/laowujian.webp";
import wangluo from "./art/packs/wangluo.webp";
import trivia from "./art/packs/trivia.webp";
import vancouver from "./art/packs/vancouver.webp";
import food from "./art/packs/food.webp";
import oddwords from "./art/packs/oddwords.webp";
import idioms from "./art/packs/idioms.webp";
import phobias from "./art/packs/phobias.webp";
import placenames from "./art/packs/placenames.webp";
import slang from "./art/packs/slang.webp";
import yueyu from "./art/packs/yueyu.webp";
import hangdang from "./art/packs/hangdang.webp";
import animals from "./art/packs/animals.webp";
import oldjobs from "./art/packs/oldjobs.webp";
// (made with the 3D things, 2026-12-30: scripts/art/serious.py pack-newyear)
import newyear from "./art/packs/newyear.webp";

export const PACK_ART: Record<Pack, string> = {
  zi, fangyan, chengyu, caiming, xiehouyu, zhongyao, diming, laowujian, wangluo, yueyu, hangdang,
  newyear, trivia, vancouver, food, animals,
  oddwords, idioms, phobias, placenames, slang, oldjobs,
};

const asked = new Map<string, HTMLImageElement>();
/** The packs in play, their pictures asked for while the table settles: the first word's slip has its own from its first moment. */
export function warmPacks(packs: readonly Pack[]) {
  for (const p of packs) {
    const src = PACK_ART[p];
    if (!src || asked.has(src)) continue;
    const img = new Image();
    img.src = src;
    asked.set(src, img);
  }
}
