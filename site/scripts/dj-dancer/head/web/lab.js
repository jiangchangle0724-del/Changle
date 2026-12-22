// The head as the TV would draw it (three.js, the page's own version), any side, any face.
import * as T from "three";
import { skinMaterial, eyeMaterial, lashMaterial, hairMaterial } from "./mat.js";
const W = +(new URLSearchParams(location.search).get("w") || 900), H = +(new URLSearchParams(location.search).get("h") || 1200);
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
r.setPixelRatio(1); r.setSize(W, H); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
document.body.appendChild(r.domElement);
const S = new T.Scene(); S.background = new T.Color(0x23262b);
const cam = new T.PerspectiveCamera(20, W / H, 1, 500);
const head = new T.Group(); S.add(head);
const meta = await (await fetch("head.json?" + Math.random())).json(), bin = await (await fetch("head.bin?" + Math.random())).arrayBuffer();
const arr = (m) => m.type === "f" ? new Float32Array(bin, m.off, m.n) : new Uint32Array(bin, m.off, m.n);
const tex = async (u, srgb = true) => { const t = await new T.TextureLoader().loadAsync(u + "?" + Math.random()); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 16; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t; };
function geo(m) {
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(arr(m.pos), 3)); g.setAttribute("normal", new T.BufferAttribute(arr(m.nor), 3)); g.setAttribute("uv", new T.BufferAttribute(arr(m.uv), 2)); g.setIndex(new T.BufferAttribute(arr(m.idx), 1)); if (m.col) g.setAttribute("color", new T.BufferAttribute(arr(m.col), 3)); if (m.ho) g.setAttribute("ho", new T.BufferAttribute(arr(m.ho), 1));
  const names = Object.keys(m.morph || {}); if (names.length) { g.morphAttributes.position = names.map((n) => new T.BufferAttribute(arr(m.morph[n].p), 3)); g.morphAttributes.normal = names.map((n) => new T.BufferAttribute(arr(m.morph[n].n), 3)); g.morphTargetsRelative = true; } g.userData.names = names; return g;
}
const parts = {};
function add(name, mat, o = {}) { const m = new T.Mesh(geo(meta[name]), mat); m.frustumCulled = false; m.castShadow = o.cast ?? true; m.receiveShadow = o.receive ?? true; if (o.order) m.renderOrder = o.order; head.add(m); parts[name] = m; return m; }
// the room she's lit by: big soft panels, seen in her eyes and on her skin
function room(kind) {
  const s = new T.Scene(); const box = (c, i, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  const amb = kind === "stage" ? 0x150f22 : 0x6a6a6e; s.add(new T.Mesh(new T.SphereGeometry(50, 32, 16), new T.MeshBasicMaterial({ color: amb, side: T.BackSide })));
  if (kind === "stage") { box(0xffe9d6, 9, 7, 7, 3, 9, 9); box(0xff3fb0, 7, 5, 12, -14, 3, -5); box(0x5a5cff, 7, 5, 12, 14, 3, -6); box(0xffd9c0, 1.2, 16, 4, 0, -8, 9); }
  else { box(0xffffff, 6.5, 9, 9, -8, 8, 11); box(0xfff4ea, 2.2, 8, 10, 12, 3, 9); box(0xffffff, 3.2, 14, 3, 0, 14, -4); box(0xffffff, 3, 3, 12, 14, 4, -9); box(0xf3ece6, 1, 16, 5, 0, -11, 8); }
  const p = new T.PMREMGenerator(r); const t = p.fromScene(s, 0.02).texture; p.dispose(); return t;
}
const envs = { studio: room("studio"), stage: room("stage") };
const face = await tex("../tex_face.png"), back = await tex("../tex_back.png"), eye = await tex("eye.png"), lash = await tex("lash.png");
const extra = await tex("../tex_mask.png", false).catch(() => null), nrm = await tex("../tex_nrm.png", false).catch(() => null);
const smileT = await tex("../tex_smile.png", false).catch(() => null);
const skin = skinMaterial({ map: face, mask: extra, normalMap: nrm, smile: smileT }), skinB = skinMaterial({ map: back, mask: null, normalMap: null });
add("face", skin); add("back", skinB);
add("teeth", new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .24, specularIntensity: .8, side: T.DoubleSide }));
// her eyes: a ball and the cornea's bulge
const eyes = {};
{ const R = meta.eye.r, seg = 72, ring = 64, P = [], N = [], U = [], I = [];
  const bul = (a) => R * (1 + .115 * Math.exp(-Math.pow(a / 19, 2.6)));
  for (let i = 0; i <= ring; i++) { const a = (i / ring) * 100; const q = a * Math.PI / 180, b = bul(a), db = (bul(a + .05) - bul(Math.max(a - .05, 0))) / ((a < .05 ? .05 + a : .1) * Math.PI / 180);
    for (let j = 0; j <= seg; j++) { const p = j / seg * 2 * Math.PI; P.push(b * Math.sin(q) * Math.cos(p), b * Math.sin(q) * Math.sin(p), b * Math.cos(q)); const nr = b * Math.sin(q) - db * Math.cos(q), nz = b * Math.cos(q) + db * Math.sin(q), l = Math.hypot(nr, nz); N.push(nr / l * Math.cos(p), nr / l * Math.sin(p), nz / l); U.push(.5 + .5 * a / 80 * Math.cos(p), .5 + .5 * a / 80 * Math.sin(p)); } }
  for (let i = 0; i < ring; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(U, 2)); g.setIndex(I);
  for (const s of "LR") { const m = new T.Mesh(g, eyeMaterial({ map: eye })); m.position.fromArray(meta.eye[s]); m.receiveShadow = true; head.add(m); eyes[s] = m; } }
