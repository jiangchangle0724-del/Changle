// A PDF's words made into the rows of a list again (T192): pdf.ts says what stands where on each page, and this which of it
// is one line, which lines go down a column of the page, where a table's own columns are, and which good a photo is of.
// Whether it's a table or a menu isn't known, so it's tried both ways, and the one that src/engine/paste.ts makes more goods
// of is the text.
import { picturesOf, readList, remarked, saysColumns } from "./paste";
import { pagesOf, type Page, type Shot, type Word } from "./pdf";
import { PdfFile, type Stream } from "./pdf-file";
import { pictureOf } from "./pdf-pictures";

/** Pieces of one line that stand together. */
interface Cell {
  x: number;
  to: number;
  text: string;
}
interface Line {
  y: number;
  high: number;
  font: string;
  words: Word[];
}

/** As many as a shop has goods. */
const PICTURES_MOST = 200;
const CJK = /[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/;
/** What Chrome and Android write for some characters where a font draws them alike: a part of a character for the character ("⻥" for 鱼, "⻰虾"). */
const PARTS = "⺟母⺠民⻁虎⻄西⻅见⻆角⻉贝⻋车⻑長⻓长⻔门⻘青⻙韦⻚页⻛风⻜飞⻝食⻢马⻣骨⻤鬼⻥鱼⻦鸟⻧卤⻨麦⻩黄⻬齐⻮齿⻰龙⻳龟";
const whole = (text: string): string => text.replace(/[\u2e80-\u2fdf]/g, (part) => (PARTS.includes(part) ? PARTS[PARTS.indexOf(part) + 1] : part.normalize("NFKC")));
/** "10 lb", "50 个/袋": what comes after a number belongs to it. */
const UNIT = /^\s*(?:[a-z]{1,2}\b|lbs|pcs?|pieces?|packs?|bags?|box(?:es)?|cases?|ct|inch|[个個只袋包盒箱磅斤份条條块塊瓶罐片颗顆粒件套打升克公人位寸点點月日年号號]|[/.,，、%°×x*+~-])/i;
/** "………", ". . . .": what leads the eye from a name to its price. */
const LEADERS = /(?:\s?[.·•…‥_]){4,}\s?/;
/** Apart by so much of a letter's height, two pieces are two cells of a table; or, of a menu, a name and its price. */
const [FINE, WIDE] = [0.32, 0.75];
const middle = (list: readonly number[]): number => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;

function linesOf(words: readonly Word[]): Line[] {
  const lines: Line[] = [];
  for (const word of [...words].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const line = lines.filter((one) => Math.abs(one.y - word.y) < Math.min(one.high, word.high) * 0.45).pop();
    if (line) {
      line.words.push(word);
      line.high = Math.max(line.high, word.high);
    } else lines.push({ y: word.y, high: word.high, font: word.font, words: [word] });
  }
  for (const line of lines) {
    line.words.sort((a, b) => a.x - b.x);
    line.font = line.words[0].font;
  }
  return lines;
}
/** What stands on a line, put together where it's no further apart than `far`. */
function cellsOf({ words }: Line, far: number): Cell[] {
  const cells: Cell[] = [];
  let last: Word | null = null;
  // (whether it was written some words at a time, with their spaces in them, or a letter at a time)
  const runs = words.filter((word) => word.text.trim().length > 1).length * 2 > words.length;
  for (const word of words) {
    const cell = cells[cells.length - 1];
    const size = Math.min(word.high, last?.high ?? word.high);
    // (drawn twice, a little apart, to look bold)
    if (last && last.text === word.text && Math.abs(last.x - word.x) < size * 0.2) continue;
    const gap = cell ? word.x - cell.to : 0;
    // ("150" at the right of one column, "$ 8.49" or "五花肉" at the left of the next: next to nothing between the two)
    const beside = gap > size * 0.1 && /^(?:〔\d+〕)?[\s$¥￥]*[\d.,]+\s*$/.test(cell?.text ?? "") && (/^\s*[$¥￥]/.test(word.text) || (runs && !UNIT.test(word.text)));
    // (a name too long for its column, cut off where the next begins: the one goes on under the other)
    const over = runs && gap < -size * 0.3;
    if (over) cell.to = word.x - size * 0.2;
    const said = (word.mark ?? "") + word.text;
    if (!cell || gap > size * far || beside || over) cells.push({ x: word.x, to: word.to, text: said });
    else {
      const apart = gap > size * (CJK.test(cell.text.slice(-1)) && CJK.test(word.text[0]) ? 0.5 : 0.14);
      cell.text += (apart && !/\s$/.test(cell.text) ? " " : "") + said;
      cell.to = Math.max(cell.to, word.to);
    }
    last = word;
  }
  return cells
    .flatMap((cell) => {
      // (dots that lead to the price part the two, whether they were drawn apart from them or not)
      const bits = cell.text.split(LEADERS);
      return bits.length < 2 ? [cell] : bits.map((text, n) => ({ x: n ? cell.to - 1 : cell.x, to: n ? cell.to : cell.x + 1, text }));
    })
    .map((cell) => ({ ...cell, text: whole(cell.text).replace(/\s+/g, " ").trim() }))
    .filter((cell) => /[^\s.·•…‥_|]/.test(cell.text));
}

/** A price by itself, or at the end of what's said ("serves 6" isn't one). */
const PRICED = /(?:^|[$¥〕]|(?<!\b(?:serves?|feeds?|for|of|no\.?|size|about|approx\.?|page|x|to|and|&))\s)\$? ?\d{1,4}(?:,\d{3})?(?:\.\d{1,2})?(?: ?(?:刀|元|块|cad))?(?: ?\/ ?\S{1,8})?$/i;
/** Whether most of these lines have a name and, after it, its price. */
function sells(lines: readonly Line[]): boolean {
  const many = lines.filter((line) => {
    const cells = cellsOf(line, WIDE);
    const last = cells[cells.length - 1]?.text ?? "";
    return PRICED.test(last) && (cells.length > 1 ? cells.slice(0, -1).some((cell) => /\p{L}{2}|[\u3400-\u9fff]/u.test(cell.text)) : /^.*\p{L}.*[$\s]/u.test(last));
  }).length;
  return many >= Math.max(2, lines.length * 0.35);
}

/** A page printed in columns, each a list of its own ("热菜 … | 凉菜 …"): one after the other, and what stands across them all where it is, before or after them. */
function inColumns(lines: readonly Line[]): Line[][] {
  const all = lines.map((line) => cellsOf(line, WIDE));
  const spans = all.filter((cells) => cells.length > 0);
  if (spans.length < 4) return [[...lines]];
  const [left, right] = [Math.min(...spans.map((cells) => cells[0].x)), Math.max(...spans.map((cells) => cells[cells.length - 1].to))];
  const size = middle(lines.map((line) => line.high));
  const crossing = (x: number) => all.map((cells) => cells.some((cell) => cell.x < x && cell.to > x));
  // (the gaps down the page that hardly a line crosses, away from its edges; the widest first)
  const gaps: { at: number; wide: number }[] = [];
  let from = Number.NaN;
  for (let x = left + (right - left) * 0.15; x <= left + (right - left) * 0.85; x += Math.max(1, size / 4)) {
    if (crossing(x).filter(Boolean).length <= Math.max(2, lines.length * 0.15)) from = Number.isNaN(from) ? x : from;
    else {
      if (x - from >= size) gaps.push({ at: (x + from) / 2, wide: x - from });
      from = Number.NaN;
    }
  }
  for (const { at } of gaps.sort((a, b) => b.wide - a.wide)) {
    const across = crossing(at);
    const words = lines.flatMap((line, n) => (across[n] ? [] : line.words));
    const sides = [linesOf(words.filter((word) => word.x < at)), linesOf(words.filter((word) => word.x >= at))];
    // (names on one side and prices on the other are one list, and so is a table: each side has to sell something of its own)
    if (!sides.every(sells)) continue;
    const top = Math.min(...words.map((word) => word.y));
    const over = lines.filter((line, n) => across[n] && line.y <= top);
    const under = lines.filter((line, n) => across[n] && line.y > top);
    return [over, ...sides.flatMap(inColumns), under].filter((some) => some.length > 0);
  }
  return [[...lines]];
}

/** Rows with a cell for each column of a table: between two columns is where hardly a line has anything. */
function inCells(lines: readonly Line[]): string[][] {
  const size = middle(lines.map((line) => line.high));
  // (a title has its words further apart)
  const all = lines.map((line) => cellsOf(line, line.high > size * 1.3 ? WIDE : FINE));
  // (its own lines: from its heading on, which stands right over the first with a price)
  const first = all.findIndex((cells) => cells.length > 1 && cells.some((cell) => PRICED.test(cell.text)));
  const many = all.filter((cells, n) => cells.length > 1 && n >= first - 1);
  if (first < 0 || many.length < 2) return all.map((cells) => cells.map((cell) => cell.text));
  const [left, right] = [Math.min(...many.map((cells) => cells[0].x)), Math.max(...many.map((cells) => cells[cells.length - 1].to))];
  const edges: number[] = [];
  let from = Number.NaN;
  for (let x = left; x <= right; x += size / 16) {
    if (many.filter((cells) => cells.some((cell) => cell.x < x && cell.to > x)).length <= many.length * 0.08) from = Number.isNaN(from) ? x : from;
    else {
      if (x - from >= size * 0.1) edges.push((x + from) / 2);
      from = Number.NaN;
    }
  }
  const rows = all.map((cells) => {
    // (a line by itself, over more than one of them, stays whole)
    if (cells.length === 1 && edges.some((edge) => cells[0].x < edge - size && cells[0].to > edge + size)) return [cells[0].text];
    const row: string[] = Array.from({ length: edges.length + 1 }, () => "");
    for (const cell of cells) {
      const at = edges.filter((edge) => edge < (cell.x + cell.to) / 2).length;
      row[at] = [row[at], cell.text].filter(Boolean).join(" ");
    }
    return row;
  });
  // ("售价" on the left of its column and the prices on the right of it, with nothing over or under the other: one column)
  const head = rows[first - 1];
  for (let at = 0; head && at < edges.length; at++) {
    const table = rows.filter((row) => row.length > 1);
    const alone = [at, at + 1].some((one) => head[one] && table.every((row) => row === head || !row[one]));
    if (!alone || table.some((row) => row[at] && row[at + 1])) continue;
    for (const row of table) row.splice(at, 2, row[at] || row[at + 1] || "");
    edges.splice(at--, 1);
  }
  return rows;
}

/** "海鲜" in the middle of the rows it's said of, as a cell over several of them has it: on each of those. */
function spread(lines: readonly Line[], rows: readonly string[][]): [readonly Line[], readonly string[][]] {
  const goods = rows.flatMap((row, n) => (row.length > 2 && row.filter(Boolean).length > 1 && row.some((cell) => PRICED.test(cell)) ? [n] : []));
  // (where the first row has none; a kind that stands at the top of its rows is on the first)
  if (goods.length < 2 || rows[goods[0]][0]) return [lines, rows];
  const kinds = rows.flatMap((row, n) => (n > goods[0] && row[0] && !/^[\d\s〔〕]+$/.test(row[0]) && (goods.includes(n) || row.filter(Boolean).length === 1) ? [n] : []));
  if (!kinds.length || kinds.length > goods.length / 1.5) return [lines, rows];
  const out = rows.map((row) => row.slice());
  const near = middle(goods.slice(1).map((n, at) => lines[n].y - lines[goods[at]].y)) * 0.55;
  let from = 0;
  for (const kind of kinds) {
    const start = goods[from];
    if (start === undefined || lines[kind].y < lines[start].y - near) return [lines, rows];
    for (const last = 2 * lines[kind].y - lines[start].y + near; from < goods.length && lines[goods[from]].y <= last; from++) out[goods[from]][0] = rows[kind][0];
  }
  if (from < goods.length) return [lines, rows];
  const stays = (_: unknown, n: number): boolean => goods.includes(n) || !kinds.includes(n);
  return [lines.filter(stays), out.filter(stays)];
}

/** Lines of one cell of the table that went on to a next one: put with the row that has the price, where they stand close by it. */
function joined(lines: readonly Line[], rows: readonly string[][]): string[][] {
  const anchors = rows.map((row) => row.filter(Boolean).length > 1 && row.some((cell) => PRICED.test(cell)));
  const out = rows.map((row) => row.slice());
  const gone = new Set<number>();
  /** what's said of a good in smaller letters under it, by its row */
  const notes = new Map<number, string>();
  for (const [n, row] of rows.entries()) {
    if (anchors[n] || row.filter(Boolean).length !== 1) continue;
    const near = (to: number): number => (anchors[to] ? Math.abs(lines[to].y - lines[n].y) : Infinity);
    const [above, below] = [anchors.lastIndexOf(true, n), anchors.indexOf(true, n)];
    const [up, down] = [near(above), near(below)];
    const to = up <= down ? above : below;
    const { high } = lines[n];
    if (above >= 0 && high < lines[above].high * 0.92 && up <= high * 2.4 && up <= down) {
      notes.set(above, [notes.get(above), row.find(Boolean)].filter(Boolean).join(" "));
      gone.add(n);
      continue;
    }
    if (Math.min(up, down) > high * 2.6 || row.length !== rows[to]?.length) continue;
    // (it fills what that row has nothing in, or goes on in the same letters; a heading has its own)
    const at = row.findIndex(Boolean);
    const goesOn = lines[n].font === lines[to].font && Math.min(up, down) <= high * 1.75 && Math.max(up, down) >= Math.min(up, down) * 1.25;
    if (rows[to][at] && !goesOn) continue;
    out[to][at] = (to > n ? [row[at], out[to][at]] : [out[to][at], row[at]]).filter(Boolean).join(CJK.test(row[at]) ? "" : " ");
    gone.add(n);
  }
  // (a column of their own, after the others; the table's heading, if it has one, says so)
  const wide = Math.max(...out.map((row) => row.length));
  const head = anchors.indexOf(true) - 1;
  const noted = notes.size ? out.map((row, n) => (notes.has(n) || (n === head && row.filter(Boolean).length > 1) ? [...row, ...Array.from({ length: wide - row.length }, () => ""), notes.get(n) ?? "说明"] : row)) : out;
  return noted.filter((_, n) => !gone.has(n));
}
/** …each part of the page by itself, from one line that stands alone to the next: a menu may have a table for each of its parts, no two alike. */
function inParts(lines: readonly Line[], rows: (lines: readonly Line[]) => string[][]): string[][] {
  const many = lines.map((line) => cellsOf(line, FINE).length);
  const starts = many.flatMap((n, at) => (n === 1 && many[at - 1] > 1 && many[at + 1] > 1 && many[at + 2] > 1 ? [at] : []));
  return [0, ...starts].flatMap((from, n, all) => rows(lines.slice(from, all[n + 1] ?? lines.length)));
}

/** "Page 2 of 3", "第 2 页", "- 2 -". */
const PAGE_NO = /^(?:page|第) ?\d{1,3} ?(?:[页頁]|(?:of|\/) ?\d{1,3})?(?:[ ,，/]*共 ?\d{1,3} ?[页頁])?$|^\d{1,3} ?(?:of|\/) ?\d{1,3}$|^[-–—] ?\d{1,3} ?[-–—]$/i;
/** The lines of each page, but for its number, and what every page says again at its top or its foot. */
function pagesIn(pages: readonly Page[]): Line[][] {
  const seen: { y: number; text: string }[] = [];
  return pages.map(({ words }, at) => {
    const lines = linesOf(words.filter((word) => word.text.trim() && word.to > word.x));
    const alone = lines.map((line) => {
      const cells = cellsOf(line, WIDE);
      return cells.length === 1 && !PRICED.test(cells[0].text) ? cells[0].text : "";
    });
    const kept = lines.filter((line, n) => !PAGE_NO.test(cellsOf(line, WIDE).map((cell) => cell.text).join(" ")) && !(at > 0 && alone[n] && seen.some((one) => one.text === alone[n] && Math.abs(one.y - line.y) < line.high)));
    for (const [n, text] of alone.entries()) if (text) seen.push({ y: lines[n].y, text });
    return kept;
  });
}

const SIDES = ["right", "under", "left", "over"] as const;
type Side = (typeof SIDES)[number];
/** The first of the words that stand together with this one on its line. */
const startOf = ({ words }: Line, word: Word): Word => {
  let at = words.indexOf(word);
  while (at > 0 && words[at].x - words[at - 1].to <= word.high * FINE) at--;
  return words[at];
};
/** What a picture is said to be: the words beside it, or the nearest under it or over it. `near`: how sure that is, 0 to 1. */
function saidOf({ x, to, top, foot }: Shot, lines: readonly Line[], side: Side): { word: Word; near: number } | null {
  const [wide, high] = [to - x, foot - top];
  if (side === "under" || side === "over") {
    const over = lines
      .map((line) => ({ line, gap: side === "under" ? line.y - line.high - foot : top - line.y, words: line.words.filter((word) => word.x < to + 2 && word.to > x - 2) }))
      .filter(({ line, gap, words }) => words.length > 0 && gap > -line.high && gap < Math.max(line.high * 2.5, high * 0.3))
      .sort((a, b) => a.gap - b.gap)[0];
    return over ? { word: startOf(over.line, over.words[0]), near: 1 / (1 + Math.max(0, over.gap) / over.line.high) } : null;
  }
  const beside = lines.flatMap((line) => {
    const at = line.y - line.high * 0.35;
    const word = side === "right" ? line.words.find((one) => one.x >= to - 1) : line.words.filter((one) => one.to <= x + 1).pop();
    return at > top + high * 0.08 && at < foot - high * 0.04 && word ? [{ line, at, word: startOf(line, word) }] : [];
  });
  if (!beside.length) return null;
  // (over several rows of a table, the one its middle is on; else the name comes first, and what's said of it after)
  const rows = beside.length > 1 && beside.every(({ line }) => sells([line, line]));
  const [first] = rows ? [...beside].sort((a, b) => Math.abs(a.at - (top + foot) / 2) - Math.abs(b.at - (top + foot) / 2)) : beside;
  return { word: first.word, near: (side === "right" ? first.word.x - to : x - first.word.to) < Math.max(80, wide) ? 1 : 0.5 };
}
/** Marks the words each picture is said to be ("〔3〕"): the pictures by their numbers, from 1; those marked on each page; and the side their words are on, the same for all of a list's. */
function marked(pages: readonly Page[], lines: readonly Line[][]): { pictures: Stream[]; shots: Shot[][]; side: Side } {
  // (not a small sign, a rule across the page, or what's behind all of it)
  const shots = pages.map(({ shots: all, size }) =>
    all.filter(({ x, to, top, foot }) => {
      const [less, more] = [to - x, foot - top].sort((a, b) => a - b);
      return less > 24 && more < less * 5 && less * more < size * 0.5;
    }),
  );
  const ways = SIDES.map((side) => shots.map((all, at) => all.map((shot) => saidOf(shot, lines[at], side))));
  const worth = ways.map((way) => [...new Map(way.flat().flatMap((one) => (one ? [[one.word, one.near] as const] : []))).values()].reduce((sum, near) => sum + near, 0));
  const best = worth.indexOf(Math.max(...worth));
  const pictures: Stream[] = [];
  const own = shots.map((all, at) =>
    all.filter((shot, n) => {
      const word = ways[best][at][n]?.word;
      if (!word || word.mark) return false;
      const known = pictures.indexOf(shot.picture);
      word.mark = `〔${known < 0 ? pictures.push(shot.picture) : known + 1}〕`;
      return true;
    }),
  );
  return { pictures, shots: own, side: SIDES[best] };
}
/** A page of goods with a picture each, and beside it or under it some lines: its name, what's said of it, its price. The name and the price on one line, then the rest, one good after the other. */
function byPictures(lines: readonly Line[], shots: readonly Shot[], side: Side): string {
  const text = (some: readonly Line[]): string[] => some.map((line) => cellsOf(line, WIDE).map((cell) => cell.text).join("  "));
  const beside = side === "right" || side === "left";
  const taken = new Set<Word>();
  const blocks = shots.map((shot) => {
    const { x, to, top, foot } = shot;
    // (as far as the next picture)
    const [past, under] = [shots.filter((one) => one !== shot && one.top < foot && one.foot > top), shots.filter((one) => one.top >= foot - 1 && one.x < to && one.to > x)];
    const [left, right] = side === "right" ? [to - 1, Math.min(...past.filter((one) => one.x >= to).map((one) => one.x))] : side === "left" ? [Math.max(...past.filter((one) => one.to <= x).map((one) => one.to)), x + 1] : [x - 4, to + 4];
    const [from, end] = side === "over" ? [Math.max(...shots.filter((one) => one.foot <= top + 1 && one.x < to && one.to > x).map((one) => one.foot)), top] : [beside ? top - 2 : foot - 2, Math.min(...under.map((one) => one.top))];
    const own: Line[] = [];
    const near = lines.map((line) => ({ ...line, words: line.words.filter((word) => !taken.has(word) && (beside ? word.x >= left && word.to <= right : word.x < right && word.to > left)) })).filter((line) => line.words.length > 0 && line.y - line.high * 0.35 > from && line.y - line.high * 0.35 < end);
    for (const line of side === "over" ? near.reverse() : near) {
      const last = own[own.length - 1];
      // (what goes on under a picture stands as close as the lines beside it)
      const apart = Math.abs(line.y - (last?.y ?? (side === "over" ? top : foot)));
      if (beside ? line.y - line.high * 0.35 > foot && (!last || apart > line.high * 1.8 || Math.abs(line.words[0].x - own[0].words[0].x) > line.high) : apart > line.high * (last ? 2.2 : 4)) break;
      own.push(line);
    }
    if (side === "over") own.reverse();
    for (const word of own.flatMap((line) => line.words)) taken.add(word);
    const cells = own.flatMap((line) => cellsOf(line, WIDE).map((cell) => cell.text));
    const signed = cells.some((cell) => /[$¥￥] ?\d/.test(cell));
    const price = (cell: string): boolean => PRICED.test(cell) && (!signed || /[$¥￥] ?\d/.test(cell));
    const name = cells.findIndex((cell) => !price(cell) && /\p{L}/u.test(cell));
    const prices = cells.filter(price);
    const said = name < 0 || !prices.length ? text(own) : [[cells[name], ...prices].join("  "), ...cells.filter((cell, at) => at !== name && !price(cell))];
    return { x, to: beside && side === "right" ? Math.max(to, ...own.flatMap((line) => line.words.map((word) => word.to))) : to, top, foot, said };
  });
  // down one column and then the next, where there's more than one beside the other; what's written over them and under them stays there
  const columns: number[] = [];
  if (beside) for (const { x, to } of [...blocks].sort((a, b) => a.x - b.x)) if (!columns.some((at) => Math.abs(at - x) < (to - x) * 0.5)) columns.push(x);
  const [first, last] = [Math.min(...blocks.map((block) => block.top)), Math.max(...blocks.map((block) => block.foot))];
  const inColumn = (x: number): number => Math.max(0, columns.filter((at) => at <= x + 8).length - 1);
  const rest = linesOf(lines.flatMap((line) => line.words.filter((word) => !taken.has(word)))).map((line) => ({ column: line.y < first ? -1 : line.y > last ? columns.length : inColumn(line.words[0].x), y: line.y, x: line.words[0].x, said: text([line]) }));
  return [...rest, ...blocks.map(({ x, top, foot, said }) => ({ column: inColumn(x), y: beside ? top : (top + foot) / 2, x, said }))]
    .sort((a, b) => a.column - b.column || (Math.abs(a.y - b.y) < 6 ? a.x - b.x : a.y - b.y))
    .flatMap(({ said }) => said)
    .join("\n");
}

/** How many lines are enough to tell which way a list is to be read. */
const LINES_ENOUGH = 240;
/** What a PDF says, as a list would be pasted, with its goods' pictures marked where they are in it; "" where nothing's written in it, or nothing that can be read. */
export async function pdfList(bytes: Uint8Array<ArrayBuffer>): Promise<{ text: string; pictures: Blob[] }> {
  const file = new PdfFile(bytes);
  await file.open();
  const drawn = await pagesOf(file);
  const lined = pagesIn(drawn);
  const { pictures: shown, shots, side } = marked(drawn, lined);
  const pages = lined.map((lines, at) => ({ lines, shots: shots[at] })).filter(({ lines }) => lines.length > 0);
  if (!pages.length) return { text: "", pictures: [] };
  // (one cell alone is a line of its own, wherever it stood)
  const tabs = (rows: readonly string[][]) => rows.map((row) => (row.filter(Boolean).length === 1 ? row.find(Boolean)! : row.join("\t").replace(/\t+$/, ""))).join("\n");
  const table = (lines: readonly Line[]) => joined(...spread(lines, inCells(lines)));
  const inLines = (lines: readonly Line[]) => lines.map((line) => cellsOf(line, WIDE).map((cell) => cell.text).join("  ")).join("\n");
  const each = (make: (lines: readonly Line[]) => string, parts: (lines: readonly Line[]) => Line[][] = (lines) => [[...lines]]) => (some: typeof pages) => some.flatMap((page) => parts(page.lines)).map(make).join("\n");
  /** a table that goes on over the next pages, which don't say again what its columns are: those under the first, so that every column is in one place */
  const long = (some: typeof pages) => {
    const all: Line[][] = [];
    for (const [n, { lines }] of some.entries()) {
      if (!n || saysColumns(table(lines))) all.push([]);
      all[all.length - 1].push(...lines.map((line) => ({ ...line, y: line.y + n * 100_000 })));
    }
    return all;
  };
  const ways: ((some: typeof pages) => string)[] = [
    ...(pages.length > 1 ? [(some: typeof pages) => long(some).map((lines) => tabs(table(lines))).join("\n")] : []),
    ...[undefined, inColumns].flatMap((parts) => [each((lines) => tabs(table(lines)), parts), each((lines) => tabs(inParts(lines, table)), parts), each((lines) => tabs(inCells(lines)), parts), each(inLines, parts)]),
    ...(shown.length ? [(some: typeof pages) => some.map((page) => byPictures(page.lines, page.shots, side)).join("\n")] : []),
  ];
  // (a long list is known by its first pages)
  const enough = pages.findIndex((_, at) => pages.slice(0, at + 1).reduce((n, { lines }) => n + lines.length, 0) >= LINES_ENOUGH) + 1;
  const first = pages.slice(0, enough || undefined);
  // (a table that says what its columns are is surest; then the way that makes the most goods of it, and leaves the least)
  const worth = ways.map((way) => {
    const { goods, left, headed } = readList(way(first));
    return (headed && goods.length > 1 ? 1_000 : 0) + new Set(goods.map((good) => good.name)).size * 4 - left.length;
  });
  const text = ways[worth.indexOf(Math.max(...worth))](pages);
  const own = new Map<number, Blob>();
  for (const n of shown.length ? picturesOf(readList(text).goods).slice(0, PICTURES_MOST) : []) {
    const picture = await pictureOf(file, shown[n - 1]).catch(() => null);
    if (picture) own.set(n, picture);
  }
  return { text: remarked(text, [...own.keys()]), pictures: [...own.values()] };
}
