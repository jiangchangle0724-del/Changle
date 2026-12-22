/*
 * The shaders of the street (street.ts): the lap's drawings as neon signs on brick houses, at night, in
 * the rain. In the order they run:
 *
 *   TILE   once: a square of brickwork that repeats
 *   SKY, LOT   what stands there: the city behind, then each house with the shop at its foot. Two
 *          pictures: which way each point faces and how much light it gives back; and its color, or the
 *          light it gives off itself (a shop window)
 *   INK, WORD   the signs: their tubes (the board's own, glsl.ts), and the word under each
 *   GLOW   what gives off light, at a quarter of the size; DOWN, UP (glsl.ts) spread it
 *   VIEW   the houses in that light, the wet road under them with all of it upside down, and the rain
 *
 * Lengths are in street px (a css px on a phone); `uPx` is how many canvas px one of them is. Every
 * picture has its first row at the top.
 */

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

const HASH = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
`;

/** how many signs can be on at once in one picture */
export const SLOTS = 20;
/** the brickwork repeats after this many street px, and has this many of its own pixels to one of them */
export const TILE: [number, number] = [496, 504];
export const TILE_PX = 2;

export const TILE_F = `${HEAD}
in vec2 uv;
out vec4 o;
const vec2 SIZE = vec2(${TILE[0]}., ${TILE[1]}.);
const vec2 BRICK = vec2(62., 21.);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// noise that closes on itself: n cells across the square
float noise(vec2 p, float n, float own) {
  vec2 q = p / SIZE * n;
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3. - 2. * f);
  vec2 a = mod(i, n) + own, b = mod(i + 1., n) + own;
  return mix(mix(hash(a), hash(vec2(b.x, a.y)), f.x), mix(hash(vec2(a.x, b.y)), hash(b), f.x), f.y);
}
vec3 wall(vec2 p) {
  vec2 q = p + (vec2(noise(p, 15., 0.), noise(p, 15., 31.)) - .5) * 2.4;
  vec2 g = q / BRICK;
  float row = mod(floor(g.y), 24.);
  g.x += .5 * mod(row, 2.) + (hash(vec2(row, 3.)) - .5) * .16;
  vec2 id = vec2(mod(floor(g.x), 8.), row);
  vec2 f = fract(g) * BRICK;
  vec2 e = min(f, BRICK - f);
  float edge = min(e.x, e.y) + (noise(p, 210., 0.) - .5) * 1.5 - (noise(p, 55., 9.) > .8 ? 1. : 0.);
  float on = smoothstep(.9, 2.5, edge);
  float own = hash(id + 17.);
  float grain = noise(p, 275., 0.) * .5 + noise(p, 558., 7.) * .3 + noise(p, 1127., 3.) * .2;
  float tilt = (f.x / BRICK.x - .5) * (hash(id + 5.) - .5) + (f.y / BRICK.y - .5) * (hash(id + 11.) - .5);
  return vec3(on * (1. + own * .3 + tilt * .7) + grain * mix(.35, .3, on), on, own);
}
void main() {
  vec2 p = uv * SIZE;
  vec3 c = wall(p);
  float s = .7;
  vec2 n = -vec2(wall(p + vec2(s, 0)).x - c.x, wall(p + vec2(0, s)).x - c.x) / s * 1.1;
  n /= sqrt(1. + dot(n, n));
  o = vec4(n * .5 + .5, mix(.4, .62 + c.z * .38, c.y) * (.78 + .36 * noise(p, 40., 5.)), c.y);
}`;

/** a rectangle of the street: `uBox` is its left and top, width and height */
export const BOX_V = `${HEAD}
uniform vec4 uBox;
uniform vec2 uView;    // how much of the street is in the picture
uniform float uCam;    // where that starts
out vec2 at;           // street px from the left and the top of the box
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  at = q * uBox.zw;
  vec2 s = (uBox.xy - vec2(uCam, 0.) + at) / uView * 2. - 1.;
  gl_Position = vec4(s, 0., 1.);
}`;

export const SKY_F = `${HEAD}
in vec2 at;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
uniform vec4 uBox;
uniform float uCam;
uniform float uFoot;   // how far down the horizon is
uniform float uTime;
${HASH}
void main() {
  float x = at.x, y = at.y / uFoot;
  vec3 c = mix(vec3(.010, .010, .030), vec3(.050, .028, .080), smoothstep(.0, 1.05, y));
  c += vec3(.085, .038, .045) * exp(-pow((y - 1.02) * 2.6, 2.));
  // low cloud, lit from under
  vec2 q = vec2(x + uCam * .05, at.y * 2.3);
  float cloud = noise(q * .009 + vec2(uTime * .012, 0.)) * .6 + noise(q * .021 - vec2(uTime * .02, 3.)) * .4;
  c *= .62 + .95 * smoothstep(.3, .85, cloud) * (.35 + y);
  // the mountains over the water, and the lights of a ski run on one of them
  float m = x + uCam * .07 + 60.;
  float ridge = .42 + .10 * sin(m * .0115) + .055 * sin(m * .029 + 1.7) + .022 * sin(m * .083) + .02 * noise(vec2(m * .09, 1.));
  float hill = smoothstep(-.004, .012, y - ridge);
  c = mix(c, mix(vec3(.011, .013, .034), vec3(.040, .024, .062), smoothstep(ridge, 1.05, y)), hill);
  vec2 run = vec2(mod(m, 620.) - 214. , (y - .60) * uFoot);
  float along = dot(run, normalize(vec2(.86, .5)));
  float off = abs(dot(run, normalize(vec2(-.5, .86))));
  float bead = smoothstep(1.7, .5, length(vec2(mod(along, 7.) - 3.5, off)));
  c += vec3(.75, .8, 1.) * .42 * bead * step(-26., along) * step(along, 30.) * hill;
  // the towers downtown
  for (int i = 0; i < 2; i++) {
    float far = float(1 - i);
    float s = x + uCam * mix(.30, .17, far) + 900. * far;
    float wide = mix(33., 23., far);
    float k = floor(s / wide);
    vec2 f = vec2(s - k * wide, uFoot * 1.1 - at.y);
    float tall = uFoot * (.24 + .46 * pow(hash(vec2(k, 7. + far)), 1.6)) * (1. - .10 * far);
    float body = wide * (.62 + .34 * hash(vec2(k, 2.)));
    float in_ = step(f.x, body) * step(f.y, tall);
    vec3 wall = mix(vec3(.013, .013, .030), vec3(.026, .020, .050), far);
    vec2 cell = floor(f / vec2(4.6, 6.2));
    float on = step(.70, hash(cell + k * 3.7)) * step(1.2, mod(f.x, 4.6)) * step(2.2, mod(f.y, 6.2)) * step(3., body - f.x) * step(2., f.x);
    vec3 lamp = mix(vec3(.95, .62, .30), vec3(.62, .78, 1.), step(.72, hash(vec2(k, 9.))));
    c = mix(c, wall + lamp * on * (.05 + .16 * hash(cell * 1.7 + k)) * (1. - .45 * far), in_);
    // the red light on a tall one's roof
    float tip = step(.86, hash(vec2(k, 7. + far))) * smoothstep(1.9, .6, length(f - vec2(body * .5, tall + 2.)));
    c += vec3(.9, .06, .05) * tip * (.35 + .35 * sin(uTime * 1.7 + k));
  }
  o0 = vec4(.5, .5, 0., 0.);
  o1 = vec4(sqrt(c * .25 * .62), 1.);
}`;

export const LOT_F = `${HEAD}
in vec2 at;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
uniform vec4 uBox;
uniform vec4 uLot;     // its own number, which shop, how tall the shop is, how lit it is
uniform vec3 uTint;    // the color of its bricks
uniform vec4 uPanel;   // a lit panel on the wall (a cinema's letters): left, top, width, height; none: no width
uniform float uTime;
uniform sampler2D uBrick;
${HASH}
vec2 n;
float shade;
vec3 tint;
// how far a point is from a rectangle's edge (inside: under 0), and which way that edge faces (out)
float box(vec2 p, vec2 a, vec2 b, out vec2 out_) {
  vec2 lo = a - p, hi = p - b, q = max(lo, hi);
  out_ = q.x > q.y ? vec2(hi.x > lo.x ? 1. : -1., 0.) : vec2(0., hi.y > lo.y ? 1. : -1.);
  return max(q.x, q.y);
}
// something standing out of the wall (\`much\` under 0: let into it): d is how far this point is from its
// edge, \`way\` where that edge faces (to the right and down, as on a screen)
void bump(float d, vec2 way, float soft, float much) { n += way * clamp(1. - abs(d) / soft, 0., 1.) * much; }
// what is in the shop: q from the window's foot (px), s its size
vec3 inside(float kind, vec2 q, vec2 s, float own) {
  vec2 u = q / s;
  if (kind < .5) {
    // a bar: bottles on lit shelves
    vec3 c = vec3(1., .50, .16) * (.10 + .16 * u.y);
    for (int i = 0; i < 2; i++) {
      float shelf = s.y * (.16 + .42 * float(i));
      vec2 b = vec2(mod(q.x, 9.) - 4.5, q.y - shelf);
      float k = hash(vec2(floor(q.x / 9.), float(i) + own));
      float tall = 12. + 7. * k;
      float bottle = step(abs(b.x), b.y > tall * .62 ? 1.2 : 2.9) * step(0., b.y) * step(b.y, tall);
      vec3 glass = mix(vec3(.75, .22, .05), mix(vec3(.10, .30, .12), vec3(.80, .58, .24), step(.6, k)), step(.4, k));
      c = mix(c, glass * (.10 + .20 * hash(vec2(k, 3.))) * (.6 + .8 * smoothstep(-2.6, .6, b.x)), bottle);
      c = mix(c, vec3(.03, .012, .006), step(abs(b.y + 1.3), 1.3));
    }
    return c + vec3(1., .72, .36) * .5 * exp(-pow(length(vec2(mod(q.x, 58.) - 29., q.y - s.y * .93)) / 5.5, 2.));
  }
  if (kind < 1.5) {
    // noodles: paper lanterns, steam, a counter
    vec3 c = vec3(1., .30, .10) * (.05 + .13 * u.y);
    vec2 l = vec2(mod(q.x, 37.) - 18.5, q.y - s.y * .72);
    float d = length(l * vec2(1., 1.18));
    c += vec3(1., .20, .07) * (.62 * smoothstep(10.5, 8.5, d) * (.6 + .4 * cos(l.x * .62)) + .20 * exp(-d * d * .004));
    float steam = noise(vec2(q.x * .05, q.y * .06 - uTime * .55)) * smoothstep(.1, .3, u.y) * smoothstep(.75, .35, u.y);
    c += vec3(1., .72, .5) * .10 * steam;
    return mix(c, vec3(.05, .016, .008), step(u.y, .24));
  }
  if (kind < 2.5) {
    // a bookshop
    vec3 c = vec3(1., .74, .42) * .11;
    float row = floor(u.y * 3.);
    float y = fract(u.y * 3.) * s.y / 3.;
    float k = floor(q.x / 4.2);
    float h = hash(vec2(k, row + own));
    vec3 spine = .5 + .5 * cos(6.283 * (h + vec3(.02, .36, .60)));
    float tall = s.y / 3. * (.55 + .3 * hash(vec2(k, row * 3. + 1.)));
    c = mix(c, mix(vec3(.9, .66, .42), spine, .55) * .20, step(y, tall) * step(.7, mod(q.x, 4.2)) * step(1.6, y));
    return mix(c, vec3(.05, .028, .014), step(y, 1.6));
  }
  if (kind < 3.5) {
    // plants, and grow lights over them
    vec3 c = vec3(.72, 1., .60) * (.05 + .17 * u.y * u.y);
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float wide = 24. + 5. * mod(fi, 2.);
      float k = floor((q.x + fi * 11. + own * 9.) / wide);
      float h = hash(vec2(k, fi + 2.));
      vec2 g = vec2(mod(q.x + fi * 11. + own * 9., wide) - wide * .5, q.y - 8. - fi * 4. - 9. * h);
      float a = atan(g.x, g.y);
      float leaf = length(g) - (8. + 7. * h) * (.38 + .62 * pow(abs(cos(a * (2. + floor(h * 3.)) + h * 6.)), .7));
      vec3 green = mix(vec3(.010, .045, .018), vec3(.045, .15, .040), h * .6 + fi * .12);
      c = mix(c, green * (.7 + .6 * smoothstep(-6., 8., g.y)), smoothstep(.7, -.5, leaf));
      c = mix(c, vec3(.075, .032, .018), step(abs(g.x), 4.5 + g.y * .1) * step(g.y, -5.) * step(-13. - fi * 2., g.y));
    }
    return mix(c, vec3(.03, .02, .014), step(q.y, 3.));
  }
  if (kind < 4.5) {
    // a launderette
    vec3 c = vec3(.50, .84, 1.) * (.12 + .11 * u.y);
    vec2 g = vec2(mod(q.x, 31.) - 15.5, q.y - s.y * .40);
    float d = length(g);
    c = mix(c, vec3(.72, .86, .95) * .21, step(abs(g.x), 14.) * step(q.y, s.y * .74));
    c = mix(c, vec3(.02, .03, .045), smoothstep(10.6, 9.8, d));
    float turn = uTime * 2.2 * (mod(floor(q.x / 31.), 2.) * 2. - 1.);
    c = mix(c, vec3(.35, .55, .9) * (.10 + .16 * step(.5, fract(atan(g.y, g.x) / 2.094 + turn * .16))), smoothstep(8., 7.2, d));
    return c;
  }
  if (kind < 5.5) {
    // the corner shop: everything, in every color
    vec2 cell = vec2(7.5, 9.);
    vec2 k = floor(q / cell);
    vec2 f = q - k * cell;
    float h = hash(k + own);
    vec3 pack = .5 + .5 * cos(6.283 * (h + vec3(0., .33, .67)));
    return mix(vec3(1., .96, .86) * .17, mix(vec3(1.), pack, .75) * .23, step(1.1, f.x) * step(1.8, f.y) * step(f.y, 5.5 + 3.4 * hash(k * 1.3 + own)));
  }
  return vec3(0.);
}
void main() {
  float w = uBox.z, h = uBox.w;
  vec2 p = vec2(at.x, h - at.y);          // from the left foot, up
  vec4 b = texture(uBrick, (at + vec2(uLot.x * 131., uLot.x * 77.)) / vec2(${TILE[0]}., ${TILE[1]}.));
  n = b.rg * 2. - 1.;
  shade = b.b;
  tint = uTint;
  float self = 0.;
  vec3 light = vec3(0.);
  float foot = uLot.z;

  // the piers at its sides, the pipe that takes the rain down
  bump(min(p.x, w - p.x) - 12., vec2(p.x < w * .5 ? 1. : -1., 0.), 2.2, .7);
  float drip = p.x - (mod(uLot.x, 2.) < 1. ? 23. : w - 23.);
  if (abs(drip) < 4.) {
    n = vec2(drip / 4., 0.);
    shade = .5;
    tint = vec3(.55, .58, .66);
    bump(abs(mod(p.y, 96.) - 48.) - 3., vec2(0., mod(p.y, 96.) > 48. ? -1. : 1.), 1.4, .8);
  }
  // the stone along the top, with its row of teeth
  float roof = h - p.y;
  if (roof < 30.) {
    tint = mix(vec3(.72, .70, .78), uTint, .25);
    shade = .52 + .1 * noise(p * .3);
    n = vec2(0.);
    vec2 down = vec2(0., 1.);
    bump(roof - 5., down, 2.2, .8);
    bump(roof - 13., down, 1.6, -.7);
    if (roof > 13. && roof < 22.) {
      float t = abs(mod(p.x, 13.) - 6.5) - 3.4;
      bump(t, vec2(mod(p.x, 13.) > 6.5 ? 1. : -1., 0.), 1.4, .9);
      shade *= t > 0. ? .45 : 1.;
    }
    bump(roof - 28.5, down, 2.2, .8);
  }
  // under it and over the shop, the wall is in its shadow
  shade *= 1. - .45 * smoothstep(52., 30., roof) * step(30., roof);
  shade *= mix(1., .62, smoothstep(foot + 34., foot, p.y) * step(foot, p.y));

  // a lit panel, its rails and its bulbs
  if (uPanel.z > 0.) {
    vec2 q = vec2(at.x - uPanel.x, at.y - uPanel.y);
    vec2 way;
    float d = box(q, vec2(0.), uPanel.zw, way);
    if (d < 11.) {
      n = vec2(0.);
      tint = vec3(.30, .07, .13);
      shade = .75;
      bump(d - 10., way, 1.6, .9);
      bump(d, way, 1.6, -.8);
      // round the edge, one bulb after another
      vec2 c = clamp(q, vec2(0.), uPanel.zw);
      float round_ = d > 0. ? (abs(q.y - c.y) > abs(q.x - c.x) ? q.x : q.y + 6.) : 0.;
      vec2 bulb = vec2(mod(round_, 13.) - 6.5, d - 5.4);
      float on = .35 + .65 * step(.5, fract(floor(round_ / 13.) * .333 + uTime * .9));
      float r = length(bulb);
      if (d > .8 && r < 3.6) {
        self = 1.;
        light = vec3(1., .74, .36) * mix(.10, 1.35 * on, smoothstep(3.6, 1.6, r)) * uLot.w;
      }
      if (d <= 0.) {
        self = 1.;
        light = vec3(1., .80, .47) * .50 * uLot.w * (1. - .35 * smoothstep(-30., 0., d)) + .004;
      }
    }
  }

  // the shop
  if (p.y < foot) {
    float flip = mod(uLot.x, 3.) < 1. ? 1. : 0.;
    float x = flip > .5 ? w - p.x : p.x;
    float top = foot - min(34., foot * .36);
    n = vec2(0.);
    shade = .5;
    tint = mix(vec3(.16, .17, .22), uTint, .3);
    vec2 a0 = vec2(18., 15.), a1 = vec2(w - 84., top);       // the window
    vec2 d0 = vec2(w - 70., 3.), d1 = vec2(w - 22., top);    // the door
    vec2 wayWin, wayDoor;
    vec2 seen = vec2(flip > .5 ? -1. : 1., -1.);
    float win = box(vec2(x, p.y), a0, a1, wayWin);
    float door = box(vec2(x, p.y), d0, d1, wayDoor);
    if (uLot.y > 5.5) {
      // shut for the night: a shutter
      vec2 way;
      float d = box(vec2(x, p.y), a0 - vec2(0., 12.), a1, way);
      if (d < 0.) {
        float slat = mod(p.y, 7.) / 7.;
        n = vec2(0., -cos(slat * 3.1416) * .8);
        tint = vec3(.44, .46, .54);
        shade = .55 + .12 * noise(p * vec2(.05, .4));
      }
      bump(d, way * seen, 2., .7);
      win = 99.;
    }
    float g = min(win, door);
    bump(g, (win < door ? wayWin : wayDoor) * seen, 2., -.8);
    if (g < 0.) {
      vec2 q = win < 0. ? vec2(x, p.y) - a0 : vec2(x, p.y) - d0;
      vec2 s = win < 0. ? a1 - a0 : d1 - d0;
      light = uLot.y > 5.5 ? vec3(.012, .012, .02) : inside(uLot.y, q, s, uLot.x) * (win < 0. ? 1. : .55);
      self = 1.;
      // the bars between the panes, a handle on the door, the street in the glass
      float bar = win < 0. ? min(abs(q.x - s.x / 3.), abs(q.x - s.x * 2. / 3.)) : 9.;
      if (bar < 1.3 || (win >= 0. && q.y < 18.)) {
        self = 0.;
        tint = vec3(.2, .2, .26);
        shade = .5;
      }
      if (win >= 0. && abs(q.x - 5.) < 1.2 && abs(q.y - 34.) < 7.) light += .2;
      vec2 u = q / s;
      light *= .55 + .62 * smoothstep(0., .22, u.x) * smoothstep(1., .78, u.x) * smoothstep(-.1, .5, u.y);
      light *= .88 + .20 * smoothstep(.46, .54, fract((q.x + q.y * .8) * .011 + uLot.x * .37));
      light *= uLot.w * .5 + .5;
    }
    // the blind over it, in stripes
    float hem = top - 2. + 3.4 * abs(sin(p.x * 3.1416 / 15.));
    if (p.y > hem && uLot.y < 5.5) {
      float stripe = step(.5, fract(p.x / 30.));
      vec3 cloth = .5 + .5 * cos(6.283 * (fract(uLot.x * .381) + vec3(0., .33, .67)));
      tint = mix(vec3(.95, .92, .88), mix(cloth, vec3(.75, .12, .2), .25), stripe);
      shade = .30 + .34 * smoothstep(top, foot, p.y);
      n = vec2(0., -.55);
      self = 0.;
      bump(p.y - hem, vec2(0., 1.), 2., .5);
    } else if (p.y > top) shade *= .4;
    // where the wall meets the street
    shade *= .5 + .5 * smoothstep(0., 9., p.y);
  }
  // the crack between two houses
  float side = min(p.x, w - p.x);
  shade *= smoothstep(0., 3.5, side);
  n /= sqrt(1. + dot(n, n));
  o0 = vec4(n * .5 + .5, shade, 1.);
  o1 = vec4(self > .5 ? sqrt(clamp(light, 0., 4.) * .25) : tint, self);
}`;

/** the signs' tubes: INK_V of the board, laid on the street */
export const TUBE_V = `${HEAD}
in vec4 aLine;
in vec4 aMore;
in vec4 aColor;
uniform vec3 uAt;      // the sign's corner on the canvas, and its size there
uniform vec2 uRes;
uniform float uSlot;
out vec2 p;
flat out vec4 line;
flat out vec4 more;
flat out vec4 color;
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.;
  vec2 a = aLine.xy * uAt.z + uAt.xy;
  vec2 b = aLine.zw * uAt.z + uAt.xy;
  float r = aMore.x * uAt.z;
  vec2 d = b - a;
  float len = length(d);
  d = len > 1e-3 ? d / len : vec2(1, 0);
  p = mix(a, b, q.x * .5 + .5) + (d * q.x + vec2(-d.y, d.x) * q.y) * (r + 1.5);
  line = vec4(a, b);
  more = vec4(r, aMore.yzw);
  color = vec4(aColor.rgb, uSlot / 255.);
  gl_Position = vec4(p / uRes * 2. - 1., 0., 1.);
}`;

/** a word in light: from a picture of the letters, bright where they are */
export const WORD_V = `${HEAD}
uniform vec4 uBox;     // canvas px
uniform vec4 uFrom;    // where it is in the picture of all the words
uniform vec2 uRes;
out vec2 uv;
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  uv = uFrom.xy + q * uFrom.zw;
  gl_Position = vec4((uBox.xy + q * uBox.zw) / uRes * 2. - 1., 0., 1.);
}`;
export const WORD_F = `${HEAD}
in vec2 uv;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
uniform sampler2D uWords;
uniform vec3 uColor;
uniform float uSlot;
uniform float uR;      // how thick a tube the strokes look
void main() {
  float a = texture(uWords, uv).a;
  float deep = a * (uR + .75);
  if (a < .04) discard;
  o0 = vec4(uColor, deep / 32.);
  o1 = vec4(1., 1., uR / 32., uSlot / 255.);
  gl_FragDepth = 0.;
}`;

const BURN = `
uniform vec4 uSign[${SLOTS}];   // each sign: how lit, the part ahead of its running light and behind it, how bright that light
uniform vec2 uHead[${SLOTS}];   // where that light is along the drawing, how wide
vec3 lin(vec3 c) { return c * c * (c * .305306011 + .682171111) + c * .012522878; }
vec4 burning(vec4 a, vec4 b) {
  float t = (floor(b.r * 255. + .5) * 256. + floor(b.g * 255. + .5)) / 65535.;
  int k = min(int(b.a * 255. + .5), ${SLOTS - 1});
  vec4 s = uSign[k];
  float d = (t - uHead[k].x) / uHead[k].y;
  float heat = s.x * mix(s.z, s.y, smoothstep(-.5, .5, d)) + s.w * exp(-d * d * 4.);
  return vec4(lin(a.rgb / max(1e-3, max(a.r, max(a.g, a.b)))) * .985 + .015, heat);
}
`;

export const GLIMMER_F = `${HEAD}
in vec2 uv;
out vec4 o;
uniform vec2 uRes;
uniform sampler2D uC0;
uniform sampler2D uC1;
uniform sampler2D uW1;
${BURN}
void main() {
  vec2 px = uv * uRes;
  vec4 sum = vec4(0.);
  ivec2 top = ivec2(uRes) - 1;
  for (int i = 0; i < 4; i++) {
    ivec2 at = clamp(ivec2(px + vec2(float(i & 1), float(i >> 1)) * 2. - 1.), ivec2(0), top);
    vec4 a = texelFetch(uC0, at, 0);
    if (a.a <= 0.) {
      // a bright window gives light too
      vec4 w = texelFetch(uW1, at, 0);
      vec3 l = w.rgb * w.rgb * 4. * w.a;
      sum.rgb += l * smoothstep(.10, .5, max(l.r, max(l.g, l.b))) * .5;
      continue;
    }
    vec4 b = texelFetch(uC1, at, 0);
    vec4 e = burning(a, b);
    float r = max(b.z * 32., .5);
    float v = clamp((a.a * 32. - .75) / r, 0., 1.);
    float on = clamp(a.a * 32. - .25, 0., 1.);
    sum += vec4(e.rgb * e.w * (.5 + .8 * v) * on * 1.9 / sqrt(max(r, 1.)), on);
  }
  o = sum * .25;
}`;

export const VIEW_F = `${HEAD}
in vec2 uv;
out vec4 o;
uniform vec2 uRes;
uniform float uPx;
uniform float uCam;
uniform float uGround;      // where the houses end and the road starts, street px
uniform float uReach;       // how far up the wall the road shows, for each px down
uniform float uTime;
uniform float uRain;
uniform sampler2D uC0;
uniform sampler2D uC1;
uniform sampler2D uW0;
uniform sampler2D uW1;
uniform sampler2D uGlow;    // what gives off light, not spread
uniform sampler2D uNear;
uniform sampler2D uFar;
uniform vec2 uFarPx;
uniform vec3 uRoom;
uniform vec2 uAmount;
${BURN}${HASH}
float lum(vec3 c) { return dot(c, vec3(.3, .5, .2)); }
ivec2 top;
vec4 ink0(ivec2 p) { return texelFetch(uC0, clamp(p, ivec2(0), top), 0); }

