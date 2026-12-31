/**
 * The statement Alipay and WeChat Pay give a person to show to others ("用于材料证明"): a PDF of the same payments as
 * the file for their own books (walletfile.ts), chosen by mistake as easily as that one. Its table is ruled, with narrow
 * columns: an order number stands on two or three lines, a time under its day, and what is short in the middle beside
 * them or at the top. So it is put back in cells first: the columns by the empty strips between them, the rows by
 * the widest gap between one day and the next. The rows are then read as the other file's are.
 *
 * Built from what its columns are called, with invented payments (IMP-9).
 */
import type { ParsedStatement } from "./model";
import { typed } from "./pdfcells";
import { linesOf, type PdfPage } from "./pdftext";
import { WALLET_PARSERS } from "./walletfile";

/** A piece of a line: what stands together in one cell. */
type Piece = { text: string; x: number; right: number; y: number; h: number };
/** What its columns are called, and what each is in the file for one's own books. */
const NAMES: Record<string, string> = {
  "交易时间": "交易时间", "收/支/其他": "收/支", "收/支": "收/支", "金额(元)": "金额", "金额（元）": "金额", "金额": "金额", "交易对方": "交易对方", "交易类型": "交易类型", "商品说明": "商品说明",
  "交易单号": "单号", "交易订单号": "单号", "交易方式": "方式", "收/付款方式": "方式", "商户单号": "", "商家订单号": "",
};
/** A time as its cell begins it: whole, or as much of it as the first line holds. */
const DAY = /^20\d\d-\d/, WHOLE_DAY = /^20\d\d-\d\d-\d\d$/;

/** A page's lines in pieces: runs that touch are one, and and as much as a space parts them. */
const piecesOf = (page: PdfPage): Piece[] => linesOf(page).flatMap(({ y, runs }) => {
  const pieces: Piece[] = [];
  for (const run of runs) {
    const last = pieces.at(-1), text = typed(run.text).replace(/\s+/g, " ");
    if (!text.trim()) continue;
    if (last && run.x - last.right < run.h * 0.22) last.text += (run.x - last.right > run.h * 0.15 && !/\s$/.test(last.text) ? " " : "") + text, last.right = Math.max(last.right, run.x + run.w);
    else pieces.push({ text: text.trimStart(), x: run.x, right: run.x + run.w, y, h: run.h });
  }
  return pieces.map((piece) => ({ ...piece, text: piece.text.trim() }));
});
const middle = ({ x, right }: { x: number; right: number }): number => (x + right) / 2;

/** The row of names, where a page has it, each name whole, though its cell be too narrow for it; and where the row ends. */
function headOf(pieces: readonly Piece[]): { cells: Piece[]; end: number } | null {
  for (const time of pieces) {
    if (time.text !== "交易时间") continue;
    const cells: Piece[] = [];
    for (const piece of pieces.filter(({ y }) => y > time.y - time.h * 2.2 && y < time.y + time.h * 2.2).sort((a, b) => a.y - b.y || a.x - b.x)) {
      // (what comes under a name is a payment's already, where the two together are no name)
      const over = cells.find((cell) => cell.x < piece.right - 1 && piece.x < cell.right - 1), text = (over?.text ?? "") + piece.text;
      if (!Object.keys(NAMES).some((name) => name.startsWith(text))) continue;
      if (over) over.text = text, over.x = Math.min(over.x, piece.x), over.right = Math.max(over.right, piece.right), over.y = piece.y;
      else cells.push({ ...piece });
    }
    if (["收/支", "金额", "交易对方"].every((name) => cells.some((cell) => NAMES[cell.text] === name))) return { cells: cells.sort((a, b) => a.x - b.x), end: Math.max(...cells.map((cell) => cell.y)) };
  }
  return null;
}

