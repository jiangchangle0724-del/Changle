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

/** A program as three keeps it (`renderer.info.programs`): whether it's built, and what it's looked
 * into with the first time it's used. */
type Program = { isReady?: () => boolean; getUniforms?: () => unknown; getAttributes?: () => unknown };
const programsOf = (renderer: WebGLRenderer) => (renderer.info.programs ?? []) as unknown as Program[];

/** Whether every program asked for so far is built. */
export function built(renderer: WebGLRenderer): boolean {
  for (const p of programsOf(renderer)) if (p.isReady && !p.isReady()) return false;
  return true;
}

const opened = new WeakSet<Program>();
/**
 * Look into each program that's built and hasn't been yet (what three does as it first draws with one:
 * its errors, its uniforms and attributes), until the clock says `until` (performance.now()). Whether
 * every program is built and looked into.
 *
 * The first look at a program has to hear back from the graphics card, which answers when it has done
 * everything it was sent before. In a first frame that's the drawing just sent with the program
 * before, and a graphics card takes a twentieth of a second over a program's first drawing: fifty
 * programs looked into one after another as they drew held the page for half a second, built or not
 * (measured, 12-04). Looked into beforehand, with nothing sent, each answers at once.
 */
export function open(renderer: WebGLRenderer, until: number): boolean {
  let all = true;
  for (const p of programsOf(renderer)) {
    if (opened.has(p)) continue;
    if ((p.isReady && !p.isReady()) || performance.now() >= until) {
      all = false;
      continue;
    }
    try {
      p.getUniforms?.();
      p.getAttributes?.();
    } catch {
      // (then as it's first drawn with)
    }
    opened.add(p);
  }
  return all;
}

/**
 * The scene's own programs, hidden things' too, asked for `per` things at a time, with the scene's
 * lights as they are: what `renderer.compile(scene, camera)` does in one go, which works every
 * material's program out at once, a tenth of a second and more of the page's time on a computer.
 * (`only`: just this part of it.)
 */
export function askScene(renderer: WebGLRenderer, scene: Scene, camera: Camera, per = 10, only: Object3D = scene): (() => void)[] {
  const things: Object3D[] = [];
  only.traverse((o) => {
    if ((o as unknown as { material?: unknown }).material) things.push(o);
  });
  const asks: (() => void)[] = [];
  for (let i = 0; i < things.length; i += per) {
    const some = things.slice(i, i + per);
    const these = { traverse: (visit: (o: Object3D) => void) => some.forEach(visit), traverseVisible: () => {} } as unknown as Object3D;
    asks.push(() => {
      renderer.compile(these, camera, scene);
    });
  }
  return asks;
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
    // (the map is drawn when the frame loop asks, `pace.ts`: asked here, or the pass does nothing)
    renderer.shadowMap.needsUpdate = true;
    renderer.shadowMap.render(casting, scene, camera);
  } finally {
    renderer.renderBufferDirect = real;
    // (that pass drew nothing into the map: the next frame draws it for real)
    renderer.shadowMap.needsUpdate = true;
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

/**
 * How much of a frame coming up may take (ms), `gap` ms after the last one: two fifths of that, 6 ms
 * at the least and 24 at the most. A screen at sixty frames a second gives 6 or 7; one at twenty,
 * where a fixed 6 ms a frame would have had the layer come up seconds later than it need, gives 20.
 */
export const sliceFor = (gap: number): number => Math.max(6, Math.min(24, gap * 0.4));
