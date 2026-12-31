// 价目表文件 (T190, src/engine/table-file.ts): a price list as the file it is, read into the text its rows would be. The
// files here are put together part by part, as Excel, Google Sheets, WPS and Word write them (tests/e2e/table-file.spec.ts
// has whole ones, saved by such programs). Every shop, good and price is made up.
import { describe, expect, it } from "vitest";
import { readList } from "../src/engine/paste";
import { FILE_MAX, TableError, tableOf } from "../src/engine/table-file";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
async function deflated(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
}
/** A zip of these parts; `stored`: as they are, not packed; `says`: how large a part claims to be. */
async function zip(parts: Record<string, string | Uint8Array>, { stored = false, says = 0 } = {}): Promise<ArrayBuffer> {
  const chunks: Uint8Array[] = [];
  const list: Uint8Array[] = [];
  let at = 0;
  for (const [name, text] of Object.entries(parts)) {
    const [title, whole] = [bytes(name), typeof text === "string" ? bytes(text) : text];
    const packed = stored ? whole : await deflated(whole);
    const facts = (view: DataView, from: number) => {
      view.setUint16(from, stored ? 0 : 8, true);
      view.setUint32(from + 10, packed.length, true);
      view.setUint32(from + 14, says || whole.length, true);
      view.setUint16(from + 18, title.length, true);
    };
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true);
    facts(head, 8);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    facts(entry, 10);
    entry.setUint32(42, at, true);
    chunks.push(new Uint8Array(head.buffer), title, packed);
    list.push(new Uint8Array(entry.buffer), title);
    at += 30 + title.length + packed.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(10, Object.keys(parts).length, true);
  end.setUint32(16, at, true);
  return new Blob([...chunks, ...list, new Uint8Array(end.buffer)]).arrayBuffer();
}
/** A workbook of these sheets: each its rows' XML, and what stands around them. */
const book = (sheets: { name: string; hidden?: boolean; rows: string; cols?: string; merged?: string[] }[], { strings = [] as string[], styles = "" } = {}) => ({
  "xl/workbook.xml": `<?xml version="1.0"?><workbook xmlns:r="r"><sheets>${sheets.map((one, n) => `<sheet name="${one.name}" sheetId="${n + 1}"${one.hidden ? ' state="hidden"' : ""} r:id="rId${n + 1}"/>`).join("")}</sheets></workbook>`,
  "xl/_rels/workbook.xml.rels": `<Relationships>${sheets.map((_, n) => `<Relationship Id="rId${n + 1}" Type="worksheet" Target="${n % 2 ? "/xl/" : ""}worksheets/sheet${n + 1}.xml"/>`).join("")}</Relationships>`,
  ...(strings.length > 0 && { "xl/sharedStrings.xml": `<sst>${strings.map((one) => `<si>${one}</si>`).join("")}</sst>` }),
  ...(styles && { "xl/styles.xml": styles }),
  ...Object.fromEntries(sheets.map((one, n) => [`xl/worksheets/sheet${n + 1}.xml`, `<worksheet>${one.cols ? `<cols>${one.cols}</cols>` : ""}<sheetData>${one.rows}</sheetData>${one.merged ? `<mergeCells count="${one.merged.length}">${one.merged.map((ref) => `<mergeCell ref="${ref}"/>`).join("")}</mergeCells>` : ""}</worksheet>`])),
});
/** A row of cells: a string is written into it, a number as it's kept, null left out. */
const row = (no: number, cells: (string | number | null)[], more = "") => `<row r="${no}"${more}>${cells.map((cell, n) => (cell === null ? "" : typeof cell === "number" ? `<c r="${String.fromCharCode(65 + n)}${no}"><v>${cell}</v></c>` : `<c r="${String.fromCharCode(65 + n)}${no}" t="inlineStr"><is><t>${cell}</t></is></c>`)).join("")}</row>`;
const lines = async (file: ArrayBuffer): Promise<string[]> => (await tableOf(file)).text.split("\n").map((line) => line.replace(/\t/g, " | "));
const trouble = (file: ArrayBuffer) => tableOf(file).then(() => "read", (e: unknown) => (e instanceof TableError ? e.why : e));

