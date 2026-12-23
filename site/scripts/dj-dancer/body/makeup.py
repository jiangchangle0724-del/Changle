"""Her make-up, on her own skin's picture: young and light (straight soft brows, a fine line along her upper lashes, a little
warm colour on her lids, the small bright roll under her eyes, a breath of colour on her cheeks, rose lips with a shine)."""
import sys; from paths import BODY,HEADPY; sys.path.insert(0,str(HEADPY))
from skin import *
T,ti,bc=uvrast('usemtl:M_Face',0); X=over(T,ti,bc,v); U=np.load(R/'uv_lev.npz'); lv=U['lv'].astype(np.float32); ud=U['ud'].astype(np.float32); Z=np.load(R/'albedo.npz'); lipm=Z['lip'].astype(np.float32)/255
im=cv2.imread(str(R/'tex_face.png'))[...,::-1].astype(np.float32)/255; N_=im.shape[0]
if lv.shape[0]!=N_: lv,ud,lipm=[cv2.resize(q,(N_,N_),interpolation=cv2.INTER_LINEAR) for q in (lv,ud,lipm)]; X=np.dstack([cv2.resize(X[...,i].astype(np.float32),(N_,N_),interpolation=cv2.INTER_LINEAR) for i in range(3)])
x,y,z=[X[...,i].astype(np.float32) for i in range(3)]; ax=np.abs(x); near=(ax>1.2)&(ax<6.2)&(y>1.6)&(y<5.6)&(z>5)
out_=sm(ax,2.6,4.7)   # from the inner corner to the outer
def lay(im,m,c,mode='mix'):
    m=np.clip(m,0,1)[...,None]; c=np.array(c,np.float32); return im*(1-m)+c*m if mode=='mix' else im*(1-m+m*c)
g=lambda m,s: cv2.GaussianBlur(m.astype(np.float32),(0,0),s*N_/2048)
up=sm(ud,.0,.35)*near; lo=sm(-ud,.0,.35)*near
BEST=1 if x[600,1400]>0 else -1   # (which side the map's right half is)
# her brows: hers, set straighter (the arch lower, both ends up a little), a little fuller, a softer brown
gy=np.gradient(y,axis=0); gy=np.where(np.abs(gy)<1e-4,-1e-4,gy); L_=cv2.cvtColor(np.clip(im,0,1),cv2.COLOR_RGB2LAB)[...,0]; zone=(ax>1.2)&(ax<5.75)&(y>4.95)&(y<6.5)&(z>4)
base=cv2.GaussianBlur(np.where(zone,L_,0).astype(np.float32),(0,0),60)/np.maximum(cv2.GaussianBlur(zone.astype(np.float32),(0,0),60),1e-3); dark=np.where(zone,np.clip(base-L_-7,0,40),0); mp=np.zeros((2,2)); src_y=y.copy()
for q,sg in enumerate((1,-1)):
    m=zone&(np.sign(x)==sg)&(dark>3); xs=np.arange(1.45,5.75,.12); c=[]; w_=[]
    for a in xs:
        k=m&(np.abs(ax-a)<.12); w=dark[k]; c.append((y[k]*w).sum()/w.sum() if w.sum()>800 else np.nan); w_.append(w.sum())
    c=np.array(c); g_=np.isfinite(c); x0,x1=xs[g_].min(),xs[g_].max(); c=np.interp(xs,xs[g_],c[g_]); c=np.convolve(np.pad(c,3,mode='edge'),np.ones(7)/7,'valid'); t_=np.clip((xs-x0)/(x1-x0),0,1); ch=c[np.argmin(np.abs(xs-x0))]*(1-t_)+c[np.argmin(np.abs(xs-x1))]*t_
    want=np.interp(xs,[1.6,2.4,3.2,4.0,4.6,5.2,5.6],[5.80,5.82,5.84,5.84,5.79,5.64,5.49]); print('brow',sg,x0.round(2),x1.round(2),'from',c.round(2)[::5],'to',want.round(2)[::5])
    cc=np.interp(ax,xs,c); ww=np.interp(ax,xs,want); side=np.sign(x)==sg; d_=y-ww; full=1.16; ys=cc+d_/full; k=np.exp(-(np.maximum(np.abs(d_)-.42,0)/.22)**2)*sm(ax,.9,1.5)*(1-sm(ax,5.7,6.3)); src_y=np.where(side,y*(1-k)+ys*k,src_y)
