"""The head's parts in her metres, its neck run into the body's."""
from neck import *
from paths import HEAD; HW=HEAD/'web'
def read(meta,binf):
    m=json.load(open(meta)); b=open(binf,'rb').read(); return m,(lambda q: np.frombuffer(b,np.float32 if q['type']=='f' else np.uint32,q['n'],q['off']))
def head(v,t,n):
    """v, t, n: the body. What comes back: each part of the head (places, normals, map places, triangles, how much of it is the seam)"""
    m,A=read(HW/'head.json',HW/'head.bin'); out={}
    for k in ('face','back'):
        x=m[k]; p=A(x['pos']).reshape(-1,3).astype(float); nr=A(x['nor']).reshape(-1,3).astype(float); uv=A(x['uv']).reshape(-1,2); I=A(x['idx']).reshape(-1,3); ho=A(x['ho'])
        y=-p[:,1]; w=ss(y,8.2,11.6); q=p*HS+HO; low=w>0; P,N,_,_=closest(q[low],v,t,n); q[low]=q[low]*(1-w[low,None])+(P+N*.0004)*w[low,None]; nr[low]=nr[low]*(1-w[low,None])+N*w[low,None]; nr/=np.linalg.norm(nr,axis=1,keepdims=True)
        keep=(y[I]<13.4).all(1); out[k]=dict(p=q,n=nr,uv=uv,y=y,t=I[keep],seam=ss(y,8.8,11.8),ho=ho,morph={mn:A(d['p']).reshape(-1,3)*HS for mn,d in x['morph'].items()},mn={mn:A(d['n']).reshape(-1,3) for mn,d in x['morph'].items()})
    return out
