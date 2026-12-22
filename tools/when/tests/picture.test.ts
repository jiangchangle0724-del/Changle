// The parts of the pictures (src/client/picture.ts) that need no canvas: how words are broken into
// lines, and where the code sits. The drawn pictures themselves are read back in the browser tests
// (tests/e2e/pictures.spec.ts). Run with `npx tsx --test tests/picture.test.ts`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { codePlace, H, tablePlace, TICKET_CARD, W, wrap } from "../src/client/picture";

// a ruler that needs no font: a Chinese character is two wide, anything else one
const measure = (text: string) => [...text].reduce((sum, ch) => sum + ((ch.codePointAt(0) ?? 0) >= 0x2e80 ? 2 : 1), 0);

test("English breaks between words, and loses the space at the break", () => {
  assert.deepEqual(wrap(measure, "Hot pot and board games on Saturday", 12), ["Hot pot and", "board games", "on Saturday"]);
  assert.deepEqual(wrap(measure, "  two   spaces\nand a line  ", 40), ["two spaces and a line"]);
  assert.deepEqual(wrap(measure, "short", 40), ["short"]);
  assert.deepEqual(wrap(measure, "   ", 40), []);
});

test("Chinese breaks between any two characters", () => {
  assert.deepEqual(wrap(measure, "周末火锅和桌游顺便看个电影", 12), ["周末火锅和桌", "游顺便看个电", "影"]);
});

test("punctuation never starts a line: it stays on the one before, even past the edge", () => {
  assert.deepEqual(wrap(measure, "周末火锅和桌，顺便看电影。", 12), ["周末火锅和桌，", "顺便看电影。"]);
  assert.deepEqual(wrap(measure, "Hot pot, then (maybe) a film.", 9), ["Hot pot,", "then", "(maybe) a", "film."]);
});

test("Chinese and English in one name", () => {
  assert.deepEqual(wrap(measure, "阿May 的生日 party 在周六", 12), ["阿May 的生日", "party 在周六"]);
});

test("a word longer than a line is cut between letters (what is left of it keeps its own line)", () => {
  assert.deepEqual(wrap(measure, "Supercalifragilistic day", 8), ["Supercal", "ifragili", "stic", "day"]);
  for (const line of wrap(measure, "https://changle.ca/when/abcd2345 请点开", 10)) assert.ok(measure(line) <= 10, line);
});

test("no line is wider than asked, whatever the words (but for punctuation that had to stay)", () => {
  const text = "周末火锅 hot pot，顺便 board games 和电影 night，再去唱歌到天亮也行 if you like";
  for (const max of [8, 13, 21, 34]) {
    const lines = wrap(measure, text, max);
    assert.equal(lines.join("").replace(/\s/g, ""), text.replace(/\s/g, ""), "nothing is lost");
    for (const line of lines) assert.ok(measure(line.replace(/[，。,.]$/, "")) <= max, `${max}: ${line}`);
  }
});

test("the code sits in the middle of its card, in whole modules, with quiet white all round it", () => {
  for (const card of [TICKET_CARD, tablePlace(296).card, tablePlace(420).card]) {
    // 33 modules is what a gathering's address makes; the others are a shorter and a longer one
    for (const modules of [29, 33, 37]) {
      const { left, top, cell } = codePlace(card, modules);
      const side = cell * modules;
      assert.ok(Number.isInteger(cell) && cell >= 6, `${card.side}, ${modules}: a module is ${cell}px`);
      assert.ok(Math.abs(left + side / 2 - card.x) <= 1 && Math.abs(top + side / 2 - card.y) <= 1, "centered");
      assert.ok((card.side - side) / 2 >= 3 * cell, `${card.side}, ${modules}: three modules of white or more`);
    }
  }
  assert.equal(codePlace(tablePlace(296).card, 33).cell, 8, "as large as it was before the table");
});

test("the invitation's table takes the room its words leave: one line of title, or two", () => {
  for (const end of [260, 296, 340, 420, 470]) {
    const { x, y, scale, card } = tablePlace(end);
    assert.equal(x, W / 2);
    // the name over whoever sits at the top, and the one under whoever sits at the bottom
    assert.ok(y - 176 * scale >= end + 20, `${end}: the top name keeps clear of the words`);
    assert.ok(y + 178 * scale <= H - 120, `${end}: the bottom one of the line under it`);
    assert.ok(scale > 2, `${end}: ${scale}`);
    // the card's round corners stay on the turntable, clear of the plates round it
    assert.ok((card.side / 2 - 40) * Math.SQRT2 + 40 <= 77 * scale, `${end}: a card of ${card.side}`);
  }
});
