"""Her head on her body: the head's own neck laid onto the body's, so where one ends and the other begins nothing shows:
the same place, the same way it faces, the same colour."""
from fit import *
from scipy.spatial import cKDTree
HS=.0091; HO=np.array([0,1.5549,-.005])      # the head's centimetres to her metres: her chin some seven centimetres over her collarbones: a neck, not a stalk (Steve on Dec 22)
def tri(q): t=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]); return t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
def normals(v,t):
    n=np.zeros_like(v); c=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
    for i in range(3): np.add.at(n,t[:,i],c)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def closest(p,v,t,n=None,k=12):
    """nearest place on a surface (triangles): the point, its normal, which triangle, where in it"""
    c=v[t].mean(1); _,I=cKDTree(c).query(p,k=k); best=np.full(len(p),1e9); P=np.zeros_like(p); B=np.zeros((len(p),3)); TI=np.zeros(len(p),int)
    for j in range(k):
        a,b,c_=[v[t[I[:,j],m]] for m in range(3)]; ab,ac,ap=b-a,c_-a,p-a; d00=(ab*ab).sum(1); d01=(ab*ac).sum(1); d11=(ac*ac).sum(1); d20=(ap*ab).sum(1); d21=(ap*ac).sum(1); de=np.maximum(d00*d11-d01*d01,1e-18); vv=(d11*d20-d01*d21)/de; ww=(d00*d21-d01*d20)/de; bc=np.column_stack([1-vv-ww,vv,ww]); bc=np.clip(bc,0,1); bc/=bc.sum(1,keepdims=True); q=a*bc[:,:1]+b*bc[:,1:2]+c_*bc[:,2:]; d=np.linalg.norm(p-q,axis=1); m=d<best; best[m]=d[m]; P[m]=q[m]; B[m]=bc[m]; TI[m]=I[m,j]
    N=None if n is None else (n[t[TI]]*B[...,None]).sum(1)
    if N is not None: N/=np.linalg.norm(N,axis=1,keepdims=True)
    return P,N,TI,B
