/**
 * The table in Truth or Dare: a real glass bottle on the site's own turntable (the one on the home
 * page: lacquer, a gold lip and inlay, a ring of bulbs; ui/props.ts), drawn with WebGL. Where a browser
 * has none, the pictures alone (TruthBottle.tsx).
 *
 * Three small programs. The table is drawn once for a size and a heat: its picture, the room's light on
 * it, the glow outside its lip. The bottle is traced on every frame it moves: the lamp and the neon
 * slide along the glass as it turns, the gold inlay shows through it bent, the wine sloshes. The last
 * one puts them together: the shadow, the blur of a fast spin, the bulbs chasing the mouth, the light on
 * whoever it picked. Nothing is drawn while nothing moves.
 *
 * Everything is measured in table radii: the table is a circle of 1, the canvas reaches GLASS_REACH.
 */
import type { Look } from "../data/truthDare";
import { ART } from "../lib/art";
import type { Season } from "../shared/season";
import { prop, TABLE_LIP } from "../ui/props";

/** half the canvas, in plate radii: the plate, its glow and the light that leaves the mouth */
export const GLASS_REACH = 1.3;
/** where the cork's tip is, in table radii from the middle */
export const GLASS_MOUTH = 0.868;

/** the sprite's box round the bottle: along the axis from MID - LONG to MID + LONG, across ±WIDE */
const MID = 0.03;
const LONG = 0.856;
const WIDE = 0.222;

const VERT = "attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}";

const HEAD = `precision highp float;
varying vec2 v;
uniform float uE;
uniform float uPx;
uniform vec3 uGel, uGel2, uHot;
const float PI = 3.14159265;
float sq(float x){ return x*x; }
float h21(vec2 p){ p = fract(p*vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x*p.y); }
// the film's curve, then the screen's
vec3 film(vec3 x){ x = max(x, 0.); x = x*(2.51*x + .03)/(x*(2.43*x + .59) + .14); return pow(clamp(x, 0., 1.), vec3(1./2.2)); }
// the neon round the edge: the game's color, turning into its partner on the far side
vec3 neonAt(vec2 d){ return mix(uGel, uGel2, smoothstep(.15, .85, .5 + .5*sin(atan(d.x, d.y) + .7))); }
`;

/** the ring of bulbs, as in public/art/v1/table/bulbs.svg: how many, and how far out */
const BULBS = `
uniform vec3 uBulb0, uBulb1, uBulb2;
uniform float uFest;
const float NB = 35.;
const float RBULB = .8915;
// the bulb nearest p: its place on the ring, how near its middle, its color
vec3 bulbAt(vec2 p, out float k, out float d){
  k = floor(atan(p.x, p.y)/(2.*PI)*NB + .5);
  float a = k*2.*PI/NB; d = length(p - RBULB*vec2(sin(a), cos(a)));
  float m = mod(mod(k + NB, NB), 3.);
  return m < .5 ? uBulb0 : m < 1.5 ? uBulb1 : uBulb2;
}
`;

/** The turntable under the room's lamp, its bulbs just warm, and the glow outside its lip. */
const PLATE = `${HEAD}${BULBS}
uniform sampler2D uTop;
void main(){
  vec2 p = v*uE; float r = length(p);
  vec4 top = texture2D(uTop, vec2(p.x, -p.y)*${(TABLE_LIP / 2).toFixed(4)} + .5);
  vec3 c = pow(top.rgb, vec3(2.2))*1.25;
  // the lamp over it in the game's color, brighter as the questions get hotter
  c += pow(uGel, vec3(.8))*(.16*exp(-dot(p - vec2(-.10, .14), p - vec2(-.10, .14))*3.2) + .03)*top.a*smoothstep(.96, .90, r);
  float k, d; vec3 bc = bulbAt(p, k, d);
  // (a feast's own are lit all evening, in their colors)
  float bulb = .0165 + .0045*uFest;
  c += top.a*(mix(bc, vec3(1.), mix(.55, .16, uFest))*smoothstep(bulb + uPx, bulb - uPx, d)*mix(.62, 1., uFest) + bc*exp(-sq(d/mix(.026, .040, uFest)))*mix(.20, .62, uFest));
  vec3 nc = neonAt(p);
  float out1 = 1. - top.a;
  float halo = exp(-max(r - 1., 0.)*30.)*.55 + exp(-max(r - 1., 0.)*8.)*.20;
  vec3 o = pow(clamp(c, 0., 1.), vec3(1./2.2)) + film(nc*halo*.9)*out1*smoothstep(uE, 1.02, r);
  gl_FragColor = vec4(o, max(top.a, max(o.r, max(o.g, o.b))*step(1e-3, out1)));
}`;

