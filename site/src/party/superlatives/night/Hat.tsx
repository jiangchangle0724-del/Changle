import { art } from "../../../lib/art";
import { inSeason } from "../../../online/table/season";
import { HATS, type Hat } from "../../../shared/looks";

export const hatArt = (hat: Hat) => art("guest", `hat-${hat}`);

/**
 * What someone came to the show in: at an online table, what they wear there (their seat's `h`). The hats were
 * drawn on the same 团子 by the same camera (docs/ART.md, guest), so each picture of them here only needs it
 * moved to its head (`.aw-hat` in night.css). `back`: seen from behind, the other way round, and no shades.
 */
export function HatOn({ hat, back }: { hat?: Hat | null; back?: boolean }) {
  if (!hat || (back && hat === "shades")) return null;
  return <img className="aw-hat" src={hatArt(hat)} alt="" width={360} height={360} draggable={false} decoding="async" />;
}

/**
 * One phone for the whole table has no wardrobe: it is an awards night, so everybody is dressed for them.
 * No two alike while there are enough, the same all night (by the first player's id), and the hats of the season.
 */
export function dressed(ids: readonly string[], now = new Date()): Record<string, Hat> {
  const pool = HATS.filter((h) => inSeason(h, now) !== false);
  let first = 0;
  for (const c of ids[0] ?? "") first = (first * 31 + c.charCodeAt(0)) >>> 0;
  // (11 has no factor in common with 14, 15 or 16 hats: it goes round all of them)
  return Object.fromEntries(ids.map((id, i) => [id, pool[(first + i * 11) % pool.length]]));
}
