"""Clothes round her: any part of her as a tube round a line (her trunk, an arm, a leg), how far out her skin is at each
height and each way, evened out; a garment is that, a little further out, between a top and a bottom edge of any shape."""
from neck import *
from scipy.ndimage import gaussian_filter
from scipy.spatial import ConvexHull
class Her:
    def __init__(s):
        f=np.load(W/'fit.npz',allow_pickle=True); s.v=f['v'].astype(float); s.v0=f['v0'].astype(float); s.sunk=f['sunk']; s.q=f['q']; s.t=tri(s.q); s.n=normals(s.v,s.t); s.nm=[str(x) for x in f['nm']]; s.A=f['A'].astype(float); s.T={k:np.array(x['p']) for k,x in json.load(open(HERE/'joints-her.json')).items()}; s.JH=dict(zip(s.nm,f['JH'])); s.JT=dict(zip(s.nm,f['JT']))
        s.on=np.zeros(len(s.v),bool); s.on[np.unique(s.q)]=True
    def w(s,*k): return sum(s.A[:,s.nm.index(x)] for x in k)
    def fam(s,pre): return s.w(*[x for x in s.nm if x.startswith(pre)])
def sample(v,t,n,seed=1):
    r=np.random.default_rng(seed); a=np.linalg.norm(np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]),axis=1); i=r.choice(len(t),n,p=a/a.sum()); q=r.random((n,2)); f=q.sum(1)>1; q[f]=1-q[f]; b=np.column_stack([1-q.sum(1),q]); return (v[t[i]]*b[...,None]).sum(1),i,b
class Tube:
    """axis: points along it (top to bottom or shoulder to hand); up: which way angle 0 looks (her front). R[s,a]: metres out."""
    def __init__(s,her,faces,axis,front=(0,0,1),ns=None,na=180,step=.004,even=(1.6,1.6),n=260000):
        ax=np.asarray(axis,float); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(ax,axis=0),axis=1))]; s.L=d[-1]; s.ns=ns or int(s.L/step)+1; s.na=na; u=np.linspace(0,s.L,s.ns); C=np.column_stack([np.interp(u,d,ax[:,k]) for k in range(3)])
        from scipy.ndimage import gaussian_filter1d as g1
        C=g1(C,3,axis=0,mode='nearest'); Tn=np.gradient(C,axis=0); Tn/=np.linalg.norm(Tn,axis=1,keepdims=True); F=np.asarray(front,float)[None]-Tn*(Tn@np.asarray(front,float))[:,None]; F/=np.linalg.norm(F,axis=1,keepdims=True); S=np.cross(F,Tn)   # S: her left when the line runs down and the front is +z
        s.C,s.Tn,s.F,s.S,s.u=C,Tn,F,S,u
        P,i,b=sample(her.v,faces,n); tr=cKDTree(C); _,k=tr.query(P); k=np.clip(k,1,s.ns-2); off=((P-C[k])*Tn[k]).sum(1)/(s.L/(s.ns-1)); kk=k+off; k0=np.clip(np.round(kk).astype(int),0,s.ns-1); ok=(kk>-.5)&(kk<s.ns-.5); d_=P-C[k0]; x=(d_*S[k0]).sum(1); y=(d_*F[k0]).sum(1); a=np.arctan2(x,y); ai=np.round(a/(2*np.pi)*na).astype(int)%na; r=np.hypot(x,y)
        num=np.zeros((s.ns,na)); den=np.zeros((s.ns,na)); np.add.at(num,(k0[ok],ai[ok]),r[ok]); np.add.at(den,(k0[ok],ai[ok]),1.)
        sg=(even[0],even[1]); nu=gaussian_filter(num,sg,mode=('nearest','wrap')); de=gaussian_filter(den,sg,mode=('nearest','wrap')); R=nu/np.maximum(de,1e-9); thin=de<.02
        for q in (4,9,20):
            if thin.any(): n2=gaussian_filter(num,(q,q),mode=('nearest','wrap')); d2=gaussian_filter(den,(q,q),mode=('nearest','wrap')); R=np.where(thin&(d2>.002),n2/np.maximum(d2,1e-9),R); thin=thin&(d2<=.002)
        s.R=R; s.thin=thin
    def hull(s,k):
        """cloth stretched over hollows: k[s] of the way to each slice's own hull"""
        a=np.arange(s.na)/s.na*2*np.pi; R=s.R.copy()
        for i in range(s.ns):
            if k[i]<=0: continue
            p=np.column_stack([np.sin(a)*s.R[i],np.cos(a)*s.R[i]]); h=p[ConvexHull(p).vertices]; h=np.concatenate([h,h[:1]]); r=np.zeros(s.na)
            for j in range(s.na):
                e=np.array([np.sin(a[j]),np.cos(a[j])]); A_,B_=h[:-1],h[1:]; D=B_-A_; den=e[0]*D[:,1]-e[1]*D[:,0]; t_=(A_[:,0]*D[:,1]-A_[:,1]*D[:,0])/np.where(np.abs(den)<1e-12,1e-12,den); w_=(A_[:,0]*e[1]-A_[:,1]*e[0])/np.where(np.abs(den)<1e-12,1e-12,den); g=(t_>0)&(w_>=-1e-9)&(w_<=1+1e-9); r[j]=t_[g].max() if g.any() else s.R[i,j]
            R[i]=R[i]*(1-k[i])+r*k[i]
        s.R=gaussian_filter(R,(1.,1.),mode=('nearest','wrap')); return s
    def at(s,u,a,off=0.):
        """the place `off` metres off her at `u` metres along, `a` radians round (0 front, + her left)"""
        u=np.asarray(u,float); a=np.asarray(a,float); q=np.clip(u/s.L*(s.ns-1),0,s.ns-1.0001); i=q.astype(int); f=q-i; b=(a/(2*np.pi)*s.na)%s.na; j=b.astype(int)%s.na; g=b-np.floor(b); j1=(j+1)%s.na
        r=(s.R[i,j]*(1-g)+s.R[i,j1]*g)*(1-f)+(s.R[i+1,j]*(1-g)+s.R[i+1,j1]*g)*f; L=lambda X:(X[i]*(1-f)[...,None]+X[i+1]*f[...,None]); C,F,S=L(s.C),L(s.F),L(s.S); return C+(F*np.cos(a)[...,None]+S*np.sin(a)[...,None])*(r+off)[...,None]
