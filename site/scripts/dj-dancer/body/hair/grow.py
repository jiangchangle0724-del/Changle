"""Her hair, grown: long, dark, parted a little to one side. Each lock starts on the scalp, runs over the skull away
from the parting, then hangs in a ring round her head (from beside her cheeks to the middle of her back, over her
ears), what starts higher lying outside; at the shoulders the front third comes forward, the rest goes down her back."""
import sys; from pathlib import Path as _P; sys.path.insert(0,str(_P(__file__).resolve().parents[1])); from paths import BODY,HEADPY; sys.path.insert(0,str(HEADPY))
from kit import *; import beauty, cv2
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
d=ict(); t,ft,src=tris(d['f'],d['ft']); mat=d['mat'][src]; v0=np.load(R/'v6.npy'); v=beauty.shape(v0); b=d['v'].astype(float)
rg=np.random.default_rng(12)
def ss(a,lo,hi): x=np.clip((a-lo)/(hi-lo),0,1); return x*x*(3-2*x)
# ---- what hair lies on: skull, neck, shoulders (no ears), and a chest and back below them
sk=np.isin(mat,['usemtl:M_Face','usemtl:M_BackHead']); T=t[sk]; ear=(np.abs(b[:,0])>7.45)&(b[:,1]>-4.2)&(b[:,1]<5.4)&(b[:,2]<3.0); sock=(np.arange(len(b))>=13294)&(np.arange(len(b))<14062); inner=(np.arange(len(b))>=11248)&(np.arange(len(b))<13294)
keepT=~(ear[T].any(1)|sock[T].any(1)|inner[T].any(1)); T=T[keepT]; nv=normals(v,t)
def sample(T,n,w=None,rg=rg):
    a=np.linalg.norm(np.cross(v[T[:,1]]-v[T[:,0]],v[T[:,2]]-v[T[:,0]]),axis=1); a=a if w is None else a*w; i=rg.choice(len(T),n,p=a/a.sum()); r=rg.random((n,2)); f=r.sum(1)>1; r[f]=1-r[f]; k=np.column_stack([1-r.sum(1),r]); P=(v[T[i]]*k[...,None]).sum(1); N=(nv[T[i]]*k[...,None]).sum(1); return P,N/np.linalg.norm(N,axis=1,keepdims=True),i,k
S,Sn,_,_=sample(T[(b[T].mean(1)[:,1]>-10.8)],60000)
sys.path.insert(0,str(_P(__file__).resolve().parents[1]))
from wear import Her as _Her, HO as _HO, HS as _HS, sample as _sample
_h=_Her(); _arm=sum(_h.fam(s_+x) for s_ in ('Left','Right') for x in ('ForeArm','Hand')); _hd=_h.w('Head'); _lg=_h.fam('LeftUpLeg')+_h.fam('LeftLeg')+_h.fam('RightUpLeg')+_h.fam('RightLeg')+_h.fam('LeftFoot')+_h.fam('RightFoot')
_ok=(_arm<.2)&(_hd<.4)&(_lg<.3)&_h.on&(_h.w('LeftArm','RightArm')<.85); _f=_h.t[_ok[_h.t].all(1)]; Tq,_i,_b=_sample(_h.v,_f,50000,7); Tn=(_h.n[_f[_i]]*_b[...,None]).sum(1); Tn/=np.linalg.norm(Tn,axis=1,keepdims=True); Tq=(Tq-_HO)/_HS; _k=Tq[:,1]<-9.6; Tq,Tn=Tq[_k],Tn[_k]; Tq=Tq+Tn*(.55*ss(-Tq[:,1],14,20))[:,None]
# her ears, as smooth bumps for hair to run over
E_=rg.normal(size=(9000,3)); E_/=np.linalg.norm(E_,axis=1,keepdims=True); E_[:,0]=np.abs(E_[:,0]); er=np.array([1.95,4.9,3.3]); Eq=E_*er; En=E_/er; En/=np.linalg.norm(En,axis=1,keepdims=True); Eq=np.concatenate([Eq*[s_,1,1]+[s_*7.0,.7,.1] for s_ in (-1,1)]); En=np.concatenate([En*[s_,1,1] for s_ in (-1,1)]); ek=np.abs(Eq[:,0])>7.55; Eq,En=Eq[ek],En[ek]
S=np.concatenate([S,Tq,Eq]); Sn=np.concatenate([Sn,Tn,En]); sk_=(np.abs(S[:,0])>6.9)&(np.abs(S[:,0])<8.9)&(S[:,1]>-3.4)&(S[:,1]<4.8)&(S[:,2]>-2.7)&(S[:,2]<2.9); sk_[-len(Eq):]=False; S,Sn=S[~sk_],Sn[~sk_]; tree=cKDTree(S)
# how far forward and back she comes at each height and place across (her chest, her shoulder blades)
_gx,_gy=np.arange(-18,18.1,.5),np.arange(-62,-9,.5); _zf=np.full((len(_gy),len(_gx)),-9.); _zb=np.full_like(_zf,9.); _ix=np.clip(np.round((Tq[:,0]+18)/.5).astype(int),0,len(_gx)-1); _iy=np.clip(np.round((Tq[:,1]+62)/.5).astype(int),0,len(_gy)-1); np.maximum.at(_zf,(_iy,_ix),Tq[:,2]); np.minimum.at(_zb,(_iy,_ix),Tq[:,2])
from scipy.ndimage import gaussian_filter as _gf, grey_closing as _gc, map_coordinates as _mc
_zf=_gf(np.where(_zf<-8,-2,_zf),2.0); _zb=_gf(np.where(_zb>8,-1,_zb),2.0)
# (what comes forward is out over her collarbone before it gets there, not laid on top of her shoulder: the front of what's below, from seven centimetres up)
_ze=np.concatenate([_zf,np.repeat(_zf[-1:],24,0)]); _zc=np.max([np.concatenate([_ze[max(0,0):] if k==0 else np.concatenate([np.repeat(_ze[:1],k,0),_ze[:-k]])])-.11*k*.5 for k in range(16)],0); _zc=_gf(_zc,1.2)
def lie(x,y,front):
    q=np.stack([(y+62)/.5,(x+18)/.5]); return _mc(_zc if front else _zb,q,order=1,mode='nearest')
