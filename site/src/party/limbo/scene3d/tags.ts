import * as THREE from "three";

/**
 * Names over heads. All of them are written on one sheet, a line each, and drawn in one call as
 * little signs that face the camera and stay the same size on the screen however far back someone is.
 */

const W = 384;
const LINE = 64;

export type Tags = {
  mesh: THREE.InstancedMesh;
  /** Someone's name, on their line. */
  write(row: number, name: string, color: string): void;
  begin(): void;
  put(row: number, x: number, y: number, z: number): void;
  /** `h`: how tall the canvas is; `line`: how tall a name is on it (pixels both). */
  end(camera: THREE.PerspectiveCamera, h: number, line: number): void;
  dispose(): void;
};

export function makeTags(max: number): Tags {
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
  const at: { row: number; p: THREE.Vector3 }[] = [];
  const m = new THREE.Matrix4();
  const s = new THREE.Vector3();
  return {
    mesh,
    write(row, name, color) {
      const y = row * LINE;
      g.clearRect(0, y, W, LINE);
      g.font = "800 34px system-ui, -apple-system, 'PingFang SC', 'Noto Sans SC', sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      const letters = Array.from(name);
      let text = name;
      // (short enough that two people side by side don't cover each other's: the giant word has the whole name)
      while (letters.length > 1 && g.measureText(text).width > W * 0.52) {
        letters.pop();
        text = letters.join("") + "…";
      }
      const w = g.measureText(text).width + 40;
      g.fillStyle = "rgba(14, 12, 34, 0.66)";
      g.beginPath();
      g.roundRect(W / 2 - w / 2, y + 6, w, LINE - 12, (LINE - 12) / 2);
      g.fill();
      g.fillStyle = color;
      g.fillText(text, W / 2, y + LINE / 2 + 1);
      tex.needsUpdate = true;
    },
    begin() {
      at.length = 0;
    },
    put(row, x, y, z) {
      at.push({ row, p: new THREE.Vector3(x, y, z) });
    },
    end(camera, h, line) {
      // (the far ones first: a nearer name goes over a further one)
      at.sort((a, b) => b.p.distanceToSquared(camera.position) - a.p.distanceToSquared(camera.position));
      at.forEach(({ row, p }, i) => {
        // as tall on the screen whatever the distance
        const d = p.distanceTo(camera.position);
        const k = (line / h) * 2 * Math.tan((camera.fov * Math.PI) / 360) * d;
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