add("tear", new T.MeshPhysicalMaterial({ color: 0x000000, transparent: true, opacity: .0, roughness: .04, metalness: 0, specularIntensity: 1, depthWrite: false, blending: T.AdditiveBlending }), { cast: false, order: 3 });
add("occ", new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: .85 } }, vertexShader: "#include <common>\n#include <morphtarget_pars_vertex>\nvarying vec2 u;void main(){u=uv;\n#include <begin_vertex>\n#include <morphinstance_vertex>\n#include <morphtarget_vertex>\ngl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);}", fragmentShader: "varying vec2 u;uniform float k;void main(){float t=u.y;float a=pow(smoothstep(.30,1.,t),1.35)*.92+smoothstep(.22,0.,t)*.34;float s=min(u.x,1.-u.x);a=max(a,smoothstep(.24,.0,s)*.62);gl_FragColor=vec4(vec3(.10,.045,.04),a*k);}" }), { cast: false, receive: false, order: 2 });
add("lash", lashMaterial({ map: lash }), { cast: false, order: 5 });
// hair, if it's there
let hair = null; try { const q = await fetch("hair.json?" + Math.random()); if (q.ok) { const hm = await q.json(), hb = await (await fetch("hair.bin?" + Math.random())).arrayBuffer(); const A = (m) => m.type === "f" ? new Float32Array(hb, m.off, m.n) : new Uint32Array(hb, m.off, m.n); const g = new T.BufferGeometry(); for (const [k, n] of [["position", 3], ["normal", 3], ["uv", 2], ["tangent", 3], ["info", 4]]) g.setAttribute(k === "tangent" ? "htan" : k, new T.BufferAttribute(A(hm[k]), n)); g.setIndex(new T.BufferAttribute(A(hm.idx), 1)); const ht = await tex("hair.png", false); hair = new T.Group(); for (const pass of [0, 1]) { const m = new T.Mesh(g, hairMaterial({ map: ht, pass })); m.frustumCulled = false; m.castShadow = pass === 0; m.receiveShadow = true; m.renderOrder = 6 + pass; if (pass === 0) m.customDepthMaterial = hairMaterial.depth({ map: ht }); hair.add(m); } head.add(hair); } } catch (e) { console.log("no hair", e.message); }
// lights
const key = new T.DirectionalLight(0xffffff, 1), fill = new T.DirectionalLight(0xffffff, 1), rimA = new T.DirectionalLight(0xffffff, 1), rimB = new T.DirectionalLight(0xffffff, 1), hemi = new T.HemisphereLight(0xffffff, 0x554444, 1);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 10, far: 140 }); key.shadow.bias = -.0006; key.shadow.normalBias = .06; key.shadow.radius = 5; key.shadow.intensity = .8;
S.add(key, key.target, fill, rimA, rimB, hemi);
// a backdrop: light behind her, darker towards the edges
const grad = (a, b) => { const c = document.createElement("canvas"); c.width = 96; c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(48, 52, 4, 48, 60, 88); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 96, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
const BG = { studio: grad("#6a6e76", "#2a2c31"), stage: grad("#3a1c4e", "#0a0612") };
const LIGHT = {
  studio: () => { S.background = BG.studio; S.environment = envs.studio; S.environmentIntensity = .62; key.color.set(0xfffaf4); key.intensity = 1.75; key.position.set(-22, 34, 55); fill.color.set(0xfff2ea); fill.intensity = .45; fill.position.set(40, 8, 45); rimA.color.set(0xffffff); rimA.intensity = 1.1; rimA.position.set(35, 25, -40); rimB.intensity = .5; rimB.color.set(0xffffff); rimB.position.set(-40, 20, -40); hemi.intensity = .35; hemi.color.set(0xffffff); hemi.groundColor.set(0xb08d80); },
  stage: () => { S.background = BG.stage; S.environment = envs.stage; S.environmentIntensity = .55; key.color.set(0xfff0e2); key.intensity = 1.9; key.position.set(12, 40, 50); fill.color.set(0xffe4ee); fill.intensity = .5; fill.position.set(-30, 5, 45); rimA.color.set(0xff3aa8); rimA.intensity = 3.2; rimA.position.set(-38, 18, -26); rimB.color.set(0x5a66ff); rimB.intensity = 3.2; rimB.position.set(38, 18, -30); hemi.intensity = .55; hemi.color.set(0xfff0f4); hemi.groundColor.set(0x3a2440); },
};
const setMorph = (f = {}) => { for (const m of Object.values(parts)) { const n = m.geometry.userData.names; if (!n?.length) continue; for (let i = 0; i < n.length; i++) m.morphTargetInfluences[i] = f[n[i]] ?? 0; } };
window.shoot = (o = {}) => {
  LIGHT[o.light || "studio"](); if (o.bg !== undefined) S.background = new T.Color(o.bg); setMorph(o.face); if (skin.userData.smile) skin.userData.smile.value = o.face?.smile ?? 0; if (hair) hair.visible = o.hair !== false; for (const q of [skin, skinB]) if (q.userData.hairOn) q.userData.hairOn.value = hair && hair.visible ? 1 : 0; for (const k in parts) parts[k].visible = !(o.hide || []).includes(k); for (const s of "LR") eyes[s].visible = !(o.hide || []).includes("eyes");
  const yaw = (o.yaw || 0) * Math.PI / 180, pit = (o.pitch || 0) * Math.PI / 180; head.rotation.set(pit, yaw, 0);
  const cm = o.cm || 34, at = new T.Vector3(...(o.at || [0, -2, 0])); cam.fov = 2 * Math.atan(cm / 2 / (o.dist || 95)) * 180 / Math.PI; cam.position.set(at.x, at.y, at.z + (o.dist || 95)); cam.lookAt(at); cam.updateProjectionMatrix();
  // she looks into the lens (or where she's told), her eyes turning in her head
  head.updateMatrixWorld(true); const look = o.look ? new T.Vector3(...o.look) : cam.position.clone(); for (const s of "LR") { const e = eyes[s]; const p = head.worldToLocal(look.clone()).sub(e.position).normalize(); const y = Math.max(-.46, Math.min(.46, Math.atan2(p.x, p.z))), x = Math.max(-.4, Math.min(.4, -Math.asin(p.y))); e.rotation.set(x, y, 0, "YXZ"); }
  key.target.position.set(0, 0, 0); r.render(S, cam); return o.jpg ? r.domElement.toDataURL("image/jpeg", .94) : r.domElement.toDataURL("image/png");
};
window.info = () => ({ tris: r.info.render.triangles, calls: r.info.render.calls, prog: r.info.programs.length }); window.ready = true; document.title = "ready";