def sdf(p):
    dd,i=tree.query(p,k=6); w=1/(dd+.05)**2; w/=w.sum(1,keepdims=True); n=(Sn[i]*w[...,None]).sum(1); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9; return ((p[:,None]-S[i])*Sn[i]).sum(2).__mul__(w).sum(1),n
# (Steve on Dec 22: "中国网红长相": long, big soft waves from her cheekbones down, a quarter of it forward over each shoulder)
WAVE=2.0; LONG=18.; PART=.95; CROWN=beauty.seat(np.array([[PART,13.4+beauty.TOP,-3.2]]))[0]; CZ=-.6; A0=np.radians(50)
# (Dec 24: over her left shoulder three locks in eight come forward, over her right only the first, so her neck, her collarbones
# and what she wears show)
def split(side): return np.where(side>0,np.radians(90),np.radians(64))
RAZ=np.radians([0,49,60,75,90,110,130,155,180]); RR=np.array([8.45,8.45,8.62,9.05,9.35,9.15,8.70,8.35,8.20])
# how her hair stands off her head: how much of it beside the parting, how far from it till it's all of it, how high; lower at the head's two upper corners (the film's hair, ../film/strands.py, is rounder)
SHAPE={'part':.30,'from':.1,'to':3.4,'low':.16,'high':1.02,'corner':0.,'uneven':.04}
def scalp_mask():
    """per triangle: how much it's scalp (from the photo's own hairline, and the nape)"""
    H=cv2.resize(np.load(R/'albedo.npz')['hair'],(512,512),interpolation=cv2.INTER_AREA)/255.; f=ft[sk][keepT]; uv=d['vt'][f].mean(1); face=uv[:,0]<=1; m=np.zeros(len(T)); i=np.clip((uv[:,0]*512).astype(int),0,511); j=np.clip(((1-uv[:,1])*512).astype(int),0,511); c=b[T].mean(1); m[face]=(H[j[face],i[face]]>.5)*((c[face,1]>7.)|((c[face,1]>1.)&(np.abs(c[face,0])>6.4))); m[~face]=ss(c[~face,1],-4.6,-3.2)*(c[~face,2]<8.5); return m*(c[:,1]>-4.6)
