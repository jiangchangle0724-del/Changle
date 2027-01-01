"""A silk gown cut, sewn and danced: python3 gown.py name [json dials]: WORK/name.take.npz -> WORK/name.gown.npz. Cut on her as she stands, its
edges the page's own gown's (her skin is cut to them: nothing it covers is anywhere in the take), then Blender's cloth over her as she
dances: every frame's points, the loop closed (a real dancer's dance, `own-…`, is no loop: once through it). Her body under it (fit.npz, ../README.md) only holds the cloth up: it's never drawn."""
import json, struct, sys, time, numpy as np
from where import *; TAKES = WORK; argv = sys.argv; sys.argv = argv[:1]
from tube import *; from wear import Wear, BONES, round_curve, ss
O = json.loads(argv[2]) if len(argv) > 2 else {}; K = np.load(TAKES/f'{argv[1]}.take.npz', allow_pickle=True); meta = json.loads(str(K['meta'])); names = meta['bones']; B = K['bones']; n = len(B); t0 = time.time()
h = Her(); w = Wear(h, 'film'); ix = [names.index(b) for b in BONES]; deg = np.radians
# ---- which bones move each place of her body, and its way from standing to the dance's first frame
use = np.where(h.on)[0]; bw = w.split(h.v[use], h.A[use][:, w.B]); arms = (h.fam('LeftForeArm')+h.fam('LeftHand')+h.fam('RightForeArm')+h.fam('RightHand'))[use]; hd = h.w('Head')[use]; F = h.t[h.on[h.t].all(1)]; mp = np.full(len(h.v), -1); mp[use] = np.arange(len(use)); F = mp[F]; keep = (arms[F] < .3).all(1) & (hd[F] < .5).all(1); F = F[keep]; u, inv = np.unique(F, return_inverse=True); F = inv.reshape(-1, 3); body_v = h.v[use][u]; body_w = bw[u]; print('body', len(body_v), 'points it meets')
def skin(M, p, wt): q = np.concatenate([p, np.ones((len(p), 1))], 1); return np.einsum('vb,bij,vj->vi', wt, M[ix][:, :3], q, optimize=True)
from scipy.spatial.transform import Rotation as Ro, Slerp
def between(k):
    """k 0: as she stands; 1: the dance's first frame"""
    M = np.tile(np.eye(4), (len(names), 1, 1)); 
    for i in range(len(names)): R1 = Ro.from_matrix(B[0][i][:3, :3]); R = Slerp([0, 1], Ro.concatenate([Ro.identity(), R1]))(k); p = REST[i]; p1 = B[0][i][:3, :3]@p+B[0][i][:3, 3]; M[i, :3, :3] = R.as_matrix(); M[i, :3, 3] = p*(1-k)+p1*k-R.as_matrix()@p
    return M
REST = np.zeros((len(names), 3)); T_ = h.T
for i, nm in enumerate(names):
    j = nm.replace('ArmTop', 'Arm').replace('ForeArmRoll', 'ForeArm').replace('ForeArmTip', 'ForeArm').replace('ArmRoll', 'Arm').replace('UpLegTop', 'UpLeg').replace('UpLegRoll', 'UpLeg')
    REST[i] = T_[j] if j in T_ else T_['Head']
