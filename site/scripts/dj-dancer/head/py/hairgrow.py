"""Her hair, grown: long, dark, parted a little to one side, soft waves from the shoulders down. Each lock starts on
the scalp, runs over the skull away from the parting, falls, lies on the shoulders."""
import sys; sys.path.insert(0,'/home/claude/head/py')
from kit import *; import beauty, cv2
from scipy.spatial import cKDTree
d=ict(); t,ft,src=tris(d['f'],d['ft']); mat=d['mat'][src]; v0=np.load(R/'v5.npy'); v=beauty.shape(v0); b=d['v'].astype(float)
rg=np.random.default_rng(12)
def ss(a,lo,hi): x=np.clip((a-lo)/(hi-lo),0,1); return x*x*(3-2*x)
# ---- what hair lies on: skull, neck, shoulders (no ears), and a chest and back below them
sk=np.isin(mat,['usemtl:M_Face','usemtl:M_BackHead']); T=t[sk]; ear=(np.abs(b[:,0])>7.45)&(b[:,1]>-4.2)&(b[:,1]<5.4)&(b[:,2]<3.0); sock=(np.arange(len(b))>=13294)&(np.arange(len(b))<14062); inner=(np.arange(len(b))>=11248)&(np.arange(len(b))<13294)
T=T[~(ear[T].any(1)|sock[T].any(1)|inner[T].any(1))]; nv=normals(v,t)
def sample(T,n,w=None):
    a=np.linalg.norm(np.cross(v[T[:,1]]-v[T[:,0]],v[T[:,2]]-v[T[:,0]]),axis=1); a=a if w is None else a*w; i=rg.choice(len(T),n,p=a/a.sum()); r=rg.random((n,2)); f=r.sum(1)>1; r[f]=1-r[f]; k=np.column_stack([1-r.sum(1),r]); P=(v[T[i]]*k[...,None]).sum(1); N=(nv[T[i]]*k[...,None]).sum(1); return P,N/np.linalg.norm(N,axis=1,keepdims=True),i,k
S,Sn,_,_=sample(T[(b[T].mean(1)[:,1]>-15.5)],60000)
# skull filled in where the ears were cut out: the sides of an ellipsoid
g=rg.normal(size=(5000,3)); g/=np.linalg.norm(g,axis=1,keepdims=True); 
# torso: an oval column, its top blended into the shoulders
th=rg.uniform(0,2*np.pi,30000); y=rg.uniform(-60,-12.5,30000); k=ss(-y,11,24); ax,bz=11.6+4.2*k,7.2+2.6*k; cz=-1.6+.2*k; Tq=np.column_stack([ax*np.cos(th),y,cz+bz*np.sin(th)+np.where(np.sin(th)>0,2.3*np.exp(-((y+27)/6.)**2)*np.exp(-((np.abs(ax*np.cos(th))-6.5)/4.6)**2),0)]); keep_=(y<-15.8)|((np.sin(th)<-.25)&(y<-12.5)); Tn=np.column_stack([np.cos(th)/ax,0*y,np.sin(th)/bz]); Tq,Tn=Tq[keep_],Tn[keep_]; Tn/=np.linalg.norm(Tn,axis=1,keepdims=True)
S=np.concatenate([S,Tq]); Sn=np.concatenate([Sn,Tn]); tree=cKDTree(S)
# the sheet of hair down her back hangs from the widest of her skull to her shoulder blades, not into the hollow of her
# neck: a surface to lie on, there
_c=np.array([0.,-1.2]); _az=np.linspace(-np.radians(112),np.radians(112),90); _sk=S[(S[:,1]>-.5)&(S[:,1]<7)]; _a=np.arctan2(_sk[:,0]-_c[0],-(_sk[:,2]-_c[1])); _r=np.hypot(_sk[:,0]-_c[0],_sk[:,2]-_c[1]); _lo=S[(S[:,1]<-14.5)&(S[:,1]>-18)]; _al=np.arctan2(_lo[:,0]-_c[0],-(_lo[:,2]-_c[1])); _rl=np.hypot(_lo[:,0]-_c[0],_lo[:,2]-_c[1])
_R0=np.array([np.percentile(_r[np.abs(_a-a)<.10],97) for a in _az]); _R1=np.array([min(np.median(_rl[np.abs(_al-a)<.12]),9.3) for a in _az]); _y=np.linspace(2.2,-16.5,90); _k=ss(-_y,-2.2,15.5)[:,None]; _R=_R0[None]*(1-_k)+_R1[None]*_k; _A,_Y=np.meshgrid(_az,_y); _Q=np.stack([_c[0]+_R*np.sin(_A),_Y,_c[1]-_R*np.cos(_A)],-1); _gy=np.gradient(_Q,axis=0); _ga=np.gradient(_Q,axis=1); _N=np.cross(_ga,_gy); _N/=np.linalg.norm(_N,axis=2,keepdims=True); _o=np.stack([np.sin(_A),0*_A,-np.cos(_A)],-1); _N*=np.sign((_N*_o).sum(2,keepdims=True))
S2=np.concatenate([S,_Q.reshape(-1,3)]); Sn2=np.concatenate([Sn,_N.reshape(-1,3)]); tree2=cKDTree(S2); BACK=False
def sdf(p,back=None):
    if back is None or not np.any(back): return _sdf(p,tree,S,Sn)
    D,n=_sdf(p,tree,S,Sn); D2,n2=_sdf(p,tree2,S2,Sn2); b_=back; return np.where(b_,D2,D),np.where(b_[:,None],n2,n)