vec3 house(vec2 px, vec3 near, vec4 far) {
  ivec2 ip = ivec2(px);
  vec4 w = texelFetch(uW0, ip, 0);
  vec4 c = texelFetch(uW1, ip, 0);
  vec2 n = w.rg * 2. - 1.;
  vec2 u = px / uRes;
  float l = lum(far.rgb);
  vec2 g = vec2(lum(texture(uFar, u + vec2(uFarPx.x, 0.)).rgb) - lum(texture(uFar, u - vec2(uFarPx.x, 0.)).rgb), lum(texture(uFar, u + vec2(0., uFarPx.y)).rgb) - lum(texture(uFar, u - vec2(0., uFarPx.y)).rgb));
  float steep = length(g);
  float side = dot(n, g / (steep + 1e-5)) * clamp(steep * 3. / (l + .03), 0., 1.);
  float shadow = texture(uFar, u - vec2(3., 6.) * uPx / uRes).a;
  vec3 lit = far.rgb * uAmount.x;
  vec3 tint = mix(c.rgb, vec3(1.), .25);
  vec3 wall = w.b * tint * (uRoom * (1. - n.y * 1.5) * (1. - .55 * clamp(shadow * 1.7, 0., 1.)) + lit * (1. + 1.9 * side));
  // wet: a gleam where a brick's edge looks at the light
  wall += lit * pow(max(side, 0.), 2.) * .62 * w.a;
  vec3 col = mix(wall, c.rgb * c.rgb * 4., c.a);
  vec4 a = ink0(ip);
  float on = clamp(a.a * 32. - .25, 0., 1.);
  if (on > 0.) {
    vec4 b = texelFetch(uC1, ip, 0);
    float r = max(b.z * 32., .5);
    float v = clamp((a.a * 32. - .75) / r, 0., 1.);
    vec4 e = burning(a, b);
    vec2 inward = vec2(ink0(ip + ivec2(1, 0)).a - a.a, ink0(ip + ivec2(0, 1)).a - a.a) * 32.;
    inward /= max(length(inward), .35);
    float rho = 1. - v;
    vec3 tn = vec3(-inward * rho, sqrt(max(0., 1. - rho * rho)));
    float streak = pow(max(dot(tn, normalize(vec3(-.45, -.62, .64))), 0.), 26.);
    float rim = pow(1. - tn.z, 1.6);
    vec3 glass = col * .55 + vec3(.05, .052, .075) * (.35 + 1.3 * rim) + vec3(.62, .66, .8) * streak * .42 + near * (.25 + .6 * rim);
    float heat = e.w;
    float core = smoothstep(.12, .85, v);
    vec3 fire = (e.rgb * (.75 + .9 * v) + mix(vec3(1.), e.rgb, .12) * core * core * 1.55) * heat;
    col = mix(col, glass * (1. - clamp(heat, 0., .85)) + fire, on);
  }
  return col;
}