def grow(P,N,n_step=64,L=None,seed=0,lift=1.,az=None,part=1.):
    """locks from roots P, hanging straight (`curl` waves them): (locks, steps, 3), each lock's layer height, where round the head each hangs, which side of her parting. `part`: how much they go away from it (0: straight back and down)"""
    r=np.random.default_rng(seed); m=len(P); L=np.full(m,46.) if L is None else L; step=L/n_step
    side=np.where(P[:,0]>PART,1.,-1.); top=ss(P[:,1],-4,13.2); near_=np.minimum(np.abs(P[:,0]-PART)+9*(P[:,1]<7),np.linalg.norm((P-CROWN)*[1,.4,1],axis=1)*1.1); q_=SHAPE; rise=q_['part']+(1-q_['part'])*ss(near_,q_['from'],q_['to']); corner=q_['corner']*ss(np.abs(P[:,0]),3.2,6.6)*ss(P[:,1],4.5,9.5); h=(q_['low']+q_['high']*top**1.6*rise*(1-corner)+r.uniform(-q_['uneven'],q_['uneven'],m))*lift; behind=ss(-P[:,2],1.5,6.5); fr=1-behind; fro=ss(P[:,2],1.5,6.5)*ss(P[:,1],3.5,8.5)
    lat=np.column_stack([side*np.broadcast_to(part,m),np.zeros(m),np.zeros(m)]); back=np.tile([0.,0,-1],(m,1)); down=np.tile([0.,-1,0],(m,1)); rad=P-CROWN; rad[:,1]=0; rad/=np.linalg.norm(rad,axis=1,keepdims=True)+1e-6
    def run(goal=None):
        f0=lat*(fr*.95)[:,None]+back*(fr*(.45*(1-fro)+.10*fro))[:,None]+rad*(behind*1.)[:,None]+down*.25
        x=P+N*.05; dirn=f0+N*(.95*top*lift*rise+.10)[:,None]; dirn/=np.linalg.norm(dirn,axis=1,keepdims=True); out=[x.copy()]; A=np.full(m,np.nan)
        for i in range(n_step):
            s_=(i+1)*step; D,n=sdf(x); hang=ss(-x[:,1],-8.4,-3.6); low=ss(-x[:,1],-4.5,.5); want=h*ss(s_,-.2,1.9)
            flow=lat*(fr*.55)[:,None]*(1-hang)[:,None]+back*((fr*(.32*(1-fro)-.04*fro)+behind*.15)*(1-hang))[:,None]+down*(.35+.9*hang)[:,None]
            if goal is not None:
                # where it hangs: a ring round the head, its own place on it; from the shoulders down, on her chest or her back
                a,q=goal; rr=np.interp(a,RAZ,RR)*(1+.075*ss(-x[:,1],-4.,4.)-.05*ss(-x[:,1],4.,12.)*ss(a,.9,1.6))+h*1.05; x1=side*rr*np.sin(a); z1=CZ+rr*np.cos(a); f_=a<split(side)
                x2=np.where(f_,side*(6.2+4.7*q+.4*h),side*(8.8*np.sin(np.clip((np.pi-a)*.95,-.2,np.pi/2))+.3*h)); z2=np.where(f_,lie(x2,x[:,1]-1.,True)+.5+.5*h,lie(x2,x[:,1]-1.,False)-.5-.6*h); k2=np.where(f_,ss(-x[:,1],.0,9.5),ss(-x[:,1],5.0,14.)); xt=x1+(x2-x1)*k2; zt=z1+(z2-z1)*k2; free=1-ss(-x[:,1],20,27)
                g=hang*free; flow[:,0]+=np.clip((xt-x[:,0])*.55,-1.1,1.1)*g; flow[:,2]+=np.clip((zt-x[:,2])*.55,-1.1,1.1)*g
            tan=flow-n*np.clip((flow*n).sum(1),None,0)[:,None]*(D<want+.4)[:,None]
            turn=.26+.10*hang; dirn=dirn*(1-turn)[:,None]+tan/np.linalg.norm(tan,axis=1,keepdims=True)*turn[:,None]; miss=want-D; push=np.where(miss>0,np.clip(miss,0,1.2)*.42,np.clip(miss,-1.5,0)*.22*(1-low)); dirn+=n*push[:,None]; dirn/=np.linalg.norm(dirn,axis=1,keepdims=True)
            x0=x; x=x+dirn*step[:,None]; D,n=sdf(x); f=np.clip(.10+.35*h*ss(s_,0,3)-D,0,None); x=x+n*(f*.8)[:,None]; out.append(x.copy())
            cr=np.isnan(A)&(x[:,1]<5.2); A[cr]=np.arctan2(np.abs(x[cr,0]-0.),x[cr,2]-CZ)
        return np.stack(out,1),np.where(np.isnan(A),np.pi*.9,A)
    if az is None:
        _,a=run(); a0=a.copy()
        # evenly round the ring on each side: in the order they arrive, spread from beside her cheek to the middle of her back
        for s_ in (-1,1):
            k=np.where(side==s_)[0]; o=k[np.argsort(a[k]+r.normal(0,.05,len(k)))]; u=(np.arange(len(k))+.5)/max(len(k),1); a[o]=np.interp(u,[0,.14,.36,.65,1.],[A0,np.radians(63),np.radians(90),np.radians(126),np.pi*1.035])
        a=np.where(behind>.5,.75*a+.25*np.clip(a0,A0,np.pi),a)
    else: a=az
    # what comes forward ends over her bust; all the rest goes down her back
    L=np.where(a<split(side),L*0+r.uniform(50,62,m)*np.where(L<45,.8,1.),L); step=L/n_step
    q=np.clip((a-A0)/(split(side)-A0),0,1); G,_=run((a,q))
    # combed: each lock even along its length (its root stays)
    g2=gaussian_filter1d(G,2.2,axis=1,mode='nearest'); k_=ss(np.arange(n_step+1.),0,5)[None,:,None]; G=G*(1-k_)+g2*k_
    return G,h,a,side