def _sdf(p,tree,S,Sn):
    dd,i=tree.query(p,k=6); w=1/(dd+.05)**2; w/=w.sum(1,keepdims=True); n=(Sn[i]*w[...,None]).sum(1); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9; return ((p[:,None]-S[i])*Sn[i]*1.).sum(2).__mul__(w).sum(1),n
PART=.9; CROWN=np.array([PART,13.4,-3.2])
def scalp_mask():
    """per triangle: how much it's scalp (from the photo's own hairline, and the nape)"""
    H=cv2.resize(np.load(R/'albedo.npz')['hair'],(512,512),interpolation=cv2.INTER_AREA)/255.; f=ft[sk][~(ear[t[sk]].any(1)|sock[t[sk]].any(1)|inner[t[sk]].any(1))]; uv=d['vt'][f].mean(1); face=uv[:,0]<=1; m=np.zeros(len(T)); i=np.clip((uv[:,0]*512).astype(int),0,511); j=np.clip(((1-uv[:,1])*512).astype(int),0,511); c=b[T].mean(1); m[face]=(H[j[face],i[face]]>.5)*((c[face,1]>7.)|((c[face,1]>1.)&(np.abs(c[face,0])>6.4))); m[~face]=ss(c[~face,1],-4.6,-3.2)*(c[~face,2]<8.5); return m*(c[:,1]>-4.6)
