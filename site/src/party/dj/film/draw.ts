/**
 * Her film on the big screen: where she is between two of its frames, in the light of the room she's in. One small picture program (WebGL 2), nothing of
 * three.js: her and how solid she is; the two lights behind her in the room's colour, up on the beat; the follow spot's
 * beam in the haze behind her and its pool at her feet; the glossy floor she's mirrored in, blurrier and fainter further down.
 * (The figure drawn on the page, Dancer3D, has the same stage: dancer/stage.ts. This is its look, painted.)
 *
 * Colours here are as the screen shows them (no light sums): the film's frames are.
 */
import type { Picture } from "./reel";

/** How many metres high her frame is (the film's camera: scripts/dj-dancer/film). */
export const HIGH_M = 2.453;

const VERT = `#version 300 es
in vec2 at; out vec2 uv; void main() { uv = vec2( at.x * .5 + .5, .5 - at.y * .5 ); gl_Position = vec4( at, 0., 1. ); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D a, b; uniform vec2 size; uniform vec4 frame; uniform vec2 tex; uniform vec3 cut; uniform float tween, apart, far, lift, beam, flash, foot, span, time, shows, spotAt, mid, m; uniform vec3 left, right, spot;
// a picture's strips (scripts/dj-dancer/film/develop.py), 'cut' how much of it each has: her; half as big, the lights behind her and how solid she is; a quarter as big, how far each place goes
// her frame at p (0 to 1 each way): c what she adds to the screen, w how solid she is there
vec4 her( sampler2D t, vec2 p ) {
  if ( p.x <= 0. || p.x >= 1. || p.y <= 0. || p.y >= 1. ) return vec4( 0. );
  vec2 h = .75 / tex; vec2 q = clamp( p, h, 1. - h ); vec3 c = texture( t, vec2( q.x, min( q.y * cut.x, cut.x - h.y ) ) ).rgb;
  vec2 half_ = vec2( clamp( q.x * .5, h.x, .5 - h.x ), clamp( cut.x + q.y * cut.y, cut.x + h.y, cut.x + cut.y - h.y ) );
  vec3 r = texture( t, half_ ).rgb; float w = texture( t, half_ + vec2( .5, 0. ) ).g;
  // (a picture this small has a little dust in its blacks: swept off, or it shows as squares round her)
  const float dust = 3. / 255.; c = max( c - dust, 0. ) / ( 1. - dust ); r = max( r - dust, 0. ) / ( 1. - dust ); w = clamp( ( w - 2. * dust ) / ( 1. - 3. * dust ), 0., 1. );
  vec3 l = r * mix( left, right, smoothstep( .36, .64, p.x ) ) * ( 1. + .35 * lift ); return vec4( 1. - ( 1. - c ) * ( 1. - min( l, .98 ) ), w );
}
// how far what's at p goes till the next frame (in frames' widths and heights); from .5 on in the strip, how far the quickest thing goes that passes p on its way there
vec2 goes( vec2 p, float at ) {
  vec2 h = .75 / tex; vec2 q = vec2( clamp( p.x * .25, h.x, .25 - h.x ) + at, clamp( cut.x + cut.y + p.y * cut.z, cut.x + cut.y + h.y, cut.x + cut.y + cut.z - h.y ) );
  vec2 u = ( vec2( texture( a, q ).g, texture( a, q + vec2( .25, 0. ) ).g ) * 255. - 128. ) / 127.; return sign( u ) * u * u * far * apart / ( tex * vec2( 1., cut.x ) );
}
float unlike( vec4 A, vec4 B ) { return smoothstep( .18, .55, max( abs( A.a - B.a ), dot( abs( A.rgb - B.rgb ), vec3( .8 ) ) ) ); }
// her now: between two frames, each brought to where she is by then. (Dec 31: laid over each other, a hand that goes further than its own size in a frame
// was there twice, half see-through: still where it had been, and already where it was going)
vec3 about( sampler2D t, vec2 p ) {
  vec2 h = 6. / ( tex * vec2( 1., cut.x ) ); vec3 c = vec3( 0. ); for ( int i = 0; i < 4; i++ ) { vec2 q = clamp( p + vec2( i % 2 == 0 ? h.x : - h.x, i < 2 ? h.y : - h.y ), h, 1. - h ); c += texture( t, vec2( q.x, q.y * cut.x ) ).rgb; } return c * .25;
}
float px_( vec2 v ) { return length( v * frame.zw ); }
vec4 now( vec2 p ) {
  if ( tween <= 0. ) return her( a, p );
  vec2 v = goes( p, .5 ); float fast = px_( v );
  // something quick passes here
  if ( fast > 4. ) {
    // what's behind it goes as what's round it does (the slower, the more it counts). It's as the first picture has it, but for where the quick thing was then: only the second knows; and past her edge it's the emptier of the two
    vec2 w = vec2( 0. ); float n = 1e-9;
    for ( int i = 0; i < 8; i++ ) { float x = float( i ) * .7854; vec2 z = goes( p + vec2( cos( x ), sin( x ) ) * ( i % 2 == 0 ? 22. : 42. ) / ( tex * vec2( 1., cut.x ) ), 0. ); float k = exp( - min( 16., pow( px_( z ) / ( .3 * fast ), 2. ) ) ); w += z * k; n += k; }
    w /= n; vec2 s = p - tween * w; vec4 A = her( a, s ), B = her( b, p + ( 1. - tween ) * w );
    float m = mix( mix( tween, smoothstep( .8, 1., tween ), unlike( A, B ) ), 1., smoothstep( 2., 6., px_( goes( s, 0. ) - w ) ) );
    vec4 back = mix( A, B, mix( m, step( B.a, A.a ), smoothstep( .02, .1, abs( A.a - B.a ) ) ) );
    // and is it here just now? Its middle is, where both pictures say so: round its edges each has something else behind it, a bit of her skirt or of the night,
    // and that didn't go with it (torn off pieces of it flew about a hand). (Pictures further apart: its way between them is a guess, and it's taken as it is)
    s = p - tween * v; float off = px_( goes( s, 0. ) - v ) / ( 2. + .3 * fast ); if ( off >= 1. ) return back;
    vec2 t = p + ( 1. - tween ) * v; A = her( a, s ); B = her( b, t ); bool guess = apart > 1.5;
    // (alike on the whole: a skirt sewn with blossoms is, though no blossom lies just where it's said to)
    float same = guess ? 1. : 1. - smoothstep( .4, .9, max( abs( A.a - B.a ), dot( abs( about( a, s ) - about( b, t ) ), vec3( .55 ) ) ) );
    return mix( back, mix( A, B, guess ? mix( tween, smoothstep( .3, .7, tween ), unlike( A, B ) ) : tween ), same * ( 1. - smoothstep( .7, 1., off ) ) );
  }
  // what's here from the first frame has gone by now: only the second knows what was behind it. And what's here in the second alone hasn't come yet
  v = goes( p, 0. ); v = goes( p - tween * v, 0. ); vec4 A = her( a, p - tween * v ), B = her( b, p + ( 1. - tween ) * v );
  float gone = smoothstep( 3., 9., length( ( goes( p - tween * v, 0. ) - v ) * frame.zw ) );
  return mix( A, B, mix( mix( tween, smoothstep( .8, 1., tween ), unlike( A, B ) ), 1., gone ) );
}
void main() {
  vec2 px = uv * size; vec2 p = ( px - frame.xy ) / frame.zw;   // (mid: where she stands across the canvas; m: pixels to a metre of hers)
  // the beam behind her: from a lamp above down to the floor round her, the haze drifting through it
  float lit = mid + spotAt; float along = clamp( px.y / foot, 0., 1. ); float r = mix( .07, .47, along ) * m; float k = clamp( 1. - pow( ( px.x - lit ) / r, 2. ), 0., 1. );
  float haze = .82 + .18 * sin( along * 9. - time * .7 ) * sin( along * 4. + time * .45 + k * 3. );
  float side = smoothstep( 0., size.x * .12, px.x ) * smoothstep( size.x, size.x * .88, px.x );
  vec3 glow = spot * ( pow( k, 1.4 ) * mix( 1., .22, along ) * haze * step( px.y, foot ) * smoothstep( 0., foot * .16, px.y ) * .26 * beam * ( 1. + .5 * lift ) );
  // its pool on the floor, and the soft dark right under her
  vec2 e = ( px - vec2( lit, foot ) ) / ( vec2( .66, .125 ) * m ); float d = length( e ); glow += spot * ( exp( - d * d * 2.6 ) * .30 * beam * ( 1. + .6 * lift ) );
  e.x = ( px.x - mid ) / ( .66 * m ); float under = exp( - dot( e, e ) * 7. ) * .5 * shows;
  vec4 c = vec4( glow * side, under * side );
  // the floor: she's mirrored in it, blurrier and fainter the further down (no beam: a video fills the TV, and there's no floor)
  float f = ( px.y - foot ) / span;
  if ( f > 0. && f < 1. ) {
    vec2 q = vec2( p.x, ( foot - ( px.y - foot ) * 1.02 - frame.y ) / frame.w ); vec2 s = mix( .8, 7., f ) / frame.zw; vec4 g = her( a, q ) * .28;
    g += ( her( a, q + vec2( s.x, 0. ) ) + her( a, q - vec2( s.x, 0. ) ) + her( a, q + vec2( 0., s.y ) ) + her( a, q - vec2( 0., s.y ) ) ) * .18; g *= ( 1. - f ) * ( 1. - f ) * .42 * shows * min( 1., beam * 4. ); c = vec4( g.rgb + c.rgb * ( 1. - g.a * .6 ), g.a + c.a * ( 1. - g.a ) );
  }
  vec4 h = now( p ) * shows; c = vec4( h.rgb + c.rgb * ( 1. - h.a ), h.a + c.a * ( 1. - h.a ) );
  // the flash of light she changes in
  if ( flash > 0. ) { vec2 z = ( px - vec2( mid, foot - .95 * m ) ) / ( vec2( .8, 1.25 ) * m ); float l = flash * pow( clamp( 1. - length( z ), 0., 1. ), 1.3 ); c = vec4( c.rgb + ( 1. - c.rgb ) * l, max( c.a, l ) ); }
  o = c;
}`;

