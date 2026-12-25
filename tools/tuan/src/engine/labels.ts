// 袋子标签 (T142): one label for each order, to stick on its bag. Here, the papers people have and where on them each
// label goes, in inches; what's on one is worked out by ui/LabelSheet.tsx and drawn by ui/labels.ts.

export interface Paper {
  /** the page, and one label on it */
  page: readonly [w: number, h: number];
  size: readonly [w: number, h: number];
  across: number;
  down: number;
  /** the first label's corner, and how far on the next one is */
  at: readonly [x: number, y: number];
  pitch: readonly [x: number, y: number];
}
/** Labels of 2 by 4 inches, ten to a US Letter page: Avery 5163, 8163 and all that are made like them. */
const TEN: Paper = { page: [8.5, 11], size: [4, 2], across: 2, down: 5, at: [0.17, 0.5], pitch: [4.16, 2] };
export const PAPERS = {
  sheet: TEN,
  /** the same ten on plain paper, to cut apart */
  plain: TEN,
  /** a label printer's: 4 by 6 inches, one to a page */
  roll: { page: [4, 6], size: [4, 6], across: 1, down: 1, at: [0, 0], pitch: [4, 6] } as Paper,
};
export type PaperKind = keyof typeof PAPERS;
export const PAPER_KINDS = Object.keys(PAPERS) as PaperKind[];

export const perPage = (kind: PaperKind): number => PAPERS[kind].across * PAPERS[kind].down;
/** The pages so many labels take, the first `used` places of the first page being gone already. */
export const pagesOf = (kind: PaperKind, count: number, used = 0): number => Math.max(1, Math.ceil((count + used) / perPage(kind)));
/** What's on a page: which of the labels, and its corner. */
export function onPage(kind: PaperKind, count: number, page: number, used = 0): { nth: number; x: number; y: number }[] {
  const { across, at, pitch } = PAPERS[kind];
  const per = perPage(kind);
  const out: { nth: number; x: number; y: number }[] = [];
  for (let place = 0; place < per; place++) {
    const nth = page * per + place - used;
    if (nth < 0 || nth >= count) continue;
    out.push({ nth, x: at[0] + (place % across) * pitch[0], y: at[1] + Math.floor(place / across) * pitch[1] });
  }
  return out;
}
