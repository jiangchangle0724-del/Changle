// A PDF taken apart (T192): its objects, wherever they are in the file, and what its streams hold, unpacked. No library: the
// usual one is half a megabyte, and a price list needs only its words and its pictures. For src/engine/pdf.ts (what's drawn)
// and pdf-pictures.ts.
import { TableError } from "./office";

/** A name ("/Type") is a string with its slash; words are bytes; a reference is the number of an object. */
export type Obj = null | boolean | number | string | Uint8Array | Ref | Op | Obj[] | Dict | Stream;
export type Dict = Map<string, Obj>;
class Ref {
  constructor(readonly no: number) {}
}
/** A bare word: what draws something, or "obj", "stream". */
export class Op {
  constructor(readonly op: string) {}
}
export class Stream {
  constructor(readonly dict: Dict, readonly from: number) {}
}
const OBJECTS_MOST = 200_000;

// ---------- its marks ----------

export const SPACE = new Set([0, 9, 10, 12, 13, 32]);
const ENDS = new Set([0, 9, 10, 12, 13, 32, 40, 41, 60, 62, 91, 93, 123, 125, 47, 37]);
const hexOf = (ch: number): number => (ch >= 48 && ch <= 57 ? ch - 48 : ch >= 65 && ch <= 70 ? ch - 55 : ch >= 97 && ch <= 102 ? ch - 87 : -1);
const ESCAPED: Record<number, number> = { 110: 10, 114: 13, 116: 9, 98: 8, 102: 12 };

/** Reads one thing after another. `refs`: "12 0 R" is a reference (not where things are drawn). */
export class Reader {
  constructor(readonly bytes: Uint8Array, public at = 0, readonly refs = true) {}
  private skip(): void {
    for (; this.at < this.bytes.length; this.at++) {
      const ch = this.bytes[this.at];
      if (ch === 37) while (this.at < this.bytes.length && this.bytes[this.at] !== 10 && this.bytes[this.at] !== 13) this.at++;
      else if (!SPACE.has(ch)) return;
    }
  }
  private bare(): string {
    const from = this.at;
    while (this.at < this.bytes.length && !ENDS.has(this.bytes[this.at])) this.at++;
    let text = "";
    for (let at = from; at < this.at; at++) text += String.fromCharCode(this.bytes[at]);
    return text;
  }
  /** The next thing, or undefined at the end; `]` and `>>` come back as words. */
  next(): Obj | undefined {
    this.skip();
    const ch = this.bytes[this.at];
    if (ch === undefined) return undefined;
    if (ch === 47) {
      this.at++;
      return `/${this.bare().replace(/#([\da-f]{2})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))}`;
    }
    if (ch === 40) return this.words();
    if (ch === 60 && this.bytes[this.at + 1] === 60) return this.dict();
    if (ch === 60) return this.hex();
    if (ch === 91) {
      this.at++;
      const list: Obj[] = [];
      for (let one = this.next(); one !== undefined && !(one instanceof Op && one.op === "]"); one = this.next()) list.push(one);
      return list;
    }
    if (ch === 93 || ch === 123 || ch === 125 || ch === 41) {
      this.at++;
      return new Op(String.fromCharCode(ch));
    }
    if (ch === 62) {
      this.at += this.bytes[this.at + 1] === 62 ? 2 : 1;
      return new Op(">>");
    }
    const word = this.bare();
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)(?:-\d*)?$/.test(word)) {
      if (this.refs && /^\d+$/.test(word)) {
        const back = this.at;
        this.skip();
        if (/^\d+$/.test(this.bare())) {
          this.skip();
          if (this.bytes[this.at] === 82 && (this.at + 1 >= this.bytes.length || ENDS.has(this.bytes[this.at + 1]))) {
            this.at++;
            return new Ref(Number(word));
          }
        }
        this.at = back;
      }
      return parseFloat(word);
    }
    return word === "true" ? true : word === "false" ? false : word === "null" ? null : new Op(word);
  }
  private words(): Uint8Array {
    const out: number[] = [];
    let deep = 0;
    for (this.at++; this.at < this.bytes.length; this.at++) {
      let ch = this.bytes[this.at];
      if (ch === 41 && deep-- === 0) {
        this.at++;
        break;
      }
      if (ch === 40) deep++;
      if (ch === 92) {
        ch = this.bytes[++this.at];
        if (ch >= 48 && ch <= 55) {
          let n = 0;
          for (let i = 0; i < 3 && this.bytes[this.at] >= 48 && this.bytes[this.at] <= 55; i++) n = n * 8 + this.bytes[this.at++] - 48;
          this.at--;
          out.push(n & 255);
          continue;
        }
        // (a line that goes on)
        if (ch === 13 || ch === 10) {
          if (ch === 13 && this.bytes[this.at + 1] === 10) this.at++;
          continue;
        }
        ch = ESCAPED[ch] ?? ch;
      }
      out.push(ch);
    }
    return new Uint8Array(out);
  }
  private hex(): Uint8Array {
    const out: number[] = [];
    let half = -1;
    for (this.at++; this.at < this.bytes.length && this.bytes[this.at] !== 62; this.at++) {
      const n = hexOf(this.bytes[this.at]);
      if (n < 0) continue;
      if (half < 0) half = n;
      else {
        out.push(half * 16 + n);
        half = -1;
      }
    }
    this.at++;
    if (half >= 0) out.push(half * 16);
    return new Uint8Array(out);
  }
  private dict(): Dict | Stream {
    this.at += 2;
    const dict: Dict = new Map();
    for (let key = this.next(); typeof key === "string"; key = this.next()) {
      const value = this.next();
      if (value === undefined || value instanceof Op) break;
      dict.set(key.slice(1), value);
    }
    const back = this.at;
    this.skip();
    if (this.refs && this.bare() === "stream") {
      if (this.bytes[this.at] === 13) this.at++;
      if (this.bytes[this.at] === 10) this.at++;
      return new Stream(dict, this.at);
    }
    this.at = back;
    return dict;
  }
}

