// From a distance function to a mesh: naive surface nets, vertices pulled onto the true surface, normals
// read from the distance itself, so a few thousand triangles shade like a smooth casting.
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);

const CORNERS = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];

/** The surface of `f` inside the box `b`, in cells of `h`. */
export function net(f, b, h) {
  const [x0, y0, z0, x1, y1, z1] = b;
  const nx = Math.ceil((x1 - x0) / h) + 1;
  const ny = Math.ceil((y1 - y0) / h) + 1;
  const nz = Math.ceil((z1 - z0) / h) + 1;
  const V = new Float32Array(nx * ny * nz).fill(9);
  // whole blocks far from the surface are skipped (1.5: the distances are close to true, not exact)
  const B = 6;
  const reach = (B / 2) * h * 1.74 * 1.5 + h;
  for (let k = 0; k < nz; k += B)
    for (let j = 0; j < ny; j += B)
      for (let i = 0; i < nx; i += B) {
        const d = f(x0 + (i + B / 2) * h, y0 + (j + B / 2) * h, z0 + (k + B / 2) * h);
        const far = Math.abs(d) > reach;
        if (far && d > 0) continue;
        for (let c = k; c < Math.min(nz, k + B); c++)
          for (let q = j; q < Math.min(ny, j + B); q++)
            for (let a = i; a < Math.min(nx, i + B); a++) V[a + nx * (q + ny * c)] = far ? -9 : f(x0 + a * h, y0 + q * h, z0 + c * h);
      }
  const id = new Int32Array(nx * ny * nz).fill(-1);
  const P = [];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const o = i + nx * (j + ny * k);
        const g = [V[o], V[o + 1], V[o + nx], V[o + nx + 1], V[o + nx * ny], V[o + nx * ny + 1], V[o + nx * ny + nx], V[o + nx * ny + nx + 1]];
        let m = 0;
        for (let c = 0; c < 8; c++) if (g[c] < 0) m |= 1 << c;
        if (m === 0 || m === 255) continue;
        let sx = 0, sy = 0, sz = 0, n = 0;
        for (const [a, c] of CORNERS) {
          if (g[a] < 0 === g[c] < 0) continue;
          const t = g[a] / (g[a] - g[c]);
          sx += (a & 1) + t * ((c & 1) - (a & 1));
          sy += ((a >> 1) & 1) + t * (((c >> 1) & 1) - ((a >> 1) & 1));
          sz += ((a >> 2) & 1) + t * (((c >> 2) & 1) - ((a >> 2) & 1));
          n++;
        }
        id[o] = P.length / 3;
        P.push(x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h);
      }
  const I = [];
  const quad = (a, b2, c, d, s) => {
    if (a < 0 || b2 < 0 || c < 0 || d < 0) return;
    if (s) I.push(a, b2, c, a, c, d);
    else I.push(a, c, b2, a, d, c);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = i + nx * (j + ny * k);
        const s = V[o] < 0;
        if (s !== V[o + 1] < 0) quad(id[o - nx - nx * ny], id[o - nx * ny], id[o], id[o - nx], s);
        if (s !== V[o + nx] < 0) quad(id[o - 1 - nx * ny], id[o - 1], id[o], id[o - nx * ny], s);
        if (s !== V[o + nx * ny] < 0) quad(id[o - 1 - nx], id[o - nx], id[o], id[o - 1], s);
      }
  const N = new Float32Array(P.length);
  const grad = (x, y, z, q) => [f(x + q, y, z) - f(x - q, y, z), f(x, y + q, z) - f(x, y - q, z), f(x, y, z + q) - f(x, y, z - q)];
  const e = h * 0.6;
  for (let v = 0; v < P.length; v += 3) {
    for (let it = 0; it < 2; it++) {
      const d = f(P[v], P[v + 1], P[v + 2]);
      const g = grad(P[v], P[v + 1], P[v + 2], h * 0.2);
      const l2 = (g[0] ** 2 + g[1] ** 2 + g[2] ** 2) / (0.16 * h * h) || 1;
      const s = Math.max(-h * 0.5, Math.min(h * 0.5, d / l2)) / (0.4 * h);
      P[v] -= g[0] * s;
      P[v + 1] -= g[1] * s;
      P[v + 2] -= g[2] * s;
    }
    const g = grad(P[v], P[v + 1], P[v + 2], e);
    const l = Math.hypot(...g) || 1;
    N[v] = g[0] / l;
    N[v + 1] = g[1] / l;
    N[v + 2] = g[2] / l;
  }
  return { P: new Float32Array(P), N, I: new Uint32Array(I) };
}

/** Without the triangles buried deeper than `deep` in `g` (hair inside the skull). */
export function trim(m, g, deep = 0.02) {
  const n = m.P.length / 3;
  const inside = new Uint8Array(n);
  for (let v = 0; v < n; v++) inside[v] = g(m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]) < -deep ? 1 : 0;
  const I = [];
  for (let t = 0; t < m.I.length; t += 3) if (!(inside[m.I[t]] && inside[m.I[t + 1]] && inside[m.I[t + 2]])) I.push(m.I[t], m.I[t + 1], m.I[t + 2]);
  return compact({ ...m, I: new Uint32Array(I) });
}