# ---- the cut: rows down, columns round. Its top edge the page's own
N = O.get('round', 120); T = trunk(h, .80, 1.455); T.hull(np.interp(T.C[:, 1], [.8, .95, 1.02, 1.10, 1.16, 1.24, 1.30, 1.40], [.8, .8, .35, .25, .5, .85, .6, 0])); yc = T.C[:, 1]; U = lambda y: np.interp(-np.asarray(y), -yc, T.u)
edge = O.get('edge') or {0: 1.172, 6: 1.190, 11: 1.250, 16: 1.310, 20: 1.349, 25: 1.363, 38: 1.370, 46: 1.370, 54: 1.359, 72: 1.319, 90: 1.289, 115: 1.248, 140: 1.178, 165: 1.098, 180: 1.083}; edge = {float(k): v for k, v in edge.items()}
slit = O.get('slit', [32, .72]); a = np.arange(N)/N*2*np.pi; a = a+(deg(slit[0])-a[np.argmin(np.abs(a-deg(slit[0])))]) if slit else a; cs = int(np.argmin(np.abs(a-deg(slit[0])))) if slit else -1
top = round_curve(edge); yh = .905; hem = O.get('hem', .035); flare = O.get('flare', 2.9); drop = O.get('train', .10); g1, g2 = O.get('mesh', [.0112, .0165])
ys = np.r_[np.arange(1.379, yh, -g1), yh]; m1 = len(ys); m2 = int(round((yh-hem)/g2)); rows = m1+m2; P = np.zeros((rows, N, 3)); A2 = np.tile(a, (rows, 1)); Y2 = np.zeros((rows, N)); R1 = .135     # (metres round her for a radian, near enough)
for i in range(m1): Y2[i] = ys[i]
# what lies near the edge of the cut is set on it, whichever way is shorter
da = 1e-3; f_ = lambda y, x: top(x)-y; gy = -1.; 
for _ in range(3):
    ph = f_(Y2[:m1], A2[:m1]); ga = (top(A2[:m1]+da)-top(A2[:m1]-da))/(2*da)/R1; gn = np.sqrt(1+ga**2); dist = ph/gn; near_ = np.abs(dist) < g1*.42; Y2[:m1] = np.where(near_, Y2[:m1]+dist/gn, Y2[:m1]); A2[:m1] = np.where(near_, A2[:m1]-dist*ga/gn/R1, A2[:m1])
for i in range(m1): P[i] = T.at(U(Y2[i]), A2[i], .003)
hip = P[m1-1]; ctr = hip.mean(0)
for i in range(1, m2+1): k = i/m2; f = 1+(flare-1)*k**1.6; d = hip-ctr; d[:, 1] = 0; r0 = np.linalg.norm(d, axis=1, keepdims=True); round_ = d/r0*(r0.mean()*.35+r0*.65); q = ctr+(d*(1-k)+round_*k)*min(f, 1+.62*(f-1)); q[:, 1] = hip[:, 1]-(hip[:, 1]-hem)*k*(1+drop*k*(.5-.5*np.cos(a))/max(.3, .87)); P[m1-1+i] = q; Y2[m1-1+i] = q[:, 1]
arm_ = h.fam('LeftForeArm')+h.fam('LeftHand')+h.fam('RightForeArm')+h.fam('RightHand')+h.w('LeftArm', 'RightArm')*(h.v[:, 1] < 1.2); P = w.clear(P, O.get('off', .0048), faces=h.t[h.on[h.t].all(1) & (arm_[h.t] < .3).all(1)], passes=4); 
# (pushed out of her, its rows came to lie two to a place across her hips, and it hung there in a crease: evened out, its rows set apart again)
e_ = lambda X, a_, b_: np.stack([gaussian_filter(np.concatenate([X[:, -8:], X, X[:, :8]], 1)[..., z], (a_, b_), mode='nearest')[:, 8:-8] for z in range(3)], -1)
for _ in range(3):
    S_ = e_(P, 3.2, 1.6); k_ = ss(-Y2, -1.16, -1.06)[..., None]; P = P*(1-k_)+S_*k_; q_ = P.reshape(-1, 3); fb = h.t[h.on[h.t].all(1) & (arm_[h.t] < .3).all(1)]; c_, n_, _, _ = closest(q_, h.v, fb, h.n, k=16); d_ = ((q_-c_)*n_).sum(1); far_ = np.linalg.norm(q_-c_, axis=1) > .05; m_ = np.where(far_, 0, np.maximum(.0040-d_, 0)); P = P+(n_*m_[:, None]).reshape(P.shape)
j0 = int(np.argmin(np.abs(ys-1.13)))
for i in range(N):
    q_ = P[j0:, i]; l_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q_, axis=0), axis=1))]; st = np.r_[0, np.cumsum(np.where(np.arange(len(q_)-1)+j0 < m1-1, g1, g2))]; st = st/st[-1]*l_[-1]; P[j0:, i] = np.column_stack([np.interp(st, l_, q_[:, z]) for z in range(3)])
