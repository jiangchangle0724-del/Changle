"""Her two halves alike (Dec 24). Only one side of her was in the side photo, and its face points, read off a face turned
60 degrees, had pulled that half forward: her left brow stood 6 mm and the corner of her mouth 9 mm before the right ones.
How deep each place lies is now the same on both sides: half the first fit (one shape for both sides, from both photos), half
the side the front photo alone drew; the line down her middle, which the side photo's outline drew, stays. Every point moves
along the front photo's own line of sight, so her skin still falls where it did. v5.npy in, v6.npy out (the skin's scripts
keep reading v5: their pictures were laid on it)."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import *; import pickle
from scipy.spatial import cKDTree; import scipy.sparse as sp
def s(a,lo,hi): x=np.clip((a-lo)/(hi-lo),0,1); return x*x*(3-2*x)
if __name__=='__main__':
    d=ict(); b=d['v'].astype(float); v5=np.load(R/'v5.npy').astype(float); v3=np.load(R/'v3.npy').astype(float); E=pickle.load(open(R/'eyes.pkl','rb')); K=pickle.load(open(R/'cams.pkl','rb'))['views'][0]; cam=-np.array(K['R']).T@np.array(K['T'])
    n=len(b); j=cKDTree(b*[-1,1,1]).query(b)[1]; off=v5[:,2]-v3[:,2]
    # what her middle line moved by, height by height
    m=np.where((np.arange(n)<9409)&(np.abs(b[:,0])<.10)&(b[:,2]>7.5))[0]; ys=np.arange(-9.5,12.5,.25); mid=np.array([off[m[np.argsort(np.abs(b[m,1]-y_)-.02*b[m,2])[:3]]].mean() for y_ in ys]); mid=np.convolve(np.pad(mid,2,mode='edge'),np.ones(5)/5,'valid'); M=np.interp(b[:,1],ys,mid)
    right=np.where(b[:,0]<=0,off,off[j])            # the front photo's own side, for both
    want=v3[:,2]+M+.5*(right-M); both=.5*(v5[:,2]+v5[j,2])
    face=np.exp(-(np.maximum(np.abs(b[:,0])-6.4,0)/1.2)**2)*s(b[:,2],1.,4.)*s(b[:,1],-9.5,-7.5)*(1-s(b[:,1],8.5,11.)); tgt=both+(want-both)*face; w=s(np.abs(b[:,0]),.10,1.1)*(np.arange(n)<9409)
    # (at her eyes nothing moves: the lids lie on the balls. From there it comes in slowly, smoothed over the mesh, so no fold shows)
    q=d['f'][:9230]; e=np.concatenate([np.column_stack([q[:,i],q[:,(i+1)%4]]) for i in range(4)]); e=e[(e>=0).all(1)]; A=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n)).tocsr(); A=((A+A.T)>0).astype(float); G=sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
    far=np.ones(n)
    for c0 in E['c'].values(): far*=s(np.linalg.norm((v5-c0)*[.8,1.,.7],axis=1),1.35,4.6)
    keep=np.zeros(n); 
    for c0 in E['c'].values(): keep=np.maximum(keep,1-s(np.linalg.norm((v5-c0)*[.8,1.,.7],axis=1),1.35,1.9))
    mid_=1-s(np.abs(b[:,0]),.05,.5); dz=(tgt-v5[:,2])*w*far
    for _ in range(140): dz=dz+(G@dz-dz)*.6*(1-np.maximum(keep,mid_))
    k=(v5[:,2]+dz-cam[2])/(v5[:,2]-cam[2]); v6=cam+(v5-cam)*k[:,None]; v6[9409:]=v5[9409:]
    # the back of her head and her neck meet the face where it is now
    f=np.arange(9409); D,i=cKDTree(b[f]).query(b[9409:14062]); at=D<.6; mv=(v6-v5)[f[i]]*(np.exp(-(D/.25)**2))[:,None]; v6[9409:14062]+=mv
    np.save(R/'v6.npy',v6); q=v6; dq=(q-q[j]*[-1,1,1])[(b[:,0]>.05)&(np.arange(n)<9409)&(b[:,2]>3)]; print('moved mm',(np.linalg.norm(v6-v5,axis=1).max()*10).round(1),'| left against right now, mm: z',(np.abs(dq[:,2]).mean()*10).round(2),'y',(np.abs(dq[:,1]).mean()*10).round(2))
