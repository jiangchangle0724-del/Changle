/** Sitter.tsx for a canvas: the table's people as its pictures draw them (今晚战绩, 放烟花). */
import { type Ctx, type Look, person, type Pics } from "../../games/posterKit";
import type { SeatView } from "../../shared/protocol";
import { isSeated } from "../../shared/seat";
import { plain, type Mood } from "./mood";
import { CROWN, drawMood, moodsOf, type Moods } from "./moods";

/** The 公仔 of everyone at the table who shows one, to draw them as it (`sitter`). */
export const minisOf = async (seats: readonly SeatView[]) => new Map(await Promise.all(seats.map(async (s) => [s.id, s.uid && isSeated(s.fg) ? await moodsOf(s.uid, s.fg).coming : null] as const)));

/**
 * Someone standing on (x, y), their box `size` wide: their 公仔 (`mini`), else 骰子团子. `ends`: nothing hides
 * what's under the line they stand on, so a 公仔 ends there, or softly, as on the page (guest.css).
 */
export function sitter(ctx: Ctx, pic: Pics, who: Look, mini: Moods | null | undefined, mood: Mood, crown: boolean, x: number, y: number, size: number, ends?: "line" | "softly") {
  if (!mini) return person(ctx, pic, who, plain(mood), crown, x, y, size);
  const own = document.createElement("canvas");
  own.width = own.height = Math.ceil(size);
  const g = own.getContext("2d")!;
  drawMood(g, mini, mood, 0, 0, size);
  if (ends) {
    g.globalCompositeOperation = "destination-in";
    const fade = g.createLinearGradient(0, size * (ends === "line" ? 0.866 : 0.8), 0, size * (ends === "line" ? 0.868 : 0.94));
    fade.addColorStop(0, "black");
    fade.addColorStop(1, "transparent");
    g.fillStyle = fade;
    g.fillRect(0, 0, size, size);
  }
  const top = y - size * 0.867;
  ctx.drawImage(own, x - size / 2, top);
  const k = size * CROWN.size;
  if (crown) ctx.drawImage(pic("hat-crown"), x - k / 2, top + size * (mini.top + CROWN.sink) - k * CROWN.head, k, k);
}
