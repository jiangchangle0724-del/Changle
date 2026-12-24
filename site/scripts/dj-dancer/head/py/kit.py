"""Small tools for the head: triangles, normals, a rasteriser (screen or UV space), a camera."""
import os, numpy as np, numba as nb
from pathlib import Path
R=Path(os.environ.get('HEAD_WORK') or Path(__file__).resolve().parents[1]/'work')

def ict():
    d=np.load(R/'ict.npz'); return {k:d[k] for k in d.files}

def tris(f,ft=None):
    """quads (or triangles with -1) to triangles"""
    q=f[:,3]>=0
    a=np.concatenate([f[:,[0,1,2]],f[q][:,[0,2,3]]])
    src=np.concatenate([np.arange(len(f)),np.where(q)[0]])
    if ft is None: return a,src
    return a,np.concatenate([ft[:,[0,1,2]],ft[q][:,[0,2,3]]]),src

def normals(v,t):
    n=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
    o=np.zeros_like(v)
    for i in range(3): np.add.at(o,t[:,i],n)
    return o/np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-9)

@nb.njit(cache=True,fastmath=True)
def _rast(p,t,W,H,cull):
    zb=np.full((H,W),1e30,np.float32); ti=np.full((H,W),-1,np.int32); bc=np.zeros((H,W,2),np.float32)
    for k in range(len(t)):
        a,b,c=t[k]
        x0,y0,z0=p[a]; x1,y1,z1=p[b]; x2,y2,z2=p[c]
        d=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if d==0 or (cull==1 and d>0) or (cull==-1 and d<0): continue
        ax=max(int(np.floor(min(x0,x1,x2))),0); bx=min(int(np.ceil(max(x0,x1,x2))),W-1)
        ay=max(int(np.floor(min(y0,y1,y2))),0); by=min(int(np.ceil(max(y0,y1,y2))),H-1)
        for y in range(ay,by+1):
            for x in range(ax,bx+1):
                px=x+0.5; py=y+0.5
                u=((px-x0)*(y2-y0)-(x2-x0)*(py-y0))/d
                w=((x1-x0)*(py-y0)-(px-x0)*(y1-y0))/d
                if u<-1e-6 or w<-1e-6 or u+w>1+1e-6: continue
                z=z0+u*(z1-z0)+w*(z2-z0)
                if z<zb[y,x]:
                    zb[y,x]=z; ti[y,x]=k; bc[y,x,0]=u; bc[y,x,1]=w
    return zb,ti,bc

def rast(p,t,W,H,cull=0):
    return _rast(p.astype(np.float64),t.astype(np.int64),W,H,cull)

def interp(ti,bc,t,a):
    """an attribute a (per vertex) over a raster"""
    m=ti>=0; k=t[ti[m]]; u=bc[m][:,:1]; w=bc[m][:,1:]
    o=np.zeros(ti.shape+(a.shape[1],),np.float32)
    o[m]=a[k[:,0]]*(1-u-w)+a[k[:,1]]*u+a[k[:,2]]*w
    return o

class Cam:
    """pinhole: X to R X + T (camera looks down +z, y down), focal f in pixels, centre c"""
    def __init__(s,R,T,f,c): s.R,s.T,s.f,s.c=np.asarray(R,float),np.asarray(T,float),float(f),np.asarray(c,float)
    def eye(s,v): return v@s.R.T+s.T
    def __call__(s,v):
        e=s.eye(v); return np.column_stack([s.f*e[:,0]/e[:,2]+s.c[0],s.f*e[:,1]/e[:,2]+s.c[1],e[:,2]])
    @property
    def pos(s): return -s.R.T@s.T

def rot(ax,ay,az):
    cx,sx,cy,sy,cz,sz=np.cos(ax),np.sin(ax),np.cos(ay),np.sin(ay),np.cos(az),np.sin(az)
    return np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])
