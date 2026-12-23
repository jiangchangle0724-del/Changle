"""The model's edges drawn over a photo, close up."""
from kit import *
import cv2
def wire(img,cam,v,f,box,zoom=3,col=(0,255,120),parts=None,hide=True,t=None):
    x0,y0,x1,y1=box; im=cv2.resize(img[y0:y1,x0:x1],None,fx=zoom,fy=zoom,interpolation=cv2.INTER_CUBIC)
    p=cam(v); eye=cam.pos; n=normals(v,t); vis=((eye-v)*n).sum(1)>0
    q=((p[:,:2]-[x0,y0])*zoom*16).astype(int)
    for a in f:
        a=a[a>=0]; 
        if not vis[a].all(): continue
        k=q[a]
        if (k[:,0].max()<0) or (k[:,1].max()<0) or (k[:,0].min()>im.shape[1]*16) or (k[:,1].min()>im.shape[0]*16): continue
        cv2.polylines(im,[k.reshape(-1,1,2)],True,col,1,cv2.LINE_AA,4)
    return im
