// A month's money as a flower (25 December 2026): 「花」 is to spend, and a flower. Each petal is so much spent, in its
// category's colour; each seed at its heart, so much kept (src/app/bloom.ts counts them). This draws it, in three
// dimensions, straight on WebGL 2 with no library: petals that open out of a bud, throw soft shadows on one another
// and let the light through. It draws only while something moves. A browser without WebGL 2 gets the bars instead.
/** A colour in linear light. */
export type Rgb = readonly [number, number, number];
export type Look = {
  /** The petals from the outside in, each with its ink and the group it belongs to; `long`: how long it is beside an ordinary one. */
  petals: readonly { ink: Rgb; group: number; long?: number }[];
  seeds: number;
  /** The most petals of the flowers it stands among: it is as large beside them as its own are many. */
  most?: number;
};
export type View = { /** how high the eye stands, in degrees from the flower's side */ high: number; far: number; at: readonly [number, number, number]; /** in degrees */ wide?: number };

const TURN = Math.PI * (3 - Math.sqrt(5)); // the angle from one leaf, petal or seed to the next, in nature
const MOST = 160, FIELDS = 24, SEED = 8;
// (width, cup and the petal's own number are only read by the shader)
const ANG = 0, BASE = 1, TILT = 2, LEN = 3, CURL = 6, LIFT = 8, RING = 9, GROWN = 10, FADE = 11, INK = 12, OPEN = 15, AWAY = 16, SIZE = 19, SPIN = 20, AIR = 21;

// ---------- the shaders ----------
/**
 * Where a petal's point (u along it, v across) is. a: angle, base, tilt, length; b: width, cup, curl, phase; c: lift,
 * ring (0 outside), grown, faded; d: where the flower it belongs to has its heart, and how large that is; e: how
 * far it has tumbled about its own middle, and 1 in the open air, where nothing stands between it and the light.
 */
const PETAL = `
vec3 petal(vec2 q,vec4 a,vec4 b,vec4 c,float open){
 float u=q.x,g=c.z,o=clamp(open,0.,1.15),len=a.w*mix(.2,1.,g),st=u/8.,r=0.,z=0.;
 float f=sqrt(max(0.,1.-pow(u,3.4))),w=b.x*mix(.35,1.,g)*(pow(u,.62)*.98+.06)*f;
 float shut=smoothstep(0.,1.,o);
 // (shut, it leans out and then in again, round the bud; open, up from the heart and out)
 #define LEAN(s) mix(1.02+1.15*(s),a.z+(.62-1.5*(s)*(s))*b.z-c.x*.16*(s),shut)
 for(int i=0;i<8;i++){float e=LEAN((float(i)+.5)*st);r+=cos(e)*st;z+=sin(e)*st;}
 float e=LEAN(u),base=a.y*mix(.55,1.,shut);
 vec3 p=vec3(base+r*len,0.,z*len+c.y*.085),n=vec3(-sin(e),0.,cos(e));
 // (and it wraps round the axis in the bud, where it is a spoon once open)
 float cup=clamp(mix(w/max(p.x,.05),b.y*mix(.22,1.,smoothstep(.1,.8,u))*(1.-.5*smoothstep(.78,1.,u)),shut),.02,2.4),t=q.y*cup;
 p+=vec3(0.,1.,0.)*sin(t)*w/cup+n*(1.-cos(t))*w/cup;
 // (its little waves end before its tip does, or that would be a notch)
 p+=n*(.013*sin(u*7.+b.w*6.)*q.y*q.y*u+.011*sin(q.y*4.+b.w*9.)*u*u)*len*shut*min(1.,f*1.5)+n*c.x*.05*u;
 float x=cos(a.x),y=sin(a.x);
 return vec3(p.x*x-p.y*y,p.x*y+p.y*x,p.z);
}`;
const LOOSE = `
mat3 tumbled(){float t=e.x,s=sin(t),o=1.-cos(t);vec3 k=normalize(vec3(sin(b.w*40.),cos(b.w*40.),.55));
 return mat3(1.)+s*mat3(0.,k.z,-k.y,-k.z,0.,k.x,k.y,-k.x,0.)+o*(outerProduct(k,k)-mat3(1.));}
vec3 placed(vec3 p,mat3 t){float l=a.w*mix(.2,1.,c.z)*.5,r=a.y+l*cos(a.z);vec3 m=vec3(cos(a.x)*r,sin(a.x)*r,l*sin(a.z));return d.xyz+d.w*(m+t*(p-m));}`;
const HEAD = "#version 300 es\nprecision highp float;";
const IN = "layout(location=0)in vec2 q;layout(location=1)in vec4 a;layout(location=2)in vec4 b;layout(location=3)in vec4 c;layout(location=4)in vec4 k;layout(location=5)in vec4 d;layout(location=6)in vec4 e;uniform mat4 M,V,S;";
/** Seen from above an inner petal lies over an outer one, and the seeds over all: drawn a little nearer than they are, they never cut through one another. */
const OVER = `uniform vec3 E;uniform float O;vec4 over(vec4 w,float b){vec4 g=V*w,n=V*vec4(w.xyz+normalize(E-w.xyz)*b*O*length(M[0].xyz),1.);g.z=n.z/n.w*g.w;return g;}`;
const PETAL_VS = `${HEAD}${IN}out vec3 N,P,K,U;out vec4 L;out vec3 C;${OVER}${PETAL}${LOOSE}
void main(){mat3 f=tumbled();vec3 p=placed(petal(q,a,b,c,k.w),f);float h=.012,u=min(q.x,.965),v=q.y*mix(1.,.8,smoothstep(.9,1.,q.x));
 vec3 s=petal(vec2(u+h,v),a,b,c,k.w)-petal(vec2(max(u-h,0.),v),a,b,c,k.w),t=petal(vec2(u,v+h),a,b,c,k.w)-petal(vec2(u,v-h),a,b,c,k.w);
 N=mat3(M)*f*cross(s,t);vec4 w=M*vec4(p,1.);P=w.xyz;K=k.rgb;U=vec3(q,e.y);C=vec3(c.w,b.w,c.x);L=S*w;gl_Position=over(w,c.y*smoothstep(.25,.8,k.w)*d.w);}`;