# ---- the curls: sixteen big locks, eight a side, three of them forward over her shoulder. Everything in a lock waves as one (Dec 24:
# each hair on its own, as before, crumpled into noise from her shoulders down), and each lock swings from a chain of its own on the page
LOCKS=np.radians([50,64,77,90,107,124,141,161]); TURN=[.6,2.0,3.3,1.2,1.8,2.4,3.0,3.6, 1.2,2.8,4.2,2.9,3.7,4.6,5.2,5.6]      # (her right side's eight, then her left's)
def lock_of(a,side): return np.clip(np.searchsorted(LOCKS,a,side='right')-1,0,7)+8*(side>0)
YS=np.arange(-2.,-66.,-1.)
def curl(raw,seed=77):
    """raw: what `grow` gave for each layer, with how much of the wave it takes (1: all; the fringe none). The locks' shapes, in the same order"""
    r=np.random.default_rng(seed); ids=[lock_of(a,side) for (_,_,a,side),_ in raw]; out=[g[0].copy() for g,_ in raw]
    for k in range(16):
        # its middle, height by height: the mean of the hairs that hang there
        acc=np.zeros((len(YS),2)); wt=np.zeros(len(YS)); low=[]
        for ((G,h,a,side),full),id_ in zip(raw,ids):
            if full<1: continue
            for g in G[id_==k]:
                y=g[:,1]; o=np.argmax(y); q=np.minimum.accumulate(y[o:]); q=q-np.arange(len(q))*1e-6; m=(YS<=q[0])&(YS>=q[-1]); acc[m,0]+=np.interp(-YS[m],-q,g[o:,0]); acc[m,1]+=np.interp(-YS[m],-q,g[o:,2]); wt[m]+=1; low.append(q[-1])
        ok=wt>2; C=np.column_stack([np.interp(-YS,-YS[ok],acc[ok,0]/wt[ok]),YS,np.interp(-YS,-YS[ok],acc[ok,1]/wt[ok])]); C[:,[0,2]]=gaussian_filter1d(C[:,[0,2]],3.,axis=0,mode='nearest'); sg=1. if k>=8 else -1.
        # which way is off her there, which way is across
        D,n=sdf(C); rad=C*[1,0,1]-[0,0,CZ]; rad/=np.linalg.norm(rad,axis=1,keepdims=True)+1e-6; w=ss(D,2.,5.)[:,None]; n=n*(1-w)+rad*w; n[:,1]*=.4; n=gaussian_filter1d(n,2.5,axis=0,mode='nearest'); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
        tg=np.gradient(C,axis=0); tg/=np.linalg.norm(tg,axis=1,keepdims=True)+1e-9; ac=np.cross(tg,n); ac/=np.linalg.norm(ac,axis=1,keepdims=True)+1e-9; ac*=np.sign((ac[4:14]*[sg,0,-.35]).sum())+1e-9; s_=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))])
        env=ss(-YS,-1.,10.) if k%8>2 else ss(-YS,3.,24.)      # (what comes forward falls straight to her shoulder, then waves)
        th=s_/(LONG*(1. if k<8 else 1.13))*2*np.pi+TURN[k]; tw=env*np.clip(s_-8.,0,None)/LONG*np.pi*.9
        new=[]
        for li,(((G,h,a,side),full),id_) in enumerate(zip(raw,ids)):
            ix=np.where(id_==k)[0]
            if not len(ix) or full<=0: continue
            g=G[ix]; y=g[...,1]; u=np.clip((YS[0]-y),0,len(YS)-1.001); i0=u.astype(int); f=(u-i0)[...,None]; at=lambda X: (X[i0]*(1-f)+X[i0+1]*f) if X.ndim==2 else X[i0]*(1-f[...,0])+X[i0+1]*f[...,0]
            c,n_,a_,t_=at(C),at(n),at(ac),at(tg); e=at(env)*full; o=g-c; ph=at(th)+r.normal(0,.20,len(ix))[:,None]+(1-full)*r.uniform(-1.5,1.5,len(ix))[:,None]; am=r.uniform(.86,1.14,len(ix))[:,None]
            # its hairs drawn together into one lock that turns on itself on its way down
            ps=at(tw)*full; oa=(o*a_).sum(2); on=(o*n_).sum(2); ot=o-a_*oa[...,None]-n_*on[...,None]; sh=1+.06*e; oa,on=(oa*np.cos(ps)-on*np.sin(ps))*sh,(oa*np.sin(ps)+on*np.cos(ps))*sh
            # the wave: from side to side, and off her, never into her
            oa=oa+np.sin(ph)*WAVE*e*am; on=on+(.5+.5*np.cos(ph))*WAVE*.95*e*am
            # and its end: a last turn, drawn thin
            v_=np.linspace(0,1,g.shape[1])[None]; last=ss(v_,.80,1.)*full; oa=oa*(1-.35*last)+last*1.1*np.sin(ph[:,-1:]+1.2); on=on*(1-.25*last)+last*.5
            new.append((li,ix,c+ot+a_*oa[...,None]+n_*on[...,None],n_))
        # all of it off her by the same way, height by height, so no hair of it is pressed flat
        P_=np.concatenate([q.reshape(-1,3) for _,_,q,_ in new]); D,_=sdf(P_); b_=np.clip((YS[0]-P_[:,1]),0,len(YS)-1).astype(int); need=np.zeros(len(YS))
        for b in np.unique(b_): need[b]=max(0.,.30-np.percentile(D[b_==b],12))
        need=np.maximum(gaussian_filter1d(need,2.,mode='nearest'),gaussian_filter1d(need,1.)*.9)*ss(-YS,2.,10.)
        for li,ix,q,n_ in new:
            u=np.clip((YS[0]-q[...,1]),0,len(YS)-1.001); q=q+n_*np.interp(u,np.arange(len(YS)),need)[...,None]; w=ss(-q[...,1],-1.,5.)[...,None]; q0=raw[li][0][0][ix]; q=q0*(1-w)+q*w
            f=q.reshape(-1,3); D,nn=sdf(f); out[li][ix]=(f+nn*np.clip(.16-D,0,None)[:,None]).reshape(q.shape)
    return out,ids