row=np.arange(N_,dtype=np.float32)[:,None]+np.where((ax>.8)&(ax<6.4)&(y>4.6)&(y<7.2)&(z>4),(src_y-y)/gy,0).astype(np.float32); col=np.broadcast_to(np.arange(N_,dtype=np.float32)[None],row.shape).copy(); im=cv2.remap(im,col,np.clip(row,0,N_-1).astype(np.float32),cv2.INTER_CUBIC)
# (both alike: the one the map is cleaner at, mirrored)
fk=np.where((x<0)&(ax<6.35)&(ax>.75)&(y>4.95)&(y<6.75)&(z>4),1.,0) if BEST>0 else np.where((x>0)&(ax<6.35)&(ax>.75)&(y>4.95)&(y<6.75)&(z>4),1.,0); fk=g(cv2.erode(fk.astype(np.float32),np.ones((25,25),np.uint8)),9.)[...,None]; im=im*(1-fk)+im[:,::-1]*fk
L_=cv2.cvtColor(np.clip(im,0,1),cv2.COLOR_RGB2LAB)[...,0]; dark=np.where(zone,np.clip(base-L_-5,0,60),0); im=im+g(dark/60.,1.0)[...,None]*np.array([.175,.118,.088],np.float32)     # (a softer, lighter brown)
# colour on the lid and up into the socket, warm, more to the outside
lid=g(up*sm(lv,1.,3.)*(1-sm(lv,8.5,15.))*(.55+.45*out_),7.); im=lay(im,lid*.12,[.95,.76,.70],'mul')
crease=g(up*np.exp(-((lv-10.5)/2.6)**2)*(.35+.65*out_),7.); im=lay(im,crease*.20,[.74,.54,.48],'mul')
# a little light at the middle of the lid and the inner corner
shine=g(up*np.exp(-((lv-5.5)/2.)**2)*np.exp(-((ax-3.15)/.75)**2),6.); im=im+shine[...,None]*np.array([.10,.075,.065],np.float32)
inn=g(near*np.exp(-((ax-1.75)/.30)**2-((y-3.25)/.32)**2),5.); im=im+inn[...,None]*np.array([.10,.08,.07],np.float32)
# the line: thicker outwards, and the wing beyond the corner
line=g(up*(1-sm(lv,1.0+1.1*out_,1.9+1.7*out_)),1.4); im=lay(im,line*.72,[.085,.052,.046])
cx,cy=4.83,3.72; t=((ax-cx)*.90+(y-cy)*.44); s_=-(ax-cx)*.44+(y-cy)*.90; wing=g(((t>-.45)&(t<.26)&(np.abs(s_-.0)<.060*(1-np.clip(t/.26,0,1)))&(z>3)),2.0); im=lay(im,wing*.30,[.12,.075,.068])
low=g(lo*(1-sm(lv,.8,2.2))*sm(out_,.25,.9),2.0); im=lay(im,low*.22,[.40,.26,.23])
# the small roll under each eye: a line of light, a faint shade below it
roll=g(lo*np.exp(-((lv-3.4)/1.7)**2)*np.exp(-((ax-3.05)/1.05)**2),4.); im=im+roll[...,None]*np.array([.075,.066,.060],np.float32); und=g(lo*np.exp(-((lv-7.6)/1.5)**2)*np.exp(-((ax-3.05)/.95)**2),4.); im=lay(im,und*.12,[.80,.62,.58],'mul')
# her cheeks
bl=np.exp(-(((ax-5.35)*.80+(y-1.2)*-.42)/1.75)**2-(((ax-5.35)*.42+(y-1.2)*.80)/1.05)**2)*(z>1.5); im=lay(im,g(bl,22.)*.05,[1.0,.76,.76],'mul')
# her lips: rose, deeper inside
inside=np.exp(-((y+3.55)/.42)**2); lp=g(lipm,2.2); lab=cv2.cvtColor(np.clip(im,0,1),cv2.COLOR_RGB2LAB); lab[...,1]+=lp*(5.+5*inside); lab[...,2]+=lp*1.0; lab[...,0]+=lp*(3.0-4.5*inside); im=cv2.cvtColor(lab,cv2.COLOR_LAB2RGB)
gap=sm(y,10.55,11.0)*(1-sm(np.abs(x-1.2),1.2,2.4))*(im.mean(2)>.30); im=lay(im,g(gap,9.)*.35,[.42,.29,.23]); print('hairline at',y[(np.abs(x-1.6)<.15)&(im.mean(2)<.25)&(z>4)&(y>7)].min() if ((np.abs(x-1.6)<.15)&(im.mean(2)<.25)&(z>4)&(y>7)).any() else None)
im=np.clip(im,0,1); cv2.imwrite(str(BODY/'web/face.png'),(im[...,::-1]*255+.5).astype(np.uint8))
mk=cv2.imread(str(R/'tex_mask.png')).astype(np.float32); m2=cv2.resize(np.clip(lp*.9+shine*.8,0,1),(mk.shape[1],mk.shape[0]),interpolation=cv2.INTER_AREA); mk[...,2]=np.maximum(mk[...,2],m2*255*.98); cv2.imwrite(str(BODY/'web/mask.png'),mk.astype(np.uint8))
cv2.imwrite('/tmp/mk.jpg',(cv2.resize(im,(1024,1024),interpolation=cv2.INTER_AREA)[...,::-1]*255).astype(np.uint8)); print('ok',N_,mk.shape)
