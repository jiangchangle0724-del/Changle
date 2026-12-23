import { trouble } from "../trouble";
import { SHADE_FRAG, SHADE_VERT, SHEET_FRAG, SHEET_VERT } from "./shaders";

/**
 * Sheets of paper on a canvas (shaders.ts says how one bends). No library: one small program for the
 * sheets, one for their shadows, about forty triangles by forty for a sheet. The game's screens keep
 * the movement (peel.ts, throw.ts); this only draws what it is handed, back to front.
 */
export type Vec3 = [number, number, number];

export type Sheet = {
  w: number;
  h: number;
  /** its middle, from the middle of the canvas: right, up, towards the reader */
  x?: number;
  y?: number;
  z?: number;
  /** turned about x, then y, then z (radians) */
  rx?: number;
  ry?: number;
  rz?: number;
  paper: Vec3;
  ink?: Ink | null;
  /** rolled up from one side: which way it runs (unit vector), how far it has got, how tight, how far round */
  curl?: { dx: number; dy: number; at: number; r: number; wrap?: number };
  /** bowed along a line: which way, from where, how much (1 / radius; its sign is towards or away) */
  bow?: { dx: number; dy: number; from: number; k: number };
  /** a flutter running down it */
  wave?: { up: number; many: number; at: number };
  /** the shade of a sheet curling off it: that sheet's curl, and how dark */
  cast?: { dx: number; dy: number; at: number; soft: number; dark: number };
  /** the shade its own fold throws on the part still lying flat, just past the fold's loose edge */
  fold?: { soft: number; dark: number };
  /** the room's light falling off across it (0: evenly lit) */
  lamp?: number;
  dim?: number;
  alpha?: number;
  /** a coloured light on it (multiplies) */
  glow?: Vec3;
};
export type Shade = { x: number; y: number; w: number; h: number; soft: number; dark: number; tilt?: number };

/** What is on a sheet: a picture, clear where the paper shows. Drawn once, kept on the chip. */
export class Ink {
  tex: WebGLTexture | null = null;
  fresh = true;
  constructor(public canvas: HTMLCanvasElement) {}
  /** it was drawn on again */
  touch() {
    this.fresh = true;
  }
}

const GRID = 40;

function program(gl: WebGLRenderingContext, vert: string, frag: string) {
  const p = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vert],
    [gl.FRAGMENT_SHADER, frag],
  ] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (import.meta.env.DEV && !gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
    gl.deleteShader(s);
  }
  gl.bindAttribLocation(p, 0, "a");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? "paper");
  const at: Record<string, WebGLUniformLocation | null> = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < n; i++) {
    const u = gl.getActiveUniform(p, i)!;
    at[u.name] = gl.getUniformLocation(p, u.name);
  }
  return { p, at };
}
type Program = ReturnType<typeof program>;

/** Turned about x, then y, then z: the columns of the matrix, as WebGL takes them. */
function turn(rx: number, ry: number, rz: number): Float32Array {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  return new Float32Array([
    cz * cy, sz * cy, -sy,
    cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx,
    cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx,
  ]);
}

export class Paper {
  private gl: WebGLRenderingContext;
  private sheet!: Program;
  private shade!: Program;
  private grid!: { v: WebGLBuffer; i: WebGLBuffer; n: number };
  private w = 1;
  private h = 1;
  private dpr = 1;
  private eye = 1200;
  private inks = new Set<Ink>();
  /** the browser took the graphics chip away (a phone short of memory): nothing is drawn until it gives it back */
  lost = false;
  onRestore: (() => void) | null = null;
  private offs: (() => void)[] = [];

