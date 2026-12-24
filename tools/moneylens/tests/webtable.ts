/**
 * A table set the way a web page sets one, without a browser: words that go on under themselves where their column ends,
 * rows as tall as their tallest cell, each cell at the top, the middle or the bottom of its row, and rows that a page's
 * end can cut in two. Every name and number put into one is made up by the test (SEC-12).
 */
import type { PdfPage, PdfRun } from "../src/core/pdftext";
import { width } from "./pdfsamples";

type Side = "left" | "right" | "center";
type Height = "top" | "middle" | "bottom";
export type Look = {
  /** the type's height, and how far apart the lines of a cell stand, in heights */
  size: number;
  line: number;
  /** what is left free around a cell's words: over and under them, and on either side */
  pad: [number, number];
  /** how wide each column is, its free sides counted */
  widths: number[];
  /** where a row's cells stand in its height, and the names of the columns in theirs */
  cells: Height;
  names: Height;
  /** which edge each column's words keep to, and its name */
  edges: Side[];
  named: Side[];
  /** the names again at the top of every page */
  again: boolean;
  /** a row that a page's end meets is cut in two there; otherwise it goes to the next page whole */
  cut: boolean;
};

/** How wide a text is; a Chinese letter as wide as it is tall. */
const wide = (text: string, size: number): number => width(text.replace(/\p{Script=Han}/gu, ""), size) + (text.match(/\p{Script=Han}/gu)?.length ?? 0) * size;

/** How a cell's words are parted into lines: at a space, after a hyphen inside a word, or between two Chinese letters, as a browser does. */
export function wrapped(text: string, room: number, size: number): string[] {
  const parts = text.match(/\p{Script=Han}|[^\s\p{Script=Han}-]*-(?=[\p{L}\p{N}])|[^\s\p{Script=Han}]+|\s+/gu) ?? [], lines: string[] = [];
  let line = "";
  for (const part of parts) {
    if (line.trim() !== "" && wide((line + part).trimEnd(), size) > room) {
      lines.push(line.trim());
      line = "";
    }
    line += part;
  }
  if (line.trim() !== "" || !lines.length) lines.push(line.trim());
  return lines;
}

type Row = { height: number; runs: (Omit<PdfRun, "y"> & { down: number })[] };
const LEFT = 50, TOP = 50, BOTTOM = 742;

/** One row: its runs, each so far down from the row's top. */
function rowOf(cells: readonly string[], look: Look, at: Height, edges: readonly Side[]): Row {
  const lead = look.size * look.line, set = cells.map((text, i) => (text === "" ? [] : wrapped(text, look.widths[i]! - 2 * look.pad[1], look.size)));
  const inner = Math.max(1, ...set.map((lines) => lines.length)) * lead;
  let x = LEFT;
  const runs = set.flatMap((lines, i) => {
    const left = x + look.pad[1], room = look.widths[i]! - 2 * look.pad[1], over = inner - lines.length * lead;
    x += look.widths[i]!;
    return lines.map((text, n) => {
      const w = wide(text, look.size), free = room - w;
      // (a word too long for its column runs over the column's right side, wherever the others stand)
      const from = free < 0 ? 0 : edges[i] === "right" ? free : edges[i] === "center" ? free / 2 : 0;
      return { text, x: tenth(left + from), w: tenth(w), h: look.size, down: look.pad[0] + (at === "top" ? 0 : at === "middle" ? over / 2 : over) + (n + 0.5) * lead + look.size * 0.35 };
    });
  });
  return { height: inner + 2 * look.pad[0], runs };
}
const tenth = (n: number): number => Math.round(n * 10) / 10;

/** The pages: `head`'s lines, then the table's names and its rows. */
export function webTable(head: readonly string[], names: readonly string[], rows: readonly (readonly string[])[], look: Look): PdfPage[] {
  const pages: PdfPage[] = [];
  let page: PdfPage, y = 0;
  const turn = (): void => {
    pages.push((page = { width: 612, height: 792, runs: [] }));
    y = TOP;
  };
  const put = (runs: Row["runs"]): void => void page.runs.push(...runs.map(({ down, ...run }) => ({ ...run, y: tenth(y + down) })));
  const over = rowOf(names, look, look.names, look.named);
  const named = (): void => {
    put(over.runs);
    y += over.height;
  };
  turn();
  for (const text of head) {
    put([{ text, x: LEFT, w: tenth(wide(text, look.size)), h: look.size, down: look.size }]);
    y += look.size * 1.8;
  }
  y += look.size;
  named();
  for (const cells of rows) {
    const row = rowOf(cells, look, look.cells, look.edges);
    if (y + row.height > BOTTOM) {
      const stay = row.runs.filter((run) => y + run.down <= BOTTOM), go = row.runs.filter((run) => y + run.down > BOTTOM);
      if (look.cut && stay.length && go.length) {
        put(stay);
        turn();
        if (look.again) named();
        const from = Math.min(...go.map((run) => run.down)) - look.size;
        put(go.map((run) => ({ ...run, down: run.down - from })));
        y += row.height - from;
        continue;
      }
      turn();
      if (look.again) named();
    }
    put(row.runs);
    y += row.height;
  }
  return pages;
}
