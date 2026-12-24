// Three.js ties whatever a renderer has drawn to that renderer: each shape, material and picture calls it when
// it's disposed of. So one that's kept for the next round keeps the last one's renderer too, its canvas (on an
// iPhone, tens of megabytes of picture) and the page that was around it, round after round, until the phone runs
// out and Safari loads the page anew in the middle of a game (found 2026-12-24). Whoever keeps something lets go of
// it here, when a round's picture is over: disposed of, it's still good, and is sent again to whatever draws it next.
import * as THREE from "three";

/** What three.js itself shares among all renderers: the square every sprite is drawn on, and the table its lit materials look up. (The people: PeopleKit.letGo.) */
export function letGoOfShared(renderer: THREE.WebGLRenderer, scene: THREE.Object3D): void {
  const shared = new Set<{ dispose(): void }>();
  scene.traverse((object) => {
    if (object instanceof THREE.Sprite) shared.add(object.geometry);
    const { material } = object as THREE.Mesh;
    for (const one of Array.isArray(material) ? material : material ? [material] : []) {
      const { uniforms } = renderer.properties.get(one) as { uniforms?: Record<string, { value: unknown } | undefined> };
      const table = uniforms?.dfgLUT?.value;
      if (table instanceof THREE.Texture) shared.add(table);
    }
  });
  for (const one of shared) one.dispose();
}
