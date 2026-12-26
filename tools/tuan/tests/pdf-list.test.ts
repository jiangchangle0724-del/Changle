// 价目表 PDF (T192, src/engine/pdf-rows.ts): a price list or a menu that's a PDF, read into the text its rows would be. The
// files here are put together by hand, each with what one kind of program does; tests/e2e/table-file.spec.ts has whole ones,
// printed by Excel's kind and by a browser. Every shop, good and price is made up.
import { describe, expect, it } from "vitest";
import { readList } from "../src/engine/paste";
import { TableError, tableOf } from "../src/engine/table-file";

const latin = (text: string): Uint8Array => Uint8Array.from(text, (ch) => ch.charCodeAt(0));
async function packed(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
}
const text = (bytes: Uint8Array): string => Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
const stream = (dict: string, data: Uint8Array | string): string => `<<${dict}/Length ${data.length}>>stream\n${typeof data === "string" ? data : text(data)}\nendstream`;
/** Words at a place on the page, from its foot up. */
const say = (x: number, y: number, words: string, size = 11, font = "F1"): string => `BT /${font} ${size} Tf ${x} ${y} Td ${words.startsWith("<") ? words : `(${words.replace(/[()\\]/g, "\\$&")})`} Tj ET\n`;
/** Words that end there. */
const until = (to: number, y: number, words: string, size = 11): string => say(to - words.length * 0.5 * size, y, words, size);
/** A file of these pages, each what's drawn on it; `more`: other objects, from 20 on; `on`: what its pages have by name; `page`: what's said of each. */
function pdf(pages: string[], { more = {} as Record<number, string>, on = "", page = "" } = {}): ArrayBuffer {
  const widths = `/FirstChar 32/LastChar 126/Widths[${Array.from({ length: 95 }, () => 500).join(" ")}]`;
  const objects: Record<number, string> = {
    1: "<</Type/Catalog/Pages 2 0 R>>",
    2: `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, n) => `${100 + n} 0 R`).join(" ")}]/MediaBox[0 0 612 792]>>`,
    3: `<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding${widths}>>`,
    ...Object.fromEntries(pages.map((drawn, n) => [200 + n, stream("", drawn)])),
    ...Object.fromEntries(pages.map((_, n) => [100 + n, `<</Type/Page/Parent 2 0 R/Contents ${200 + n} 0 R/Resources<</Font<</F1 3 0 R/F2 20 0 R>>${on}>>${page}>>`])),
    ...more,
  };
  return latin(`%PDF-1.7\n${Object.entries(objects).map(([no, one]) => `${no} 0 obj\n${one}\nendobj\n`).join("")}trailer<</Root 1 0 R>>\n%%EOF`).buffer as ArrayBuffer;
}
/** A font with a code of its own for each character, and a table that says which: how Word, Chrome and Excel write Chinese. */
function chinese(all: string): { more: Record<number, string>; code: (words: string) => string } {
  const letters = [...new Set(all)];
  const hex = (n: number) => n.toString(16).padStart(4, "0");
  return {
    more: {
      20: "<</Type/Font/Subtype/Type0/BaseFont/AAAAAA+Song/Encoding/Identity-H/DescendantFonts[21 0 R]/ToUnicode 22 0 R>>",
      21: "<</Type/Font/Subtype/CIDFontType2/DW 1000/W[1 1 500]>>",
      22: stream("", `/CIDInit /ProcSet findresource begin begincmap 1 begincodespacerange <0000> <ffff> endcodespacerange ${letters.length} beginbfchar ${letters.map((ch, n) => `<${hex(n + 2)}> <${hex(ch.charCodeAt(0))}>`).join("\n")} endbfchar endcmap`),
    },
    code: (words) => `<${[...words].map((ch) => hex(letters.indexOf(ch) + 2)).join("")}>`,
  };
}
const lines = async (file: ArrayBuffer): Promise<string[]> => (await tableOf(file)).text.split("\n").map((line) => line.replace(/\t/g, " | "));
const goods = async (file: ArrayBuffer): Promise<string[]> => readList((await tableOf(file)).text).goods.map((good) => [good.picture && `〔${good.picture}〕`, good.section && `[${good.section}]`, good.name, good.variant && `<${good.variant}>`, `$${good.price / 100}`, good.unit && `/${good.unit}`, good.detail && `(${good.detail})`].filter(Boolean).join(" "));
const trouble = (file: ArrayBuffer) => tableOf(file).then(() => "read", (e: unknown) => (e instanceof TableError ? e.why : e));