// ---------- what's in the file ----------

async function inflated(packed: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof DecompressionStream === "undefined") throw new TableError("browser");
  const reader = new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (let next = await reader.read(); !next.done && size < 60_000_000; next = await reader.read()) {
      chunks.push(next.value);
      size += next.value.length;
    }
  } catch {
    // (it says more after its end, or it's cut short: what came of it counts)
  }
  const whole = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    whole.set(chunk, at);
    at += chunk.length;
  }
  return whole;
}
/** Five letters for four bytes. */
function from85(text: Uint8Array): Uint8Array<ArrayBuffer> {
  // ("z" is four nothings)
  const out = new Uint8Array(text.length + 8 + text.reduce((n, ch) => (ch === 122 ? n + 4 : n), 0));
  const view = new DataView(out.buffer);
  let [n, count, size] = [0, 0, 0];
  for (let at = 0; at < text.length; at++) {
    const ch = text[at];
    if (ch === 126) break;
    if (ch === 122 && !count) size += 4;
    else if (ch >= 33 && ch <= 117) {
      n = n * 85 + ch - 33;
      if (++count < 5) continue;
      view.setUint32(size, n);
      size += 4;
      [n, count] = [0, 0];
    }
  }
  if (count > 1) {
    const many = count - 1;
    for (; count < 5; count++) n = n * 85 + 84;
    view.setUint32(size, n);
    size += many;
  }
  return out.slice(0, size);
}
/** Rows written as what changed from the row before (how the lists of objects often are, and pictures). */
function unpredicted(bytes: Uint8Array<ArrayBuffer>, across: number, each: number): Uint8Array<ArrayBuffer> {
  const rows = Math.floor(bytes.length / (across + 1));
  const out = new Uint8Array(rows * across);
  for (let row = 0; row < rows; row++) {
    const [from, to] = [row * (across + 1) + 1, row * across];
    const how = bytes[from - 1];
    for (let i = 0; i < across; i++) {
      const left = i >= each ? out[to + i - each] : 0;
      const up = row ? out[to + i - across] : 0;
      let guess = 0;
      if (how === 1) guess = left;
      else if (how === 2) guess = up;
      else if (how === 3) guess = (left + up) >> 1;
      else if (how === 4) {
        const corner = row && i >= each ? out[to + i - across - each] : 0;
        const [a, b, c] = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)];
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      out[to + i] = bytes[from + i] + guess;
    }
  }
  return out;
}

