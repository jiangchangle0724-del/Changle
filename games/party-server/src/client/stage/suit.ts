// What a teacher has on, assets/coach/<name>.gz, as art/coach/suit.py packs it: the points of everything
// from the hair to the shoes but the head itself (head.ts), in pieces by colour; which four bones each
// follows; how much light its fold gets; which way hair runs and what a knitted band goes round; and the
// bones as they stand in the model. Small steps from one point to the next, gzipped.
import { gunzipSync } from "fflate";

export interface Joint {
  name: string;
  /** its parent's place in the list, -1 for the root */
  parent: number;
  at: readonly [number, number, number];
  turn: readonly [number, number, number, number];
}

export interface Chain {
  bones: string[];
  stiff: number;
  damp: number;
  /** how long its last bone is (m) */
  len: number;
}

export interface Suit {
  who: "girl" | "boy";
  /** a hat, as a round bar on the head hands stay out of: from how high up to how high, and how thick (m, in the head's own space) */
  hat: readonly [from: number, to: number, out: number] | null;
  slots: readonly string[];
  joints: readonly Joint[];
  chains: readonly Chain[];
  position: Float32Array;
  normal: Int8Array;
  bones: Uint8Array;
  shares: Uint8Array;
  /** colour, how far along its lock, how much light, a number of its own */
  tag: Uint8Array;
  /** which way it runs (x, y, z), and how far across */
  run: Int8Array;
  index: Uint16Array | Uint32Array;
  /** where the hair's triangles are in the index (the last ones) */
  hair: readonly [from: number, count: number];
}

interface Meta {
  grid: number;
  slots: string[];
  verts: number;
  idx: number;
  parts: { n: string; s: number; v: [number, number]; i: [number, number] }[];
  bones: { n: string; a: number; p: [number, number, number]; q: [number, number, number, number] }[];
  who: "girl" | "boy";
  hat?: [number, number, number];
  chains: Chain[];
}

const unzig = (u: number) => (u & 1 ? -((u + 1) >> 1) : u >> 1);

export function unpackSuit(gz: Uint8Array): Suit {
  const b = gunzipSync(gz);
  const len = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(0, true);
  const meta = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + len))) as Meta;
  let at = 4 + len;
  const plane = (n: number) => b.subarray(at, (at += n));
  const V = meta.verts;
  const planes = (n: number) => Array.from({ length: n }, () => plane(V));
  const xyz = [0, 1, 2].map(() => ({ lo: plane(V), hi: plane(V) }));
  const nrm = planes(3);
  const bon = planes(4);
  const wei = planes(3);
  const ao = plane(V);
  const aux = planes(5);
  const own = plane(V);
  const ilo = plane(meta.idx);
  const ihi = plane(meta.idx);
  const position = new Float32Array(V * 3);
  const normal = new Int8Array(V * 4);
  const bones = new Uint8Array(V * 4);
  const shares = new Uint8Array(V * 4);
  const tag = new Uint8Array(V * 4);
  const run = new Int8Array(V * 4);
  const index = V > 65535 ? new Uint32Array(meta.idx) : new Uint16Array(meta.idx);
  // (the hair's triangles go last: they're drawn by themselves)
  const isHair = (p: { s: number }) => meta.slots[p.s] === "hair";
  let to = 0;
  const into = new Map(meta.parts.filter((p) => !isHair(p)).concat(meta.parts.filter(isHair)).map((p) => [p, (to += p.i[1]) - p.i[1]] as const));
  const hairy = meta.parts.filter(isHair).reduce((n, p) => n + p.i[1], 0);
  for (const p of meta.parts) {
    const [v0, nv] = p.v;
    const [i0, ni] = p.i;
    const end = v0 + nv;
    for (let k = 0; k < 3; k++) {
      let q = 0;
      let n = 0;
      const { lo, hi } = xyz[k]!;
      const ns = nrm[k]!;
      for (let i = v0; i < end; i++) {
        q += unzig(lo[i]! | (hi[i]! << 8));
        position[i * 3 + k] = q * meta.grid;
        n = (n + ns[i]!) & 255;
        normal[i * 4 + k] = n;
      }
    }
    let lit = 0;
    let sd = 0;
    const a = [0, 0, 0, 0, 0];
    for (let i = v0; i < end; i++) {
      let rest = 255;
      for (let k = 0; k < 4; k++) bones[i * 4 + k] = bon[k]![i]!;
      for (let k = 0; k < 3; k++) {
        const w = wei[k]![i]!;
        shares[i * 4 + k + 1] = w;
        rest -= w;
      }
      shares[i * 4] = rest;
      lit = (lit + ao[i]!) & 255;
      for (let k = 0; k < 5; k++) a[k] = (a[k]! + aux[k]![i]!) & 255;
      for (let k = 0; k < 4; k++) run[i * 4 + k] = a[k]!;
      tag[i * 4] = p.s;
      tag[i * 4 + 1] = a[4]!;
      tag[i * 4 + 2] = lit;
      tag[i * 4 + 3] = sd = (sd + own[i]!) & 255;
    }
    let high = 0;
    const j0 = into.get(p)!;
    for (let i = 0; i < ni; i++) {
      const v = high - (ilo[i0 + i]! | (ihi[i0 + i]! << 8));
      index[j0 + i] = v + v0;
      if (v === high) high++;
    }
  }
  return { who: meta.who, hat: meta.hat ?? null, slots: meta.slots, joints: meta.bones.map((x) => ({ name: x.n, parent: x.a, at: x.p, turn: x.q })), chains: meta.chains, position, normal, bones, shares, tag, run, index, hair: [meta.idx - hairy, hairy] };
}