const PETAL_SHADE = `${HEAD}${IN}${PETAL}${LOOSE}void main(){gl_Position=S*M*vec4(placed(petal(q,a,b,c,k.w),tumbled()),1.);}`;
/**
 * What the light sees first is lit; soft at the edge, a little differently at every point: `looks` looks round it, up to
 * `spread` away. How far the light sees is kept as a colour and compared here. A phone can do both by itself, but not
 * every one does (Apple's simulator finds everything in the dark).
 */
const SHADE = (spread: string, looks: number) => `uniform highp sampler2D D;uniform vec3 E,Y;uniform float T;
float lit(vec4 l,float off){vec3 s=l.xyz*.5+.5;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.)return 1.;s.z-=off*T;float r=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283,n=0.;
 for(int i=0;i<${looks};i++){float d=sqrt((float(i)+.5)/${looks}.)*${spread}*T,t=float(i)*2.399963+r;n+=step(s.z,dot(textureLod(D,s.xy+d*vec2(cos(t),sin(t)),0.),vec4(1.,1./255.,1./65025.,0.)));}return n/${looks}.;}
vec3 seen(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}`;
const PETAL_FS = `${HEAD}in vec3 N,P,K,U;in vec4 L;in vec3 C;out vec4 o;${SHADE(".012", 20)}
void main(){vec3 v=normalize(E-P),n=normalize(N);if(dot(n,v)<0.)n=-n;float u=U.x,e=abs(U.y),a=U.z,s=mix(lit(L,.0024),1.,a*.6);
 // deep at the heart, clear in the middle, paler at the lip and the edge
 vec3 c=K;c=mix(c*c*vec3(.92,.80,1.)+c*.18,c,max(a*.7,smoothstep(0.,.55,u)));c=mix(c,vec3(1.),smoothstep(.45,1.,u)*.20+smoothstep(.72,1.,e)*.10*u);
 float vein=sin(U.y*(1.+u*.35)*27.+sin(u*5.+C.y*20.)*1.4)*sin(U.y*11.+C.y*30.);c*=1.+.045*vein*smoothstep(.05,.3,u)*(1.-u);
 float d=dot(n,Y),w=clamp((d+.4)/1.4,0.,1.),in_=mix(mix(.40,.9,a),1.,smoothstep(.02,.6,u));
 vec3 sky=mix(vec3(.62,.62,.80),vec3(1.),n.z*.5+.5);
 vec3 r=c*sky*(.54+.22*a)*in_+c*vec3(1.,.97,.91)*w*mix(.20,1.,s)*.74*mix(.72,1.,in_);
 r+=c*mix(c,vec3(1.),.25)*vec3(1.1,.95,.85)*(clamp(-d,0.,1.)*.45+.10)*s*smoothstep(.1,.8,u);
 r+=mix(vec3(1.),c,.4)*pow(1.-clamp(dot(n,v),0.,1.),2.6)*.20*in_+pow(clamp(dot(n,normalize(Y+v)),0.,1.),30.)*.06*s;
 r*=1.+.10*C.z;// (what is not asked about pales, and keeps its hue: never a white flower)
 float g=dot(r,vec3(.3,.6,.1));r=mix(r,mix(mix(vec3(g),r,.42),vec3(.93,.92,1.),.62),C.x);
 o=vec4(seen(r),1.);}`;
/** Seeds and the head they sit in: `k.w` 0 is a seed (a little dome), 1 the head itself, -1 a seed lying by itself. */
const BALL_VS = (dark: boolean) => `${HEAD}layout(location=0)in vec3 q;layout(location=1)in vec4 a;layout(location=2)in vec4 k;uniform mat4 M,V,S;out vec3 N,P,K;out vec4 L;out float H;${dark ? "" : OVER}
void main(){vec3 n=normalize(k.w<0.?vec3(0.,-.3,1.):vec3(a.xy*2.,.32)),t=normalize(cross(n,vec3(.3,.9,.1))),b=cross(n,t);vec3 p=a.xyz+(t*q.x+b*q.y)*a.w+n*q.z*mix(1.25*a.w,.11,max(0.,k.w)),m=t*q.x+b*q.y+n*q.z;
 N=mat3(M)*m;vec4 w=M*vec4(p,1.);P=w.xyz;K=k.rgb;H=q.z;L=S*w;gl_Position=${dark ? "L" : "over(w,1.)"};}`;
const BALL_FS = `${HEAD}in vec3 N,P,K;in vec4 L;in float H;out vec4 o;${SHADE(".006", 12)}
void main(){vec3 n=normalize(N),v=normalize(E-P);float s=lit(L,.003),d=clamp((dot(n,Y)+.3)/1.3,0.,1.),w=mix(.38,1.,smoothstep(-.4,.9,H));
 vec3 r=K*mix(vec3(.62,.55,.62),vec3(1.),n.z*.5+.5)*.52*w+K*vec3(1.,.96,.88)*d*mix(.28,1.,s)*.86+K*.05;
 r+=vec3(1.,.95,.8)*pow(clamp(dot(n,normalize(Y+v)),0.,1.),42.)*.55*s;o=vec4(seen(r),1.);}`;
/** A stem: along a curve from the flower's back to where it stands. */
const STEM_VS = (dark: boolean) => `${HEAD}layout(location=0)in vec2 q;uniform mat4 V,S;uniform vec3 A,B,C,G;uniform vec2 R;out vec3 N,P,K;out vec4 L;out float H;
void main(){float t=q.x;vec3 p=mix(mix(A,B,t),mix(B,C,t),t),d=normalize(mix(B-A,C-B,t)),x=normalize(cross(d,vec3(.2,.1,1.))),y=cross(d,x),n=x*cos(q.y)+y*sin(q.y);p+=n*mix(R.x,R.y,t);
 N=n;P=p;K=G;H=1.;vec4 w=vec4(p,1.);L=S*w;gl_Position=${dark ? "L" : "V*w"};}`;
