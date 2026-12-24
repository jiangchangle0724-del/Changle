"""What she wears in her hair (Dec 24): silver blossoms with pearl hearts pinned over one ear, strings of pearls hanging from
them (they hang from her hair's own springs, so they swing with it), and a fine chain down her parting to a drop on her brow."""
from wear import *
from head import read, HW
def _orb(c,r,ax=(0,1,0),long=1.,nu=8,nv=6):
    """a bead: places, triangles"""
    ax=np.asarray(ax,float)/np.linalg.norm(ax); a=np.cross(ax,[0,0,1.] if abs(ax[2])<.9 else [1.,0,0]); a/=np.linalg.norm(a); b=np.cross(ax,a); th=np.linspace(0,np.pi,nv+1); ph=np.arange(nu+1)/nu*2*np.pi; P=np.array([[np.asarray(c)+r*(np.sin(t)*(np.cos(p)*a+np.sin(p)*b)+long*np.cos(t)*ax) for p in ph] for t in th]); return P.reshape(-1,3),grid(P,False)
def _drop(c,r,h,ax,front,nu=12,nv=9):
    """a teardrop: its point up, its belly down"""
    ax=np.asarray(ax,float)/np.linalg.norm(ax); f=np.asarray(front,float); f=f-ax*(f@ax); f/=np.linalg.norm(f); s=np.cross(ax,f); t=np.linspace(0,1,nv+1); w=np.sin(np.pi*t)**.9*(.35+.65*t**.9); w/=w.max(); ph=np.arange(nu+1)/nu*2*np.pi; P=np.array([[np.asarray(c)-ax*h*(t_-.5)+r*w_*(np.cos(p)*s+np.sin(p)*f*.62) for p in ph] for t_,w_ in zip(t,w)]); return P.reshape(-1,3),grid(P,False)
def _petals(c,n,up,size,k=5,cup=.35,wide=.95,turn=0.,nr=5,na=5):
    """petals round a middle, each a little cup"""
    n=np.asarray(n,float)/np.linalg.norm(n); u=np.asarray(up,float); u=u-n*(u@n); u/=np.linalg.norm(u); s=np.cross(u,n); P=[];I=[]; o=0
    for i in range(k):
        q=turn+i*2*np.pi/k; d=u*np.cos(q)+s*np.sin(q); e=np.cross(n,d); r=np.linspace(.10,1,nr); v=np.linspace(-1,1,na); w=wide*np.sin(np.pi*np.clip(r*.86+.02,0,1))**.7*.42; tip=.10*(1-np.abs(v))
        G=np.array([[np.asarray(c)+size*(d*(r_+(tip[j] if a==nr-1 else 0)*-1.*(1 if abs(v_)<.3 else 0))+e*v_*w_+n*(cup*r_**2*.55+.10*v_*v_*w_*2)) for j,v_ in enumerate(v)] for a,(r_,w_) in enumerate(zip(r,w))]); P.append(G.reshape(-1,3)); I.append(grid(G,False)+o); o+=nr*na
    return np.concatenate(P),np.concatenate(I)
class Jewels:
    def __init__(s,w):
        s.w=w; hm,B=read(W/'web/hair.json',W/'web/hair.bin'); s.hair=B(hm['position']).reshape(-1,3)*HS+HO; m,A=read(HW/'head.json',HW/'head.bin'); R=lambda k,n: A(m[k][n]).reshape(-1,3); s.face=np.concatenate([R('face','pos'),R('back','pos')]).astype(float)*HS+HO; s.fn=np.concatenate([R('face','nor'),R('back','nor')]).astype(float); s.ft=np.concatenate([R('face','idx').astype(int),R('back','idx').astype(int)+len(R('face','pos'))]); s.chains=json.load(open(W/'web/person.json'))['hair']['chains']; s.nb=len(BONES)+sum(len(c) for c in s.chains); s.got={}
    def out(s,d,c=(0,3.4,-.6),wide=7.,q=99.):
        """how far out her hair goes from the middle of her head, one way"""
        c=np.asarray(c)*HS+HO; d=np.asarray(d,float); d/=np.linalg.norm(d); v=s.hair-c; r=np.linalg.norm(v,axis=1); k=(v@d)/np.maximum(r,1e-9)>np.cos(np.radians(wide)); return c+d*np.percentile(r[k],q),d
    def put(s,mat,P,I,bone='Head',lock=None):
        """bone: which one it's on; lock: (which of her locks, which joint) instead"""
        W_=np.zeros((len(P),s.nb)); W_[:,BONES.index(bone) if lock is None else len(BONES)+sum(len(c) for c in s.chains[:lock[0]])+lock[1]]=1.; g=s.got.setdefault(mat,[[],[],[],0]); g[0].append(P); g[1].append(I+g[3]); g[2].append(W_); g[3]+=len(P)
    def done(s):
        for i,(mat,(P,I,W_,_)) in enumerate(s.got.items()):
            P,I,W_=map(np.concatenate,(P,I,W_)); n=normals(P,I); k=np.argsort(-W_,1)[:,:4]; sw=np.take_along_axis(W_,k,1); s.w.P.part('jewel'+mat.split(':')[0],P,n,I,mat,uv=np.zeros((len(P),2)),si=k.astype(np.float32),sw=sw.astype(np.float32))
