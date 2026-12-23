"""The head's back, the neck and the shoulders: from the same two photos, the crown the colour of her hair."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from skin import *
T,ti,bc=uvrast('usemtl:M_BackHead',1); on=ti>=0; nv=normals(v,t); X=over(T,ti,bc,v); nr=over(T,ti,bc,nv); nr/=np.maximum(np.linalg.norm(nr,axis=2,keepdims=True),1e-6)
cf,ff,sf=project(rd('front.png'),C[0],X,nr,v); cs,fs,ss=project(rd('side.png'),C[1],X,nr,v)
skin_=lambda c:(c[...,0]-c[...,2]>.08)&(c[...,0]>.42)
wf=np.where(on&sf&skin_(cf)&(X[...,1]<-7)&(ff>.3),sm(ff,.2,.6),0)
face=cv2.imread(str(R/'tex_face.png'))[...,::-1].astype(np.float32)/255; Zs=np.load(R/'albedo.npz'); neck=np.median(face[1700:1980,700:1350].reshape(-1,3),0)
lab=cv2.cvtColor(cf.astype(np.float32),cv2.COLOR_RGB2LAB); w=cv2.erode((wf>.1).astype(np.uint8),np.ones((13,13),np.uint8)).astype(np.float32)*wf
lo=nconv(lab[...,0],w,60.); ref=cv2.cvtColor(neck[None,None].astype(np.float32),cv2.COLOR_RGB2LAB)[0,0]; lab[...,0]+= (ref[0]-lo)*.75; med=[np.median(lab[...,i][w>.3]) for i in (1,2)]; lab[...,1]+=ref[1]-med[0]; lab[...,2]+=ref[2]-med[1]
c=cv2.cvtColor(lab.astype(np.float32),cv2.COLOR_LAB2RGB); c=spread(np.clip(c,0,1)*w[...,None],w,5,8); far=1-np.clip(blur(w,90.)*6,0,1)[...,None]; c=c*(1-far)+neck*far
y=X[...,1]; hl=(sm(y,-4.2,-1.6)*((X[...,2]<6)|(y>6)))[...,None]; dark=np.array([.052,.045,.045],np.float32)*(1+.25*blur(np.random.default_rng(1).normal(size=(N,N)).astype(np.float32),1.2)[...,None]*3)
o=c*(1-hl)+dark*hl; import hairgrow as hg     # the parting: a thin line of scalp
pl=np.exp(-(np.maximum(np.abs(X[...,0]-hg.PART)-.10,0)/.16)**2)*(X[...,1]>8.5)*sm(X[...,2],-3.6,-2.2)*on; crown_=np.exp(-(np.hypot(X[...,0]-hg.PART,X[...,2]-hg.CROWN[2])/.35)**2)*(X[...,1]>8); pl=np.maximum(pl,crown_*.8)[...,None]*.85; o=o*(1-pl)+np.array([.80,.62,.53],np.float32)*pl
bm=np.zeros(len(v)); bm[11248:13294]=1; mo=over(T,ti,bc,bm[:,None])[...,0]; mo=cv2.dilate(mo,np.ones((5,5),np.uint8)); o=o*(1-mo[...,None])+np.array([.23,.07,.065],np.float32)*mo[...,None]
sock=(X[...,2]>6.)&(y>1.2)&(y<6.)&on; o[sock]=np.array([.5,.27,.24])
pad=cv2.erode(on.astype(np.uint8),np.ones((3,3),np.uint8)).astype(np.float32); o=np.where(pad[...,None]>0,o,spread(o*pad[...,None],pad,3,7)); cv2.imwrite(str(R/'tex_back.png'),(np.clip(cv2.resize(o,(1024,1024),interpolation=cv2.INTER_AREA),0,1)[...,::-1]*255+.5).astype(np.uint8)); print('neck colour',(neck*255).round())
