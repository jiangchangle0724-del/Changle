// An Office file taken apart (T190, T191): Excel's .xlsx and Word's .docx are a zip of XML files, with the pictures in them as
// they are. No library: a browser can unfold what's in a zip, and as much XML as a price list needs is a few patterns.
// For src/engine/table-file.ts and table-pictures.ts.

/** Why a file can't be read: Excel's or Word's from before 2007; one with a password; Apple's Numbers; a PDF that's pictures of pages, with nothing written in it; a picture; another kind; too large; nothing in it; a browser too old to open one. */
export type TableTrouble = "old" | "locked" | "numbers" | "pdf" | "picture" | "kind" | "large" | "empty" | "browser";
export class TableError extends Error {
  constructor(readonly why: TableTrouble) {
    super(why);
  }
}

/** The most any one part of a file may unfold to. */
const PART_MAX = 40_000_000;

interface Part {
  method: number;
  packed: number;
  size: number;
  at: number;
}
export interface Office {
  has: (name: string) => boolean;
  /** One of its parts, or null where there's none by that name. */
  bytes: (name: string) => Promise<Uint8Array<ArrayBuffer> | null>;
  /** …as text; "" for none. */
  text: (name: string) => Promise<string>;
  /** Where a part's r:id's lead, as names of other parts. */
  links: (name: string) => Promise<Map<string, string>>;
}

/** What's in a zip, by name (its list is at its end). */
function partsOf(bytes: Uint8Array, view: DataView): Map<string, Part> {
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new TableError("kind");
  const parts = new Map<string, Part>();
  let at = view.getUint32(end + 16, true);
  for (let n = view.getUint16(end + 10, true); n > 0 && at + 46 <= bytes.length && view.getUint32(at, true) === 0x02014b50; n--) {
    const [name, extra, note] = [28, 30, 32].map((place) => view.getUint16(at + place, true));
    parts.set(new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + name)), { method: view.getUint16(at + 10, true), packed: view.getUint32(at + 20, true), size: view.getUint32(at + 24, true), at: view.getUint32(at + 42, true) });
    at += 46 + name + extra + note;
  }
  return parts;
}

export function opened(bytes: Uint8Array<ArrayBuffer>): Office {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts = partsOf(bytes, view);
  const office: Office = {
    has: (name) => parts.has(name),
    async bytes(name) {
      const part = parts.get(name);
      if (!part) return null;
      if (part.size > PART_MAX || part.at + 30 > bytes.length) throw new TableError("kind");
      const from = part.at + 30 + view.getUint16(part.at + 26, true) + view.getUint16(part.at + 28, true);
      const packed = bytes.slice(from, from + part.packed);
      if (part.method === 0) return packed;
      if (part.method !== 8) throw new TableError("kind");
      if (typeof DecompressionStream === "undefined") throw new TableError("browser");
      const reader = new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      for (let next = await reader.read(); !next.done; next = await reader.read()) {
        // (it said it was smaller)
        if ((size += next.value.length) > PART_MAX) throw new TableError("kind");
        chunks.push(next.value);
      }
      const whole = new Uint8Array(size);
      let at = 0;
      for (const chunk of chunks) {
        whole.set(chunk, at);
        at += chunk.length;
      }
      return whole;
    },
    text: async (name) => new TextDecoder().decode((await office.bytes(name)) ?? new Uint8Array()),
    async links(name) {
      const cut = name.lastIndexOf("/") + 1;
      const xml = await office.text(`${name.slice(0, cut)}_rels/${name.slice(cut)}.rels`);
      return new Map(
        [...every(xml, "Relationship")].map(({ tag }) => {
          const to = said(tag, "Target") ?? "";
          // ("../media/image1.png", from where the part itself is)
          const path = (to.startsWith("/") ? to.slice(1) : name.slice(0, cut) + to).split("/").reduce<string[]>((steps, step) => (step === ".." ? steps.slice(0, -1) : step === "." ? steps : [...steps, step]), []);
          return [said(tag, "Id") ?? "", path.join("/")];
        }),
      );
    },
  };
  return office;
}

// ---------- its XML ----------

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
export const unescaped = (text: string): string => text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex: string, dec: string, name: string) => (hex || dec ? String.fromCodePoint(Math.min(0x10ffff, parseInt(hex ?? dec, hex ? 16 : 10))) : (NAMED[name] ?? all)));
/** Every <name …>…</name> in it, or <name …/>: what its tag says, and what's inside. (Some programs write every name with a prefix: <x:row>.) */
export function* every(xml: string, name: string): Generator<{ tag: string; inside: string }> {
  const find = new RegExp(`<(?:\\w+:)?${name}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`, "g");
  for (let m = find.exec(xml); m; m = find.exec(xml)) yield { tag: m[1] ?? "", inside: m[2] ?? "" };
}
/** The first of them; empty where there's none. */
export const first = (xml: string, name: string): { tag: string; inside: string } => every(xml, name).next().value ?? { tag: "", inside: "" };
export const said = (tag: string, name: string): string | null => {
  const m = new RegExp(`(?:^|\\s)(?:\\w+:)?${name}="([^"]*)"`).exec(tag);
  return m ? unescaped(m[1]) : null;
};
export const on = (tag: string, name: string): boolean => /^(?:1|true)$/.test(said(tag, name) ?? "");
/** The words in it, run after run (how a character is read aloud isn't one of them). */
export const words = (xml: string): string => unescaped([...every(xml.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, ""), "t")].map(({ inside }) => inside).join(""));