def grid(P,wrap=True):
    """triangles of a sheet of places P[j,i] (rows down, columns round), and its places in a row"""
    m,k=P.shape[:2]; I=[]; c=k if wrap else k-1; j,i=np.meshgrid(np.arange(m-1),np.arange(c),indexing='ij'); a=(j*k+i).ravel(); b=(j*k+(i+1)%k).ravel(); d=a+k; e=b+k; return np.concatenate([np.column_stack([a,d,b]),np.column_stack([b,d,e])])
def seam(P,uv=None):
    """a wrapped sheet with its first column again at the end (so a print can run round it)"""
    return np.concatenate([P,P[:,:1]],1)
def middle(v,f,y0,y1,n=14,x0=True):
    """a line down the middle of a part of her: halfway between its furthest points each way"""
    P,_,_=sample(v,f,120000,3); out=[]
    for y in np.linspace(y1,y0,n):
        s=P[np.abs(P[:,1]-y)<.006]
        if len(s)<20: continue
        lo,hi=np.percentile(s,[.5,99.5],axis=0); out.append([0. if x0 else (lo[0]+hi[0])/2,y,(lo[2]+hi[2])/2])
    return np.array(out)
def trunk(h,y0=.80,y1=1.455,**k):
    arms=h.fam('LeftArm')+h.fam('LeftForeArm')+h.fam('LeftHand')+h.fam('RightArm')+h.fam('RightForeArm')+h.fam('RightHand'); hd=h.w('Head'); lg=h.w('LeftLeg','RightLeg','LeftFoot','RightFoot','LeftToeBase','RightToeBase'); ok=(arms<.42)&(hd<.5)&(lg<.3)&h.on; f=h.t[ok[h.t].all(1)]; ax=middle(h.v,f,y0,y1); return Tube(h,f,ax,**k)
def limb(h,names,joints,**k):
    ok=(h.w(*names)>.45)&h.on; f=h.t[ok[h.t].all(1)]; return Tube(h,f,[h.T[j] if isinstance(j,str) else j for j in joints],**k)