/** Where one column ends and the next begins: the middle of the widest strip between their names that nothing stands in, or that the least does. */
function edgesOf(cells: readonly Piece[], pieces: readonly Piece[]): number[] {
  const steps = pieces.flatMap(({ x, right }): [number, number][] => [[x, 1], [right, -1]]).sort((a, b) => a[0] - b[0]);
  return cells.slice(1).map((next, i) => {
    const [from, to] = [middle(cells[i]!), middle(next)];
    let best = { stands: Infinity, wide: 0, at: (from + to) / 2 }, stands = 0;
    for (let k = 0; k < steps.length && steps[k]![0] < to; k++) {
      stands += steps[k]![1];
      const [a, b] = [Math.max(from, steps[k]![0]), Math.min(to, steps[k + 1]?.[0] ?? to)];
      if (b - a > 0.02 && (stands < best.stands || (stands === best.stands && b - a > best.wide))) best = { stands, wide: b - a, at: (a + b) / 2 };
    }
    return best.at;
  });
}

/** What a cell says, its lines put together: with a space only between words that the cell parted, where its line had room for more or a name goes on with a capital. */
function together(pieces: readonly Piece[], wide: number): string {
  return [...pieces].sort((a, b) => a.y - b.y || a.x - b.x).reduce((text, piece, i, all) => {
    const last = all[i - 1];
    if (!last) return piece.text;
    const words = /[A-Za-z]$/.test(text) && /^[A-Za-z]/.test(piece.text) && (wide - (last.right - last.x) > piece.h * 0.7 || (/[a-z]$/.test(text) && /^[A-Z]/.test(piece.text)));
    return text + (Math.abs(last.y - piece.y) <= 1 || WHOLE_DAY.test(text) || words ? " " : "") + piece.text;
  }, "");
}

/** The rows of the table on these pages, by the names of the columns; null where there is no such table. */
export function rowsOf(pages: readonly PdfPage[]): { names: string[]; rows: string[][]; over: string } | null {
  let head: Piece[] | undefined, edges: number[] = [], over = "";
  const rows: string[][] = [], all = pages.map(piecesOf), heads = all.map(headOf), first = heads.findIndex((found) => found);
  if (first < 0) return null;
  over = [...all.slice(0, first).flat(), ...all[first]!.filter((piece) => piece.y < heads[first]!.end - piece.h * 2.5)].map((piece) => piece.text).join("\n");
  head = heads[first]!.cells;
  /** A sentence under the table or over it runs on from one column into others: nothing on its line stands in the table. */
  const sentence = (piece: Piece): boolean => head!.filter((cell) => middle(cell) > piece.x && middle(cell) < piece.right).length > 1;
  const tabled = all.map((pieces, n) => {
    if (n < first) return [];
    const under = pieces.filter((piece) => piece.y > (heads[n]?.end ?? -1) + 1), lines = new Set(under.filter(sentence).map((piece) => piece.y));
    return under.filter((piece) => !lines.has(piece.y));
  });
  edges = edgesOf(head, [...tabled.flat(), ...head]);
  const columnOf = (piece: Piece): number => edges.filter((edge) => edge <= middle(piece)).length;
  const time = head.findIndex((cell) => cell.text === "交易时间"), wide = head.map((_, c) => Math.max(0, ...tabled.flat().filter((piece) => columnOf(piece) === c).map((piece) => piece.right - piece.x)));
  /** The widest a gap inside a row is, over all of them: what stands further under the last row of a page is none of it. */
  let inner = 0;
  const parts: { pieces: Piece[]; bounds: number[] }[] = [];
  for (const [n, pieces] of tabled.entries()) {
    const days = pieces.filter((piece) => columnOf(piece) === time && DAY.test(piece.text)).map((piece) => piece.y).sort((a, b) => a - b);
    if (!days.length) continue;
    const levels = [...new Set(pieces.map((piece) => piece.y))].sort((a, b) => a - b), top = heads[n]?.end ?? levels[0]! - 1;
    /** Where the row of the second of these ends its forerunner: at the widest gap between them, the last of those that are. */
    const between = (from: number, to: number): number => {
      const at = [from, ...levels.filter((y) => y > from + 0.5 && y < to - 0.5), to];
      let best = 1;
      for (let k = 2; k < at.length; k++) if (at[k]! - at[k - 1]! >= at[best]! - at[best - 1]! - 0.3) best = k;
      for (let k = 1; k < at.length; k++) if (k !== best && from !== top) inner = Math.max(inner, at[k]! - at[k - 1]!);
      return (at[best - 1]! + at[best]!) / 2;
    };
    parts.push({ pieces, bounds: [heads[n] ? between(top, days[0]!) : -1, ...days.slice(1).map((day, i) => between(days[i]!, day)), days.at(-1)!] });
  }
  for (const { pieces, bounds } of parts) {
    // (the last row goes on for as long as its lines are no further apart than a row's are)
    const last = bounds.length - 1, h = pieces[0]!.h;
    let end = bounds[last]!;
    for (const y of [...new Set(pieces.map((piece) => piece.y))].sort((a, b) => a - b)) if (y > end && y - end <= Math.max(inner, h * 1.7) + 0.5) end = y;
    bounds[last] = end + 0.5;
    for (let r = 0; r < last; r++) rows.push(head.map((_, c) => together(pieces.filter((piece) => piece.y > bounds[r]! && piece.y <= bounds[r + 1]! && columnOf(piece) === c), wide[c]!)));
  }
  return { names: head.map((cell) => NAMES[cell.text] ?? ""), rows, over };
}

