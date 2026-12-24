"""tex_mask: r how shiny, g how thin, b shade in the creases. tex_nrm: her skin's grain (from the photo's own fine
detail, and pores where the photo is soft), the lips' lines."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from skin import *
T,ti,bc=uvrast('usemtl:M_Face',0); on=ti>=0; X=over(T,ti,bc,v); Z=np.load(R/'albedo.npz'); lip=Z['lip']/255.; hair=Z['hair']/255.; lv=np.load(R/'uv_lev.npz')['lv'].astype(np.float32); ao=cv2.resize(np.load(R/'ao.npz')['face'],(N,N),interpolation=cv2.INTER_CUBIC)
x,y,z=np.abs(X[...,0]),X[...,1],X[...,2]
shine=.42+.0*x; g=lambda cx,cy,sx,sy: np.exp(-((x-cx)/sx)**2-((y-cy)/sy)**2)*(z>4)
shine+=.22*g(0,1.2,.50,2.6)-.22*g(1.35,1.4,.60,2.4)*(z>6)+.20*g(0,7.6,3.6,1.6)+.16*g(4.6,1.6,1.3,.9)+.14*g(0,-6.2,1.2,.9)-.14*g(6.,-3.,2.,2.6)-.10*(y<-8.5); shine=shine*(1-hair)+.0*hair; shine=np.where(lip>0,shine*(1-lip)+.95*lip,shine); shine+=.35*(1-sm(lv,2.2,3.6))*(lv<13)
thin=np.exp(-((x-9.)/1.0)**2)*(np.abs(y-1.)<4.2)*(z<3.4)+.16*np.exp(-((x-1.55)/.45)**2-((y+.15)/.55)**2)*(z>8)
col0=cv2.imread(str(R/'tex_face.png'))[...,::-1]; Lf=cv2.cvtColor(col0.astype(np.float32)/255,cv2.COLOR_RGB2LAB)[...,0]; matte=np.clip((52-cv2.GaussianBlur(Lf,(0,0),2.))/14,0,1)*(x<6.5)*(y>1.5)*(y<7)*(z>3); shine=shine*(1-matte)*(1-sm(hair,.12,.5))
m=np.dstack([np.clip(shine,0,1),np.clip(thin,0,1),np.clip(ao,0,1)]).astype(np.float32); o=on.astype(np.float32); m=np.where(on[...,None],m,spread(m*o[...,None],o,3,7)); cv2.imwrite(str(R/'tex_mask.png'),(cv2.resize(m,(1024,1024),interpolation=cv2.INTER_AREA)[...,::-1]*255+.5).astype(np.uint8))
# grain
col=np.load(R/'skin2.npz')['col'].astype(np.float32)/65535; L=cv2.cvtColor(col,cv2.COLOR_RGB2LAB)[...,0]; hp=cv2.GaussianBlur(L,(0,0),.9)-cv2.GaussianBlur(L,(0,0),4.5); sk=(1-hair)*(1-np.clip((56-L)/8,0,1)); edge_=cv2.GaussianBlur(cv2.dilate((L<53).astype(np.uint8),np.ones((23,23),np.uint8)).astype(np.float32),(0,0),5.); hp=np.clip(hp,-3,3)*sk*(1-edge_*.92)*(1-.75*np.exp(-((np.abs(X[...,0])-3.1)/1.9)**2-((X[...,1]-2.6)/1.3)**2))*(1-.8*np.exp(-((np.abs(X[...,0])-1.4)/.6)**2-((X[...,1]-1.2)/2.4)**2))*(1-.9*np.exp(-(((np.abs(X[...,0])-3.6)/2.9)**4)-(((X[...,1]-5.75)/1.05)**4)))
rg=np.random.default_rng(3); pts=np.zeros((N,N),np.float32); k=rg.random((N,N))<.0105; pts[k]=1; pores=-cv2.GaussianBlur(pts,(0,0),1.25)*9.; lines=noise=cv2.GaussianBlur(rg.normal(size=(N,N)).astype(np.float32),(0,0),1.6); lines/=lines.std(); f=(.55+.45*np.exp(-((x-3.)/3.)**2-((y-0)/3.5)**2))*(1-lip)*(lv>9)
h=hp*.30+(pores*.55+lines*.085)*f*sk; h=np.where(on,h,0); h=cv2.GaussianBlur(h.astype(np.float32),(0,0),.7)
gx=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)/8*.85; gy=cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)/8*.85; n=np.dstack([-gx,gy,np.ones_like(gx)]); n/=np.linalg.norm(n,axis=2,keepdims=True); cv2.imwrite(str(R/'tex_nrm.png'),((n*.5+.5)[...,::-1]*255+.5).astype(np.uint8)); print('grain tilt, degrees',np.degrees(np.arccos(n[...,2]))[on].mean().round(2))
