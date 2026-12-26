import * as THREE from "three";
import { BULBS, OUTER, type Extra, type Show } from "../engine";
import { NIGHT } from "../face";
import { FOV, soft, spot, spun, type Kit } from "../world";
import { fitName } from "../../posterKit";
import { BOX, DOING, FEET, type Figure } from "./cast";
import { sizeOf, STAND, thick, type Director } from "./director";
import { numberOn } from "./plan";

/**
 * 命运转盘 · the end of the night in 3D: the wheel itself (world.ts) laid on its back, and on it everybody, on as
 * many enamel counters as it has picked them. The director says where everything is; this puts it there, over
 * what world.ts has just drawn up for the wheel, and moves the eye.
 *
 * On the wheel (`rig`) x and y lie in the disc and z points out of its face, which is up once it lies down.
 */

const DEG = Math.PI / 180;
/** the floor under their feet, on the disc's shallow dome */
const FLOOR = 0.03;
const PAPER = 150;
const DISPLAY = `"Unbounded Variable", "Unbounded", "PingFang SC", "Noto Sans SC", "Noto Sans CJK SC", sans-serif`;

const drawn = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

/** A square standing on the feet of whoever is on it, showing the `k`th of `n` pictures side by side. */
function standing(k: number, n: number) {
  const g = new THREE.PlaneGeometry(1, 1);
  g.translate(0, FEET - 0.5, 0);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (k + uv.getX(i)) / n);
  return g;
}

