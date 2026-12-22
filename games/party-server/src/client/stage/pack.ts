// The dancer's file, assets/dancer/dancer.gz, as art/pack.py packs it: every piece of the body, the
// face and the wardrobe (points, normals, which two bones each point follows, how much light its fold
// gets), the bones as they stand in the model, and the names of the colours a piece can take. Small
// steps from one point to the next, gzipped. Pieces that come in pairs hold the screen's right one:
// the left is made here, its mirror.
import { gunzipSync } from "fflate";

export interface Piece {
  group: string;
  slot: number;
  /** a face's feature (feats), moved and squashed by itself about its pivot */
  feat: number;
  pivot: readonly [number, number, number] | null;
  pos: Float32Array;
  nrm: Int8Array;
  /** two bones a point, and the first one's share (of 255) */
  bones: Uint8Array;
  share: Uint8Array;
  ao: Uint8Array;
  index: Uint16Array;
}

export interface Pack {
  slots: readonly string[];
  feats: readonly string[];
  bones: readonly { name: string; at: readonly [number, number, number]; turn: readonly [number, number, number, number] }[];
  /** the head's middle, and half its size */
  head: { c: readonly [number, number, number]; h: readonly [number, number, number] };
  groups: ReadonlyMap<string, readonly Piece[]>;
}

interface Meta {
  grid: number;
  slots: string[];
  feats: string[];
  bones: { n: string; p: [number, number, number]; q: [number, number, number, number] }[];
  head: number[];
  parts: { g: string; s: number; v: [number, number]; i: [number, number]; m?: 1; f?: number; p?: [number, number, number] }[];
  verts: number;
  idx: number;
}

const unzig = (u: number) => (u & 1 ? -((u + 1) >> 1) : u >> 1);

export function unpack(gz: Uint8Array): Pack {
  const b = gunzipSync(gz);
  const len = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(0, true);
  const meta = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + len))) as Meta;
  let at = 4 + len;
  const plane = (n: number) => b.subarray(at, (at += n));
  const V = meta.verts;
  const xyz = [0, 1, 2].map(() => ({ lo: plane(V), hi: plane(V) }));
  const n3 = [0, 1, 2].map(() => plane(V));
  const b0 = plane(V);
  const b1 = plane(V);
  const share = plane(V);
  const ao = plane(V);
  const ilo = plane(meta.idx);
  const ihi = plane(meta.idx);
  const names = meta.bones.map((x) => x.n);
  const twin = names.map((n) => (n.endsWith("R") && names.includes(`${n.slice(0, -1)}L`) ? names.indexOf(`${n.slice(0, -1)}L`) : names.indexOf(n)));
  const glow = meta.slots.indexOf("glow");
  const glove = meta.slots.indexOf("glove");
  const groups = new Map<string, Piece[]>();
  for (const p of meta.parts) {
    const [v0, nv] = p.v;
    const [i0, ni] = p.i;
    const pos = new Float32Array(nv * 3);
    const nrm = new Int8Array(nv * 3);
    const bones = new Uint8Array(nv * 2);
    const lit = new Uint8Array(nv);
    for (let k = 0; k < 3; k++) {
      let q = 0;
      let n = 0;
      const { lo, hi } = xyz[k]!;
      const ns = n3[k]!;
      for (let i = 0; i < nv; i++) {
        q += unzig(lo[v0 + i]! | (hi[v0 + i]! << 8));
        pos[i * 3 + k] = q * meta.grid;
        n = (n + ns[v0 + i]!) & 255;
        nrm[i * 3 + k] = n > 127 ? n - 256 : n;
      }
    }
    let a = 0;
    for (let i = 0; i < nv; i++) {
      bones[i * 2] = b0[v0 + i]!;
      bones[i * 2 + 1] = b1[v0 + i]!;
      a = (a + ao[v0 + i]!) & 255;
      lit[i] = a;
    }
    const index = new Uint16Array(ni);
    let high = 0;
    for (let i = 0; i < ni; i++) {
      const v = high - (ilo[i0 + i]! | (ihi[i0 + i]! << 8));
      index[i] = v;
      if (v === high) high++;
    }
    const piece: Piece = { group: p.g, slot: p.s, feat: p.f ?? -1, pivot: p.p ?? null, pos, nrm, bones, share: share.slice(v0, v0 + nv), ao: lit, index };
    const list = groups.get(p.g) ?? [];
    list.push(piece);
    if (p.m) list.push(mirror(piece, twin, glow, glove));
    groups.set(p.g, list);
  }
  return {
    slots: meta.slots,
    feats: meta.feats,
    // (Blender writes a turn w first, three.js last)
    bones: meta.bones.map((x) => ({ name: x.n, at: x.p, turn: [x.q[1], x.q[2], x.q[3], x.q[0]] as const })),
    head: { c: meta.head.slice(0, 3) as [number, number, number], h: meta.head.slice(3) as [number, number, number] },
    groups,
  };
}

/** The screen's left one of a pair: the other side of the mirror, on the other side's bones (the glove that glows is only ever the right one). */
function mirror(p: Piece, twin: readonly number[], glow: number, glove: number): Piece {
  const pos = p.pos.slice();
  const nrm = p.nrm.slice();
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] = -pos[i]!;
    nrm[i] = -nrm[i]!;
  }
  const index = p.index.slice();
  for (let i = 0; i < index.length; i += 3) {
    const t = index[i + 1]!;
    index[i + 1] = index[i + 2]!;
    index[i + 2] = t;
  }
  return { ...p, slot: p.slot === glow ? glove : p.slot, pos, nrm, bones: p.bones.map((b) => twin[b]!), index };
}
