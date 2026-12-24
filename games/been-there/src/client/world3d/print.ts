// The board's own artwork, printed once. XY on the page is XZ on the table.
// Nothing from the game (even the set of owners) belongs in the face texture.
import {
  CanvasTexture, Color, InstancedBufferAttribute, InstancedBufferGeometry,
  LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry,
  ShaderMaterial, SRGBColorSpace, Vector4,
  type CircleGeometry, type Scene, type WebGLRenderer,
} from "three";
import type { OwnerIn } from "./pins";

type Near = { at: number; span: number };
export interface Paper {
  svg: SVGSVGElement;
  lang: string;
  chips: { color: string; path: string }[];
}
export interface PrintIn {
  drawn: number;
  near?: Near;
  lang: string;
  active: number;
  aims: { at: number; main: boolean; flash: number; start: number }[];
  presses: { at: number; last: boolean; start: number }[];
  middle: boolean;
}
export interface BoardPrint {
  update(frame: PrintIn, owners: OwnerIn[], angle: number, now: number): void;
  dispose(): void;
}

const ATLAS = 1024;
const CELL = ATLAS / 8;
const PAD = 6;
const RAD = Math.PI / 180;
const bearing = (at: number) => 180 + 9 * at;

/** CanvasTexture flips Y. The face is a little smaller than half the viewBox. */
export function paperUV(x: number, z: number) {
  return [0.5 + x / 1000, 0.5 - z / 1000];
}

/** Angle left on screen after the quad turns back, as in Rig.upright. */
export function labelAngle(at: number, angle: number, drawn: number, near?: Near) {
  if (!near) return angle - drawn;
  const d = Math.abs((((bearing(at) + angle - near.at) % 360 + 540) % 360) - 180);
  return d <= near.span ? 0 : angle - drawn;
}

export function atlasCell(i: number) {
  if (i < 0 || i >= 64) throw new Error("board atlas full");
  return { x: (i % 8) * CELL + PAD, y: Math.floor(i / 8) * CELL + PAD, size: CELL - 2 * PAD };
}