/** The bottle, seen from above at the angle it lies: glass, wine, air, label, foil, cork, beads of cold. */
const BOTTLE = `${HEAD}
uniform float uAng, uSlosh, uGap, uCork;
uniform sampler2D uPlate, uLabel;
const float RB = .205;
const float T0 = -.80;
const float T1 = .790;
const vec3 LAMP = vec3(-.4192, .4991, .7586);

// the room the glass reflects: dark, a long lamp above, a dimmer window, the neon low all round, bulbs on a string
vec3 env(vec3 d){
  vec3 c = mix(vec3(.010,.009,.030), vec3(.05,.04,.11), smoothstep(-.2, 1., d.z));
  vec3 T = normalize(vec3(.62, .60, 0.)); vec3 B = cross(LAMP, T);
  float q = dot(d, LAMP); vec2 s = vec2(dot(d, T), dot(d, B))/max(q, .001);
  c += step(0., q)*smoothstep(.20, .13, abs(s.y))*smoothstep(.95, .70, abs(s.x))*mix(vec3(1.,.95,.90), uHot, .30)*(9. + 11.*smoothstep(-.18, .16, s.y));
  vec3 L2 = vec3(.6221, -.4014, .6723); vec3 T2 = normalize(vec3(.40, .62, 0.)); vec3 B2 = cross(L2, T2);
  q = dot(d, L2); s = vec2(dot(d, T2), dot(d, B2))/max(q, .001);
  c += step(0., q)*smoothstep(.16, .08, abs(s.y))*smoothstep(.55, .35, abs(s.x))*mix(uGel2, vec3(1.), .3)*1.7;
  c += neonAt(d.xy)*exp(-sq((d.z - .10)/.13))*3.6;
  for (int i = 0; i < 5; i++) { float a = float(i)*1.2566 + .5; c += vec3(1.,.72,.42)*exp(-(1. - max(dot(d, normalize(vec3(cos(a)*.8, sin(a)*.8, .62))), 0.))*420.)*9.; }
  return c;
}
float prof(float t){
  float k = smoothstep(.02, .50, t);
  float r = mix(RB, .066, k*(.86 + .14*k));
  r = mix(r, .062, smoothstep(.46, .70, t));
  float c = clamp((-.742 - t)/.058, 0., 1.);
  r *= sqrt(max(1. - c*c*.92, 0.));
  return r + .013*smoothstep(.720, .728, t)*smoothstep(.782, .774, t);
}
vec3 plateAt(vec2 h){ return pow(texture2D(uPlate, clamp(h/(2.*uE) + .5, 0., 1.)).rgb, vec3(2.2)); }

void main(){
  float t = ${MID.toFixed(3)} + v.x*${LONG.toFixed(3)}, u = v.y*${WIDE.toFixed(3)};
  vec2 ax = vec2(sin(uAng), cos(uAng)), bx = vec2(cos(uAng), -sin(uAng));
  float r = prof(t), e = 1.2*uPx;
  float cov = smoothstep(-e, e, min(r - abs(u), min(t - T0, T1 - t)));
  float ck = uCork*smoothstep(e, -e, max(abs(u) - .047 + .004*smoothstep(.80, .86, t), max(T1 - .02 - t, t - .868)));
  if (cov <= 0. && ck <= 0.) { gl_FragColor = vec4(0.); return; }
  float un = clamp(u/r, -.9995, .9995), h = sqrt(1. - un*un), w = abs(un);
  vec3 nl = normalize(vec3(-(prof(t + .004) - prof(t - .004))/.008, un, h)); // along, across, up
  vec3 n0 = vec3(ax*nl.x + bx*nl.y, nl.z);
  // cold glass: beads of water, each a tiny lens
  vec2 g = vec2(t*21., asin(un)*3.6);
  for (int k = 0; k < 2; k++) {
    vec2 gg = g*(k == 0 ? 1. : 2.1) + float(k)*7.7, id = floor(gg);
    vec2 dv = fract(gg) - .5 - (vec2(h21(id + 11.), h21(id + 27.)) - .5)*.55;
    float rad = (k == 0 ? .30 : .24)*smoothstep(.45, 1., h21(id + 3.1)), dl = length(dv);
    if (dl < rad) nl = normalize(nl + vec3(dv/rad, 0.)*.85*dl/rad);
  }
  vec3 n = vec3(ax*nl.x + bx*nl.y, nl.z);
  vec3 refl = env(vec3(2.*n.z*n.xy, 2.*n.z*n.z - 1.));
  float fr = .045 + .955*pow(1. - n.z, 5.);

  // the view bends through glass and wine and meets the plate, squeezed and upside down
  vec3 d1 = refract(vec3(0., 0., -1.), nl, 1./1.37);
  vec2 P = vec2(un, h)*r, D = d1.yz;
  float s = -2.*dot(P, D)/dot(D, D);
  vec2 P2 = P + s*D;
  vec3 d2 = refract(d1, -vec3(0., P2/r), 1.37);
  float out1 = step(.5, dot(d2, d2));
  float fall = (P2.y + RB)/max(-d2.z, .25);
  vec2 hl = vec2(t + s*d1.x + fall*d2.x, P2.x + fall*d2.y);
  vec3 through = plateAt(ax*hl.x + bx*hl.y)*out1;
  float neck = smoothstep(.10, .52, t);
  vec3 ab = exp(-vec3(3.4, .62, 2.5)*(mix(.62, .52, neck) + mix(1.30, 1.6, neck)*s*length(d1)/(2.*RB)));
  vec3 lit = vec3(.012, .62, .185), lite = vec3(.20, 1., .42);
  vec3 col = through*(2.2 + 5.*exp(-sq(hl.y/(.34*r))))*ab*1.5;
  // light runs through the wine and gathers on the side away from the lamp
  float away = dot(nl.y*bx + nl.x*ax*.4, vec2(.6392, -.7690));
  float gather = pow(clamp(.5 + .5*away, 0., 1.), 2.6);
  col += lit*(.030 + .74*pow(gather, 1.35)*(1. - .55*smoothstep(.55, .95, w)))*mix(1., .34, neck);
  col += lite*.42*exp(-sq((w - .62)/.17))*gather*step(0., away)*mix(1., .5, neck);
  // the wall: thick at the edges, so dark, then a bright line where the light leaks round it
  col *= 1. - .80*smoothstep(.72, .93, w);
  col += lite*(.10 + .55*gather)*smoothstep(.925, .962, w)*smoothstep(1., .972, w);
  // the air on top of the wine, sliding along the bottle
  float bd = length(vec2(max(abs(t - uSlosh) - uGap, 0.)*.75, u)) - r*.60*smoothstep(-.02, .02, .60 - t);
  col = mix(col, col*1.55 + lit*.035, smoothstep(.004, -.004, bd)*.75);
  col += exp(-sq(bd/.0075))*lite*(.05 + .50*smoothstep(-.1, 1., abs(dot(n.xy, vec2(-.6, .75)))*1.6))*step(t, .60);
  // the thick base holds light
  col += (lite*.30*exp(-sq((t + .752)/.020)) + lit*.16*exp(-sq((t + .70)/.05)))*h;

  // foil round the neck, with a few long pleats
  float foil = smoothstep(.555, .560, t + .010*sin(un*9.));
  vec3 nf = normalize(n + vec3(bx*sin(asin(un)*16. + sin(t*40.)*.4)*.10, 0.));
  vec3 metal = env(vec3(2.*nf.z*nf.xy, 2.*nf.z*nf.z - 1.))*mix(uGel, vec3(1.), .25)*.34 + uGel*(.035 + .30*sq(max(dot(nf, LAMP), 0.)));
  col = mix(col, metal*(1. - .45*exp(-sq((t - .722)/.006))), foil);
  fr *= 1. - .8*foil;

  // the label, pasted round the body: paper, so it takes the light and hardly mirrors
  vec2 luv = vec2(asin(un)/1.02, (t + .305)/.245);
  vec2 lb = (abs(luv) - vec2(.90, .84))*vec2(.21, .245);
  float lab = smoothstep(uPx, -uPx, length(max(lb, 0.)) + min(max(lb.x, lb.y), 0.) - .012);
  vec3 ink = texture2D(uLabel, luv*vec2(.5, -.5) + .5).rgb;
  vec3 paper = ink*ink*(.05 + .80*pow(max(dot(n0, LAMP), 0.), 1.5)) + ink*neonAt(n0.xy)*.55*pow(1. - n0.z, 1.6) + refl*.006;
  col = mix(col, paper, lab);
  fr *= 1. - .965*lab;
  col += refl*fr + refl*.030*(1. - lab)*(1. - foil);

  if (ck > 0.) {
    float cu = clamp(u/.047, -1., 1.), ch = sqrt(1. - cu*cu);
    vec2 q = vec2(t, u);
    vec3 cc = mix(vec3(.55,.36,.20), vec3(.80,.60,.38), h21(floor(q*170.))*.5 + h21(floor(q*70.))*.5);
    vec3 cn = vec3(bx*cu, ch);
    cc = cc*(.10 + .95*max(dot(cn, LAMP), 0.)) + neonAt(cn.xy)*.25*pow(1. - ch, 1.5);
    col = mix(col, cc, ck*max(smoothstep(T1 - .006, T1 + .006, t), 1. - cov));
    cov = max(cov, ck);
  }
  gl_FragColor = vec4(film(col)*cov, cov);
}`;

