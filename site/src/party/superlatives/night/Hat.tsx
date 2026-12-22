import { art } from "../../../lib/art";
import type { Hat } from "../../../shared/looks";

export const hatArt = (hat: Hat) => art("guest", `hat-${hat}`);

/**
 * What someone came to the show in: what they wear at the online table (their seat's `h`), or on this
 * phone's home page (lib/crowd.ts). The hats were drawn on the same 团子 by the same camera (docs/ART.md,
 * guest), so each picture of them here only needs it moved to its head (`.aw-hat` in night.css). `back`:
 * seen from behind, the other way round, and no shades.
 */
export function HatOn({ hat, back }: { hat?: Hat | null; back?: boolean }) {
  if (!hat || (back && hat === "shades")) return null;
  return <img className="aw-hat" src={hatArt(hat)} alt="" width={360} height={360} draggable={false} decoding="async" />;
}
