"""The skin's own colour: the photo's shading and shine taken down (kept a little: the body's skin is a photo
too), its fine grain kept; lips, cheeks and brows as they are, a touch clearer for a TV across a room."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from skin import *
Z=np.load(R/'skin2.npz'); col=Z['col'].astype(np.float32)/65535; on=Z['on']; U=np.load(R/'uv_lev.npz'); lv=U['lv'].astype(np.float32)
T,ti,bc=uvrast('usemtl:M_Face',0); X=over(T,ti,bc,v); uv,px,lips=feature_masks()
lab=cv2.cvtColor(col.astype(np.float32),cv2.COLOR_RGB2LAB); l,a_,b_=lab[...,0],lab[...,1],lab[...,2]
lipm=cv2.GaussianBlur(cv2.dilate(lips.astype(np.uint8),np.ones((9,9),np.uint8)).astype(np.float32),(0,0),4)
hairy=(cv2.GaussianBlur(((l<47)&on).astype(np.float32),(0,0),3)>.12)&~((X[...,1]<-5.2)&(X[...,2]>-1.5))&~((X[...,1]<-2.6)&(a_>7.5))     # (the shade under her jaw is no hair)
eye=(lv<9.5); skin_=(on&~hairy&~eye&(lipm<.05)).astype(np.float32); skin_=cv2.erode(skin_,np.ones((5,5),np.uint8))
base=float(np.median(l[(skin_>0)&(X[...,1]>-4)&(X[...,2]>3)])); print('skin L',base)
# wide shading: towards one level, by two thirds; bright patches (shine) by most; fine grain untouched
lo=nconv(l,skin_,70.); mid=nconv(l,skin_,16.); fade=sm(X[...,1],-13.5,-10.)      # (the neck's lower end keeps more, to meet the body)
near_=blur(skin_,40.); k=sm(near_,.02,.25)
gain=(base-lo)*.66*k+np.where(mid>lo,(lo-mid)*.72,(lo-mid)*.25)*k
hairm=sm(blur(((l<40)&on&(X[...,1]>2)).astype(np.float32),14.),.25,.7)     # hair stays hair
l2=l+gain*(1-hairm)*(1-.55*lipm)
# shine is also paler: its colour from the skin round it
sh=np.clip((mid-lo)/6,0,1)*k*(1-lipm); aw,bw=nconv(a_,skin_*(1-np.clip((mid-lo)/3,0,1)),60.),nconv(b_,skin_*(1-np.clip((mid-lo)/3,0,1)),60.); a2=a_+(aw-a_)*.7*sh; b2=b_+(bw-b_)*.7*sh
# evenness of tone (redness round the nose, yellow at the jaw) by a third; a light flush on the cheeks, lips a little rosier
ref=(np.median(a_[skin_>0]),np.median(b_[skin_>0])); ka=.45*k*(1-lipm)*(1-hairm); a2+=(ref[0]-nconv(a_,skin_,90.))*ka; b2+=(ref[1]-nconv(b_,skin_,90.))*ka
xx_=np.abs(X[...,0]); fl=np.exp(-((xx_-5.0)/1.7)**2-((X[...,1]-.6)/1.35)**2)*(X[...,2]>2)*on; a2+=fl*1.2; b2+=fl*.2; l2-=fl*.2     # (these pictures have a flush of their own)
# the photo's own shine on her lips out (the page lights them), what's left even
lw_=(lipm>.5).astype(np.float32); ll_=nconv(l2,lw_,11.); l2=l2*(1-lipm)+np.where(l2>ll_+1.,ll_+1.+(l2-ll_-1.)*.25,l2)*lipm; aw_,bw_=nconv(a2,lw_*(l<ll_+4),14.),nconv(b2,lw_*(l<ll_+4),14.); a2=a2*(1-lipm*.6)+aw_*lipm*.6; b2=b2*(1-lipm*.6)+bw_*lipm*.6
# under her jaw and down her throat: the photo's shade taken off (the page's own light makes one), the same skin as her cheeks
uj=blur((np.maximum(sm(-X[...,1],5.6,7.3),sm(-X[...,1],2.4,3.8)*(1-sm(X[...,2],2.2,4.2))*(xx_>3))*on).astype(np.float32),12.)
for q,r_ in ((l2,base-2.5),(a2,ref[0]+.6),(b2,ref[1]+.6)): q+=(r_-nconv(q,skin_,55.))*uj*.88
# the open eyes' lashes drawn over her upper lids: thin upright lines, closed sideways (the fold, which lies across, stays)
ud0=U['ud'].astype(np.float32); lz=cv2.GaussianBlur((sm(ud0,.05,.4)*sm(lv,1.2,2.2)*(1-sm(lv,15.,20.))).astype(np.float32),(0,0),3.)*on
for q,sg in ((l2,1),(a2,-1)): q[...]=q*(1-lz)+sg*cv2.morphologyEx((sg*q).astype(np.float32),cv2.MORPH_CLOSE,np.ones((1,19),np.uint8))*lz
ul_=lipm*sm(X[...,1],-3.75,-3.15); a2+=lipm*4.2; b2+=lipm*.5; l2-=lipm*1.2; l2+=ul_*6.5; a2-=ul_*1.5
# fair: the whole skin a little lighter and less yellow
l2+=9.6*(1-hairm)*(1-lipm*.75)*(1-hairy.astype(np.float32)*0)*sm(lv,7,12)*sm(np.maximum(l,l2*uj),38,58); a2-=(a2-ref[0])*.0+.4*(1-hairm)*(1-lipm); b2-=5.0*(1-hairm)
# her brows: the lamp's shine on their hairs taken out (inside the brow, the lighter hairs go down to their darker neighbours)
bz=np.exp(-(((xx_-3.6)/2.9)**4)-(((X[...,1]-5.75)/1.05)**4))*(X[...,2]>4)*on; dk=((l<nconv(l,skin_,40.)-7)&(bz>.3)).astype(np.uint8); body=cv2.morphologyEx(dk,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(41,17))); body=cv2.morphologyEx(body,cv2.MORPH_OPEN,np.ones((5,9),np.uint8)); bm=cv2.GaussianBlur(body.astype(np.float32),(0,0),3.)*bz
low=cv2.erode(cv2.GaussianBlur(l2.astype(np.float32),(0,0),1.),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,7))); low=cv2.GaussianBlur(low,(0,0),2.5); fine=l2-cv2.GaussianBlur(l2.astype(np.float32),(0,0),3.5); l2=l2*(1-bm)+(np.minimum(l2,low*.62+cv2.GaussianBlur(l2.astype(np.float32),(0,0),3.5)*.38+fine*.7))*bm
rim=np.clip(cv2.GaussianBlur(cv2.dilate(body,np.ones((31,31),np.uint8)).astype(np.float32),(0,0),8.)-bm*1.2,0,1)*bz; rim=np.maximum(rim,np.clip(cv2.GaussianBlur(cv2.dilate(body,np.ones((85,85),np.uint8)).astype(np.float32),(0,0),16.)-bm*1.3,0,1)*bz**.5); sl_=nconv(l2,skin_,70.); l2-=np.clip(l2-sl_+.3,0,20)*rim*.95
for q in (a2,b2): q+=(nconv(q,skin_*(1-np.clip(rim*2,0,1)),60.)-q)*rim*.85*(1-np.clip(bm*1.5,0,1))
# beside her nose: two pale lines of the photo's, gone
nz=np.exp(-((xx_-1.75)/.55)**2)*sm(X[...,1],-.6,.4)*(1-sm(X[...,1],3.2,4.2))*(X[...,2]>7.5)*on; pale=np.clip(cv2.GaussianBlur(l2.astype(np.float32),(0,0),4.)-nconv(l2,skin_,42.),0,20); l2-=pale*nz*.9
# the lower lid: the photo's smudged lashes and violet out, smooth skin in (her lower lashes are hairs of their own)
ud_=U['ud'].astype(np.float32); ll=(1-sm(ud_,-.35,.15))*sm(lv,2.4,3.4)*(1-sm(lv,8.5,11.5))*on; ll=cv2.GaussianBlur(ll.astype(np.float32),(0,0),3.); src_=((lv>9.5)&(lv<14)&(ud_<-.3)&(skin_>0)|((skin_>0)&(X[...,1]<2.2)&(X[...,1]>.6)&(xx_<5)&(xx_>2))).astype(np.float32)
for q,dv in ((l2,-1.0),(a2,1.4),(b2,.0)): q[...]=q*(1-ll*.82)+(nconv(q,src_,46.)+dv)*ll*.82
# her ears: hair the photo had over them, out; their own skin carried across
er_=((xx_>7.35)&(X[...,1]>-3.4)&(X[...,1]<4.8)&(X[...,2]<3.1)&on); ok_=er_&(l>54)&(a_>4); w_=cv2.erode(ok_.astype(np.uint8),np.ones((5,5),np.uint8)).astype(np.float32); hole=cv2.GaussianBlur((er_&(l<60)).astype(np.float32),(0,0),4.); hole=np.clip(hole*2.2,0,1)*er_
for q,c_ in ((l2,-1.),(a2,1.),(b2,0.)): q[...]=q*(1-hole)+(nconv(q,w_,34.)+c_)*hole
hairm=np.where(er_,hairm*(1-hole),hairm)
# rested: under the eyes lighter, less violet
ue=np.exp(-((xx_-3.05)/1.35)**2-((X[...,1]-2.35)/.62)**2)*(X[...,2]>6)*on*sm(lv,3.5,6); l2+=ue*3.4; b2+=ue*1.6; a2-=ue*.8
# brows a touch deeper and browner, for a TV across a room
brow=np.clip((58-l)/16,0,1)*np.exp(-((xx_-3.5)/2.4)**2)*sm(X[...,1],4.6,5.1)*(1-sm(X[...,1],6.3,6.9))*(X[...,2]>5)*on; l2-=brow*6.5; a2+=brow*1.2; b2+=brow*1.6
# (every dot of a brow is so much hair over so much skin, nothing else: the lamp's grey shine on it goes)
bd=cv2.dilate(body,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(61,41))); wb=blur(bd.astype(np.float32),9.)*np.clip(bz*1.6,0,1); wo=skin_*(1-cv2.dilate(bd,np.ones((15,15),np.uint8))); S_=[nconv(q,wo,46.) for q in (l2,a2,b2)]; cov=np.clip((S_[0]-3.2-l2)/(S_[0]-3.2-27.),0,1)
for q,s_,h_ in ((l2,S_[0],24.),(a2,S_[1],7.5),(b2,S_[2],8.5)): q[...]=q*(1-wb)+(s_*(1-cov)+h_*cov)*wb
# one level for every head made this way: her cheeks as light and as warm as the body under them is lit for
ck=(skin_>0)&(xx_>3.8)&(xx_<5.6)&(X[...,1]>-2.2)&(X[...,1]<-.4)&(X[...,2]>4); want_=cv2.cvtColor(np.array([[[222,184,170]]],np.float32)/255,cv2.COLOR_RGB2LAB)[0,0]; on_=(1-hairm)*(1-lipm*.7)*sm(l2,34,52)
for q,w_ in zip((l2,a2,b2),want_): d_=float(w_-np.median(q[ck])); print('cheek off by',round(d_,2)); q+=d_*on_
out=cv2.cvtColor(np.dstack([np.clip(l2,0,100),a2,b2]).astype(np.float32),cv2.COLOR_LAB2RGB); out=np.clip(out,0,1)
pl=np.exp(-(np.maximum(np.abs(X[...,0]-.9)-.10,0)/.16)**2)*sm(X[...,1],8.8,10.2)*(X[...,2]>0)*on*hairm*.85; out=out*(1-pl[...,None])+np.array([.82,.64,.55],np.float32)*pl[...,None]
# down in the nostrils and between the lips it is dark and red
ao=cv2.resize(np.load(R/'ao.npz')['face'],(N,N),interpolation=cv2.INTER_CUBIC); cav=sm(1-ao,.42,.93)*sm(lv,10,13)*(np.abs(X[...,0])<4.2)*(X[...,2]>6)*on; cav=cv2.GaussianBlur(cav.astype(np.float32),(0,0),2.)[...,None]; out=out*(1-cav*.94)+np.array([.105,.028,.026],np.float32)*cav*.94
# the edge of the map carried outwards, so no seam shows when it's made smaller
pad=on.astype(np.uint8); pad=cv2.erode(pad,np.ones((3,3),np.uint8)).astype(np.float32); out=np.where(pad[...,None]>0,out,spread(out*pad[...,None],pad,3,7))
np.savez_compressed(R/'albedo.npz',col=(out*65535).astype(np.uint16),lip=(lipm*255).astype(np.uint8),hair=(hairm*255).astype(np.uint8),skin=(skin_*255).astype(np.uint8))
cv2.imwrite(str(R/'tex_face.png'),(out[...,::-1]*255+.5).astype(np.uint8)); cv2.imwrite(str(R/'ref/albedo.jpg'),cv2.resize((np.where(on[...,None],out,.2)[...,::-1]*255).astype(np.uint8),(1024,1024),interpolation=cv2.INTER_AREA),[1,92])