/** The wall or the ground the flowers stand before: nothing but their shadow. */
const WALL_VS = `${HEAD}layout(location=0)in vec2 q;uniform mat4 V,S;uniform vec3 A,B,C;out vec4 L;out vec2 U;void main(){vec4 w=vec4(A+B*q.x+C*q.y,1.);U=q;L=S*w;gl_Position=V*w;}`;
const WALL_FS = `${HEAD}in vec4 L;in vec2 U;out vec4 o;${SHADE(".085", 32)}uniform vec3 G;void main(){float s=(1.-lit(L,.002))*.15*smoothstep(.667,.48,abs(U.x))*smoothstep(.667,.48,abs(U.y));o=vec4(G*s,s);}`;
/** What the light sees: how far off, in three parts of a colour. */
const SEEN = `${HEAD}out vec4 o;void main(){vec3 d=fract(gl_FragCoord.z*vec3(1.,255.,65025.));o=vec4(d-vec3(d.yz,0.)/255.,1.);}`;

// ---------- a little of vectors ----------
export type V3 = readonly [number, number, number];
const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
type M4 = Float32Array;
export function times(a: M4, b: M4): M4 {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r]! * b[c * 4]! + a[4 + r]! * b[c * 4 + 1]! + a[8 + r]! * b[c * 4 + 2]! + a[12 + r]! * b[c * 4 + 3]!;
  return o;
}
function towards(eye: V3, at: V3): M4 {
  const z = unit(minus(eye, at)), x = unit(cross([0, 0, 1], z)), y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}
const rough = (i: number): number => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const between = (from: number, to: number, x: number): number => Math.max(0, Math.min(1, (x - from) / (to - from)));

const AMBER: Rgb = [1, 0.57, 0.06], ORANGE: Rgb = [0.95, 0.33, 0.015], HUSK: Rgb = [0.62, 0.22, 0.01], GREEN: Rgb = [0.397, 0.623, 0.112];
/** What leaves are made of. */
export const LEAF: Rgb = [0.33, 0.6, 0.1];

/** One flower: what it is to look like, and how far it has come to it. */
const headOf = (seeds: number): number => 0.115 + 0.0205 * Math.sqrt(seeds);
export class Flower {
  /** Where its heart is, how large it is, how it is turned about its stem and how its face leans (radians). */
  place = { x: 0, y: 0, z: 0, size: 1, turn: 0, leanX: 0, leanY: 0 };
  /** Its stem: past `by` to `to`, so thick at the top and at the foot, and a pair of leaves so large part of the way down. */
  stem: { by: V3; to: V3; top: number; foot: number; leaf: number } | null = null;
  readonly now = new Float32Array(MOST * FIELDS);
  readonly seeds = new Float32Array((MOST + 1) * SEED);
  private readonly aim = new Float32Array(MOST * FIELDS);
  private readonly pace = new Float32Array(MOST * FIELDS);
  private readonly wait = new Float32Array(MOST);
  /** (of each: where it is, and how large) */
  private readonly seedAim = new Float32Array((MOST + 1) * 4);
  private readonly seedPace = new Float32Array((MOST + 1) * 4);
  private readonly seedWait = new Float32Array(MOST + 1);
  /** How many of each are drawn: those there are, and those still on their way out. */
  petals = 0;
  grains = 0;
  private count = 0;
  private groups: number[] = [];
  private size = 0;
  private scale = 1;
  /** How wide its heart is, from the middle out; and how much of the heart there is to see (its petals may be elsewhere). */
  heart = 0;
  hearted = 1;
  private chosen: number | null = null;
  /** How petals that have left the flower are drawn along: the pull, and what slows them. */
  drift: [number, number] = [30, 9.4];

  /** How large it is drawn, with how many petals it has beside the others'. */
  get drawn(): number { return this.place.size * this.scale; }

  /** `how`: "bloom" out of a bud, one ring after another; "wake", open already and only stirring; "turn", from what it was into this; "still", at once. */
  set(look: Look, how: "bloom" | "wake" | "turn" | "still"): void {
    const n = Math.min(MOST, look.petals.length), m = Math.min(MOST, Math.max(0, look.seeds)), { aim, now, wait } = this;
    const head = headOf(m);
    for (let i = 0; i < n; i++) {
      const j = rough(i), at = i * FIELDS, { ink, long = 1 } = look.petals[i]!, t = this.pose(i, i, n, head);
      aim[at + LEN]! *= long;
      if (long !== 1) aim[at + LEN + 1]! *= 0.45 + 0.55 * long;
      aim.set([1, 0, ...ink, 1, 0, 0, 0, 1, 0], at + GROWN);
      if (how === "bloom") {
        now.set(aim.subarray(at, at + FIELDS), at);
        now[at + OPEN] = 0;
        now[at + GROWN] = 0;
        this.pace.fill(0, at, at + FIELDS);
        // (from the outside in, as a flower opens)
        wait[i] = 0.12 + t * 0.55 + j * 0.06;
      } else if (i >= this.count || now[at + GROWN]! < 0.02) {
        now.set(aim.subarray(at, at + FIELDS), at);
        now[at + GROWN] = 0;
        now[at + OPEN] = 0.35;
        this.pace.fill(0, at, at + FIELDS);
        wait[i] = 0.05 + 0.25 * (i - this.count) / Math.max(1, n - this.count);
      } else {
        // (by the shorter way round)
        const turned = aim[at]! - now[at]!;
        now[at]! += Math.round(turned / (2 * Math.PI)) * 2 * Math.PI;
        wait[i] = t * 0.12;
      }
      if (how === "still" || how === "wake") now.set(aim.subarray(at, at + FIELDS), at), (wait[i] = 0), this.pace.fill(0, at, at + FIELDS);
      if (how === "wake") now[at + OPEN] = 0.86 - 0.1 * t, (wait[i] = 0.08 * j);
    }
    for (let i = n; i < this.petals; i++) {
      aim[i * FIELDS + GROWN] = 0;
      aim[i * FIELDS + OPEN] = 0.3;
      wait[i] = 0.02 * rough(i);
    }
    const atOnce = how === "still" || how === "wake";
    this.petals = atOnce ? n : Math.max(this.petals, n);
    this.count = n;
    this.groups = look.petals.slice(0, n).map((p) => p.group);
    this.size = look.most ? 0.70 + 0.30 * Math.sqrt(Math.min(1, n / look.most)) : 1;
    if (how !== "turn") this.scale = this.size;
    this.sow(m, head, atOnce ? "still" : how);
    this.focus(this.chosen !== null && this.groups.includes(this.chosen) ? this.chosen : null);
  }

