// A figure's skinned parts share one skeleton where they hang on the same bones (world3d/skeletons.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { Bone, BufferAttribute, BufferGeometry, Group, Matrix4, MeshBasicMaterial, Skeleton, SkinnedMesh, Vector3 } from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { restOffset, shareSkeletons } from "../src/client/world3d/skeletons";

/** One vertex, hung half on the second bone and half on the third. */
function oneVertex(at: [number, number, number]) {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute("skinIndex", new BufferAttribute(new Uint16Array([1, 2, 0, 0]), 4));
  g.setAttribute("skinWeight", new BufferAttribute(new Float32Array([0.5, 0.5, 0, 0]), 4));
  return g;
}

/**
 * A figure as its model file gives it: one chain of three bones, and `parts` skinned meshes with a
 * skeleton each. `packed(i)` is what part i's vertices were packed with (a scale and a shift): the
 * file folds its undoing into that part's rest pose, and the vertex is stored packed.
 */
function figure(parts: number, packed: (i: number) => Matrix4 = () => new Matrix4(), twist?: (i: number) => boolean) {
  const root = new Group();
  const bones = [new Bone(), new Bone(), new Bone()];
  bones[0]!.add(bones[1]!);
  bones[1]!.add(bones[2]!);
  bones[1]!.position.y = 1;
  bones[2]!.position.y = 1;
  root.add(bones[0]!);
  root.updateMatrixWorld(true);
  const rest = bones.map((b) => new Matrix4().copy(b.matrixWorld).invert());
  const meshes: SkinnedMesh[] = [];
  for (let i = 0; i < parts; i++) {
    const unpack = packed(i);
    const stored = new Vector3(0.3, 1.4, 0.2).applyMatrix4(unpack.clone().invert());
    const m = new SkinnedMesh(oneVertex([stored.x, stored.y, stored.z]), new MeshBasicMaterial());
    const inverses = rest.map((r) => r.clone().multiply(unpack));
    // (a part whose rest pose is really another: one joint bent, not the whole of it shifted)
    if (twist?.(i)) inverses[2] = inverses[2]!.clone().multiply(new Matrix4().makeRotationZ(0.3));
    root.add(m);
    m.bind(new Skeleton(bones, inverses), new Matrix4());
    meshes.push(m);
  }
  return { root, bones, meshes };
}

/** Where each part's vertex is, with the figure posed. */
function posed(f: { root: Group; bones: Bone[]; meshes: SkinnedMesh[] }) {
  f.bones[1]!.rotation.z = 0.7;
  f.bones[2]!.rotation.x = -0.4;
  f.root.position.set(2, 0, -1);
  f.root.updateMatrixWorld(true);
  return f.meshes.map((m) => m.getVertexPosition(0, new Vector3()).toArray());
}
const close = (a: number[][], b: number[][]) => a.forEach((p, i) => p.forEach((x, k) => assert.ok(Math.abs(x - b[i]![k]!) < 1e-5, `part ${i}: ${p} is not ${b[i]}`)));

const boxes = (i: number) => new Matrix4().makeScale(0.1 + i * 0.3, 0.1 + i * 0.3, 0.1 + i * 0.3).setPosition(i * 0.5, -i, 0.1 * i);

test("同一副骨头的六块合用一副骨架；各块打包用的缩放和平移挪进它自己的绑定矩阵，摆了姿势以后每个顶点还在原来的地方", () => {
  const before = posed(figure(6, boxes));
  const f = figure(6, boxes);
  assert.equal(new Set(f.meshes.map((m) => m.skeleton)).size, 6);
  assert.equal(shareSkeletons(f.root), 5);
  assert.equal(new Set(f.meshes.map((m) => m.skeleton)).size, 1);
  close(posed(f), before);
  // (every part was the same point of the figure to begin with)
  close(before, before.map(() => before[0]!));
  // (again: nothing left to share)
  assert.equal(shareSkeletons(f.root), 0);
});

test("站姿真的不一样的那一块（有个关节弯着）留着自己的骨架；两个人各用各的骨头，不混", () => {
  const f = figure(4, boxes, (i) => i === 2);
  const before = posed(figure(4, boxes, (i) => i === 2));
  assert.equal(shareSkeletons(f.root), 2);
  assert.equal(f.meshes[0]!.skeleton, f.meshes[1]!.skeleton);
  assert.equal(f.meshes[0]!.skeleton, f.meshes[3]!.skeleton);
  assert.notEqual(f.meshes[2]!.skeleton, f.meshes[0]!.skeleton);
  close(posed(f), before);

  const a = figure(2, boxes);
  const b = figure(2, boxes);
  const both = new Group();
  both.add(a.root, b.root);
  assert.equal(shareSkeletons(both), 2);
  assert.equal(a.meshes[0]!.skeleton, a.meshes[1]!.skeleton);
  assert.equal(b.meshes[0]!.skeleton, b.meshes[1]!.skeleton);
  assert.notEqual(a.meshes[0]!.skeleton, b.meshes[0]!.skeleton);
});

test("克隆出来的人（每块各带一副骨架）也合成一副，用的是克隆出来的骨头；先合再克隆、先克隆再合，顶点都对", () => {
  const before = posed(figure(6, boxes));
  // shared first, then cloned
  const first = figure(6, boxes);
  shareSkeletons(first.root);
  const second = cloneSkinned(first.root) as Group;
  const parts = (root: Group) => {
    const out: SkinnedMesh[] = [];
    const bones: Bone[] = [];
    root.traverse((o) => {
      if ((o as SkinnedMesh).isSkinnedMesh) out.push(o as SkinnedMesh);
      else if ((o as Bone).isBone) bones.push(o as Bone);
    });
    return { root, meshes: out, bones };
  };
  const two = parts(second);
  assert.equal(new Set(two.meshes.map((m) => m.skeleton)).size, 6);
  assert.equal(shareSkeletons(second), 5);
  assert.equal(new Set(two.meshes.map((m) => m.skeleton)).size, 1);
  assert.notEqual(two.meshes[0]!.skeleton, first.meshes[0]!.skeleton);
  for (const bone of two.meshes[0]!.skeleton.bones) assert.ok(!first.bones.includes(bone));
  close(posed(two), before);
  // cloned first, then shared
  const third = parts(cloneSkinned(figure(6, boxes).root) as Group);
  assert.equal(shareSkeletons(third.root), 5);
  close(posed(third), before);
});

test("两套站姿之间差的那一个矩阵：有就给出来，关节数不一样或者差得不一致就没有", () => {
  const rest = [new Matrix4().makeTranslation(0, -1, 0), new Matrix4().makeTranslation(0, -2, 0)];
  const d = new Matrix4().makeScale(2, 2, 2).setPosition(1, 0, 0);
  const got = restOffset(rest, rest.map((r) => r.clone().multiply(d)));
  assert.ok(got);
  got.elements.forEach((x, k) => assert.ok(Math.abs(x - d.elements[k]!) < 1e-9));
  assert.equal(restOffset(rest, [rest[0]!.clone().multiply(d), rest[1]!.clone()]), null);
  assert.equal(restOffset(rest, [rest[0]!]), null);
  assert.equal(restOffset([], []), null);
});
