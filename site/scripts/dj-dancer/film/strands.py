"""Her hair, every hair of it: guides grown as the page's cards are (../body/hair/grow.py), many more of them and a little rounder on her
head, each with two dozen hairs of its own. python3 strands.py [hairs to a guide] -> WORK/strands.npz: them at rest, in her own metres, and
which of her hair's bones move each point. Needs her head's and body's work (../README.md)."""
import sys, json, time; t0 = time.time()
from where import *; FILM_WORK = WORK
import grow; grow.SHAPE.update({'part': .56, 'from': 0., 'to': 5.2, 'low': .14, 'high': .86, 'corner': .42, 'uneven': .05})
from grow import *; from grow import _h, _HO, _HS
KIDS = int(sys.argv[1]) if len(sys.argv) > 1 else 24; PTS = 40
r = np.random.default_rng(3); m0 = scalp_mask(); c = b[T].mean(1); near = np.exp(-(((c-CROWN)**2).sum(1))/14.); part = np.exp(-((c[:,0]-PART)/1.3)**2)*(c[:,1]>8); side_ = np.exp(-((c[:,2]-1.2)/3.)**2)*(np.abs(c[:,0])>4.5)*(c[:,1]>3.)*(c[:,1]<10.)
base = m0*(1+1.2*near+1.0*part+.35*(c[:,2]<-3)+.8*side_)+1e-9; raw = []
def layer(n, w, lift, L, sd, full=1., **k):
    P, N, _, _ = sample(T, n, w, r); ln = r.uniform(*L, n)*np.where(P[:,1]<1, .86, 1.); raw.append((grow(P, N, L=ln, seed=sd, lift=lift, **k), full))
layer(420, base, .40, (36,46), 11); layer(700, base, .62, (43,53), 12); layer(760, base, .82, (45,55), 13); layer(620, m0*(1+2.*near+2.*part+1.2*side_)+1e-9, 1.02, (45,56), 14)
# along the parting, close together
zz = np.linspace(11.1, -3.6, 80); zig = lambda z: .10*np.sin(z*2.3)+.06*np.sin(z*5.1+1.); q0 = np.array([[PART+zig(z)+sd_*(.02+.13*k+rg.uniform(0,.05)), 20., z+.06*k] for z in zz for sd_ in (-1,1) for k in (0,1,2,3)])
for _ in range(90): D, nn = sdf(q0); q0 = q0-np.array([0,1.,0])*np.clip(D,-.5,.5)[:,None]*.8
D, nn = sdf(q0); r2 = np.random.default_rng(31); raw.append((grow(q0-nn*D[:,None], nn, L=r2.uniform(46,55,len(q0)), seed=31, lift=1.0), 1.))
x0 = np.linspace(-1., 1., 24); r3 = np.random.default_rng(37); q0 = np.column_stack([PART+x0*np.where(np.arange(24)%2,.45,1.05), np.full(24,20.), CROWN[2]-np.where(np.arange(24)%2,.25,1.5)+r3.uniform(-.25,.25,24)])
for _ in range(90): D, nn = sdf(q0); q0 = q0-np.array([0,1.,0])*np.clip(D,-.5,.5)[:,None]*.8
D, nn = sdf(q0); raw.append((grow(q0-nn*D[:,None], nn, L=r3.uniform(46,54,24), seed=37, lift=.74, az=np.pi*(1-.16*np.abs(x0)), part=.42*np.abs(x0)), 1.))
# what frames her face, and a curtain fringe
H0 = cv2.resize(np.load(R/'albedo.npz')['hair'], (512,512), interpolation=cv2.INTER_AREA)/255.; f0 = ft[sk][keepT]; uv0 = d['vt'][f0].mean(1); fc0 = uv0[:,0]<=1; g0 = np.hypot(cv2.Sobel(H0,cv2.CV_64F,1,0), cv2.Sobel(H0,cv2.CV_64F,0,1)); g0 = cv2.GaussianBlur(g0,(0,0),5); g0 /= g0.max(); q1 = np.zeros(len(T)); q1[fc0] = g0[np.clip(((1-uv0[fc0,1])*512).astype(int),0,511), np.clip((uv0[fc0,0]*512).astype(int),0,511)]; fw = m0*(q1>.22)*(c[:,2]>1.)*(c[:,1]>5.)+1e-9
P, N, _, _ = sample(T, 150, fw, r); u_ = np.argsort(np.argsort(-P[:,1]))/150.; raw.append((grow(P, N, L=r.uniform(45,55,150), seed=41, lift=.80, az=A0+np.radians(.5+24.*(1-u_)*r.uniform(.4,1.,150))), 1.))
bw = q1*((np.abs(c[:,0]-PART)<3.4)&(np.abs(c[:,0]-PART)>.12)&(c[:,1]>7.5)&(c[:,2]>1.5)&(m0>.5))+1e-12; NB = 90; P, N, _, _ = sample(T, NB, bw, r); far_ = np.clip(np.abs(P[:,0]-PART)/3.4, 0, 1); g = grow(P, N, L=r.uniform(15.5,22.5,NB)+2.5*far_, seed=43, lift=1.12, az=np.radians(38.+10.*far_+r.uniform(-3.,3.,NB))); G = g[0]; u = np.linspace(0,1,G.shape[1])[None]; sg_ = np.where(P[:,0]>PART,1.,-1.)[:,None]; G[...,0] += sg_*(2.1*u**4+.45*np.sin(u*np.pi)); G[...,2] += .75*u**3+.35*np.sin(u*np.pi); raw.append((g, 0.))
G_, ids = curl(raw); G = np.concatenate(G_); own = np.concatenate(ids); full = np.concatenate([np.full(len(q), f) for q, (_, f) in zip(G_, raw)]); print('guides', G.shape, round(time.time()-t0), 's')
# ---- children: each guide's own, set round it where it grows, drawn together towards its end
n = len(G); s = np.concatenate([np.zeros((n,1)), np.cumsum(np.linalg.norm(np.diff(G,axis=1),axis=2),1)], 1); Ls = s[:,-1]; q = np.linspace(0, 1, PTS); g = np.zeros((n, PTS, 3))
for i in range(n):
    for a in range(3): g[i,:,a] = np.interp(q, s[i]/s[i,-1], G[i,:,a])
