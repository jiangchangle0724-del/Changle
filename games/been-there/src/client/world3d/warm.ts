// Starting the 3D layer without holding the page up.
//
// A drawing program (a shader) is built by the browser off to one side once it's asked for, where the
// browser can do that (KHR_parallel_shader_compile: Chrome, Edge, Firefox, Safari). three.js asks for
// one as it first draws with it, and then waits for it right there. With nothing in the browser's cache
// a computer's graphics driver takes a tenth to a quarter of a second over each of the fifty-odd
// programs this layer has: the page stood still for nearly four seconds in all as the board came up, in
// three goes (measured on Steve's computer, 12-04: 0.7 s making the room's reflections, 1.25 s at the
// first frame, 1.8 s as the travelers arrived).
//
// So everything is asked for first, with nothing drawn, and the layer waits, the page going on
// meanwhile, until the browser says it's all built (main.ts). Where the browser can't say, a program
// counts as built at once and is built as it's first used, as it always was.
import { type Camera, type Light, type Material, type Object3D, type Scene, type Texture, type WebGLRenderer } from "three";

/** Whether every program asked for so far is built. */
export function built(renderer: WebGLRenderer): boolean {
  const programs = (renderer.info.programs ?? []) as unknown as { isReady?: () => boolean }[];
  for (const p of programs) if (p.isReady && !p.isReady()) return false;
  return true;
}

/**
 * Run `make` with the renderer drawing nothing: whatever it would draw, into whatever it would draw it,
 * is only asked for. For a maker that draws as it goes and can't be asked beforehand (three's
 * PMREMGenerator: the room's reflections): run once like this, wait till `built`, then run for real.
 */
export function askOnly<T>(renderer: WebGLRenderer, make: () => T): T {
  const real = renderer.render;
  renderer.render = (scene: Object3D, camera: Camera) => {
    renderer.compile(scene, camera);
  };
  try {
    return make();
  } finally {
    renderer.render = real;
  }
}

/**
 * Ask for the programs the shadows in `scene` are drawn with, the lights of `lights` casting them.
 * three makes those only as a shadow is first drawn, one for each kind of thing that casts (still,
 * skinned, instanced, cut out by its picture), so they can't be asked for with the scene's own. The
 * shadow pass is run here with the renderer drawing nothing: each thing it would draw is asked for
 * instead, as the pass would draw it. Hidden things, and things out of the light's sight, are asked
 * for too: they cast when their time comes (the dice, a card held up).
 */
export function askShadows(renderer: WebGLRenderer, scene: Scene, camera: Camera, lights: Light[]): void {
  const casting = lights.filter((l) => l.castShadow);
  if (!renderer.shadowMap.enabled || !casting.length) return;
  const hidden: Object3D[] = [];
  const culled: Object3D[] = [];
  scene.traverse((o) => {
    if ((o as unknown as { isLight?: boolean }).isLight) return;
    if (!o.visible) {
      hidden.push(o);
      o.visible = true;
    }
    if (o.frustumCulled) {
      culled.push(o);
      o.frustumCulled = false;
    }
  });
  const real = renderer.renderBufferDirect;
  const asked = new Set<string>();
  try {
    renderer.renderBufferDirect = (cam, _scene, geometry, material, object) => {
      // (once for each kind: the pass's own material is one, set up afresh for each thing it draws)
      const m = material as Material & { map?: { uuid: string } | null; alphaMap?: { uuid: string } | null };
      const o = object as Object3D & { isSkinnedMesh?: boolean; isInstancedMesh?: boolean; instanceColor?: unknown; morphTexture?: unknown };
      const kind = [
        m.uuid,
        m.side,
        m.alphaTest,
        m.map?.uuid ?? "",
        m.alphaMap?.uuid ?? "",
        o.isSkinnedMesh ? 1 : 0,
        o.isInstancedMesh ? 1 : 0,
        o.instanceColor ? 1 : 0,
        o.morphTexture ? 1 : 0,
        Object.keys(geometry.attributes).sort().join(","),
        Object.keys(geometry.morphAttributes).sort().join(","),
      ].join("|");
      if (asked.has(kind)) return;
      asked.add(kind);
      // (the thing itself, with the pass's material where its own is)
      const twin = Object.create(object, { material: { value: material } }) as Object3D;
      const one = { traverse: (visit: (o: Object3D) => void) => visit(twin), traverseVisible: () => {} } as unknown as Object3D;
      renderer.compile(one, cam, scene);
    };
    renderer.shadowMap.render(casting, scene, camera);
  } finally {
    renderer.renderBufferDirect = real;
    for (const o of hidden) o.visible = false;
    for (const o of culled) o.frustumCulled = true;
  }
}

/**
 * The pictures everything in `scene` is drawn with, hidden things too, that are ready to go to the
 * graphics card (painted or loaded; not the ones the renderer draws into itself). Sent a few at a time
 * while the layer waits for its programs (`renderer.initTexture`), they aren't all sent with its first
 * frame, which took a twentieth of a second and more of it on a computer.
 */
export function pictures(scene: Object3D): Texture[] {
  const found = new Set<Texture>();
  const take = (v: unknown) => {
    const t = v as (Texture & { isRenderTargetTexture?: boolean }) | null | undefined;
    if (t && t.isTexture && !t.isRenderTargetTexture && t.version > 0 && t.image) found.add(t);
  };
  scene.traverse((o) => {
    const of = (o as unknown as { material?: Material | Material[] }).material;
    if (!of) return;
    for (const m of Array.isArray(of) ? of : [of]) {
      for (const v of Object.values(m)) take(v);
      const uniforms = (m as unknown as { uniforms?: Record<string, { value: unknown } | undefined> }).uniforms;
      if (uniforms) for (const k in uniforms) take(uniforms[k]?.value);
    }
  });
  return [...found];
}
