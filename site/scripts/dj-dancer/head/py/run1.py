import sys; sys.path.insert(0,'/home/claude/head/py')
from kit import *; from lmk import points; import fit, cv2
P=R/'photo'; rd=lambda n: cv2.imread(str(P/n))[...,::-1].copy()
front,side=rd('front.png'),rd('side.png')
pf,ps=points(front),points(side)
print('front',pf is not None,'side',ps is not None)
F=fit.Fit(lam=.25)
a=F.view(front,pf,0.)
# the far half of the side view is hidden: her right side's points (x<0) weigh nothing there
X=F.X0; w=np.where(X[:,0]>-.3,1.,0.); 
b=F.view(side,ps,-1.15,w=w)
for i in range(6): e=F.step(shape=False)
print('pose',np.round(e,3))
for i in range(25): e=F.step()
print('fit cm',np.round(e,3),'|b|',np.linalg.norm(F.b).round(2),'max',np.abs(F.b).max().round(2),'dist',a['T'][2].round(1),b['T'][2].round(1))
for vw,n in ((a,'f'),(b,'s')):
    q=F.cam(vw)(F.pts(vw)); fit.overlay(vw,q[:,:2],path=str(R/f'ref/ov_{n}.jpg'))
    yaw=np.degrees(np.arctan2(-vw['R'][2,0],vw['R'][2,2])); print(n,'yaw',yaw.round(1))
np.savez(R/'fit1.npz',b=F.b,**{f'{n}_{k}':v[k] for v,n in ((a,'f'),(b,'s')) for k in('R','T','f','c','p')})
# the model over the picture
d=F.d; t,ft,src=tris(d['f'],d['ft']); mat=d['mat'][src]; tt=t[np.isin(mat,['usemtl:M_Face','usemtl:M_BackHead','usemtl:M_ScleraLeft','usemtl:M_ScleraRight'])]
v=F.mesh(); outs=[]
for vw in (a,b):
    H,W=vw['img'].shape[:2]; c=F.cam(vw); zb,ti,bc=rast(c(v),tt,W,H)
    n=interp(ti,bc,tt,normals(v,t)); n/=np.maximum(np.linalg.norm(n,axis=2,keepdims=True),1e-6); nc=n@vw['R'].T
    s=np.clip(-nc[...,2],0,1)*.75+.2; m=ti>=0
    sh=np.where(m[...,None],s[...,None]*np.array([225,205,195]),vw['img']); outs+=[vw['img'],sh]
    ed=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_GRADIENT,np.ones((3,3),np.uint8))>0; o=vw['img'].copy(); o[ed]=[255,0,0]; outs.append(o)
o=np.concatenate([cv2.resize(x.astype(np.float32),(576,768),interpolation=cv2.INTER_AREA) for x in outs],1); cv2.imwrite(str(R/'ref/fit1.jpg'),o[...,::-1],[1,90])
