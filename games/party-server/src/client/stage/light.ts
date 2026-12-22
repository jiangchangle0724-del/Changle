// The room the dancers are lit by, as a few glowing panels in a dark violet box (the same set as the
// site's toys: site/scripts/art/kit.py's studio): glossy things show it in their shine.
import { BackSide, BoxGeometry, Color, DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, Scene, SphereGeometry } from "three";

export function envScene(a = "#ff5fa2", b = "#31b9ff"): Scene {
  const s = new Scene();
  const room = new Mesh(new SphereGeometry(20, 24, 16), new MeshBasicMaterial({ color: new Color("#4a4390").multiplyScalar(0.62), side: BackSide }));
  s.add(room);
  const up = new Mesh(new SphereGeometry(19, 24, 8, 0, Math.PI * 2, 0, 1.1), new MeshBasicMaterial({ color: new Color("#b6aef0").multiplyScalar(0.85), side: BackSide }));
  s.add(up);
  const panel = (w: number, h: number, at: [number, number, number], color: string, k: number) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k), side: DoubleSide }));
    m.position.set(...at);
    m.lookAt(0, 1, 0);
    s.add(m);
  };
  // the softbox up front on the left, a cool fill on the right, one overhead, two gels behind
  panel(5, 5, [-6, 9, 8], "#fff6ea", 9);
  panel(4, 6, [9, 4, 6], "#cfd6ff", 1.8);
  panel(6, 6, [0, 13, 1], "#ffffff", 3.0);
  panel(4, 9, [-11, 4, -6], a, 5);
  panel(4, 9, [11, 4, -6], b, 5);
  // a pale floor throws some back up
  const f = new Mesh(new BoxGeometry(14, 0.1, 14), new MeshBasicMaterial({ color: new Color("#8f86d8").multiplyScalar(0.55) }));
  f.position.y = -3;
  s.add(f);
  return s;
}