export function stage(kit: Kit, by: Show): Extra {
  const show = by as Director;
  const { scene, eye, rig, back, flap, hosts, gold, face, picture, added } = kit;
  const gloss = face.clearcoatRoughness;
  const { cast, plan } = show;
  const guests = cast.guests;
  const n = guests.length;
  const size = sizeOf(n);
  const high = thick(plan.most);
  const wide = size * 0.4;
  /** pictures still to go onto the chip, one a frame */
  const cold: THREE.Texture[] = [];
  const mine: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (mine.push(x), x);
  const world = new THREE.Group();
  const onRig = new THREE.Group();
  scene.add(world);
  rig.add(onRig);
  const m4 = new THREE.Matrix4();
  const v3 = new THREE.Vector3();
  const at = new THREE.Vector3();
  const color = new THREE.Color();
  const flat = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  /* ---------- the counters: enamel in their colour with a gold band ---------- */
  const total = plan.stack.reduce((a, b) => a + b, 0);
  const enamel = keep(new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.16, envMapIntensity: 0.42 }));
  enamel.onBeforeCompile = (sh) => {
    // (a little light of their own, as the wheel's slices have)
    sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance += vColor.rgb * 0.36;\n#endif");
  };
  // (a long night has a couple of hundred of them)
  const fine = total < 90;
  const body = keep(spun(soft([[0, 1], [0.99, 1], [1, 0.06], [0.9, 0]], 0.09, fine ? 4 : 2), fine ? 40 : 26));
  const band = keep(new THREE.TorusGeometry(1, 0.042, fine ? 8 : 5, fine ? 44 : 28));
  const discs = new THREE.InstancedMesh(body, enamel, Math.max(1, total));
  const bands = new THREE.InstancedMesh(band, gold, Math.max(1, total));
  const bases = new THREE.InstancedMesh(keep(new THREE.TorusGeometry(1, 0.05, 10, 56)), gold, Math.max(1, n));
  for (const o of [discs, bands, bases]) {
    o.frustumCulled = false;
    onRig.add(o);
  }
  const whose: number[] = [];
  guests.forEach((g, i) => {
    for (let j = 0; j < plan.stack[i]; j++) {
      // every other one a shade lighter, so that they can be counted
      discs.setColorAt(whose.length, color.set(g.color).lerp(new THREE.Color(j % 2 ? "#ffffff" : g.color), j % 2 ? 0.26 : 0));
      whose.push(i);
    }
  });
  if (!total) discs.setColorAt(0, color.set("#ffffff"));

  /* ---------- everybody, and the crown ---------- */
  const poses = DOING.map((_, k) => keep(standing(k, DOING.length)));
  const whole = keep(standing(0, 1));
  const people: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  const crowns = new Map<number, THREE.Mesh>();
  const wear = (figures: Figure[]) =>
    figures.forEach((f, i) => {
      const tex = (c: HTMLCanvasElement) => {
        const t = keep(new THREE.CanvasTexture(c));
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        cold.push(t);
        return t;
      };
      // (they stand in front of each other's numbers, so they are there in the depth too)
      const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(poses[0], keep(picture({ map: tex(f.sheet), alphaTest: 0.12, depthWrite: true })));
      mesh.renderOrder = 6;
      world.add(mesh);
      people.push(mesh);
      if (f.crown) {
        const c = new THREE.Mesh(whole, keep(picture({ map: tex(f.crown), alphaTest: 0.02 })));
        c.renderOrder = 7;
        world.add(c);
        crowns.set(i, c);
      }
    });

  /* ---------- the number over their heads, on a badge in their colour, and the name at their feet ---------- */
  const COLS = 8;
  const CELL = [132, 96];
  const values = [...new Set(guests.flatMap((_, i) => Array.from({ length: plan.stack[i] + 1 }, (_, k) => numberOn(plan, i, k))))];
  const rows = Math.ceil(values.length / COLS);
  const figures = keep(
    drawn(COLS * CELL[0], rows * CELL[1], (g) => {
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineJoin = "round";
      values.forEach((value, i) => {
        const x = ((i % COLS) + 0.5) * CELL[0];
        const y = (Math.floor(i / COLS) + 0.5) * CELL[1];
        const digits = `${value}`;
        const [w, h] = [[0, 84, 104, 122][Math.min(3, digits.length)], 84];
        g.fillStyle = "#ffffff";
        g.strokeStyle = NIGHT;
        g.lineWidth = 7;
        g.beginPath();
        if (typeof g.roundRect === "function") g.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
        else g.ellipse(x, y, w / 2, h / 2, 0, 0, 7);
        g.fill();
        g.stroke();
        g.font = `900 ${digits.length > 2 ? 40 : digits.length > 1 ? 47 : 54}px ${DISPLAY}`;
        g.fillStyle = NIGHT;
        g.fillText(digits, x, y + 2);
      });
    }),
  );
  const numbers = guests.map((who) => {
    const o = new THREE.Mesh(keep(new THREE.PlaneGeometry(CELL[0] / CELL[1], 1)), keep(picture({ map: figures, color: who.color })));
    o.renderOrder = 9;
    o.userData.n = -1;
    world.add(o);
    return o;
  });
  const write = (o: THREE.Mesh, value: number) => {
    if (o.userData.n === value) return;
    o.userData.n = value;
    const uv = (o.geometry as THREE.PlaneGeometry).attributes.uv;
    const at = Math.max(0, values.indexOf(value));
    const c = at % COLS;
    const r = Math.floor(at / COLS);
    [[0, 1], [1, 1], [0, 0], [1, 0]].forEach(([x, y], i) => uv.setXY(i, (c + x) / COLS, 1 - (r + 1 - y) / rows));
    uv.needsUpdate = true;
  };
  const plates = guests.map((who) => {
    const [h, em] = [72, 42];
    const pen = document.createElement("canvas").getContext("2d")!;
    pen.font = `800 ${em}px ${DISPLAY}`;
    const name = fitName(who.name, 230, (x) => pen.measureText(x).width);
    const w = Math.ceil(pen.measureText(name).width + 52);
    const o = new THREE.Mesh(
      keep(new THREE.PlaneGeometry(w / h, 1)),
      keep(
        picture({
          map: keep(
            drawn(w, h, (g) => {
              g.fillStyle = who.color;
              g.beginPath();
              if (typeof g.roundRect === "function") g.roundRect(3, 3, w - 6, h - 6, (h - 6) / 2);
              else g.rect(3, 3, w - 6, h - 6);
              g.fill();
              g.lineWidth = 5;
              g.strokeStyle = NIGHT;
              g.stroke();
              g.fillStyle = NIGHT;
              g.textAlign = "center";
              g.textBaseline = "middle";
              g.font = `800 ${em}px ${DISPLAY}`;
              g.fillText(name, w / 2, h * 0.53);
            }),
          ),
        }),
      ),
    );
    o.renderOrder = 8;
    world.add(o);
    return o;
  });

  /* ---------- light: up from the rim, down on somebody, and out over the floor ---------- */
  const curtain = keep(
    drawn(BULBS * 24, 128, (g) => {
      const w = BULBS * 24;
      const up = g.createLinearGradient(0, 128, 0, 0);
      for (const [k, a] of [[0, 0.95], [0.12, 0.5], [0.45, 0.16], [1, 0]]) up.addColorStop(k, `rgba(255,255,255,${a})`);
      g.fillStyle = up;
      g.fillRect(0, 0, w, 128);
      // a beam to every bulb
      g.globalCompositeOperation = "destination-in";
      const teeth = g.createLinearGradient(0, 0, w, 0);
      for (let i = 0; i <= BULBS * 2; i++) teeth.addColorStop(i / (BULBS * 2), `rgba(0,0,0,${i % 2 ? 0.16 : 1})`);
      g.fillStyle = teeth;
      g.fillRect(0, 0, w, 128);
    }),
  );
  const beamGeo = keep(new THREE.CylinderGeometry(1.3, 1.1, 1.35, 84, 1, true));
  beamGeo.translate(0, 0.675, 0);
  beamGeo.rotateX(Math.PI / 2);
  const beamMat = keep(added(curtain));
  beamMat.side = THREE.DoubleSide;
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.renderOrder = 5;
  beam.position.z = 0.06;
  onRig.add(beam);

  const shaft = keep(
    drawn(8, 128, (g) => {
      const down = g.createLinearGradient(0, 0, 0, 128);
      for (const [k, a] of [[0, 0.75], [0.3, 0.42], [0.8, 0.14], [1, 0]]) down.addColorStop(k, `rgba(255,255,255,${a})`);
      g.fillStyle = down;
      g.fillRect(0, 0, 8, 128);
    }),
  );
  const lampGeo = keep(new THREE.ConeGeometry(size * 0.86, 3.2, 48, 1, true));
  lampGeo.translate(0, 1.6, 0);
  const lampMat = keep(added(shaft));
  lampMat.side = THREE.DoubleSide;
  // light has no edge: the cone fades where it turns away from the eye
  lampMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOut;\nvarying vec3 vEye;").replace("#include <project_vertex>", "#include <project_vertex>\nvOut = normalMatrix * normal;\nvEye = -mvPosition.xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vOut;\nvarying vec3 vEye;")
      .replace("#include <opaque_fragment>", "float turned = abs(dot(normalize(vOut), normalize(vEye)));\ndiffuseColor.a *= turned * turned;\n#include <opaque_fragment>");
  };
  const lamp = new THREE.Mesh(lampGeo, lampMat);
  lamp.renderOrder = 5;
  world.add(lamp);

  const ground = (map: THREE.Texture, order: number) => {
    const g = keep(new THREE.PlaneGeometry(1, 1));
    g.rotateX(-Math.PI / 2);
    const o = new THREE.Mesh(g, keep(added(map)));
    o.renderOrder = order;
    world.add(o);
    return o;
  };
  const pool = ground(keep(spot([[0, "rgba(255,255,255,0.8)"], [0.35, "rgba(255,255,255,0.34)"], [1, "rgba(255,255,255,0)"]], 256)), -8);
  pool.position.y = -0.2;
  pool.scale.setScalar(6.4);
  const ripple = ground(keep(spot([[0, "rgba(255,255,255,0)"], [0.8, "rgba(255,255,255,0)"], [0.93, "rgba(255,255,255,0.95)"], [1, "rgba(255,255,255,0)"]], 256)), -7);
  ripple.position.y = -0.12;

  /* ---------- paper in the air ---------- */
  const paper = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(1, 1)), keep(picture({ side: THREE.DoubleSide })), PAPER);
  paper.frustumCulled = false;
  paper.renderOrder = 10;
  paper.setColorAt(0, color.set("#ffffff"));
  world.add(paper);
  type Bit = { p: THREE.Vector3; v: THREE.Vector3; r: number; w: number; f: number; s: number; life: number; c: THREE.Color };
  const bits: Bit[] = [];
  const tints = [...guests.map((g) => g.color), "#fff4cf", "#ffd070"].map((c) => new THREE.Color(c));
  const toss = (count: number, make: (k: number) => [number, number, number, number, number, number]) => {
    for (let k = 0; k < count && bits.length < PAPER; k++) {
      const [x, y, z, vx, vy, vz] = make(k / count);
      bits.push({ p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(vx, vy, vz), r: Math.random() * 6, w: (Math.random() - 0.5) * 14, f: 4 + Math.random() * 6, s: 0.03 + Math.random() * 0.03, life: 4.5, c: tints[Math.floor(Math.random() * tints.length)] });
    }
  };
  let was = show.moment.t;
  const passed = (t: number, now: number) => was < t && now >= t && now - t < 0.6;
  const lift = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const euler = new THREE.Euler();

  return {
    draw(look, dt) {
      const m = show.moment;
      const t = m.t;
      if (!people.length && cast.figures) wear(cast.figures);
      const next = cold.shift();
      if (next) kit.warm(next);

      /* the wheel, on its back */
      rig.rotation.x = (-90 * m.tip + m.rock) * DEG;
      rig.updateMatrixWorld();
      // (a lamp's edge going over it as it falls would look like a cut)
      face.clearcoatRoughness = gloss + 0.45 * Math.min(1, m.tip * 4);
      flap.visible = m.flap > 0.01;
      flap.scale.setScalar(Math.max(0.001, m.flap));

      /* the eye: from where the game has it, over the stage, or face to face with somebody */
      const { W, H, px, py, pr } = kit.size();
      const e = m.eye;
      const k = e.k;
      const far = (H / 2 / Math.tan((FOV * DEG) / 2)) * (OUTER / pr);
      const off = far ** (1 - k) * e.far ** k;
      const down = e.high * k * DEG + look.swayY * 0.012;
      const side = look.swayX * 0.03;
      at.set(0, e.y * k, e.z * k);
      eye.position.set(at.x + off * Math.sin(side) * Math.cos(down), at.y + off * Math.sin(down), at.z + off * Math.cos(side) * Math.cos(down));
      eye.lookAt(at);
      eye.fov = (2 * Math.atan((OUTER * (H / 2)) / (pr * (1 + (e.size - 1) * k) * off))) / DEG;
      eye.setViewOffset(W, H, W / 2 - px, H / 2 - (py + e.down * k * pr), W, H);
      eye.updateMatrixWorld();
      // up, as the eye sees it: over somebody's head
      lift.set(0, 1, 0).applyQuaternion(eye.quaternion);
      // the light and the lamps behind stay behind
      back.quaternion.copy(eye.quaternion);
      back.position.copy(at);
      back.translateZ(-2.4 * k);

      /* 骰子团子 stands in the middle */
      const host = hosts[0];
      v3.set(0, -0.152 * (1 - m.tip), 0.32 + (0.13 - 0.32) * m.tip);
      host.position.copy(rig.localToWorld(v3));
      host.quaternion.copy(eye.quaternion);
      host.rotateZ(look.lean);
      const hs = 1 + (0.56 - 1) * m.tip;
      host.scale.set(hs * (1 + look.squash * 0.5), hs * (1 - look.squash), 1);

      /* everybody, and what they stand on */
      let c = 0;
      for (let i = 0; i < n; i++) {
        const a = (m.turned + plan.mid[i]) * DEG;
        const born = m.born[i];
        const x = STAND * Math.sin(a);
        const y = STAND * Math.cos(a);
        const up = m.level[i] * high;
        scale.setScalar(Math.max(0.001, wide * 1.22 * Math.min(1, born)));
        bases.setMatrixAt(i, m4.compose(v3.set(x, y, FLOOR), flat, scale));
        for (let j = 0; j < plan.stack[i]; j++, c++) {
          // the ones still to come are under the floor
          const z = up - (plan.stack[i] - j) * high;
          const there = z > -high * 0.98 && born > 0.5;
          scale.set(there ? wide : 0.0001, there ? wide : 0.0001, there ? high * 0.94 : 0.0001);
          discs.setMatrixAt(c, m4.compose(v3.set(x, y, FLOOR + z), flat, scale));
          scale.setScalar(there ? wide : 0.0001);
          bands.setMatrixAt(c, m4.compose(v3.set(x, y, FLOOR + z + high * 0.47), flat, scale));
        }
        const foot = rig.localToWorld(v3.set(x, y, FLOOR + up)).clone();
        const lit = m.spot?.i === i ? m.spot.k : 0;
        // a jump as they come out, a hop when it is their moment
        const jump = born > 0 && born < 1.4 ? Math.max(0, Math.sin(Math.min(1, (t - plan.pop[i]) / 0.42) * Math.PI)) * 0.26 : 0;
        const hop = lit * Math.abs(Math.sin(t * 5.2)) * 0.05;
        const tread = m.level[i] % 1;
        const squash = tread > 0.02 && tread < 0.98 ? 0.07 * Math.sin(tread * Math.PI) : 0.012 * Math.sin(t * 2.6 + i * 1.7);
        const p = people[i];
        // (whoever stands at the back is a little in the dark)
        const near = foot.z / STAND;
        if (p) {
          p.visible = born > 0.01;
          p.geometry = poses[DOING.indexOf(m.doing[i])];
          p.position.set(foot.x, foot.y + jump + hop - 0.012, foot.z);
          p.quaternion.copy(eye.quaternion);
          const s = (size / BOX) * Math.max(0.001, born) * (1 + 0.05 * lit);
          p.scale.set(s * (1 + squash), s * (1 - squash), 1);
          p.material.color.setScalar(m.spot && !lit ? 1 - 0.45 * m.spot.k : 0.86 + 0.14 * Math.min(1, near + 1));
          const crown = crowns.get(i);
          if (crown) {
            crown.visible = m.crown[i] > 0;
            crown.position.copy(p.position);
            crown.position.y += (1 - m.crown[i] ** 2) * 0.9;
            crown.position.addScaledVector(eye.position.clone().sub(p.position).normalize(), 0.012);
            crown.quaternion.copy(eye.quaternion);
            crown.scale.copy(p.scale);
          }
        }
        // (over the tallest hat; under the words, up close)
        const num = numbers[i];
        const big = n > 9 ? 0.17 : 0.2;
        const knock = 1 + 0.5 * Math.max(0, 1 - Math.abs(((m.level[i] + 0.35) % 1) - 0.5) * 6) * (t < plan.top ? 1 : 0);
        write(num, m.count[i]);
        num.material.opacity = m.shown[i] * Math.min(1, 0.6 + 0.4 * (near + 1));
        num.visible = num.material.opacity > 0.01 && plan.max > 0;
        num.position.set(foot.x, foot.y + jump + hop, foot.z).addScaledVector(lift, size * 0.93 + big * 0.42 + (crowns.has(i) ? 0.08 * m.crown[i] : 0));
        num.quaternion.copy(eye.quaternion);
        num.scale.setScalar(big * knock);
        const plate = plates[i];
        const front = Math.max(0, Math.min(1, (near - (n > 7 ? 0.35 : -0.35)) * 3.2));
        plate.material.opacity = m.says * front * (m.spot && !lit ? 1 - m.spot.k : 1);
        plate.visible = plate.material.opacity > 0.01;
        // (it stands on the floor right in front of them and leans back like a sign on a desk)
        const tall = Math.min(0.115, size * 0.26);
        rig.localToWorld(v3.set(x, y, FLOOR));
        ahead.set(eye.position.x - v3.x, 0, eye.position.z - v3.z).normalize();
        plate.position.copy(v3).addScaledVector(ahead, wide * 1.08 + (tall / 2) * Math.sin(down));
        plate.position.y += (tall / 2) * Math.cos(down) + 0.015;
        plate.quaternion.copy(eye.quaternion);
        plate.scale.setScalar(tall);
        if (lit) lamp.position.set(foot.x, foot.y - 0.05, foot.z);
      }
      for (const o of [discs, bands, bases]) o.instanceMatrix.needsUpdate = true;
      discs.visible = bands.visible = total > 0 && t > plan.boom;
      bases.visible = t > plan.boom;

      /* light */
      const glow = look.glow;
      beamMat.color.set(m.spot ? guests[m.spot.i].color : "#ffd9b0").lerp(color.set("#ff7ab8"), m.spot ? 0 : 0.35).multiplyScalar(m.beam);
      beam.visible = m.beam > 0.01;
      beam.scale.z = 0.7 + 0.8 * Math.min(1.2, m.beam);
      lamp.visible = !!m.spot;
      lampMat.color.set("#fff3dc").multiplyScalar(0.62 * (m.spot?.k ?? 0));
      const lampPool = pool.material as THREE.MeshBasicMaterial;
      lampPool.color.set("#8c6bff").multiplyScalar(m.tip * (0.25 + 0.5 * glow));
      pool.visible = m.tip > 0.5;
      ripple.visible = m.wave >= 0;
      if (ripple.visible) {
        ripple.scale.setScalar(2.4 + 6 * m.wave);
        (ripple.material as THREE.MeshBasicMaterial).color.set("#ffd9a0").multiplyScalar(0.9 * (1 - m.wave) ** 1.5);
      }

      /* paper: from the rim as it lands, from above for whoever is crowned */
      if (!show.still) {
        if (passed(plan.boom, t))
          toss(60, (q) => {
            const a = q * 2 * Math.PI;
            const v = 0.7 + Math.random() * 0.9;
            return [1.12 * Math.sin(a), 0.1, 1.12 * Math.cos(a), Math.sin(a) * v * 0.6, 1.9 + Math.random() * 1.6, Math.cos(a) * v * 0.6];
          });
        if (plan.stops.some((s) => s.key === "chosen" && passed(s.at, t))) toss(PAPER, () => [(Math.random() - 0.5) * 2.4, 2 + Math.random() * 1.6, STAND + (Math.random() - 0.6) * 1.4, (Math.random() - 0.5) * 0.4, -0.2 - Math.random() * 0.6, (Math.random() - 0.5) * 0.4]);
      }
      was = t;
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i];
        b.life -= dt;
        b.v.y = Math.max(-0.75, b.v.y - 3.2 * dt);
        b.v.x *= 1 - 0.8 * dt;
        b.v.z *= 1 - 0.8 * dt;
        b.r += b.w * dt;
        b.p.addScaledVector(b.v, dt);
        b.p.x += Math.sin(b.r * 0.7) * 0.16 * dt;
        if (b.life <= 0 || b.p.y < -0.6) bits.splice(i, 1);
      }
      paper.count = bits.length;
      paper.visible = bits.length > 0;
      bits.forEach((b, i) => {
        const q = flatQ.setFromEuler(euler.set(b.r, b.r * 0.6, b.r * 1.2));
        const s = b.s * Math.min(1, b.life * 2);
        paper.setMatrixAt(i, m4.compose(b.p, q, scale.set(s, s * 0.6, 1)));
        paper.setColorAt(i, b.c);
      });
      if (paper.visible) {
        paper.instanceMatrix.needsUpdate = true;
        if (paper.instanceColor) paper.instanceColor.needsUpdate = true;
      }
    },
    dispose() {
      world.removeFromParent();
      onRig.removeFromParent();
      for (const o of [discs, bands, bases, paper]) o.dispose();
      for (const x of mine) x.dispose();
      rig.rotation.x = 0;
      face.clearcoatRoughness = gloss;
      flap.visible = true;
      flap.scale.setScalar(1);
      back.quaternion.identity();
      back.position.set(0, 0, 0);
      eye.fov = FOV;
      eye.updateProjectionMatrix();
    },
  };
}
const flatQ = new THREE.Quaternion();
