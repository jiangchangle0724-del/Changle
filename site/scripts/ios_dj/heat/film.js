// <define:import.meta.env>
var define_import_meta_env_default = { DEV: false };

// src/party/dj/film/reel.ts
function readFilm(buf) {
  const n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const at = [];
  let o = 4 + n;
  for (const s of head.sizes) {
    at.push(o);
    o += s;
  }
  if (o > buf.byteLength || head.sizes.length !== head.frames + (head.over ?? 0)) throw new Error(`${head.id}: film short`);
  return { head, bytes: new Uint8Array(buf), at };
}
async function fetchFilm(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  return readFilm(await res.arrayBuffer());
}
async function develop(b) {
  if (typeof createImageBitmap === "function") return createImageBitmap(b);
  const url = URL.createObjectURL(b);
  try {
    const i = new Image();
    i.src = url;
    await i.decode();
    return i;
  } finally {
    URL.revokeObjectURL(url);
  }
}
var AHEAD = 7;
var AT_ONCE = 3;
var Reel = class {
  constructor(film, read = develop) {
    this.film = film;
    this.read = read;
    this.ready = /* @__PURE__ */ new Map();
    this.busy = /* @__PURE__ */ new Set();
    this.gone = false;
    /** how many of the next frames are kept ready */
    this.ahead = AHEAD;
    /** every how many frames one is shown (a TV that can't read them all: every other) */
    this.step = 1;
    /** it can't be read here after all */
    this.broken = false;
  }
  /** The frame at `beat` beats into the dance. */
  frameAt(beat) {
    return this.place(beat).frame;
  }
  /** The frame at `beat`, how far she is from it to the one after (0 to 1), which that is, and how many frames on from it (a film that's no loop: her last frame, once it's over). */
  place(beat) {
    const { beats, frames, over } = this.film.head;
    const once = over !== void 0;
    const x = Math.min(frames - 1e-6, (once ? Math.min(Math.max(beat, 0), beats) : (beat % beats + beats) % beats) / beats * frames);
    const f = Math.floor(x);
    const frame = f - f % this.step;
    const apart = Math.min(this.step, frames - frame);
    const then = frame + apart;
    if (then < frames || over) return { frame, on: (x - frame) / apart, then, apart };
    return once ? { frame, on: 0, then: frame, apart } : { frame, on: (x - frame) / apart, then: 0, apart };
  }
  /** Whether it's danced to its end (a loop never is). */
  over(beat) {
    return this.film.head.over !== void 0 && beat >= this.film.head.beats;
  }
  /** How far to the side she is at `beat`, metres. */
  aside(beat) {
    const t = this.film.head.travel;
    if (!t) return 0;
    const x = this.place(beat);
    return (t[x.frame] ?? 0) + ((t[x.then] ?? 0) - (t[x.frame] ?? 0)) * x.on;
  }
  /** Where she is at `beat` when the camera stood still: the part of what it saw her picture is then, and where on the floor she stands. Null: it went with her. */
  seen(beat) {
    const { box, ground } = this.film.head;
    if (!box || !ground) return null;
    const x = this.place(beat);
    const [a, b] = [box[x.frame], box[x.then] ?? box[x.frame]];
    const [g, h] = [ground[x.frame], ground[x.then] ?? ground[x.frame]];
    const mix = (p, q) => p + (q - p) * x.on;
    return { box: [mix(a[0], b[0]), mix(a[1], b[1]), mix(a[2], b[2])], ground: [mix(g[0], h[0]), mix(g[1], h[1])] };
  }
  /** The picture of frame `i`, if it's ready. */
  get(i) {
    return this.ready.get(i) ?? null;
  }
  /**
   * The picture for frame `i`, or the latest one before it that's ready (`late`: how many frames old), none yet: null. The
   * next ones are asked for, the ones gone by let go.
   */
  at(i) {
    const { frames: n, over } = this.film.head;
    const s = this.step;
    const ahead = this.ahead;
    const soon = [];
    for (let k = 0; k < ahead; k++) if (over === void 0 || i + k * s < n) soon.push((i + k * s) % n);
    if (over && i + ahead * s > n) soon.push(n);
    this.want(soon);
    let got = null;
    for (let back = 0; back < n && !got; back += 1) {
      const j = (i - back + n) % n;
      const p = this.ready.get(j);
      if (p) got = { picture: p, frame: j, late: back };
      if (back > 24) break;
    }
    for (const [j, p] of this.ready) {
      const on = j === n ? n - i : (j - i + n) % n;
      if (on >= ahead * s && j !== got?.frame) {
        this.ready.delete(j);
        if ("close" in p) p.close();
      }
    }
    return got;
  }
  /** Whether the first frames from `i` on are ready (before she's shown, or changed to). */
  has(i, many = 3) {
    const { frames: n, over } = this.film.head;
    const first = Array.from({ length: many }, (_, k) => over === void 0 ? (i + k * this.step) % n : Math.min(i + k * this.step, n - 1));
    this.want(first);
    return first.every((j) => this.ready.has(j));
  }
  /** These are shown next, in this order: the ones that aren't ready are read. */
  want(soon) {
    for (const j of soon) this.ask(j);
  }
  ask(j) {
    if (this.gone || this.ready.has(j) || this.busy.has(j) || this.busy.size >= AT_ONCE) return;
    this.busy.add(j);
    const { bytes, at, head } = this.film;
    this.read(new Blob([bytes.slice(at[j], at[j] + head.sizes[j])], { type: "image/webp" })).then(
      (p) => {
        this.busy.delete(j);
        if (this.gone) {
          if ("close" in p) p.close();
        } else this.ready.set(j, p);
      },
      () => this.busy.delete(j)
    );
  }
  /** Everything ready let go (the file stays: it can be asked again). */
  rest() {
    for (const p of this.ready.values()) if ("close" in p) p.close();
    this.ready.clear();
  }
  dispose() {
    this.gone = true;
    this.rest();
  }
};