/** Is it one of theirs, by what it calls itself? */
export const isWalletPdf = (pages: readonly PdfPage[]): boolean => /(?:微信支付|支付宝).{0,16}(?:证明|流水|明细|账单)/.test(piecesOf(pages[0] ?? { width: 0, height: 0, runs: [] }).slice(0, 12).map((piece) => piece.text).join(" "));

/** The payments of such a statement, read as the file for one's own books is; null where the pages are none. */
export function readWalletPdf(pages: readonly PdfPage[]): ParsedStatement | null {
  const table = rowsOf(pages);
  if (!table) return null;
  const { names, rows, over } = table, wechat = /微信/.test(over) || (!/支付宝/.test(over) && names.includes("交易类型"));
  const [from, to] = [...over.matchAll(/20\d\d-\d\d-\d\d/g)].map(([day]) => day), at = (name: string): number => names.indexOf(name), cell = (row: readonly string[], name: string): string => row[at(name)] ?? "";
  const head = wechat ? ["交易时间", "交易类型", "交易对方", "商品", "收/支", "金额(元)", "支付方式", "当前状态", "交易单号"] : ["交易时间", "交易分类", "交易对方", "商品说明", "收/支", "金额", "收/付款方式", "交易状态", "交易订单号"];
  const read = rows.map((row) => {
    const said = cell(row, "收/支"), way = /^(?:支出|收入)/.exec(said)?.[0] ?? said, words = `${cell(row, "交易对方")} ${cell(row, "商品说明")}`;
    // (nor of what sort one is: money that only moves is neither in nor out there)
    const type = wechat ? cell(row, "交易类型") : way === "支出" || way === "收入" ? "" : /信用卡|花呗|借呗|还款/.test(words) ? "信用借还" : /基金|理财/.test(words) ? "投资理财" : "账户存取";
    return [cell(row, "交易时间"), type, cell(row, "交易对方"), cell(row, "商品说明"), way, cell(row, "金额"), cell(row, "方式"), "", cell(row, "单号")];
  });
  // (it does not say what became of a payment: one paid back whole is known by what came back, as the other file says it)
  if (wechat) for (const back of read.filter((row) => /退款$/.test(row[1]!))) {
    const paid = read.filter((row) => row[4] === "支出" && !row[7] && row[5] === back[5] && row[0]! <= back[0]!).sort((a, b) => (a[0]! < b[0]! ? 1 : -1)), its = paid.find((row) => row[2] === back[2] || back[1]!.startsWith(row[2]!));
    if (its) its[7] = "已全额退款";
  }
  const parser = WALLET_PARSERS.find(({ id }) => id === (wechat ? "wechat-csv" : "alipay-csv"))!, result = parser.read([...(from && to ? [[`起始时间 ${from}`, `终止时间 ${to}`]] : []), head, ...read]);
  return result?.lines.length ? result : null;
}
