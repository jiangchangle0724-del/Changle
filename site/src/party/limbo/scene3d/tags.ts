import * as THREE from "three";

/**
 * Names over heads. All of them are written on one sheet, a line each, and drawn in one call as
 * little signs that face the camera and stay the same size on the screen however far back someone is.
 */

const W = 384;
const LINE = 64;
/** Two that would cover each other move apart, this much of a sign's height at most (still over their own heads; in a crowd, near enough), and leave this much of it between them. */
const APART = 0.95;
const APART_CROWD = 2.6;
const GAP = 0.12;
/** ...and this much of it is left under the giant word. */
const UNDER = 0.1;
/** More than this many are a crowd: their names stand in rows, each a sign lower than the one before, this many at most. */
const CROWD = 6;
const ROWS = 3;
const ROW = 1.04;

/** One name on the screen, counted in signs' heights from the middle: how long its sign is, `go` how far aside it was moved, `down` the row it stands in. */
export type Sign = { row: number; x: number; y: number; long: number; go: number; down: number };

/**
 * Where everybody's name goes, so that all of them can be read: none over another, none over the edge (`edge` from
 * the middle), none in the giant word above (`sill` is as high as they may stand). A few move aside for each other;
 * a crowd under one bar has more name than room, so its names stand in rows. `kept`: the row each one stood in a
 * moment ago, and stays in while it can, so that nobody's name hops up and down as they jog.
 */
export function arrange(signs: Sign[], edge: number, sill: number, kept: Uint8Array) {
  for (const a of signs) a.y = Math.min(a.y, sill);
  const along = [...signs].sort((a, b) => a.x - b.x);
  const crowd = signs.length > CROWD;
  const most = crowd ? APART_CROWD : APART;
  const level = (a: Sign) => a.y - a.down * ROW;
  const over = (a: Sign, b: Sign) => (a.long + b.long) / 2 + GAP - (b.x + b.go - a.x - a.go);
  if (crowd) {
    const placed: Sign[] = [];
    for (const b of along) {
      let least = Infinity;
      let best = 0;
      for (const down of [kept[b.row], 0, 1, 2].filter((k, i, all) => k < ROWS && all.indexOf(k) === i)) {
        b.down = down;
        const by = Math.max(0, ...placed.filter((a) => Math.abs(level(a) - level(b)) < 0.9).map((a) => over(a, b)));
        // (what two of them can still give each other sideways is as good as room; the row it is in, a little more so)
        if (by <= (down === kept[b.row] ? 1.3 : 1) * APART) {
          best = down;
          break;
        }
        if (by < least) [least, best] = [by, down];
      }
      b.down = best;
      placed.push(b);
    }
  }
  for (const a of signs) kept[a.row] = a.down;
  // each with the next one along at its own height (a front row's names are further down, and nothing to do with these)
  const pairs = along.flatMap((b, i) => {
    const a = along.slice(0, i).reverse().find((o) => Math.abs(level(o) - level(b)) < 0.8);
    return a ? [[a, b] as const] : [];
  });
  for (let pass = 0, moved = true; moved && pass < 30; pass++) {
    moved = false;
    for (const [a, b] of pairs) {
      const by = over(a, b);
      if (by <= 0.02) continue;
      moved = true;
      a.go = Math.max(-most, a.go - by / 2, Math.min(a.go, a.long / 2 - edge - a.x));
      b.go = Math.min(most, b.go + by / 2, Math.max(b.go, edge - b.long / 2 - b.x));
    }
  }
}

export type Tags = {
  mesh: THREE.InstancedMesh;
  /** Someone's name, on their line; and a mark after it, in the bar's colour (`gel`). */
  write(row: number, name: string, color: string, mark?: string): void;
  begin(): void;
  put(row: number, x: number, y: number, z: number): void;
  /** `h`: how tall the canvas is; `line`: how tall a name is on it; `horizon`: how far down it the horizon is, where the giant word stands (all pixels). */
  end(camera: THREE.PerspectiveCamera, h: number, line: number, horizon: number): void;
  dispose(): void;
};

