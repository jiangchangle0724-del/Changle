// Pictures as the pages of a PDF (src/client/pdf.ts): where the table at its end says each object starts, it does, and
// every picture is in it byte for byte. (What a reader makes of it was looked at with poppler.)
import { describe, expect, it } from "vitest";
import { pdfOf } from "../src/client/pdf";

const latin = (bytes: Uint8Array) => Array.from(bytes, (one) => String.fromCharCode(one)).join("");
const PAGES = [new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]), new Uint8Array([0xff, 0xd8, 0x0a, 0x25, 0xff, 0xd9])];

describe("a PDF of pictures", () => {
  it("has a page for each, on Letter paper, and says where everything starts", async () => {
    const file = pdfOf(PAGES, 2550, 3300);
    expect(file.type).toBe("application/pdf");
    const text = latin(new Uint8Array(await file.arrayBuffer()));
    expect(text.startsWith("%PDF-1.4\n")).toBe(true);
    expect(text.endsWith("%%EOF\n")).toBe(true);
    expect(text).toContain("/Type /Pages /Count 2 /Kids [3 0 R 6 0 R]");
    expect(text.match(/\/MediaBox \[0 0 612 792\]/g)).toHaveLength(2);
    for (const page of PAGES) expect(text).toContain(`/Width 2550 /Height 3300 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.length} >>\nstream\n${latin(page)}\nendstream`);
    const table = Number(/startxref\n(\d+)\n/.exec(text)![1]);
    const [head, free, ...starts] = text.slice(table).split("\n").slice(1);
    expect(text.slice(table, table + 5)).toBe("xref\n");
    expect(head).toBe("0 9");
    expect(free).toBe("0000000000 65535 f ");
    for (let n = 1; n <= 8; n++) expect(text.slice(Number(starts[n - 1].slice(0, 10)))).toMatch(new RegExp(`^${n} 0 obj\\n`));
  });
});