// src/party/dj/film/tape.ts
var READY = 4;
var BEHIND = 6;
var BREAKS = 3;
var BREAKS_MS = 3e4;
var TICK = 41667;
var ONE_VIDEO = /Tizen|Web0S|WebOS|SMART-?TV|HbbTV|VIDAA|NetCast|PlayStation|Xbox|CrKey/i;
var config = (v, w) => ({
  codec: v.codec,
  codedWidth: w,
  codedHeight: v.high,
  optimizeForLatency: true,
  .../Android/i.test(navigator.userAgent) ? { hardwareAcceleration: "prefer-software" } : {}
});
var can = null;
var tapes = () => can ??= look();
async function look() {
  const said = define_import_meta_env_default?.DEV && typeof window !== "undefined" ? window.__djTape : void 0;
  if (said !== void 0) return said;
  try {
    if (typeof VideoDecoder !== "function" || typeof EncodedVideoChunk !== "function" || ONE_VIDEO.test(navigator.userAgent)) return false;
    return (await VideoDecoder.isConfigSupported(config({ codec: "avc1.640028", key: 1, high: 1646 }, 720))).supported === true;
  } catch {
    return false;
  }
}
var Tape = class extends Reel {
  constructor() {
    super(...arguments);
    this.ahead = READY;
    this.dec = null;
    /** the picture the decoder gets next; -1: none yet, or it has to start over */
    this.next = -1;
    /** what it's been given and hasn't given back, by its time stamp: which picture that is, and whether it's only read on the way to another */
    this.sent = /* @__PURE__ */ new Map();
    this.stamp = 0;
    this.breaks = [];
  }
  want(soon) {
    if (this.gone || this.broken) return;
    const { frames: n, over, video } = this.film.head;
    const round = over === void 0;
    const from = (a, b) => round ? (b - a + n) % n : b - a;
    const now = soon[0];
    const { value: oldest } = this.sent.values().next();
    const behind = oldest ? from(oldest.j, now) : 0;
    if (behind > BEHIND && behind < n / 2 && now % video.key < behind) this.next = -1;
    else if (this.sent.size > 2 * video.key) return;
    const coming = new Set(this.next < 0 ? [] : [...this.sent.values()].filter((x) => !x.way).map((x) => x.j));
    const miss = soon.find((j) => !this.ready.has(j) && !coming.has(j));
    if (miss === void 0) return;
    const last = soon[soon.length - 1];
    const key = miss - miss % video.key;
    const on = this.next < 0 || !this.dec ? -1 : from(this.next, miss);
    if (on < 0 || on > miss - key) {
      if (!this.start()) return;
      this.next = key;
    }
    let way = this.next !== miss;
    for (let guard = 0; guard < n + 2; guard++) {
      const j = this.next;
      if (j === miss) way = false;
      this.give(j, way);
      if (!this.dec) return;
      this.next = round ? (j + 1) % n : j + 1;
      if (this.next >= this.film.head.sizes.length) {
        this.next = -1;
        this.dec.flush().catch(() => {
        });
      }
      if (j === last || this.next < 0) return;
    }
  }
  give(j, way) {
    const { bytes, at, head } = this.film;
    this.stamp += TICK;
    this.sent.set(this.stamp, { j, way });
    try {
      this.dec.decode(new EncodedVideoChunk({ type: j % head.video.key ? "delta" : "key", timestamp: this.stamp, data: bytes.subarray(at[j], at[j] + head.sizes[j]) }));
    } catch {
      this.broke();
    }
  }
  start() {
    this.sent.clear();
    try {
      if (this.dec && this.dec.state !== "closed") this.dec.reset();
      else {
        const dec = new VideoDecoder({
          output: (f) => {
            const x = dec === this.dec ? this.sent.get(f.timestamp) : void 0;
            this.sent.delete(f.timestamp);
            if (!x || x.way || this.gone) return f.close();
            const old = this.ready.get(x.j);
            if (old && "close" in old) old.close();
            this.ready.set(x.j, f);
          },
          error: () => dec === this.dec && this.broke()
        });
        this.dec = dec;
      }
      this.dec.configure(config(this.film.head.video, this.film.head.w));
      return true;
    } catch {
      this.broke();
      return false;
    }
  }
  /** (a tablet takes a decoder back from a page that's been out of sight: a new one goes on from there) */
  broke() {
    this.close();
    const t = performance.now();
    this.breaks = [...this.breaks.filter((b) => t - b < BREAKS_MS), t];
    if (this.breaks.length >= BREAKS) this.broken = true;
  }
  close() {
    const dec = this.dec;
    this.dec = null;
    this.next = -1;
    this.sent.clear();
    try {
      if (dec && dec.state !== "closed") dec.close();
    } catch {
    }
  }
  rest() {
    super.rest();
    this.close();
  }
};

