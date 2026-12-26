// The pictures in a price list (T191): which row of the sheet each one stands in, so that every good comes with its own.
// Excel has them three ways: floating over the cells (a drawing, held at a corner), put in a cell (Excel's own since 2023, WPS's
// 嵌入单元格 for longer), each kept elsewhere in the file. Where one stands, the text says 〔3〕: the third picture there is
// (src/engine/paste.ts reads that back). For src/engine/table-file.ts.
import { every, first, said, type Office } from "./office";

/** As many as a shop has goods. */
const MOST = 200;
const EACH_MAX = 15_000_000;

/** What a browser can draw, by how it begins; "" for another kind (Windows's own drawings). */
function typeOf(bytes: Uint8Array): string {
  const starts = (...head: number[]) => head.every((byte, at) => bytes[at] === byte);
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x47, 0x49, 0x46)) return "image/gif";
  if (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57) return "image/webp";
  return starts(0x42, 0x4d) ? "image/bmp" : "";
}

/** The pictures come upon, each once. */
export class Pictures {
  readonly all: Blob[] = [];
  private readonly marks = new Map<string, string>();
  constructor(private readonly office: Office) {}
  /** What stands for one in the text; "" for none, or one that can't be drawn. */
  async mark(path: string | undefined): Promise<string> {
    if (!path) return "";
    const known = this.marks.get(path);
    if (known !== undefined) return known;
    const bytes = this.all.length < MOST ? await this.office.bytes(path) : null;
    const type = bytes && bytes.length < EACH_MAX ? typeOf(bytes) : "";
    if (type) this.all.push(new Blob([bytes!], { type }));
    const mark = type ? `〔${this.all.length}〕` : "";
    this.marks.set(path, mark);
    return mark;
  }
}

/** A picture and the cell it's in: its row from 1, its column from 0. */
export interface Placed {
  row: number;
  col: number;
  path: string;
}

/** So much of a drawing's units is a point, which rows are measured in. */
const POINT = 12_700;
/** The ones that float over a sheet: each in the row its middle is in. */
export async function floating(office: Office, sheet: string, xml: string): Promise<Placed[]> {
  const drawing = (await office.links(sheet)).get(said(first(xml, "drawing").tag, "id") ?? "");
  if (!drawing) return [];
  const [drawn, links] = await Promise.all([office.text(drawing), office.links(drawing)]);
  const usual = Number(said(first(xml, "sheetFormatPr").tag, "defaultRowHeight") ?? 15);
  const heights = new Map([...every(xml, "row")].map(({ tag }) => [Number(said(tag, "r")) - 1, Number(said(tag, "ht") ?? usual)]));
  const tall = (row: number): number => (heights.get(row) ?? usual) * POINT;
  const number = (part: string, name: string): number => Number(first(part, name).inside) || 0;
  return [...every(drawn, "twoCellAnchor"), ...every(drawn, "oneCellAnchor")].flatMap(({ inside }): Placed[] => {
    const path = links.get(said(first(inside, "blip").tag, "embed") ?? "");
    if (!path) return [];
    const [from, to] = [first(inside, "from").inside, first(inside, "to").inside];
    let [row, down] = [number(from, "row"), number(from, "rowOff")];
    let long = Number(said(first(inside, "ext").tag, "cy") ?? 0);
    if (to) {
      long = number(to, "rowOff") - down;
      for (let at = row; at < number(to, "row") && at < row + 1_000; at++) long += tall(at);
    }
    down += long / 2;
    while (down > tall(row) && tall(row) > 0) down -= tall(row++);
    return [{ row: row + 1, col: number(from, "col"), path }];
  });
}

/** The ones put in a cell. `named`: WPS's, by the name its formula has for them (DISPIMG("ID_…")); `kept`: Excel's, by the number on the cell (vm). */
export async function inCells(office: Office): Promise<{ named: ReadonlyMap<string, string>; kept: readonly (string | undefined)[] }> {
  const wps = "xl/cellimages.xml";
  const [images, wpsLinks] = await Promise.all([office.text(wps), office.links(wps)]);
  const named = new Map([...every(images, "cellImage")].map(({ inside }) => [said(first(inside, "cNvPr").tag, "name") ?? "", wpsLinks.get(said(first(inside, "blip").tag, "embed") ?? "") ?? ""]));
  // (the number leads to a value, that to a rich one, and that to a link)
  const rels = "xl/richData/richValueRel.xml";
  const [meta, values, links, to] = await Promise.all([office.text("xl/metadata.xml"), office.text("xl/richData/rdrichvalue.xml"), office.text(rels), office.links(rels)]);
  const rich = [...every([...every(meta, "futureMetadata")].find(({ tag }) => said(tag, "name") === "XLRICHVALUE")?.inside ?? "", "bk")].map(({ inside }) => Number(said(first(inside, "rvb").tag, "i")));
  const which = [...every(values, "rv")].map(({ inside }) => Number(first(inside, "v").inside));
  const paths = [...every(links, "rel")].map(({ tag }) => to.get(said(tag, "id") ?? ""));
  const kept = [...every(first(meta, "valueMetadata").inside, "bk")].map(({ inside }) => paths[which[rich[Number(said(first(inside, "rc").tag, "v"))]]]);
  return { named, kept };
}