// the wet street: everything over it, upside down, broken up by the rough of the road and the rain.
// q is where a point of it is on the ground: across, and how far from the wall it is seen
vec3 road(vec2 px) {
  float d = px.y / uPx - uGround;
  float z = 40. / (d + 40.);                    // 1 at the foot of the wall, smaller nearer to us
  float mid = uRes.x / uPx * .5;
  vec2 q = vec2((px.x / uPx - mid) * z + mid + uCam, 9800. / (d + 40.));
  float near_ = smoothstep(4., 60., d);         // (far off, the ground is too fine to see)
  float walk = smoothstep(17., 16., d);         // the sidewalk
  float curb = smoothstep(2.2, .4, abs(d - 18.));
  float rough_ = mix(.5, noise(q * vec2(.36, .30)) * .55 + noise(q * vec2(.95, .80)) * .45, near_);
  float pool = smoothstep(.44, .64, noise(q * vec2(.013, .017) + 4.)) * (1. - walk);
  vec2 off = (vec2(noise(q * vec2(.09, .10)), noise(q * vec2(.12, .13) + 9.)) - .5) * vec2(9., 30.) * (1. - .68 * pool) * (.35 + .65 * near_);
  float splash = 0.;
  if (uRain > 0.) {
    // where drops land: rings that open and go
    for (int i = 0; i < 2; i++) {
      vec2 c = q * (.046 + .030 * float(i)) + float(i) * 13.;
      vec2 id = floor(c);
      vec2 f = fract(c) - .5 - (vec2(hash(id), hash(id + 5.)) - .5) * .4;
      float t = fract(uTime * (.8 + .5 * hash(id + 2.)) + hash(id + 8.));
      float r = length(f);
      float ring = smoothstep(.05, 0., abs(r - t * .30)) * (1. - t) * (1. - t) * step(.45, hash(id + floor(uTime * .8 + hash(id + 8.)))) * near_;
      off += f / max(r, .02) * ring * vec2(5., 12.) * uRain;
      splash += ring * uRain;
    }
  }
  vec2 m = vec2(px.x + off.x * uPx, (uGround - d * uReach) * uPx + off.y * uPx) / uRes;
  m = clamp(m, vec2(.002), vec2(.998));
  float fade = smoothstep(0., .16, m.y);
  vec3 soft = texture(uFar, m).rgb * .70 + texture(uNear, m).rgb * .85;
  vec3 sharp = texture(uGlow, m).rgb;
  vec4 w = texelFetch(uW1, clamp(ivec2(m * uRes), ivec2(0), top), 0);
  vec3 shop = min(w.rgb * w.rgb * 4. * w.a, vec3(.5));
  vec3 back = soft * mix(.66, .92, pool) + (sharp * mix(.10, .70, pool) + shop * mix(.14, .50, pool)) * fade;
  vec3 col = vec3(.0072, .0068, .0125) * (.4 + 1.2 * rough_) + back * mix(.40 + .95 * rough_ * rough_, 1., pool) * mix(1., .55, walk);
  // light that falls straight on it, from the shops
  col += texture(uFar, vec2(px.x, (uGround - 26.) * uPx) / uRes).rgb * exp(-d * .035) * (.10 + .24 * rough_);
  col += curb * (texture(uFar, vec2(px.x, (uGround - 40.) * uPx) / uRes).rgb * .55 + .004);
  col *= 1. - .5 * walk * step(.93, fract(q.x / 46.));
  col += splash * (back * .7 + .005);
  return col;
}