if __name__=='__main__':
    from look import shot; import look
    m=scalp_mask(); c=b[T].mean(1); m=m*(1+1.8*np.exp(-(((c-CROWN)**2).sum(1))/14.)+1.3*np.exp(-((c[:,0]-PART)/1.3)**2)*(c[:,1]>8)+.5*(c[:,2]<-3)); P,N,_,_=sample(T,900,m+1e-9); g_=grow(P,N,L=np.full(900,50.)); (G,),_=curl([(g_,1.)]); h=g_[1]; np.savez('/tmp/g.npz',G=G,h=h)
    ims=[]
    for yaw in (0,-45,-90,180):
        im=shot(v,yaw,0,560,900,46,(0,-9,1.)); FL=np.diag([1.,-1.,-1.]); Rm=rot(0,np.radians(yaw),0); cam=Cam(FL@Rm,FL@(-Rm@np.array([0,-9,1.]))+[0,0,110],110*560/46,[280,450]); H_,W_=im.shape[:2]
        zb,ti,bc=rast(cam(v),t[~np.isin(mat,look.NOT)],W_,H_); o=np.argsort(-cam(G[:,30])[:,2]); im=im.copy()
        for i in o:
            q=cam(G[i]); p=q[:,:2]; z=q[:,2]; col=(110+90*(h[i]-.3),70+60*(h[i]-.3),60)
            for a_ in range(len(p)-1):
                x_,y_=int(p[a_,0]),int(p[a_,1])
                if 0<=x_<W_ and 0<=y_<H_ and z[a_]<zb[y_,x_]+.3: cv2.line(im,(int(p[a_,0]*8),int(p[a_,1]*8)),(int(p[a_+1,0]*8),int(p[a_+1,1]*8)),col,1,cv2.LINE_AA,3)
        ims.append(im)
    cv2.imwrite(str(R/'ref/h1.jpg'),np.concatenate(ims,1)[...,::-1],[1,90]); print(G.shape,(sdf(G.reshape(-1,3))[0]).min())