  /** Petal `p` is to stand as the `i`th of `n` round a heart so wide; how far in it is (0 outside, 1 inside). */
  private pose(p: number, i: number, n: number, head: number): number {
    const first = between(1, 14, n), full = between(0, 60, n), j = rough(p), k = rough(p + 91);
    const rings = n <= 8 ? [n] : n <= 21 ? [Math.ceil(n * 0.6), n - Math.ceil(n * 0.6)] : null;
    const wide = Math.max(1, 6.2 / Math.max(3, rings ? rings[0]! : 9)) ** 0.55;
    let t = n === 1 ? 0 : i / (n - 1), angle = i * TURN + (j - 0.5) * 0.08;
    if (rings) {
      // (a few petals stand evenly, in a ring or two)
      const ring = i < rings[0]! ? 0 : 1, place = i - (ring ? rings[0]! : 0), of = rings[ring]!;
      angle = (place + ring * 0.5) / of * 2 * Math.PI + (j - 0.5) * 0.05;
      t = ring ? 0.45 + 0.1 * place / of : 0.1 * place / of;
    }
    const e = t ** 0.9;
    this.aim.set([
      angle, head * (1 - 0.3 * t), (0.06 + e * 1.06) * first + (1.12 + 0.1 * t) * (1 - first) + (k - 0.5) * 0.035, (1.02 - 0.56 * e) * (0.98 + 0.04 * j) * (0.72 + 0.28 * first),
      (0.285 - 0.1 * e) * (1.1 - 0.1 * full) * (0.97 + 0.06 * k) * wide, 0.56 + 0.3 * t, 0.4 + 0.45 * t, j, 0, t,
    ], p * FIELDS);
    return t;
  }

  /** The seeds, from the middle out, on a low dome; the dome itself is the first of them. */
  private sow(m: number, head: number, how: "bloom" | "turn" | "still" | "wake"): void {
    const { seeds, seedAim, seedWait } = this;
    this.heart = head;
    this.kept = m;
    seedAim.set([0, 0, 0.045, head * (m ? 1.02 : 0.9)], 0);
    seeds.set([...(m ? HUSK : GREEN), 1], 4);
    seedWait[0] = how === "bloom" ? 0.3 : 0;
    for (let j = 0; j < m; j++) {
      const t = this.seat(j), at = (j + 1) * SEED;
      for (let c = 0; c < 3; c++) seeds[at + 4 + c] = AMBER[c]! * (1 - t * 0.55) + ORANGE[c]! * t * 0.55;
      seeds[at + 7] = 0;
      seedWait[j + 1] = how === "bloom" ? 0.62 + 0.5 * j / Math.max(12, m) : 0.12 * t;
    }
    for (let j = m; j < this.grains; j++) seedAim[j * 4 + 7] = 0, (seedWait[j + 1] = 0);
    // (a new seed grows where it sits)
    for (let j = how === "turn" ? this.grains + 1 : 0; j <= m; j++) seeds.set([...seedAim.subarray(j * 4, j * 4 + 3), 0], j * SEED), this.seedPace.fill(0, j * 4, j * 4 + 4);
    this.grains = how === "still" ? m : Math.max(this.grains, m);
    if (how === "still") for (let j = 0; j <= m; j++) seeds[j * SEED + 3] = seedAim[j * 4 + 3]!, (seedWait[j] = 0);
  }
  /** How many seeds it has. */
  private kept = 0;
  /** Seed `j` to its place on the head; how far out that is, 0 to 1. */
  private seat(j: number): number {
    const m = this.kept, head = this.heart, t = Math.sqrt((j + 0.6) / (m + 0.6)), r = head * 0.97 * t;
    this.seedAim.set([r * Math.cos(j * TURN), r * Math.sin(j * TURN), 0.055 + 0.115 * Math.sqrt(1 - 0.94 * t * t), head * 1.02 / Math.sqrt(m + 2) * (0.8 + 0.2 * t)], (j + 1) * 4);
    return t;
  }
  /** Its seeds jump out of the head, each to a place (in the flower's own measure) and a size of its own; null: back into it. */
  strew(of: ((j: number) => { at: V3; size: number; wait: number }) | null): void {
    this.seedAim[3] = of ? 0 : this.heart * 1.02;
    for (let j = 0; j < this.kept; j++) {
      this.seeds[(j + 1) * SEED + 7] = of ? -1 : 0;
      if (!of) { this.seat(j); this.seedWait[j + 1] = 0.3 * rough(j); continue; }
      const { at, size, wait } = of(j);
      this.seedAim.set([...at, size], (j + 1) * 4);
      this.seedWait[j + 1] = wait;
      // (out, and up, before it comes down)
      this.seedPace[(j + 1) * 4 + 2] = 5 + 3 * rough(j);
    }
  }

  /**
   * Each petal to a place in some flower: the `i`th of `n` round a heart with so many seeds, which is at `at` (from this
   * flower's own heart, in its own measure) and so large. `grown` 0: gone from sight once it is there. `leaf`: no petal
   * but one of a pair of leaves, to the right and to the left.
   */
  arrange(of: (p: number) => { i: number; n: number; seeds: number; at: V3; size: number; wait: number; grown?: number; spin?: number; /** 1: out in the open */ air?: number; leaf?: boolean }): void {
    const { aim, now } = this;
    for (let p = 0; p < this.count; p++) {
      const { i, n, seeds, at, size, wait, grown = 1, spin = 0, air = 0, leaf } = of(p), f = p * FIELDS;
      this.pose(p, i, n, headOf(seeds));
      if (leaf) aim.set([i * Math.PI + (rough(p) - 0.5) * 0.5, 0.02, 0.62 + 0.2 * rough(p + 3), 1, 0.27, 0.6, 0.85], f);
      now[f + ANG]! += Math.round((aim[f + ANG]! - now[f + ANG]!) / (2 * Math.PI)) * 2 * Math.PI;
      aim[f + GROWN] = grown;
      aim.set([...at, size, spin, air], f + AWAY);
      this.wait[p] = wait;
    }
  }
  /** Petal `p` is here, so large and so tumbled, and nowhere on its way: falling, or in the wind (yearstage.ts moves it). */
  loose(p: number, at: V3, size: number, spin: number): void {
    for (const list of [this.now, this.aim]) list.set([...at, size, spin, 1], p * FIELDS + AWAY);
    this.pace.fill(0, p * FIELDS + AWAY, p * FIELDS + SPIN + 1);
  }
  /** Pushes petal `p`: so fast, in its flower's own measure a second. */
  push(p: number, by: V3, spin = 0): void {
    by.forEach((v, c) => { this.pace[p * FIELDS + AWAY + c]! += v; });
    this.pace[p * FIELDS + SPIN]! += spin;
  }

