"""Which ICT vertex each MediaPipe point is: the bare model drawn in skin-like colours over many random
people, MediaPipe's points on each, back onto the surface; the median vertex over the people."""
import sys; sys.path.insert(0,'/home/claude/head/py')
from kit import *; from lmk import points
import cv2
d=ict(); v0=d['v']; t,ft,src=tris(d['f'],d['ft']); mat=d['mat'][src]
FLIP=np.diag([1.,-1.,-1.])
# colours by part: skin, darker lips and brows, white sclera, dark iris, black lashes
N=len(v0); col=np.tile(np.array([222,178,155.]),(N,1))
vi=lambda a,b: slice(a,b+1)
for s in ((21451,22220),(23021,23790)): col[vi(*s)]=235
for s in ((22221,23020),(23791,24590)): col[vi(*s)]=[60,38,28]
for s in ((25351,26034),(26035,26718)): col[vi(*s)]=[30,22,20]
# lips and brows from the UV map
uv=np.zeros((N,2)); q=ft[mat=='usemtl:M_Face']; uv[t[mat=='usemtl:M_Face'].ravel()]=d['vt'][q.ravel()]
face=np.zeros(N,bool); face[:9409]=True
lip=face&(np.abs(uv[:,0]-.5)<.085)&(np.abs(uv[:,1]-.43)<.040)
col[lip]=[188,92,92]
W,H=900,1100
sel=~np.isin(mat,['usemtl:M_EyeOcclusion','usemtl:M_LacrimalFluid','usemtl:M_EyeBlend'])
tt=t[sel]
# the eyeball: the iris vertices sit inside the sclera; colour the sclera's front as iris
def paint(v):
    c=col.copy()
    for s,i in (((21451,22220),(22221,23020)),((23021,23790),(23791,24590))):
        S=v[vi(*s)]; o=S.mean(0); r=S-o; ang=np.degrees(np.arccos(np.clip(r[:,2]/np.linalg.norm(r,axis=1),-1,1)))
        k=np.arange(s[0],s[1]+1); c[k[ang<27]]=[62,40,30]; c[k[ang<11]]=[12,8,8]
        c[vi(*i)]=[62,40,30]
    return c
def draw(v,yaw=0,pitch=0):
    c=np.array([0,-1.5,3.]); Rm=rot(pitch,yaw,0)
    cam=Cam(FLIP@Rm,FLIP@(-Rm@c)+[0,0,160],160*W/27,[W/2,H/2])
    zb,ti,bc=rast(cam(v),tt,W,H)
    n=interp(ti,bc,tt,normals(v,t)); n/=np.maximum(np.linalg.norm(n,axis=2,keepdims=True),1e-6); n=n@Rm.T
    s=.62+.38*np.clip(n@np.array([.1,.35,.93]),0,1)
    im=np.where((ti>=0)[...,None],interp(ti,bc,tt,paint(v).astype(np.float32))*s[...,None],125)
    return np.clip(im,0,255).astype(np.uint8),ti,bc,cam
if __name__=='__main__':
    rng=np.random.default_rng(1); hits=[[] for _ in range(478)]; ok=0
    from scipy.spatial import cKDTree
    for k in range(60):
        v=v0+np.tensordot(rng.normal(size=100)*(.7 if k else 0),d['ids'],1)
        im,ti,bc,cam=draw(v,yaw=rng.uniform(-.12,.12) if k else 0,pitch=rng.uniform(-.06,.06) if k else 0)
        p=points(im)
        if k==0:
            o=im.copy()
            if p is not None:
                for x,y,_ in p: cv2.circle(o,(int(x),int(y)),2,(0,255,0),-1)
            cv2.imwrite('/home/claude/head/ref/corr0.jpg',o[...,::-1])
        if p is None: continue
        ok+=1
        for i,(x,y,_) in enumerate(p):
            xi,yi=int(x),int(y)
            if not(0<=xi<W and 0<=yi<H): continue
            j=ti[yi,xi]
            if j<0: continue
            b=bc[yi,xi]; hits[i].append((tt[j]*1.0,b))
            hits[i][-1]=(tt[j],np.array([1-b.sum(),b[0],b[1]]),k)
    # every hit's place on the neutral shape, the median of them, the nearest vertex to that
    P=np.full((478,3),np.nan); spread=np.full(478,np.nan)
    for i,h in enumerate(hits):
        if len(h)<10: continue
        q=np.array([(v0[a]*w[:,None]).sum(0) for a,w,_ in h]); m=np.median(q,0); P[i]=m; spread[i]=np.median(np.linalg.norm(q-m,axis=1))
    np.savez('/home/claude/head/corr.npz',P=P,spread=spread)
    print('found on',ok,'of 60; spread cm: median',np.nanmedian(spread),'90%',np.nanpercentile(spread,90),'missing',np.isnan(spread).sum())