function paperImage(svg: SVGSVGElement) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const turn = copy.querySelector(".sp")?.parentElement;
  if (!turn || !copy.querySelector(".rim")) throw new Error("missing board");
  // Keep only the paper, wedges, colour bands and lacquer. In particular a
  // transient animation, the map or a new type of mark cannot get baked in.
  for (const child of Array.from(copy.children)) {
    if (child !== turn.parentElement && child.localName !== "defs") child.remove();
  }
  for (const el of Array.from(turn.parentElement!.children)) {
    if (el !== turn && !el.matches(".rim,.board-lamp")) el.remove();
  }
  turn.removeAttribute("transform");
  for (const space of Array.from(turn.children)) {
    if (space.matches(".board-gloss")) continue;
    if (!space.matches(".sp")) { space.remove(); continue; }
    space.classList.remove("active", "mort");
    for (const el of Array.from(space.children)) {
      if (!el.matches("path:not(.aim-glow)")) el.remove();
    }
  }
  copy.setAttribute("class", "roundboard");
  copy.setAttribute("width", "2048");
  copy.setAttribute("height", "2048");
  copy.setAttribute("viewBox", "-500 -500 1000 1000");
  copy.setAttributeNS("http://www.w3.org/2000/xmlns/", "xmlns", svg.namespaceURI!);
  // Read the cleaned drawing in the same theme. Snapshot all styles before
  // writing any, so that the browser only has to resolve them once.
  copy.style.cssText = "position:fixed;visibility:hidden;pointer-events:none";
  svg.parentNode!.appendChild(copy);
  try {
    const props = ["fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-opacity",
      "stroke-linecap", "stroke-linejoin", "opacity", "stop-color", "stop-opacity"];
    const styles = [copy, ...copy.querySelectorAll("*")].map((el) => {
      const css = getComputedStyle(el);
      const names = el.matches("text,tspan") ? [...props, "font-family", "font-size", "font-weight", "text-anchor"] : props;
      return { el, style: names.map((p) => p + ":" + css.getPropertyValue(p).replace(/url\([^#]*#([^"')]+)["']?\)/g, "url(#$1)")).join(";") };
    });
    for (const { el, style } of styles) el.setAttribute("style", style);
    return new XMLSerializer().serializeToString(copy);
  } finally {
    copy.remove();
  }
}

async function load(source: string) {
  const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("board image timeout (4s)")), 4000);
      img.onload = () => { clearTimeout(timer); resolve(); };
      img.onerror = () => { clearTimeout(timer); reject(new Error("board image failed to load")); };
      img.src = url;
    });
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function surface(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no board canvas");
  return ctx;
}

/**
 * The middle of the board, round the toy sea (isles.ts), where the travelers walk: the sea goes on there,
 * printed, as on a sailor's chart. Deep blue, darker toward the spaces, its depths in thin wandering lines,
 * a compass's points and degrees round the sea, and little waves.
 */
export function paintChart(ctx: CanvasRenderingContext2D, svg: SVGSVGElement) {
  // (board units: the spaces begin at 342; the toy sea's lip ends at 205)
  const OUT = 340;
  const IN = 205;
  const ink = token(svg, "chart-ink");
  ctx.save();
  ctx.translate(1024, 1024);
  ctx.scale(2.048, 2.048);
  const sea = ctx.createRadialGradient(0, 0, IN, 0, 0, OUT);
  sea.addColorStop(0, token(svg, "chart-near"));
  sea.addColorStop(1, token(svg, "chart-far"));
  ctx.beginPath();
  ctx.arc(0, 0, OUT, 0, Math.PI * 2);
  ctx.fillStyle = sea;
  ctx.fill();
  ctx.strokeStyle = ctx.fillStyle = ink;
  ctx.lineCap = "round";
  // (the depths: lines that wander round, further apart the further out)
  for (const [k, r] of [224, 239, 257, 278, 303, 329].entries()) {
    ctx.globalAlpha = 0.26 - k * 0.026;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let i = 0; i <= 360; i++) {
      const a = (i * Math.PI) / 180;
      const w = r + 3.4 * Math.sin(a * 5 + k * 1.9) + 2.6 * Math.sin(a * 9 - k * 2.7) + 1.6 * Math.sin(a * 16 + k);
      ctx.lineTo(w * Math.cos(a), w * Math.sin(a));
    }
    ctx.stroke();
  }
  // (a compass: its degrees, and its eight points)
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI) / 36;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const to = i % 9 === 0 ? 0 : i % 3 === 0 ? 217 : 214;
    if (!to) continue;
    ctx.globalAlpha = i % 3 === 0 ? 0.62 : 0.4;
    ctx.lineWidth = i % 3 === 0 ? 1.4 : 1;
    ctx.beginPath();
    ctx.moveTo(209 * c, 209 * s);
    ctx.lineTo(to * c, to * s);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    const [tip, half] = i % 2 ? [227, 4] : [238, 5.5];
    for (const side of [-1, 1]) {
      ctx.globalAlpha = side < 0 ? 0.72 : 0.34;
      ctx.beginPath();
      ctx.moveTo(tip, 0);
      ctx.lineTo(209, side * half);
      ctx.lineTo(209, 0);
      ctx.fill();
    }
    ctx.restore();
  }
  // (little waves, two crests each)
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.24;
  for (let i = 0; i < 46; i++) {
    const a = i * 2.39996;
    const r = 244 + 80 * Math.sqrt((i * 0.618) % 1);
    const [x, y] = [r * Math.cos(a), r * Math.sin(a)];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.arc(-4.2, 0, 4.2, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(4.2, 0, 4.2, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function texture(ctx: CanvasRenderingContext2D, renderer: WebGLRenderer) {
  const map = new CanvasTexture(ctx.canvas);
  map.colorSpace = SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return map;
}

interface Label {
  at: number;
  x: number;
  z: number;
  size: number;
  cell: number;
  code: boolean;
}
const token = (svg: SVGSVGElement, name: string) => getComputedStyle(svg).getPropertyValue("--" + name).trim();

// Read the very paths emitted by RoundBoard (including the transformed SpaceGlyph
// icons). That keeps ZH_PATH and CODE_PATH out of the separately loaded bundle.
function paintAtlas(ctx: CanvasRenderingContext2D, { svg, chips }: Paper) {
  ctx.clearRect(0, 0, ATLAS, ATLAS);
  const labels: Label[] = [];
  const cells = new Map<string, number>();
  function cell(key: string, size: number, paint: () => void) {
    const seen = cells.get(key);
    if (seen !== undefined) return seen;
    const id = cells.size;
    const r = atlasCell(id);
    cells.set(key, id);
    ctx.save();
    ctx.translate(r.x + r.size / 2, r.y + r.size / 2);
    ctx.scale(r.size / size, r.size / size);
    paint();
    ctx.restore();
    return id;
  }
  for (const el of svg.querySelectorAll<SVGPathElement>(".sp > [data-up] > path")) {
    const up = el.parentElement!;
    const at = Number(up.parentElement!.dataset.at);
    const x = Number(up.dataset.x), z = Number(up.dataset.y);
    const d = el.getAttribute("d")!;
    const code = el.classList.contains("code");
    const css = getComputedStyle(el);
    const size = code ? Math.max(60, el.getBBox().width + 6) : Math.hypot(x, z) > 460 ? 28 : 50;
    const id = cell([d, size, el.getAttribute("transform"), css.fill, css.stroke].join(), size, () => {
      const path = new Path2D(d);
      const transforms = el.transform.baseVal;
      for (let i = 0; i < transforms.numberOfItems; i++) {
        const m = transforms.getItem(i).matrix;
        ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
      }
      if (css.fill !== "none") { ctx.fillStyle = css.fill; ctx.fill(path); }
      if (css.stroke !== "none") {
        ctx.strokeStyle = css.stroke;
        ctx.lineWidth = parseFloat(css.strokeWidth);
        ctx.lineJoin = css.strokeLinejoin as CanvasLineJoin;
        ctx.lineCap = css.strokeLinecap as CanvasLineCap;
        ctx.stroke(path);
      }
    });
    labels.push({ at, x, z, cell: id, size, code });
  }
  if (new Set(labels.map((l) => l.at)).size !== 40) throw new Error("missing board labels");

  const paper = token(svg, "board-paper"), back = token(svg, "board-ink-2");
  const ownerCells = new Map<string, number>();
  for (const { color, path } of chips) {
    for (const down of [false, true]) {
      const key = color + down;
      ownerCells.set(key, cell(key, 48, () => {
        ctx.beginPath();
        ctx.ellipse(0, 3.5, 18, 17, 0, 0, Math.PI * 2);
        ctx.fillStyle = token(svg, "night-shade");
        ctx.globalAlpha = 0.45;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.fillStyle = down ? back : color;
        ctx.fill();
        ctx.strokeStyle = paper;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = down ? paper : "white";
        ctx.fill(new Path2D(path));
      }));
    }
  }
  return { labels, ownerCells };
}

function lettering(paper: Paper, ctx: CanvasRenderingContext2D, map: CanvasTexture, initial: ReturnType<typeof paintAtlas>) {
  const geometry = new InstancedBufferGeometry();
  const quad = new PlaneGeometry(1, 1);
  geometry.setIndex(quad.index);
  geometry.setAttribute("position", quad.attributes.position);
  geometry.setAttribute("uv", quad.attributes.uv);
  // At most two labels and a chip on each space.
  const place = new InstancedBufferAttribute(new Float32Array(120 * 4), 4);
  const rect = new InstancedBufferAttribute(new Float32Array(120 * 4), 4);
  const tint = new InstancedBufferAttribute(new Float32Array(120 * 4), 4);
  geometry.setAttribute("place", place);
  geometry.setAttribute("rect", rect);
  geometry.setAttribute("tint", tint);
  geometry.instanceCount = 0;
  const turn = new Vector4();
  const material = new ShaderMaterial({
    uniforms: { turn: { value: turn }, atlas: { value: map } },
    transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `
      attribute vec4 place, rect, tint;
      uniform vec4 turn;
      varying vec2 st;
      varying vec4 ink;
      void main() {
        // turn: camera, table, centre of the near window, half-width (-1 when absent).
        float distanceToWindow = abs(mod(place.w + turn.x - turn.z + 180., 360.) - 180.);
        float a = -radians(distanceToWindow <= turn.w ? turn.x : turn.y);
        vec2 q = vec2(position.x, -position.y) * place.z;
        vec2 p = place.xy + mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, 0.8, p.y, 1.);
        st = rect.xy + rect.zw * uv;
        ink = tint;
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      varying vec2 st;
      varying vec4 ink;
      void main() {
        gl_FragColor = texture2D(atlas, st) * ink;
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -6;
  let { labels, ownerCells } = initial;
  let lang = paper.lang;
  let previous: string | undefined;
  // The original chip can briefly stamp, flip, bounce or change hands above
  // the paper. Hide just its instance for the duration of that animation.
  const effects = new Set<SVGGElement>();
  function animate(e: AnimationEvent) {
    const el = e.target as SVGElement;
    const chip = el.closest<SVGGElement>(".owned");
    if (!chip || !(el === chip || el.matches(".om"))) return;
    if (e.type === "animationstart") {
      effects.add(chip);
      chip.dataset.printEffect = "";
      // Its hidden parent still has the counterturn from before the print.
      const old = chip.parentElement!.getAttribute("transform")?.match(/rotate\(([-.\d]+)/);
      chip.style.rotate = (-(Number(old?.[1]) || 0) - turn.y) + "deg";
    } else {
      effects.delete(chip);
      delete chip.dataset.printEffect;
      chip.style.rotate = "";
    }
    previous = undefined;
  }
  const events = ["animationstart", "animationend", "animationcancel"] as const;
  for (const event of events) paper.svg.addEventListener(event, animate);

  function put(i: number, { at, x, z, size, cell }: Label, opacity: number) {
    const r = atlasCell(cell);
    place.setXYZW(i, x, z, size, bearing(at));
    rect.setXYZW(i, r.x / ATLAS, 1 - (r.y + r.size) / ATLAS, r.size / ATLAS, r.size / ATLAS);
    tint.setXYZW(i, 1, 1, 1, opacity);
  }
  return {
    mesh, turn,
    update(frame: PrintIn, owners: OwnerIn[], angle: number) {
      turn.set(angle, frame.drawn, frame.near?.at ?? 0, frame.near?.span ?? -1);
      if (lang !== frame.lang) {
        ({ labels, ownerCells } = paintAtlas(ctx, paper));
        lang = frame.lang;
        map.needsUpdate = true;
        previous = undefined;
      }
      const key = owners.map((o) => o.at + o.color + +o.down).join();
      if (key === previous) return;
      previous = key;
      const mort = new Set(owners.filter((o) => o.down).map((o) => o.at));
      let n = 0;
      for (const l of labels) put(n++, l, l.code && mort.has(l.at) ? 0.4 : 1);
      for (const { at, color, down } of owners) {
        const cell = ownerCells.get(color + down);
        if (cell === undefined || [...effects].some((e) => e.isConnected && e.closest(".sp")?.getAttribute("data-at") === String(at))) continue;
        const a = bearing(at) * RAD;
        put(n++, { at, x: 389 * Math.sin(a), z: -389 * Math.cos(a), cell, size: 48, code: false }, 1);
      }
      geometry.instanceCount = n;
      place.needsUpdate = rect.needsUpdate = tint.needsUpdate = true;
    },
    dispose() {
      for (const event of events) paper.svg.removeEventListener(event, animate);
      for (const el of effects) {
        delete el.dataset.printEffect;
        el.style.rotate = "";
      }
      geometry.dispose();
      material.dispose();
    },
  };
}

// CSS ease-in-out, ease-out and the ring's cubic-bezier from pressSpace.
function ease(t: number, x1 = 0.42, x2 = 0.58, y1 = 0) {
  const curve = (u: number, a: number, b: number) =>
    u * (3 * (1 - u) * (1 - u) * a + u * (3 * (1 - u) * b + u));
  let lo = 0, hi = 1;
  for (let i = 0; i < 10; i++) {
    const mid = (lo + hi) / 2;
    if (curve(mid, x1, x2) < t) lo = mid;
    else hi = mid;
  }
  return curve((lo + hi) / 2, y1, 1);
}
function glow(ms: number, main: boolean, flash: number) {
  const base = main ? 0.34 : 0.24, hi = main ? 0.68 : 0.5;
  if (!flash) return ms >= 3600 ? base : base + (hi - base) * ease(1 - Math.abs(ms % 1200 / 600 - 1));
  const t = ms / flash;
  if (t >= 0.66) return t >= 1 ? 0 : hi * (1 - ease((t - 0.66) / 0.34));
  if (t <= 0.22) return hi * ease(t / 0.22);
  return base + (hi - base) * ease(Math.abs(t - 0.44) / 0.22);
}

// A single wedge mesh for the active edge, question lights and overlapping steps.
// The two radii and arc agree with RoundBoard.wedge, including the four corners.
function lights(svg: SVGSVGElement) {
  const corners = new Set([...svg.querySelectorAll(".corner-w")].map((el) => Number(el.parentElement!.dataset.at)));
  const lamp = new Color(token(svg, "lamp")), gold = new Color(token(svg, "coin-hi"));
  const active = new Color(token(svg, "active"));
  const shape = new RingGeometry(342, 490, 8, 1, Math.PI / 2 - Math.PI / 40, Math.PI / 20);
  const geo = new InstancedBufferGeometry();
  geo.setIndex(shape.index);
  geo.setAttribute("position", shape.attributes.position);
  const wedge = new InstancedBufferAttribute(new Float32Array(96 * 4), 4);
  const light = new InstancedBufferAttribute(new Float32Array(96 * 4), 4);
  geo.setAttribute("wedge", wedge);
  geo.setAttribute("light", light);
  geo.instanceCount = 0;
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `
      attribute vec4 wedge, light;
      varying vec4 ink;
      varying vec2 edges;
      void main() {
        float r = length(position.xy);
        vec2 q = position.xy * (r > 400. ? wedge.z / r : 1.);
        vec2 p = mat2(wedge.x, -wedge.y, wedge.y, wedge.x) * q;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, .45, -p.y, 1.);
        ink = light;
        edges = vec2((r - 342.) / 148., q.x / length(q)) * wedge.w;
      }`,
    fragmentShader: `
      varying vec4 ink;
      varying vec2 edges;
      void main() {
        if (edges.x > .034 && edges.x < .966 && abs(edges.y) < .067) discard;
        gl_FragColor = ink;
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -7;
  const ring = new Mesh(new RingGeometry(24, 28, 48), new MeshBasicMaterial({
    color: lamp, transparent: true, depthWrite: false, toneMapped: false,
  }));
  ring.rotation.x = -Math.PI / 2;
  ring.renderOrder = -6;
  ring.visible = false;
  let last = -2;
  return {
    mesh, ring,
    update({ active: at, aims, presses }: PrintIn, now: number) {
      if (at === last && !aims.length && !presses.length) return;
      last = aims.length || presses.length ? -2 : at;
      let n = 0;
      function add(i: number, color: Color, alpha: number, edge = 0) {
        const a = bearing(i) * RAD;
        wedge.setXYZW(n, Math.cos(a), Math.sin(a), corners.has(i) ? 496 : 490, edge);
        light.setXYZW(n++, color.r, color.g, color.b, alpha);
      }
      if (at >= 0) add(at, active, 1, 1);
      for (const aim of aims) {
        const alpha = glow(Math.max(0, now - aim.start), aim.main, aim.flash);
        if (alpha > 0) add(aim.at, gold, alpha);
      }
      ring.visible = false;
      for (let i = presses.length - 1; i >= 0; i--) {
        const p = presses[i];
        const ms = Math.max(0, now - p.start);
        if (ms >= (p.last ? 720 : 420)) { presses.splice(i, 1); continue; }
        const t = ease(Math.min(1, ms / (p.last ? 700 : 420)), 0);
        add(p.at, p.last ? gold : lamp, (p.last ? 0.62 : 0.42) * Math.min(t / 0.2, (1 - t) / 0.8));
        if (p.last) {
          const k = ease(ms / 720, 0.2, 0.3, 0.7), a = bearing(p.at) * RAD;
          ring.visible = true;
          ring.position.set(294 * Math.sin(a), 0.6, -294 * Math.cos(a));
          ring.scale.setScalar(0.6 + 2.8 * k);
          ring.material.opacity = 0.75 * (1 - k);
        }
      }
      geo.instanceCount = n;
      wedge.needsUpdate = light.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      ring.geometry.dispose();
      ring.material.dispose();
    },
  };
}

// The application's context-loss path disposes the whole world. A new world
// starts its own bake. A disposed one must never upload or publish a late image.
export async function bakePrint(
  paper: Paper | undefined, renderer: WebGLRenderer,
  face: Mesh<CircleGeometry, MeshBasicMaterial>, scene: Scene, disposed: () => boolean,
  failed?: (why: string) => void,
): Promise<BoardPrint | undefined> {
  const times = { styles: 0, load: 0, draw: 0, upload: 0 };
  const w = window as Window & { __w3dDebug?: boolean; __w3dPrint?: unknown };
  const report = { done: false, times, error: "" };
  if (w.__w3dDebug) w.__w3dPrint = report;
  const clean: (() => void)[] = [];
  const dispose = () => { for (const release of clean) release(); };
  const next = async () => {
    await new Promise(requestAnimationFrame);
    if (disposed()) throw new Error("world disposed");
    return performance.now();
  };
  let step = "styles";
  try {
    if (!paper) throw new Error("no board SVG");
    let start = await next();
    const source = paperImage(paper.svg);
    times.styles = performance.now() - start;
    step = "load";
    start = await next();
    const img = await load(source);
    times.load = performance.now() - start;
    step = "draw";
    start = await next();
    const canvas = surface(2048);
    canvas.drawImage(img, 0, 0, 2048, 2048);
    if (!canvas.getImageData(1024, 1024, 1, 1).data[3]) throw new Error("empty board image");
    paintChart(canvas, paper.svg);
    const sheet = surface(ATLAS);
    const initial = paintAtlas(sheet, paper);
    times.draw = performance.now() - start;
    step = "upload";
    start = await next();
    const map = texture(canvas, renderer), atlas = texture(sheet, renderer);
    clean.push(() => { map.dispose(); atlas.dispose(); });
    renderer.initTexture(map);
    renderer.initTexture(atlas);
    times.upload = performance.now() - start;
    // (the face's picture is on the graphics card now and is never sent again: its canvas gives its
    // 16 MB back. The atlas keeps its canvas: a change of language draws it again.)
    canvas.canvas.width = canvas.canvas.height = 1;

    const type = lettering(paper, sheet, atlas, initial);
    clean.push(type.dispose);
    const lit = lights(paper.svg);
    clean.push(lit.dispose);
    const depth = face.material;
    const material = new MeshBasicMaterial({ map, toneMapped: false });
    // When the big screen's separate globe or the page's fallback map is in
    // the middle, keep writing depth there, painting just the annulus above it.
    const rim = new Mesh(new RingGeometry(318, face.geometry.parameters.radius, 160), material);
    rim.rotation.copy(face.rotation);
    rim.position.y = 0.05;
    rim.renderOrder = face.renderOrder + 1;
    for (const geometry of [face.geometry, rim.geometry]) {
      const { position, uv } = geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        const [u, v] = paperUV(position.getX(i), -position.getY(i));
        uv.setXY(i, u, v);
      }
      uv.needsUpdate = true;
    }
    face.material = material;
    rim.visible = false;
    // The face goes back to writing depth alone whenever the middle isn't the layer's to paint (the
    // flat map standing in until the islands are there, the big screen's own globe). A hidden twin keeps
    // that material in the scene, so its program is asked for with all the others as the layer comes
    // up (warm.ts), not built in the first frame that needs it with the page waiting.
    const spare = new Mesh(face.geometry, depth);
    spare.rotation.copy(face.rotation);
    spare.visible = false;
    scene.add(rim, type.mesh, lit.mesh, lit.ring, spare);
    clean.push(() => {
      face.material = depth;
      scene.remove(rim, type.mesh, lit.mesh, lit.ring, spare);
      material.dispose();
      rim.geometry.dispose();
    });
    report.done = true;
    return {
      update(f, owners, angle, now) {
        rim.visible = !f.middle;
        face.material = f.middle ? material : depth;
        type.update(f, owners, angle);
        lit.update(f, now);
        if (w.__w3dDebug) {
          const { x, y, z, w: span } = type.turn;
          const near = span < 0 ? undefined : { at: z, span };
          w.__w3dPrint = {
            ...report, angle: x, drawn: y, near,
            labels: Array.from({ length: 40 }, (_, at) => ({ at, angle: labelAngle(at, x, y, near) })),
          };
        }
      },
      dispose,
    };
  } catch (e) {
    dispose();
    report.error = step + ": " + String(e);
    // (told to the page too: how the print fared goes with how smoothly the board ran, ui/frames.ts)
    failed?.(report.error);
    return undefined;
  }
}
