"""As corr.py, with her lips' real line painted, the lids drawn as they are and no lash strips; then the
points on lines (lids, lips) put on the model's own lines."""
import sys; sys.path.insert(0,'/home/claude/head/py')
from kit import *; from lmk import points
import corr, loops, cv2
from matplotlib.path import Path as MP
d=corr.d; v0=corr.v0; t=corr.t; mat=corr.mat
uv=corr.uv
def inside(ringv,pad=1.0):
    p=uv[ringv]; c=p.mean(0); return MP(c+(p-c)*pad).contains_points(uv[:9409])
col=np.tile(np.array([224,182,160.]),(len(v0),1))
lip=np.zeros(len(v0),bool); lip[:9409]=inside(loops.LIP_OUT); col[lip]=[190,96,98]
# the mouth's inside line darker
for i in loops.HOLES[2]: col[i]=[120,50,52]
# a thin dark lid edge (liner), brows where the 68 points have them
for h in loops.HOLES[:2]:
    for i in h: col[i]=[70,48,42]
brow=[]
for a,b in ((17,22),(22,27)):
    p=uv[[loops.L68[k] for k in range(a,b)]]
    for x,y in zip(p[:-1],p[1:]):
        for s in np.linspace(0,1,12): brow.append(x*(1-s)+y*s)
from scipy.spatial import cKDTree
db=cKDTree(np.array(brow)).query(uv[:9409])[0]; col[:9409][db<.012]=[92,68,58]
corr.col[:]=col
corr.tt=t[~np.isin(mat,['usemtl:M_EyeOcclusion','usemtl:M_LacrimalFluid','usemtl:M_EyeBlend','usemtl:M_EyeLashes'])]
tt=corr.tt; W,H=corr.W,corr.H
rng=np.random.default_rng(5); hits=[[] for _ in range(478)]; ok=0
for k in range(90):
    v=v0+np.tensordot(rng.normal(size=100)*(.7 if k else 0),d['ids'],1)
    im,ti,bc,cam=corr.draw(v,yaw=rng.uniform(-.1,.1) if k else 0,pitch=rng.uniform(-.06,.06) if k else 0)
    p=points(im)
    if k==0:
        o=im.copy()
        for x,y,_ in p: cv2.circle(o,(int(x),int(y)),1,(0,255,0),-1)
        cv2.imwrite('/home/claude/head/ref/corr1.jpg',o[200:850,120:780,::-1])
    if p is None: continue
    ok+=1
    for i,(x,y,_) in enumerate(p):
        xi,yi=int(x),int(y)
        if not(0<=xi<W and 0<=yi<H): continue
        j=ti[yi,xi]
        if j<0: continue
        b=bc[yi,xi]; hits[i].append((tt[j],np.array([1-b.sum(),b[0],b[1]])))
P=np.full((478,3),np.nan); spread=np.full(478,np.nan); mirror=None
for i,h in enumerate(hits):
    if len(h)<10: continue
    q=np.array([(v0[a]*w[:,None]).sum(0) for a,w in h]); m=np.median(q,0); P[i]=m; spread[i]=np.median(np.linalg.norm(q-m,axis=1))
# the nearest face vertex (and its triangle's weights) for each point
T=t[mat=='usemtl:M_Face']; cen=v0[T].mean(1); tree=cKDTree(cen); idx=np.zeros((478,3),int); wt=np.zeros((478,3)); 
for i in range(478):
    if np.isnan(P[i,0]): continue
    best=(1e9,)
    for j in tree.query(P[i],k=12)[1]:
        a,b,c=v0[T[j]]; n=np.cross(b-a,c-a); A=n@n; q=P[i]-a; n1=n/np.sqrt(A); h=q@n1; q=q-h*n1
        w2=np.cross(b-a,q)@n/A; w1=np.cross(q,c-a)@n/A; w=np.clip([1-w1-w2,w1,w2],0,1); w/=w.sum(); e=np.linalg.norm(w@v0[T[j]]-P[i])
        if e<best[0]: best=(e,j,w)
    idx[i]=T[best[1]]; wt[i]=best[2]
np.savez('/home/claude/head/corr2.npz',P=P,spread=spread,idx=idx,wt=wt)
print('ok',ok,'median',np.nanmedian(spread).round(3),'90%',np.nanpercentile(spread,90).round(3),'eye',spread[[33,133,159,145,263,362,386,374]].round(3),'lips',spread[[61,291,0,17,13,14]].round(3))
