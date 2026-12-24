"""What a smile does to the colour of her skin (the folds beside her mouth, her cheeks, the shade under the lower
lip): the photo of it over the photo at rest, both on the model's map, as one small picture of the change."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from skin import *
S=pickle.load(open(R/'smile_cam.pkl','rb')); cs=Cam(S['R'],S['T'],S['f'],S['c']); D=np.load(R/'smile.npy'); vs=v+D
T,ti,bc=uvrast('usemtl:M_Face',0); on=ti>=0; X=over(T,ti,bc,v); uv,px,lips=feature_masks(); lv=np.load(R/'uv_lev.npz')['lv'].astype(np.float32)
def seen(img,cam,vv):
    import bake; bake.v=vv; nr=over(T,ti,bc,normals(vv,t)); nr/=np.maximum(np.linalg.norm(nr,axis=2,keepdims=True),1e-6); c_,f,s=project(img,cam,over(T,ti,bc,vv),nr,vv); return c_,f,cv2.erode((s&on).astype(np.uint8),np.ones((5,5),np.uint8))>0
a,fa,sa=seen(rd('front.png'),C[0],v); b_,fb,sb=seen(rd('smile.png'),cs,vs)
w=(sa&sb&(fa>.22)&(fb>.22)&(lv>9.5)).astype(np.float32); la,lb=[np.log(np.clip(x,.03,1)) for x in (a,b_)]
r=nconv(la*0+lb-la,w,2.4); q=blur(w,2.4); r=np.where((q>.4)[...,None],r,0)
# one light for both: what differs over the whole face isn't the smile
sk=w*(X[...,1]>5.2)*(X[...,1]<8.5)*(np.abs(X[...,0])<4); g=(r*sk[...,None]).sum((0,1))/sk.sum(); print('whole-face change',np.exp(g).round(3)); r=r-g
lipm=cv2.GaussianBlur(cv2.dilate(lips.astype(np.uint8),np.ones((7,7),np.uint8)).astype(np.float32),(0,0),4)
x,y=np.abs(X[...,0]),X[...,1]; reg=sm(-y,-2.9,-2.0)*(1-sm(-y,7.0,8.2))*(1-sm(x,5.6,6.9))*(X[...,2]>2); eye=np.exp(-((x-3.05)/1.7)**2-((y-2.3)/.8)**2)*.6; reg=np.maximum(reg,eye*(lv>9.5)); reg=blur((reg*q).astype(np.float32),6.)
r=np.clip(r,-.55,.35)*reg[...,None]; r=r*(1-lipm[...,None])+np.clip(r,-.22,.10)*lipm[...,None]*.8
# the photo's shine moves with the smile: light patches count for less than shade
r=np.where(r>0,r*.55,r*.9)
o=np.clip(.5+r/1.4,0,1); o=cv2.resize(o.astype(np.float32),(512,512),interpolation=cv2.INTER_AREA); cv2.imwrite(str(R/'tex_smile.png'),(o[...,::-1]*255+.5).astype(np.uint8)); cv2.imwrite(str(R/'ref/smilemap.jpg'),np.concatenate([(o[...,::-1]*255).astype(np.uint8),(cv2.resize(np.where(on[...,None],b_,.2).astype(np.float32),(512,512),interpolation=cv2.INTER_AREA)[...,::-1]*255).astype(np.uint8),(cv2.resize(np.where(on[...,None],a,.2).astype(np.float32),(512,512),interpolation=cv2.INTER_AREA)[...,::-1]*255).astype(np.uint8)],1),[1,92])
