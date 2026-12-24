import type { DramaView, SeatView } from "../../shared/protocol";
import { bowing, partIn } from "./awards";
import { bigPage, toldOfAct, type Told } from "./bigPage";
import { frontPage, storyOfAct, type FrontPage } from "./frontPage";
import { drawPage } from "./pagePicture";
import { madeOf, type Made } from "./PictureSheet";
import type { Actor } from "./parts";

/*
 * 客厅日报, the night's file: every act's front page again, from the log, for the end of the night (the phones'
 * last screen, Papers.tsx; the big screen's credits and what it shows after them). Loaded then: it has all of
 * the paper's words and the pen that draws it.
 */

export type NightPaper = { i: number; page: FrontPage; told: Told; actors: Actor[] };

/** In the order they came out. An act nobody saw to the end had none. */
export function nightPapers(v: Pick<DramaView, "acts">, nameOf: (pid: string) => string, seatOf: (pid: string) => SeatView | undefined): NightPaper[] {
  return (v.acts ?? []).flatMap((a, i) => {
    const page = frontPage(storyOfAct(a, i), nameOf);
    if (!page) return [];
    const actors = bowing(a.ng, a.cast).map((c, k): Actor => {
      const name = nameOf(c.pid);
      return { pid: c.pid, role: c.role, name, face: () => null, seat: seatOf(c.pid) ?? { id: c.pid, name, on: true, c: k }, dress: partIn(a, c).wears, palace: a.palace };
    });
    return [{ i, page, told: toldOfAct(a, i), actors }];
  });
}

/** One of them, drawn whole. */
export async function printed(p: NightPaper, lang: "zh" | "en"): Promise<Made> {
  const big = bigPage(p.told, p.page, p.actors, lang);
  return madeOf(await drawPage(big), big.file);
}