describe("Excel", () => {
  it("shared words in pieces, how a number's shown, a day, and a sum that isn't quite one", async () => {
    const strings = ["<t>阿梅的家常菜 价目表</t>", "<t>品名</t>", "<t>单价</t>", "<t>备注</t>", '<r><rPr><b/></rPr><t>手工</t></r><r><t xml:space="preserve">水饺 </t></r><rPh sb="0" eb="1"><t>しゅこう</t></rPh>', "<t>冷冻 &amp; 现包 &lt;50个&gt;</t>", "<t>五花肉</t>"];
    const styles = `<styleSheet><numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00&quot;/磅&quot;"/><numFmt numFmtId="165" formatCode="yyyy&quot;年&quot;m&quot;月&quot;d&quot;日&quot;"/><numFmt numFmtId="166" formatCode="[$-1009]#,##0.00"/></numFmts><cellStyleXfs><xf numFmtId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0"/><xf numFmtId="44" applyNumberFormat="1"><alignment/></xf><xf numFmtId="164"/><xf numFmtId="165"/><xf numFmtId="166"/></cellXfs></styleSheet>`;
    const rows = `<row r="1"><c r="A1" t="s"><v>0</v></c></row><row r="2"><c r="A2" s="3"><v>46376</v></c></row><row r="4"><c r="A4" t="s"><v>1</v></c><c r="B4" t="s"><v>2</v></c><c r="C4" t="s"><v>3</v></c></row><row r="5"><c r="A5" t="s"><v>4</v></c><c r="B5" s="1"><v>22</v></c><c r="C5" t="s"><v>5</v></c></row><row r="6"><c r="A6" t="s"><v>6</v></c><c r="B6" s="2"><f>B5*0.4</f><v>8.990000000000002</v></c><c r="C6" s="4"/></row><row r="7"><c r="A7" t="str"><f>"牛"&amp;"腩"</f><v>牛腩</v></c><c r="B7" s="4"><v>12.99</v></c><c r="C7" t="e"><v>#N/A</v></c></row>`;
    expect(await lines(await zip(book([{ name: "Sheet1", rows }], { strings, styles })))).toEqual(["阿梅的家常菜 价目表", "2026-12-20", "品名 | 单价 | 备注", "手工水饺 | $22 | 冷冻 & 现包 <50个>", "五花肉 | $8.99/磅", "牛腩 | 12.99"]);
  });

  it("what's hidden stays hidden: a column of what it costs, a row, a sheet", async () => {
    const file = await zip(book([
      { name: "饺子", cols: '<col min="1" max="1" width="20"/><col min="2" max="3" width="9" hidden="1"/>', rows: row(1, ["品名", "进价", "供应商", "售价"]) + row(2, ["水饺", 11.5, "某某", 22]) + row(3, ["锅贴", 9, "某某", 18], ' hidden="1"') + row(4, ["馄饨", 8, "某某", 16]) },
      { name: "成本", hidden: true, rows: row(1, ["品名", "价格"]) + row(2, ["不该出现", 1]) },
    ]));
    expect(await lines(file)).toEqual(["品名 | 售价", "水饺 | 22", "馄饨 | 16"]);
  });

  it("several sheets, each under its name; one cell down over several rows is said on each", async () => {
    const file = await zip(book([
      { name: "热菜 &amp; 汤", rows: row(1, ["分类", "菜名", "价格"]) + row(2, ["热菜", "红烧肉", 18]) + row(3, [null, "排骨", 16]) + row(4, ["汤", "鸡汤", 14]), merged: ["A2:A3", "B9:C9"] },
      { name: "Sheet2", rows: row(1, ["菜名", "价格"]) + row(2, ["拍黄瓜", 8]) },
    ]), );
    expect(await lines(file)).toEqual(["== 热菜 & 汤 ==", "分类 | 菜名 | 价格", "热菜 | 红烧肉 | 18", "热菜 | 排骨 | 16", "汤 | 鸡汤 | 14", "菜名 | 价格", "拍黄瓜 | 8"]);
  });

  it("written by other programs: every name with a prefix, cells with no place of their own, parts not packed", async () => {
    const file = await zip({
      "xl/workbook.xml": '<x:workbook xmlns:x="x" xmlns:r="r"><x:sheets><x:sheet name="Items" sheetId="1" r:id="R1"/></x:sheets></x:workbook>',
      "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Type="worksheet" Target="worksheets/sheet1.xml" Id="R1"/></Relationships>',
      "xl/worksheets/sheet1.xml": '<x:worksheet><x:sheetData><x:row><x:c t="inlineStr"><x:is><x:t>Item</x:t></x:is></x:c><x:c t="inlineStr"><x:is><x:t>Price</x:t></x:is></x:c></x:row><x:row><x:c t="inlineStr"><x:is><x:t>Bagel</x:t></x:is></x:c><x:c><x:v>2.5</x:v></x:c></x:row></x:sheetData></x:worksheet>',
    }, { stored: true });
    expect(await lines(file)).toEqual(["Item | Price", "Bagel | 2.5"]);
  });

  it("a shop system's own file: its codes and links go, and what it isn't counting isn't sold out", async () => {
    const head = "Title,URL handle,Description,Vendor,Product category,Type,Tags,Published on online store,Status,SKU,Barcode,Option1 name,Option1 value,Option1 LinkedTo,Price,Price / International,Compare-at price,Cost per item,Charge tax,Inventory tracker,Inventory quantity,Weight value (grams),Requires shipping,Product image URL,Image position,SEO title";
    const file = `${head}
Chili oil,chili-oil,"<p>Made in <strong>small</strong> batches.</p>
<ul><li>Not &quot;too&quot; hot</li></ul>",Amei,"Food, Beverages & Tobacco > Condiments",,"hot, sauce",TRUE,Active,C1,,Size,250 ml,,9.00,,11.00,3.10,TRUE,shopify,12,300,TRUE,https://shop.example/1.jpg,1,
,chili-oil,,,,,,,,C2,,,500 ml,,16.00,,,5.00,TRUE,shopify,0,600,TRUE,,,
,chili-oil,,,,,,,,,,,,,,,,,,,,,,https://shop.example/2.jpg,2,
Gift box,gift-box,Four jars &amp; a card,Amei,,Gifts,,TRUE,Active,G1,,Title,Default Title,,48.00,,,20.00,TRUE,,0,0,TRUE,,,
`;
    const { text } = await tableOf(await new Blob([file]).arrayBuffer());
    expect(text).not.toMatch(/https|chili-oil|C1|TRUE|Amei/);
    const { goods, left, unused } = readList(text);
    expect(goods.map((one) => [one.section, one.name, one.variant, one.price, one.compareAt, one.stock, one.out, one.detail])).toEqual([
      ["Condiments", "Chili oil", "250 ml", 900, 1100, 12, false, 'Made in small batches. Not "too" hot'],
      ["Condiments", "Chili oil", "500 ml", 1600, null, 0, true, ""],
      ["Gifts", "Gift box", "", 4800, null, null, false, "Four jars & a card"],
    ]);
    expect([left, unused]).toEqual([[], ["Cost per item"]]);
  });
});