const rgb = (h: number, s: number, l: number) => {
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
};
/** The room's colour as the lights behind her have it: one side as it is, the other a little cooler; and the spot, warm white with some of it. */
export function gels(css: string) {
  const hex = /^#([0-9a-f]{6})$/i.exec(css.trim())?.[1];
  const said = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(css.trim());
  const [r, g, b] = hex ? [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) : said ? said.slice(1, 4).map((x) => Number(x) / 255) : [0.69, 0.447, 1];
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo;
  const h = !d ? 0 : hi === r ? (((g - b) / d + 6) % 6) / 6 : hi === g ? ((b - r) / d + 2) / 6 : ((r - g) / d + 4) / 6;
  const l0 = (hi + lo) / 2;
  const s = !d ? 0 : d / (1 - Math.abs(2 * l0 - 1));
  // (pale: a gel lights her edges, it doesn't paint them)
  const sat = Math.min(1, s * 0.9 + 0.1), l = Math.min(0.8, Math.max(0.72, l0));
  const mix = (k: number) => [1, 0.945, 0.878].map((w, i) => w + ([r, g, b][i] - w) * k);
  return { left: rgb(h, sat, l), right: rgb((h + 0.86) % 1, sat, l), spot: mix(0.32) };
}

export type Light = {
  /** her frame's place in the canvas, in its pixels: x, y, wide, high */
  frame: readonly [number, number, number, number];
  /** her frame's own height, in the film's pixels */
  tall: number;
  /** the line she stands on, where she stands across the canvas, and a metre of hers there, in the canvas's pixels (nearer, all three are further down and bigger) */
  foot: number;
  mid: number;
  m: number;
  /** how far she is from the first picture to the second (0: at the first), how many frames apart they are, and the film's `far` */
  tween: number;
  apart: number;
  far: number;
  /** where the follow spot is from her, pixels to the right */
  spotAt: number;
  /** the lights' lift on this beat, the beam's strength, the flash she changes in (0 to 1 each) */
  lift: number;
  beam: number;
  flash: number;
  /** how much of her is there (0: only the stage's light) */
  shows: number;
  /** the lights behind her, one side and the other, and the follow spot (0 to 1 each) */
  left: readonly number[];
  right: readonly number[];
  spot: readonly number[];
  seconds: number;
};
/** Two pictures: the frame she's at, and the one after it. `swap`: the second is the first now. */
export type Screen = { put(which: 0 | 1, p: Picture): void; swap(): void; draw(l: Light): void; dispose(): void };