float drops(vec2 p, float wide, float fall, float own) {
  p.x += p.y * .13;
  float c = floor(p.x / wide);
  float y = p.y / (wide * 11.) - uTime * fall + hash(vec2(c, own)) * 9.;
  vec2 id = vec2(c, floor(y));
  float x = fract(p.x / wide) - .5 - (hash(id + own) - .5) * .8;
  float f = fract(y);
  return step(.62, hash(id * 1.3 + own + 3.)) * smoothstep(1. / wide, 0., abs(x)) * smoothstep(.05, .75, f) * smoothstep(1., .92, f);
}

void main() {
  vec2 px = uv * uRes;
  top = ivec2(uRes) - 1;
  vec3 near = texture(uNear, uv).rgb;
  vec4 far = texture(uFar, uv);
  vec2 s = px / uPx;
  vec3 col = s.y < uGround ? house(px, near, far) : road(px);
  // the wires the trolleybuses run on, high over the street
  if (s.y < uGround) {
    float x = s.x + uCam * 1.16;
    float sag = 5. * abs(sin(x * .0052));
    float wire = min(abs(s.y - uGround * .155 - sag), abs(s.y - uGround * .155 - 9. - sag * 1.1));
    col = mix(col, vec3(.006) + far.rgb * .25, smoothstep(1.1, .5, wire) * .85);
  }
  col += near * uAmount.y * (s.y < uGround ? 1. : .5);
  if (uRain > 0.) {
    float r = drops(s, 17., 2.6, 1.) * .55 + drops(s * 1.7, 15., 3.1, 5.) * .32;
    col += r * uRain * (vec3(.012, .013, .022) + far.rgb * .62 + near * .25);
  }
  col = 1. - exp(-col * 1.55);
  col = mix(col * 12.92, 1.055 * pow(max(col, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, col));
  col += (hash(gl_FragCoord.xy * .017 + 3.) - .5) / 255. * 1.4;
  o = vec4(col, 1.);
}`;