/** The two together: the shadow, the blur of a spin, the bulbs chasing the mouth, the light on whoever it picked. */
const TABLE = `${HEAD}${BULBS}
uniform float uAng, uVel, uBeam, uFlash, uLift, uSeed;
uniform sampler2D uPlate, uBottle;
float prof(float t){ float k = smoothstep(.02, .50, t); return mix(.205, .064, k*(.86 + .14*k)); }
void main(){
  vec2 p = v*uE; float r = length(p);
  vec4 b = texture2D(uPlate, v*.5 + .5);
  float fast = smoothstep(.02, .16, abs(uVel));
  vec3 c = b.rgb*mix(1., mix(.42, .80, smoothstep(.93, .99, r)), uBeam);
  float inside = smoothstep(1. + uPx, 1. - uPx, r);
  vec2 ax = vec2(sin(uAng), cos(uAng)), bx = vec2(cos(uAng), -sin(uAng));
  float blur = clamp(abs(uVel)*.9, 0., .6);
  float over = 0.;
  if (r < .92) {
    // its shadow, and the green light that comes through the glass
    vec2 o = p - vec2(.030, -.042)*(1. + 1.1*uLift);
    float t = dot(o, ax), u = dot(o, bx), w = abs(u)/prof(t);
    float ends = smoothstep(-.85, -.75, t)*smoothstep(.92, .82, t), soft = 1. + blur*1.6 + uLift*.12;
    c *= mix(vec3(1.), vec3(.36, .38, .45), smoothstep(1.42*soft, .72, w)*ends*(1. - blur*.8));
    c += vec3(.02, .30, .15)*exp(-sq(w/.5))*ends*smoothstep(.60, .30, t)*(1. - blur)*mix(1., .4, uBeam);
    vec4 acc = vec4(0.);
    float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy + uSeed*61., vec2(.06711056, .00583715))));
    vec2 q = p/(1. + .022*uLift);
    for (int i = 0; i < 10; i++) {
      float a = uAng + (blur < .01 ? 0. : sign(uVel)*blur*((float(i) + jit)/10. - .5));
      vec2 st = vec2((dot(q, vec2(sin(a), cos(a))) - ${MID.toFixed(3)})/${LONG.toFixed(3)}, dot(q, vec2(cos(a), -sin(a)))/${WIDE.toFixed(3)});
      if (abs(st.x) < 1. && abs(st.y) < 1.) acc += texture2D(uBottle, st*.5 + .5);
      if (blur < .01) { acc *= 10.; break; }
    }
    acc /= 10.;
    c = c*(1. - acc.a) + acc.rgb;
    over = acc.a;
  }
  // the bulbs run ahead of the mouth: the few it points at when it lies still, a comet's tail in a spin
  float k, d; vec3 bc = bulbAt(p, k, d);
  float ba = k*2.*PI/NB; vec2 bd = vec2(sin(ba), cos(ba));
  float an = atan(dot(bd, bx), dot(bd, ax));
  float tail = an*sign(uVel + 1e-6);
  float len = .30 + min(abs(uVel)*9., 2.4);
  float head = mix(exp(-sq(an/.20)), smoothstep(-len, 0., tail)*smoothstep(.22, 0., tail), smoothstep(.01, .06, abs(uVel)));
  float lit = head*(.80 + .5*uBeam) + .35*uFlash;
  vec3 glow = (vec3(1.)*smoothstep(.0175 + uPx, .0175 - uPx, d) + pow(bc, vec3(.6))*(exp(-sq(d/.034))*.75 + exp(-d*16.)*.30))*lit*(1. - .85*over);
  // and the light outside the lip goes with them
  float ap = atan(dot(p, bx), dot(p, ax)), tp = ap*sign(uVel + 1e-6);
  float lead = mix(exp(-sq(ap/.30)), smoothstep(-len, 0., tp)*smoothstep(.22, 0., tp), smoothstep(.01, .06, abs(uVel)));
  glow += pow(neonAt(p), vec3(.45))*exp(-max(r - 1., 0.)*13.)*smoothstep(.985, 1.01, r)*lead*(.55 + .4*uBeam + .25*fast);
  // the light out of the mouth, onto whoever it picked
  vec2 m = p - ax*.80; float al = dot(m, ax), ac = abs(dot(m, bx));
  float cone = smoothstep(.05 + al*.62, .02 + al*.30, ac)*smoothstep(-.02, .10, al)*exp(-max(al, 0.)*2.);
  glow += uBeam*cone*mix(pow(uGel, vec3(.45)), vec3(1.), .3)*.85;
  glow += uFlash*(pow(uGel, vec3(.45))*exp(-r*1.5)*.42 + vec3(1.)*exp(-dot(m, m)*46.)*.9);
  glow *= smoothstep(uE, uE*.86, r);
  c = 1. - (1. - clamp(c, 0., 1.))*(1. - clamp(glow, 0., 1.));
  c += (h21(gl_FragCoord.xy*.731 + uSeed) - .5)/170.*max(inside, .4)*step(.002, c.r + c.b);
  c = max(c, 0.);
  gl_FragColor = vec4(c, clamp(max(inside, max(c.r, max(c.g, c.b))), 0., 1.));
}`;

