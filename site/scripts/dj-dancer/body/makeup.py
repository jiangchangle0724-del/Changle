"""Her make-up, on her own skin's picture. Made over on Dec 24 (Steve: "我要她看起来很惊艳美丽，逼真，细节"): clean, light, calm and
classical. The skin evened (no grey at her jaw, no smudges at her mouth's corners, her nostrils skin and not holes); brows of
single hairs in one long soft arch; a fine line along her upper lashes that lifts at its end, a breath of warm colour in the
fold; the small bright roll under her eyes; lips rose, deepest inside, their edge soft."""
import sys; from paths import BODY,HEADPY; sys.path.insert(0,str(HEADPY))
from skin import *; import cairocffi as cairo
T,ti,bc=uvrast('usemtl:M_Face',0); X=over(T,ti,bc,v); U=np.load(R/'uv_lev.npz'); lv=U['lv'].astype(np.float32); ud=U['ud'].astype(np.float32); Z=np.load(R/'albedo.npz'); lipm=Z['lip'].astype(np.float32)/255; hairm=Z['hair'].astype(np.float32)/255
im=cv2.imread(str(R/'tex_face.png'))[...,::-1].astype(np.float32)/255; N_=im.shape[0]; on=ti>=0
x,y,z=[X[...,i].astype(np.float32) for i in range(3)]; ax=np.abs(x); near=(ax>1.2)&(ax<6.2)&(y>1.6)&(y<5.6)&(z>5)
out_=sm(ax,2.6,4.7)   # from the inner corner to the outer
def lay(im,m,c,mode='mix'):
    m=np.clip(m,0,1)[...,None]; c=np.array(c,np.float32); return im*(1-m)+c*m if mode=='mix' else im*(1-m+m*c)
