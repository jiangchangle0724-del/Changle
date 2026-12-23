"""Her head from pictures: ICT's 100 shapes and one camera a picture, by Gauss-Newton on the face points;
then the last millimetres with a smooth pull (RBF), so lids, lips, nose and jaw lie where they are drawn."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import *
import cv2
def rod(w):
    return cv2.Rodrigues(np.asarray(w,float))[0]
class Fit:
    def __init__(s,lam=.02):
        d=ict(); s.d=d; s.v0=d['v'].astype(np.float64); s.ids=d['ids'].astype(np.float64); s.exs=d['exs'].astype(np.float64); s.ex=list(d['ex'])
        c=np.load(R/'corr2.npz'); s.idx,s.wt,s.spread=c['idx'],c['wt'],c['spread']
        s.b=np.zeros(100); s.views=[]; s.lam=lam
        s.X0=(s.v0[s.idx]*s.wt[...,None]).sum(1)
        s.B=(s.ids[:,s.idx]*s.wt[None,...,None]).sum(2).transpose(1,2,0)   # 478,3,100
        s.D=np.zeros((478,3))    # after the pull: how far each point has moved on top
    def view(s,img,pts,yaw=0.,f=None,w=None,expr=()):
        h,wd=img.shape[:2]; f=f or 5.6*min(h,wd)
        FL=np.diag([1.,-1.,-1.])
        Rm=FL@rot(0,yaw,0); z=f*14/(np.linalg.norm(pts[454,:2]-pts[234,:2])/max(np.cos(yaw),.35)+1e-6)
        c=pts[:,:2].mean(0); T=-Rm@np.array([0,-1,6.])+np.array([(c[0]-wd/2)/f*z,(c[1]-h/2)/f*z,z])
        s.views.append(dict(img=img,p=pts[:,:2].copy(),R=Rm,T=T,f=f,c=np.array([wd/2,h/2]),w=np.ones(478) if w is None else w,E=[s.ex.index(e) for e in expr],e=np.zeros(len(expr))))
        return s.views[-1]
    def pts(s,vw=None):
        X=s.X0+s.B@s.b+s.D
        if vw is not None and vw['E']: X=X+np.tensordot(vw['e'],(s.exs[vw['E']][:,s.idx]*s.wt[None,...,None]).sum(2),1)
        return X
    def cam(s,vw): return Cam(vw['R'],vw['T'],vw['f'],vw['c'])
    def step(s,shape=True,only=None):
        V=[v for v in s.views if only is None or v in only]; ne=[len(v['E']) for v in V]
        n=100+sum(6+k for k in ne); A=np.zeros((n,n)); g=np.zeros(n); o=100; err=[]
        for vw,k in zip(V,ne):
            X=s.pts(vw); RX=X@vw['R'].T; e=RX+vw['T']; z=e[:,2:]; q=vw['f']*e[:,:2]/z+vw['c']
            px=z.mean()/vw['f']           # cm a pixel
            r=(q-vw['p'])*px; w=vw['w']/np.maximum(s.spread,.05)*.08
            err.append(np.sqrt((w*(r**2).sum(1)).sum()/w.sum()))
            w=w/np.sqrt(1+(np.linalg.norm(r,axis=1)/.35)**2)      # a far point counts less
            Je=np.zeros((478,2,3)); Je[:,0,0]=Je[:,1,1]=vw['f']/z[:,0]; Je[:,0,2]=-vw['f']*e[:,0]/z[:,0]**2; Je[:,1,2]=-vw['f']*e[:,1]/z[:,0]**2; Je*=px
            JX=Je@vw['R']; J=np.zeros((478,2,n))
            if shape: J[:,:,:100]=JX@s.B
            S=np.zeros((478,3,3)); S[:,0,1]=-RX[:,2]; S[:,0,2]=RX[:,1]; S[:,1,0]=RX[:,2]; S[:,1,2]=-RX[:,0]; S[:,2,0]=-RX[:,1]; S[:,2,1]=RX[:,0]
            J[:,:,o:o+3]=-(Je@S); J[:,:,o+3:o+6]=Je
            if k: J[:,:,o+6:o+6+k]=JX@((s.exs[vw['E']][:,s.idx]*s.wt[None,...,None]).sum(2).transpose(1,2,0))
            JJ=J.reshape(-1,n); ww=np.repeat(w,2)
            A+=JJ.T@(JJ*ww[:,None]); g+=JJ.T@(ww*r.ravel()); vw['_o']=o; o+=6+k
        L=np.zeros(n); L[:100]=s.lam*478*.02; A[np.arange(n),np.arange(n)]+=L; g[:100]+=L[:100]*s.b
        for vw,k in zip(V,ne):
            for j in range(k): A[vw['_o']+6+j,vw['_o']+6+j]+=.05; g[vw['_o']+6+j]+=.05*vw['e'][j]
        A[np.arange(n),np.arange(n)]+=1e-6
        x=-np.linalg.solve(A,g)
        if shape: s.b+=x[:100]
        for vw,k in zip(V,ne):
            a=vw['_o']; vw['R']=rod(x[a:a+3])@vw['R']; vw['T']=vw['T']+x[a+3:a+6]
            if k: vw['e']=np.clip(vw['e']+x[a+6:a+6+k],-.1,1.1)
        return err
    def mesh(s): return s.v0+np.tensordot(s.b,s.ids,1)
def overlay(vw,q,scale=1.,pt=True,path=None):
    im=vw['img'].copy()
    for (x,y),(a,b) in zip(vw['p'],q):
        cv2.line(im,(int(x*8),int(y*8)),(int(a*8),int(b*8)),(255,60,60),1,cv2.LINE_AA,3)
        cv2.circle(im,(int(x*8),int(y*8)),14,(60,255,60),-1,cv2.LINE_AA,3)
    if path: cv2.imwrite(path,im[...,::-1])
    return im
