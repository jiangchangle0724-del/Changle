/** The toy's parts, from /models/toy/ to the graphics chip. The files are written by site/scripts/toy/net.mjs (`file`, `pack`). */
import { BufferAttribute, BufferGeometry } from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { weigh } from "./rig";

export type Slot = "head" | "hands" | "hair" | "main" | "trim" | "white" | "dark" | "metal" | "pants" | "shoe" | "skin" | "frame" | "lens" | "leaf" | "glow" | "glass" | "tea" | "blade" | "fx";
export type Part = { slot: Slot; geo: BufferGeometry; cape: boolean };
export type Item = {
  id: string;
  parts: Part[];
  /** hair: how high it stands, and the shadow it leaves on the head */
  top?: number;
  shade?: Uint8Array;
  /** a hat: the tilted plane above which hair is under it */
  clip?: { y: number; deg: number };
  /** something that sits on the hair: how much of the hair's height lifts it, and how it leans */
  sit?: number;
  tilt?: number;
  float?: 1;
  sway?: 1;
  wobble?: 1;
};
type Raw = Omit<Item, "parts" | "shade"> & { parts: { slot: Slot; v: number; i: number; pos: [number, number]; nor: [number, number]; idx: [number, number]; rig?: [number, number]; cape?: 1 }[]; shade?: [number, number] };

const files = new Map<string, Promise<Item[]>>();

/** What's in one of the files, once however often it's asked for. */
export function load(file: string): Promise<Item[]> {
  let p = files.get(file);
  if (!p) {
    p = fetchItems(`/models/toy/${file}`);
    // (a phone that lost its connection may ask again)
    p.catch(() => files.delete(file));
    files.set(file, p);
  }
  return p;
}
/** What's already here, or null. */
const ready = new Map<string, Item[]>();
export const here = (file: string) => ready.get(file) ?? null;

const isToy = (b: ArrayBuffer) => b.byteLength > 8 && new DataView(b).getUint32(0, false) === 0x544f5931;
async function bytes(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.arrayBuffer();
}

async function fetchItems(url: string): Promise<Item[]> {
  let [buf] = await Promise.all([bytes(url), MeshoptDecoder.ready]);
  // (asked for in the minute before it was there, an address answers with the home page, and Cloudflare
  // keeps that answer for a year, docs/ART.md: asked again by another name, it's the file)
  if (!isToy(buf)) buf = await bytes(`${url}?z=${Date.now().toString(36)}`);
  if (!isToy(buf)) throw new Error(`${url}: not a toy`);
  const head = new DataView(buf);
  const n = head.getUint32(4, true);
  const raw = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))) as Raw[];
  const at = ([o, l]: [number, number]) => new Uint8Array(buf, 8 + n + o, l);
  const items = raw.map(({ parts, shade, ...rest }) => ({ ...rest, parts: parts.map((p) => ({ slot: p.slot, cape: !!p.cape, geo: geometry(p, at) })), ...(shade ? { shade: at(shade) } : {}) }));
  ready.set(url.split("/").pop()!, items);
  return items;
}

function geometry(p: Raw["parts"][number], at: (o: [number, number]) => Uint8Array): BufferGeometry {
  const packed = new Uint8Array(p.v * 8);
  MeshoptDecoder.decodeVertexBuffer(packed, p.v, 8, at(p.pos));
  const q = new Uint16Array(packed.buffer);
  const pos = new Float32Array(p.v * 3);
  const open = new Uint8Array(p.v * 4);
  for (let v = 0; v < p.v; v++) {
    pos[v * 3] = q[v * 4] / 16383.75 - 2;
    pos[v * 3 + 1] = q[v * 4 + 1] / 16383.75 - 0.5;
    pos[v * 3 + 2] = q[v * 4 + 2] / 16383.75 - 2;
    open[v * 4] = open[v * 4 + 1] = open[v * 4 + 2] = q[v * 4 + 3];
    open[v * 4 + 3] = 255;
  }
  const nor = new Uint8Array(p.v * 4);
  MeshoptDecoder.decodeVertexBuffer(nor, p.v, 4, at(p.nor));
  const idx = new Uint8Array(p.i * 4);
  MeshoptDecoder.decodeIndexBuffer(idx, p.i, 4, at(p.idx));
  const i32 = new Uint32Array(idx.buffer);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setAttribute("normal", new BufferAttribute(new Int8Array(nor.buffer), 4, true));
  // how open each point is to the room: the soft shadows in the folds
  g.setAttribute("color", new BufferAttribute(open, 4, true));
  g.setIndex(new BufferAttribute(p.v < 65536 ? new Uint16Array(i32) : i32, 1));
  if (p.rig) {
    const rig = new Uint8Array(p.v * 4);
    MeshoptDecoder.decodeVertexBuffer(rig, p.v, 4, at(p.rig));
    weigh(g, pos, rig);
  }
  g.computeBoundingSphere();
  return g;
}
