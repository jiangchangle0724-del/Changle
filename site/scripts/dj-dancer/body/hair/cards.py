"""The locks as cards: ribbons a centimetre wide with some sixty drawn hairs each, in layers (a dense one on the
scalp, the main one, a finer one over it, single hairs that stray, the soft short ones at her hairline)."""
import sys; from pathlib import Path as _P; sys.path.insert(0,str(_P(__file__).resolve().parent))
from grow import *; from grow import _h,_HO,_HS; import json, cairocffi as cairo
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.interpolate import interp1d
CELLS=8; CW,CH=256,1024
def strands():
    """the picture on the cards, 8 kinds side by side: r each hair's own lightness, g how deep it lies, b its shine's wander, a where hair is"""
    out=np.zeros((CH,CW*CELLS,4),np.float32); r=np.random.default_rng(5)
    cfg=[(120,2.7,.97),(112,2.7,.96),(104,2.6,.95),(66,2.3,.93),(56,2.2,.92),(44,2.1,.9),(17,1.7,.85),(7,1.5,.8)]
    for c,(n,w,ln) in enumerate(cfg):
        col=np.zeros((CH,CW,3),np.float32); al=np.zeros((CH,CW),np.float32); sf=cairo.ImageSurface(cairo.FORMAT_A8,CW,CH); y=np.linspace(0,1,48); nc=max(2,n//11); cc=np.sort(r.uniform(.12,.88,nc))*CW
        for i in range(n):
            dep=i/(n-1); x0=CW*(.5+(r.uniform(-.43,.43) if c<6 else r.uniform(-.36,.36))); g=cc[np.argmin(np.abs(cc-x0-r.normal(0,14)))]; conv=.10+.55*(c>=3); xs=x0+(g-x0)*conv*y**1.8; ph=r.uniform(0,6.3,3); amp=(5. if c<6 else 13.)
            xs=xs+amp*(.6*np.sin(y*3.1+ph[0])+.35*np.sin(y*7.3+ph[1])*y+.2*np.sin(y*15+ph[2])*y); end=np.clip(ln+r.normal(0,.05)-(r.random()<.55)*r.uniform(0,.42)**1.0,.35,1.); beg=r.uniform(0,.007) if c<6 else r.uniform(0,.08)
            k=(y>=beg)&(y<=end); 
            if k.sum()<4: continue
            yy=np.linspace(beg,end,40); xx=np.interp(yy,y,xs); q=np.linspace(0,1,40); wd=w*r.uniform(.75,1.2)*np.minimum(1,(1-q)*6+.25)*np.minimum(1,q*18+.4)
            cx=cairo.Context(sf); cx.set_operator(cairo.OPERATOR_CLEAR); cx.paint(); cx.set_operator(cairo.OPERATOR_OVER); cx.set_source_rgba(0,0,0,1); L_=np.column_stack([xx-wd/2,yy*CH]); R_=np.column_stack([xx+wd/2,yy*CH])[::-1]; P_=np.concatenate([L_,R_]); cx.move_to(*P_[0]); [cx.line_to(*p) for p in P_[1:]]; cx.close_path(); cx.fill(); sf.flush()
            m=np.frombuffer(sf.get_data(),np.uint8).reshape(CH,sf.get_stride())[:,:CW].astype(np.float32)/255
            v_=np.array([r.uniform(.48,1.),.45+.55*dep,r.uniform(0,1)],np.float32); col=col*(1-m[...,None])+v_*m[...,None]; al=1-(1-al)*(1-m)
        # colour carried under the gaps, so edges don't go black when it's made smaller
        w_=(al>.02).astype(np.float32); f=col.copy(); 
        for s_ in (2,5,12,40): q=cv2.GaussianBlur(w_,(0,0),s_); fb=cv2.GaussianBlur(col*w_[...,None],(0,0),s_)/np.maximum(q,1e-4)[...,None]; f=np.where((w_>0)[...,None],f,np.where((q>.01)[...,None],fb,f)); 
        out[:,c*CW:(c+1)*CW,:3]=np.where(al[...,None]>.02,col/np.maximum(al,1e-3)[...,None]*1.,f).clip(0,1); out[:,c*CW:(c+1)*CW,3]=al
    return out
def resample(G,n,k0=.006):
    """each lock's 65 points to n, set so that the straight pieces stray from the curve evenly: closer where it bends"""
    m,k,_=G.shape; seg=np.linalg.norm(np.diff(G,axis=1),axis=2); tg=np.diff(G,axis=1)/np.maximum(seg,1e-6)[...,None]; bend=np.zeros_like(seg); bend[:,1:]=np.arccos(np.clip((tg[:,1:]*tg[:,:-1]).sum(2),-1,1)); bend[:,0]=bend[:,1]; from scipy.ndimage import gaussian_filter1d as gf; kap=gf(bend,1.5,axis=1,mode='nearest')/np.maximum(seg,1e-6); den=np.sqrt(kap+k0*(1+2.2*(1-ss(np.cumsum(seg,1)/np.maximum(seg.sum(1,keepdims=True),1e-6),.22,.42))))*seg; c=np.concatenate([np.zeros((m,1)),np.cumsum(den,1)],1); s=np.concatenate([np.zeros((m,1)),np.cumsum(seg,1)/seg.sum(1,keepdims=True)],1); O=np.zeros((m,n,3)); S_=np.zeros((m,n)); q=np.linspace(0,1,n)
    for i in range(m):
        x=np.interp(q,c[i]/c[i,-1],s[i]); S_[i]=x
        for a in range(3): O[i,:,a]=np.interp(x,s[i],G[i,:,a])
    return O,S_
def hull(O):
    """which way the whole head of hair faces at a place: an egg above her ears, a column below, her chest and back lower down"""
    q=O.reshape(-1,3); up=np.clip(q[:,1]-4.5,0,None); n=np.column_stack([q[:,0]/84.,up/88.,(q[:,2]+.6)/84.]); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    k=ss(-q[:,1],10.,19.)[:,None]; fl=np.column_stack([q[:,0]*.055,np.full(len(q),.10),np.where(q[:,2]>.5,1.,-1.)]); n=n*(1-k*.75)+fl*k*.75; n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9; return n.reshape(O.shape)
_HT=None
def hairline(P):
    """1 where a root is at the edge of her hair (its first hairs thin out there), 0 further in"""
    global _HT
    if _HT is None:
        H0=cv2.resize(np.load(R/'albedo.npz')['hair'],(512,512),interpolation=cv2.INTER_AREA)/255.; f0=ft[sk][keepT]; uv0=d['vt'][f0].mean(1); fc=uv0[:,0]<=1; bare=np.zeros(len(T),bool); bare[fc]=H0[np.clip(((1-uv0[fc,1])*512).astype(int),0,511),np.clip((uv0[fc,0]*512).astype(int),0,511)]<.3; c_=v[T].mean(1); _HT=cKDTree(c_[bare&(c_[:,1]>2)&(c_[:,2]>1)])
    return 1-ss(_HT.query(P)[0],.35,1.3)
def ribbons(G,W,cell,layer,n,roll,seed,prof='main'):
    r=np.random.default_rng(seed); O,S_=resample(G,n); m=len(O); tg=np.gradient(O,axis=1); tg/=np.linalg.norm(tg,axis=2,keepdims=True)+1e-9; N_=hull(O); N_-=tg*(N_*tg).sum(2,keepdims=True); N_/=np.linalg.norm(N_,axis=2,keepdims=True)+1e-9; sd=np.cross(tg,N_); a=r.normal(0,roll,m)[:,None]*np.linspace(.3,1.4,n)[None]; N2=N_*np.cos(a)[...,None]+sd*np.sin(a)[...,None]; sd2=np.cross(tg,N2)
    p=np.interp(S_,[0,.05,.2,.68,.88,1],[.55,.8,1.,1.05,.86,.42]) if prof=='main' else np.interp(S_,[0,.3,1],[.7,1.,.55]); hw=(W[:,None]*p/2)[...,None]; L_,R_=O-sd2*hw,O+sd2*hw
    c0=cell[:,None]/CELLS; pad=.006; fl=(r.random(m)<.5)[:,None]; ul=np.where(fl,c0+pad,c0+1/CELLS-pad); ur=np.where(fl,c0+1/CELLS-pad,c0+pad); ul,ur=[np.broadcast_to(x,S_.shape) for x in (ul,ur)]
    e=np.radians(34); nl,nr_=N2*np.cos(e)-sd2*np.sin(e),N2*np.cos(e)+sd2*np.sin(e); V=np.stack([L_,R_],2).reshape(-1,3); Nn=np.stack([nl,nr_],2).reshape(-1,3); Tt=np.repeat(tg[:,:,None],2,2).reshape(-1,3); UV=np.stack([np.stack([ul,1-S_],-1),np.stack([ur,1-S_],-1)],2).reshape(-1,2); info=np.stack([np.repeat(r.random(m),n*2),np.repeat(S_.ravel(),2),np.ones(m*n*2),np.repeat(hairline(G[:,0]),n*2)],1)
    i0=(np.arange(m)[:,None]*n*2+np.arange(n-1)[None]*2).ravel(); I=np.concatenate([np.column_stack([i0,i0+2,i0+1]),np.column_stack([i0+1,i0+2,i0+3])]); return V,Nn,Tt,UV,info,I
def build(seed=1,counts=(140,206,134,40,0)):
    r=np.random.default_rng(seed); m0=scalp_mask(); c=b[T].mean(1); near=np.exp(-(((c-CROWN)**2).sum(1))/14.); part=np.exp(-((c[:,0]-PART)/1.3)**2)*(c[:,1]>8); side_=np.exp(-((c[:,2]-1.2)/3.)**2)*(np.abs(c[:,0])>4.5)*(c[:,1]>3.)*(c[:,1]<10.); base=m0*(1+1.6*near+1.0*part+.35*(c[:,2]<-3)+1.6*side_)+1e-9; raw=[]
    # every layer grown first, then waved together (`curl`), then cut into ribbons
    def put(g,full,*how): raw.append((g,full,how))
    def layer(n,w,lift,W,cells,lay,seg,roll,L,sd,prof='main',full=1.,**k):
        P,N,_,_=sample(T,n,w,r); ln=r.uniform(*L,n)*np.where(P[:,1]<1,.86,1.); g=grow(P,N,L=ln,seed=sd,lift=lift,**k); wd=r.uniform(*W,n); ce=r.choice(cells,n); o=np.argsort(g[1]); put(tuple(x[o] for x in g),full,wd[o],ce[o].astype(float),lay,seg,roll,sd,prof)
    layer(counts[0],base,.40,(1.8,2.4),[0,1,2],0,18,.05,(36,46),11); layer(counts[1],base,.78,(1.4,2.0),[0,1,2,3],1,24,.07,(45,54),12); layer(counts[2],m0*(1+2.*near+2.*part+1.2*side_)+1e-9,1.04,(1.15,1.75),[2,3,4],2,27,.08,(45,56),13); layer(counts[3],m0*(1+2*near+2*part)+1e-9,1.16,(1.2,2.0),[6,7],3,14,.30,(24,46),14,full=.8)     # (single hairs that stray, for a soft outline)
    # along the parting and round the crown: rows of locks, close together, so only a thin line of scalp shows
    zz=np.linspace(10.9,-3.4,35); q0=np.array([[PART+sd_*(.07+.24*(k%2)+rg.uniform(0,.05)),20.,z+.18*(k%2)] for z in zz for sd_ in (-1,1) for k in (0,1)]); a_=np.linspace(0,2*np.pi,30,endpoint=False); q0=np.concatenate([q0,[[PART+(.30+.7*(i%2))*np.sin(x),20.,CROWN[2]-.3+(.30+.7*(i%2))*np.cos(x)] for i,x in enumerate(a_) if np.cos(x)<.55]])
    for _ in range(90): D,nn=sdf(q0); q0=q0-np.array([0,1.,0])*np.clip(D,-.5,.5)[:,None]*.8
    D,nn=sdf(q0); r2=np.random.default_rng(31); put(grow(q0-nn*D[:,None],nn,L=r2.uniform(46,55,len(q0)),seed=31,lift=1.0),1.,r2.uniform(1.25,1.8,len(q0)),r2.choice([1,2,3],len(q0)).astype(float),2,21,.06,31)
    # behind the crown, where the two sides part from each other: straight down between them, or her scalp showed there as a black notch
    r3=np.random.default_rng(37); x0=np.linspace(-1.,1.,12); q0=np.column_stack([PART+x0*np.where(np.arange(12)%2,.45,1.05),np.full(12,20.),CROWN[2]-np.where(np.arange(12)%2,.25,1.5)+r3.uniform(-.25,.25,12)])
    for _ in range(90): D,nn=sdf(q0); q0=q0-np.array([0,1.,0])*np.clip(D,-.5,.5)[:,None]*.8
    D,nn=sdf(q0); put(grow(q0-nn*D[:,None],nn,L=r3.uniform(46,54,len(q0)),seed=37,lift=.74,az=np.pi*(1-.16*np.abs(x0)),part=.42*np.abs(x0)),1.,r3.uniform(1.1,1.6,len(q0)),r3.choice([1,2],len(q0)).astype(float),2,21,.05,37)
    # the locks that frame her face: from the hairline, one beside the next, finely jointed
    bx=np.abs(c[:,0]-PART*.5); H0=cv2.resize(np.load(R/'albedo.npz')['hair'],(512,512),interpolation=cv2.INTER_AREA)/255.; f0=ft[sk][keepT]; uv0=d['vt'][f0].mean(1); fc0=uv0[:,0]<=1; g0=np.hypot(cv2.Sobel(H0,cv2.CV_64F,1,0),cv2.Sobel(H0,cv2.CV_64F,0,1)); g0=cv2.GaussianBlur(g0,(0,0),5); g0/=g0.max(); q1=np.zeros(len(T)); q1[fc0]=g0[np.clip(((1-uv0[fc0,1])*512).astype(int),0,511),np.clip((uv0[fc0,0]*512).astype(int),0,511)]; fw=m0*(q1>.22)*(c[:,2]>1.)*(c[:,1]>5.)+1e-9
    P,N,_,_=sample(T,56,fw,r); u_=np.argsort(np.argsort(-P[:,1]))/56.; put(grow(P,N,L=r.uniform(45,55,56),seed=41,lift=.80,az=A0+np.radians(.5+24.*(1-u_)*r.uniform(.4,1.,56))),1.,r.uniform(1.15,1.7,56),r.choice([2,3,4],56).astype(float),2,28,.05,41)
    # a curtain fringe: from the front of the parting, out over her temples and down beside her cheekbones, its ends turned out
    bw=q1*((np.abs(c[:,0]-PART)<3.4)&(np.abs(c[:,0]-PART)>.12)&(c[:,1]>7.5)&(c[:,2]>1.5)&(m0>.5))+1e-12; NB=52; P,N,_,_=sample(T,NB,bw,r); far_=np.clip(np.abs(P[:,0]-PART)/3.4,0,1); g=grow(P,N,L=r.uniform(15.5,22.5,NB)+2.5*far_,seed=43,lift=1.12,az=np.radians(38.+10.*far_+r.uniform(-3.,3.,NB))); G=g[0]; u=np.linspace(0,1,G.shape[1])[None]; sg_=np.where(P[:,0]>PART,1.,-1.)[:,None]; G[...,0]+=sg_*(2.1*u**4+.45*np.sin(u*np.pi)); G[...,2]+=.75*u**3+.35*np.sin(u*np.pi); put(g,0.,r.uniform(.8,1.35,NB),r.choice([3,4,5],NB).astype(float),2,16,.05,43)
    # the hairline: short soft hairs, laid back over the photo's own
    H=cv2.resize(np.load(R/'albedo.npz')['hair'],(512,512),interpolation=cv2.INTER_AREA)/255.; f=ft[sk][keepT]; uv=d['vt'][f].mean(1); fc=uv[:,0]<=1; g=np.hypot(cv2.Sobel(H,cv2.CV_64F,1,0),cv2.Sobel(H,cv2.CV_64F,0,1)); g=cv2.GaussianBlur(g,(0,0),4); g/=g.max(); q=np.zeros(len(T)); q[fc]=g[np.clip(((1-uv[fc,1])*512).astype(int),0,511),np.clip((uv[fc,0]*512).astype(int),0,511)]; hl=m0*(q>.35)*q*((np.abs(c[:,0])<6.6)|(c[:,1]>7.))+1e-9
    if counts[4]: layer(counts[4],hl,.30,(1.0,1.7),[5,6,6],4,7,.2,(5,12),15,prof='short',full=0.)
    G_,ids=curl([(g,full) for g,full,_ in raw]); parts=[ribbons(G,*how) for G,(_,_,how) in zip(G_,raw)]
    # (which lock each of its points is in: the page swings them by it, person.py `chains`)
    np.save(BODY/'web/hair_lock.npy',np.concatenate([np.repeat(i,how[3]*2) for i,(_,_,how) in zip(ids,raw)]))
    global INNER; INNER=sum(len(p[5]) for p in parts[:2])     # (the two layers next her head: nobody sees their edges)
    off=0; A=[[] for _ in range(6)]
    for p in parts:
        for a,q_ in zip(A,p[:5]): a.append(q_)
        A[5].append(p[5]+off); off+=len(p[0])
    return [np.concatenate(a) for a in A]
def even(V,Tt,ao,lay,s=.55):
    """neighbours in step: the lie of the hair and its shade evened out over half a centimetre, so where two locks cross no edge shows in the shine"""
    k=cKDTree(V); dd,i=k.query(V,k=48,distance_upper_bound=s*2.6); i=np.where(np.isfinite(dd),i,0); w=np.exp(-dd**2/(2*s*s)); w=np.where(np.isfinite(dd),w,0)*np.clip((Tt[i]*Tt[:,None]).sum(2),0,1)**2; w/=w.sum(1,keepdims=True); T2=(Tt[i]*w[...,None]).sum(1); T2=T2*.8+Tt*.2; T2/=np.linalg.norm(T2,axis=1,keepdims=True)+1e-9; a2=(ao[i]*w).sum(1); return T2,a2*.7+ao*.3
def shade(V,N_,step=.5,dirs=44):
    """how much sky each spot of hair and skin sees through the hair (a grid of how thick it is), the head in the way"""
    lo=np.array([-18,-50,-16.]); n=(np.array([18,17,16.])-lo)/step; n=n.astype(int); g=np.zeros(n,np.float32); q=((V-lo)/step).astype(int); ok=((q>=0)&(q<n)).all(1); np.add.at(g,tuple(q[ok].T),1.); g=gaussian_filter(g,1.0)
    ax=[lo[i]+(np.arange(n[i])+.5)*step for i in range(3)]; C_=np.stack(np.meshgrid(*ax,indexing='ij'),-1).reshape(-1,3); D=np.concatenate([sdf(C_[i:i+40000])[0] for i in range(0,len(C_),40000)]).reshape(n); solid=np.clip(.5-D/step,0,1); dens=g/np.percentile(g[g>.05],70)*.42+solid*3.; i=np.arange(dirs)+.5; ph=np.pi*(1+5**.5)*i; z=1-2*i/dirs; W_=np.column_stack([np.cos(ph)*np.sqrt(1-z*z),np.sin(ph)*np.sqrt(1-z*z),z])
    def at(P,Nn=None,start=.55):
        acc=np.zeros(len(P)); wt=np.zeros(len(P))
        for w in W_:
            t_=np.zeros(len(P)); 
            for k in range(14): s_=start+k*(.55+.05*k); Q=((P+w*s_-lo)/step-.5).T; t_+=map_coordinates(dens,Q,order=1,mode='constant')*(.55+.05*k)
            up=.75+.35*w[1]; ww=up if Nn is None else up*np.clip((Nn@w)*.5+.5,0,1)**1.; acc+=np.exp(-t_*1.05)*ww; wt+=ww
        return acc/np.maximum(wt,1e-6)
    return at
if __name__=='__main__':
    tx=strands(); cv2.imwrite(str(BODY/'web/hair.png'),(np.dstack([tx[...,2],tx[...,1],tx[...,0],tx[...,3]])*255+.5).astype(np.uint8)); cv2.imwrite(str(R/'ref/strands.jpg'),((tx[...,:1]*tx[...,1:2]*tx[...,3:]+.0)*255).astype(np.uint8))
    V,Nn,Tt,UV,info,I=build(); at=shade(V,Nn); ao=at(V,Nn); ao=np.clip((ao-np.percentile(ao,1))/(np.percentile(ao,95)-np.percentile(ao,1)),0,1); lay=info[:,3]; Tt,ao=even(V,Tt,ao,lay); lo_=ss(-V[:,1],7.,14.); ao=np.maximum(ao,.62*lo_*np.clip(ao*3+.35,0,1)); info[:,2]=ao
    # (what lies over her front, less than nothing in the hairline's place, which only a lock's first hairs need: the lights behind her don't reach it)
    info[:,3]=np.where(info[:,1]>.3,-ss(-V[:,1],5.5,10.)*ss(V[:,2],-1.,1.5),info[:,3])
    # the skin's own share of it, for her scalp, forehead, neck and ears
    sv=at(v[:11248],nv[:11248],start=.8); lit=lambda x: np.clip(x/np.percentile(sv,99)/.92,0,1)**.6      # (light goes round hair and through it: her neck was the brown of a tan)
    np.save(BODY/'web/hair_ao.npy',lit(sv))
    # and her neck's, her shoulders' and her back's (she's in her own metres there)
    bv=(_h.v-_HO)/_HS; bo=np.ones(len(bv)); kb=(bv[:,1]>-52)&_h.on; bo[kb]=lit(at(bv[kb],_h.n[kb],start=.9)); bo=1-(1-bo)*(1-ss(np.abs(bv[:,0]),13,19)); np.save(BODY/'web/body_ao.npy',bo)
    buf=bytearray(); meta={}
    for k,a,t_ in (('position',V,'f'),('normal',Nn,'f'),('tangent',Tt,'f'),('uv',UV,'f'),('info',info,'f'),('idx',I,'u')):
        a=np.ascontiguousarray(a.astype(np.float32 if t_=='f' else np.uint32)); meta[k]=dict(off=len(buf),n=int(a.size),type=t_); buf.extend(a.tobytes())
    meta['inner']=INNER; open(BODY/'web/hair.bin','wb').write(bytes(buf)); json.dump(meta,open(BODY/'web/hair.json','w')); print('cards tris',len(I),'verts',len(V),'shade',ao.min().round(2),np.median(ao).round(2))
