"""Her, path traced (Blender's Cycles, `pip install bpy`): one skin from her head to her feet that light goes into, eyes with a wet front
that mirrors a window, every hair a hair, her clothes' own stuffs. Built once, posed frame by frame (dance.py). Light in two layers,
each cleaned of its noise: `base` (a beauty dish above the camera, soft light in front, a hair light, the room) and `rim` (the two behind
her, white: the page gives them the room's colour)."""
import bpy, json, math, os, sys, time, numpy as np
from mathutils import Matrix, Vector
from mesh import weld, edges, finer
import stuffs
from where import *
up = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)
lin = lambda h, k=1.: tuple(k*((x/255/12.92) if x/255 <= .04045 else ((x/255+.055)/1.055)**2.4) for x in (int(h[i:i+2], 16) for i in (0, 2, 4)))+(1.,)
def add(t, kind, **k):
    n = t.nodes.new('ShaderNode'+kind)
    for a_, v in k.items():
        if a_ != 'i': setattr(n, a_, v)
    for s, v in (k.get('i') or {}).items():
        if isinstance(v, bpy.types.NodeSocket): t.links.new(v, n.inputs[s])
        else: n.inputs[s].default_value = v
    return n
def nodes(name):
    m = bpy.data.materials.new(name); t = m.node_tree; t.nodes.clear(); return m, t, t.nodes.new('ShaderNodeOutputMaterial')