tg = np.gradient(g, axis=1); tg /= np.linalg.norm(tg, axis=2, keepdims=True)+1e-9
# a frame carried down each guide without twisting
D0, n0 = sdf(g[:,0]); e1 = np.cross(n0, tg[:,0]); e1 /= np.linalg.norm(e1,axis=1,keepdims=True)+1e-9; E1 = np.zeros_like(g); E1[:,0] = e1
for k in range(1, PTS): x = E1[:,k-1]-tg[:,k]*(E1[:,k-1]*tg[:,k]).sum(1,keepdims=True); E1[:,k] = x/(np.linalg.norm(x,axis=1,keepdims=True)+1e-9)
E2 = np.cross(tg, E1)
ki = np.repeat(np.arange(n), KIDS); m = len(ki); rr = np.sqrt(r.random(m)); th = r.random(m)*2*np.pi; ox, oy = rr*np.cos(th), rr*np.sin(th)
R0 = .42; prof = np.interp(q, [0,.08,.3,.65,.9,1.], [1.,1.15,1.35,1.15,.75,.45]); amp = np.interp(q, [0,.1,.5,1.], [0,.05,.16,.42])
stray = r.random(m) < .045; amp_i = r.uniform(.4,1.2,m)*np.where(stray, r.uniform(2.,4.5,m), 1.); ph = r.uniform(0,6.283,(m,4)); fr = r.uniform(.7,1.5,(m,4))*np.array([1.6,1.9,4.2,4.8])
w1 = np.sin(6.283*fr[:,:1]*q+ph[:,:1])*.7+np.sin(6.283*fr[:,2:3]*q+ph[:,2:3])*.3; w2 = np.sin(6.283*fr[:,1:2]*q+ph[:,1:2])*.7+np.sin(6.283*fr[:,3:4]*q+ph[:,3:4])*.3
# (small groups within a guide's hairs keep together: light catches them as fine strands, not as fog)
grp = r.integers(0, 4, m); gc = r.normal(0, .55, (n, 4, 2)); pull = np.interp(q, [0,.15,.5,1.], [0,.25,.6,.8]); ox2 = ox[:,None]*(1-pull)+gc[ki,grp,0][:,None]*pull; oy2 = oy[:,None]*(1-pull)+gc[ki,grp,1][:,None]*pull
a1 = R0*prof*ox2+amp*w1*amp_i[:,None]*.55; a2 = R0*prof*oy2+amp*w2*amp_i[:,None]*.55
X = g[ki]+E1[ki]*a1[...,None]+E2[ki]*a2[...,None]
# roots on her scalp; nothing inside her
D, nn = sdf(X[:,0]); X = X-(nn*D[:,None])[:,None]*np.interp(q,[0,.12],[1,0])[None,:,None]
f = X.reshape(-1,3); D = np.concatenate([sdf(f[i:i+300000])[0] for i in range(0,len(f),300000)]); bad = D < .05
if bad.any(): _, nb_ = sdf(f[bad]); f[bad] += nb_*(.05-D[bad])[:,None]
X = f.reshape(X.shape)
# each cut to its own length
cut = 1-np.where(r.random(m)<.55, r.uniform(0,.22,m)**1.0, 0); cut[full[ki]<1] = 1-r.uniform(0,.12,(full[ki]<1).sum())
for i in range(m):
    if cut[i] < .995:
        for a in range(3): X[i,:,a] = np.interp(q*cut[i], q, X[i,:,a])
