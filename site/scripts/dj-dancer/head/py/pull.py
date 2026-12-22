"""The last millimetres: a smooth pull (biharmonic RBF) that puts the lids', lips' and nose's points and the
outlines where the photos have them, the ears where the side photo has them; the eyeballs stay balls."""
import sys; sys.path.insert(0,'/home/claude/head/py')
from kit import *; import fit, sil, cv2, pickle
from scipy.spatial import cKDTree
from scipy.spatial.distance import cdist
P=R/'photo'; rd=lambda n: cv2.imread(str(P/n))[...,::-1].copy()
front,side=rd('front.png'),rd('side.png'); L=np.load(R/'pts.npz')
d=ict(); t,ft,src=tris(d['f'],d['ft']); mat=d['mat'][src]; tt=t[np.isin(mat,['usemtl:M_Face','usemtl:M_BackHead'])]
K=pickle.load(open(R/'fit3.pkl','rb')); v0=np.load(R/'v3.npy'); C=[Cam(x['R'],x['T'],x['f'],x['c']) for x in K['views']]
c2=np.load(R/'corr2.npz'); idx,wt,spread=c2['idx'],c2['wt'],c2['spread']
base=d['v']
# her mirror image, vertex by vertex (the neutral model is symmetric)
mir=cKDTree(base*[-1,1,1]).query(base)[1]
EYE={'L':(21451,23020),'R':(23021,24590)}
def side_eye(k,v): a,b=EYE[k]; return v[a:b+1]
def rbf(X,D,lam,Y):
    n=len(X); A=cdist(X,X); A=-A; A[np.arange(n),np.arange(n)]+=lam      # |r|: the smoothest bend
    Pm=np.column_stack([np.ones(n),X]); M=np.block([[A,Pm],[Pm.T,np.zeros((4,4))]]); s=np.linalg.solve(M,np.concatenate([D,np.zeros((4,3))]))
    o=np.zeros_like(Y)
    for i in range(0,len(Y),4000): o[i:i+4000]=-cdist(Y[i:i+4000],X)@s[:n]+np.column_stack([np.ones(len(Y[i:i+4000])),Y[i:i+4000]])@s[n:]
    return o
of,os_=sil.photo_outline(front,step=5),sil.photo_outline(side,step=5)
# the ear in the side photo, by eye, on the 1728 x 2304 picture; and which model vertex each is
ear=np.array([[1157,992],[1041,1444],[1274,1110],[1012,1120],[980,1424],[1205,1300]],float)
ev=np.where((np.abs(base[:9409,0])>7.0)&(base[:9409,1]>-2.5)&(base[:9409,1]<5)&(base[:9409,2]>-3.6)&(base[:9409,2]<3.4)&(base[:9409,0]>0))[0]
def ear_ids(v):
    q=C[1](v)[ev][:,:2]
    # helix top, lobe's lowest, helix' back, where the helix meets the head in front, the lobe's front, the back lower rim
    top=ev[np.argmin(q[:,1])]; low=ev[np.argmax(q[:,1]-.0*q[:,0]-1e3*(base[ev,0]<7.35))]
    back=ev[np.argmax(q[:,0]-1e3*(base[ev,0]<8.0))]
    return top,low,back
v=v0.copy()
for it in range(4):
    X=[];D=[];l=[]
    # the front photo's points
    XX=(v[idx]*wt[...,None]).sum(1); q=C[0](XX); p=L['front'][:,:2]; px=q[:,2]/C[0].f
    dx=(p-q[:,:2])*px[:,None]; Rt=C[0].R.T
    good=np.ones(478,bool); good[468:]=False; good[XX[:,1]>6.0]=False
    good&=(np.linalg.norm(dx,axis=1)<.35)
    # the oval's own points are the outline's business
    oval=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]; good[oval]=False
    k=np.where(good)[0]; X.append(XX[k]); D.append((np.column_stack([dx[k],np.zeros(len(k))])@C[0].R)); l.append(np.clip(spread[k],.04,.3)*1.2)
    for vi,(c,nn,m) in enumerate((of,os_)):
        H,W=front.shape[:2]; tri,w3,_=sil.model_outline(C[vi],v,tt,W,H,step=9); Xs=(v[tri]*w3[...,None]).sum(1); q=C[vi](Xs); dist,j=cKDTree(c).query(q[:,:2]); px=q[:,2]/C[vi].f
        r=((c[j]-q[:,:2])*nn[j]).sum(1)*px; ok=(dist*px<.6)&(Xs[:,1]>-14)
        if vi==1: ok&=~((Xs[:,2]<4)&(Xs[:,1]>-3))          # (not the ears here)
        X.append(Xs[ok]); D.append(np.column_stack([nn[j][ok]*r[ok,None],np.zeros(ok.sum())])@C[vi].R); l.append(np.full(ok.sum(),.35))
    # nothing moves at the crown and the back
    far=np.where((base[:11248,2]<-4)|(base[:11248,1]>11))[0][::40]; X.append(v[far]); D.append(np.zeros((len(far),3))); l.append(np.full(len(far),.05))
    X=np.concatenate(X); D=np.concatenate(D); l=np.concatenate(l)
    # one of any two in the same place
    keep=np.ones(len(X),bool); 
    for a,b in cKDTree(X).query_pairs(.02): keep[b]=False
    X,D,l=X[keep],D[keep],l[keep]
    dv=rbf(X,D,l,v)
    # an eyeball only moves and grows as a whole
    for a,b in EYE.values():
        o=v[a:b+1]; n=o+dv[a:b+1]; c0,c1=o.mean(0),n.mean(0); s=np.sqrt(((n-c1)**2).sum()/((o-c0)**2).sum()); dv[a:b+1]=(o-c0)*s+c1-o
    v=v+dv
    XX=(v[idx]*wt[...,None]).sum(1); q=C[0](XX); e=np.linalg.norm((q[:,:2]-p)*(q[:,2]/C[0].f)[:,None],axis=1)
    print(it,'points: median mm',(np.median(e[k])*10).round(2),'90%',(np.percentile(e[k],90)*10).round(2),'moved max mm',(np.linalg.norm(dv,axis=1).max()*10).round(2))
np.save(R/'v4.npy',v); pickle.dump(K,open(R/'cams.pkl','wb'))