V = np.concatenate([np.zeros((1, N)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), 0)]); js = int(np.argmin(np.abs(P[:, cs, 1]-slit[1]))) if slit else rows
# triangles, their long sides turning each way by turns; the slit is a column with two sides from its height down; what crosses the edge is cut there
idx = np.arange(rows*N).reshape(rows, N); pts = [x for x in P.reshape(-1, 3)]; uvs = [np.array([x*.14, y]) for x, y in zip(A2.ravel(), V.ravel())]; phi = np.where(np.arange(rows)[:, None] < m1, f_(Y2, A2), 1.).ravel().tolist(); par = [(k//N, k%N) for k in range(rows*N)]; extra = {}
if slit:
    for j in range(js+1, rows): extra[j] = len(pts); pts.append(P[j, cs]); uvs.append(uvs[idx[j, cs]]); phi.append(1.); par.append((j, cs))
Q = []; made = {}
def cross(p, q):
    k = (min(p, q), max(p, q))
    if k not in made: t_ = phi[p]/(phi[p]-phi[q]); made[k] = len(pts); pts.append(pts[p]*(1-t_)+pts[q]*t_); d_ = uvs[q]-uvs[p]; uvs.append(uvs[p]+d_*t_); phi.append(0.); par.append(par[p] if phi[p] > phi[q] else par[q])
    return made[k]
E_ = g1*.05
for j in range(rows-1):
    for i in range(N):
        i1 = (i+1) % N; A_, B_, C_, D_ = idx[j, i], idx[j, i1], idx[j+1, i1], idx[j+1, i]
        if slit and i == cs: A_, D_ = extra.get(j, A_), extra.get(j+1, D_)
        for t3 in (((A_, D_, B_), (B_, D_, C_)) if (i+j) % 2 else ((A_, D_, C_), (A_, C_, B_))):
            k_in = [phi[x] > -E_ for x in t3]
            if all(k_in): Q.append(t3); continue
            if not any(phi[x] > E_ for x in t3): continue
            po = []
            for z in range(3):
                x, y = t3[z], t3[(z+1) % 3]
                if phi[x] > -E_: po.append(x)
                if (phi[x] > E_ and phi[y] < -E_) or (phi[x] < -E_ and phi[y] > E_): po.append(cross(x, y))
            for z in range(1, len(po)-1): Q.append((po[0], po[z], po[z+1]))
Q = np.array(Q, int); pts = np.array(pts); uvs = np.array(uvs); par = np.array(par); used, inv = np.unique(Q, return_inverse=True); Q = inv.reshape(-1, 3); pts, uvs, par = pts[used], uvs[used], par[used]; phi = np.array(phi)[used]
uvQ = uvs[Q].copy(); wr = uvQ[..., 0].max(1)-uvQ[..., 0].min(1) > .4; uvQ[wr, :, 0] = np.where(uvQ[wr, :, 0] < .44, uvQ[wr, :, 0]+2*np.pi*.14, uvQ[wr, :, 0]); row = par[:, 0]
from mesh import edges as open_edges
e0 = np.unique(open_edges(Q)); e0 = e0[pts[e0][:, 1] > .95]; from scipy.spatial import cKDTree as KT; depth = KT(pts[e0]).query(pts)[0]; ar = np.linalg.norm(np.cross(pts[Q[:, 1]]-pts[Q[:, 0]], pts[Q[:, 2]]-pts[Q[:, 0]]), axis=1)/2; el = np.stack([np.linalg.norm(pts[Q[:, z]]-pts[Q[:, (z+1) % 3]], axis=1) for z in range(3)], 1); print('cut: points on its edge', len(e0), 'thinnest triangle', (2*ar/el.max(1)/el.max(1)).min().round(3), 'sides mm', np.percentile(el*1000, [0, 1, 50, 99, 100]).round(1))
cw = w.skinw(pts, None, None, ['Hips', 'Spine', 'Spine1', 'Spine2', 'LeftShoulder', 'RightShoulder', 'LeftUpLeg', 'RightUpLeg']); low_ = (cw.sum(1) < .5) | (pts[:, 1] < .86); cw[low_] = 0; cw[low_, BONES.index('Hips')] = 1; cw = w.split(pts, cw)
# (its upper half goes as the page's own bodice goes, whose edges her skin was cut to: every place on it told where on that it lies)
kd = [m['name'] for m in meta['parts']].index('dress'); dr, df, dsi, dsw = K[f'{kd}_rest'].astype(float), K[f'{kd}_idx'].astype(int), K[f'{kd}_si'].astype(int), K[f'{kd}_sw'].astype(float)
def worn(M): p = np.concatenate([dr, np.ones((len(dr), 1))], 1); return np.einsum('vk,vkij,vj->vi', dsw, M[dsi][:, :, :3], p, optimize=True)
dn = normals(dr, df); c_, nd_, dti, dba = closest(pts, dr, df, dn, k=16); dd_ = np.maximum(((pts-c_)*nd_).sum(1), .0016); byd = ss(pts[:, 1], 1.02, 1.12)*(np.linalg.norm(pts-c_, axis=1) < .03); print('goes as the page\'s bodice:', int((byd > .5).sum()), 'points; that far off it, mm', np.percentile(np.linalg.norm(pts-c_, axis=1)[byd > .5]*1000, [50, 95, 100]).round(1))
def goal(M):
    q = skin(M, pts, cw); D = worn(M); N_ = normals(D, df); t_ = df[dti]; on = (D[t_]*dba[..., None]).sum(1)+(N_[t_]*dba[..., None]).sum(1)/np.maximum(np.linalg.norm((N_[t_]*dba[..., None]).sum(1), axis=1, keepdims=True), 1e-9)*dd_[:, None]; return q*(1-byd[:, None])+on*byd[:, None]
# how firmly it's held to her: sewn along its top, less and less to her waist
y_ = pts[:, 1]; pin = np.where(depth < .012, 1., np.clip(np.interp(y_, [1.03, 1.10, 1.17, 1.26, 1.36], O.get('hold', [0., .05, .25, .75, .95])), 0, 1)); print('cloth', len(pts), 'points', len(Q), 'quads', round(time.time()-t0), 's')
# ---- the frames: a second from standing into the dance, then its loop again and again (one that's no loop: once)
own = bool(meta.get('own')); lead = O.get('lead', 20); loops = 1 if own else O.get('loops', 2); sub = O.get('sub', 4); Ms = [between(ss(np.array(k/lead), 0., 1.)) for k in range(lead)]+[B[i] for _ in range(loops) for i in range(n)]+[B[-1 if own else 0]]; Ms = [Ms[i]*(1-j/sub)+Ms[i+1]*(j/sub) for i in range(len(Ms)-1) for j in range(sub)]     # (four looks at her for every picture: a foot that goes two metres a second went through the cloth between two of them)
up = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1).astype(np.float32); inner = body_v-h.n[use][u]*O.get('in', .0008)
def pc2(f, X): open(f, 'wb').write(b'POINTCACHE2\0'+struct.pack('<iiffi', 1, X.shape[1], 0., 1., X.shape[0])+X.astype('<f4').tobytes())
T0 = str(TAKES/f'{argv[1]}.'); pc2(T0+'body.pc2', np.stack([up(skin(M, inner, body_w)) for M in Ms])); pc2(T0+'cloth.pc2', np.stack([up(goal(M)) for M in Ms])); pc2(T0+'dress.pc2', np.stack([up(worn(M)) for M in Ms])); print('frames', len(Ms), round(time.time()-t0), 's')
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.fps = int(K['fps'])*sub; S.frame_start, S.frame_end = 0, len(Ms)-1; S.gravity = (0, 0, -9.81)
def ob(name, p, f, cache):
    me = bpy.data.meshes.new(name); me.from_pydata(up(p).tolist(), [], [list(map(int, x)) for x in f]); me.update(); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); m = o.modifiers.new('mc', 'MESH_CACHE'); m.cache_format = 'PC2'; m.filepath = cache; m.frame_start = 0; m.forward_axis = 'POS_Y'; m.up_axis = 'POS_Z'; return o
