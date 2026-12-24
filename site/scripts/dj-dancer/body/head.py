"""The head's parts in her metres, its neck run into the body's."""
from neck import *
from throat import carve,shade
from paths import HEAD; HW=HEAD/'web'
def read(meta,binf):
    m=json.load(open(meta)); b=open(binf,'rb').read(); return m,(lambda q: np.frombuffer(b,np.float32 if q['type']=='f' else np.uint32,q['n'],q['off']))
def settle(p):
    """how far her head's neck (its own centimetres) lies on her body's there: not at all at 0, on it at 1. Her throat comes to it from under her chin, its sides and back in one long curve"""
    jaw=ss(p[:,2],-1.6,6.6); return ss(-p[:,1],6.9+2.4*jaw,10.7+.5*jaw)
def head(h):
    """h: her body (tube.py). What comes back: each part of the head (places, normals, map places, triangles, how much of it is the seam)"""
    m,A=read(HW/'head.json',HW/'head.bin'); v,t=h.v0,h.t; n=normals(v,t); R=lambda q,k: A(q).reshape(-1,k).astype(float); X={}
    for k in ('face','back'):
        x=m[k]; p=R(x['pos'],3); nr=R(x['nor'],3); I=A(x['idx']).reshape(-1,3); y=-p[:,1]; w=settle(p)[:,None]; low=w[:,0]>0; q=p*HS+HO; P,N,_,_=closest(q[low],v,t,n); q[low]=q[low]*(1-w[low])+(P+N*.0004)*w[low]; nr[low]=nr[low]*(1-w[low])+N*w[low]; X[k]=[p,q,nr,I,y]
    # (its two pieces face the same way where they meet, or carving would part them)
    f,b=X['face'],X['back']; d,j=cKDTree(f[0]).query(b[0]); at=np.where(d<.02)[0]; s=f[2][j[at]]+b[2][at]; f[2][j[at]]=s; b[2][at]=s
    for a in (f,b): a[2]/=np.linalg.norm(a[2],axis=1,keepdims=True)
    # her throat carved as her body's is: throat.py
    Q=np.concatenate([f[1],b[1]]); T=np.concatenate([f[3],b[3]+len(f[1])]); Y=np.concatenate([f[4],b[4]]); T=T[(Y[T]>2.).all(1)]; on=lambda L: np.where(L[:,1:2]>1.462,closest(L,Q,T)[0],closest(L,v,t)[0]); out={}
    for k in ('face','back'):
        x=m[k]; p,q,nr,I,y=X[k]; z=y>2.; dp=np.zeros(len(q)); q[z],nr[z],dp[z]=carve(q[z],nr[z],on); keep=(y[I]<13.4).all(1)
        # (the two pictures run into her body's one colour below the ear, or their edge shows down the side of her neck)
        edge=f[0][j[at]]; edge=edge[edge[:,2]<5.]      # (the head's back holds her mouth's lining too: that edge isn't this one)
        side=ss(y,3.2,5.4)*(1 if k=='back' else 1-ss(cKDTree(edge).query(p)[0],.2,3.4)); on_=settle(p)
        out[k]=dict(p=q,n=nr,low=on_,uv=A(x['uv']).reshape(-1,2),y=y,t=I[keep],seam=np.maximum(ss(on_,.10,.90),side),ho=A(x['ho'])*shade(dp),morph={mn:R(d['p'],3)*HS for mn,d in x['morph'].items()},mn={mn:R(d['n'],3) for mn,d in x['morph'].items()})
    return out