// src/party/dj/film/draw.ts
var VERT = `#version 300 es
in vec2 at; out vec2 uv; void main() { uv = vec2( at.x * .5 + .5, .5 - at.y * .5 ); gl_Position = vec4( at, 0., 1. ); }`;
var FRAG = `#version 300 es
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
function makeScreen(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) throw new Error("no webgl2");
  const shader = (kind, src) => {
    const s = gl.createShader(kind);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
    return s;
  };
  const prog = gl.createProgram();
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
  const u = (name) => gl.getUniformLocation(prog, name);
  const at_ = Object.fromEntries(["a", "b", "size", "frame", "tex", "cut", "tween", "apart", "far", "lift", "beam", "flash", "foot", "span", "time", "shows", "spotAt", "mid", "m", "left", "right", "spot"].map((n) => [n, u(n)]));
  const tex = [0, 1].map(() => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3));
    return { t, w: 1, h: 1 };
  });
  gl.uniform1i(at_.a, 0);
  gl.uniform1i(at_.b, 1);
  return {
    put(which, p) {
      const x = tex[which];
      const film = typeof VideoFrame === "function" && p instanceof VideoFrame;
      const w = film ? p.displayWidth : "naturalWidth" in p ? p.naturalWidth : p.width;
      const h = film ? p.displayHeight : "naturalHeight" in p ? p.naturalHeight : p.height;
      gl.activeTexture(gl.TEXTURE0 + which);
      gl.bindTexture(gl.TEXTURE_2D, x.t);
      if (film) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p);
      else if (x.w === w && x.h === h) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGB, gl.UNSIGNED_BYTE, p);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, p);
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
      const used = l.tall > 0 ? l.tall * 7 / 4 / tex[0].h : 1;
      gl.uniform2f(at_.tex, Math.abs(tex[0].w), tex[0].h);
      gl.uniform3f(at_.cut, 4 / 7 * used, 2 / 7 * used, used / 7);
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
      gl.uniform1f(at_.time, l.seconds % 1e3);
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
    }
  };
}

// ../../../../tmp/mac/film.ts
var say = (x) => {
  document.getElementById("o").textContent += JSON.stringify(x) + "\n";
  return fetch("/__said", { method: "POST", body: JSON.stringify(x) });
};
var pct = (l, p) => +[...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * p))].toFixed(1);
(async () => {
  try {
    await say({ ua: navigator.userAgent, tapes: await tapes() });
    const canvas = document.getElementById("c");
    const screen = makeScreen(canvas);
    for (const id of ["tease-slip-1", "closer-slip-1", "closer-mesh-1", "closer-halter-1", "closer-chain-1", "closer-fringe-1", "closer-ballet-1", "closer-party-1", "cloud-ballet", "strut-party-2"]) {
      const film = await fetchFilm(`/tape/${id}.tape`);
      const h = film.head;
      const r = new Tape(film);
      const can2 = (await VideoDecoder.isConfigSupported({ codec: h.video.codec, codedWidth: h.w, codedHeight: h.video.high, optimizeForLatency: true })).supported;
      const secs = h.beats / h.bpm * 60;
      const start = performance.now();
      let prev = start, shown = -1, seen = 0;
      const late = [], gaps = [], put = [];
      await new Promise((done) => {
        const go = () => {
          const t = performance.now(), s = (t - start) / 1e3;
          gaps.push(t - prev);
          prev = t;
          if (s >= secs || r.broken) return done();
          const p = r.at(r.frameAt(s / secs * h.beats));
          late.push(p ? p.late : 99);
          if (p && p.frame !== shown) {
            const a = performance.now();
            screen.put(0, p.picture);
            put.push(performance.now() - a);
            shown = p.frame;
            seen++;
          }
          requestAnimationFrame(go);
        };
        requestAnimationFrame(go);
      });
      await say({ id, size: `${h.w}x${h.video.high}`, codec: h.video.codec, can: can2, broken: r.broken, pictures: h.frames, shown: seen, lateMid: pct(late, 0.5), late95: pct(late, 0.95), none: late.filter((x) => x === 99).length, fps: +(gaps.length / (performance.now() - start) * 1e3).toFixed(1), gap99: pct(gaps, 0.99), put: put.length ? pct(put, 0.5) : null, put95: put.length ? pct(put, 0.95) : null });
      r.dispose();
    }
  } catch (e) {
    await say({ error: `${e} ${e.stack}` });
  }
  await say({ done: 1 });
})();
