// Pictures as the pages of one PDF, made on the phone or the computer itself: every page is US Letter (what printers
// here take) or as large as is said, with one JPEG over all of it. For things to print (桌码's codes, T91; 袋子标签, T142):
// one file for the printer, or for a print shop, however many pages there are.
const LETTER = [8.5, 11] as const;
type Bytes = Uint8Array<ArrayBuffer>;

/** `pages`: whole JPEG files, each `width` by `height` dots; `paper`, in inches. */
export function pdfOf(pages: readonly Bytes[], width: number, height: number, paper: readonly [w: number, h: number] = LETTER): Blob {
  const [WIDE, HIGH] = paper.map((inches) => Math.round(inches * 72));
  const text = new TextEncoder();
  const parts: Bytes[] = [];
  let size = 0;
  const put = (part: string | Bytes) => {
    const bytes = typeof part === "string" ? text.encode(part) : part;
    parts.push(bytes);
    size += bytes.length;
  };
  // where each object starts, which the table at the end says
  const starts: number[] = [];
  const object = (body: () => void) => {
    starts.push(size);
    put(`${starts.length} 0 obj\n`);
    body();
    put("\nendobj\n");
  };
  const stream = (head: string, bytes: string | Bytes) => {
    put(`<< ${head}/Length ${bytes.length} >>\nstream\n`);
    put(bytes);
    put("\nendstream");
  };
  put("%PDF-1.4\n");
  // (bytes above 127, so that whatever carries it doesn't take it for plain text)
  put(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  object(() => put("<< /Type /Catalog /Pages 2 0 R >>"));
  object(() => put(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, n) => `${3 + n * 3} 0 R`).join(" ")}] >>`));
  pages.forEach((jpeg, n) => {
    const at = 3 + n * 3;
    object(() => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${WIDE} ${HIGH}] /Resources << /XObject << /P ${at + 2} 0 R >> >> /Contents ${at + 1} 0 R >>`));
    object(() => stream("", `q ${WIDE} 0 0 ${HIGH} 0 0 cm /P Do Q`));
    object(() => stream(`/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode `, jpeg));
  });
  const table = size;
  put(`xref\n0 ${starts.length + 1}\n0000000000 65535 f \n${starts.map((at) => `${String(at).padStart(10, "0")} 00000 n \n`).join("")}`);
  put(`trailer\n<< /Size ${starts.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  return new Blob(parts, { type: "application/pdf" });
}
