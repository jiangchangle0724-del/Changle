"""A quick look at the bare shape: a soft key light, from any side, close up if asked."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import *; import cv2
d=ict(); t,ft,src=tris(d['f'],d['ft']); mat=d['mat'][src]
NOT=['usemtl:M_EyeOcclusion','usemtl:M_LacrimalFluid','usemtl:M_EyeBlend','usemtl:M_EyeLashes']
def shot(v,yaw=0,pitch=0,W=600,H=800,cm=30,at=(0,-1.5,2.),skip=NOT,ball=None,light=(-.4,.6,.7)):
    FL=np.diag([1.,-1.,-1.]); Rm=rot(np.radians(pitch),np.radians(yaw),0); f=110*W/cm; cam=Cam(FL@Rm,FL@(-Rm@np.array(at,float))+[0,0,110],f,[W/2,H/2])
    tt=t[~np.isin(mat,skip)]; vv=v; nn=normals(v,t)
    zb,ti,bc=rast(cam(vv),tt,W,H); n=interp(ti,bc,tt,nn); n/=np.maximum(np.linalg.norm(n,axis=2,keepdims=True),1e-6); nc=n@Rm.T
    l=np.array(light,float); l/=np.linalg.norm(l); h=l+[0,0,1]; h/=np.linalg.norm(h)
    s=np.clip(nc@l,0,1)*.75+np.clip(nc[...,1]*.5+.5,0,1)*.22; sp=np.clip(nc@h,0,1)**24*.18
    im=np.where((ti>=0)[...,None],np.clip(s[...,None]*np.array([232,205,192])+sp[...,None]*255,0,255),34); return im.astype(np.uint8)
import pickle
def with_balls(v,EYE):
    """her own eyeballs in place of the model's: a ball, the cornea's bulge towards the lens"""
    th=np.linspace(0,np.pi,60); ph=np.linspace(0,2*np.pi,64,endpoint=False); g=[[0,0]]; 
    P=np.array([[np.sin(a)*np.cos(q),np.sin(a)*np.sin(q),np.cos(a)] for a in th for q in ph]); bul=1+.115*np.exp(-(np.degrees(np.arccos(np.clip(P[:,2],-1,1)))/19.)**2.6); P=P*bul[:,None]*EYE['r']
    F=[]; m=len(ph)
    for i in range(len(th)-1):
        for j in range(m): a,b_=i*m+j,i*m+(j+1)%m; F+=[[a,a+m,b_],[b_,a+m,b_+m]]
    return P,np.array(F)
