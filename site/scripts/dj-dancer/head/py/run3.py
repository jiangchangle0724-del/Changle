import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import *; import fit, sil, cv2, pickle
from scipy.spatial import cKDTree
P=R/'photo'; rd=lambda n: cv2.imread(str(P/n))[...,::-1].copy()
front,side=rd('front.png'),rd('side.png'); L=np.load(R/'pts.npz'); pf,ps=L['front'],L['side']
F=fit.Fit(lam=.02); d=F.d; t,ft,src=tris(d['f'],d['ft']); mat=d['mat'][src]
tt=t[np.isin(mat,['usemtl:M_Face','usemtl:M_BackHead'])]
# trust in the points: the forehead's and the oval's are guesses, lids and lips are lines
X=F.X0; wf=np.ones(478); wf[X[:,1]>6.2]=.12; wf[468:]=0
ws=np.where(X[:,0]>.4,.5,0.); ws[X[:,1]>6.2]=0; ws[468:]=0
a=F.view(front,pf,0.,w=wf); b=F.view(side,ps,-1.08,w=ws)
for i in range(6): F.step(shape=False)
for i in range(12): F.step()
of=sil.photo_outline(front); os_=sil.photo_outline(side)
for (c,n,m),im,nm in ((of,front,'f'),(os_,side,'s')):
    o=im.copy()
    for x,y in c.astype(int): cv2.circle(o,(x,y),2,(0,255,0),-1)
    cv2.imwrite(str(R/f'ref/sil_{nm}.jpg'),cv2.resize(o,None,fx=.4,fy=.4,interpolation=cv2.INTER_AREA)[...,::-1])
base_step=F.step
def step_with_outline(wo=.9,lam=None):
    """one step of the points and the outlines together"""
    V=F.views; n=100+12; A=np.zeros((n,n)); g=np.zeros(n); v=F.mesh(); rep=[]
    for vi,(vw,(c,nn,m)) in enumerate(zip(V,(of,os_))):
        H,W=vw['img'].shape[:2]; tri,w3,mm=sil.model_outline(F.cam(vw),v,tt,W,H)
        Xs=(v[tri]*w3[...,None]).sum(1); Bs=(F.ids[:,tri]*w3[None,...,None]).sum(2).transpose(1,2,0)
        q=F.cam(vw)(Xs); T=cKDTree(c); dist,j=T.query(q[:,:2]); px=q[:,2].mean()/vw['f']
        r=((q[:,:2]-c[j])*nn[j]).sum(1)*px; ok=(dist*px<1.2)&(Xs[:,1]>-10.5)     # not the neck's lower half
        Xs,Bs,r,nj,tri=Xs[ok],Bs[ok],r[ok],nn[j][ok],tri[ok]
        rep.append((np.sqrt((r**2).mean()),len(r)))
        w=wo*478*.35/max(len(r),1)/np.sqrt(1+(r/.25)**2)
        RX=Xs@vw['R'].T; e=RX+vw['T']; z=e[:,2]
        Je=np.zeros((len(r),2,3)); Je[:,0,0]=Je[:,1,1]=vw['f']/z; Je[:,0,2]=-vw['f']*e[:,0]/z**2; Je[:,1,2]=-vw['f']*e[:,1]/z**2; Je*=px
        jn=(nj[:,None,:]@Je)[:,0]; S=np.zeros((len(r),3,3)); S[:,0,1]=-RX[:,2]; S[:,0,2]=RX[:,1]; S[:,1,0]=RX[:,2]; S[:,1,2]=-RX[:,0]; S[:,2,0]=-RX[:,1]; S[:,2,1]=RX[:,0]
        J=np.zeros((len(r),n)); J[:,:100]=((jn@vw['R'])[:,None,:]@Bs)[:,0]; o=100+6*vi; J[:,o:o+3]=-(jn[:,None,:]@S)[:,0]; J[:,o+3:o+6]=jn
        A+=J.T@(J*w[:,None]); g+=J.T@(w*r)
    F.extra=(A,g); return rep
# the points' own step, with the outlines' part added
src_=open(__file__.rsplit('/',1)[0]+'/fit.py').read()
import types
code=src_[src_.index('    def step('):src_.index('    def mesh(')].replace("        A[np.arange(n),np.arange(n)]+=1e-6\n","        A[np.arange(n),np.arange(n)]+=1e-6\n        if getattr(s,'extra',None) is not None: A+=s.extra[0]; g+=s.extra[1]\n").replace('    def step(','def step(',1)
import textwrap
ns={'np':np,'rod':fit.rod}; exec(textwrap.dedent(code) if code.startswith('    ') else 'def _x():\n pass\n'+textwrap.dedent('    '+code),ns); F.step=types.MethodType(ns['step'],F)
for i in range(40):
    rep=step_with_outline(); e=F.step()
    if i%8==0 or i==39: print(i,'points',np.round(e,3),'outline',[(round(x,3),n) for x,n in rep],'|b|',np.linalg.norm(F.b).round(2),np.abs(F.b).max().round(2))
pickle.dump(dict(b=F.b,views=[{k:v for k,v in x.items() if k!='img'} for x in F.views]),open(R/'fit3.pkl','wb'))
allt=t[np.isin(mat,['usemtl:M_Face','usemtl:M_BackHead','usemtl:M_ScleraLeft','usemtl:M_ScleraRight'])]
v=F.mesh(); np.save(R/'v3.npy',v); outs=[]
for vw in (a,b):
    H,W=vw['img'].shape[:2]; c=F.cam(vw); zb,ti,bc=rast(c(v),allt,W,H)
    n=interp(ti,bc,allt,normals(v,t)); n/=np.maximum(np.linalg.norm(n,axis=2,keepdims=True),1e-6); nc=n@vw['R'].T
    s=np.clip(nc@np.array([.25,-.45,-.85]),0,1)*.8+.15; m=ti>=0
    sh=np.where(m[...,None],s[...,None]*np.array([225,205,195]),vw['img']); outs+=[sh]
    ed=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_GRADIENT,np.ones((3,3),np.uint8))>0; o=vw['img'].copy(); o[ed]=[255,0,0]; outs.append(o)
o=np.concatenate([cv2.resize(x.astype(np.float32),(720,960),interpolation=cv2.INTER_AREA) for x in outs],1); cv2.imwrite(str(R/'ref/fit3.jpg'),o[...,::-1],[1,90])
