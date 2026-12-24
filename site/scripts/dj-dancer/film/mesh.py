"""Triangles: points in one place made one, a mesh's open edges, Loop's subdivision as a matrix."""
import numpy as np
from scipy.spatial import cKDTree
def weld(p,f,e=4e-5):
    key=np.round(p/e).astype(np.int64); _,fi,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); return p[fi],inv.ravel()[f],fi
def edges(f):
    e=np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1); u,c=np.unique(e,axis=0,return_counts=True); return u[c==1]
def finer(n,F):
    """Loop's subdivision, once: a matrix that makes the finer points of any pose from the coarse ones; the finer triangles; how corners' values go over"""
    from scipy.sparse import coo_matrix
    m=len(F); e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); op=np.concatenate([F[:,2],F[:,0],F[:,1]]); es=np.sort(e,1); u,inv,c=np.unique(es,axis=0,return_inverse=True,return_counts=True); inv=inv.ravel(); ne=len(u); r,k,w=[],[],[]
    def put(a,b,x): r.append(np.asarray(a)); k.append(np.asarray(b)); w.append(np.broadcast_to(x,np.shape(a)).astype(float))
    inner=c==2; ie=np.arange(ne); put(n+ie[inner],u[inner,0],3/8); put(n+ie[inner],u[inner,1],3/8); g=inner[inv]; put(n+inv[g],op[g],1/8); b=~inner; put(n+ie[b],u[b,0],.5); put(n+ie[b],u[b,1],.5)
    # the old points: inside by their neighbours, on an edge along it
    deg=np.bincount(u.ravel(),minlength=n); edge=np.zeros(n,bool); be=u[c==1]; edge[be.ravel()]=True; nb=np.bincount(be.ravel(),minlength=n); bet=np.where(deg==3,3/16,3/(8*np.maximum(deg,1))); v=np.where(~edge&(deg>0))[0]; put(v,v,1-deg[v]*bet[v]); a_=np.concatenate([u,u[:,::-1]]); q=~edge[a_[:,0]]; put(a_[q,0],a_[q,1],bet[a_[q,0]]); ev=np.where(edge&(nb==2))[0]; put(ev,ev,.75); b_=np.concatenate([be,be[:,::-1]]); q=nb[b_[:,0]]==2; put(b_[q,0],b_[q,1],1/8); ot=np.where((edge&(nb!=2))|(deg==0))[0]; put(ot,ot,1.)
    S=coo_matrix((np.concatenate(w),(np.concatenate(r),np.concatenate(k))),(n+ne,n)).tocsr(); m0,m1,m2=n+inv[:m],n+inv[m:2*m],n+inv[2*m:]; F2=np.stack([np.stack([F[:,0],m0,m2],1),np.stack([m0,F[:,1],m1],1),np.stack([m2,m1,F[:,2]],1),np.stack([m0,m1,m2],1)],1).reshape(-1,3)
    def corners(x):
        x=np.asarray(x,float); x=x.reshape(m,3,-1); a,b,c_=x[:,0],x[:,1],x[:,2]; ab,bc,ca=(a+b)/2,(b+c_)/2,(c_+a)/2; return np.stack([np.stack([a,ab,ca],1),np.stack([ab,b,bc],1),np.stack([ca,bc,c_],1),np.stack([ab,bc,ca],1)],1).reshape(m*12,-1).squeeze()
    return S,F2,corners