describe("a table", () => {
  const head = (y: number) => say(50, y, "Category") + say(120, y, "Item") + say(300, y, "Pack") + say(380, y, "Cost") + say(450, y, "Price per lb");
  const row = (y: number, [item, pack, cost, price]: string[]) => say(120, y, item) + say(300, y, pack) + until(441, y, cost) + say(445, y, `$     ${price}`);

  it("its columns are told apart, a price beside the cost before it too; what it costs the shop isn't taken; a kind in the middle of its rows is said on each", async () => {
    const page = say(50, 740, "Pacific Meats", 18) + head(700) + row(680, ["Short ribs", "10 lb", "150", "8.49"]) + row(662, ["Brisket", "15 lb", "180", "6.99"]) + say(50, 662, "Beef") + row(644, ["Tenderloin", "5 lb", "20", "14.90"]) + row(626, ["Belly", "10 lb", "35", "3.75"]) + say(50, 617, "Pork") + row(608, ["Hock", "12 lb", "28", "2.25"]);
    expect(await lines(pdf([page]))).toEqual([
      "Pacific Meats",
      "Category | Item | Pack | Cost | Price per lb",
      "Beef | Short ribs | 10 lb | 150 | $ 8.49",
      "Beef | Brisket | 15 lb | 180 | $ 6.99",
      "Beef | Tenderloin | 5 lb | 20 | $ 14.90",
      "Pork | Belly | 10 lb | 35 | $ 3.75",
      "Pork | Hock | 12 lb | 28 | $ 2.25",
    ]);
    expect(readList((await tableOf(pdf([page]))).text)).toMatchObject({ title: "Pacific Meats", unused: ["Cost"] });
    expect(await goods(pdf([page]))).toEqual(["[Beef] Short ribs $8.49 /lb (10 lb)", "[Beef] Brisket $6.99 /lb (15 lb)", "[Beef] Tenderloin $14.9 /lb (5 lb)", "[Pork] Belly $3.75 /lb (10 lb)", "[Pork] Hock $2.25 /lb (12 lb)"]);
  });

  it("over two pages: what's said at the top and the foot of each is said once, or not at all", async () => {
    const page = (n: number, items: string[]) => say(50, 760, "Pacific Produce", 16) + say(50, 700, "Item") + say(400, 700, "Price") + items.map((item, at) => say(50, 680 - at * 18, item) + until(440, 680 - at * 18, `${n}.${at + 2}5`)).join("") + say(280, 30, `Page ${n} of 2`, 9);
    const file = pdf([page(1, ["Carrots", "Gala apples", "Bok choy"]), page(2, ["Green onion", "Napa cabbage", "Yams"])]);
    expect(await lines(file)).toEqual(["Pacific Produce", "Item | Price", "Carrots | 1.25", "Gala apples | 1.35", "Bok choy | 1.45", "Item | Price", "Green onion | 2.25", "Napa cabbage | 2.35", "Yams | 2.45"]);
  });

  it("a table that goes on over the next page, which doesn't say its columns again and has nothing in one of them", async () => {
    const row = (y: number, [item, pack, stock, price]: string[]) => say(50, y, item) + (pack ? say(200, y, pack) : "") + until(330, y, stock) + until(440, y, price);
    const file = pdf([say(50, 740, "Item") + say(200, 740, "Pack") + say(290, 740, "In stock") + say(410, 740, "Price") + row(720, ["Carrots", "10 lb", "24", "31.50"]) + row(702, ["Leeks", "case", "8", "28.00"]), row(740, ["Kale", "", "40", "19.50"]) + row(722, ["Beets", "", "6", "22.00"]) + row(704, ["Corn", "", "0", "17.25"])]);
    expect(readList((await tableOf(file)).text).goods.map(({ name, price, stock, out }) => [name, price, stock, out])).toEqual([["Carrots", 3150, 24, false], ["Leeks", 2800, 8, false], ["Kale", 1950, 40, false], ["Beets", 2200, 6, false], ["Corn", 1725, 0, true]]);
  });

  it("a name too long for its column, cut off where the next begins, isn't mixed up with what's there", async () => {
    const page = say(50, 700, "Item") + say(110, 700, "Pack") + say(200, 700, "Price") + say(50, 680, "Pork and cabbage") + say(110, 680, "50 pcs") + say(200, 680, "$22.00") + say(50, 662, "Pie") + say(110, 662, "6 pcs") + say(200, 662, "$18.00") + say(50, 644, "Scone") + say(200, 644, "$4.75");
    expect(await lines(pdf([page]))).toEqual(["Item | Pack | Price", "Pork and cabbage | 50 pcs | $22.00", "Pie | 6 pcs | $18.00", "Scone |  | $4.75"]);
  });

  it("a name that goes on on a second line is one name; the small letters under one are said of it", async () => {
    const page = say(50, 720, "Item") + say(420, 720, "Price") + say(50, 700, "Beef short ribs, bone in,") + until(460, 700, "$42.95") + say(50, 687, "cut across for the grill") + say(50, 660, "Brisket") + until(460, 660, "$79.00") + say(50, 649, "Smoked over maple", 8) + say(50, 625, "Sausages") + until(460, 625, "$18.50");
    expect(await goods(pdf([page]))).toEqual(["Beef short ribs, bone in, cut across for the grill $42.95", "Brisket $79 (Smoked over maple)", "Sausages $18.5"]);
  });
});