def blossoms(j,side=1,az=66.,el=33.,mat='white:e4e9f3',pearl='pearl',gem='gem:9cc6ff'):
    """a spray of them over one ear, five strings of pearls under it"""
    A=lambda a,e: np.array([side*np.sin(np.radians(a))*np.cos(np.radians(e)),np.sin(np.radians(e)),np.cos(np.radians(a))*np.cos(np.radians(e))]); rg=np.random.default_rng(6)
    for a,e,z,t in ((0,0,.0205,.2),(-13,13,.0150,.7),(12,-13,.0140,1.1),(15,7,.0105,.4),(-15,-3,.0100,.9),(-22,22,.0085,.1)):
        c,d=j.out(A(az+a,el+e)); n=d*.8+np.array([0,.1,.45]); n/=np.linalg.norm(n); c=c+d*.0016; P,I=_petals(c,n,[0,1,0],z,turn=t); j.put(mat,P,I)
        if z>.012: P,I=_petals(c+n*z*.10,n,[0,1,0],z*.62,turn=t+.63,cup=.55); j.put(mat,P,I)
        P,I=_orb(c+n*z*.22,z*.20); j.put(pearl if z>.011 else gem,P,I)
    # leaves between them
    for a,e,q,z in ((-6,-14,2.6,.019),(20,-4,1.2,.018),(-27,9,-.9,.019),(6,20,.5,.017),(-9,27,-.3,.014)):
        c,d=j.out(A(az+a,el+e)); P,I=_petals(c+d*.0004,d*.9+np.array([0,.05,.3]),[0,1,0],z,k=1,cup=.12,wide=.55,turn=q*side); j.put(mat,P,I)
    # strings of pearls: on the lock they lie on
    c0,d0=j.out(A(az+4,el-10)); 
    for i,(dx,n_) in enumerate(((-.013,10),(-.005,15),(.003,18),(.010,13),(.016,8))):
        p=c0+np.array([dx*.25*side,-.004,-dx*.95])+d0*.0030; 
        for k in range(n_):
            y=p[1]-.0040-.0051*k; q=np.array([p[0],y,p[2]]); u=q-HO; # (out over the hair at each height)
            v=j.hair-[0,0,HO[2]-.0055]; m=(np.abs(j.hair[:,1]-y)<.006)&(np.sign(j.hair[:,0])==side); a_=np.arctan2(j.hair[m][:,0]*side,j.hair[m][:,2]-HO[2]+.0055); aq=np.arctan2(q[0]*side,q[2]-HO[2]+.0055); near=np.abs(a_-aq)<.10; r=np.percentile(np.hypot(j.hair[m][near][:,0],j.hair[m][near][:,2]-HO[2]+.0055),96) if near.sum()>8 else np.hypot(q[0],q[2]-HO[2]+.0055); q=np.array([side*np.sin(aq)*(r+.0026),y,HO[2]-.0055+np.cos(aq)*(r+.0026)])
            ch=j.chains; bi=min(((np.linalg.norm(np.array(b['at'])+np.array(b['tail'])*.5-q),ci,bj) for ci,c in enumerate(ch) for bj,b in enumerate(c)),key=lambda x:x[0]); top=k==0 or y>max(b['at'][1] for b in ch[bi[1]]); last=k==n_-1
            P,I=(_drop(q-[0,.004,0],.0034,.012,[0,1,0],d0,nu=8,nv=6) if last else _orb(q,.0021 if k%5 else .0027,nu=6,nv=4)); j.put(gem if last else pearl,P,I,**({} if top else dict(lock=(bi[1],bi[2]))))
def brow(j,mat='white:e4e9f3',gem='gem:9cc6ff',pearl='pearl',part=.95):
    """a chain down her parting, a drop on her brow, a shorter one each side of it"""
    n=78; t=np.linspace(0,1,n); y=np.interp(t,[0,.14,.30,.50,1],[13.75,13.7,13.1,11.6,6.35]); x=np.interp(t,[0,.68,.88,1],[part,part*.95,.10,0.]); g=np.column_stack([x,y,np.interp(t,[0,.14,.30,.50,.72,1],[-2.2,1.2,4.6,7.6,9.6,10.6])]); import sys; from paths import HEADPY; sys.path.insert(0,str(HEADPY)); import beauty
    q=beauty.shape(g)*HS+HO; c,nn,_,_=closest(q,j.face,j.ft,j.fn,k=16); nn[nn[:,2]<0]*=-1
    # (where her hair lies over the parting's edge, over that)
    L=c+nn*.0019; l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(L,axis=0),axis=1))]; n=int(l[-1]/.00235); L,nn=[np.column_stack([np.interp(np.linspace(0,l[-1],n),l,a[:,i]) for i in range(3)]) for a in (L,nn)]
    for k in range(n): P,I=_orb(L[k],.00108,nu=5,nv=3); j.put(mat,P,I)
    e,ne=L[-1],nn[-1]; P,I=_petals(e+ne*.0010,ne,[0,1,0],.0058,turn=0,cup=.3); j.put(mat,P,I); P,I=_orb(e+ne*.0024,.0016); j.put(pearl,P,I); P,I=_drop(e+ne*.0016-np.array([0,.0105,0]),.0036,.0120,[0,1,-.12],ne); j.put(gem,P,I)
