/**
 * 趁热打铁, what the phones of one table pass each other through the rooms server: the words two of them need to find each
 * other (so that they can talk straight from phone to phone), and the hands of whoever can't be reached that way.
 *
 * A message: "T", what it is with the version it was written in, whose turn at being the hub it belongs to, the line it comes
 * from (the server writes that in, whatever the phone said), the lines it is for, one bit each (4 bytes); then what is in it.
 * A line is a phone's or a screen's number at this table, in the order they came (StrikeView.lines). Pure: the phones, the
 * server and the tests use it.
 */

/**
 * Counted up (to 15) when the rules, the physics (party/strike/sim.ts) or the messages change: every phone works the whole
 * table out for itself, so a page opened before the change and one opened after it can't play together. The older one hears
 * the newer number and is loaded afresh (link.ts).
 */
export const WIRE_VERSION = 2;
export const WIRE_MARK = 0x54;
/** What a message is: words to find each other (JSON), or the game's own (net.ts). */
export const TALK = 1;
export const GAME = 2;
/** The lines one table has room for (sixteen people, screens, and those who came back as somebody else). */
export const LINES = 32;
const HEAD = 8;
/** The most one message holds: a piece of the whole table is the longest (net.ts, PIECE). */
export const WIRE_MAX = 16_384;
const TALK_MAX = 6_000;

export type Wire = { kind: number; version: number; term: number; from: number; to: number[]; body: ArrayBuffer };

export function sealWire(kind: number, term: number, to: number[], body: ArrayBuffer | Uint8Array, version = WIRE_VERSION): ArrayBuffer {
  const bytes = body instanceof Uint8Array ? body : new Uint8Array(body);
  const out = new Uint8Array(HEAD + bytes.length);
  const d = new DataView(out.buffer);
  out[0] = WIRE_MARK;
  out[1] = kind | (version << 4);
  out[2] = term & 255;
  let bits = 0;
  for (const line of to) if (line >= 0 && line < LINES) bits |= 1 << line;
  d.setUint32(4, bits >>> 0);
  out.set(bytes, HEAD);
  return out.buffer;
}

/** A message that came in, every field checked; null: it isn't one. (Of any version: the server passes them all on.) */
export function openWire(raw: ArrayBuffer): Wire | null {
  if (!(raw instanceof ArrayBuffer) || raw.byteLength <= HEAD || raw.byteLength > HEAD + WIRE_MAX) return null;
  const d = new DataView(raw);
  const kind = d.getUint8(1) & 15;
  if (d.getUint8(0) !== WIRE_MARK || (kind !== TALK && kind !== GAME) || (kind === TALK && raw.byteLength > HEAD + TALK_MAX)) return null;
  const bits = d.getUint32(4);
  const to: number[] = [];
  for (let i = 0; i < LINES; i++) if ((bits >>> i) & 1) to.push(i);
  return { kind, version: d.getUint8(1) >> 4, term: d.getUint8(2), from: d.getUint8(3), to, body: raw.slice(HEAD) };
}

/** Is it one of ours at all (the DJ booth's songs come down the same line)? */
export const isWire = (raw: ArrayBuffer) => raw.byteLength > HEAD && new DataView(raw).getUint8(0) === WIRE_MARK;

/** The server passes it on as it is, with the line it came from written in. */
export function signWire(raw: ArrayBuffer, from: number): ArrayBuffer {
  const out = raw.slice(0);
  new DataView(out).setUint8(3, from);
  return out;
}