export function makeTags(max: number, gel: string): Tags {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = LINE * max;
  const g = c.getContext("2d")!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  const geo = new THREE.PlaneGeometry(1, 1);
  const rows = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  rows.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("aRow", rows);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aRow;").replace("#include <uv_vertex>", `#include <uv_vertex>\nvMapUv = vec2(uv.x, 1.0 - (aRow + 1.0 - uv.y) / ${max}.0);`);
  };
  mat.customProgramCacheKey = () => "limbo-tags";
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  mesh.count = 0;
  const at: (Sign & { p: THREE.Vector3; /** how high it was before it was arranged */ up: number })[] = [];
  const kept = new Uint8Array(max);
  /** how long each one's sign is, for a sign one tall */
  const long = new Float32Array(max);
  const m = new THREE.Matrix4();
  const s = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  return {
    mesh,
    write(row, name, color, mark = "") {
      const y = row * LINE;
      g.clearRect(0, y, W, LINE);
      g.font = "800 34px system-ui, -apple-system, 'PingFang SC', 'Noto Sans SC', sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      const letters = Array.from(name);
      let text = name;
      const more = mark ? g.measureText(mark).width + 12 : 0;
      // (short enough that two people side by side don't cover each other's: the giant word has the whole name)
      while (letters.length > 1 && g.measureText(text).width > W * 0.52 - more) {
        letters.pop();
        text = letters.join("") + "…";
      }
      const named = g.measureText(text).width;
      const w = named + more + 40;
      long[row] = w / LINE;
      g.fillStyle = "rgba(14, 12, 34, 0.66)";
      g.beginPath();
      g.roundRect(W / 2 - w / 2, y + 6, w, LINE - 12, (LINE - 12) / 2);
      g.fill();
      g.textAlign = "left";
      g.fillStyle = color;
      g.fillText(text, W / 2 - w / 2 + 20, y + LINE / 2 + 1);
      if (mark) {
        g.fillStyle = gel;
        g.fillText(mark, W / 2 + w / 2 - 20 - more + 12, y + LINE / 2 + 1);
      }
      tex.needsUpdate = true;
    },
    begin() {
      at.length = 0;
    },
    put(row, x, y, z) {
      at.push({ row, p: new THREE.Vector3(x, y, z), x: 0, y: 0, up: 0, long: long[row], go: 0, down: 0 });
    },
    end(camera, h, line, horizon) {
      // (the far ones first: a nearer name goes over a further one)
      at.sort((a, b) => b.p.distanceToSquared(camera.position) - a.p.distanceToSquared(camera.position));
      for (const a of at) {
        s.copy(a.p).project(camera);
        a.x = ((s.x / 2) * h * camera.aspect) / line;
        a.up = a.y = ((s.y / 2) * h) / line;
      }
      arrange(at, (h * camera.aspect) / line / 2 - 0.3, (h / 2 - horizon) / line - UNDER - 0.5, kept);
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      up.setFromMatrixColumn(camera.matrixWorld, 1);
      at.forEach(({ row, p, y, up: was, go, down }, i) => {
        // as tall on the screen whatever the distance
        const d = p.distanceTo(camera.position);
        const k = (line / h) * 2 * Math.tan((camera.fov * Math.PI) / 360) * d;
        p.addScaledVector(right, go * k).addScaledVector(up, (y - down * ROW - was) * k);
        m.compose(p, camera.quaternion, s.set((k * W) / LINE, k, 1));
        mesh.setMatrixAt(i, m);
        (rows.array as Float32Array)[i] = row;
      });
      mesh.count = at.length;
      mesh.visible = at.length > 0;
      if (at.length) {
        mesh.instanceMatrix.needsUpdate = true;
        rows.needsUpdate = true;
      }
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      tex.dispose();
      mesh.dispose();
    },
  };
}
