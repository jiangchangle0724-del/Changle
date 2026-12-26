// A PDF's words made into the rows of a list again (T192): pdf.ts says what stands where on each page, and this which of it
// is one line, which lines go down a column of the page, and where a table's own columns are. Whether it's a table or a menu
// isn't known, so both ways are tried and the one that src/engine/paste.ts makes more goods of is the text.
import { readList } from "./paste";
import { wordsOf, type Word } from "./pdf";

/** Pieces of one line that stand together. */
interface Cell {
  x: number;
  to: number;
  text: string;
}
interface Line {
  y: number;
  high: number;
  cells: Cell[];
  font: string;
}

const CJK = /[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/;
const middle = (list: readonly number[]): number => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;

/** Words into lines, and what stands close on a line into one cell. */
function linesOf(words: readonly Word[]): Line[] {
  const lines: { y: number; high: number; words: Word[] }[] = [];
  for (const word of [...words].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const line = lines.filter((one) => Math.abs(one.y - word.y) < Math.min(one.high, word.high) * 0.45).pop();
    if (line) {
      line.words.push(word);
      line.high = Math.max(line.high, word.high);
    } else lines.push({ y: word.y, high: word.high, words: [word] });
  }
  return lines.map(({ y, high, words: own }) => {
    const cells: Cell[] = [];
    let last: Word | null = null;
    for (const word of own.sort((a, b) => a.x - b.x)) {
      const cell = cells[cells.length - 1];
      const gap = last ? word.x - cell.to : 0;
      const size = Math.min(word.high, last?.high ?? word.high);
      // (drawn twice, a little apart, to look bold)
      if (last && last.text === word.text && Math.abs(last.x - word.x) < size * 0.2) continue;
      if (!cell || gap > size * 0.95) cells.push({ x: word.x, to: word.to, text: word.text });
      else {
        const apart = gap > size * (CJK.test(cell.text.slice(-1)) && CJK.test(word.text[0]) ? 0.5 : 0.14);
        cell.text += (apart && !/\s$/.test(cell.text) ? " " : "") + word.text;
        cell.to = Math.max(cell.to, word.to);
      }
      last = word;
    }
    return { y, high, cells: cells.map((cell) => ({ ...cell, text: cell.text.replace(/\s+/g, " ").trim() })).filter((cell) => cell.text), font: own[0].font };
  }).filter((line) => line.cells.length > 0);
}

/** A price by itself, or at the end of what's said. */
const PRICED = /(?:^|[\s$¥])\$? ?\d{1,4}(?:,\d{3})?(?:\.\d{1,2})?(?: ?(?:刀|元|块|cad))?(?: ?\/ ?\S{1,8})?$/i;
const goodsOn = (lines: readonly Line[]): number => lines.filter((line) => line.cells.some((cell) => PRICED.test(cell.text)) && line.cells.some((cell) => /\p{L}{2}/u.test(cell.text))).length;

/** A page printed in columns, each a list of its own ("热菜 … | 凉菜 …"): one after the other. What stands across them all (its name, at the top) comes first. */
function inColumns(words: readonly Word[]): Word[][] {
  const [left, right] = [Math.min(...words.map((one) => one.x)), Math.max(...words.map((one) => one.to))];
  const size = middle(words.map((one) => one.high));
  let best: { at: number; wide: number } | null = null;
  // (the widest gap down the page that hardly anything crosses, away from its edges)
  let from = 0;
  const step = Math.max(1, size / 4);
  for (let x = left + (right - left) * 0.2; x <= left + (right - left) * 0.8; x += step) {
    const crossed = words.filter((one) => one.x < x && one.to > x).length;
    if (crossed > Math.max(1, words.length * 0.03)) from = 0;
    else {
      from ||= x;
      if (x - from >= size * 1.2 && x - from > (best?.wide ?? 0)) best = { at: (x + from) / 2, wide: x - from };
    }
  }
  if (!best) return [[...words]];
  const { at } = best;
  const across = words.filter((one) => one.x < at && one.to > at);
  const [one, other] = [words.filter((word) => word.to <= at), words.filter((word) => word.x >= at)];
  // (names on one side and prices on the other are one list)
  const [a, b] = [goodsOn(linesOf(one)), goodsOn(linesOf(other))];
  if (a < 2 || b < 2) return [[...words]];
  return [...(across.length ? [across] : []), ...inColumns(one), ...inColumns(other)];
}

/** Rows with a cell for each column of a table: a column is where most lines have something, and next to it hardly any has. */
function inCells(lines: readonly Line[]): string[][] {
  const many = lines.filter((line) => line.cells.length > 1);
  if (many.length < 2) return lines.map((line) => line.cells.map((cell) => cell.text));
  const size = middle(many.map((line) => line.high));
  const [left, right] = [Math.min(...many.flatMap((line) => line.cells.map((cell) => cell.x))), Math.max(...many.flatMap((line) => line.cells.map((cell) => cell.to)))];
  const step = Math.max(1, size / 6);
  const edges: number[] = [];
  let from: number | null = null;
  for (let x = left; x <= right; x += step) {
    const crossed = many.filter((line) => line.cells.some((cell) => cell.x < x && cell.to > x)).length;
    if (crossed <= many.length * 0.08) from ??= x;
    else if (from !== null) {
      if (x - from >= size * 0.3) edges.push((x + from) / 2);
      from = null;
    }
  }
  return lines.map((line) => {
    // (a line by itself stays whole)
    if (line.cells.length === 1 && (line.cells[0].to - line.cells[0].x) > size * 2 && edges.some((edge) => line.cells[0].x < edge && line.cells[0].to > edge)) return [line.cells[0].text];
    const row: string[] = Array.from({ length: edges.length + 1 }, () => "");
    for (const cell of line.cells) {
      const at = edges.filter((edge) => edge < (cell.x + cell.to) / 2).length;
      row[at] = [row[at], cell.text].filter(Boolean).join(" ");
    }
    return row;
  });
}

/** Lines of one cell of the table that went on to a next one: put with the row that has the price, where they stand close by it. */
function joined(lines: readonly Line[], rows: readonly string[][]): string[][] {
  const anchors = rows.map((row) => row.filter(Boolean).length > 1 && row.some((cell) => PRICED.test(cell)));
  const out = rows.map((row) => row.slice());
  const gone = new Set<number>();
  for (const [n, row] of rows.entries()) {
    if (anchors[n] || !row.some(Boolean)) continue;
    const near = (to: number): number => (to >= 0 && to < lines.length && anchors[to] ? Math.abs(lines[to].y - lines[n].y) : Infinity);
    const above = anchors.lastIndexOf(true, n);
    const below = anchors.indexOf(true, n);
    const [up, down] = [near(above), near(below)];
    const to = up <= down ? above : below;
    const { high } = lines[n];
    if (Math.min(up, down) > high * 2.6 || row.length !== rows[to]?.length) continue;
    // (it fills what that row has nothing in, or goes on in the same letters; a heading has its own)
    const at = row.findIndex(Boolean);
    const fills = !rows[to][at];
    if (row.filter(Boolean).length > 1 || (!fills && (lines[n].font !== lines[to].font || Math.min(up, down) > high * 1.45 || Math.max(up, down) < Math.min(up, down) * 1.25))) continue;
    out[to][at] = (to > n ? [row[at], out[to][at]] : [out[to][at], row[at]]).filter(Boolean).join(CJK.test(row[at]) ? "" : " ");
    gone.add(n);
  }
  return out.filter((_, n) => !gone.has(n));
}

/** The text of a PDF as a list would be pasted; "" where there's none in it, or none that can be read. */
export async function pdfText(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const pages = (await wordsOf(bytes)).map((words) => words.filter((word) => word.text.trim() && word.to > word.x));
  const parts = pages.filter((words) => words.length > 0).flatMap(inColumns).map(linesOf);
  if (!parts.length) return "";
  const tabs = (rows: readonly string[][]) => rows.map((row) => row.join("\t").replace(/\t+$/, "")).join("\n");
  const ways = [
    parts.map((lines) => tabs(joined(lines, inCells(lines)))),
    parts.map((lines) => tabs(inCells(lines))),
    parts.map((lines) => lines.map((line) => line.cells.map((cell) => cell.text).join("  ")).join("\n")),
  ].map((texts) => texts.join("\n"));
  const worth = ways.map((text) => {
    const { goods, left } = readList(text);
    return goods.length * 4 - left.length;
  });
  return ways[worth.indexOf(Math.max(...worth))];
}