describe("a menu", () => {
  it("in Chinese, a font with codes of its own; a part of a character for the character, as Chrome writes some", async () => {
    const { more, code } = chinese("周末菜单清蒸鲈⻥虾饺只（）8提前一天订烧卖$123459.0点心");
    const put = (x: number, y: number, words: string, size = 12) => say(x, y, code(words), size, "F2");
    const page = put(240, 740, "周末菜单", 20) + put(50, 690, "清蒸鲈⻥") + put(400, 690, "$28") + put(50, 676, "提前一天订", 9) + put(50, 640, "点心", 15) + put(50, 610, "虾饺（8只）") + put(400, 610, "$9") + put(50, 590, "烧卖") + put(400, 590, "$8");
    expect(await goods(pdf([page], { more }))).toEqual(["清蒸鲈鱼 $28 (提前一天订)", "[点心] 虾饺 $9 /portion", "[点心] 烧卖 $8"]);
  });

  it("dots that lead to a price; in two columns, one after the other, and what's said at the foot after both", async () => {
    const list = (x: number, y: number, part: string, items: [string, string][]) => say(x, y, part, 15) + items.map(([name, price], n) => say(x, y - 24 - n * 20, `${name} ........ ${price}`)).join("");
    const page = say(200, 750, "Corner Bistro", 22) + list(50, 700, "STARTERS", [["Tomato soup", "9"], ["Calamari", "16"], ["Garden salad", "12"]]) + list(330, 700, "MAINS", [["Steak frites", "34"], ["Risotto", "24"], ["Fish and chips", "21"]]) + say(50, 560, "All prices are before tax, and a tip is never expected", 9);
    expect(await goods(pdf([page]))).toEqual(["[STARTERS] Tomato soup $9", "[STARTERS] Calamari $16", "[STARTERS] Garden salad $12", "[MAINS] Steak frites $34", "[MAINS] Risotto $24", "[MAINS] Fish and chips $21"]);
  });

  it("cards three across, each one's price under its name", async () => {
    const across = (y: number, cells: string[]) => cells.map((cell, n) => say(60 + n * 180, y, cell)).join("");
    const page = say(60, 740, "Cloud Bakery", 20) + across(680, ["Croissant", "Milk toast", "Egg tart"]) + across(664, ["$4.50", "$9.00", "$3.25"]) + across(620, ["Cookies", "Mochi", "Scone"]) + across(604, ["$12.00", "$18.00", "$4.75"]);
    expect(await goods(pdf([page]))).toEqual(["Croissant $4.5", "Milk toast $9", "Egg tart $3.25", "Cookies $12", "Mochi $18", "Scone $4.75"]);
  });

  it("lying on its side; a letter at a time, spaced by hand; drawn twice to look bold", async () => {
    // (a page turned a quarter, and what's written on it turned back)
    const turned = (x: number, y: number, words: string) => `BT /F1 11 Tf 0 1 -1 0 ${612 - y} ${x} Tm (${words}) Tj ET\n`;
    expect(await goods(pdf([turned(50, 500, "Pork dumplings") + turned(400, 500, "$22.00") + turned(50, 480, "Braised pork") + turned(400, 480, "$18.00")], { page: "/Rotate 90" }))).toEqual(["Pork dumplings $22", "Braised pork $18"]);
    const letters = (x: number, y: number, words: string) => [...words].map((ch, n) => (ch === " " ? "" : say(x + n * 5.5, y, ch))).join("");
    expect(await goods(pdf([letters(50, 700, "Pork dumplings") + letters(50.4, 700, "Pork dumplings") + letters(400, 700, "$22.00") + letters(50, 680, "Lemon tart") + letters(400, 680, "$6.50")]))).toEqual(["Pork dumplings $22", "Lemon tart $6.5"]);
  });
});