describe("the pictures in it: each good comes with its own (src/engine/table-pictures.ts)", () => {
  // (a picture is told by how it begins; `n` tells these apart)
  const png = (n: number) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, n]);
  const jpg = (n: number) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, n]);
  const rels = (...to: string[]) => `<Relationships>${to.map((target, n) => `<Relationship Id="rId${n + 1}" Type="image" Target="${target}"/>`).join("")}</Relationships>`;
  const pic = (id: number, name = "") => `<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${id}" name="${name}"/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${id}"><a:extLst/></a:blip></xdr:blipFill></xdr:pic>`;
  const corner = (name: string, col: number, row: number, down = 0) => `<xdr:${name}><xdr:col>${col}</xdr:col><xdr:colOff>9525</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>${down}</xdr:rowOff></xdr:${name}>`;
  /** Which picture each good has, by the last byte of it. */
  const shown = async (file: ArrayBuffer) => {
    const { text, pictures } = await tableOf(file);
    const each = await Promise.all(pictures.map(async (one) => [one.type, new Uint8Array(await one.arrayBuffer()).at(-1)]));
    return readList(text).goods.map((good) => [good.name, good.variant, good.price, good.picture ? each[good.picture - 1] : null]);
  };

  it("floating over the cells: in the row its middle is in, however it hangs over the next", async () => {
    const parts = book([{ name: "a", rows: row(1, ["图片", "品名", "价格"]) + [["水饺", 22], ["扣肉", 18], ["鸡汤", 14], ["排骨", 16]].map(([name, price], n) => row(n + 2, [null, name, price], ' ht="60" customHeight="1"')).join("") }]);
    const sheet = "xl/worksheets/sheet1.xml";
    const file = await zip({
      ...parts,
      [sheet]: (parts as Record<string, string>)[sheet].replace("</worksheet>", '<drawing r:id="rId1"/></worksheet>'),
      "xl/worksheets/_rels/sheet1.xml.rels": rels("../drawings/drawing1.xml"),
      // (60 points a row are 762,000 of these: the second hangs from the foot of one row over most of the next, and is that one's)
      "xl/drawings/drawing1.xml": `<xdr:wsDr><xdr:twoCellAnchor editAs="oneCell">${corner("from", 0, 1, 20_000)}${corner("to", 0, 1, 700_000)}${pic(2)}</xdr:twoCellAnchor><xdr:twoCellAnchor>${corner("from", 0, 2 - 1, 740_000)}${corner("to", 0, 2, 700_000)}${pic(1)}</xdr:twoCellAnchor><xdr:oneCellAnchor>${corner("from", 0, 3, 700_000)}<xdr:ext cx="700000" cy="690000"/>${pic(3)}</xdr:oneCellAnchor></xdr:wsDr>`,
      "xl/drawings/_rels/drawing1.xml.rels": rels("../media/image1.jpeg", "/xl/media/image2.png", "../media/image3.png"),
      "xl/media/image1.jpeg": jpg(1), "xl/media/image2.png": png(2), "xl/media/image3.png": png(3),
    });
    expect(await shown(file)).toEqual([["水饺", "", 2200, ["image/png", 2]], ["扣肉", "", 1800, ["image/jpeg", 1]], ["鸡汤", "", 1400, null], ["排骨", "", 1600, ["image/png", 3]]]);
  });

  it("put in the cells by WPS, one over the rows of its sizes, and one Windows alone can draw", async () => {
    const image = (no: number, id: string) => `<c r="A${no}" t="str"><f>_xlfn.DISPIMG("${id}",1)</f><v>=DISPIMG(&quot;${id}&quot;,1)</v></c>`;
    const line = (no: number, first: string, cells: (string | number | null)[]) => row(no, [null, ...cells]).replace(`<row r="${no}">`, `<row r="${no}">${first}`);
    const file = await zip({
      ...book([{ name: "a", rows: row(1, ["图片", "品名", "规格", "价格"]) + line(2, image(2, "ID_AA"), ["泡菜", "500g", 9]) + line(3, "", ["泡菜", "1kg", 16]) + line(4, image(4, "ID_BB"), ["萝卜", "500g", 7]) + line(5, image(5, "ID_CC"), ["海带", "500g", 6]), merged: ["A2:A3"] }]),
      "xl/cellimages.xml": `<etc:cellImages xmlns:etc="etc">${["ID_BB", "ID_AA", "ID_CC"].map((id, n) => `<etc:cellImage>${pic(n + 1, id)}</etc:cellImage>`).join("")}</etc:cellImages>`,
      "xl/_rels/cellimages.xml.rels": rels("media/image1.png", "media/image2.jpeg", "media/image3.emf"),
      "xl/media/image1.png": png(1), "xl/media/image2.jpeg": jpg(2), "xl/media/image3.emf": new Uint8Array([1, 0, 0, 0, 9]),
    });
    expect(await shown(file)).toEqual([["泡菜", "500 g", 900, ["image/jpeg", 2]], ["泡菜", "1 kg", 1600, null], ["萝卜", "", 700, ["image/png", 1]], ["海带", "", 600, null]]);
  });

  it("put in the cells by Excel: by the number on the cell, through three lists", async () => {
    const file = await zip({
      ...book([{ name: "a", rows: `<row r="1"><c r="A1" t="inlineStr"><is><t>Item</t></is></c><c r="B1" t="inlineStr"><is><t>Price</t></is></c><c r="C1" t="inlineStr"><is><t>Photo</t></is></c></row>${[["Bagel", 2.5, 2], ["Rye", 9, 1]].map(([name, price, vm], n) => `<row r="${n + 2}"><c r="A${n + 2}" t="inlineStr"><is><t>${name}</t></is></c><c r="B${n + 2}"><v>${price}</v></c><c r="C${n + 2}" t="e" vm="${vm}"><v>#VALUE!</v></c></row>`).join("")}` }]),
      "xl/metadata.xml": '<metadata><metadataTypes count="1"><metadataType name="XLRICHVALUE"/></metadataTypes><futureMetadata name="XLRICHVALUE" count="2"><bk><extLst><ext><xlrd:rvb i="0"/></ext></extLst></bk><bk><extLst><ext><xlrd:rvb i="1"/></ext></extLst></bk></futureMetadata><valueMetadata count="2"><bk><rc t="1" v="0"/></bk><bk><rc t="1" v="1"/></bk></valueMetadata></metadata>',
      "xl/richData/rdrichvalue.xml": '<rvData count="2"><rv s="0"><v>1</v><v>5</v></rv><rv s="0"><v>0</v><v>5</v></rv></rvData>',
      "xl/richData/richValueRel.xml": '<richValueRels><rel r:id="rId1"/><rel r:id="rId2"/></richValueRels>',
      "xl/richData/_rels/richValueRel.xml.rels": rels("../media/image1.png", "../media/image2.png"),
      "xl/media/image1.png": png(1), "xl/media/image2.png": png(2),
    });
    // (the first cell's number is 2: the second value, whose first field is link 0)
    expect(await shown(file)).toEqual([["Bagel", "", 250, ["image/png", 1]], ["Rye", "", 900, ["image/png", 2]]]);
  });

  it("in a Word menu's table, or between its lines, over the good or under it; the shop's own at the top is nobody's", async () => {
    const cell = (text: string) => `<w:tc><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:tc>`;
    const image = (n: number) => `<w:tc><w:p><w:r><w:drawing><wp:inline><a:graphic><pic:pic><pic:blipFill><a:blip r:embed="rId${n}"/></pic:blipFill></pic:pic></a:graphic></wp:inline></w:drawing></w:r></w:p></w:tc>`;
    const file = await zip({
      "word/document.xml": `<w:document><w:body><w:tbl><w:tr>${cell("菜名")}${cell("价格")}${cell("")}</w:tr><w:tr>${cell("红烧肉")}${cell("$18")}${image(2)}</w:tr><w:tr>${cell("排骨")}${cell("$16")}${image(1)}</w:tr></w:tbl></w:body></w:document>`,
      "word/_rels/document.xml.rels": rels("media/image1.png", "media/image2.png"),
      "word/media/image1.png": png(1), "word/media/image2.png": png(2),
    });
    expect(await shown(file)).toEqual([["红烧肉", "", 1800, ["image/png", 2]], ["排骨", "", 1600, ["image/png", 1]]]);
    const said = (text: string) => `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`;
    const own = (n: number) => image(n).replace(/^<w:tc>|<\/w:tc>$/g, "");
    const menu = (...lines: string[]) => zip({ "word/document.xml": `<w:document><w:body>${lines.join("")}</w:body></w:document>`, "word/_rels/document.xml.rels": rels("media/image1.png", "media/image2.png", "media/image3.png"), "word/media/image1.png": png(1), "word/media/image2.png": png(2), "word/media/image3.png": png(3) });
    const [pork, ribs] = [["红烧肉", "", 1800, ["image/png", 2]], ["排骨", "", 1600, ["image/png", 3]]];
    const over = await menu(own(1), said("阿婆私房菜"), own(2), said("红烧肉 $18"), said("小火慢炖"), own(3), said("排骨 $16"));
    expect(await shown(over)).toEqual([pork, ribs]);
    expect((await tableOf(over)).text).toBe("阿婆私房菜\n〔1〕\n红烧肉 $18\n小火慢炖\n〔2〕\n排骨 $16");
    expect(await shown(await menu(said("阿婆私房菜"), said("红烧肉 $18"), own(2), said("排骨 $16"), own(3)))).toEqual([pork, ribs]);
  });

  it("in a column that's hidden, it's hidden", async () => {
    const parts = book([{ name: "a", cols: '<col min="1" max="1" hidden="1"/>', rows: row(1, ["图", "品名", "价格"]) + row(2, [null, "水饺", 22]) + row(3, [null, "扣肉", 18]) }]) as Record<string, string>;
    const sheet = "xl/worksheets/sheet1.xml";
    const { text, pictures } = await tableOf(await zip({ ...parts, [sheet]: parts[sheet].replace("</worksheet>", '<drawing r:id="rId1"/></worksheet>'), "xl/worksheets/_rels/sheet1.xml.rels": rels("../drawings/drawing1.xml"), "xl/drawings/drawing1.xml": `<xdr:wsDr><xdr:oneCellAnchor>${corner("from", 0, 1)}<xdr:ext cx="1" cy="100"/>${pic(1)}</xdr:oneCellAnchor></xdr:wsDr>`, "xl/drawings/_rels/drawing1.xml.rels": rels("../media/image1.png"), "xl/media/image1.png": png(1) }));
    expect([text, pictures]).toEqual(["品名\t价格\n水饺\t22\n扣肉\t18", []]);
  });
});

it("Word: its lines, and its tables' rows", async () => {
  const p = (text: string) => `<w:p w:rsidR="1"><w:pPr><w:jc/></w:pPr><w:r><w:t>${text}</w:t></w:r></w:p>`;
  const tr = (...cells: string[]) => `<w:tr><w:trPr/>${cells.map((cell) => `<w:tc><w:tcPr/>${p(cell)}</w:tc>`).join("")}</w:tr>`;
  const file = await zip({ "word/document.xml": `<w:document><w:body>${p("阿婆私房菜 周末菜单")}<w:tbl><w:tblPr/>${tr("菜名", "价格")}${tr("红烧肉", "$18")}</w:tbl>${p("点心")}<w:p/><w:tbl>${tr("虾饺（8只）", "9")}${tr("烧卖", "8")}</w:tbl>${p("1.<w:tab/>麻球").replace("1.<w:tab/>", "1.</w:t><w:tab/><w:t>")}</w:body></w:document>` });
  expect(await lines(file)).toEqual(["阿婆私房菜 周末菜单", "菜名 | 价格", "红烧肉 | $18", "点心", "虾饺（8只） | 9", "烧卖 | 8", "1. 麻球"]);
});

describe("a .csv, or any text", () => {
  const of = (text: string) => new Blob([text]).arrayBuffer();
  it("commas, semicolons and tabs; quotes with any of them in", async () => {
    expect(await lines(await of('\ufeff品名,单价,说明\r\n"牛腩, 切块",12.99,"他说""好吃""\n要解冻"\r\n葱油饼,10,\r\n'))).toEqual(["品名 | 单价 | 说明", '牛腩, 切块 | 12.99 | 他说"好吃" 要解冻', "葱油饼 | 10"]);
    expect(await lines(await of("Item;Price\nBagel, plain;2.5"))).toEqual(["Item | Price", "Bagel, plain | 2.5"]);
    expect(await lines(await of("水饺\t22\n扣肉\t18"))).toEqual(["水饺 | 22", "扣肉 | 18"]);
    // (a list as somebody typed it is left as it is)
    expect(await lines(await of("周末小厨房, 列治文\n1. 水饺 $22\n2. 扣肉, 冷冻 $18\n3. 鸡汤 $14"))).toEqual(["周末小厨房, 列治文", "1. 水饺 $22", "2. 扣肉, 冷冻 $18", "3. 鸡汤 $14"]);
  });
  it("what some systems call .xls: a web page's table, a workbook in one file of XML", async () => {
    expect(await lines(await of('<html><head><meta charset="utf-8"></head><body><TABLE border=1><tr><th>品名</th><th>价格</th></tr><tr><td class="a">水饺&nbsp;<b>50个</b></td><td>22</td></tr><tr><td>扣肉<td>18</table></body></html>'))).toEqual(["品名 | 价格", "水饺 50个 | 22", "扣肉 | 18"]);
    expect(await lines(await of('<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns:ss="ss"><Worksheet ss:Name="a"><Table><Row><Cell><Data ss:Type="String">品名</Data></Cell><Cell ss:Index="3"><Data ss:Type="String">价格</Data></Cell></Row><Row><Cell ss:StyleID="s1"><Data ss:Type="String">水饺 &amp; 醋</Data></Cell><Cell ss:Index="3"><Data ss:Type="Number">22</Data></Cell></Row></Table></Worksheet></Workbook>'))).toEqual(["品名 |  | 价格", "水饺 & 醋 |  | 22"]);
  });
  it("in the characters Excel in Chinese writes, and in two bytes each", async () => {
    // 品名,价格 / 水饺,22
    expect(await lines(new Uint8Array([0xc6, 0xb7, 0xc3, 0xfb, 0x2c, 0xbc, 0xdb, 0xb8, 0xf1, 0x0d, 0x0a, 0xcb, 0xae, 0xbd, 0xc8, 0x2c, 0x32, 0x32]).buffer)).toEqual(["品名 | 价格", "水饺 | 22"]);
    const wide = "\ufeff品名\t价格\n水饺\t22";
    expect(await lines(new Uint16Array([...wide].map((ch) => ch.charCodeAt(0))).buffer)).toEqual(["品名 | 价格", "水饺 | 22"]);
  });
});

it("what can't be read says why", async () => {
  const wide = (text: string) => new Uint8Array(new Uint16Array([...text].map((ch) => ch.charCodeAt(0))).buffer);
  const old = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  expect(await trouble(new Uint8Array([...old, ...new Uint8Array(200)]).buffer)).toBe("old");
  expect(await trouble(new Uint8Array([...old, ...wide("EncryptedPackage")]).buffer)).toBe("locked");
  expect(await trouble(await zip({ "Index/Document.iwa": "x" }))).toBe("numbers");
  expect(await trouble(await zip({ "ppt/presentation.xml": "<p/>" }))).toBe("kind");
  expect(await trouble(bytes("%PDF-1.7 …").buffer as ArrayBuffer)).toBe("pdf");
  expect(await trouble(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16]).buffer)).toBe("picture");
  expect(await trouble(new Uint8Array([0, 0, 0, 24, ...bytes("ftypheic")]).buffer)).toBe("picture");
  expect(await trouble(new Uint8Array([1, 2, 0, 3, 0, 0, 7]).buffer)).toBe("kind");
  // (a zip that ends too soon; a part that unfolds to more than any price list)
  expect(await trouble((await zip({ "xl/workbook.xml": "<workbook/>" })).slice(0, 40))).toBe("kind");
  expect(await trouble(await zip(book([{ name: "a", rows: row(1, ["水饺", 22]) }]), { says: 900_000_000 }))).toBe("kind");
  expect(await trouble(new ArrayBuffer(FILE_MAX + 1))).toBe("large");
  expect(await trouble(await zip(book([{ name: "a", rows: "" }])))).toBe("empty");
  expect(await trouble(bytes(" \n ").buffer as ArrayBuffer)).toBe("empty");
});
