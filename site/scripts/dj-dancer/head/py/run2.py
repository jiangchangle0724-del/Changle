import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import *; from lmk import points; import fit, cv2, pickle, os
P=R/'photo'; rd=lambda n: cv2.imread(str(P/n))[...,::-1].copy()
front,side=rd('front.png'),rd('side.png')
if not os.path.exists(R/'pts.npz'): np.savez(R/'pts.npz',**{n:points(rd(n+'.png')) for n in('front','side','smile','closed')})
L=np.load(R/'pts.npz'); pf,ps=L['front'],L['side']
for lam in (.25,.05,.015,.004):
    F=fit.Fit(lam=lam); a=F.view(front,pf,0.); X=F.X0; w=np.where(X[:,0]>-.3,1.,0.); b=F.view(side,ps,-1.08,w=w)
    for i in range(6): F.step(shape=False)
    for i in range(40): e=F.step()
    print(lam,'fit cm',np.round(e,3),'|b|',np.linalg.norm(F.b).round(2),'max',np.abs(F.b).max().round(2))
    if lam==.015:
        pickle.dump(dict(b=F.b,views=[{k:v for k,v in x.items() if k!='img'} for x in F.views]),open(R/'fit2.pkl','wb'))
        im=[fit.overlay(vw,F.cam(vw)(F.pts(vw))[:,:2]) for vw in (a,b)]
        o=np.concatenate([im[0][500:1900,150:1600],im[1][500:1900,50:1500]],1); cv2.imwrite(str(R/'ref/ov2.jpg'),o[...,::-1],[1,88])