CAM = [0, 1.08, 5.77, 0, .98, 24]
def strands(thin=4, front=.055):
    """her film's hair: where every hair grows; which of them are drawn (one in `thin`, more over her forehead and on top of her head, where few would show as
    lines) and for how many each stands; and those: their points, the two bones each point goes with, how much with the second. From strands.py's work,
    or where that isn't (GitHub's machines) from strands.npz here, the drawn ones packed small (pack_strands)"""
    import pathlib; own = pathlib.Path(WORK/'strands.npz')
    pick = lambda p0: (e := np.where(p0[:, 2] > front, 1., np.where(p0[:, 1] > 1.655, max(1., thin/2), float(thin))), np.where((np.arange(len(p0)) % 24+np.random.default_rng(4).random(len(p0)//24+1)[np.arange(len(p0))//24]*4) % e < 1)[0])
    if own.exists(): X = np.load(own, allow_pickle=True); p0 = X['p'][:, 0]; e, t = pick(p0); return p0, t, e[t], X['p'][t], X['b0'][t], X['b1'][t], X['w'][t], X['names']
    X = np.load(HERE/'strands.npz'); mid = np.array([0, 1.2, 0], np.float32); p0 = X['roots']*4e-5+mid; t = np.cumsum(X['take'].astype(int)); e = np.where(p0[:, 2] > front, 1., np.where(p0[:, 1] > 1.655, 2., 4.)); q = np.concatenate([X['head'], X['bend']], 1).astype(np.int64); q[:, 1:] = np.cumsum(q[:, 1:], 1); q = np.cumsum(q, 1); return p0, t, e[t], (q*4e-5+mid).astype(np.float32), X['b0'], X['b1'], X['w'].astype(np.float32)/255, X['names']
def pack_strands():
    """`python3 -c "from her import *; pack_strands()"`: strands.py's work packed into strands.npz here (twentieths of a millimetre; each point by how the hair bends there)"""
    p0, t, _, p, b0, b1, w, names = strands(); q = lambda x: np.round((x-np.array([0, 1.2, 0]))/4e-5).astype(np.int32); d = q(p); d[:, 1:] = np.diff(d, axis=1); d[:, 2:] = np.diff(d[:, 1:], axis=1); np.savez_compressed(HERE/'strands.npz', take=np.diff(t, prepend=0).astype(np.uint8), roots=q(p0).astype(np.int16), head=d[:, :2], bend=d[:, 2:].astype(np.int16), b0=b0.astype(np.uint8), b1=b1.astype(np.uint8), w=np.round(w*255).astype(np.uint8), names=names)
def eyeball(r=1.361, seg=28, ring=22):
    """her eyeball as figure.ts makes it: its points, each one's angle from the front"""
    bul = lambda a: r*(1+.115*np.exp(-(a/19)**2.6)); P, A = [], []
    for i in range(ring+1):
        a = i/ring*100; q = math.radians(a); b = bul(a)
        for j in range(seg+1): p = j/seg*2*math.pi; P.append((b*math.sin(q)*math.cos(p), b*math.sin(q)*math.sin(p), b*math.cos(q))); A.append(a)
    return np.array(P), np.array(A)
class Film:
    def __init__(s, take, gown, w, h, spp, O):
        s.O = O; Z = s.Z = dict(np.load(take, allow_pickle=True)); s.G = dict(np.load(gown)) if gown else None; s.M = json.loads(str(Z['meta'])); s.own = bool(s.M.get('own')); s.n = len(Z['bones'])-s.own; s.names = [m['name'] for m in s.M['parts']]; s.IMG = {}; s.MATS = {}; s.obs = {}
        bpy.ops.wm.read_factory_settings(use_empty=True); S = s.S = bpy.context.scene; S.render.engine = 'CYCLES'; C = S.cycles; C.device = 'CPU'; C.samples = spp; C.use_adaptive_sampling = True; C.adaptive_threshold = O.get('noise', .015); C.adaptive_min_samples = O.get('least', 16); C.use_denoising = False; C.max_bounces = 12; C.diffuse_bounces = 3; C.glossy_bounces = 4; C.transmission_bounces = 10; C.transparent_max_bounces = 24; C.caustics_reflective = C.caustics_refractive = False; C.sample_clamp_indirect = 5; C.sample_clamp_direct = 0; C.use_light_tree = True; C.debug_bvh_type = 'DYNAMIC_BVH'     # (this and the quick prefilter of layers(): five seconds of a frame's fifteen, and nothing to see)
        S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = w, h, 100; S.render.film_transparent = True; S.render.use_persistent_data = True; C.pixel_filter_type = 'BLACKMAN_HARRIS'; C.filter_width = O.get('filter', 1.5); S.render.use_motion_blur = False; S.render.fps = int(s.Z['fps'])
        s.person(); s.eyes(); s.rest(); s.hair(); s.gown(); s.light(); s.camera(); s.layers(); s.frame(0)
    # ------------------------------------------------------------ meshes
    def get(s, n, what): return s.Z.get(f'{s.names.index(n)}_{what}')
    def at(s, n, t): return s.Z[f'P{n if isinstance(n, int) else s.names.index(n)}'][t].astype(float)
    def mesh(s, name, p, f, uv=None, at={}, mats=(), mi=None, sub=1):
        """p: its points (three.js way up); f: triangles; uv, at: for each corner; mi: which of mats each face is"""
        s.sub = getattr(s, 'sub', {}); s.sub[name] = None
        for _ in range(sub):
            Sm, f, co = finer(len(p), f); s.sub[name] = Sm if s.sub[name] is None else Sm@s.sub[name]; p = Sm@p; uv = co(uv) if uv is not None else None; at = {k: (d_, co(v) if d_ == 'CORNER' else Sm@v) for k, (d_, v) in at.items()}; mi = np.repeat(mi, 4) if mi is not None else None
        me = bpy.data.meshes.new(name); me.vertices.add(len(p)); me.loops.add(len(f)*3); me.loops.foreach_set('vertex_index', f.astype(np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, len(f)*3, 3, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(f), 3, np.int32)); me.vertices.foreach_set('co', up(p).astype(np.float32).ravel())
        if uv is not None: me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.astype(np.float32).ravel())
        for k, (dom, v) in at.items():
            a = me.attributes.new(k, 'FLOAT_VECTOR' if v.ndim == 2 and v.shape[1] == 3 else 'FLOAT', dom); a.data.foreach_set('vector' if v.ndim == 2 and v.shape[1] == 3 else 'value', v.astype(np.float32).ravel())
        for m in mats: me.materials.append(m)
        me.update(); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
        if mi is not None: me.polygons.foreach_set('material_index', mi.astype(np.int32))
        ob = bpy.data.objects.new(name, me); s.S.collection.objects.link(ob)
        return ob
    def move(s, name, p, v=None):
        """its points where they are now, and how fast each goes (metres a second)"""
        me = s.obs[name].data; K = s.sub.get(name); p = p if K is None else K@p; me.vertices.foreach_set('co', up(p).astype(np.float32).ravel())
        if v is not None: s.fast(me, v if K is None else K@v)
        me.update()
    def fast(s, me, v): a = me.attributes.get('velocity') or me.attributes.new('velocity', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', up(v).astype(np.float32).ravel())
    def both(s, f, t):
        """what f gives at frame t, and how fast it goes to where it is a frame later (the loop goes round; a dance played once through has a frame more)"""
        p = f(t); return p, (f(t+1 if s.own else (t+1) % s.n)-p)*float(s.Z['fps'])
    def person(s):
        """her head and body as one skin, joined at her neck, so light goes on under it"""
        R = [s.get(n, 'rest').astype(float) for n in ('face', 'back', 'body')]; F = [s.get(n, 'idx').astype(int) for n in ('face', 'back', 'body')]; off = np.cumsum([0]+[len(r) for r in R]); P, G, fi = weld(np.concatenate(R), np.concatenate([f+o for f, o in zip(F, off)]), 1.2e-4); which = np.repeat([0, 1, 2], [len(f) for f in F]); src = np.concatenate([f+o for f, o in zip(F, off)]); nk = P[(P[:, 1] > 1.42) & (P[:, 1] < 1.46) & (np.abs(P[:, 0]) < .07)]; c0 = np.array([0, 0, nk[:, 2].mean()]); ang = lambda q: np.arctan2(q[:, 0], q[:, 2]-c0[2])
        ok = (G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 0] != G[:, 2]); G, which, src = G[ok], which[ok], src[ok]
        def loop(E, near):
            """the ring of edges round her neck near a height, its points in order"""
            from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
            _, lb = connected_components(coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (len(P), len(P))), directed=False); best = None
            for c_ in np.unique(lb[E[:, 0]]):
                e_ = E[lb[E[:, 0]] == c_]; v_ = np.unique(e_); q = P[v_]
                if abs(q[:, 1].mean()-near) < .05 and np.hypot(q[:, 0], q[:, 2]-c0[2]).mean() < .10 and (best is None or len(e_) > len(best)): best = e_
            nx = {}
            for a, b in best: nx.setdefault(a, []).append(b); nx.setdefault(b, []).append(a)
            L = [best[0][0]]; seen = set(L)
            while True:
                n_ = [x for x in nx[L[-1]] if x not in seen]
                if not n_: break
                L.append(n_[0]); seen.add(n_[0])
            return np.array(L)
        A = loop(edges(G[which < 2]), 1.44); a_ = ang(P[A]); o = np.argsort(a_); top = lambda q: np.interp(ang(q), a_[o], P[A][o, 1], period=2*np.pi)
        neck = (np.hypot(P[:, 0], P[:, 2]-c0[2]) < .095) & (P[:, 1] > 1.38); cut = neck & (P[:, 1] > top(P)-.004); drop = (which == 2) & cut[G].any(1); G, which, src = G[~drop], which[~drop], src[~drop]; B = loop(edges(G[which == 2]), 1.44); print('neck: head ring', len(A), 'body ring', len(B), 'gap mm', np.round(1000*(P[A][:, 1].min()-P[B][:, 1].max()), 1), 'dropped', int(drop.sum()))
        # a strip between the two rings
        def turned(L): a = np.unwrap(ang(P[L])); L = L if a[-1] > a[0] else L[::-1]; k = np.argmin(ang(P[L])); return np.roll(L, -k)
        A, B = turned(A), turned(B); ua, ub = [np.maximum.accumulate(np.unwrap(np.r_[ang(P[L]), ang(P[L])[0]+2*np.pi])) for L in (A, B)]; i = j = 0; T_ = []; na, nb = len(A), len(B)
        while i < na or j < nb:
            if j >= nb or (i < na and ua[i+1] <= ub[j+1]): T_.append((A[i % na], A[(i+1) % na], B[j % nb])); i += 1
            else: T_.append((A[i % na], B[(j+1) % nb], B[j % nb])); j += 1
        T_ = np.array(T_); n_ = np.cross(P[T_[:, 1]]-P[T_[:, 0]], P[T_[:, 2]]-P[T_[:, 0]]); m_ = P[T_].mean(1)-c0*[1, 0, 1]; T_ = T_[:, ::-1] if ((n_*m_*[1, 0, 1]).sum(1)).sum() < 0 else T_     # (all of it one way round: a sliver turned by itself showed as a dark speck)
        uv = np.concatenate([s.get('face', 'uv'), s.get('back', 'uv'), np.zeros((len(R[2]), 2), np.float32)]); seam = np.concatenate([s.get('face', 'seam')[:, 0], s.get('back', 'seam')[:, 0], np.ones(len(R[2]), np.float32)]); low = np.concatenate([np.zeros(off[2], np.float32), s.get('body', 'low')[:, 0] if s.get('body', 'low') is not None else np.zeros(len(R[2]), np.float32)])
        left = edges(np.concatenate([G, T_])); q_ = P[left].mean(1); q_ = q_[(q_[:, 1] > 1.38) & (q_[:, 1] < 1.47) & (np.hypot(q_[:, 0], q_[:, 2]-c0[2]) < .10)]; print('open edges at her neck', len(q_), q_.round(3).tolist()[:12])
        nT = len(T_); s.pfi = fi; F_ = np.concatenate([G, T_]); from scipy.spatial import cKDTree; roots = strands()[0]; near = np.array([len(x) for x in cKDTree(roots).query_ball_point(P, .0045)])/8.; ob = s.mesh('person', P, F_, np.concatenate([uv[src.ravel()], np.zeros((nT*3, 2), np.float32)]), {'seam': ('CORNER', np.concatenate([seam[src.ravel()], np.ones(nT*3, np.float32)])), 'rest': ('POINT', P), 'scalp': ('POINT', np.clip(near, 0, 1))}, [s.skin('face'), s.skin('back'), s.skin('body')], np.concatenate([which, np.full(nT, 2)]), s.O.get('sub', 1)); s.obs['person'] = ob
        # (the join evened out: a long edge of the ring cut a corner there, and it showed as a dark speck)
        from scipy.sparse import diags, identity, coo_matrix
        Sm = s.sub['person'] if s.sub['person'] is not None else identity(len(P), format='csr'); X = Sm@P; f = np.empty(len(ob.data.loops), np.int32); ob.data.loops.foreach_get('vertex_index', f); f = f.reshape(-1, 3); e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); Ad = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(X), len(X))).tocsr(); Ad.data[:] = 1; Ad = diags(1/np.maximum(np.asarray(Ad.sum(1)).ravel(), 1))@Ad
        ring = np.concatenate([np.linspace(P[A[i]], P[A[(i+1) % len(A)]], 6) for i in range(len(A))]+[np.linspace(P[B[i]], P[B[(i+1) % len(B)]], 6) for i in range(len(B))]); w_ = np.clip((.013-cKDTree(ring).query(X)[0])/.007, 0, 1)*.8; St = diags(1-w_)+diags(w_)@Ad; K_ = identity(len(X), format='csr')
        for _ in range(14): K_ = St@K_
        s.sub['person'] = (K_@Sm).tocsr(); s.pose_person(0)
    def pose_person(s, t): s.move('person', *s.both(lambda t: s.tucked(np.concatenate([s.at(n, t) for n in ('face', 'back', 'body')])[s.pfi], t), t))
    def off_her(s, n, k, X, t, by=.0034):
        """a short skirt pushed out where her thigh comes through it (a leg lifted high, faster than the page's skirt follows), or the shorts she has on under
        it; not in the first centimetre under its seam. From a little under each place of it straight out: if what's met first is left by the back door, the place was inside her.
        (Till Jan 2 by the nearest place on her: at the hem of her shorts that's their turned-in edge, which looks down; and never one with a second layer over it,
        as the white satin has its lace: two holes in it, where her thighs are.) A wide gown of many layers hangs clear of her"""
        if not n.startswith('skirt') or s.G is not None or s.names.count('skirt2'): return X
        by += .0012*int(n[5])
        from mathutils.bvhtree import BVHTree; b = s.names.index('body')
        if not hasattr(s, 'legs'):
            r = s.get('body', 'rest'); on = (r[:, 1] > .5) & (r[:, 1] < 1.12) & (np.abs(r[:, 0]) < .26); f = s.Z[f'{b}_idx'].astype(int).reshape(-1, 3); s.legs = f[on[f].all(1)]; s.pants = s.names.index('shorts') if 'shorts' in s.names else None; s.hips = s.M['bones'].index('Hips')
            if s.pants is not None: s.legs = np.concatenate([s.legs, s.Z[f'{s.pants}_idx'].astype(int).reshape(-1, 3)+len(r)])
            s.woven = {}
        if k not in s.woven:
            q = s.Z.get(f'{k}_rest'); _, G, fi = weld((s.at(k, 0) if q is None else q).astype(float), s.Z[f'{k}_idx'].astype(int).reshape(-1, 3), 2e-5); e = np.concatenate([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]]); e = e[e[:, 0] != e[:, 1]]; e, c = np.unique(np.sort(e, axis=1), axis=0, return_counts=True); rim = np.unique(e[c == 1])
            p = s.at(k, 0)[fi]; h = np.linalg.inv(s.Z['bones'][0][s.hips]); y = (p@h[:3, :3].T+h[:3, 3])[:, 1]; seam = rim[y[rim] > y[rim].max()-.05]; w = np.linalg.norm(p[e[:, 0]]-p[e[:, 1]], axis=1); d = np.full(len(p), 9.); d[seam] = 0
            for _ in range(8): np.minimum.at(d, e[:, 0], d[e[:, 1]]+w); np.minimum.at(d, e[:, 1], d[e[:, 0]]+w)     # how far down the cloth from its seam: only the first few centimetres matter
            s.woven[k] = G, np.concatenate([e, e[:, ::-1]]), np.clip((d-.004)/.012, 0, 1)
        P, (G, near, low) = s.at(b, t), s.woven[k]; P = P if s.pants is None else np.concatenate([P, s.at(s.pants, t)]); tree = BVHTree.FromPolygons(P.tolist(), s.legs.tolist())
        A, B, C = X[G[:, 0]], X[G[:, 1]], X[G[:, 2]]; c = np.cross(B-A, C-A); N = np.zeros_like(X); [np.add.at(N, G[:, z], c) for z in range(3)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
        q = X-np.array([X[:, 0].mean(), 0, X[:, 2].mean()]); N *= np.sign((N[:, [0, 2]]*q[:, [0, 2]]).sum()) or 1.; out = np.zeros(len(X)); O_ = X-N*by
        for i in np.where(low > 0)[0]:
            v = Vector(N[i]); _, m, _, d = tree.ray_cast(Vector(O_[i]), v, by+.03)
            if d is not None and m.dot(v) > .15: out[i] = d*low[i]
        s.pushed = float(out.max(initial=0.)); s.through = int((out > by).sum())
        if not s.pushed: return X     # (always as far off her as that, not only once it's through: what lay half a millimetre off her was under her when it had been smoothed)
        i, j = near.T; m = out
        for _ in range(5): m = np.maximum(out, low*np.bincount(i, m[j], len(X))/np.maximum(np.bincount(i, minlength=len(X)), 1))
        return X+N*m[:, None]
    def tucked(s, X, t):
        """where a silk gown falls open to her hip, her shorts under it show (look: shorts): her leg goes in under their hem, not through it"""
        if s.G is None or not s.O.get('shorts'): return X
        k = s.names.index('shorts'); Y, f = s.at(k, t), s.Z[f'{k}_idx'].astype(int)
        if not hasattr(s, 'tuck'): from scipy.spatial import cKDTree; d, j = cKDTree(s.Z[f'{k}_rest'].astype(float)).query(np.concatenate([s.get(n, 'rest').astype(float) for n in ('face', 'back', 'body')])[s.pfi]); s.tuck = np.where(d < .012)[0], j, np.clip((.012-d)/.006, 0, 1)*.0028
        i, j, w = s.tuck; N = np.zeros_like(Y); c = np.cross(Y[f[:, 1]]-Y[f[:, 0]], Y[f[:, 2]]-Y[f[:, 0]]); [np.add.at(N, f[:, z], c) for z in range(3)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); X = X.copy(); X[i] -= N[j[i]]*w[i, None]; return X
    def eyes(s):
        L, A = eyeball(); s.eL = L; zi = 1.361*.905; I = L.copy(); rho = np.hypot(L[:, 0], L[:, 1]); k = A < 29.; ri = rho[A < 29.].max(); I[k, 2] = np.minimum(I[k, 2], zi-.055*(1-(rho[k]/ri)**2)-.012); s.eI = I; k = s.names.index('eye'); f = s.Z[f'{k}_idx'].astype(int); uv = s.Z[f'{k}_uv']; ok = A[f].max(1) < 62; s.eyeP = [i for i, n in enumerate(s.names) if n == 'eye']
        for e in range(2): s.obs[f'eye{e}'] = s.mesh(f'eye{e}', I*.0100, f, uv[f.ravel()], mats=[s.mat('eye')], sub=0); s.obs[f'wet{e}'] = s.mesh(f'wet{e}', L*.01, f[ok], mats=[s.mat('wet')], sub=0)
        s.pose_eyes(0)
    def pose_eyes(s, t):
        a = s.eL-s.eL.mean(0)
        def where(q, k_, i):
            p = s.at(k_, q).astype(float); b = p-p.mean(0); U, D, Vt = np.linalg.svd(a.T@b); d_ = np.sign(np.linalg.det(U@Vt)); Rm = (U*[1, 1, d_])@Vt; k = np.sqrt((b**2).sum()/(a**2).sum()); return i@Rm*k+p.mean(0)-s.eL.mean(0)@Rm*k
        for e, k_ in enumerate(s.eyeP): s.move(f'eye{e}', *s.both(lambda q: where(q, k_, s.eI), t)); s.move(f'wet{e}', *s.both(lambda q: where(q, k_, s.eL*1.0015), t))
    def rest(s):
        """her lashes, teeth, clothes, shoes: as the page has them"""
        s.simple = []
        for k, x in enumerate(s.M['parts']):
            n = x['name']
            if n in ('face', 'back', 'body', 'eye', 'hair', 'under', 'occ') or (s.G is not None and (n == 'skirt0' or n == 'shorts' and not s.O.get('shorts'))): continue
            p = s.at(k, 0); q = s.Z.get(f'{k}_rest'); f = s.Z[f'{k}_idx'].astype(int); P, G, fi = weld((q if q is not None else p).astype(float), f, 2e-5); ok = (G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 0] != G[:, 2]); uv = s.Z.get(f'{k}_uv'); ob = s.mesh(f'{n}#{k}', p[fi], G[ok], uv[f[ok].ravel()] if uv is not None else None, {'rest': ('POINT', P)}, [s.mat(x['mat'])], sub=0 if n in ('lash',) else s.O.get('subcloth', 1)); s.obs[f'{n}#{k}'] = ob; s.simple.append((f'{n}#{k}', k, fi))
            if n == 'tear': ob.visible_shadow = False
    # ------------------------------------------------------------ stuffs
    def img(s, name, srgb=True):
        if name not in s.IMG:
            from PIL import Image; f = f'/tmp/cyc_{name}.png'; Image.open(FIG/f'{name}.webp').save(f); s.IMG[name] = bpy.data.images.load(f)
        s.IMG[name].colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'; return s.IMG[name]
    def skin(s, kind):
        O = s.O; m, t, o = nodes('skin '+kind); at = add(t, 'Attribute', attribute_name='rest').outputs['Vector']; seam = add(t, 'Attribute', attribute_name='seam').outputs['Fac']; tone = add(t, 'RGB'); tone.outputs[0].default_value = (*[a*b for a, b in zip(s.M['tone'], O.get('tone', (1., 1., 1.)))], 1); L = t.links.new
        def mixc(f, a, b, how='MIX'): x = add(t, 'Mix', data_type='RGBA', blend_type=how); (L(f, x.inputs[0]) if isinstance(f, bpy.types.NodeSocket) else setattr(x.inputs[0], 'default_value', f)); [L(v, x.inputs[i]) if isinstance(v, bpy.types.NodeSocket) else setattr(x.inputs[i], 'default_value', v) for i, v in ((6, a), (7, b))]; return x.outputs[2]
        def mixf(f, a, b): x = add(t, 'Mix', data_type='FLOAT'); (L(f, x.inputs[0]) if isinstance(f, bpy.types.NodeSocket) else setattr(x.inputs[0], 'default_value', f)); [L(v, x.inputs[i]) if isinstance(v, bpy.types.NodeSocket) else setattr(x.inputs[i], 'default_value', v) for i, v in ((2, a), (3, b))]; return x.outputs[0]
        def noise(scale, detail=2., vec=at): return add(t, 'TexNoise', i={'Vector': vec, 'Scale': scale, 'Detail': detail}).outputs['Fac']
        def ramp(v, a, b, c0, c1): r = add(t, 'ValToRGB', i={'Fac': v}); e = r.color_ramp.elements; e[0].position, e[1].position = a, b; e[0].color, e[1].color = c0, c1; return r.outputs[0]
        def math_(op, a, b, c=None): x = add(t, 'Math', operation=op); [L(v, x.inputs[i]) if isinstance(v, bpy.types.NodeSocket) else setattr(x.inputs[i], 'default_value', v) for i, v in enumerate((a, b, c)) if v is not None]; return x.outputs[0]
        base = tone.outputs[0]; rough = .43
        if kind != 'body':
            tx = add(t, 'TexImage', image=s.img(kind)).outputs[0]; fc = O.get('face', (1., 1., 1.)); tx = mixc(1., tx, (*fc, 1), 'MULTIPLY'); base = mixc(seam, tx, base)
        # the small changes of tone in skin: blood near the surface here, less there; and finer
        base = mixc(1., base, ramp(noise(34., 3.), .30, .70, (.955, .885, .865, 1), (1.03, 1.055, 1.06, 1)), 'MULTIPLY'); base = mixc(1., base, ramp(noise(210., 2.), .3, .7, (.975, .95, .945, 1), (1.015, 1.02, 1.02, 1)), 'MULTIPLY')
        # (her scalp, among the roots of her hair)
        base = mixc(add(t, 'Attribute', attribute_name='scalp').outputs['Fac'], base, mixc(1., base, (.42, .33, .30, 1), 'MULTIPLY'))
        if kind == 'face': sp = add(t, 'SeparateColor', i={0: add(t, 'TexImage', image=s.img('mask', False)).outputs[0]}); rough = mixf(seam, add(t, 'MapRange', i={0: sp.outputs[0], 1: 0., 2: 1., 3: .60, 4: O.get('shine', .25)}).outputs[0], .43)
        rough = math_('ADD', math_('MULTIPLY_ADD', noise(260., 2.), .20, rough) if not isinstance(rough, float) else math_('MULTIPLY_ADD', noise(260., 2.), .20, rough), -.10)
        p = add(t, 'BsdfPrincipled', subsurface_method='RANDOM_WALK_SKIN', i={'Base Color': base, 'Roughness': rough, 'Subsurface Weight': O.get('sss', 1.), 'Subsurface Radius': (1., .36, .20), 'Subsurface Scale': O.get('sss_mm', 2.6)/1000, 'Subsurface IOR': 1.4, 'Subsurface Anisotropy': .8, 'IOR': 1.42, 'Specular IOR Level': O.get('spec', .5), 'Coat Weight': O.get('dew', .12), 'Coat Roughness': .2, 'Coat IOR': 1.35, 'Sheen Weight': O.get('fuzz', .06), 'Sheen Roughness': .35, 'Sheen Tint': (1., .9, .85, 1)})
        vo = add(t, 'TexVoronoi', feature='SMOOTH_F1', i={'Vector': at, 'Scale': 1050., 'Smoothness': .35}).outputs['Distance']; h_ = math_('ADD', math_('MULTIPLY', vo, .8), noise(620., 3.)); bp = add(t, 'Bump', i={'Strength': O.get('pores', .28), 'Distance': .0004, 'Height': h_}); fine = add(t, 'Bump', i={'Strength': O.get('uneven', .10), 'Distance': .0015, 'Height': noise(120., 2.)}); L(fine.outputs[0], bp.inputs['Normal'])
        if kind == 'face': nm = add(t, 'NormalMap', uv_map='UVMap'); L(add(t, 'TexImage', image=s.img('bump', False)).outputs[0], nm.inputs['Color']); L(mixf(seam, .85, 0.), nm.inputs['Strength']); L(nm.outputs[0], fine.inputs['Normal'])
        L(bp.outputs[0], p.inputs['Normal']); L(p.outputs[0], o.inputs[0]); return m
    def mat(s, name):
        if name in s.MATS: return s.MATS[name]
        k, _, r = name.partition(':'); O = s.O
        def plain(**i): m, t, o = nodes(name); p = add(t, 'BsdfPrincipled', i=i); t.links.new(p.outputs[0], o.inputs[0]); return m
        def clear(ior, tint=1.): m, t, o = nodes(name); g = add(t, 'BsdfGlass', i={'IOR': ior, 'Roughness': 0., 'Color': (tint, tint, tint, 1)}); tr = add(t, 'BsdfTransparent'); lp = add(t, 'LightPath'); q = add(t, 'Math', operation='MAXIMUM', i={0: lp.outputs['Is Shadow Ray'], 1: lp.outputs['Is Diffuse Ray']}); x = add(t, 'MixShader', i={0: q.outputs[0], 1: g.outputs[0], 2: tr.outputs[0]}); t.links.new(x.outputs[0], o.inputs[0]); return m
        if k == 'eye':
            m, t, o = nodes('eye'); tx = add(t, 'TexImage', image=s.img('eye')); g = add(t, 'HueSaturation', i={'Color': tx.outputs[0], 'Saturation': 1.05, 'Value': O.get('eye', 1.25)}); p = add(t, 'BsdfPrincipled', i={'Base Color': g.outputs[0], 'Roughness': .55, 'Specular IOR Level': .1, 'Subsurface Weight': .35, 'Subsurface Radius': (1., .45, .35), 'Subsurface Scale': .0010}); t.links.new(p.outputs[0], o.inputs[0])
        elif k == 'wet':
            m = clear(1.336); t = m.node_tree
            if O.get('glint'):
                # (the lamp in her eyes. Glass as thin as this mirrors one ray in forty: with a dozen rays a dot the lamp came out as grey over her irises. Worked out instead: where her eye would mirror it, it's there)
                o = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); was = o.inputs[0].links[0].from_socket; tc = add(t, 'TexCoord'); cam = add(t, 'LightPath').outputs['Is Camera Ray']; tot = None
                for at, r, soft, k_ in (((-.30, .16, 1.), 11., 2.5, O['glint']), ((.34, -.50, 1.), 9., 6., O['glint']*.12)):
                    at = np.array(up(np.array(at)))/np.linalg.norm(at); d = add(t, 'VectorMath', operation='DOT_PRODUCT', i={0: tc.outputs['Reflection'], 1: tuple(at)}); q = add(t, 'MapRange', interpolation_type='SMOOTHSTEP', i={0: d.outputs['Value'], 1: math.cos(math.radians(r+soft)), 2: math.cos(math.radians(max(r-soft, 0))), 3: 0., 4: k_}); tot = q.outputs[0] if tot is None else add(t, 'Math', operation='ADD', i={0: tot, 1: q.outputs[0]}).outputs[0]
                e = add(t, 'Emission', i={'Color': lin('fffaf4'), 'Strength': add(t, 'Math', operation='MULTIPLY', i={0: tot, 1: cam}).outputs[0]}); t.links.new(add(t, 'AddShader', i={0: was, 1: e.outputs[0]}).outputs[0], o.inputs[0])
        elif k == 'tear': m = clear(1.33)
        elif k == 'lash': m, t, o = nodes('lash'); tx = add(t, 'TexImage', image=s.img('lash')); a = add(t, 'Math', operation='MULTIPLY', use_clamp=True, i={0: tx.outputs[1], 1: 1.15}); x = add(t, 'MixShader', i={0: a.outputs[0], 1: add(t, 'BsdfTransparent').outputs[0], 2: add(t, 'BsdfDiffuse', i={'Color': (.010, .007, .006, 1)}).outputs[0]}); t.links.new(x.outputs[0], o.inputs[0])
        elif k == 'teeth': m = plain(**{'Base Color': (.80, .75, .68, 1), 'Roughness': .18, 'Subsurface Weight': .5, 'Subsurface Scale': .0012, 'Coat Weight': .6})
        elif k == 'satin': m = s.satin(O.get('dress') or r)
        elif k == 'sequin': m = s.sequin(O.get('dress') or r or 'e8a98f')
        elif k == 'leather': m = s.leather(O.get('dress') or r or '0b0a0c')
        elif k in ('silkbloom', 'silk'): m = s.silk(r, k == 'silkbloom')
        elif k in ('tulle', 'chiffon', 'veil'): m = s.net(k, r)
        elif k == 'brocade': m = s.brocade(O.get('dress') or r)
        elif k in ('pearl', 'beads'): m = plain(**{'Base Color': lin(r if len(r) == 6 else 'f4eee6'), 'Roughness': .16, 'Coat Weight': 1., 'Coat Roughness': .05, 'Sheen Weight': .4, 'Subsurface Weight': .3, 'Subsurface Scale': .001})
        elif k == 'gem': m = plain(**{'Base Color': lin(r if len(r) == 6 else '9cc6ff'), 'Roughness': .02, 'Transmission Weight': .8, 'IOR': 1.8, 'Coat Weight': 1.})
        elif k in ('cotton', 'sole', 'white'): m = plain(**{'Base Color': lin(r if len(r) == 6 else 'e9dfd6'), 'Roughness': .7, 'Sheen Weight': .3})
        elif k == 'gold': m = plain(**{'Base Color': (.93, .66, .36, 1), 'Metallic': 1., 'Roughness': .2})
        elif k == 'silver': m = plain(**{'Base Color': (.86, .87, .90, 1), 'Metallic': 1., 'Roughness': .18})
        elif k == 'nail': m = plain(**{'Base Color': lin(O.get('nail') or (r if len(r) == 6 else 'b3182f')), 'Roughness': .2, 'Coat Weight': 1., 'Coat Roughness': .03})
        elif k in stuffs.KINDS: m = stuffs.KINDS[k](s, r)
        else: m = plain(**{'Base Color': (.6, .6, .62, 1), 'Roughness': .5})
        s.MATS[name] = m; return m
    def satin(s, col):
        O = s.O; m, t, o = nodes('satin'); uv = add(t, 'UVMap', uv_map='UVMap').outputs[0]; c_ = lin(col); mean = sum(c_[:3])/3; br = lambda k, a=.03: tuple(min(1., x*k+a) for x in c_[:3])+(1,); L = t.links.new; mp = lambda x, y: add(t, 'Mapping', i={'Vector': uv, 'Scale': (x, y, 1.)}).outputs[0]
        # (silk: its threads, and the small creases a dress has from being worn)
        thr = add(t, 'TexNoise', i={'Vector': mp(3000., 700.), 'Scale': 1.}); cr = add(t, 'TexNoise', i={'Vector': mp(34., 15.), 'Scale': 1., 'Detail': 3., 'Roughness': .55, 'Distortion': .6}); b1 = add(t, 'Bump', i={'Strength': O.get('crease', .30), 'Distance': .0035, 'Height': cr.outputs['Fac']}); b2 = add(t, 'Bump', i={'Strength': .05, 'Distance': .0002, 'Height': thr.outputs['Fac'], 'Normal': b1.outputs[0]}); tg = add(t, 'VectorMath', operation='CROSS_PRODUCT', i={0: add(t, 'NewGeometry').outputs['Normal'], 1: (0., 0., 1.)}).outputs[0]     # (round her: its own places' differed from one triangle to the next, and showed as scales)
        d_ = add(t, 'BsdfPrincipled', i={'Base Color': c_, 'Roughness': .55, 'Specular IOR Level': .35, 'Specular Tint': br(2.), 'Sheen Weight': .55, 'Sheen Roughness': .33, 'Sheen Tint': br(2.5), 'Normal': b2.outputs[0]}); g = add(t, 'BsdfAnisotropic', i={'Color': br(1.35, .05), 'Roughness': O.get('satin_r', .40), 'Anisotropy': .55, 'Rotation': .25, 'Tangent': tg, 'Normal': b2.outputs[0]}); g2 = add(t, 'BsdfAnisotropic', i={'Color': br(1.2, .10), 'Roughness': .20, 'Anisotropy': .6, 'Rotation': .25, 'Tangent': tg, 'Normal': b2.outputs[0]}); gg = add(t, 'MixShader', i={0: .16, 1: g.outputs[0], 2: g2.outputs[0]})
        fr = add(t, 'LayerWeight', i={'Blend': .4, 'Normal': b2.outputs[0]}); f2 = add(t, 'MapRange', i={0: fr.outputs['Facing'], 1: 0., 2: 1., 3: O.get('gloss', .30), 4: .62}); x = add(t, 'MixShader', i={0: f2.outputs[0], 1: d_.outputs[0], 2: gg.outputs[0]}); L(x.outputs[0], o.inputs[0]); return m
    def blossoms(s, name='bloom', size=1024, seed=7, many=8, leaves=11):
        """a tile of sewn blossoms, twelve centimetres of cloth: red how the stitches shine, alpha where there's thread"""
        if name in s.IMG: return s.IMG[name]
        import cairocffi as cairo; r = np.random.default_rng(seed); sf = cairo.ImageSurface(cairo.FORMAT_ARGB32, size, size); c = cairo.Context(sf); mm = size/120.; at = []
        def put(x, y, turn, draw):
            for dx in (-size, 0, size):
                for dy in (-size, 0, size): c.save(); c.translate(x+dx, y+dy); c.rotate(turn); draw(); c.restore()
        def petal(R, k):
            def d():
                for i in range(5):
                    c.save(); c.rotate(i*2*math.pi/5); c.move_to(0, 0); c.curve_to(R*.55, -R*.18, R*.62, -R*.86, R*.10, -R*.94); c.curve_to(R*.04, -R*.84, -R*.04, -R*.84, -R*.10, -R*.94); c.curve_to(-R*.62, -R*.86, -R*.55, -R*.18, 0, 0); g = cairo.RadialGradient(0, 0, R*.08, 0, 0, R); g.add_color_stop_rgba(0, .42, .42, .42, 1); g.add_color_stop_rgba(.5, .78*k, .78*k, .78*k, 1); g.add_color_stop_rgba(1, k, k, k, 1); c.set_source(g); c.fill()
                    # (stitches, from its heart out)
                    c.set_line_width(.22*mm); c.set_source_rgba(.30, .30, .30, .55)
                    for q in np.linspace(-.42, .42, 7): c.move_to(math.sin(q)*R*.2, -math.cos(q)*R*.2); c.line_to(math.sin(q*1.1)*R*.80, -math.cos(q*1.1)*R*.80); c.stroke()
                    c.restore()
                c.arc(0, 0, R*.13, 0, 7); c.set_source_rgba(1, 1, 1, 1); c.fill()
            return d
        def leaf(R):
            def d(): c.move_to(0, 0); c.curve_to(R*.36, -R*.3, R*.30, -R*.8, 0, -R); c.curve_to(-R*.30, -R*.8, -R*.36, -R*.3, 0, 0); c.set_source_rgba(.66, .66, .66, 1); c.fill(); c.set_line_width(.3*mm); c.set_source_rgba(.95, .95, .95, .9); c.move_to(0, 0); c.line_to(0, -R*.92); c.stroke()
            return d
        far = lambda x, y, R: all(math.hypot((x-u+size/2) % size-size/2, (y-v+size/2) % size-size/2) > R+q+2.5*mm for u, v, q in at)
        for n_, lo, hi in ((many, 10., 14.), (many+3, 5.5, 8.5)):
            for _ in range(n_*60):
                R = r.uniform(lo, hi)*mm; x, y = r.random(2)*size
                if n_ and far(x, y, R):
                    at.append((x, y, R)); n_ -= 1; t_ = r.uniform(0, 6.28)
                    for z in r.permutation(3)[:2]: put(x+math.sin(t_+z*2.1)*R*.8, y-math.cos(t_+z*2.1)*R*.8, t_+z*2.1+r.uniform(-.3, .3), leaf(R*r.uniform(.6, .85)))
                    put(x, y, t_, petal(R, r.uniform(.85, 1.)))
        for _ in range(leaves*4): x, y = r.random(2)*size; put(x, y, 0, lambda: (c.arc(0, 0, .55*mm, 0, 7), c.set_source_rgba(1, 1, 1, 1), c.fill()))
        sf.flush(); f = f'/tmp/cyc_{name}.png'; sf.write_to_png(f); s.IMG[name] = bpy.data.images.load(f); s.IMG[name].colorspace_settings.name = 'Non-Color'; return s.IMG[name]
    def sewn(s, t, scale=.092):
        """the blossoms on whatever has her cloth's own metres for its picture's places: (how they shine, where they are)"""
        x = add(t, 'TexImage', image=s.blossoms(), i={'Vector': add(t, 'Mapping', i={'Vector': add(t, 'UVMap', uv_map='UVMap').outputs[0], 'Scale': (1/scale, 1/scale, 1.)}).outputs[0]}); return x.outputs[0], x.outputs[1]
    def cloth(s, name, body, bump, see=None):
        m, t, o = nodes(name); p = add(t, 'BsdfPrincipled', i=body(t)); n = bump(t) if bump else None
        if n is not None: t.links.new(n, p.inputs['Normal'])
        out = p.outputs[0]
        if see is not None: out = add(t, 'MixShader', i={0: see(t), 1: add(t, 'BsdfTransparent').outputs[0], 2: out}).outputs[0]
        t.links.new(out, o.inputs[0]); return m
    def sequin(s, col, size=.0052):
        """discs that each hang their own way, a little mirror each"""
        m, t, o = nodes('sequin'); uv = add(t, 'UVMap', uv_map='UVMap').outputs[0]; L = t.links.new; v = add(t, 'TexVoronoi', feature='F1', distance='EUCLIDEAN', i={'Vector': uv, 'Scale': 1/size, 'Randomness': .35}); v.voronoi_dimensions = '2D'; off = add(t, 'VectorMath', operation='SUBTRACT', i={0: v.outputs['Color']}); off.inputs[1].default_value = (.5, .5, .5); sc = add(t, 'VectorMath', operation='SCALE', i={0: off.outputs[0]}); sc.inputs['Scale'].default_value = .85; g = add(t, 'NewGeometry'); ad = add(t, 'VectorMath', operation='ADD', i={0: g.outputs['Normal'], 1: sc.outputs[0]}); nn = add(t, 'VectorMath', operation='NORMALIZE', i={0: ad.outputs[0]}); c_ = lin(col); hs = add(t, 'SeparateColor', i={0: v.outputs['Color']}); f = add(t, 'MapRange', i={0: hs.outputs[2], 1: 0., 2: 1., 3: .75, 4: 1.2}); cc = add(t, 'Mix', data_type='RGBA', blend_type='MULTIPLY'); cc.inputs[0].default_value = 1.; cc.inputs[6].default_value = c_; L(f.outputs[0], cc.inputs[7]); p = add(t, 'BsdfPrincipled', i={'Base Color': cc.outputs[2], 'Metallic': .95, 'Roughness': .20, 'Normal': nn.outputs[0]}); L(p.outputs[0], o.inputs[0]); return m
    def leather(s, col):
        uv = lambda t: add(t, 'UVMap', uv_map='UVMap').outputs[0]; c_ = lin(col)
        def bump(t): u = uv(t); gr = add(t, 'TexVoronoi', feature='DISTANCE_TO_EDGE', i={'Vector': u, 'Scale': 620.}); cr = add(t, 'TexNoise', i={'Vector': add(t, 'Mapping', i={'Vector': u, 'Scale': (46., 90., 1.)}).outputs[0], 'Scale': 1., 'Detail': 3., 'Distortion': .8}); b1 = add(t, 'Bump', i={'Strength': .45, 'Distance': .003, 'Height': cr.outputs['Fac']}); return add(t, 'Bump', i={'Strength': .25, 'Distance': .0003, 'Height': gr.outputs[0], 'Normal': b1.outputs[0]}).outputs[0]
        return s.cloth('leather', lambda t: {'Base Color': c_, 'Roughness': .36, 'Specular IOR Level': .6, 'Coat Weight': .35, 'Coat Roughness': .22}, bump)
    def brocade(s, col):
        """a qipao's silk: plum blossoms woven in it in gold thread"""
        c_ = lin(col); gold, deep = (.86, .60, .24, 1), (.42, .24, .07, 1); uv = lambda t: add(t, 'UVMap', uv_map='UVMap').outputs[0]
        def body(t):
            sh, on = s.sewn(t, .125); th = add(t, 'Mix', data_type='RGBA'); t.links.new(sh, th.inputs[0]); th.inputs[6].default_value, th.inputs[7].default_value = deep, gold; y = add(t, 'Mix', data_type='RGBA'); t.links.new(on, y.inputs[0]); y.inputs[6].default_value = c_; t.links.new(th.outputs[2], y.inputs[7])
            return {'Base Color': y.outputs[2], 'Metallic': add(t, 'Math', operation='MULTIPLY', i={0: on, 1: .85}).outputs[0], 'Roughness': add(t, 'MapRange', i={0: on, 1: 0., 2: 1., 3: .40, 4: .30}).outputs[0], 'Specular IOR Level': .55, 'Specular Tint': tuple(min(1., v*2+.05) for v in c_[:3])+(1,), 'Sheen Weight': .5, 'Sheen Roughness': .3, 'Sheen Tint': tuple(min(1., v*2.4+.05) for v in c_[:3])+(1,)}
        def bump(t): cr = add(t, 'TexNoise', i={'Vector': add(t, 'Mapping', i={'Vector': uv(t), 'Scale': (22., 9., 1.)}).outputs[0], 'Scale': 1., 'Detail': 2., 'Distortion': .5}); b1 = add(t, 'Bump', i={'Strength': .25, 'Distance': .0035, 'Height': cr.outputs['Fac']}); return add(t, 'Bump', i={'Strength': .7, 'Distance': .0008, 'Height': s.sewn(t, .125)[1], 'Normal': b1.outputs[0]}).outputs[0]
        return s.cloth('brocade', body, bump)
    def gathers(s, t, k=.55, more=None):
        """the soft upright folds of cloth gathered at a waist"""
        u = add(t, 'UVMap', uv_map='UVMap').outputs[0]; n1 = add(t, 'TexNoise', i={'Vector': add(t, 'Mapping', i={'Vector': u, 'Scale': (30., 1.1, 1.)}).outputs[0], 'Scale': 1., 'Detail': 2.}); n2 = add(t, 'TexNoise', i={'Vector': add(t, 'Mapping', i={'Vector': u, 'Scale': (95., 2.2, 1.)}).outputs[0], 'Scale': 1., 'Detail': 1.}); h_ = add(t, 'Math', operation='MULTIPLY_ADD', i={0: n2.outputs['Fac'], 1: .30, 2: n1.outputs['Fac']}); return add(t, 'Bump', i={'Strength': k, 'Distance': .020, 'Height': h_.outputs[0], **({'Normal': more} if more is not None else {})}).outputs[0]
    def silk(s, r, bloom):
        """one colour running into the other down it (a-b, and how long in centimetres), thinning out at its hem. With `bloom` a bodice, sewn with blossoms towards its top in the colour it runs into"""
        q = (s.O.get('dress') or r).split('-'); a, b = lin(q[0]), lin(q[1] if len(q) > 1 else q[0]); ln = float(q[2])/100 if len(q) > 2 and float(q[2]) < 400 else None
        down = lambda t: add(t, 'SeparateXYZ', i={0: add(t, 'UVMap', uv_map='UVMap').outputs[0]}).outputs[1]
        def where(t): f = add(t, 'MapRange', interpolation_type='SMOOTHSTEP', i={0: down(t), 1: -.03, 2: -.13, 3: 0., 4: 1.}).outputs[0]; return add(t, 'Math', operation='MULTIPLY', i={0: s.sewn(t)[1], 1: f}).outputs[0]
        def body(t):
            f = add(t, 'MapRange', interpolation_type='SMOOTHSTEP', i={0: down(t), 1: -.17 if bloom else .1*(ln or .6), 2: -.02 if bloom else (ln or .6), 3: 0., 4: 1.}); x = add(t, 'Mix', data_type='RGBA'); t.links.new(f.outputs[0], x.inputs[0]); x.inputs[6].default_value, x.inputs[7].default_value = a, b; o = {'Base Color': x.outputs[2], 'Roughness': .42, 'Specular IOR Level': .5, 'Sheen Weight': .5, 'Sheen Roughness': .35, 'Subsurface Weight': .25, 'Subsurface Scale': .004}
            if bloom:
                sh, on = s.sewn(t)[0], where(t); th = add(t, 'Mix', data_type='RGBA'); t.links.new(sh, th.inputs[0]); th.inputs[6].default_value = tuple(v*.50 for v in b[:3])+(1,); th.inputs[7].default_value = tuple(min(1, v*1.10+.10) for v in b[:3])+(1,); y = add(t, 'Mix', data_type='RGBA'); t.links.new(on, y.inputs[0]); t.links.new(x.outputs[2], y.inputs[6]); t.links.new(th.outputs[2], y.inputs[7]); o['Base Color'] = y.outputs[2]; o['Metallic'] = add(t, 'Math', operation='MULTIPLY', i={0: on, 1: .45}).outputs[0]; o['Roughness'] = add(t, 'MapRange', i={0: on, 1: 0., 2: 1., 3: .42, 4: .27}).outputs[0]
            return o
        def bump(t):
            n = add(t, 'TexNoise', i={'Vector': add(t, 'Mapping', i={'Vector': add(t, 'UVMap', uv_map='UVMap').outputs[0], 'Scale': (36., 9., 1.)}).outputs[0], 'Scale': 1., 'Detail': 3., 'Distortion': .5}); w = add(t, 'Bump', i={'Strength': .3, 'Distance': .003, 'Height': n.outputs['Fac']}); return s.gathers(t, .50, w.outputs[0]) if not bloom else add(t, 'Bump', i={'Strength': .8, 'Distance': .0012, 'Height': where(t), 'Normal': w.outputs[0]}).outputs[0]
        def see(t): return add(t, 'MapRange', interpolation_type='SMOOTHSTEP', i={0: down(t), 1: ln*.66, 2: ln*.98, 3: 1., 4: 0.}).outputs[0]
        return s.cloth('silk '+r, body, bump, see if ln and not bloom else None)
    def net(s, kind, r):
        """fine net: hardly there seen straight on, white where it folds or turns away; silver blossoms sewn on it, many at the hem of a skirt, and here and there a point of light"""
        q = r.split('-'); a, b = lin(q[0] if len(q[0]) == 6 else 'f2f4fb'), lin(q[1] if len(q) > 1 else (q[0] if len(q[0]) == 6 else 'f2f4fb')); ln = float(q[2])/100 if len(q) > 2 else .95; down = lambda t: add(t, 'SeparateXYZ', i={0: add(t, 'UVMap', uv_map='UVMap').outputs[0]}).outputs[1]
        def where(t):
            sh, on = s.sewn(t, .085 if kind == 'veil' else .115)
            # (which of them are there: a slow noise lets more through further down)
            n = add(t, 'TexNoise', i={'Vector': add(t, 'UVMap', uv_map='UVMap').outputs[0], 'Scale': 7.}).outputs['Fac']; y = add(t, 'MapRange', i={0: down(t), 1: .45*ln, 2: ln, 3: .26, 4: .62}).outputs[0] if kind != 'veil' else .62; k = add(t, 'Math', operation='LESS_THAN', i={0: n, 1: y}).outputs[0]; return sh, add(t, 'Math', operation='MULTIPLY', i={0: on, 1: k}).outputs[0]
        def body(t):
            f = add(t, 'MapRange', interpolation_type='SMOOTHSTEP', i={0: down(t), 1: .12*ln, 2: ln, 3: 0., 4: 1.}); x = add(t, 'Mix', data_type='RGBA'); t.links.new(f.outputs[0], x.inputs[0]); x.inputs[6].default_value, x.inputs[7].default_value = a, b; sh, on = where(t); th = add(t, 'Mix', data_type='RGBA'); t.links.new(sh, th.inputs[0]); th.inputs[6].default_value = (.42, .48, .62, 1); th.inputs[7].default_value = (.93, .95, 1., 1); y = add(t, 'Mix', data_type='RGBA'); t.links.new(on, y.inputs[0]); t.links.new(x.outputs[2], y.inputs[6]); t.links.new(th.outputs[2], y.inputs[7]); return {'Base Color': y.outputs[2], 'Roughness': add(t, 'MapRange', i={0: on, 1: 0., 2: 1., 3: .6, 4: .30}).outputs[0], 'Metallic': add(t, 'Math', operation='MULTIPLY', i={0: on, 1: .35}).outputs[0], 'Sheen Weight': .8, 'Sheen Roughness': .4}
        def see(t):
            f = add(t, 'LayerWeight', i={'Blend': .5}).outputs['Facing']; pw = add(t, 'Math', operation='POWER', i={0: f, 1: 1.25}); base = add(t, 'MapRange', i={0: pw.outputs[0], 1: 0., 2: 1., 3: .04 if kind == 'veil' else .18, 4: .55 if kind == 'veil' else .85}); v = add(t, 'TexVoronoi', feature='F1', i={'Vector': add(t, 'UVMap', uv_map='UVMap').outputs[0], 'Scale': 46.}); v.voronoi_dimensions = '2D'; d_ = add(t, 'Math', operation='LESS_THAN', i={0: v.outputs['Distance'], 1: .05}); on = add(t, 'Math', operation='MULTIPLY', i={0: where(t)[1], 1: .94}); m1 = add(t, 'Math', operation='MAXIMUM', i={0: base.outputs[0], 1: d_.outputs[0]}); return add(t, 'Math', operation='MAXIMUM', i={0: m1.outputs[0], 1: on.outputs[0]}).outputs[0]
        return s.cloth(f'{kind} {r}', body, (lambda t: s.gathers(t, .60)) if kind != 'veil' else None, see)
    # ------------------------------------------------------------ hair
    def hair(s):
        O = s.O; p0, take, each, s.hp, s.b0, s.b1, w_, names = strands(O.get('thin', 4), O.get('front', .055)); r = np.random.default_rng(4); r.random(len(p0)//24+1)
        # (one in `thin` of them drawn, thicker by as much)
        if O.get('fine', 1) > 1: each, w_ = s.finer_hair(O['fine'], O.get('frizz', 1.), each, w_); take = np.repeat(take, O['fine'])
        s.hw = w_[..., None]; nm = list(s.M['bones']); s.hb = [nm.index(q) for q in names]; n, k = s.hp.shape[:2]; hc = bpy.data.hair_curves.new('hair'); hc.add_curves([k]*n); u = np.linspace(0, 1, k); rad = O.get('hair_mm', .05)/1000*np.interp(u, [0, .04, .7, 1.], [.75, 1., .85, .25]); R_ = rad[None]*np.sqrt(each)[:, None]*r.uniform(.8, 1.2, (n, 1)); hc.points.foreach_set('radius', R_.astype(np.float32).ravel())
        # (a guide's hairs are nearly of one colour and the next guide's a little darker or lighter: from across a room that's what says hair)
        at = take//24; lk = r.random(at.max()+1)[at]*.7+r.random((at.max()+1)*4)[at*4+np.arange(n) % 4]*.3; q_ = hc.attributes.new('lock', 'FLOAT', 'CURVE'); q_.data.foreach_set('value', lk.astype(np.float32))
        # (and the strands within a lock, a millimetre or two of hairs that lie together: each catches the light a little higher or lower on her, which near by is what hair looks like)
        ts = r.random((at.max()+1)*6)[at*6+(take//4) % 6]; q_ = hc.attributes.new('tress', 'FLOAT', 'CURVE'); q_.data.foreach_set('value', ts.astype(np.float32))
        m, t, o = nodes('hair'); lk = add(t, 'Attribute', attribute_name='lock').outputs['Fac']; way = lambda mid, by: add(t, 'MapRange', i={0: lk, 1: 0., 2: 1., 3: mid-by, 4: mid+by}).outputs[0]; ml = O.get('melanin', .93); st = O.get('streak', .15)
        h = add(t, 'BsdfHairPrincipled', model='CHIANG', parametrization='MELANIN', i={'Melanin': way(ml-st*.35, st), 'Melanin Redness': O.get('red', .30), 'Roughness': way(O.get('hr', .18), st*.25), 'Radial Roughness': O.get('hrr', .30), 'Random Color': .22, 'Random Roughness': .2, 'IOR': 1.55, 'Offset': add(t, 'MapRange', i={0: add(t, 'Attribute', attribute_name='tress').outputs['Fac'], 1: 0., 2: 1., 3: math.radians(2.6-O.get('tress', 0.)), 4: math.radians(2.6+O.get('tress', 0.))}).outputs[0]}); t.links.new(h.outputs[0], o.inputs[0]); hc.materials.append(m); s.hob = bpy.data.objects.new('hair', hc); s.S.collection.objects.link(s.hob); s.S.cycles_curves.shape = 'RIBBONS'; s.S.cycles_curves.subdivisions = 2; s.pose_hair(0)
    def finer_hair(s, n, frizz, each, w):
        """each hair of them `n` finer ones, a little apart and each with its own small waves; a few that got away: for when she's near"""
        r = np.random.default_rng(8); m, k = s.hp.shape[:2]; u = np.linspace(0, 1, k); M = m*n; way = lambda a: r.normal(0, 1, (M, 3))[:, None]*a[None, :, None]
        d = way(np.interp(u, [0, .1, .5, 1.], [.00035, .0008, .0011, .0022]))*frizz**.5
        for f0, a in ((2.2, .0009), (5., .0006), (11., .00028)): f, ph = f0*r.uniform(.7, 1.4, (M, 1, 3)), r.uniform(0, 6.283, (M, 1, 3)); d += np.sin(6.283*f*u[None, :, None]+ph)*r.normal(0, a, (M, 1, 3))*np.interp(u, [0, .12, 1.], [0, 1., 1.6])[None, :, None]*frizz
        away = r.random(M) < .035; d[away] *= np.interp(u, [0, .2, 1.], [1., 2.2, 3.6])[None, :, None]; s.hp = (np.repeat(s.hp, n, 0)+d).astype(np.float32); s.b0, s.b1 = np.repeat(s.b0, n, 0), np.repeat(s.b1, n, 0); return np.repeat(each, n)/n, np.repeat(w, n, 0)
    def pose_hair(s, t):
        q, v = s.both(lambda t: s.hairs(np.asarray(s.Z['bones'][t])), t); d = s.hob.data; d.points.foreach_set('position', up(q).astype(np.float32).ravel())
        if v is not None: s.fast(d, v.reshape(-1, 3))
        d.update_tag()
    def hairs(s, B):
        B = B[s.hb]; q = np.empty_like(s.hp)
        for i in range(0, len(q), 6000): j = slice(i, i+6000); p = np.concatenate([s.hp[j], np.ones((*s.hp[j].shape[:2], 1), np.float32)], -1); q[j] = np.einsum('mkij,mkj->mki', B[s.b0[j]], p)[..., :3]*(1-s.hw[j])+np.einsum('mkij,mkj->mki', B[s.b1[j]], p)[..., :3]*s.hw[j]
        return q
    # ------------------------------------------------------------ the light on her, the camera
    def area(s, at, to, size, watt, col, group):
        l = bpy.data.lights.new(group, 'AREA'); l.shape = 'DISK'; l.size = size; l.energy = watt; l.color = col[:3]; q = bpy.data.objects.new(group, l); at, to = Vector(up(np.array(at, float))), Vector(up(np.array(to, float))); q.location = at; q.rotation_euler = (to-at).to_track_quat('-Z', 'Y').to_euler(); s.S.collection.objects.link(q); q.lightgroup = group; q.visible_camera = False; s.rig = getattr(s, 'rig', []); s.rig.append((q, at)); return q
    def light(s):
        # (`split`, to find their balance: each light a picture of its own)
        O = s.O; L = {'key': 56, 'key_size': .75, 'key_at': (-.45, .85, 2.25), 'fill': 16, 'under': 9, 'rim': 60, 'top': 9, 'room': .22, 'eye': 7, **O.get('light', {})}; vl = s.S.view_layers[0]; one = (lambda n: n) if O.get('split') else (lambda n: 'rim' if n == 'rim' else 'base'); s.groups = ('key', 'fill', 'under', 'top', 'eye', 'room', 'rim') if O.get('split') else ('base', 'rim'); [vl.lightgroups.add(name=n) for n in s.groups]; e = O.get('eyes', 1.60); face = (0, e-.02, .05); body = (0, e-.45, 0); k = L['key_at']
        # (a beauty dish above the camera, its light coming down on her cheekbones; a soft one low in front; a hair light)
        s.area((k[0], e+k[1], k[2]), (0, e-.18, 0), L['key_size'], L['key'], lin('fff1e6'), one('key')); s.area((1.9, e+.05, 2.3), body, 1.7, L['fill'], lin('ffe9ec'), one('fill')); s.area((.1, e-1.0, 2.1), (0, e-.3, 0), 1.2, L['under'], lin('ffe6da'), one('under')); s.area((.15, e+1.25, -.75), (0, e, 0), .7, L['top'], lin('fff0e4'), one('top'))
        # (what her eyes mirror: a window up on one side, a low soft one: only the wet of her eyes sees them)
        only = bpy.data.collections.new('wet'); [only.objects.link(s.obs[f'wet{e_}']) for e_ in range(2)]
        for e_ in range(2): s.obs[f'wet{e_}'].lightgroup = one('eye')     # (its glint is light too: of no group, it was in neither picture)
        for at, sz, sy, w_ in (((-.42, e+.55, .95), .55, .70, L['eye']), ((.55, e-.38, 1.0), .7, .28, L['eye']*.10)):
            q = s.area(at, (0, e, .08), sz, w_, lin('fdfaff'), one('eye')); q.data.shape = 'RECTANGLE'; q.data.size_y = sy; q.light_linking.receiver_collection = only
        s.area((-1.75, e+.45, -1.6), (0, e-.4, 0), .75, L['rim'], (1, 1, 1), 'rim'); s.area((1.85, e+.35, -1.6), (0, e-.4, 0), .75, L['rim'], (1, 1, 1), 'rim')
        w = bpy.data.worlds.new('w'); s.S.world = w; w.use_nodes = True; b = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); b.inputs[0].default_value = lin('8a86a6'); b.inputs[1].default_value = L['room']; w.lightgroup = one('room')
    def camera(s):
        """where the TV page's own camera stands (Dancer3D.tsx): she's as big on the stage as the figure drawn there; HIGH_M in film/draw.ts is what it sees at her feet"""
        O = s.O; cam = bpy.data.cameras.new('c'); co = s.co = bpy.data.objects.new('c', cam); s.S.collection.objects.link(co); s.S.camera = co; cam.sensor_fit = 'VERTICAL'; cam.clip_start = .05; x, y, z, tx, ty, fov = O.get('cam', CAM); at, to = Vector(up(np.array([x, y, z], float))), Vector(up(np.array([tx, ty, 0.], float))); co.location = at; co.rotation_euler = (to-at).to_track_quat('-Z', 'Y').to_euler(); cam.angle = math.radians(fov)
        s.box = s.Z.get('box')
        if s.box is not None: e = s.M['eye_at']; co.location = Vector(up(np.array(e, float))); co.rotation_euler = Vector((0, 1, 0)).to_track_quat('-Z', 'Z').to_euler(); s.aim(0)
        if O.get('dof'): cam.dof.use_dof = True; cam.dof.focus_distance = (co.location-Vector(up(np.array([0, O.get('eyes', 1.6), .09])))).length; cam.dof.aperture_fstop = O['dof']
    def lit(s, t):
        """the lights go with her, a little after her (left where she dances, she walked out of them)"""
        if not hasattr(s, 'floor'): from box import even; s.floor = even(s.Z['ground'].astype(float), 7.)
        x, z = s.floor[t]
        for q, at in s.rig: q.location = at+Vector((x, -z, 0))
    def aim(s, t):
        """the camera where it stands, seeing just this frame's part of what it sees (box.py)"""
        c, (x, y, h) = s.co.data, s.box[t]; c.angle = 2*math.atan(h/2/s.M['eye_at'][2]); c.shift_x, c.shift_y = x/h, y/h
    def layers(s):
        """the two lights' pictures, each cleaned of its noise, as they are (linear)"""
        S = s.S; vl = S.view_layers[0]; vl.cycles.denoising_store_passes = True; soft = s.O.get('shutter', .4); vl.use_pass_vector = vl.use_pass_z = True; g = bpy.data.node_groups.new('c', 'CompositorNodeTree'); S.compositing_node_group = g; r = g.nodes.new('CompositorNodeRLayers'); r.scene = S; bpy.context.view_layer.update(); outs = {o.name: o for o in r.outputs}; s.fo = []
        for n in s.groups:
            src = next(o for k, o in outs.items() if k.lower().replace(' ', '_') == f'combined_{n}'); d = g.nodes.new('CompositorNodeDenoise'); g.links.new(src, d.inputs['Image']); g.links.new(outs['Denoising Albedo'], d.inputs['Albedo']); g.links.new(outs['Denoising Normal'], d.inputs['Normal']); d.inputs['Prefilter'].default_value = s.O.get('prefilter', 'Fast'); f = g.nodes.new('CompositorNodeOutputFile'); f.format.media_type = 'IMAGE'; f.format.file_format = 'OPEN_EXR'; f.format.color_mode = 'RGBA'; f.format.color_depth = '16'; f.format.exr_codec = 'ZIP'; f.file_output_items.new('RGBA', n); a = g.nodes.new('CompositorNodeSetAlpha'); a.mode if False else None
            g.links.new(d.outputs[0], a.inputs['Image']); g.links.new(outs['Alpha'], a.inputs['Alpha']); end = a.outputs[0]
            # (what a film camera's open shutter does to what moves: from how far each point went, not by tracing it, which takes twice as long)
            if soft: q = g.nodes.new('CompositorNodeVecBlur'); g.links.new(end, q.inputs['Image']); g.links.new(outs['Vector'], q.inputs['Speed']); g.links.new(next(o for k, o in outs.items() if k in ('Depth', 'Z')), q.inputs['Z']); q.inputs['Samples'].default_value = 32; q.inputs['Shutter'].default_value = soft; end = q.outputs[0]
            g.links.new(end, f.inputs[0]); s.fo.append((f, n))
        # (and where each place of the picture goes till the next frame, for the page to draw what's between two frames)
        f = g.nodes.new('CompositorNodeOutputFile'); f.format.media_type = 'IMAGE'; f.format.file_format = 'OPEN_EXR'; f.format.color_mode = 'RGBA'; f.format.color_depth = '16'; f.format.exr_codec = 'ZIP'; i = f.file_output_items.new('VECTOR', 'vec'); i.vector_socket_dimensions = 4; g.links.new(outs['Vector'], f.inputs[0]); s.fo.append((f, 'vec'))
    def gown(s):
        if s.G is None: return
        Q, P = s.G['Q'].astype(int), s.G['P'][0].astype(float); o = s.obs['gown'] = s.mesh('gown', P, Q, s.G['uv'].reshape(-1, 2), {}, [s.mat('satin:'+s.O['dress'])]); m = o.modifiers.new('thick', 'SOLIDIFY'); m.thickness = .0011; m.offset = -1.; s.iron(Q, len(P), s.O.get('iron', 12)); s.move('gown', P)
    def iron(s, Q, n, times):
        """the gown's cloth without the small dents its simulation leaves, one to each of its triangles: every point a little towards its neighbours; along an edge of the cloth only towards the edge's own"""
        from scipy.sparse import coo_matrix, diags, identity; e = np.sort(np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 0]]]), 1); e, c = np.unique(e, axis=0, return_counts=True); rim = e[c == 1]; on = np.zeros(n, bool); on[rim] = True; inner = np.concatenate([e, e[:, ::-1]]); inner = inner[~on[inner[:, 0]]]; edge = np.concatenate([rim, rim[:, ::-1]]); w = np.concatenate([inner, edge]); A = coo_matrix((np.ones(len(w)), (w[:, 0], w[:, 1])), (n, n)).tocsr(); A = diags(1/np.maximum(np.asarray(A.sum(1)).ravel(), 1))@A; I = identity(n, format='csr'); K = I; S1, S2 = .5*I+.5*A, 1.52*I-.52*A
        for _ in range(times): K = S2@(S1@K)     # (out and a little back, so it doesn't shrink)
        s.sub['gown'] = K.tocsr() if s.sub.get('gown') is None else (s.sub['gown']@K).tocsr()
    def frame(s, t):
        """her at frame t of the take"""
        if s.box is not None: s.aim(t); s.lit(t)
        s.pose_person(t); s.pose_eyes(t); s.pose_hair(t)
        for n, k, fi in s.simple: s.move(n, *s.both(lambda t: s.off_her(n, k, s.at(k, t)[fi], t), t))
        if s.G is not None: s.move('gown', *s.both(lambda t: s.G['P'][t].astype(float), t))
    def where(s):
        """the part of the picture she's in, with room for what's soft round her, in pixels from its left and its top (whole eights: what's drawn is the same cut or not)"""
        S = s.S; w, h = S.render.resolution_x, S.render.resolution_y; M = np.array(s.co.matrix_world.inverted()); k = h/2/math.tan(s.co.data.angle/2); sx, sy = s.co.data.shift_x*h, s.co.data.shift_y*h; lo, hi = [], []
        for n, o in s.obs.items():
            if o.type != 'MESH' or n.startswith('wet'): continue
            x = np.empty(len(o.data.vertices)*3, np.float32); o.data.vertices.foreach_get('co', x); x = x.reshape(-1, 3)[::3]@M[:3, :3].T+M[:3, 3]; x = x[x[:, 2] < -.05]; q = np.stack([w/2-x[:, 0]/x[:, 2]*k-sx, h/2+x[:, 1]/x[:, 2]*k+sy], 1); lo.append(q.min(0)); hi.append(q.max(0))
        x = np.empty(len(s.hob.data.points)*3, np.float32); s.hob.data.points.foreach_get('position', x); x = x.reshape(-1, 3)[::7]@M[:3, :3].T+M[:3, 3]; q = np.stack([w/2-x[:, 0]/x[:, 2]*k-sx, h/2+x[:, 1]/x[:, 2]*k+sy], 1); lo.append(q.min(0)); hi.append(q.max(0))
        a, b = np.min(lo, 0)-20, np.max(hi, 0)+20; a = np.maximum(np.floor(a/8)*8, 0).astype(int); b = np.minimum(np.ceil(b/8)*8, [w, h]).astype(int); return int(a[0]), int(a[1]), int(b[0]), int(b[1])
    def shoot(s, out):
        d, b = os.path.split(os.path.abspath(out)); os.makedirs(d, exist_ok=True)
        for f, n in s.fo: f.directory = d; f.file_name = b+'.'
        r = s.S.render; w, h = r.resolution_x, r.resolution_y; x0, y0, x1, y1 = s.where() if s.O.get('cut', True) else (0, 0, w, h); r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0/w, x1/w, 1-y1/h, 1-y0/h; json.dump([x0, y0, x1, y1, w, h], open(out+'.json', 'w'))
        s.S.render.use_compositing = True; s.S.render.compositor_device = 'CPU'; s.S.render.filepath = '/tmp/_x.png'; bpy.ops.render.render(write_still=False)