describe("the photos in it", () => {
  // (as much of a photo as says it's one)
  const jpeg = latin("\xff\xd8\xff\xe0 made up \xff\xd9");
  const photo = `/Type/XObject/Subtype/Image/Width 400/Height 300/BitsPerComponent 8/ColorSpace/DeviceRGB/Filter/DCTDecode`;
  const at = (name: string, x: number, y: number, wide: number, high: number) => `q ${wide} 0 0 ${high} ${x} ${y} cm /${name} Do Q\n`;
  const three = { more: { 30: stream(photo, jpeg), 31: stream(`${photo}/N 1`, jpeg), 32: stream(`${photo}/N 2`, jpeg), 33: stream(`${photo}/N 3`, jpeg) }, on: "/XObject<</P0 30 0 R/P1 31 0 R/P2 32 0 R/P3 33 0 R>>" };

  it("beside its good, which is said over some lines; the shop's own mark at the top is nobody's", async () => {
    const good = (n: number, [name, detail, price]: string[]) => at(`P${n}`, 50, 760 - n * 110, 90, 90) + say(155, 836 - n * 110, name) + (detail ? say(155, 822 - n * 110, detail, 9) : "") + say(155, 806 - n * 110, price);
    const file = pdf([at("P0", 50, 735, 40, 40) + say(100, 750, "Cloud Bakery", 18) + good(1, ["Butter croissant", "Best warm", "$4.50"]) + good(2, ["Basque cheesecake", "6 inch, serves 6", "$38.00"]) + good(3, ["Milk toast", "", "$9.50"])], three);
    const { pictures } = await tableOf(file);
    expect(await goods(file)).toEqual(["〔1〕 Butter croissant $4.5 (Best warm)", "〔2〕 Basque cheesecake $38 (6 inch, serves 6)", "〔3〕 Milk toast $9.5"]);
    expect(pictures.map((one) => [one.type, one.size])).toEqual(Array.from({ length: 3 }, () => ["image/jpeg", jpeg.length]));
    expect((await lines(file))[0]).toBe("Cloud Bakery");
  });

  it("over its name on a card, cut to its corners there; and in a table's own column", async () => {
    // (as a browser prints object-fit: cover: a photo larger than its place, seen through a window)
    const card = (n: number, name: string, price: string) => `q ${60 + (n - 1) * 180} 560 150 100 re W n ${at(`P${n}`, 30 + (n - 1) * 180, 520, 210, 180)}Q\n${say(60 + (n - 1) * 180, 542, name)}${say(60 + (n - 1) * 180, 526, price)}`;
    const cards = pdf([say(60, 740, "Cloud Bakery", 20) + card(1, "Croissant", "$4.50") + card(2, "Milk toast", "$9.00") + card(3, "Egg tart", "$3.25")], three);
    expect(await goods(cards)).toEqual(["〔1〕 Croissant $4.5", "〔2〕 Milk toast $9", "〔3〕 Egg tart $3.25"]);
    const row = (n: number, name: string, price: string) => at(`P${n}`, 50, 700 - n * 60, 70, 50) + say(150, 721 - n * 60, name) + until(420, 721 - n * 60, price);
    const table = pdf([say(50, 720, "Photo") + say(150, 720, "Item") + say(390, 720, "Price") + row(1, "Croissant", "4.50") + row(2, "Milk toast", "9.00") + row(3, "Egg tart", "3.25")], three);
    expect(await goods(table)).toEqual(["〔1〕 Croissant $4.5", "〔2〕 Milk toast $9", "〔3〕 Egg tart $3.25"]);
  });

  it("kept as bare colors, it's a file a browser can draw: what can be seen through it is on white", async () => {
    // two dots by two: red, green, blue, black; the last isn't there at all, the third half
    const dots = await packed(new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0]));
    const there = await packed(new Uint8Array([255, 255, 128, 0]));
    const file = pdf([at("P0", 50, 640, 60, 60) + say(130, 670, "Lemon tart") + until(400, 670, "$6.50") + at("P1", 50, 560, 60, 60) + say(130, 590, "Scone") + until(400, 590, "$4.75")], {
      more: { 30: stream("/Subtype/Image/Width 2/Height 2/BitsPerComponent 8/ColorSpace/DeviceRGB/Filter/FlateDecode/SMask 31 0 R", dots), 31: stream("/Subtype/Image/Width 2/Height 2/BitsPerComponent 8/ColorSpace/DeviceGray/Filter/FlateDecode", there), 32: stream("/Subtype/Image/Width 2/Height 1/BitsPerComponent 8/ColorSpace[/Indexed/DeviceRGB 1<F0C83C 3C8C50>]", "\x01\x00") },
      on: "/XObject<</P0 30 0 R/P1 32 0 R>>",
    });
    const { pictures } = await tableOf(file);
    const [first, second] = await Promise.all(pictures.map(async (one) => new Uint8Array(await one.arrayBuffer())));
    expect(pictures.map((one) => one.type)).toEqual(["image/bmp", "image/bmp"]);
    expect([first[0], first[1], first[18], first[22]]).toEqual([0x42, 0x4d, 2, 2]);
    // (from the foot up, blue first, each row to a whole four bytes)
    expect([...first.subarray(54)]).toEqual([255, 127, 127, 255, 255, 255, 0, 0, 0, 0, 255, 0, 255, 0, 0, 0]);
    expect([...second.subarray(54)]).toEqual([0x50, 0x8c, 0x3c, 0x3c, 0xc8, 0xf0, 0, 0]);
  });
});