  /** Only so far open: 0 is a bud, 1 a flower. */
  unfold(to: number): void { for (let i = 0; i < this.count; i++) this.aim[i * FIELDS + OPEN] = to; }

  /** One group's petals come forward and the rest pale; null: all as they are. */
  focus(group: number | null): void {
    this.chosen = group;
    for (let i = 0; i < this.count; i++) {
      const mine = group === null || this.groups[i] === group;
      this.aim[i * FIELDS + LIFT] = group !== null && mine ? 1 : 0;
      this.aim[i * FIELDS + FADE] = mine ? 0 : 1;
    }
  }

  /** The group of petal `i`. */
  groupOf(i: number): number | null { return i < this.count ? this.groups[i]! : null; }

  /** All of it where it is going, at once. */
  settle(): void {
    this.wait.fill(0);
    this.seedWait.fill(0);
    this.now.set(this.aim);
    this.pace.fill(0);
    for (let j = 0; j <= this.grains; j++) this.seeds.set(this.seedAim.subarray(j * 4, j * 4 + 4), j * SEED);
    this.seedPace.fill(0);
    this.scale = this.size;
    this.step(0.001);
  }

  /** On by `dt` seconds. Whether anything still moves. */
  step(dt: number): boolean {
    const { now, aim, pace, wait } = this;
    let moving = false;
    for (let i = 0; i < this.petals; i++) {
      if (wait[i]! > 0) { wait[i]! -= dt; moving = true; continue; }
      const at = i * FIELDS;
      for (let f = 0; f < FIELDS; f++) {
        const to = aim[at + f]!, left = to - now[at + f]!;
        if (Math.abs(left) < 5e-4 && Math.abs(pace[at + f]!) < 5e-3) { now[at + f] = to; pace[at + f] = 0; continue; }
        moving = true;
        // (a spring for each: opening and growing are slow and go a little past, the rest are quick)
        const [k, c] = f === OPEN ? [30, 8.2] : f === GROWN ? [60, 13] : f === LIFT ? [190, 20] : f >= AWAY ? this.drift : f >= INK ? [70, 16.5] : [58, 14.5];
        pace[at + f]! += (left * k - pace[at + f]! * c) * dt;
        now[at + f]! += pace[at + f]! * dt;
      }
    }
    while (this.petals > this.count && now[(this.petals - 1) * FIELDS + GROWN]! < 0.015) this.petals--;
    for (let j = 0; j <= this.grains; j++) {
      if (this.seedWait[j]! > 0) { this.seedWait[j]! -= dt; moving = true; continue; }
      for (let f = 0; f < 4; f++) {
        const to = this.seedAim[j * 4 + f]!, left = to - this.seeds[j * SEED + f]!;
        if (Math.abs(left) < 2e-5 && Math.abs(this.seedPace[j * 4 + f]!) < 1e-4) { this.seeds[j * SEED + f] = to; continue; }
        moving = true;
        this.seedPace[j * 4 + f]! += f === 3 ? (left * 160 - this.seedPace[j * 4 + f]! * 15) * dt : (left * 62 - this.seedPace[j * 4 + f]! * 9.5) * dt;
        this.seeds[j * SEED + f]! += this.seedPace[j * 4 + f]! * dt;
      }
    }
    while (this.grains && !this.seedAim[this.grains * 4 + 3] && this.seeds[this.grains * SEED + 3]! < 1e-4) this.grains--;
    const left = this.size - this.scale;
    if (Math.abs(left) > 1e-4) { this.scale += left * (1 - Math.exp(-5 * dt)); moving = true; }
    return moving;
  }

  matrix(part = 1): M4 {
    const { x, y, z, turn, leanX, leanY } = this.place, s = this.drawn * part, [c, d] = [Math.cos(turn), Math.sin(turn)], [e, f] = [Math.cos(leanX), Math.sin(leanX)], [g, h] = [Math.cos(leanY), Math.sin(leanY)];
    const spun = new Float32Array([c, d, 0, 0, -d, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), aboutX = new Float32Array([1, 0, 0, 0, 0, e, f, 0, 0, -f, e, 0, 0, 0, 0, 1]), aboutY = new Float32Array([g, 0, -h, 0, 0, 1, 0, 0, h, 0, g, 0, 0, 0, 0, 1]);
    const m = times(aboutX, times(aboutY, spun));
    for (let i = 0; i < 12; i++) m[i]! *= i % 4 === 3 ? 1 : s;
    return m.set([x, y, z, 1], 12), m;
  }

  /** How far its innermost petal is open: until then, the bud hides the heart. */
  get open(): number { return this.petals ? this.now[(this.petals - 1) * FIELDS + OPEN]! : 1; }

  /** Where its leaves are, if it has any: two thirds of the way down the stem, facing as the flower does. */
  leaves(): M4 | null {
    if (!this.stem?.leaf) return null;
    const { by, to, leaf: s } = this.stem, { x, y, z } = this.place, t = 0.64, a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t;
    return new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, a * x + b * by[0] + c * to[0], a * y + b * by[1] + c * to[1], a * z + b * by[2] + c * to[2], 1]);
  }

  /** Where the middle of petal `i` is, in the flower's own space (near enough, for a finger to find it). */
  middle(i: number, along = 0.66): V3 {
    const at = i * FIELDS, n = this.now, tilt = n[at + TILT]! + 0.25 * n[at + CURL]!, reach = along * n[at + LEN]!, r = n[at + BASE]! + Math.cos(tilt) * reach;
    const s = n[at + SIZE]!;
    return [n[at + AWAY]! + s * r * Math.cos(n[at + ANG]!), n[at + AWAY + 1]! + s * r * Math.sin(n[at + ANG]!), n[at + AWAY + 2]! + s * (Math.sin(tilt) * reach + n[at + RING]! * 0.085)];
  }
}

