import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, textureCompress, quantize, meshopt, resample, reorder } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'fs';
await MeshoptSimplifier.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const [inp, out, mode] = process.argv.slice(2);
const doc = await io.read(inp);
const tris = () => doc.getRoot().listMeshes().reduce((n, m) => n + m.listPrimitives().reduce((k, p) => k + (p.getIndices()?.getCount() ?? 0) / 3, 0), 0);
const before = tris();
if (mode === 'anim') {
  await doc.transform(resample({ tolerance: 0.0005 }), dedup(), prune({ keepLeaves: true }));
} else {
  await doc.transform(dedup(), prune(), weld());
  // per mesh: how much to keep
  const keep = (name) => /^body/.test(name) ? 0.34 : /hair/.test(name) ? 0.5 : /eyes/.test(name) ? 0.4 : /eyebrow/.test(name) ? 1 : /shoes/.test(name) ? 0.3 : /clothes/.test(name) ? 0.4 : 1;
  const nameOf = new Map();
  for (const n of doc.getRoot().listNodes()) if (n.getMesh()) { nameOf.set(n.getMesh(), n.getName()); n.getMesh().setName(n.getName()); }
  const { simplifyPrimitive } = await import('@gltf-transform/functions');
  for (const mesh of doc.getRoot().listMeshes()) {
    const r = keep(nameOf.get(mesh) ?? mesh.getName());
    if (r >= 1) continue;
    for (const prim of mesh.listPrimitives()) simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: r, error: 0.02, lockBorder: false });
  }
  // textures: normals small, the rest 512 (hair and eyes smaller)
  const tex = doc.getRoot().listTextures();
  const role = new Map();
  for (const m of doc.getRoot().listMaterials()) {
    const n = m.getName();
    if (m.getNormalTexture()) role.set(m.getNormalTexture(), 'normal');
    if (m.getBaseColorTexture()) role.set(m.getBaseColorTexture(), m.getAlphaMode() !== 'OPAQUE' ? 'alpha' : 'color');
  }
  for (const t of tex) {
    const r = role.get(t) ?? 'color';
    const size = r === 'normal' ? 256 : r === 'alpha' ? 256 : 512;
    t.setName(r + '-' + (t.getName() || ''));
    t.getExtras && t.setExtras({ role: r, size });
  }
  await doc.transform(
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [256, 256], quality: 82, slots: /^(normalTexture)$/ }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [256, 256], quality: 72, pattern: /^alpha/ }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 80, slots: /^(baseColorTexture)$/ }),
  );
  await doc.transform(prune(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeWeight: 8 }));
}
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(out, doc);
const sz = fs.statSync(out).size;
console.log(inp.split('/').pop(), 'tris', before, '->', tris(), 'bytes', fs.statSync(inp).size, '->', sz);