g=lambda m,s: cv2.GaussianBlur(m.astype(np.float32),(0,0),s)
up=sm(ud,.0,.35)*near; lo=sm(-ud,.0,.35)*near
LAB=lambda q: cv2.cvtColor(np.clip(q,0,1).astype(np.float32),cv2.COLOR_RGB2LAB)
RGB=lambda q: cv2.cvtColor(q.astype(np.float32),cv2.COLOR_LAB2RGB)
gauss=lambda cx,cy,sx,sy: np.exp(-((ax-cx)/sx)**2-((y-cy)/sy)**2)
# ---- her brows off: the skin round them carried across, with a forehead's grain
WAS=np.interp(ax,[1.45,2.05,2.65,3.25,3.85,4.45,5.05,5.65,6.2],[5.55,5.67,5.73,5.75,5.75,5.69,5.45,5.13,4.85]).astype(np.float32); bs=(1-sm(np.abs(y-WAS),.42,.72))*sm(ax,.95,1.35)*(1-sm(ax,5.95,6.4))*(z>3)*on; bz=bs>0; lab=LAB(im); L_=lab[...,0]; far=nconv(L_,((~bz)&(hairm<.1)&(lipm<.05)&(lv>12)&on).astype(np.float32),50.); dk=((L_<far-3.5)&bz).astype(np.uint8); dk=cv2.dilate(cv2.morphologyEx(dk,cv2.MORPH_CLOSE,np.ones((15,25),np.uint8)),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(37,29))); bm=np.clip(g(dk,6.)*1.25,0,1)*bs
know=((dk==0)&on&(hairm<.1)&(lv>11)).astype(np.float32); fill=spread(lab*know[...,None],know,8,6); fill=np.dstack([g(fill[...,i],9.) for i in range(3)])
fine=L_-g(L_,3.); grain=np.roll(fine,-int(.115*N_),axis=0); grain=np.where(np.abs(grain)<2.2,grain,0); fill[...,0]+=grain*.8; lab=lab*(1-bm[...,None])+fill*bm[...,None]
# ---- her skin even: what's darker, greener or greyer than the skin about it, over a hand's breadth, half brought back
sk=(on&(hairm<.12)&(lipm<.04)&(lv>10)&(z>-2)&(y>-8.6)).astype(np.float32); sk*=1-np.clip(np.exp(-((ax-.8)/1.0)**2-((y+.25)/.95)**2)*1.6,0,1); ref=[float(np.median(lab[...,i][(sk>.5)&(z>4)])) for i in range(3)]; k_=blur(sk,6.); print('skin',np.round(ref,1))
for i,(dn,upw,wide) in enumerate(((.62,.10,38.),(.80,.42,46.),(.60,.42,46.))): lo_=nconv(lab[...,i],sk,wide); dv=ref[i]-lo_; lab[...,i]+=np.where(dv>0,dv*dn,dv*upw)*np.clip(k_,0,1)*sm(z,-1.5,3.5)*sm(y,-8.6,-7.4)
# the corners of her mouth, and the fold beside it: the photo's shade off (the page's light makes its own)
co=np.clip(gauss(2.55,-2.68,.75,.55)*1.5,0,1)*(1-lipm)*(z>4)*on; ok=(sk>.5)&(co<.12); src=ok.astype(np.float32)
for i,o_ in enumerate((-1.,.6,.4)): lab[...,i]=lab[...,i]*(1-co*.85)+(nconv(lab[...,i],src,34.)+o_)*co*.85
# her nose from below: skin a little redder; its openings deep red-brown, not holes of ink
nb=np.clip(np.exp(-(np.maximum(ax-1.1,0)/.55)**2-(np.maximum(np.abs(y+.25)-.45,0)/.45)**2)*1.5,0,1)*(z>10.4)*on*(1-lipm); dark=sm(lab[...,0],56.,30.) if False else 1-sm(lab[...,0],30.,60.); base=[nconv(lab[...,i],src,40.) for i in range(3)]
lit=np.maximum(lab[...,0],base[0]-13.)*(1-dark)+(17.+.45*lab[...,0])*dark; lab[...,0]=lab[...,0]*(1-nb)+lit*nb
for i,(o_,d_) in enumerate(((3.4,16.),(1.2,11.)),1): lab[...,i]=lab[...,i]*(1-nb)+((base[i]+o_)*(1-dark)+d_*dark)*nb
lab[...,0]=np.where((nb>.4)|(co>.4),g(lab[...,0],2.),lab[...,0])
im=RGB(lab)
# ---- her brows: single hairs over a breath of powder. In centimetres on her face, the outside to the right
S_=150; X0,Y1,W_,H_=.9,7.0,5.6,2.6
AT=np.array([[1.45,5.53],[2.05,5.635],[2.65,5.715],[3.25,5.77],[3.85,5.785],[4.45,5.725],[5.05,5.565],[5.60,5.345],[5.95,5.17]]); TH=np.interp(AT[:,0],[1.45,1.9,2.6,3.4,4.2,5.0,5.6,5.95],[.25,.35,.375,.345,.285,.20,.105,.03])
from scipy.interpolate import CubicSpline
cs=CubicSpline(AT[:,0],AT[:,1]); th=lambda a: np.interp(a,AT[:,0],TH)
rg=np.random.default_rng(24); sf=cairo.ImageSurface(cairo.FORMAT_A8,int(W_*S_),int(H_*S_)); c=cairo.Context(sf); c.set_line_cap(cairo.LINE_CAP_ROUND)
for i in range(1050):
    a=1.38+4.52*rg.random()**.93; u=rg.uniform(-1,1); u=np.sign(u)*abs(u)**.8; t=(a-1.4)/4.5; tw=th(a); px,py=a,cs(a)+u*tw
    along=np.degrees(np.arctan(cs(a,1))); lean=np.interp(t,[0,.10,.25,.5,1],[78,58,34,17,7]); ang=np.radians(along+lean*(1. if u<.25 else -.35 if t>.2 else .8)+rg.normal(0,5)); ln=np.interp(t,[0,.15,.5,.8,1],[.27,.36,.40,.33,.20])*rg.uniform(.75,1.1); bend=-np.radians(np.interp(t,[0,.3,1],[26,20,14])); w0=.0125*rg.uniform(.75,1.2)*np.interp(t,[0,.2,1],[.8,1.,.85]); al=np.interp(t,[0,.12,.35,1],[.26,.44,.62,.70])*rg.uniform(.6,1.)
    n=9; P=[(px,py)]
    for j in range(n): q=ang+bend*(j+1)/n; P.append((P[-1][0]+np.cos(q)*ln/n,P[-1][1]+np.sin(q)*ln/n))
    P=np.array(P); tan=np.gradient(P,axis=0); tan/=np.linalg.norm(tan,axis=1,keepdims=True); o=np.column_stack([-tan[:,1],tan[:,0]]); w=(w0*(1-np.linspace(0,1,n+1)**1.6*.92))[:,None]/2; Q=np.concatenate([P+o*w,(P-o*w)[::-1]]); Q=np.column_stack([(Q[:,0]-X0)*S_,(Y1-Q[:,1])*S_]); c.set_source_rgba(0,0,0,al); c.move_to(*Q[0]); [c.line_to(*q) for q in Q[1:]]; c.close_path(); c.fill()
