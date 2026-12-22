"""Blender's part: a light, even mesh of quads over a clay shape (clay.py)."""
import bpy, numpy as np
import clay


def _object(v, t):
    me = bpy.data.meshes.new("m")
    me.from_pydata(v.tolist(), [], t.tolist())
    me.update()
    o = bpy.data.objects.new("m", me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.selected_objects: x.select_set(False)
    o.select_set(True)
    return o


def shape(f, lo, hi, faces, step=0.004, quads=True):
    """f's surface in about `faces` quads: points, normals, triangles"""
    v, t = clay.skin(f, lo, hi, step)
    done = False
    # (Blender's remeshing likes sizes near one, and wants a clean skin: as it is, then its own voxels')
    for clean in (False, True) if quads else (False,):
        o = _object(v * 100, t)
        if clean:
            o.data.remesh_voxel_size = step * 100 * 1.1
            bpy.ops.object.voxel_remesh()
        if not quads:
            break
        before = len(o.data.polygons)
        try:
            r = bpy.ops.object.quadriflow_remesh(mode="FACES", target_faces=int(faces), use_mesh_symmetry=False, use_preserve_sharp=False, use_preserve_boundary=False, smooth_normals=False, seed=0)
            # (it gives up quietly on a shape it can't walk round, and leaves it as it was)
            done = r == {"FINISHED"} and len(o.data.polygons) != before and faces * 0.4 < len(o.data.polygons) < faces * 3
        except RuntimeError:
            done = False
        if done or clean:
            break
        bpy.data.objects.remove(o)
    if not done:
        print("  (decimated)", flush=True)
        # (marching cubes' steps smoothed out first, so the decimation follows the shape, not the grid)
        v1 = np.array([p.co[:] for p in o.data.vertices]) / 100
        v1, _ = clay.settle(f, v1, 2)
        o.data.vertices.foreach_set("co", (v1 * 100).ravel()); o.data.update()
        d = o.modifiers.new("d", "DECIMATE"); d.ratio = min(1.0, faces * 2 / max(1, len(o.data.polygons)))
        bpy.ops.object.modifier_apply(modifier="d")
    me = o.data
    me.calc_loop_triangles()
    v = np.array([p.co[:] for p in me.vertices]) / 100
    t = np.array([q.vertices[:] for q in me.loop_triangles], dtype=np.int64)
    bpy.data.objects.remove(o)
    v, n = clay.settle(f, v)
    # (every triangle facing out)
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    face = np.cross(b - a, c - a)
    flip = np.einsum("ij,ij->i", face, n[t].mean(1)) < 0
    t[flip] = t[flip][:, ::-1]
    keep = np.linalg.norm(face, axis=1) > 1e-12
    return v, n, t[keep]


def surface(fn, nu, nv, wrap=True):
    """a surface given point by point: fn(u, v) for u round (0 to 1) and v along: points, normals, triangles"""
    us = np.arange(nu) / nu if wrap else np.linspace(0, 1, nu)
    vs = np.linspace(0, 1, nv)
    U, W = np.meshgrid(us, vs, indexing="ij")
    P = fn(U.ravel(), W.ravel())
    e = 1e-4
    du = fn(U.ravel() + e, W.ravel()) - fn(U.ravel() - e, W.ravel())
    dv = fn(U.ravel(), np.minimum(W.ravel() + e, 1)) - fn(U.ravel(), np.maximum(W.ravel() - e, 0))
    n = np.cross(du, dv)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    t = []
    for i in range(nu if wrap else nu - 1):
        j = (i + 1) % nu
        for k in range(nv - 1):
            a, b, c, d = i * nv + k, j * nv + k, j * nv + k + 1, i * nv + k + 1
            t += [(a, b, c), (a, c, d)]
    return P, n, np.array(t, dtype=np.int64)


def build(p):
    """a piece of the wardrobe (wardrobe.py PARTS) as points, normals, triangles"""
    if p.get("made") is not None:
        return p["made"]()
    return shape(p["f"], p["lo"], p["hi"], p["faces"], p["step"])