# ---- which bones move them (person.py `chains`): their lock's chain from her jaw down, her head above it
CH = json.load(open(BODY/'web/person.json'))['hair']['chains']
ys = np.array([[ (bn['at'][1]-_HO[1])/_HS for bn in ch]+[(ch[-1]['at'][1]+ch[-1]['tail'][1]-_HO[1])/_HS] for ch in CH]); J = 6; K = 16
y = X[...,1]; k_ = own[ki]; Y0 = ys[k_,0][:,None]; Y1 = ys[k_,-1][:,None]; t_ = np.clip((Y0-y)/(Y0-Y1)*J, -1.2, J-.5001); a_ = t_-.5; j = np.floor(a_).astype(int); f_ = a_-j; f_ = f_*f_*(3-2*f_); lng = X[...,1].min(1) < -9
B0 = np.where((j < 0)|~lng[:,None], 0, 1+k_[:,None]*J+np.clip(j,0,J-1)); B1 = np.where((j+1 < 0)|~lng[:,None], 0, 1+k_[:,None]*J+np.clip(j+1,0,J-1))     # (0: her head)
# ---- the top of it round, each hair still from its own root: a little off its corners (from across a room they looked like ears), the dent at her parting
# filled behind her forehead (a ball rolled over the top of it), her crown a few millimetres higher; a place more at each root, so it goes up first and then its own way
def crowned(p, b0, b1, w, corner=.003, up=.004, high=.007, ball=.060, cell=.002, n=121, x0=-.12, z0=-.13):
    from scipy.ndimage import grey_closing, gaussian_filter, distance_transform_edt
    ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1)); v = p-np.array([0, 1.60, .01]); phi = np.degrees(np.arctan2(v[..., 0], np.maximum(v[..., 1], 1e-4)))
    g = up*np.exp(-(phi/38)**2)*(ss(.110, .02, p[..., 2])*.7+.3)*ss(-.14, -.05, p[..., 2])-corner*np.exp(-((np.abs(phi)-50)/19)**2)*ss(-.10, -.03, p[..., 2]); d = v/(np.linalg.norm(v, axis=-1, keepdims=True)+1e-9)*(g*ss(1.60, 1.66, p[..., 1]))[..., None]; p = p+d-d[:, :1]*np.interp(np.linspace(0, 1, p.shape[1]), [0, .02], [1, 0])[None, :, None]
    q = p.reshape(-1, 3); q = q[q[:, 1] > 1.60]; ix, iz = [((q[:, k]-o)/cell).round().astype(int) for k, o in ((0, x0), (2, z0))]; ok = (ix >= 0) & (ix < n) & (iz >= 0) & (iz < n); k = iz[ok]*n+ix[ok]; y = q[ok, 1]; o = np.lexsort((y, k)); k, y = k[o], y[o]; at, first, many = np.unique(k, return_index=True, return_counts=True)
    top = np.full(n*n, np.nan); top[at] = y[first+np.maximum(0, (many*.97).astype(int)-1)]; top[at[many < 4]] = np.nan; top = top.reshape(n, n); a = distance_transform_edt(np.isnan(top), return_indices=True)[1]; top = gaussian_filter(top[a[0], a[1]], 1.)
    r = int(ball/cell); yy, xx = np.mgrid[-r:r+1, -r:r+1]; B = np.sqrt(np.maximum(0, ball**2-(xx*cell)**2-(yy*cell)**2))-ball; xs, zs = x0+np.arange(n)*cell, z0+np.arange(n)*cell
    D = gaussian_filter(np.maximum(grey_closing(top, footprint=xx**2+yy**2 <= r*r, structure=B)-top, 0), 1.2)*(np.abs(xs) < .06)[None]*(1-ss(.05, .085, zs))[:, None]+high*np.exp(-(xs/.052)**2)[None]*np.exp(-((zs+.012)/.060)**2)[:, None]
    def on(G, q): fx, fz = [np.clip((q[..., k]-o)/cell, 0, n-1.001) for k, o in ((0, x0), (2, z0))]; a, b = fx.astype(int), fz.astype(int); s, t = fx-a, fz-b; return (G[b, a]*(1-s)+G[b, a+1]*s)*(1-t)+(G[b+1, a]*(1-s)+G[b+1, a+1]*s)*t
    more = lambda a, k=.14: np.concatenate([a[:, :1], a[:, :1]*(1-k)+a[:, 1:2]*k, a[:, 1:]], 1); same = lambda a: np.concatenate([a[:, :1], a[:, 1:2], a[:, 1:]], 1); p = more(p); d = on(D, p)*np.clip(1-(on(top, p)-p[..., 1])/.030, 0, 1)*ss(1.60, 1.645, p[..., 1]); d[:, 0] = 0; p[..., 1] += d
    np.save(FILM_WORK/'crown.npy', D); return p, same(b0), same(b1), more(w)
p_, B0, B1, f_ = crowned(X*_HS+_HO, B0, B1, f_)
np.savez(FILM_WORK/'strands.npz', p=p_.astype(np.float32), b0=B0.astype(np.uint8), b1=B1.astype(np.uint8), w=f_.astype(np.float32), names=np.array(['Head']+[f'Hair{k}_{j}' for k in range(K) for j in range(J)])); print(X.shape, round(time.time()-t0), 's')