def grow(P,N,n_step=64,L=None,seed=0,front=None,lift=1.):
    """locks from roots P; what comes back: (locks, steps, 3), each lock's layer height"""
    r=np.random.default_rng(seed); m=len(P); L=np.full(m,46.) if L is None else L; step=L/n_step
    side=np.where(P[:,0]>PART,1.,-1.)
    # how high on the head it starts: what starts higher lies over what starts lower
    top=ss(P[:,1],-4,13.2); h=(.20+.86*top**1.6+r.uniform(-.045,.045,m))*lift; behind=ss(-P[:,2],1.5,6.5); fr=1-behind; fro=ss(P[:,2],1.5,6.5)*ss(P[:,1],3.5,8.5)       # fro: the locks at the hairline, that frame her face
    lat=np.column_stack([side,np.zeros(m),np.zeros(m)]); back=np.tile([0.,0,-1],(m,1)); down=np.tile([0.,-1,0],(m,1)); rad=P-CROWN; rad[:,1]=0; rad/=np.linalg.norm(rad,axis=1,keepdims=True)+1e-6
    f0=lat*(fr*.95)[:,None]+back*(fr*(.45*(1-fro)+.12*fro))[:,None]+rad*(behind*1.)[:,None]+down*.25
    x=P+N*.05; dirn=f0+N*(.62*top*lift+.1)[:,None]; dirn/=np.linalg.norm(dirn,axis=1,keepdims=True); out=[x.copy()]
    fwd=np.where(P[:,2]+r.normal(0,.5,m)>2.3,1.,-1.) if front is None else front
    # where each hangs, below the jaw: in front a curtain from beside her chin outwards, behind a sheet across her back
    u=np.clip(.10+.72*top+r.normal(0,.10,m),0,1); xt=np.where(fwd>0,side*(5.6+3.4*u),np.where(behind>.5,(7.9+1.5*u)*rad[:,0]*(.94+.10*r.random(m)),side*(6.9+2.0*u))); zf=np.where(fwd>0,7.0-3.0*u,-(6.2+2.0*u)-1.0*np.abs(rad[:,2])*behind)
    bk_=fwd<0
    ph=r.uniform(0,.8,m)+P[:,2]*.10+side*.7; amp=r.uniform(.75,1.2,m)
    for i in range(n_step):
        s_=(i+1)*step; D,n=sdf(x,bk_&(x[:,1]<2.6)); low=ss(-x[:,1],-4.5,.5)     # 0 on the skull, 1 hanging
        want=h*ss(s_,0,3.2)*(1-.25*low)
        flow=lat*(fr*.55)[:,None]*(1-low)[:,None]+back*((fr*(.32*(1-fro)-.02*fro)+behind*.15)*(1-low))[:,None]+down*(.35+.9*low)[:,None]
        # down past the jaw: in towards the neck, the front locks forward to lie on her chest, the rest behind her
        hang=ss(-x[:,1],-1.,5.)*(1-ss(-x[:,1],19,26)); flow[:,0]+=np.clip((xt-x[:,0])*.15,-.42,.42)*hang; flow[:,2]+=np.clip((zf-x[:,2])*.13,-.75,.75)*hang*(~bk_); flow[:,2]-=np.clip((x[:,2]+6.3)*.17,0,.8)*ss(-x[:,1],-2.5,3.)*(1-ss(-x[:,1],15,22))*bk_
        tan=flow-n*np.clip((flow*n).sum(1),None,0)[:,None]*(D<want+.4)[:,None]
        dirn=dirn*.74+tan/np.linalg.norm(tan,axis=1,keepdims=True)*.26; miss=want-D; push=np.where(miss>0,np.clip(miss,0,1.2)*.42,np.clip(miss,-1.5,0)*np.where(bk_,.24,.20*(1-low))); dirn+=n*push[:,None]; dirn/=np.linalg.norm(dirn,axis=1,keepdims=True)
        x=x+dirn*step[:,None]; D,n=sdf(x,bk_&(x[:,1]<2.6)); f=np.clip(.10+.35*h*ss(s_,0,3)-D,0,None); x+=n*(f*.8)[:,None]; out.append(x.copy())
    G=np.stack(out,1)
    # combed: each lock even along its length (its root stays)
    from scipy.ndimage import gaussian_filter1d
    g2=gaussian_filter1d(G,2.6,axis=1,mode='nearest'); k_=ss(np.arange(n_step+1.),0,5)[None,:,None]; G=G*(1-k_)+g2*k_
    # soft waves, growing from the jaw down, neighbours in step
    sl=np.linspace(0,1,n_step+1)[None]*L[:,None]; wv=ss(-G[...,1],6.,22.)*amp[:,None]; a=sl/14.5*2*np.pi+ph[:,None]; tg=np.gradient(G,axis=1); tg/=np.linalg.norm(tg,axis=2,keepdims=True); c=G*[1,0,1]-[0,0,-1.5]; c[...,1]=0; c/=np.linalg.norm(c,axis=2,keepdims=True)+1e-6; sd=np.cross(tg,c); G=G+sd*(np.sin(a)*wv*.62)[...,None]+c*(np.cos(a)*wv*.42)[...,None]
    q=G.reshape(-1,3); D,n=sdf(q); q=q+n*np.clip(.18-D,0,None)[:,None]; G=q.reshape(G.shape)
    return G,h
if __name__=='__main__':
    from look import shot, t as _t; import look
    m=scalp_mask(); c=b[T].mean(1); m=m*(1+1.8*np.exp(-(((c-CROWN)**2).sum(1))/14.)+1.3*np.exp(-((c[:,0]-PART)/1.3)**2)*(c[:,1]>8)+.5*(c[:,2]<-3)); P,N,_,_=sample(T,900,m+1e-9); G,h=grow(P,N); np.savez('/tmp/g.npz',G=G,h=h)
    ims=[]
    for yaw in (0,-45,-90,180):
        im=shot(v,yaw,0,560,900,46,(0,-9,1.)); FL=np.diag([1.,-1.,-1.]); Rm=rot(0,np.radians(yaw),0); cam=Cam(FL@Rm,FL@(-Rm@np.array([0,-9,1.]))+[0,0,110],110*560/46,[280,450]); H_,W_=im.shape[:2]
        zb,ti,bc=rast(cam(v),t[~np.isin(mat,look.NOT)],W_,H_); o=np.argsort(-cam(G[:,30])[:,2]); im=im.copy()
        for i in o:
            q=cam(G[i]); p=q[:,:2]; z=q[:,2]; col=(110+90*(h[i]-.3),70+60*(h[i]-.3),60)
            for a in range(len(p)-1):
                x_,y_=int(p[a,0]),int(p[a,1])
                if 0<=x_<W_ and 0<=y_<H_ and z[a]<zb[y_,x_]+.3: cv2.line(im,(int(p[a,0]*8),int(p[a,1]*8)),(int(p[a+1,0]*8),int(p[a+1,1]*8)),col,1,cv2.LINE_AA,3)
        ims.append(im)
    cv2.imwrite(str(R/'ref/h1.jpg'),np.concatenate(ims,1)[...,::-1],[1,90]); print(G.shape,(sdf(G.reshape(-1,3))[0]).min())