/** Only the vertices still used. */
function compact(m) {
  const I = new Uint32Array(m.I);
  const [map, n] = MeshoptSimplifier.compactMesh(I);
  const P = new Float32Array(n * 3);
  const N = new Float32Array(n * 3);
  for (let v = 0; v < map.length; v++) {
    const k = map[v];
    if (k >= n) continue;
    for (let c = 0; c < 3; c++) {
      P[k * 3 + c] = m.P[v * 3 + c];
      N[k * 3 + c] = m.N[v * 3 + c];
    }
  }
  return { P, N, I };
}

/** Fewer triangles, at most `err` off (in the toy's units: it is about 2 high), keeping how it shades. */
export function slim(m, err, wN = 0.14) {
  const scale = MeshoptSimplifier.getScale(m.P, 3);
  const [I] = MeshoptSimplifier.simplifyWithAttributes(m.I, m.P, 3, m.N, 3, [wN, wN, wN], null, 0, err / scale, []);
  return compact({ ...m, I });
}

/** How open each point is to the room, 0 to 1: the distance field a few steps out along the normal. */
export function openness(m, f, k = 0.8) {
  const n = m.P.length / 3;
  const o = new Float32Array(n);
  const steps = [0.03, 0.07, 0.13, 0.22, 0.34];
  for (let v = 0; v < n; v++) {
    const [x, y, z] = [m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]];
    const [a, b, c] = [m.N[v * 3], m.N[v * 3 + 1], m.N[v * 3 + 2]];
    let s = 0;
    let w = 0.62;
    for (const q of steps) {
      s += (w * Math.max(0, q - f(x + a * q, y + b * q, z + c * q))) / q;
      w *= 0.62;
    }
    o[v] = Math.max(0.12, 1 - k * s * 0.62) ** 0.85;
  }
  return o;
}

const u16 = (v, lo) => Math.max(0, Math.min(65535, Math.round((v - lo) * 16383.75)));

/**
 * A mesh as the site ships it, meshopt-coded: positions and openness (4 x uint16: x and z from -2, y from -0.5,
 * 1/16383.75 a step), normals (4 x int8), `rig` (4 x uint8: arm, forearm, leg, foot) and the triangles.
 */
export function pack(m, A, rig) {
  const I = new Uint32Array(m.I);
  const n = m.P.length / 3;
  const [map, count] = MeshoptEncoder.reorderMesh(I, true, true);
  const pos = new Uint16Array(count * 4);
  const nor = new Int8Array(count * 4);
  const rg = rig && new Uint8Array(count * 4);
  for (let v = 0; v < n; v++) {
    const k = map[v];
    if (k >= count) continue;
    pos[k * 4] = u16(m.P[v * 3], -2);
    pos[k * 4 + 1] = u16(m.P[v * 3 + 1], -0.5);
    pos[k * 4 + 2] = u16(m.P[v * 3 + 2], -2);
    pos[k * 4 + 3] = Math.round((A ? A[v] : 1) * 255);
    for (let c = 0; c < 3; c++) nor[k * 4 + c] = Math.round(m.N[v * 3 + c] * 127);
    if (rg) for (let c = 0; c < 4; c++) rg[k * 4 + c] = Math.round(rig[v * 4 + c] * 255);
  }
  const code = (a, size) => MeshoptEncoder.encodeVertexBuffer(new Uint8Array(a.buffer), count, size);
  return { v: count, i: I.length, pos: code(pos, 8), nor: code(nor, 4), rig: rg ? code(rg, 4) : null, idx: MeshoptEncoder.encodeIndexBuffer(new Uint8Array(I.buffer), I.length, 4), order: map };
}

/**
 * Things and what the page needs to know about them, in one file: "TOY1", the length of the JSON, the
 * JSON, the bytes. A thing: its id, its parts (a colour slot and a packed mesh each), `meta`, `extra` bytes.
 */
export function file(items) {
  const chunks = [];
  let at = 0;
  const put = (u) => {
    if (!u) return undefined;
    const o = [at, u.length];
    chunks.push(u);
    at += u.length;
    const pad = (4 - (at % 4)) % 4;
    if (pad) chunks.push(new Uint8Array(pad));
    at += pad;
    return o;
  };
  const json = items.map(({ id, parts, meta = {}, extra = {} }) => ({
    id,
    parts: parts.map((p) => ({ slot: p.slot, ...(p.flags ?? {}), v: p.m.v, i: p.m.i, pos: put(p.m.pos), nor: put(p.m.nor), idx: put(p.m.idx), ...(p.m.rig ? { rig: put(p.m.rig) } : {}) })),
    ...meta,
    ...Object.fromEntries(Object.entries(extra).map(([k, u]) => [k, put(u)])),
  }));
  let head = Buffer.from(JSON.stringify(json));
  head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 32)]);
  const size = Buffer.alloc(8);
  size.write("TOY1", 0, "latin1");
  size.writeUInt32LE(head.length, 4);
  return Buffer.concat([size, head, ...chunks]);
}