/** The canvas her film is drawn on; throws where it can't be. */
export function makeScreen(canvas: HTMLCanvasElement): Screen {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) throw new Error("no webgl2");
  const shader = (kind: number, src: string) => {
    const s = gl.createShader(kind)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
    return s;
  };
  const prog = gl.createProgram()!;
  const parts = [shader(gl.VERTEX_SHADER, VERT), shader(gl.FRAGMENT_SHADER, FRAG)];
  for (const s of parts) gl.attachShader(prog, s);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(prog) ?? "program");
  gl.useProgram(prog);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(prog, "at");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = (name: string) => gl.getUniformLocation(prog, name);
  const at_ = Object.fromEntries(["a", "b", "size", "frame", "tex", "cut", "tween", "apart", "far", "lift", "beam", "flash", "foot", "span", "time", "shows", "spotAt", "mid", "m", "left", "right", "spot"].map((n) => [n, u(n)])) as Record<string, WebGLUniformLocation | null>;
  const tex = [0, 1].map(() => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3));
    return { t, w: 1, h: 1 };
  });
  gl.uniform1i(at_.a, 0);
  gl.uniform1i(at_.b, 1);
  return {
    put(which, p) {
      const x = tex[which];
      const film = typeof VideoFrame === "function" && p instanceof VideoFrame;
      const w = film ? p.displayWidth : "naturalWidth" in p ? p.naturalWidth : (p as ImageBitmap).width;
      const h = film ? p.displayHeight : "naturalHeight" in p ? p.naturalHeight : (p as ImageBitmap).height;
      gl.activeTexture(gl.TEXTURE0 + which);
      gl.bindTexture(gl.TEXTURE_2D, x.t);
      // (a video's picture is on the graphics chip already: given whole, it's copied there and never comes by the page)
      if (film) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p);
      else if (x.w === w && x.h === h) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGB, gl.UNSIGNED_BYTE, p as TexImageSource);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, p as TexImageSource);
      // (one put after the other kind is a new one, not a part of it)
      x.w = film ? -w : w;
      x.h = h;
    },
    swap() {
      tex.reverse();
    },
    draw(l) {
      const { width: w, height: h } = canvas;
      gl.viewport(0, 0, w, h);
      tex.forEach((x, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, x.t);
      });
      gl.uniform2f(at_.size, w, h);
      gl.uniform4f(at_.frame, ...l.frame);
      // (seven quarters of her frame high; a video's has a line more, for an even number)
      const used = l.tall > 0 ? (l.tall * 7) / 4 / tex[0].h : 1;
      gl.uniform2f(at_.tex, Math.abs(tex[0].w), tex[0].h);
      gl.uniform3f(at_.cut, (4 / 7) * used, (2 / 7) * used, used / 7);
      gl.uniform1f(at_.tween, l.tween);
      gl.uniform1f(at_.apart, l.apart);
      gl.uniform1f(at_.far, l.far);
      gl.uniform1f(at_.lift, l.lift);
      gl.uniform1f(at_.beam, l.beam);
      gl.uniform1f(at_.flash, l.flash);
      gl.uniform1f(at_.foot, l.foot);
      gl.uniform1f(at_.mid, l.mid);
      gl.uniform1f(at_.m, l.m);
      gl.uniform1f(at_.span, l.m * 0.62);
      gl.uniform1f(at_.time, l.seconds % 1000);
      gl.uniform1f(at_.shows, l.shows);
      gl.uniform1f(at_.spotAt, l.spotAt);
      gl.uniform3f(at_.left, l.left[0], l.left[1], l.left[2]);
      gl.uniform3f(at_.right, l.right[0], l.right[1], l.right[2]);
      gl.uniform3f(at_.spot, l.spot[0], l.spot[1], l.spot[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      for (const x of tex) gl.deleteTexture(x.t);
      for (const s of parts) gl.deleteShader(s);
      gl.deleteProgram(prog);
      gl.deleteBuffer(quad);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
