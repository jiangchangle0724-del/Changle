"""Her skin: the photos through their cameras onto the model's own UV map (2048), front and side matched in
colour and joined where each sees best, what no photo sees filled in; shine and the photo's shading taken down."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import *; import cv2, pickle, loops
from scipy.ndimage import gaussian_filter, distance_transform_edt
N=2048
P=R/'photo'; rd=lambda n: cv2.imread(str(P/n))[...,::-1].astype(np.float32)/255
lin=lambda c: np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); srgb=lambda c: np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055)
d=ict(); t,ft,src=tris(d['f'],d['ft']); mat=d['mat'][src]
K=pickle.load(open(R/'cams.pkl','rb')); C=[Cam(x['R'],x['T'],x['f'],x['c']) for x in K['views']]
v=np.load(R/'v5.npy')
def uvrast(part,off):
    """the UV map drawn: which triangle and where in it, for each texel (padded one texel by the rasteriser)"""
    T,F=t[mat==part],ft[mat==part]; uv=d['vt']-[off,0]; p=np.column_stack([uv[:,0]*N,(1-uv[:,1])*N,np.zeros(len(uv))]); zb,ti,bc=rast(p,F,N,N); return T,ti,bc
def over(T,ti,bc,a): return interp(ti,bc,T,a.astype(np.float32))
def project(img,cam,X,nr,v,skip=(),bias=.12):
    """an image seen at each texel: its colour, how squarely it's seen, whether anything's in front"""
    H,W=img.shape[:2]; q=cam(X.reshape(-1,3)).reshape(X.shape)
    occ=~np.isin(mat,['usemtl:M_EyeLashes','usemtl:M_EyeOcclusion','usemtl:M_LacrimalFluid','usemtl:M_EyeBlend',*skip]); zb,_,_=rast(cam(v),t[occ],W,H)
    mx,my=(q[...,0]-.5).astype(np.float32),(q[...,1]-.5).astype(np.float32)
    col=cv2.remap(img,mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    z=cv2.remap(zb.astype(np.float32),mx,my,cv2.INTER_NEAREST,borderMode=cv2.BORDER_CONSTANT,borderValue=0)
    see=(q[...,2]<z+bias)&(mx>1)&(my>1)&(mx<W-2)&(my<H-2)
    d_=cam.pos-X; d_/=np.linalg.norm(d_,axis=-1,keepdims=True); f=(d_*nr).sum(-1)
    return col,np.clip(f,0,1),see
if __name__=='__main__':
    T,ti,bc=uvrast('usemtl:M_Face',0); on=ti>=0; nv=normals(v,t); X=over(T,ti,bc,v); nr=over(T,ti,bc,nv); nr/=np.maximum(np.linalg.norm(nr,axis=2,keepdims=True),1e-6)
    front,side=rd('front.png'),rd('side.png')
    cf,ff,sf=project(front,C[0],X,nr,v); cs,fs,ss=project(side,C[1],X,nr,v)
    np.savez_compressed(R/'uv_face.npz',ti=ti,bc=bc)
    wf=np.where(on&sf,np.clip((ff-.18)/.5,0,1)**1.5,0); ws=np.where(on&ss,np.clip((fs-.25)/.5,0,1)**1.5,0)
    cv2.imwrite(str(R/'ref/b_front.jpg'),(np.where(on[...,None],cf*np.clip(wf*3,0,1)[...,None],.2)*255)[::2,::2,::-1]); cv2.imwrite(str(R/'ref/b_side.jpg'),(np.where(on[...,None],cs*np.clip(ws*3,0,1)[...,None],.2)*255)[::2,::2,::-1])
    # is the UV map its own mirror image?
    m=on&on[:,::-1]; print('mirror overlap',m.sum()/on.sum(),'x+x\' mm',np.abs(X[m][:,0]+X[:,::-1][m][:,0]).mean()*10)