export type GlassState = {
  /** where the mouth points: radians clockwise from the top */
  ang: number;
  /** how far it turned since the last frame, radians */
  vel: number;
  /** the wine: where the air sits along the bottle, and half its length */
  slosh: number;
  gap: number;
  cork: number;
  beam: number;
  flash: number;
  lift: number;
};

export const RESTING: GlassState = { ang: 0, vel: 0, slosh: -0.12, gap: 0.34, cork: 1, beam: 0, flash: 0, lift: 0 };

type Program = { p: WebGLProgram; at: Record<string, WebGLUniformLocation | null>; a: number };
type Target = { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number };

const rgb = (hex: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex.trim());
  if (!m) return [1, 0.13, 0.36];
  return [1, 2, 3].map((i) => (parseInt(m[i], 16) / 255) ** 2.2) as [number, number, number];
};

/** The bulbs round the table's edge, three colors in turn: every night's, and each feast's (the pictures of them are scripts/art/inlay.py's). */
const BULB_COLORS: Record<Season | "any", [string, string, string]> = {
  any: ["#ff8dbf", "#fff1c9", "#7fdcff"],
  xmas: ["#ff5a4a", "#fff1c9", "#4fe08a"],
  nye: ["#ffc65a", "#fff6e0", "#b9ccff"],
  cny: ["#ff4d3d", "#ffc95a", "#ff7a4a"],
};

