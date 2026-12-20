// One skeleton for one figure. A traveler's model comes as six skinned parts (body, eyes, eyebrows,
// hair, clothes, shoes), and its file gives each part a skin of its own: the same 52 joints, listed
// six times. three.js makes a skeleton per skin, and a clone makes one per part, so a figure worked
// out its 52 bones six times a frame and sent six bone textures to the graphics card (24 a frame with
// four teams, measured). Parts that hang on the very same bones can share one.
//
// The six skins are not the same numbers: each part's vertices are packed to its own box
// (KHR_mesh_quantization), and the unpacking, a scale and a shift, is folded into that skin's rest
// pose. So a part's rest pose is the first part's times one matrix, the same for every joint
// (measured: to 2e-7). That one matrix moves into the part's own bind matrix, and the skeleton is free
// to be shared.
import { Matrix4, type Bone, type Object3D, type Skeleton, type SkinnedMesh } from "three";

/** Whether two skeletons stand on the very same bones, in the same order. */
function sameBones(a: Bone[], b: Bone[]): boolean {
  if (a.length !== b.length || !a.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/**
 * The one matrix `d` with `theirs[i] = ours[i] * d` for every joint, or null when there is none
 * (within `eps`, element by element): what a part's rest pose has on top of the shared one.
 */
export function restOffset(ours: Matrix4[], theirs: Matrix4[], eps = 1e-4): Matrix4 | null {
  if (ours.length !== theirs.length || !ours.length) return null;
  const d = new Matrix4().copy(ours[0]!).invert().multiply(theirs[0]!);
  const di = new Matrix4();
  for (let i = 1; i < ours.length; i++) {
    di.copy(ours[i]!).invert().multiply(theirs[i]!);
    for (let k = 0; k < 16; k++) if (Math.abs(di.elements[k]! - d.elements[k]!) > eps) return null;
  }
  return d;
}

/**
 * Give the skinned parts under `root` one skeleton between them wherever they hang on the same bones
 * and their rest poses differ by one matrix at most. That matrix goes into the part's bind matrix, so
 * every vertex lands where it did. Returns how many skeletons went (each one a set of bone matrices
 * worked out, and a texture sent, every frame).
 */
export function shareSkeletons(root: Object3D, eps = 1e-4): number {
  const kept: Skeleton[] = [];
  const moved = new Map<Skeleton, { to: Skeleton; by: Matrix4 } | null>();
  let dropped = 0;
  root.traverse((o) => {
    const mesh = o as SkinnedMesh;
    if (!mesh.isSkinnedMesh || !mesh.skeleton) return;
    const own = mesh.skeleton;
    if (kept.includes(own)) return;
    let where = moved.get(own);
    if (where === undefined) {
      where = null;
      for (const s of kept) {
        if (!sameBones(s.bones, own.bones)) continue;
        const by = restOffset(s.boneInverses, own.boneInverses, eps);
        if (by) {
          where = { to: s, by };
          break;
        }
      }
      moved.set(own, where);
      if (where) {
        own.dispose();
        dropped++;
      } else kept.push(own);
    }
    if (!where) return;
    // (the vertex goes through the bind matrix first, then the bones: the part's own offset comes
    // between the two. What brings it back, the inverse, is the mesh's own and stays as it is.)
    const back = mesh.bindMatrixInverse.clone();
    mesh.bind(where.to, where.by.clone().multiply(mesh.bindMatrix));
    mesh.bindMatrixInverse.copy(back);
  });
  return dropped;
}