sf.flush(); hairs=np.frombuffer(sf.get_data(),np.uint8).reshape(int(H_*S_),sf.get_stride())[:,:int(W_*S_)].astype(np.float32)/255
yy,xx=np.mgrid[0:int(H_*S_),0:int(W_*S_)]; ga=xx/S_+X0; gy=Y1-yy/S_; dd=np.abs(gy-cs(np.clip(ga,1.4,5.95)))/np.maximum(th(ga),.03); pw=(1-sm(dd,.35,1.25))*sm(ga,1.35,2.5)*(1-sm(ga,5.6,6.0)); pw=g(pw,7.)*np.interp(ga,[1.4,2.4,3.6,5.9],[.12,.42,.56,.58]).astype(np.float32)
mx,my=((ax-X0)*S_).astype(np.float32),((Y1-y)*S_).astype(np.float32); face_=((z>3)&(y>4.2)&(y<7.)&(ax>.95)&(ax<6.4)&on).astype(np.float32); hb=cv2.remap(hairs,mx,my,cv2.INTER_AREA if False else cv2.INTER_LINEAR,borderValue=0)*face_; pb=cv2.remap(pw.astype(np.float32),mx,my,cv2.INTER_LINEAR,borderValue=0)*face_
im=lay(im,pb*1.15,[.41,.305,.250]); im=lay(im,hb*.92,[.225,.158,.126])
# ---- her eyes. The skin at the outer corners smoothed (the photo's lashes smeared there), then colour on the lid and in the fold
sm_=np.clip(np.exp(-((ax-5.0)/.62)**2-((y-3.55)/.55)**2)*1.5,0,1)*(lv>4.6)*(z>3)*on; src=((lv>9)&(ax>4.6)&(ax<6.4)&(sm_<.15)&(sk>.5)).astype(np.float32); im=im*(1-sm_[...,None]*.85)+(nconv(im,src,26.)*np.array([.975,.94,.93],np.float32))*sm_[...,None]*.85
lid=g(up*sm(lv,1.,3.)*(1-sm(lv,8.5,14.))*(.5+.5*out_),8.); im=lay(im,lid*.10,[.96,.78,.72],'mul')
fold=g(up*np.exp(-((lv-10.2)/2.1)**2)*(.35+.65*out_),7.); im=lay(im,fold*.20,[.78,.58,.52],'mul')
shine=g(up*np.exp(-((lv-5.8)/1.9)**2)*np.exp(-((ax-3.05)/.70)**2),6.); im=im+shine[...,None]*np.array([.085,.065,.058],np.float32)
inn=g(near*np.exp(-((ax-1.72)/.26)**2-((y-3.25)/.28)**2),5.); im=im+inn[...,None]*np.array([.075,.06,.055],np.float32)
# the line: a hair's breadth at the inner corner, wider outwards, and lifted past the corner
line=g(up*(1-sm(lv,.9+.9*out_,1.7+1.5*out_)),1.2); im=lay(im,line*.80,[.075,.048,.044])
cx,cy=4.47,3.50; t=((ax-cx)*.90+(y-cy)*.436); s_=-(ax-cx)*.436+(y-cy)*.90-.16*np.clip(t,0,1)**2; wing=g(((t>-.30)&(t<.40)&(np.abs(s_)<.060*(1-np.clip(t/.40,0,1)))&(z>3)),1.8); im=lay(im,wing*.60,[.12,.076,.070])
# under her eyes: a small bright roll, the faintest shade below it, the lower line only a tint at its outer third
roll=g(lo*np.exp(-((lv-3.6)/1.7)**2)*np.exp(-((ax-3.05)/1.05)**2),4.); im=im+roll[...,None]*np.array([.070,.060,.056],np.float32); und=g(lo*np.exp(-((lv-7.6)/1.5)**2)*np.exp(-((ax-3.05)/.95)**2),4.); im=lay(im,und*.10,[.84,.66,.62],'mul')
low=g(lo*(1-sm(lv,.8,2.0))*sm(out_,.35,.95),2.0); im=lay(im,low*.16,[.45,.29,.25])
# ---- her cheeks: a breath, high up
bl=np.exp(-(((ax-5.2)*.80+(y-1.35)*-.42)/1.70)**2-(((ax-5.2)*.42+(y-1.35)*.80)/1.00)**2)*(z>1.5); im=lay(im,g(bl,22.)*.07,[1.0,.74,.74],'mul')
# ---- her lips: rose, deepest inside, the edge soft, the bow kept
lp=g(lipm,3.2); inside=np.exp(-((y+2.95)/.36)**2); lab=LAB(im); wl=(lipm>.6).astype(np.float32); even=nconv(lab[...,0],wl,20.); lab[...,0]+=lp*((even-lab[...,0])*.35); lab[...,1]+=lp*(1.5+5.*inside); lab[...,2]+=lp*(2.2+.6*inside); lab[...,0]+=lp*(5.-6.*inside); im=RGB(lab)
co=np.clip(np.exp(-((ax-2.30)/.16)**2-((y+2.80)/.12)**2)*1.2,0,1)*(z>4); im=lay(im,g(co,3.)*.26,[.60,.34,.32])
# (where her hair parts, a line of skin and no more: beside it her roots, dark)
root=sm(y,10.85,11.6)*sm(np.abs(x-.95),.13,.42)*(1-sm(np.abs(x-.95),4.5,5.5))*(z>0)*on; im=lay(im,g(root,4.)*.94,[.060,.044,.038]); line=sm(y,10.7,11.5)*(1-sm(np.abs(x-.95),.10,.30))*(z>0)*on; im=lay(im,g(line,3.)*.45,[.46,.33,.27])
im=np.clip(im,0,1); cv2.imwrite(str(BODY/'web/face.png'),(im[...,::-1]*255+.5).astype(np.uint8))
mk=cv2.imread(str(R/'tex_mask.png')).astype(np.float32); m2=cv2.resize(np.clip(lp*.95+shine*.8,0,1),(mk.shape[1],mk.shape[0]),interpolation=cv2.INTER_AREA)
rt=cv2.resize(np.clip(g(root,4.)*1.2,0,1),(mk.shape[1],mk.shape[0]),interpolation=cv2.INTER_AREA)      # (hair's roots don't shine as skin does)
br=cv2.resize(np.clip(hb+pb,0,1),(mk.shape[1],mk.shape[0]),interpolation=cv2.INTER_AREA); mk[...,2]=np.maximum(mk[...,2],m2*255*.98)*(1-br*.8)*(1-rt); ao_=cv2.resize(np.clip(co*0+np.clip(gauss(2.45,-2.72,.7,.5)*1.4,0,1)*(z>4),0,1).astype(np.float32),(mk.shape[1],mk.shape[0])); mk[...,0]=mk[...,0]+(255-mk[...,0])*ao_*.55; cv2.imwrite(str(BODY/'web/mask.png'),np.clip(mk,0,255).astype(np.uint8))
cv2.imwrite('/tmp/mk.jpg',(cv2.resize(im,(1024,1024),interpolation=cv2.INTER_AREA)[...,::-1]*255).astype(np.uint8)); print('ok',N_,mk.shape)