  /** Null where there is no WebGL to be had: the screens then lay plain notes out instead (plain.css). */
  static on(canvas: HTMLCanvasElement): Paper | null {
    try {
      const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "default" });
      return gl ? new Paper(canvas, gl) : null;
    } catch (e) {
      if (import.meta.env.DEV) console.warn("paper:", e);
      trouble("no paper", e);
      return null;
    }
  }

  private constructor(
    readonly canvas: HTMLCanvasElement,
    gl: WebGLRenderingContext,
  ) {
    this.gl = gl;
    this.build();
    const gone = (e: Event) => {
      e.preventDefault();
      this.lost = true;
    };
    const back = () => {
      this.lost = false;
      for (const i of this.inks) {
        i.tex = null;
        i.fresh = true;
      }
      this.inks.clear();
      this.build();
      this.onRestore?.();
    };
    canvas.addEventListener("webglcontextlost", gone);
    canvas.addEventListener("webglcontextrestored", back);
    this.offs.push(
      () => canvas.removeEventListener("webglcontextlost", gone),
      () => canvas.removeEventListener("webglcontextrestored", back),
    );
  }

  private build() {
    const gl = this.gl;
    this.sheet = program(gl, SHEET_VERT, SHEET_FRAG);
    this.shade = program(gl, SHADE_VERT, SHADE_FRAG);
    const v = new Float32Array((GRID + 1) * (GRID + 1) * 2);
    const ix = new Uint16Array(GRID * GRID * 6);
    for (let y = 0, k = 0; y <= GRID; y++)
      for (let x = 0; x <= GRID; x++) {
        v[k++] = x / GRID;
        v[k++] = y / GRID;
      }
    for (let y = 0, k = 0; y < GRID; y++)
      for (let x = 0; x < GRID; x++) {
        const a = y * (GRID + 1) + x;
        const b = a + GRID + 1;
        ix.set([a, a + 1, b + 1, a, b + 1, b], k);
        k += 6;
      }
    this.grid = { v: gl.createBuffer()!, i: gl.createBuffer()!, n: ix.length };
    gl.bindBuffer(gl.ARRAY_BUFFER, this.grid.v);
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.grid.i);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.LEQUAL);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  }

  /** The canvas's size on the page, in CSS pixels. Sharp enough for a phone's screen, never more than twice. */
  resize(w: number, h: number, dpr = Math.min(2, window.devicePixelRatio || 1)) {
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.dpr = dpr;
    this.eye = Math.max(this.w, this.h) * 1.9;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
  }

  /** Everything on the canvas, back to front: the shadows are under every sheet that comes after them. */
  draw(things: ({ shade: Shade } | { sheet: Sheet })[]) {
    const gl = this.gl;
    if (this.lost || gl.isContextLost()) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const t of things) "shade" in t ? this.drawShade(t.shade) : this.drawSheet(t.sheet);
  }

  private drawShade(s: Shade) {
    const gl = this.gl;
    const { p, at } = this.shade;
    gl.useProgram(p);
    gl.disable(gl.DEPTH_TEST);
    gl.uniform2f(at.uView, this.w, this.h);
    gl.uniform2f(at.uSize, s.w, s.h);
    gl.uniform2f(at.uAt, s.x, s.y);
    gl.uniform1f(at.uSoft, s.soft);
    gl.uniform1f(at.uTilt, s.tilt ?? 0);
    gl.uniform1f(at.uDark, s.dark);
    gl.drawElements(gl.TRIANGLES, this.grid.n, gl.UNSIGNED_SHORT, 0);
  }

  private drawSheet(s: Sheet) {
    const gl = this.gl;
    const { p, at } = this.sheet;
    const alpha = s.alpha ?? 1;
    if (alpha <= 0) return;
    gl.useProgram(p);
    // a sheet can fold over itself: nearer hides farther, within one sheet (each starts from a clean slate)
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(at.uView, this.w, this.h);
    gl.uniform1f(at.uEye, this.eye);
    gl.uniform2f(at.uSize, s.w, s.h);
    gl.uniform3f(at.uPos, s.x ?? 0, s.y ?? 0, s.z ?? 0);
    gl.uniformMatrix3fv(at.uTurn, false, turn(s.rx ?? 0, s.ry ?? 0, s.rz ?? 0));
    const c = s.curl;
    gl.uniform4f(at.uCurl, c?.dx ?? 0, c?.dy ?? 1, c?.at ?? 1e6, Math.max(1, c?.r ?? 100));
    gl.uniform1f(at.uWrap, c?.wrap ?? Math.PI);
    const b = s.bow;
    const k = b?.k ?? 0;
    gl.uniform4f(at.uBow, b?.dx ?? 0, b?.dy ?? -1, b?.from ?? -1e6, Math.abs(k) < 1e-5 ? 1e-5 : k);
    if (!b) gl.uniform4f(at.uBow, 0, -1, 1e6, 1e-5);
    gl.uniform3f(at.uWave, s.wave?.up ?? 0, s.wave?.many ?? 0, s.wave?.at ?? 0);
    gl.uniform3fv(at.uPaper, s.paper);
    gl.uniform3fv(at.uGlow, s.glow ?? [0, 0, 0]);
    gl.uniform1f(at.uAlpha, alpha);
    gl.uniform1f(at.uLamp, s.lamp ?? 0.4);
    gl.uniform1f(at.uDim, s.dim ?? 1);
    gl.uniform4f(at.uCast, s.cast?.dx ?? 0, s.cast?.dy ?? 1, s.cast?.at ?? 0, s.cast?.dark ?? 0);
    gl.uniform1f(at.uCastSoft, Math.max(1, s.cast?.soft ?? 1));
    // (where the loose edge has come back to: as far past the fold as the sheet has gone round and over it)
    const loose = c && s.fold ? Math.max(0, (s.w * Math.abs(c.dx) + s.h * Math.abs(c.dy)) / 2 - c.at - Math.min(Math.PI, c.wrap ?? Math.PI) * c.r) : 0;
    gl.uniform4f(at.uFold, c?.dx ?? 0, c?.dy ?? 1, (c?.at ?? 0) - loose, loose > 0 ? s.fold!.dark : 0);
    gl.uniform1f(at.uFoldSoft, Math.max(1, s.fold?.soft ?? 1));
    gl.uniform1f(at.uInked, s.ink ? 1 : 0);
    if (s.ink) {
      gl.activeTexture(gl.TEXTURE0);
      this.load(s.ink);
      gl.uniform1i(at.uInk, 0);
    }
    gl.drawElements(gl.TRIANGLES, this.grid.n, gl.UNSIGNED_SHORT, 0);
  }

  /** Put what is written on the chip (ahead of time, or on the first draw), and bind it. */
  load(ink: Ink) {
    const gl = this.gl;
    if (this.lost) return;
    if (!ink.tex) {
      ink.tex = gl.createTexture();
      ink.fresh = true;
      this.inks.add(ink);
    }
    gl.bindTexture(gl.TEXTURE_2D, ink.tex);
    if (!ink.fresh) return;
    ink.fresh = false;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ink.canvas);
    for (const [k, v] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    ] as const)
      gl.texParameteri(gl.TEXTURE_2D, k, v);
  }

  /** A sheet that has gone: let go of its ink. */
  drop(ink: Ink | null | undefined) {
    if (!ink?.tex) return;
    this.gl.deleteTexture(ink.tex);
    ink.tex = null;
    ink.fresh = true;
    this.inks.delete(ink);
  }

  /** Done with the canvas: give everything back at once (a page may only hold a few of these). */
  end() {
    this.offs.forEach((f) => f());
    for (const i of this.inks) this.gl.deleteTexture(i.tex);
    this.inks.clear();
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

/** "#f5df3b" as the chip takes it. */
export const rgb = (hex: string): Vec3 => [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16) / 255) as Vec3;