export class PdfFile {
  /** the file a character a byte, to look for things in */
  private readonly text: string;
  private readonly places = new Map<number, number>();
  private readonly known = new Map<number, Obj>();
  constructor(private readonly bytes: Uint8Array<ArrayBuffer>) {
    this.text = new TextDecoder("latin1").decode(bytes);
  }
  /** Where every object is: looked for, not taken from the file's own table, which is often wrong. The later of two stands. */
  async open(): Promise<void> {
    if (/\/Encrypt\s*(?:\d+\s+\d+\s+R|<<)/.test(this.text)) throw new TableError("locked");
    const lists: number[] = [];
    for (const m of this.text.matchAll(/(?:^|\D)(\d{1,7})\s+\d{1,5}\s+obj(?![a-z])/g)) {
      const no = Number(m[1]);
      this.places.set(no, m.index + m[0].length);
      if (/^[^>]{0,400}\/ObjStm/.test(this.text.slice(m.index + m[0].length, m.index + m[0].length + 420).split("stream")[0])) lists.push(no);
      if (this.places.size > OBJECTS_MOST) throw new TableError("large");
    }
    for (const no of lists) {
      const list = this.get(new Ref(no));
      if (!(list instanceof Stream)) continue;
      const bytes = await this.data(list);
      const [many, first] = [this.get(list.dict.get("N")), this.get(list.dict.get("First"))];
      if (typeof many !== "number" || typeof first !== "number") continue;
      const head = new Reader(bytes, 0, false);
      const at = Array.from({ length: Math.min(many, 20_000) }, () => [head.next(), head.next()]);
      for (const [one, from] of at) {
        // (an object that stands by itself later in the file is newer than one in a list)
        if (typeof one !== "number" || typeof from !== "number" || (this.places.get(one) ?? -1) > (this.places.get(no) ?? 0)) continue;
        this.places.delete(one);
        this.known.set(one, new Reader(bytes, first + from).next() ?? null);
      }
    }
  }
  /** The thing itself, where this is a reference to it. */
  get(one: Obj | undefined): Obj {
    for (let hops = 0; one instanceof Ref && hops < 20; hops++) {
      const { no } = one;
      const at = this.places.get(no);
      if (!this.known.has(no) && at !== undefined) this.known.set(no, new Reader(this.bytes, at).next() ?? null);
      one = this.known.get(no) ?? null;
    }
    return one ?? null;
  }
  dict(one: Obj | undefined): Dict {
    const got = this.get(one);
    return got instanceof Map ? got : got instanceof Stream ? got.dict : new Map();
  }
  list(one: Obj | undefined): Obj[] {
    const got = this.get(one);
    return Array.isArray(got) ? got : [];
  }
  number(one: Obj | undefined, or = 0): number {
    const got = this.get(one);
    return typeof got === "number" ? got : or;
  }
  root(): Dict {
    const all = [...this.text.matchAll(/\/Root\s+(\d+)\s+\d+\s+R/g)].map((m) => this.dict(new Ref(Number(m[1])))).filter((root) => root.has("Pages"));
    return all[all.length - 1] ?? this.dict([...this.places.keys(), ...this.known.keys()].map((no) => new Ref(no)).find((ref) => this.dict(ref).get("Type") === "/Catalog"));
  }
  /** What a stream holds, unpacked; `as`: "/DCTDecode" and the like, where what's left is a picture's own way of being packed. */
  async unpacked(stream: Stream): Promise<{ bytes: Uint8Array<ArrayBuffer>; as: string }> {
    // (its length is often wrong too: then it goes on to where it says it ends)
    const said = this.number(stream.dict.get("Length"), -1);
    const ends = said >= 0 && /^\s*endstream/.test(this.text.slice(stream.from + said, stream.from + said + 20)) ? stream.from + said : this.text.indexOf("endstream", stream.from);
    let bytes = this.bytes.slice(stream.from, ends < 0 ? undefined : ends);
    const filter = this.get(stream.dict.get("Filter") ?? stream.dict.get("F"));
    const filters = Array.isArray(filter) ? filter.map((one) => this.get(one)) : filter ? [filter] : [];
    const parms = this.get(stream.dict.get("DecodeParms") ?? stream.dict.get("DP"));
    for (const [at, how] of filters.entries()) {
      if (how === "/FlateDecode" || how === "/Fl") bytes = await inflated(bytes);
      else if (how === "/ASCII85Decode" || how === "/A85") bytes = from85(bytes);
      else if (how === "/ASCIIHexDecode" || how === "/AHx") {
        const pairs = new TextDecoder("latin1").decode(bytes).replace(/>[^]*$|[^\da-f]/gi, "").match(/../g) ?? [];
        bytes = new Uint8Array(pairs.map((one) => parseInt(one, 16)));
      } else return { bytes, as: String(how) };
      const more = this.dict(Array.isArray(parms) ? parms[at] : parms);
      const changed = this.number(more.get("Predictor"));
      const bits = this.number(more.get("Colors"), 1) * this.number(more.get("BitsPerComponent"), 8);
      const [each, across] = [Math.max(1, bits >> 3), Math.ceil((this.number(more.get("Columns"), 1) * bits) / 8)];
      if (changed >= 10) bytes = unpredicted(bytes, across, each);
      // (…or from the dot before, along each row)
      else if (changed === 2 && this.number(more.get("BitsPerComponent"), 8) === 8) for (let n = 0; n < bytes.length; n++) if (n % across >= each) bytes[n] += bytes[n - each];
    }
    return { bytes, as: "" };
  }
  /** …of one that isn't a picture; nothing for one that is. */
  async data(stream: Stream): Promise<Uint8Array<ArrayBuffer>> {
    const { bytes, as } = await this.unpacked(stream);
    return as ? new Uint8Array() : bytes;
  }
}
