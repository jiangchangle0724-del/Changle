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
  const at: { row: number; p: THREE.Vector3; x: number; y: number; go: number }[] = [];
  /** how long each one's sign is, for a sign one tall */
  const long = new Float32Array(max);
  const m = new THREE.Matrix4();
  const s = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  /** Side by side as they are on the screen: no name over another, none over the edge (`edge` from the middle). (Everything counts in signs' heights; `go` is how far aside.) */
  const spread = (edge: number) => {
    const most = at.length > 6 ? APART_CROWD : APART;
    const row = [...at].sort((a, b) => a.x - b.x);
    // each with the next one along at its own height (a front row's names are further down, and nothing to do with these)
    const pairs = row.flatMap((b, i) => {
      const a = row.slice(0, i).reverse().find((o) => Math.abs(o.y - b.y) < 0.8);
      return a ? [[a, b] as const] : [];
    });
    for (let pass = 0, moved = true; moved && pass < 30; pass++) {
      moved = false;
      for (const [a, b] of pairs) {
        const over = (long[a.row] + long[b.row]) / 2 + GAP - (b.x + b.go - a.x - a.go);
        if (over <= 0.02) continue;
        moved = true;
        a.go = Math.max(-most, a.go - over / 2, Math.min(a.go, long[a.row] / 2 - edge - a.x));
        b.go = Math.min(most, b.go + over / 2, Math.max(b.go, edge - long[b.row] / 2 - b.x));
      }
    }
  };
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
      at.push({ row, p: new THREE.Vector3(x, y, z), x: 0, y: 0, go: 0 });
    },
    end(camera, h, line, horizon) {
      // (the far ones first: a nearer name goes over a further one)
      at.sort((a, b) => b.p.distanceToSquared(camera.position) - a.p.distanceToSquared(camera.position));
      for (const a of at) {
        s.copy(a.p).project(camera);
        a.x = ((s.x / 2) * h * camera.aspect) / line;
        a.y = ((s.y / 2) * h) / line;
      }
      if (at.length > 1) spread((h * camera.aspect) / line / 2 - 0.3);
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      up.setFromMatrixColumn(camera.matrixWorld, 1);
      const sill = (h / 2 - horizon) / line - UNDER - 0.5;
      at.forEach(({ row, p, y, go }, i) => {
        // as tall on the screen whatever the distance
        const d = p.distanceTo(camera.position);
        const k = (line / h) * 2 * Math.tan((camera.fov * Math.PI) / 360) * d;
        p.addScaledVector(right, go * k).addScaledVector(up, Math.min(0, sill - y) * k);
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
