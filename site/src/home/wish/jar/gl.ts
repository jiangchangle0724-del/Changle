import { paperStar } from "./mesh";
import { MOST } from "./pile";
import { AHEAD, DROP, EYE, FAR, FLOOR, TALL, UP, WIDE } from "./shape";

/**
 * Draws the stars between the two halves of the picture (WebGL 2, no library: one mesh, drawn once for
 * every star). The light is the studio's in scripts/art/kit.py worked out by hand: a warm softbox up on
 * the left, a cool one low on the right, the two gels behind, so a star here looks like the ones drawn
 * in Blender. From the back: the light the stars throw on the table, the stars in the jar, their glow,
 * the front of the glass, and last the star that is out of the jar.
 */
export type Star = {
  x: number;
  y: number;
  z: number;
  size: number;
  /** which way it is turned (a quaternion, at `turn` in `turns`) */
  turns: Float32Array;
  turn: number;
  color: readonly [number, number, number];
  /** 0 to 1 and over: how brightly it shines by itself */
  glow: number;
  /** 0 to 1: how buried it is */
  shade: number;
  /** out of the jar, in front of the glass */
  out: boolean;
};

const STRIDE = 13;

const V_STAR = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
layout(location=2) in vec4 iAt; layout(location=3) in vec4 iTurn; layout(location=4) in vec3 iCol; layout(location=5) in vec2 iLit;
uniform vec3 uEye, uAhead, uUp; uniform vec2 uHalf; uniform float uFar, uDrop;
out vec3 vN; out vec3 vP; out vec3 vL; flat out vec3 vCol; flat out vec2 vLit;
vec3 spin(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
void main(){
  vec3 p = iAt.xyz + spin(iTurn, aP)*iAt.w;
  vN = spin(iTurn, aN); vP = p; vL = aP; vCol = iCol; vLit = iLit;
  vec3 r = p - uEye; float d = dot(r, uAhead);
  gl_Position = vec4(r.x*uFar/uHalf.x, (dot(r, uUp)*uFar + uDrop*d)/uHalf.y, (d - 5.4)/4.4*d, d);
}`;

const F_STAR = `#version 300 es
precision highp float;
in vec3 vN; in vec3 vP; in vec3 vL; flat in vec3 vCol; flat in vec2 vLit;
uniform vec3 uEye; out vec4 o;
// a softbox seen from the star: which way it is, its two sides, how far it reaches along each
float box(vec3 r, vec3 d, vec3 a, vec3 b, vec2 s, float soft){
  float k = dot(r, d); if(k <= 0.05) return 0.;
  vec2 q = abs(vec2(dot(r,a), dot(r,b))/k) - s;
  return (1. - smoothstep(-soft, soft, q.x))*(1. - smoothstep(-soft, soft, q.y));
}
float wrap(vec3 n, vec3 d, float w){ return max(0., (dot(n,d) + w)/(1. + w)); }
vec3 neutral(vec3 c){
  float x = min(c.r, min(c.g, c.b)); c -= x < .08 ? x - 6.25*x*x : .04;
  float p = max(c.r, max(c.g, c.b)); if(p < .76) return c;
  float q = 1. - .0576/(p + .24 - .76); c *= q/p; return mix(c, vec3(q), 1. - 1./(.15*(p - q) + 1.));
}
void main(){
  vec3 n = normalize(vN), e = normalize(uEye - vP), r = reflect(-e, n);
  float nv = max(0., dot(n, e));
  const vec3 K = vec3(-.457,-.600,.657), L = vec3(.722,-.619,.309), A = vec3(-.717,.609,.340), B = vec3(.754,.539,.377), T = vec3(0.,.1,.995);
  float open = 1. - .58*vLit.y;
  // (the paper is dyed, not painted: where the light is weak its colour deepens)
  vec3 dye = pow(vCol, vec3(1.22));
  // light on the paper, a little of it coming through
  vec3 lit = vec3(1.,.955,.90)*wrap(n,K,.30)*1.18*open + vec3(.81,.84,1.)*wrap(n,L,.4)*.30*open + vec3(1.,.114,.36)*wrap(n,A,.25)*.55 + vec3(.03,.48,1.)*wrap(n,B,.25)*.55 + vec3(.92,.94,1.)*wrap(n,T,.5)*.34*open + vec3(.16,.13,.34)*(.6 + .4*n.z)*open;
  // the folds: a hair darker along the ridges' feet, lighter at the tips where the paper is thin
  float rad = length(vL.xy);
  vec3 c = mix(dye, vCol, clamp(dot(lit, vec3(.4)), 0., 1.))*(lit + .10*smoothstep(.55,1.,rad));
  // its own light, strongest in the middle
  c += vCol*vLit.x*(1.15 - .55*rad);
  // the varnish
  float f = .04 + .96*pow(1. - nv, 5.);
  vec3 room = mix(vec3(.010,.007,.052), vec3(.27,.24,.68), smoothstep(-.3,.9,r.z))*.5;
  room += vec3(1.,.955,.90)*24.*box(r, K, vec3(.795,-.606,0.), vec3(.398,.522,.754), vec2(.17), .05)*open;
  room += vec3(.62,.67,1.)*5.*box(r, L, vec3(.651,.759,0.), vec3(-.235,.201,.951), vec2(.24), .10);
  room += vec3(1.,.09,.33)*20.*box(r, A, vec3(.647,.762,0.), vec3(.259,-.220,.940), vec2(.16,.29), .06);
  room += vec3(.03,.48,1.)*20.*box(r, B, vec3(.582,-.813,0.), vec3(-.307,-.219,.926), vec2(.16,.29), .06);
  c = neutral(c + room*f);
  o = vec4(mix(c*12.92, 1.055*pow(max(c, 1e-5), vec3(1./2.4)) - .055, step(.0031308, c)), 1.);
}`;

const V_FLAT = `#version 300 es
precision highp float;
layout(location=0) in vec2 aQ;
uniform vec3 uEye, uAhead, uUp, uAt; uniform vec2 uHalf, uSize; uniform float uFar, uDrop; uniform int uLie;
out vec2 vQ;
void main(){
  vQ = aQ;
  // 0: a picture over everything; 1: lying on the table; 2: standing up, facing the eye
  if(uLie == 0){ gl_Position = vec4((aQ*uSize + uAt.xy)/uHalf, 0., 1.); return; }
  vec3 p = uLie == 1 ? uAt + vec3(aQ*uSize, 0.) : uAt + vec3(aQ.x*uSize.x, 0., 0.) + uUp*aQ.y*uSize.y;
  vec3 r = p - uEye; float d = dot(r, uAhead);
  gl_Position = vec4(r.x*uFar/uHalf.x, (dot(r, uUp)*uFar + uDrop*d)/uHalf.y, 0., d);
}`;
const F_GLOW = `#version 300 es
precision highp float; in vec2 vQ; uniform vec4 uCol; uniform float uFall; out vec4 o;
void main(){ float d = 1. - min(1., length(vQ)); o = uCol*pow(d, uFall); }`;
const F_PIC = `#version 300 es
precision highp float; in vec2 vQ; uniform sampler2D uPic; uniform int uAsIs; out vec4 o;
void main(){
  // 1: what was drawn in fewer dots, as it is
  if(uAsIs == 1){ o = texture(uPic, vQ*.5 + .5); return; }
  // 0: the glass, cleaned: what is barely there is let through, the edges and the lights on it stay
  vec4 c = texture(uPic, vec2(vQ.x, -vQ.y)*.5 + .5); o = c*mix(.42, 1., smoothstep(.06, .30, c.a));
}`;

type Uniforms = Record<string, WebGLUniformLocation | null>;
type Program = { p: WebGLProgram; u: Uniforms };

const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** "#ff5fa2" as light */
export const asLight = (hex: string): [number, number, number] => [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255)) as [number, number, number];

let shapes: ReturnType<typeof paperStar>[] | null = null;

export class JarView {
  private gl: WebGL2RenderingContext;
  private star!: Program;
  private glow!: Program;
  private pic!: Program;
  /** the star in few pieces, for the heap, and in many, for the one held up close */
  private meshes: { array: WebGLVertexArrayObject; faces: number }[] = [];
  private flatArray!: WebGLVertexArrayObject;
  private stars!: WebGLBuffer;
  private glass: WebGLTexture | null = null;
  private data = new Float32Array((MOST + 4) * STRIDE);
  private half: [number, number] = [1, 1];
  private over = 0;
  private picture: TexImageSource | null = null;
  /** (false: this phone has no room for it, so it draws everything on the canvas) */
  private small: { w: number; h: number; picture: WebGLTexture; done: WebGLFramebuffer; draw: WebGLFramebuffer; drop(): void } | false | null = null;
  lost = false;

  /** null where there is no WebGL 2: the page then shows a drawn heap instead */
  static on(canvas: HTMLCanvasElement): JarView | null {
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "low-power" });
    if (!gl) return null;
    try {
      return new JarView(gl);
    } catch (e) {
      console.warn("the jar can't be drawn here", e);
      return null;
    }
  }

  private constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.build();
  }

  private program(v: string, f: string): Program {
    const { gl } = this;
    const p = gl.createProgram()!;
    for (const [kind, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? "program");
    const u: Uniforms = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i)!.name;
      u[name] = gl.getUniformLocation(p, name);
    }
    gl.useProgram(p);
    gl.uniform3fv(u.uEye, EYE);
    if (u.uAhead) gl.uniform3fv(u.uAhead, AHEAD);
    if (u.uUp) gl.uniform3fv(u.uUp, UP);
    if (u.uFar) gl.uniform1f(u.uFar, FAR);
    return { p, u };
  }

  /** everything the graphics chip holds: made again when the browser takes it away (a phone back from another app) */
  private build() {
    const { gl } = this;
    this.lost = false;
    this.small = null;
    this.star = this.program(V_STAR, F_STAR);
    this.glow = this.program(V_FLAT, F_GLOW);
    this.pic = this.program(V_FLAT, F_PIC);
    this.stars = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.stars);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    this.meshes = (shapes ??= [paperStar(60, 9), paperStar(180, 14)]).map(({ corners, faces }) => {
      const array = gl.createVertexArray()!;
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
      for (const [at, off] of [[0, 0], [1, 12]]) {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 24, off);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
      for (const at of [2, 3, 4, 5]) {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribDivisor(at, 1);
      }
      return { array, faces: faces.length };
    });
    this.flatArray = gl.createVertexArray()!;
    gl.bindVertexArray(this.flatArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
    if (this.picture) this.front(this.picture);
  }

  again() {
    this.build();
  }

  /** the front of the glass, once its picture has arrived */
  front(img: TexImageSource) {
    const { gl } = this;
    this.picture = img;
    this.glass = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.glass);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /**
   * The canvas is `wide` units across, the picture's middle in its middle; the picture (TALL high) is at
   * its foot, with `over` units of sky above it for the stars that fall in from there; `dots` to a unit.
   */
  size(wide: number, over: number, dots: number) {
    const c = this.gl.canvas as HTMLCanvasElement;
    const w = Math.round(wide * dots);
    const h = Math.round((TALL + over) * dots);
    if (c.width !== w) c.width = w;
    if (c.height !== h) c.height = h;
    this.half = [wide / 2, (TALL + over) / 2];
    this.over = over;
  }

  /**
   * Somewhere else to draw, `share` of the canvas across: on a phone that can't keep up the stars are drawn there,
   * in fewer dots, and the picture is blown up onto the canvas. (Giving the canvas itself fewer dots is simpler,
   * but Safari then shows it empty for a moment: the whole heap blinked.)
   */
  private less(share: number) {
    const { gl, small } = this;
    const [w, h] = [Math.round(gl.drawingBufferWidth * share), Math.round(gl.drawingBufferHeight * share)];
    if (small === false || (small?.w === w && small.h === h)) return small;
    small?.drop();
    const picture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, picture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const done = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, done);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0);
    const draw = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, draw);
    const smooth = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    const parts = ([[gl.COLOR_ATTACHMENT0, gl.RGBA8], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]] as const).map(([part, kind]) => {
      const b = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, b);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, smooth, kind, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, part, gl.RENDERBUFFER, b);
      return b;
    });
    const drop = () => {
      gl.deleteTexture(picture);
      gl.deleteFramebuffer(done);
      gl.deleteFramebuffer(draw);
      parts.forEach((b) => gl.deleteRenderbuffer(b));
    };
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) return (this.small = { w, h, picture, done, draw, drop });
    drop();
    return (this.small = false);
  }

  private use(pr: Program) {
    this.gl.useProgram(pr.p);
    this.gl.uniform2fv(pr.u.uHalf, this.half);
    if (pr.u.uDrop) this.gl.uniform1f(pr.u.uDrop, DROP - this.over / 2);
  }

  private light(at: [number, number, number], size: [number, number], col: [number, number, number, number], fall: number, lie: 1 | 2) {
    const { gl, glow } = this;
    gl.uniform3fv(glow.u.uAt, at);
    gl.uniform2fv(glow.u.uSize, size);
    gl.uniform4fv(glow.u.uCol, col);
    gl.uniform1f(glow.u.uFall, fall);
    gl.uniform1i(glow.u.uLie, lie);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** `table`: how much light the jar throws on the table, 0 to 1. `share`: of the canvas's dots across, 1 for all of them. */
  draw(stars: Star[], table: number, share = 1) {
    const { gl } = this;
    if (gl.isContextLost()) return;
    const small = share < 1 && this.less(share);
    gl.bindFramebuffer(gl.FRAMEBUFFER, small ? small.draw : null);
    gl.viewport(0, 0, small ? small.w : gl.drawingBufferWidth, small ? small.h : gl.drawingBufferHeight);
    this.everything(stars, table);
    if (!small) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, small.draw);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, small.done);
    gl.blitFramebuffer(0, 0, small.w, small.h, 0, 0, small.w, small.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.cover(small.picture, 1, this.half, 0);
  }

  /** a picture over everything */
  private cover(picture: WebGLTexture, asIs: 0 | 1, size: [number, number], up: number) {
    const { gl, pic } = this;
    gl.bindVertexArray(this.flatArray);
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.use(pic);
    gl.uniform1i(pic.u.uLie, 0);
    gl.uniform1i(pic.u.uAsIs, asIs);
    gl.uniform2fv(pic.u.uSize, size);
    gl.uniform3f(pic.u.uAt, 0, up, 0);
    gl.bindTexture(gl.TEXTURE_2D, picture);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private everything(stars: Star[], table: number) {
    const { gl } = this;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const inside = stars.filter((s) => !s.out);
    const outside = stars.filter((s) => s.out);
    // light on the table, and the dark under the heap
    gl.bindVertexArray(this.flatArray);
    gl.disable(gl.DEPTH_TEST);
    this.use(this.glow);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (table > 0) {
      // on the table round the jar, and in the air inside it: warm, as if the stars were lamps
      this.light([0, -0.1, 0.004], [1.2, 1.2], [0.62 * table, 0.34 * table, 0.1 * table, 0.1 * table], 1.8, 1);
      this.light([0, 0.3, 0.36], [0.68, 0.62], [0.5 * table, 0.27 * table, 0.1 * table, 0], 1.5, 2);
    }
    // each star colours the floor of the jar round it, and keeps the light off right under it: smaller and darker the lower it lies
    for (const s of inside) {
      const up = Math.max(0, s.z - FLOOR - s.size * 0.4);
      const near = Math.exp(-up * 5);
      if (near < 0.05) continue;
      const c = 0.16 * near * (0.6 + s.glow);
      const r = s.size * 2.4;
      this.light([s.x, s.y, FLOOR], [r, r], [s.color[0] ** 0.5 * c, s.color[1] ** 0.5 * c, s.color[2] ** 0.5 * c, 0], 1.6, 1);
    }
    for (const s of inside) {
      const up = Math.max(0, s.z - FLOOR - s.size * 0.4);
      const near = Math.exp(-up * 6);
      if (near < 0.05) continue;
      const r = s.size * (1.3 + up * 2);
      this.light([s.x + up * 0.3, s.y + s.size * 0.12 + up * 0.4, FLOOR + 0.002], [r, r], [0.01, 0.004, 0.03, 0.95 * near], 0.75, 1);
    }
    this.pass(inside, 0, 0);
    if (this.glass) this.cover(this.glass, 0, [WIDE / 2, TALL / 2], -this.over / 2);
    if (outside.length) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      this.pass(outside, inside.length, 1);
    }
  }

  private pass(list: Star[], from: number, mesh: 0 | 1) {
    if (!list.length) return;
    const { gl, data } = this;
    // the glow behind each star that shines, then the stars
    gl.bindVertexArray(this.flatArray);
    gl.disable(gl.DEPTH_TEST);
    this.use(this.glow);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const s of list) {
      if (s.glow < 0.32) continue;
      const g = Math.min(1.2, s.glow) * 0.42;
      const r = s.size * 2.3;
      this.light([s.x, s.y, s.z], [r, r], [s.color[0] ** 0.45 * g, s.color[1] ** 0.45 * g, s.color[2] ** 0.45 * g, 0], 2.1, 2);
    }
    list.forEach((s, i) => {
      const k = (from + i) * STRIDE;
      data[k] = s.x;
      data[k + 1] = s.y;
      data[k + 2] = s.z;
      data[k + 3] = s.size;
      for (let j = 0; j < 4; j++) data[k + 4 + j] = s.turns[s.turn + j];
      data[k + 8] = s.color[0];
      data[k + 9] = s.color[1];
      data[k + 10] = s.color[2];
      data[k + 11] = s.glow;
      data[k + 12] = s.shade;
    });
    gl.bindVertexArray(this.meshes[mesh].array);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.stars);
    gl.bufferSubData(gl.ARRAY_BUFFER, from * STRIDE * 4, data, from * STRIDE, list.length * STRIDE);
    // (WebGL 2 has no first instance: the attributes start where this group does)
    let off = from * STRIDE * 4;
    for (const [at, size] of [[2, 4], [3, 4], [4, 3], [5, 2]]) {
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, STRIDE * 4, off);
      off += size * 4;
    }
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.use(this.star);
    gl.drawElementsInstanced(gl.TRIANGLES, this.meshes[mesh].faces, gl.UNSIGNED_SHORT, 0, list.length);
  }

  /** let the graphics chip have it all back */
  free() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
