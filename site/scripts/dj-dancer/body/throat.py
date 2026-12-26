"""Her throat, collarbones and shoulders carved (Dec 23; Steve: "脖子部分看起来还是有点别扭"). MakeHuman's neck runs into the
chest in one soft cone; a slim woman's goes down to a hollow between her collarbones, a muscle each side from behind the
ear to it, the collarbones standing out, the skin sinking in above them. All in her own metres, the same left and right.
`finer`: her mesh there cut four times as fine first, or a collarbone would fall between its corners."""
import numpy as np
from scipy.interpolate import PchipInterpolator
def finer(v,q,A,inside):
    """faces of `inside` cut in four, rounded as they're cut (Catmull and Clark's way); their neighbours sewn to them. More corners go after the ones there are."""
    n=len(v); tri_=q[:,2]==q[:,3]; fc=np.where(tri_[:,None],(v[q[:,0]]+v[q[:,1]]+v[q[:,2]])/3,v[q].mean(1)); fa=np.where(tri_[:,None],(A[q[:,0]]+A[q[:,1]]+A[q[:,2]])/3,A[q].mean(1))
    e=np.stack([q[:,[0,1]],q[:,[1,2]],q[:,[2,3]],q[:,[3,0]]],1); es=np.sort(e,2); key=es[...,0].astype(np.int64)*(n+1)+es[...,1]; ok=es[...,0]!=es[...,1]; u,inv=np.unique(key[ok],return_inverse=True); ei=-np.ones(key.shape,int); ei[ok]=inv; a,b=(u//(n+1)).astype(int),(u%(n+1)).astype(int); m=len(u)
    fi=np.broadcast_to(np.arange(len(q))[:,None],key.shape); cnt=np.zeros(m); incnt=np.zeros(m); fs=np.zeros((m,3)); np.add.at(cnt,ei[ok],1); np.add.at(incnt,ei[ok],inside[fi[ok]].astype(float)); np.add.at(fs,ei[ok],fc[fi[ok]])
    whole=(incnt==cnt)&(cnt==2); mid=(v[a]+v[b])/2; ep=np.where(whole[:,None],(v[a]+v[b]+fs)/4,mid); ea=(A[a]+A[b])/2; use=incnt>0
    # the corners already there, inside
    val=np.zeros(n); np.add.at(val,a,1); np.add.at(val,b,1); R=np.zeros((n,3)); np.add.at(R,a,mid); np.add.at(R,b,mid); Q=np.zeros((n,3)); fn=np.zeros(n); fin=np.zeros(n)
    for k in range(4): w=np.where((k==3)&tri_,0.,1.); np.add.at(Q,q[:,k],fc*w[:,None]); np.add.at(fn,q[:,k],w); np.add.at(fin,q[:,k],w*inside)
    all_in=(fin==fn)&(fn>0)&(fn==val); k_=np.maximum(val,1)[:,None]; v2=v.copy(); v2[all_in]=((Q/np.maximum(fn,1)[:,None]+2*R/k_+(k_-3)*v)/k_)[all_in]
    en=-np.ones(m,int); en[use]=n+np.arange(use.sum()); fsel=np.where(inside)[0]; fnw=-np.ones(len(q),int); fnw[fsel]=n+use.sum()+np.arange(len(fsel)); V=np.concatenate([v2,ep[use],fc[fsel]]); W_=np.concatenate([A,ea[use],fa[fsel]]); out=[]
    for f in fsel:
        c=[int(x) for x in (q[f][:3] if tri_[f] else q[f])]; k=len(c); es_=[en[ei[f,j]] for j in ((0,1,3) if k==3 else range(4))]
        for j in range(k): out.append((c[j],es_[j],fnw[f],es_[j-1]))
    keep=[]
    for f in np.where(~inside)[0]:
        ring=[]
        for j in range(4):
            if ei[f,j]<0: continue
            ring.append(int(q[f,j])); x=en[ei[f,j]]
            if x>=0: ring.append(int(x))
        if len(ring)==4: keep.append(tuple(ring)); continue
        if len(ring)==3: keep.append((*ring,ring[2])); continue
        s=next(i for i,x in enumerate(ring) if x>=n); ring=ring[s:]+ring[:s]; keep+=[(ring[0],ring[i],ring[i+1],ring[i+1]) for i in range(1,len(ring)-1)]
    return V,np.array(keep+out),W_.astype(A.dtype)
# ---- what's carved, on her left (her right the same): lines down her skin, metres
def line(pts,n=60): p=np.array(pts,float); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; t=np.linspace(0,d[-1],n); return np.column_stack([PchipInterpolator(d,p[:,k])(t) for k in range(3)])
COLLAR=[[.0135,1.4165,.0800],[.032,1.4155,.0830],[.055,1.4175,.0650],[.080,1.4215,.0490],[.105,1.4265,.0350],[.128,1.4300,.0200],[.146,1.4270,.0060]]
MUSCLE=[[.0500,1.5320,-.0060],[.0440,1.5000,.0130],[.0350,1.4720,.0270],[.0240,1.4470,.0420],[.0130,1.4240,.0660]]
G=dict(trap=.0060,collar=.0056,knob=.0022,under=.0024,hollow=.0110,notch=.0110,muscle=.0032,groove=.0018)
def near(p,L):
    """to a line: how far, how far along it (0 to 1), and the nearest place on it"""
    a,b=L[:-1],L[1:]; ab=b-a; t=np.clip(((p[:,None]-a[None])*ab[None]).sum(2)/np.maximum((ab*ab).sum(1),1e-10)[None],0,1); c=a[None]+ab[None]*t[...,None]; d=np.linalg.norm(p[:,None]-c,axis=2); i=d.argmin(1); r=np.arange(len(p)); return d[r,i],(i+t[r,i])/len(a),c[r,i]
def ss(a,lo,hi): x=np.clip((a-lo)/(hi-lo),0,1); return x*x*(3-2*x)
def bump(x,s): return np.exp(-(x/s)**2)
def depth(p,lay):
    """how far each place on her goes out (or in, below nothing); `lay`: puts a line on her skin"""
    from scipy.ndimage import gaussian_filter1d as even; on_her=lay; lay=lambda L: even(on_her(L),1.5,axis=0,mode='nearest'); q=np.column_stack([np.abs(p[:,0]),p[:,1],p[:,2]]); o=np.zeros(len(p)); on=(q[:,1]>1.36)&(q[:,1]<1.55)&(q[:,0]<.17)&(q[:,2]>-.10)
    if not on.any(): return o
    P=q[on]; C=lay(line(COLLAR)); M=lay(line(MUSCLE)); x,y,z=P.T; r=np.zeros(len(P))
    d,t,c=near(P,C); up=(P[:,1]-c[:,1])*.75-(P[:,2]-c[:,2])*.65; front=ss(z,-.02,.01)
    end=ss(t,-.02,.06)*(1-ss(t,.70,.97)); high=.75+.25*bump(t-.30,.28); r+=G['collar']*bump(d,.0075)*end*high+G['knob']*bump(np.linalg.norm(P-C[2],axis=1),.0085)
    r-=G['under']*bump(d-.017,.010)*(up<0)*ss(t,.12,.35)*(1-ss(t,.75,.95))
    # above the collarbone: the hollow between the neck's muscle and the shoulder's
    H=lay(line([[.036,1.4370,.0470],[.060,1.4360,.0390],[.085,1.4360,.0270],[.108,1.4370,.0150]])); dh,th,_=near(P,H); r-=G['hollow']*bump(dh,.0150)*(.55+.45*bump(th-.42,.40))*front
    r-=G['notch']*np.exp(-(x/.0125)**2-((y-1.4270)/.0150)**2)*(z>0)
    dm,tm,_=near(P,M); wide=.0085-.0030*ss(tm,.55,1.); r+=G['muscle']*bump(dm,wide)*ss(tm,.04,.30)*(1-ss(tm,.96,1.))*(.8+.5*ss(tm,.5,.9)); r-=G['groove']*bump(x-.0135,.0065)*ss(y,1.430,1.445)*(1-ss(y,1.468,1.482))*(z>.02)
    # between her neck and the point of her shoulder: let down, so her neck goes up out of level shoulders
    r-=G['trap']*bump(x-.078,.036)*ss(z,-.095,-.035)*(1-ss(z,.022,.046))*ss(y,1.385,1.430)
    o[on]=r; return o
def shade(d):
    """how much of the light gets into what's carved: a hollow is darker"""
    return 1-.42*np.clip(-d/.010,0,1)**.8
def carve(p,n,lay,k=1.):
    """places on her skin, and the way they face, moved: the way they face worked out from how the depth changes round them"""
    f=lambda x: depth(x,lay); d=f(p)*k; a=np.cross(n,np.where(np.abs(n[:,1:2])<.8,[[0,1.,0]],[[1.,0,0]])); a/=np.linalg.norm(a,axis=1,keepdims=True)+1e-12; b=np.cross(n,a); h=.0012; ga=(f(p+a*h)-f(p-a*h))/(2*h); gb=(f(p+b*h)-f(p-b*h))/(2*h); k=np.broadcast_to(np.asarray(k,float),len(p)); m=n-(a*ga[:,None]+b*gb[:,None])*k[:,None]; return p+n*d[:,None],m/np.maximum(np.linalg.norm(m,axis=1,keepdims=True),1e-12),d