/** `at`: where its values go, known once it is made. */
type Program = { it: WebGLProgram; at: Record<string, WebGLUniformLocation> | null };
type Shape = { at: WebGLBuffer; order: WebGLBuffer; n: number };
type Drawing = { set: WebGLVertexArrayObject; n: number };
/** What draws them, on one canvas. Null where the browser has no WebGL 2, or will not give it. */
export class Garden {
  readonly flowers: Flower[] = [];
  view: View = { high: 56, far: 6.4, at: [0, -0.05, 0.12], wide: 24 };
  /** How far from the middle of things shadows are worked out, and the wall or ground they fall on (a point, and two sides). */
  reach = 1.5;
  /** How soft the shadows are, beside those of a flower a hand wide. */
  soft = 1;
  /** Drawn smaller than this, a flower is drawn coarsely. */
  coarse = 0;
  middle: V3 = [0, 0, 0.1];
  wall: { at: V3; across: V3; up: V3; /** where the light that throws it comes from */ light: V3 } | null = null;
  /** Where the light comes from. */
  light: V3 = [-0.45, 0.62, 0.95];
  private seen: M4 = new Float32Array(16);
  private readonly kinds: Record<"petal" | "petalDark" | "ball" | "ballDark" | "stem" | "stemDark" | "wall", Program>;
  private readonly sets = new WeakMap<Flower, { petals: Drawing[]; petalData: WebGLBuffer; balls: Drawing[]; ballData: WebGLBuffer }>();
  /** Each fine, for one looked at; coarse, for the small ones in a row; and finer still, for a picture. */
  private readonly blade: readonly Shape[];
  private readonly dome: readonly Shape[];
  private readonly leaves: Drawing;
  private readonly tube: { set: WebGLVertexArrayObject; n: number };
  private readonly square: WebGLVertexArrayObject;
  /** What each light sees: the flowers' own, and the wall's. */
  private readonly maps: { frame: WebGLFramebuffer; seen: WebGLTexture; wide: number }[];

  /** The one each canvas has: a canvas taken up again has everything it needs at once. */
  private static readonly all = new WeakMap<HTMLCanvasElement | OffscreenCanvas, Garden>();
  /** `shadows`: how many points wide the shadows are worked out. A browser that would draw on the processor, slowly, is one that cannot. */
  static on(canvas: HTMLCanvasElement, shadows = 1024): Garden | null {
    const held = Garden.all.get(canvas);
    if (held) return held.flowers.splice(0), held;
    try {
      const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
      if (!gl) return null;
      const made = new Garden(gl, shadows);
      Garden.all.set(canvas, made);
      // (a phone may take it all back: what comes after that is made anew)
      canvas.addEventListener("webglcontextlost", () => Garden.all.delete(canvas), { once: true });
      return made;
    } catch {
      return null;
    }
  }
  /** Gives a canvas's memory back, if it has any. */
  static leave(canvas: HTMLCanvasElement): void { Garden.all.get(canvas)?.leave(); }