/** The bottle and its table on one canvas. `create` gives null where the browser has no WebGL. */
export class TruthGlass {
  private plate: Target | null = null;
  private bottle: Target | null = null;
  private label: WebGLTexture | null = null;
  private top: WebGLTexture | null = null;
  private programs: { plate: Program; bottle: Program; table: Program } | null = null;
  private pending: { p: WebGLProgram; shaders: WebGLShader[] }[] = [];
  private parallel: { COMPLETION_STATUS_KHR: number } | null;
  private stale = true;
  private look = { gel: rgb("#ff5fa2"), gel2: rgb("#8c86ff"), hot: rgb("#ffedda"), bulbs: BULB_COLORS.any.map(rgb), fest: 0 };
  private size = 0;

  static create(canvas: HTMLCanvasElement): TruthGlass | null {
    const options: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false };
    let gl: WebGLRenderingContext | null = null;
    try {
      gl = canvas.getContext("webgl", options);
    } catch {
      gl = null;
    }
    // the glass needs real numbers: a phone whose fragment shader has none gets the drawn bottle
    if (!gl || (gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision ?? 0) < 16) return null;
    return new TruthGlass(canvas, gl);
  }

  private constructor(
    private canvas: HTMLCanvasElement,
    private gl: WebGLRenderingContext,
  ) {
    this.parallel = gl.getExtension("KHR_parallel_shader_compile");
    this.pending = [PLATE, BOTTLE, TABLE].map((frag) => {
      const p = gl.createProgram()!;
      const shaders = ([
        [gl.VERTEX_SHADER, VERT],
        [gl.FRAGMENT_SHADER, frag],
      ] as const).map(([type, source]) => {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, source);
        gl.compileShader(s);
        gl.attachShader(p, s);
        return s;
      });
      gl.linkProgram(p);
      return { p, shaders };
    });
    const corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  }

  /** Everything it draws with is there. */
  get laid() {
    return !!this.top;
  }

  /** "ready" once the programs are built; a browser that can builds them without holding the page up. */
  state(): "building" | "ready" | "failed" {
    const { gl } = this;
    if (this.programs) return gl.isContextLost() ? "failed" : "ready";
    if (gl.isContextLost()) return "failed";
    const { parallel } = this;
    if (parallel && this.pending.some(({ p }) => !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) return "building";
    const built = this.pending.map(({ p, shaders }): Program | null => {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        if (import.meta.env?.DEV) console.error("truthGlass", shaders.map((s) => gl.getShaderInfoLog(s)).join("\n"), gl.getProgramInfoLog(p));
        return null;
      }
      const at: Program["at"] = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
      for (let i = 0; i < n; i++) {
        const name = gl.getActiveUniform(p, i)?.name;
        if (name) at[name] = gl.getUniformLocation(p, name);
      }
      return { p, at, a: gl.getAttribLocation(p, "a") };
    });
    if (built.some((b) => !b)) return "failed";
    const [plate, bottle, table] = built as Program[];
    this.programs = { plate, bottle, table };
    return "ready";
  }

  /** The canvas in device pixels (it is square). */
  resize(px: number) {
    if (px === this.size) return;
    this.size = px;
    this.canvas.width = px;
    this.canvas.height = px;
    this.stale = true;
  }

  /** The colors in the room: the neon, its partner across the table, the lamp's tint, and the bulbs of a feast. */
  room(gel: string, gel2: string, hot: string, feast?: Season) {
    this.look = { gel: rgb(gel), gel2: rgb(gel2), hot: rgb(hot), bulbs: BULB_COLORS[feast ?? "any"].map(rgb), fest: feast ? 1 : 0 };
    this.stale = true;
  }

  paper(picture: HTMLCanvasElement) {
    const { gl } = this;
    this.label ??= gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.label);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    this.smooth();
  }

  /** The table's picture (tableTop), square; without it nothing is drawn yet. */
  table(picture: HTMLCanvasElement) {
    const { gl } = this;
    this.top ??= gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.top);
    // (its edge fades into nothing: premultiplied, or it would fade into black)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.smooth();
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    this.stale = true;
  }

  private smooth() {
    const { gl } = this;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  private target(old: Target | null, w: number, h: number): Target {
    const { gl } = this;
    if (old && old.w === w && old.h === h) return old;
    if (old) {
      gl.deleteTexture(old.tex);
      gl.deleteFramebuffer(old.fb);
    }
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.smooth();
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  }

  private pass(program: Program, to: Target | null, px: number) {
    const { gl, look } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fb ?? null);
    gl.viewport(0, 0, to?.w ?? this.size, to?.h ?? this.size);
    gl.useProgram(program.p);
    gl.enableVertexAttribArray(program.a);
    gl.vertexAttribPointer(program.a, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(program.at.uE, GLASS_REACH);
    gl.uniform1f(program.at.uPx, px);
    gl.uniform3fv(program.at.uGel, look.gel);
    gl.uniform3fv(program.at.uGel2, look.gel2);
    gl.uniform3fv(program.at.uHot, look.hot);
    look.bulbs.forEach((c, i) => gl.uniform3fv(program.at[`uBulb${i}`], c));
    gl.uniform1f(program.at.uFest, look.fest);
  }

  private use(program: Program, name: string, unit: number, tex: WebGLTexture) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(program.at[name], unit);
  }

  draw(s: GlassState, seed = 0) {
    const { gl, programs } = this;
    if (!programs || !this.label || !this.top || !this.size || gl.isContextLost()) return;
    const px = (2 * GLASS_REACH) / this.size;
    gl.disable(gl.BLEND);
    if (this.stale || !this.plate || !this.bottle) {
      this.stale = false;
      gl.activeTexture(gl.TEXTURE0);
      this.plate = this.target(this.plate, this.size, this.size);
      // a little finer than the screen: the bottle is turned as it is put on the plate
      const w = Math.min(1536, Math.ceil((LONG / GLASS_REACH) * this.size * 1.25));
      this.bottle = this.target(this.bottle, w, Math.ceil((w * WIDE) / LONG));
      this.pass(programs.plate, this.plate, px);
      this.use(programs.plate, "uTop", 0, this.top);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const b = programs.bottle;
    this.pass(b, this.bottle, (2 * LONG) / this.bottle.w);
    this.use(b, "uPlate", 0, this.plate.tex);
    this.use(b, "uLabel", 1, this.label);
    gl.uniform1f(b.at.uAng, s.ang);
    gl.uniform1f(b.at.uSlosh, s.slosh);
    gl.uniform1f(b.at.uGap, s.gap);
    gl.uniform1f(b.at.uCork, s.cork);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const t = programs.table;
    this.pass(t, null, px);
    this.use(t, "uPlate", 0, this.plate.tex);
    this.use(t, "uBottle", 1, this.bottle.tex);
    gl.uniform1f(t.at.uAng, s.ang);
    gl.uniform1f(t.at.uVel, s.vel);
    gl.uniform1f(t.at.uBeam, s.beam);
    gl.uniform1f(t.at.uFlash, s.flash);
    gl.uniform1f(t.at.uLift, s.lift);
    gl.uniform1f(t.at.uSeed, seed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Gives the graphics memory back at once: a phone keeps only a few of these alive. */
  dispose() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

/** A picture to paint with. An iPhone with its hands full says one has come, and paints nothing of it yet: it is unpacked first. */
export const pictureOf = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const img = new Image();
    const there = () => ok(img);
    img.onload = () => (img.decode ? void img.decode().then(there, there) : there());
    img.onerror = no;
    img.src = src;
  });

const TOP_SIDE = 1024;
/** Plain lacquer in its lip: what the bottle lies on while the table's pictures are still on their way (or never come). */
export function plainTop(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = TOP_SIDE;
  const x = c.getContext("2d");
  if (x) {
    x.fillStyle = "#1c1046";
    x.strokeStyle = "#c98a3a";
    x.lineWidth = 26;
    x.beginPath();
    x.arc(TOP_SIDE / 2, TOP_SIDE / 2, (TOP_SIDE / 2) * TABLE_LIP - 13, 0, 7);
    x.fill();
    x.stroke();
  }
  return c;
}

let top: Promise<HTMLCanvasElement> | null = null;
/** The table from above, put together once: the lacquer in its gold lip, and the inlay on it. */
export function tableTop(): Promise<HTMLCanvasElement> {
  if (top) return top;
  const side = TOP_SIDE;
  top = Promise.all([pictureOf(prop("table")), pictureOf(`${ART}/table/inlay.svg`)]).then(
    async ([base, inlay]) => {
      const c = document.createElement("canvas");
      c.width = c.height = side;
      const x = c.getContext("2d");
      // (painted, then looked at: with no lacquer in it the neon floods the whole table, as an iPhone had it on 2026-12-24)
      const painted = () => !x || (x.drawImage(base, 0, 0, side, side), x.getImageData(side / 2, side / 2, 1, 1).data[3] > 200);
      let there = painted();
      for (let k = 0; !there && k < 15; k++) {
        await new Promise((r) => setTimeout(r, 100));
        there = painted();
      }
      if (!there) x?.drawImage(plainTop(), 0, 0);
      // (the inlay is drawn to the lacquer's edge, just inside the lip)
      const gold = side * TABLE_LIP * (1.42 / 1.475);
      x?.drawImage(inlay, (side - gold) / 2, (side - gold) / 2, gold, gold);
      return c;
    },
    () => {
      top = null;
      return plainTop();
    },
  );
  return top;
}

/** The neon, its partner and the lamp at each heat (and by candlelight, for 只玩走心), by their names in styles/tokens.css. */
export const GLASS_ROOMS: Record<Look, { gel: string; gel2: string; hot: string }> = {
  1: { gel: "--gel-pink", gel2: "--gel-periwinkle", hot: "--moon" },
  2: { gel: "--gel-coral", gel2: "--gel-amber", hot: "--gel-honey" },
  3: { gel: "--stop", gel2: "--gel-tangerine", hot: "--gel-tangerine" },
  heart: { gel: "--gel-rose", gel2: "--gel-honey", hot: "--gel-honey" },
};

/** How strong it says it is, for the heat it deals: a joke on the label (nothing in it for a family table; all heart for 只玩走心). */
const PROOF: Record<Look, string> = { 1: "5%", 2: "38%", 3: "66%", heart: "100%" };

/** What the star on the label wears on a feast: a Santa hat, a party hat, a gold ingot. Drawn round its top point, (128, 52). */
const HATS: Record<Season, (x: CanvasRenderingContext2D) => void> = {
  xmas(x) {
    // the red falls over to the right, its bobble with it
    x.fillStyle = "#e5342b";
    x.beginPath();
    x.moveTo(82, 86);
    x.quadraticCurveTo(92, 22, 138, 13);
    x.quadraticCurveTo(182, 8, 194, 52);
    x.quadraticCurveTo(170, 36, 160, 46);
    x.quadraticCurveTo(168, 66, 174, 86);
    x.closePath();
    x.fill();
    x.stroke();
    x.fillStyle = "#fffdf6";
    x.beginPath();
    x.rect(72, 76, 112, 24);
    x.fill();
    x.stroke();
    x.beginPath();
    x.arc(195, 58, 16, 0, 7);
    x.fill();
    x.stroke();
  },
  nye(x) {
    x.save();
    x.translate(128, 90);
    x.rotate(0.16);
    x.beginPath();
    x.moveTo(-36, 0);
    x.quadraticCurveTo(0, 12, 36, 0);
    x.lineTo(0, -78);
    x.closePath();
    x.fillStyle = "#3a5bff";
    x.stroke();
    x.fill();
    x.save();
    x.clip();
    // stripes round the cone
    x.strokeStyle = "#ffd257";
    x.lineWidth = 11;
    for (const y of [-8, -36, -62]) {
      x.beginPath();
      x.moveTo(-40, y + 8);
      x.quadraticCurveTo(0, y + 18, 40, y - 8);
      x.stroke();
    }
    x.restore();
    x.fillStyle = "#ffd257";
    x.beginPath();
    x.arc(0, -78, 12, 0, 7);
    x.fill();
    x.stroke();
    x.restore();
  },
  cny(x) {
    // 元宝: a boat with its ends turned up and a dome in the middle
    x.fillStyle = "#ffc22e";
    x.beginPath();
    x.ellipse(128, 58, 27, 22, 0, Math.PI, 0);
    x.closePath();
    x.fill();
    x.stroke();
    x.beginPath();
    x.moveTo(66, 38);
    x.quadraticCurveTo(80, 62, 128, 62);
    x.quadraticCurveTo(176, 62, 190, 38);
    x.quadraticCurveTo(194, 92, 160, 96);
    x.quadraticCurveTo(128, 102, 96, 96);
    x.quadraticCurveTo(62, 92, 66, 38);
    x.closePath();
    x.fill();
    x.stroke();
  },
};

function putOn(x: CanvasRenderingContext2D, feast: Season, ink: string) {
  x.save();
  x.strokeStyle = ink;
  x.lineWidth = 5;
  x.lineJoin = "round";
  HATS[feast](x);
  x.restore();
}

/** A heart about (x, y), `r` from its middle to its side: the same one as the hearts after a card of 走心. */
function heartPath(x: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  x.beginPath();
  x.moveTo(cx, cy + r * 0.92);
  x.bezierCurveTo(cx - r * 0.55, cy + r * 0.5, cx - r, cy + r * 0.12, cx - r, cy - r * 0.34);
  x.bezierCurveTo(cx - r, cy - r * 0.78, cx - r * 0.66, cy - r * 0.9, cx - r * 0.46, cy - r * 0.9);
  x.bezierCurveTo(cx - r * 0.22, cy - r * 0.9, cx - r * 0.06, cy - r * 0.74, cx, cy - r * 0.52);
  x.bezierCurveTo(cx + r * 0.06, cy - r * 0.74, cx + r * 0.22, cy - r * 0.9, cx + r * 0.46, cy - r * 0.9);
  x.bezierCurveTo(cx + r * 0.66, cy - r * 0.9, cx + r, cy - r * 0.78, cx + r, cy - r * 0.34);
  x.bezierCurveTo(cx + r, cy + r * 0.12, cx + r * 0.55, cy + r * 0.5, cx, cy + r * 0.92);
  x.closePath();
}

/** The label, as on the home page's bottle: two bands and a star, which here has a face, and the proof. For 只玩走心 the star is a heart. */
export function drawLabel(o: { heat: Look; dry: boolean; color: (token: string) => string; feast?: Season }): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 320;
  const x = c.getContext("2d");
  if (!x) return c;
  const ink = o.color("--night");
  const paper = o.color("--moon");
  const heart = o.heat === "heart";
  const gel = o.color(o.heat === 3 ? "--stop" : o.heat === 2 ? "--gel-tangerine" : "--gel-pink");
  x.fillStyle = paper;
  x.fillRect(0, 0, 256, 320);
  x.fillStyle = gel;
  x.fillRect(0, 22, 256, 20);
  x.fillRect(0, 278, 256, 20);
  // the star, its points a little round
  if (heart) heartPath(x, 128, 130, 72);
  else {
    x.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 40 : 76;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      x.lineTo(128 + r * Math.cos(a), 128 + r * Math.sin(a));
    }
    x.closePath();
  }
  x.lineJoin = "round";
  x.lineWidth = 16;
  x.strokeStyle = gel;
  x.fill();
  x.stroke();
  x.fillStyle = ink;
  for (const cx of [111, 145]) {
    x.beginPath();
    x.arc(cx, 122, 7.5, 0, 7);
    x.fill();
  }
  x.strokeStyle = ink;
  x.lineWidth = 6;
  x.lineCap = "round";
  x.beginPath();
  x.moveTo(117, 140);
  x.quadraticCurveTo(128, 151, 139, 140);
  x.stroke();
  if (o.feast) putOn(x, o.feast, ink);
  x.textAlign = "center";
  const face = getComputedStyle(document.documentElement).getPropertyValue("--font-display") || "sans-serif";
  x.font = `900 30px ${face}`;
  if (!heart) {
    x.fillText(`${o.dry ? "0%" : PROOF[o.heat]} VOL`, 128, 258);
    return c;
  }
  // (100% of it, drink or no drink)
  x.fillText(PROOF.heart, 110, 258);
  heartPath(x, 110 + x.measureText(PROOF.heart).width / 2 + 24, 248, 13);
  x.fill();
  return c;
}
