"""The photo's outline where it's skin against the grey, as points with normals; and the model's outline."""
from kit import *
import cv2
def photo_outline(img,step=3):
    lab=cv2.cvtColor(img,cv2.COLOR_RGB2LAB).astype(np.float32)
    H,W=img.shape[:2]
    # the backdrop's own colour, from the picture's edge pixels, smooth over the picture
    g=np.abs(lab[...,1]-128)+np.abs(lab[...,2]-128)
    L0=np.median(np.concatenate([lab[10:90,10:90,0].ravel(),lab[10:90,-90:-10,0].ravel()])); bg=(g<7)&(np.abs(lab[...,0]-L0)<36)
    bg=cv2.morphologyEx(bg.astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5),np.uint8))
    n,lb,st,_=cv2.connectedComponentsWithStats(bg); keep=[i for i in range(1,n) if st[i,4]>4000]
    bg=np.isin(lb,keep); m=(~bg).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
    n,lb,st,_=cv2.connectedComponentsWithStats(m); m=(lb==1+np.argmax(st[1:,4])).astype(np.uint8)
    cs,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); c=max(cs,key=len)[:,0,:].astype(np.float64)
    k=9; t=np.roll(c,-k,0)-np.roll(c,k,0); t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-9; nrm=np.column_stack([t[:,1],-t[:,0]])
    # outward: away from the mask
    q=c+nrm*6; qi=np.clip(q.round().astype(int),0,[W-1,H-1]); s=np.where(m[qi[:,1],qi[:,0]]>0,-1,1); nrm*=s[:,None]
    ins=np.clip((c-nrm*9).round().astype(int),0,[W-1,H-1]); col=img[ins[:,1],ins[:,0]].astype(float)
    skin=(col[:,0]-col[:,2]>22)&(col[:,0]>110)
    edge=(c[:,0]>4)&(c[:,0]<W-5)&(c[:,1]>4)&(c[:,1]<H-5)
    ok=skin&edge
    return c[ok][::step],nrm[ok][::step],m
def model_outline(cam,v,tt,W,H,step=3):
    zb,ti,bc=rast(cam(v),tt,W,H); m=(ti>=0).astype(np.uint8)
    cs,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); c=np.concatenate([x[:,0,:] for x in cs if len(x)>80])
    c=c[(c[:,0]>4)&(c[:,0]<W-5)&(c[:,1]>4)&(c[:,1]<H-5)][::step]
    k=ti[c[:,1],c[:,0]]; b=bc[c[:,1],c[:,0]]; return tt[k],np.column_stack([1-b.sum(1),b]),m