  private constructor(readonly gl: WebGL2RenderingContext, shadows: number) {
    this.kinds = {
      petal: this.program(PETAL_VS, PETAL_FS), petalDark: this.program(PETAL_SHADE, SEEN), ball: this.program(BALL_VS(false), BALL_FS), ballDark: this.program(BALL_VS(true), SEEN),
      stem: this.program(STEM_VS(false), BALL_FS), stemDark: this.program(STEM_VS(true), SEEN), wall: this.program(WALL_VS, WALL_FS),
    };
    const blade = (rows: number, columns: number): Shape => this.grid(rows, columns, (i, j) => [Math.sin(i * Math.PI / 2), j * 2 - 1]);
    const dome = (rows: number, columns: number): Shape => this.grid(rows, columns, (i, j) => { const a = i * 1.9, t = j * 2 * Math.PI; return [Math.sin(a) * Math.cos(t), Math.sin(a) * Math.sin(t), Math.cos(a)]; });
    this.blade = [blade(18, 12), blade(7, 4), blade(36, 22)];
    this.dome = [dome(6, 12), dome(2, 6), dome(10, 22)];
    this.tube = this.shaped(this.grid(24, 8, (i, j) => [i, j * 2 * Math.PI]), 2, null, 0, 0);
    // (a pair of leaves, one to each side)
    const pair = new Float32Array([0.12, 2.9].flatMap((side, i) => [side, 0.01, 0.62 - i * 0.12, 1, 0.21, 0.5, 0.95, i * 0.4, 0, 0, 1, 0, ...GREEN, 1, 0, 0, 0, 1, 0, 0, 0, 0]));
    this.leaves = this.shaped(this.blade[0]!, 2, this.buffer(pair), 6, FIELDS);
    this.square = gl.createVertexArray()!;
    gl.bindVertexArray(this.square);
    this.feed(0, this.buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])), 2, 0, 0, 0);
    this.maps = [shadows, 320].map((wide) => {
      const seen = gl.createTexture()!, depth = gl.createRenderbuffer()!, frame = gl.createFramebuffer()!;
      gl.bindTexture(gl.TEXTURE_2D, seen);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, wide, wide);
      for (const [what, how] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, what, how);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, wide, wide);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, seen, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      return { frame, seen, wide };
    });
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE || gl.getError() !== gl.NO_ERROR) throw new Error("no shadows");
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** Asked for, not waited for: a computer can take a second over all of them, and does it beside the page. */
  private program(vs: string, fs: string): Program {
    const { gl } = this, it = gl.createProgram()!;
    for (const [kind, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(it, shader);
    }
    gl.linkProgram(it);
    return { it, at: null };
  }
  /** It has drawn before, and can at once. */
  get used(): boolean { return Object.values(this.kinds).every((program) => program.at !== null); }
  /** Whether everything is there to draw with; asked again until it is. Throws where the browser could not make it. */
  ready(): boolean {
    const { gl } = this, beside = gl.getExtension("KHR_parallel_shader_compile") as { COMPLETION_STATUS_KHR: number } | null, all = Object.values(this.kinds);
    if (beside && !gl.isContextLost() && !all.every(({ it }) => gl.getProgramParameter(it, beside.COMPLETION_STATUS_KHR))) return false;
    for (const program of all) {
      if (program.at) continue;
      const { it } = program, at: Record<string, WebGLUniformLocation> = {};
      if (!gl.getProgramParameter(it, gl.LINK_STATUS)) throw new Error(`flower: ${gl.getProgramInfoLog(it)}${(gl.getAttachedShaders(it) ?? []).map((s) => gl.getShaderInfoLog(s)).join("")}`);
      for (let i = gl.getProgramParameter(it, gl.ACTIVE_UNIFORMS) as number; i--; ) { const { name } = gl.getActiveUniform(it, i)!; at[name] = gl.getUniformLocation(it, name)!; }
      program.at = at;
    }
    return true;
  }
  private buffer(data: Float32Array | Uint16Array, kind: number = this.gl.ARRAY_BUFFER, use: number = this.gl.STATIC_DRAW): WebGLBuffer {
    const it = this.gl.createBuffer()!;
    this.gl.bindBuffer(kind, it);
    this.gl.bufferData(kind, data, use);
    return it;
  }
  private feed(at: number, from: WebGLBuffer, size: number, stride: number, offset: number, each: number): void {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, from);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, offset * 4);
    gl.vertexAttribDivisor(at, each);
  }
  private grid(rows: number, columns: number, point: (i: number, j: number) => number[]): Shape {
    const points: number[] = [], order: number[] = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) points.push(...point(i / rows, j / columns));
    for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) { const a = i * (columns + 1) + j, b = a + columns + 1; order.push(a, b, a + 1, a + 1, b, b + 1); }
    // (the order is kept apart from any set of attributes, or it would be written into the last one bound)
    this.gl.bindVertexArray(null);
    return { at: this.buffer(new Float32Array(points)), order: this.buffer(new Uint16Array(order), this.gl.ELEMENT_ARRAY_BUFFER), n: order.length };
  }
  /** One shape's points, and what differs from one of them to the next: so many fours of numbers, `stride` apart. */
  private shaped(shape: Shape, size: number, each: WebGLBuffer | null, fours: number, stride: number): Drawing {
    const { gl } = this, set = gl.createVertexArray()!;
    gl.bindVertexArray(set);
    this.feed(0, shape.at, size, 0, 0, 0);
    for (let i = 0; i < fours; i++) this.feed(i + 1, each!, 4, stride, i * 4, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, shape.order);
    gl.bindVertexArray(null);
    return { set, n: shape.n };
  }
  private setOf(flower: Flower) {
    let set = this.sets.get(flower);
    if (set) return set;
    const { gl } = this, petalData = this.buffer(flower.now, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), ballData = this.buffer(flower.seeds, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
    this.sets.set(flower, set = { petalData, ballData, petals: this.blade.map((s) => this.shaped(s, 2, petalData, 6, FIELDS)), balls: this.dome.map((s) => this.shaped(s, 3, ballData, 2, SEED)) });
    return set;
  }

  /** Draws them all as they stand. `into`: a frame of `w` by `h` that is not the canvas (for a still). */
  draw(w = this.gl.drawingBufferWidth, h = this.gl.drawingBufferHeight, into: WebGLFramebuffer | null = null): void {
    const { gl, view, kinds } = this;
    const high = view.high * Math.PI / 180, eye: V3 = [view.at[0], view.at[1] - Math.cos(high) * view.far, view.at[2] + Math.sin(high) * view.far];
    const t = 1 / Math.tan((view.wide ?? 24) * Math.PI / 360), near = view.far * 0.2, end = view.far * 3;
    this.seen = times(new Float32Array([t / (w / h), 0, 0, 0, 0, t, 0, 0, 0, 0, (end + near) / (near - end), -1, 0, 0, 2 * end * near / (near - end), 0]), towards(eye, view.at));
    const key = unit(this.light), r = this.reach, m = this.middle;
    // (from so far off that all of it is before the light)
    const from = (to: V3): M4 => { const l = unit(to); return times(new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (r * 4), 0, 0, 0, -1, 1]), towards([m[0] + l[0] * r * 2, m[1] + l[1] * r * 2, m[2] + l[2] * r * 2], m)); };
    let shade = from(key);
    const use = (program: Program): NonNullable<Program["at"]> => {
      const at = program.at!;
      gl.useProgram(program.it);
      if (at.V) gl.uniformMatrix4fv(at.V, false, this.seen);
      if (at.S) gl.uniformMatrix4fv(at.S, false, shade);
      if (at.E) gl.uniform3f(at.E, ...eye);
      if (at.Y) gl.uniform3f(at.Y, ...key);
      if (at.T) gl.uniform1f(at.T, 1.5 / r * this.soft);
      if (at.D) gl.uniform1i(at.D, 0);
      if (at.O) gl.uniform1f(at.O, 0.55 * between(30, 52, view.high));
      return at;
    };
    const matrices = this.flowers.map((f) => f.matrix()), leaves = this.flowers.map((f) => f.leaves());
    const all = (petal: Program, ball: Program, stem: Program, coarse = false): void => {
      const shape = (f: Flower): number => (coarse ? 1 : into ? 2 : f.drawn < this.coarse ? 1 : 0);
      let at = use(petal);
      this.flowers.forEach((f, i) => {
        const { set, n } = this.setOf(f).petals[shape(f)]!;
        gl.bindVertexArray(set);
        gl.uniformMatrix4fv(at.M!, false, matrices[i]!);
        gl.drawElementsInstanced(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0, f.petals);
        if (!leaves[i]) return;
        gl.bindVertexArray(this.leaves.set);
        gl.uniformMatrix4fv(at.M!, false, leaves[i]!);
        gl.drawElementsInstanced(gl.TRIANGLES, this.leaves.n, gl.UNSIGNED_SHORT, 0, 2);
      });
      at = use(ball);
      this.flowers.forEach((f, i) => {
        const { set, n } = this.setOf(f).balls[shape(f)]!;
        if (at.O) gl.uniform1f(at.O, 0.55 * between(30, 52, view.high) * between(0.25, 0.8, f.open));
        gl.bindVertexArray(set);
        gl.uniformMatrix4fv(at.M!, false, f.hearted === 1 ? matrices[i]! : f.matrix(Math.max(0, f.hearted)));
        if (f.hearted > 0.001) gl.drawElementsInstanced(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0, f.grains + 1);
      });
      at = use(stem);
      gl.bindVertexArray(this.tube.set);
      for (const { place, stem } of this.flowers) if (stem) {
        gl.uniform3f(at.A!, place.x, place.y, place.z);
        gl.uniform3f(at.B!, ...stem.by);
        gl.uniform3f(at.C!, ...stem.to);
        gl.uniform2f(at.R!, stem.top, stem.foot);
        if (at.G) gl.uniform3f(at.G, ...GREEN);
        gl.drawElements(gl.TRIANGLES, this.tube.n, gl.UNSIGNED_SHORT, 0);
      }
    };
    for (const f of this.flowers) {
      const set = this.setOf(f);
      gl.bindBuffer(gl.ARRAY_BUFFER, set.petalData);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.now, 0, f.petals * FIELDS);
      gl.bindBuffer(gl.ARRAY_BUFFER, set.ballData);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.seeds, 0, (f.grains + 1) * SEED);
    }
    const dark = ({ frame, wide }: { frame: WebGLFramebuffer; wide: number }, coarse: boolean): void => {
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.viewport(0, 0, wide, wide);
      gl.clearColor(1, 1, 1, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      all(kinds.petalDark, kinds.ballDark, kinds.stemDark, coarse);
    };
    const own = this.maps[0]!, walls = this.maps[1]!, { wall } = this;
    dark(own, false);
    const mine = shade;
    if (wall) (shade = from(wall.light)), dark(walls, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, into);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (wall) {
      gl.bindTexture(gl.TEXTURE_2D, walls.seen);
      const at = use(kinds.wall);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.uniform3f(at.A!, ...wall.at);
      gl.uniform3f(at.B!, ...wall.across);
      gl.uniform3f(at.C!, ...wall.up);
      gl.uniform3f(at.G!, 0.09, 0.08, 0.32);
      gl.bindVertexArray(this.square);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      shade = mine;
    }
    gl.bindTexture(gl.TEXTURE_2D, own.seen);
    all(kinds.petal, kinds.ball, kinds.stem);
  }

  /** Where a point is on the canvas, from 0 to 1 across and down, and how far off, by the last drawing. */
  onCanvas(p: V3): { x: number; y: number; far: number } {
    const m = this.seen, w = m[3]! * p[0] + m[7]! * p[1] + m[11]! * p[2] + m[15]!;
    return { x: (m[0]! * p[0] + m[4]! * p[1] + m[8]! * p[2] + m[12]!) / w / 2 + 0.5, y: 0.5 - (m[1]! * p[0] + m[5]! * p[1] + m[9]! * p[2] + m[13]!) / w / 2, far: w };
  }

  /** The petal under a point of the canvas (0 to 1), or null: the nearest middle within `within` of the canvas's height. */
  petalAt(flower: Flower, x: number, y: number, within: number): number | null {
    const m = flower.matrix(), aspect = this.gl.drawingBufferWidth / this.gl.drawingBufferHeight;
    let best: number | null = null, least = within;
    for (let i = 0; i < flower.petals; i++) {
      if (flower.groupOf(i) === null) continue;
      const p = flower.middle(i), at = this.onCanvas([m[0]! * p[0] + m[4]! * p[1] + m[8]! * p[2] + m[12]!, m[1]! * p[0] + m[5]! * p[1] + m[9]! * p[2] + m[13]!, m[2]! * p[0] + m[6]! * p[1] + m[10]! * p[2] + m[14]!]);
      const off = Math.hypot((at.x - x) * aspect, at.y - y);
      if (off < least) (least = off), (best = i);
    }
    return best;
  }

  /** The picture of what stands here now, `w` by `h`, as pixels from the top down. */
  still(w: number, h: number): ImageData {
    const { gl } = this, many = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    const [fine, plain] = [gl.createFramebuffer()!, gl.createFramebuffer()!], parts = [gl.createRenderbuffer()!, gl.createRenderbuffer()!, gl.createRenderbuffer()!] as const;
    const hold = (at: WebGLRenderbuffer, kind: number, samples: number): void => { gl.bindRenderbuffer(gl.RENDERBUFFER, at); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, kind, w, h); };
    hold(parts[0], gl.RGBA8, many);
    hold(parts[1], gl.DEPTH_COMPONENT24, many);
    hold(parts[2], gl.RGBA8, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fine);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, parts[0]);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, parts[1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, plain);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, parts[2]);
    this.draw(w, h, fine);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fine);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, plain);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, plain);
    const raw = new Uint8Array(w * h * 4), out = new ImageData(w, h);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    // (from the bottom up, and with the colour already dimmed by how much there is of it)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const from = ((h - 1 - y) * w + x) * 4, to = (y * w + x) * 4, a = raw[from + 3]!;
      for (let c = 0; c < 3; c++) out.data[to + c] = a ? Math.min(255, raw[from + c]! * 255 / a) : 0;
      out.data[to + 3] = a;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    for (const part of parts) gl.deleteRenderbuffer(part);
    for (const frame of [fine, plain]) gl.deleteFramebuffer(frame);
    return out;
  }

  /**
   * How long it takes over all it was given to draw since `began` (ms), told once it has. Whatever else goes on, on the
   * page or in another program, only makes that longer; a canvas whose memory was taken back is never told.
   */
  timed(began: number, told: (took: number) => void): void {
    const { gl } = this, all = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!all) return;
    gl.flush();
    const look = (): void => {
      if (gl.isContextLost()) return;
      if (gl.getSyncParameter(all, gl.SYNC_STATUS) !== gl.SIGNALED) return void setTimeout(look, 4);
      gl.deleteSync(all);
      told(performance.now() - began);
    };
    setTimeout(look);
  }

  /** Gives the canvas back its memory. */
  leave(): void { this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}