bo = ob('body', inner, F, T0+'body.pc2'); co = bo.modifiers.new('c', 'COLLISION'); bo.collision.thickness_outer = O.get('skin', .0022); bo.collision.thickness_inner = O.get('inside', .02); bo.collision.cloth_friction = O.get('grip', 1.5); bo.collision.damping = .5; bo.collision.use_culling = O.get('cull', True)
do = ob('dress', dr, df, T0+'dress.pc2'); do.modifiers.new('c', 'COLLISION'); do.collision.thickness_outer = .0008; do.collision.thickness_inner = .01; do.collision.cloth_friction = O.get('grip', 1.5); do.collision.use_culling = True
fl = bpy.data.meshes.new('floor'); fl.from_pydata([(-2, -2, 0), (2, -2, 0), (2, 2, 0), (-2, 2, 0)], [], [(0, 1, 2, 3)]); fo = bpy.data.objects.new('floor', fl); S.collection.objects.link(fo); fo.modifiers.new('c', 'COLLISION'); fo.collision.thickness_outer = .003; fo.collision.cloth_friction = 6.
go = ob('gown', pts, Q, T0+'cloth.pc2'); g = go.vertex_groups.new(name='pin'); [g.add([int(i)], float(pin[i]), 'REPLACE') for i in np.where(pin > .002)[0]]; cm = go.modifiers.new('cloth', 'CLOTH'); c = cm.settings; c.quality = O.get('steps', 3); c.mass = O.get('mass', .16)*2; c.air_damping = O.get('air', .9); c.bending_model = O.get('model', 'LINEAR')
for a_, v in dict(tension_stiffness=O.get('stiff', 22.), compression_stiffness=O.get('stiff', 22.), shear_stiffness=O.get('shear', 7.), bending_stiffness=O.get('bend', .03), tension_damping=4., compression_damping=4., shear_damping=2., bending_damping=.25, vertex_group_mass='pin', pin_stiffness=O.get('sewn', 1.2)).items(): setattr(c, a_, v)
q = cm.collision_settings; q.collision_quality = O.get('meet', 4); q.distance_min = .0018; q.use_self_collision = O.get('self', True); q.impulse_clamp = O.get('clamp', 0.); q.self_distance_min = .0022; cm.point_cache.frame_start, cm.point_cache.frame_end = 0, len(Ms)-1; print('at', S.render.fps, 'a second'); print('sim', round(time.time()-t0), 's', flush=True)
out = []; back = lambda p: np.stack([p[:, 0], p[:, 2], -p[:, 1]], -1)
for f in range(len(Ms)):
    S.frame_set(f); 
    if f % sub and f < len(Ms)-1: out.append(None); continue
    e = go.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); x = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', x); out.append(back(x.reshape(-1, 3))); e.to_mesh_clear()
    if f % (O.get('say', 40)*sub) == 0: d = np.linalg.norm(out[-1]-back(np.stack([up(skin(Ms[f], pts, cw))])[0]), axis=1); print(f//sub, round(time.time()-t0), 's', 'furthest from where it was cut', d.max().round(2), flush=True)
X = np.stack(out[::sub]).astype(np.float32); a0 = len(X)-n; Y = X[a0:].copy(); k = min(14, n//4)
for i in range(0 if own else k): f = (i+1)/(k+1); f = f*f*(3-2*f); Y[n-k+i] = X[a0+n-k+i]*(1-f)+X[a0-k+i]*f
# ---- is she in it? how much of the way round each thigh the cloth goes, just under the hip and halfway down (Dec 31: a hip pushed out quickly had come through its side, and a leg went bare all the dance)
def round_leg(X, c):
    t = X[Q]; d = t[..., 1]-c[1]; k = (d.min(1) < 0) & (d.max(1) >= 0); a_ = 0.
    for t_, e_ in zip(t[k], d[k]):
        p = [(t_[i]*(1-(q := e_[i]/(e_[i]-e_[(i+1) % 3])))+t_[(i+1) % 3]*q-c)[[0, 2]] for i in range(3) if (e_[i] < 0) != (e_[(i+1) % 3] < 0)]; N_ = np.cross(t_[1]-t_[0], t_[2]-t_[0]); a_ += np.arctan2(p[0][0]*p[1][1]-p[0][1]*p[1][0], p[0]@p[1])*np.sign(N_[2]*(p[1]-p[0])[0]-N_[0]*(p[1]-p[0])[1])
    return abs(a_)/(2*np.pi)
at_ = lambda f, b: B[f][names.index(b)][:3, :3]@REST[names.index(b)]+B[f][names.index(b)][:3, 3]; out_ = [(f, s_) for f in range(0, n, 4) for s_ in ('Left', 'Right') for k in (.12, .45) if round_leg(Y[f], at_(f, s_+'UpLeg')*(1-k)+at_(f, s_+'Leg')*k) < .55]
if out_: sys.exit(f'she has come out of it: {out_[:6]}: more "meet" and "steps"')
np.savez(TAKES/f'{argv[1]}.gown.npz', P=Y, Q=Q, uv=uvQ.astype(np.float32)); print('she is in it all the way;', 'no loop' if own else 'loop closes to', np.linalg.norm(X[a0-1]-X[-1], axis=1).max().round(3), 'm; done', round(time.time()-t0), 's')
