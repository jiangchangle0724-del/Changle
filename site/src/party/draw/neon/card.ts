import { FLOATS } from "./pieces";

/*
 * The graphics card, a little less wordy: programs, pictures to draw into, and drawing over the whole
 * of one. The board (neon.ts) and the street (street.ts) are both drawn with these.
 */

export type Target = { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number };
export type Program = { p: WebGLProgram; u: (name: string) => WebGLUniformLocation | null; /** what it is made of, until it is made */ parts: WebGLShader[] };
/** lines as pieces: a buffer, and how to read it */
export type Batch = { buf: WebGLBuffer; vao: WebGLVertexArrayObject };

export const hex = (c: string): [number, number, number] => {
  const n = parseInt(c.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
export const linear = (c: string) => hex(c).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
/** a color as strong as it gets: neon has no dull shades */
export const pure = (c: string) => {
  const l = linear(c);
  const m = Math.max(...l, 1e-3);
  return l.map((v) => v / m) as [number, number, number];
};

export class Card {
  readonly float: boolean;
  /** what a pass over the whole picture reads: nothing */
  readonly none: WebGLVertexArrayObject;
  /** a phone that says whether a program is made without making us wait until it is */
  readonly patient: KHR_parallel_shader_compile | null;

  constructor(readonly gl: WebGL2RenderingContext) {
    this.float = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
    this.none = gl.createVertexArray()!;
    this.patient = gl.getExtension("KHR_parallel_shader_compile");
  }

  /**
   * A program, started and not waited for: a phone makes several at once, and the first question about one
   * stands still until it is made. Start them all, then `check` them.
   */
  program(vs: string, fs: string, attribs?: readonly string[]): Program {
    const gl = this.gl;
    const p = gl.createProgram()!;
    const parts = (
      [
        [gl.VERTEX_SHADER, vs],
        [gl.FRAGMENT_SHADER, fs],
      ] as const
    ).map(([type, src]) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
      return s;
    });
    attribs?.forEach((a, i) => gl.bindAttribLocation(p, i, a));
    gl.linkProgram(p);
    const known = new Map<string, WebGLUniformLocation | null>();
    return {
      p,
      parts,
      u: (name) => {
        if (!known.has(name)) known.set(name, gl.getUniformLocation(p, name));
        return known.get(name)!;
      },
    };
  }

  /** Is it made? (On a phone that can't say: yes, and `check` does the waiting.) */
  made(p: Program): boolean {
    return !this.patient || this.gl.isContextLost() || !!this.gl.getProgramParameter(p.p, this.patient.COMPLETION_STATUS_KHR);
  }

  /** Waits until these are made; throws if one of them didn't come out. */
  check(...programs: Program[]) {
    const gl = this.gl;
    for (const q of programs) {
      if (!gl.getProgramParameter(q.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error([...q.parts.map((s) => gl.getShaderInfoLog(s)), gl.getProgramInfoLog(q.p)].filter(Boolean).join("\n") || "a program didn't link");
      q.parts.splice(0).forEach((s) => gl.deleteShader(s));
    }
  }

  /** Pieces (pieces.ts) as instances: where each of their numbers goes. */
  batch(): Batch {
    const gl = this.gl;
    const buf = gl.createBuffer()!;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      if (i < 2) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
      else gl.vertexAttribPointer(i, 4, gl.UNSIGNED_BYTE, true, FLOATS * 4, 32);
      gl.vertexAttribDivisor(i, 1);
    }
    return { buf, vao };
  }

  texture(w: number, h: number, half: boolean, smooth = true) {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (half && this.float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  target(w: number, h: number, half: boolean): Target {
    const gl = this.gl;
    const tex = this.texture(w, h, half);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  }

  drop(t: Target | null | undefined) {
    if (!t) return;
    this.gl.deleteTexture(t.tex);
    this.gl.deleteFramebuffer(t.fb);
  }

  /** Every pixel of a picture (null: the canvas). */
  pass(t: Target | null) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null);
    gl.viewport(0, 0, t ? t.w : gl.canvas.width, t ? t.h : gl.canvas.height);
    gl.bindVertexArray(this.none);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  read(p: Program, name: string, unit: number, tex: WebGLTexture) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(p.u(name), unit);
  }
}

/** how much of its own light each size keeps, from the smallest spread to the widest */
const OWN = [0.15, 0.3, 0.46, 0.5, 0.42, 0.32];

/**
 * Light spread out: what gives it off, at a quarter of the canvas, made smaller and smaller (`down`)
 * and added up again on the way back (`up`). up[0] is light close to its tube, up[1] what falls on the
 * wall round it.
 */
export class Spread {
  readonly down: Target[] = [];
  readonly up: Target[] = [];

  constructor(
    private card: Card,
    private programs: { down: Program; up: Program },
    W: number,
    H: number,
    private levels = 7,
  ) {
    for (let i = 0, w = W / 4, h = H / 4; i < levels; i++, w /= 2, h /= 2) {
      const a = Math.max(2, Math.ceil(w));
      const b = Math.max(2, Math.ceil(h));
      this.down.push(card.target(a, b, true));
      if (i < levels - 1) this.up.push(card.target(a, b, true));
    }
  }

  /** Spread what is in down[0]. */
  run() {
    const { card, down, up, levels } = this;
    const gl = card.gl;
    let p = this.programs.down;
    gl.useProgram(p.p);
    gl.uniform1f(p.u("uFlip"), 1);
    for (let i = 1; i < levels; i++) {
      const from = down[i - 1];
      card.read(p, "uT", 0, from.tex);
      gl.uniform2f(p.u("uH"), 0.5 / from.w, 0.5 / from.h);
      card.pass(down[i]);
    }
    p = this.programs.up;
    gl.useProgram(p.p);
    gl.uniform1f(p.u("uFlip"), 1);
    for (let i = levels - 2; i >= 0; i--) {
      const from = i === levels - 2 ? down[levels - 1] : up[i + 1];
      card.read(p, "uT", 0, from.tex);
      card.read(p, "uD", 1, down[i].tex);
      gl.uniform2f(p.u("uH"), 0.5 / from.w, 0.5 / from.h);
      gl.uniform2f(p.u("uMix"), OWN[i], i === levels - 2 ? 0.36 : 1);
      card.pass(up[i]);
    }
  }

  drop() {
    [...this.down, ...this.up].forEach((t) => this.card.drop(t));
  }
}