it("its objects packed together, as Word and Excel save them; one that's been changed since says the last of it", async () => {
  const parts: [number, string][] = [[1, "<</Type/Catalog/Pages 2 0 R>>"], [2, "<</Type/Pages/Kids[5 0 R]/Count 1/MediaBox[0 0 612 792]>>"], [3, "<</Type/Font/Subtype/TrueType/BaseFont/Arial/Encoding/WinAnsiEncoding>>"], [5, "<</Type/Page/Parent 2 0 R/Contents 6 0 R/Resources<</Font<</F1 3 0 R>>>>>>"]];
  let at = 0;
  const head = parts.map(([no, one]) => { const said = `${no} ${at}`; at += one.length + 1; return said; }).join(" ") + " ";
  const list = await packed(latin(head + parts.map(([, one]) => one).join("\n")));
  const page = (price: string) => say(50, 700, "Pork dumplings") + say(400, 700, price) + say(50, 680, "Lemon tart") + say(400, 680, "$6.50");
  const file = latin(`%PDF-1.7\n9 0 obj\n${stream(`/Type/ObjStm/N ${parts.length}/First ${head.length}/Filter/FlateDecode`, list)}\nendobj\n6 0 obj\n${stream("", page("$20.00"))}\nendobj\n8 0 obj<</Type/XRef/Root 1 0 R>>endobj\n6 0 obj\n${stream("/Filter/FlateDecode", await packed(latin(page("$22.00"))))}\nendobj\n%%EOF`);
  expect(await goods(file.buffer as ArrayBuffer)).toEqual(["Pork dumplings $22", "Lemon tart $6.5"]);
});

it("what can't be read says why: a scan, one that's protected, one that's no more than its beginning", async () => {
  expect(await trouble(pdf(["q 612 0 0 792 0 0 cm /P0 Do Q"], { more: { 30: stream("/Subtype/Image/Width 4/Height 4/Filter/DCTDecode", "") }, on: "/XObject<</P0 30 0 R>>" }))).toBe("pdf");
  expect(await trouble(latin("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj trailer<</Root 1 0 R/Encrypt 7 0 R>>").buffer as ArrayBuffer)).toBe("locked");
  expect(await trouble(latin("%PDF-1.4\n").buffer as ArrayBuffer)).toBe("pdf");
});
