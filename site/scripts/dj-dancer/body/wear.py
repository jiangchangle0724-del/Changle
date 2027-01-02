"""An outfit put together: fitted pieces that go with her skin, a skirt for the page's cloth, straps, shoes; and which of
her skin is under it (that is left out of the file: nothing under clothes exists)."""
from tube import *
from pack import Pack
from throat import shade
from scipy.interpolate import PchipInterpolator, CubicSpline
from scipy.ndimage import gaussian_filter1d
BONES=['Hips','Spine','Spine1','Spine2','Neck','Head']+[s+b for s in ('Left','Right') for b in ('Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase')]+FING
# (a limb turned about its own length turns more and more along it, not all at once at its joint: bones of their own for that,
# turned on the page (figure.ts): none of the turn, half of it, all of it)
BASE=BONES; ROLL=[sd+x for sd in ('Left','Right') for x in ('ArmTop','ArmRoll','ForeArmRoll','ForeArmTip','UpLegTop','UpLegRoll')]; BONES=BASE+ROLL
def round_curve(pts):
    """a height for every way round, the same left and right: {degrees from her front: height}"""
    k=sorted(pts); a=np.array(k,float); y=np.array([pts[x] for x in k],float); f=PchipInterpolator(a,y); return lambda t: f(np.degrees(np.abs((np.asarray(t)+np.pi)%(2*np.pi)-np.pi)))
def even_line(L,k):
    """a line evened out, its two ends where they were (its own ends mirrored through themselves; without that a strap came out two centimetres short of the dress at each end)"""
    m=int(4*k)+1; q=np.concatenate([2*L[0]-L[m:0:-1],L,2*L[-1]-L[-2:-m-2:-1]]); return gaussian_filter1d(q,k,axis=0)[m:-m]
class Wear:
    def __init__(s,h,name): s.h=h; s.name=name; s.P=Pack(); s.hide=np.zeros(len(h.v),bool); s.cloth=[]; s.nail='nail'; s.meta={}; s.B=np.array([h.nm.index(b) for b in BASE]); s.solid={}
    def skinw(s,p,faces=None,blur=None,only=None):
        """how each bone moves a place on her clothes: as it moves her skin just under it"""
        t=s.h.t if faces is None else faces; _,_,ti,b=closest(p.reshape(-1,3),s.h.v,t,k=16); w=(s.h.A[t[ti]]*b[...,None]).sum(1)[:,s.B]
        if only is not None: k=np.array([any(x==y or (y.endswith('*') and x.startswith(y[:-1])) for y in only) for x in BASE]); w=w*k; w/=np.maximum(w.sum(1,keepdims=True),1e-9)
        if blur is not None: w=gaussian_filter(w.reshape(*p.shape[:-1],-1),(*blur,0),mode='nearest').reshape(len(w),-1)
        return w
    def split(s,p,w):
        if w.shape[1]!=len(BASE): return w
        o=np.zeros((len(p),len(BONES))); o[:,:len(BASE)]=w; T=s.h.T; ix=BONES.index
        for sd in ('Left','Right'):
            for b,c,to,lo,hi in (('Arm','ForeArm',('ArmTop','ArmRoll','Arm'),.08,.92),('UpLeg','Leg',('UpLegTop','UpLegRoll','UpLeg'),.05,.9),('ForeArm','Hand',('ForeArm','ForeArmRoll','ForeArmTip'),.08,.95)):
                x=o[:,ix(sd+b)].copy(); d=T[sd+c]-T[sd+b]; t=np.clip((((p-T[sd+b])@d)/(d@d)-lo)/(hi-lo),0,1)*2
                for n,k in zip(to,(np.clip(1-t,0,1),1-np.abs(t-1),np.clip(t-1,0,1))): o[:,ix(sd+n)]=x*k
        return o
    def top4(s,w):
        i=np.argsort(-w,1)[:,:4]; x=np.take_along_axis(w,i,1); x/=x.sum(1,keepdims=True); return i.astype(np.float32),x.astype(np.float32)
    def add(s,name,p,t,mat,uv=None,w=None,n=None,col=None,**a):
        p=p.reshape(-1,3); n=normals(p,t) if n is None else n.reshape(-1,3); w=s.split(p,s.skinw(p) if w is None else w); si,sw=s.top4(w); s.P.part(name,p,n,t,mat,uv=None if uv is None else uv.reshape(-1,2),col=col,si=si,sw=sw,**a); s.solid[name]=(p,t,w)
    def clear(s,P,off,faces=None,passes=3,smooth=1.2):
        """out of her skin: every place on a cloth at least `off` from her, what's moved evened out"""
        t=s.h.t if faces is None else faces; o=np.broadcast_to(np.asarray(off,float),P.shape[:-1]).ravel(); Q=P.copy()
        for k in range(passes):
            q=Q.reshape(-1,3); c,n,_,_=closest(q,s.h.v,t,s.h.n,k=16); d=((q-c)*n).sum(1); far=np.linalg.norm(q-c,axis=1)>.05; m=np.where(far,0,np.maximum(o-d,0)); M=(n*m[:,None]).reshape(P.shape)
            if k<passes-1 and P.ndim==3: M=np.stack([gaussian_filter(M[...,i],smooth,mode='nearest') for i in range(3)],-1)*1.25
            Q=Q+M
        return Q
    def sheet(s,name,P,mat,uv,rim=(True,True),thick=.0028,wrap=True,blur=(2.,2.),faces=None,only=None,**a):
        """a sheet of cloth with a turned-in edge at its top and its bottom; its last column is its first again when it goes all the way round"""
        # (its first column and its last are one line of cloth: evened out apart, a slit opened down it)
        if wrap: P=P.copy(); P[:,0]=P[:,-1]=(P[:,0]+P[:,-1])/2
        t=grid(P,False); n=normals(P.reshape(-1,3),t).reshape(P.shape)
        if wrap: m=(n[:,0]+n[:,-1]); m/=np.linalg.norm(m,axis=1,keepdims=True); n[:,0]=n[:,-1]=m
        rows,nr,uu=[P],[n],[uv]
        for on,j,dj in ((rim[0],0,1),(rim[1],-1,-2)):
            if not on: continue
            e=P[j]; q=P[dj]-e; q/=np.linalg.norm(q,axis=1,keepdims=True); d1=e-n[j]*thick*.5-q*thick*.35; d2=e-n[j]*thick+q*thick*1.2; o=-q
            add=[d1,d2]; an=[o,-n[j]]; au=[uv[j],uv[j]]
            if j==0: rows=[d2[None],d1[None]]+rows; nr=[-n[j][None],o[None]]+nr; uu=[uv[j][None]]*2+uu
            else: rows+= [d1[None],d2[None]]; nr+=[o[None],-n[j][None]]; uu+=[uv[j][None]]*2
        P2=np.concatenate(rows); N2=np.concatenate(nr); U2=np.concatenate(uu); w=s.skinw(P2,faces,blur,only)
        if wrap: w=w.reshape(*P2.shape[:2],-1); w[:,0]=w[:,-1]=(w[:,0]+w[:,-1])/2; w=w.reshape(-1,w.shape[-1])
        s.add(name,P2,grid(P2,False),mat,U2,w=w,n=N2,**a); return P2
    def ribbon(s,name,line,face,width,mat,thick=.0016,w=None,only=None,uvk=1.,soft_w=0,on=None):
        """a flat band along a line, `face` which way its front looks"""
        L=np.asarray(line); tg=np.gradient(L,axis=0); tg/=np.linalg.norm(tg,axis=1,keepdims=True); f=face-tg*(face*tg).sum(1,keepdims=True); f/=np.linalg.norm(f,axis=1,keepdims=True); sd=np.cross(tg,f); W_=np.broadcast_to(np.asarray(width,float),len(L))[:,None]/2; q=np.radians([90,60,25,-25,-60,-90,-120,-180,120,90]); P=np.stack([L+sd*W_*np.sign(np.sin(x))*min(1,abs(np.sin(x))**.6)*1.+f*thick*np.sign(np.cos(x))*abs(np.cos(x))**.6 for x in q],1); N=np.stack([sd*np.sin(x)*.6+f*np.cos(x) for x in q],1); N/=np.linalg.norm(N,axis=2,keepdims=True)
        l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(L,axis=0),axis=1))]; U=np.stack([np.stack([np.full(len(L),x),l*uvk],-1) for x in np.sin(q)*np.mean(width)/2],1); w=s.skinw(P,None,None,only) if w is None else w; w=gaussian_filter1d(w.reshape(len(L),-1,w.shape[-1]),soft_w,axis=0,mode='nearest').mean(1,keepdims=True).repeat(P.shape[1],1).reshape(-1,w.shape[-1]) if soft_w else w; 
        if on is not None:
            # (sewn to `on` at both ends: there it goes as that does, or an arm's move pulls it off)
            q,t_,cw=s.solid[on]; _,_,ti,bb=closest(L[[0,-1]],q,t_,k=16); e=(cw[t_[ti]]*bb[...,None]).sum(1); w=s.split(P.reshape(-1,3),w).reshape(len(L),-1,len(BONES)); d0=1-ss(l,.012,.075); d1=1-ss(l[-1]-l,.012,.075); w=(w*(1-d0-d1)[:,None,None]+e[0]*d0[:,None,None]+e[1]*d1[:,None,None]).reshape(-1,len(BONES))
        s.add(name,P,grid(P,False),mat,U,w=w,n=N); return P
    def over_shoulder(s,x0,x1,y0,y1,off=.002,n=44,side=1):
        """a strap's line: up her front from (x0,y0), over her shoulder, down her back to (x1,y1)"""
        h=s.h; f=h.t[((h.fam('LeftForeArm')+h.fam('RightForeArm')+h.w('Head'))[h.t]<.3).all(1)&(np.abs(h.v[h.t][:,:,0])<.2).all(1)]; P,_,_=sample(h.v,f,400000,5); P[:,0]*=side; c=np.array([1.30,.03]); a0=np.arctan2(y0-c[0],.10); ph=np.linspace(0,1,n); out=[]
        A_=np.arctan2(P[:,1]-c[0],P[:,2]-c[1]); R_=np.hypot(P[:,1]-c[0],P[:,2]-c[1]); 
        aa=np.radians(np.linspace(-5,262,268)); aw=np.where(A_<np.radians(-95),A_+2*np.pi,A_); rr=[]
        for k,a in enumerate(aa):
            x=x0+(x1-x0)*np.clip((np.degrees(a)-20)/140,0,1); m=(np.abs(P[:,0]-x)<.006)&(np.abs(aw-a)<.05); rr.append(np.percentile(R_[m],85) if m.sum()>6 else np.nan)
        rr=np.array(rr); g=np.isfinite(rr); rr=np.interp(aa,aa[g],rr[g]); rr=np.minimum(gaussian_filter1d(rr,9),gaussian_filter1d(rr,4)+.001); yy=c[0]+rr*np.sin(aa); zz=c[1]+rr*np.cos(aa); top=int(np.argmax(yy)); i0=np.interp(y0,yy[:top],np.arange(top)); i1=top+np.interp(-y1,-yy[top:],np.arange(len(aa)-top)); q=np.linspace(i0,i1,n); a=np.interp(q,np.arange(len(aa)),aa); r=np.interp(q,np.arange(len(aa)),rr)+off; x=x0+(x1-x0)*np.clip((np.degrees(a)-20)/140,0,1); L=np.column_stack([side*x,c[0]+r*np.sin(a),c[1]+r*np.cos(a)]); L=s.clear(L[None],off,passes=2)[0]; L=even_line(L,3.6); L=s.clear(L[None],off*.6,passes=1)[0]; L=even_line(L,1.4); F=np.column_stack([0*a+side*.12,np.sin(a),np.cos(a)]); F/=np.linalg.norm(F,axis=1,keepdims=True); return L+F*(.0042*ss(np.sin(a),.35,.9))[:,None],F   # (a little off the top of her shoulder, which rises under it as she moves)
    def under(s,P,edge=.006,rows=(True,True),deep=.001):
        """her skin well under a sheet of cloth P[rows,round]: not further in from its edges than `edge` is kept"""
        h=s.h; q=P.reshape(-1,3); t=grid(P,False); d=np.zeros(P.shape[:2]); L=np.linalg.norm(np.diff(P,axis=0),axis=2); a=np.concatenate([np.zeros((1,P.shape[1])),np.cumsum(L,0)]); b=a[-1:]-a; e=np.minimum(a if rows[0] else 9,b if rows[1] else 9); i=np.where(h.on)[0]; c,_,ti,bc=closest(h.v[i],q,t,k=8); far=np.linalg.norm(h.v[i]-c,axis=1); ed=(e.ravel()[t[ti]]*bc).sum(1)
        n=normals(q,t); nn=(n[t[ti]]*bc[...,None]).sum(1); ins=((c-h.v[i])*nn).sum(1)>-deep; ok=(far<.07)&(ed>edge)&ins&((h.n[i]*nn).sum(1)>-.2); s.hide[i[ok]]=True
    # ---- her skin where it shows
    def skin(s,keep_above=None):
        h=s.h; lv=(h.v[:,1]-HO[1])/HS; t=h.t; neck=s.necked(lv); ok=h.on[t].all(1)&~neck[t].any(1)&~(h.w('Head')[t]>.5).any(1)&~s.hide[t].all(1); T=t[ok]; s.check(T); u,i=np.unique(T,return_inverse=True); w=s.split(h.v[u],h.A[u][:,s.B])
        # at a garment's edge her skin goes as the cloth does, so neither comes through the other
        low=np.zeros(len(u))
        for name,(p,t,cw) in s.solid.items():
            if name in ('dress','top','jacket','collar','shorts','bootL','bootR'): c,_,ti,b=closest(h.v[u],p,t,k=10); d=np.linalg.norm(h.v[u]-c,axis=1); k=(1-ss(d,.006,.040))[:,None]; w=w*(1-k)+(cw[t[ti]]*b[...,None]).sum(1)*k; low=np.maximum(low,1-ss(d,.010,.030))
        ao=(np.load(W/'web/body_ao.npy') if (W/'web/body_ao.npy').exists() else np.ones(len(h.v)))*shade(h.sunk); si,sw=s.top4(w); import flesh; flesh.nails(s,s.nail); op=flesh.light(s,u,i.reshape(-1,3)); s.P.part('body',h.v[u],h.n[u],i.reshape(-1,3),'skin',col=s.tint(u),si=si,sw=sw,ho=ao[u]*(.22+.78*op),low=low); s.body=(u,i.reshape(-1,3)); return u
    def necked(s,lv):
        """the part of her own neck that her head's neck stands in for: whatever is nearest to a place on that not yet lying on her"""
        from head import head
        h=s.h; H=head(h); P=np.concatenate([H['face']['p'],H['back']['p']]); Y=np.concatenate([H['face']['y'],H['back']['y']]); on=np.concatenate([H['face']['low'],H['back']['low']]); T=np.concatenate([H['face']['t'],H['back']['t']+len(H['face']['p'])]); T=T[(Y[T]>6.).all(1)]; out=lv>-8.; i=np.where((lv>-15.)&(lv<=-8.)&(np.abs(h.v[:,0])<.16)&h.on)[0]; _,_,ti,b=closest(h.v[i],P,T,k=24); out[i]=(on[T[ti]]*b).sum(1)<.985; return out
    def check(s,T):
        """nothing of her that clothes always cover may be in a file: the outfit isn't written"""
        h=s.h; c=h.v[T].mean(1); br=h.on&(h.w('Spine2','Spine1')>.5); bad=np.zeros(len(T),bool); s.meta['cover']=[]
        for sx in (-1,1):
            m=np.where(br&(np.sign(h.v[:,0])==sx)&(np.abs(h.v[:,0])>.03)&(np.abs(h.v[:,0])<.15)&(h.v[:,1]>1.2)&(h.v[:,1]<1.34))[0]; tip=h.v[m[np.argmax(h.v[m,2])]]; bad|=np.linalg.norm(c-tip,axis=1)<.032; s.meta['cover'].append([*tip.round(4).tolist(),.032])
        arm=(h.fam('LeftForeArm')+h.fam('LeftHand')+h.fam('RightForeArm')+h.fam('RightHand'))[T].max(1)>.3; bad|=(c[:,1]>.855+.30*np.maximum(np.abs(c[:,0])-.06,0))&(c[:,1]<.985)&(np.abs(c[:,0])<.17)&~arm
        if bad.any(): raise SystemExit(f'{s.name}: {bad.sum()} triangles of her that clothes cover are still in, x {np.percentile(c[bad][:,0],[0,50,100]).round(3)} y {np.percentile(c[bad][:,1],[0,50,100]).round(3)} z {np.percentile(c[bad][:,2],[0,50,100]).round(3)}: not written')
    def tint(s,u):
        """her skin's own small changes: warmer at knuckles, elbows, knees, heels and toes; paler inside"""
        h=s.h; c=np.ones((len(h.v),3)); v=h.v
        def spot(p,r,k): 
            w=np.exp(-((v-p)**2).sum(1)/(2*r*r))[:,None]*k; return w
        red=np.zeros((len(v),1))
        for sd in ('Left','Right'):
            red+=spot(h.T[sd+'ForeArm']+[0,0,-.035],.022,.7)+spot(h.T[sd+'Leg']+[0,-.01,.05],.03,.75)+spot(h.T[sd+'Foot']+[0,-.07,-.05],.03,.8)+spot(h.T[sd+'ToeBase']+[0,0,.06],.03,.8)
            for f in ('Index','Middle','Ring','Pinky','Thumb'):
                for i in (1,2,3): red+=spot(h.JH[f'{sd}Hand{f}{i}'],.006,.45)
                red+=spot(h.JT[f'{sd}Hand{f}3'],.008,.7)
        red=np.clip(red,0,1); return (c*(1-red)+red*np.array([.985,.80,.75]))[u]
    # ---- a skirt for the page's cloth
    def skirt(s,T,y0,ysew,length,flare,nu=72,nv=14,weight=.25,bend=.2,air=1.1,keep=22,slits=(),ease=.004,hang=None,out=.55,clear=None):
        """`flare`: how much cloth round it, times her hips, from the last sewn row to the hem; `slits`: [(degrees round, height it opens at)]"""
        sl=sorted((d%360,y) for d,y in slits); n=len(sl); cuts=[]
        if not n: ang=np.arange(nu)/nu*2*np.pi
        else:
            g=nu-n; a=[d for d,_ in sl]; w=[(a[(k+1)%n]-a[k])%360 or 360 for k in range(n)]; m=[int(round(g*x/360)) for x in w]; m[-1]=g-sum(m[:-1]); ang=[]; 
            for k in range(n): ang+=list(np.radians(a[k]+w[k]*np.arange(m[k]+1)/m[k])); cuts.append([len(ang)-1,sl[(k+1)%n][1]])
            ang=np.array(ang)
        yc=T.C[:,1]; U=lambda y: np.interp(-y,-yc,T.u); ns_=max(2,int(round((y0-ysew)/.03))+1); ys=list(np.linspace(y0,ysew,ns_)); drop=length/(nv-ns_); cs=set(c[0] for c in cuts); gap=np.array([u for u in range(nu) if u not in cs])
        rows=[T.at(np.full(nu,U(y)),ang,ease) for y in ys]; g=lambda P: np.linalg.norm(np.roll(P,-1,0)-P,axis=1)[gap].mean(); rnd=[g(P) for P in rows]; dr=[(ys[i]-ys[i+1]) for i in range(len(ys)-1)]; last=rows[-1]; ctr=last.mean(0)
        for j in range(1,nv-ns_+1):
            k=j/(nv-ns_); full=1+(flare-1)*(k**.8 if hang is None else hang(k)); rnd.append(rnd[ns_-1]*full); dr.append(drop); d=last-ctr; d[:,1]=0; P=ctr+d*min(full,1.+out*(full-1)); P[:,1]=last[:,1]-drop*j*.98; rows.append(P)
        at=np.stack(rows); w=s.split(at[:ns_].reshape(-1,3),s.skinw(at[:ns_],None,None,['Hips','Spine','LeftUpLeg','RightUpLeg'])); si,sw=s.top4(w); d=dict(nu=nu,nv=nv,sewn=ns_,at=np.round(at*1000,1).ravel().tolist(),round=np.round(np.array(rnd)*1000,2).tolist(),drop=np.round(np.array(dr)*1000,2).tolist(),weight=weight,bend=bend,air=air,keep=keep)
        if clear: d['clear']=clear
        if cuts: d['cuts']=[dict(u=int(c),v=int(np.clip(ns_+np.round((ysew-y)/drop),ns_,nv-1))) for c,y in cuts]
        s.meta['skirt']=d; s.meta['sew']=dict(i=si.astype(int).ravel().tolist(),w=np.round(sw,4).ravel().tolist()); return d
    # ---- a wide sleeve, cloth of its own: a ring round her upper arm, open from there down
    def sleeve(s,sd,t0,length,flare,layers,nu=26,nv=12,band=.030,weight=.05,bend=.06,air=1.8,keep=0,ease=.006,hang=None):
        """`t0`: how far down her upper arm it's sewn on; `flare`: times round her arm at its end"""
        h=s.h; A=limb(h,[sd+'Arm',sd+'ForeArm'],[sd+'Arm',sd+'ForeArm',sd+'Hand'],step=.004); ln=np.linalg.norm(h.T[sd+'ForeArm']-h.T[sd+'Arm']); ang=np.arange(nu)/nu*2*np.pi; ns_=2; u0=t0*ln; ys=[u0,u0+band]; drop=(length-band)/(nv-ns_); g=lambda P: np.linalg.norm(np.roll(P,-1,0)-P,axis=1).mean()
        rows=[A.at(np.full(nu,y),ang,ease) for y in ys]; rnd=[g(P) for P in rows]; dr=[band]; last=rows[-1]; ctr=last.mean(0); al=h.T[sd+'ForeArm']-h.T[sd+'Arm']; al/=np.linalg.norm(al); fall=al*.55+np.array([0,-1.,0])*.45; fall/=np.linalg.norm(fall)
        for j in range(1,nv-ns_+1): k=j/(nv-ns_); full=1+(flare-1)*(k**.85 if hang is None else hang(k)); rnd.append(rnd[1]*full); dr.append(drop); rows.append(ctr+(last-ctr)*min(full,1+.45*(full-1))+fall*drop*j*.97)
        at=np.stack(rows); w=s.split(at[:ns_].reshape(-1,3),s.skinw(at[:ns_],None,None,[sd+'Arm',sd+'Shoulder'])); si,sw=s.top4(w); d=dict(nu=nu,nv=nv,sewn=ns_,at=np.round(at*1000,1).ravel().tolist(),round=np.round(np.array(rnd)*1000,2).tolist(),drop=np.round(np.array(dr)*1000,2).tolist(),weight=weight,bend=bend,air=air,keep=keep)
        s.meta.setdefault('more',[]).append(dict(cloth=d,sew=dict(i=si.astype(int).ravel().tolist(),w=np.round(sw,4).ravel().tolist()),layers=layers,anchor=sd+'Arm',on='Hips|UpLeg|Spine',along=[[sd+'Arm',sd+'ForeArm',4,.050,.040],[sd+'ForeArm',sd+'Hand',4,.038,.028],[sd+'Hand',sd+'HandMiddle1',2,.030,.030]])); return rows[0]
    # ---- cloth cut straight out of her own shape: where phi is above nothing, its edge exactly there
    def shell(s,name,phi,off,mat,smooth=8,uv=None,bump=None,rim=.004,only=None,hide=True,edge=.012,soft=None,over=None):
        """a fitted piece `off` metres off her, wherever `phi` (a number for every place on her) is above 0"""
        from fit import lap
        h=s.h; on=phi>-.05; v=h.v0.copy(); L=lap(len(v),h.q)     # (cloth goes straight over the hollows round her collarbones)
        for _ in range(smooth): v=v+(L@v-v)*.5*h.on[:,None]
        if soft is not None:
            for _ in range(60): v=v+(L@v-v)*.6*soft[:,None]
        o=np.broadcast_to(np.asarray(off,float),len(v)); n=normals(v,h.t); q=v+n*o[:,None]; c,cn,_,_=closest(q,h.v,h.t,h.n); d=((q-c)*cn).sum(1); q=q+cn*np.maximum(o*.8-d,0)[:,None]
        if bump is not None: q=q+n*bump(v)[:,None]
        for _ in range(2): q=q+(L@q-q)*.4*h.on[:,None]
        # (smoothed, it's drawn in where her triangles are big and she's round, at her hips: out again, or she comes through it there)
        c,cn,_,_=closest(q,h.v,h.t,h.n); d=((q-c)*cn).sum(1); q=q+cn*np.maximum(o*.75-d,0)[:,None]; n=normals(q,h.t)
        if over is not None: q,n=over(q,n)
        T=h.t[h.on[h.t].all(1)]; P,N_,A_,I,E=clip(T,phi,[q,n,h.A[:,s.B]]); N_/=np.linalg.norm(N_,axis=1,keepdims=True)
        # its edge turned in
        if len(E):
            e0=E[:,0]; e1=E[:,1]; m=len(P); ed=np.unique(E); idx=-np.ones(m,int); idx[ed]=np.arange(len(ed)); P2=P[ed]-N_[ed]*rim; P=np.concatenate([P,P[ed],P2]); N_=np.concatenate([N_,N_[ed]*.3,-N_[ed]]); A_=np.concatenate([A_,A_[ed],A_[ed]]); a,b=m+idx[e0],m+idx[e1]; a2,b2=a+len(ed),b+len(ed); I=np.concatenate([I,np.column_stack([a,a2,b]),np.column_stack([b,a2,b2])])
        U_=uv(P) if uv is not None else np.column_stack([np.arctan2(P[:,0],P[:,2]-.03)*.13,P[:,1]])
        if only is not None: k=np.array([any(x==y or (y.endswith('*') and x.startswith(y[:-1])) for y in only) for x in BASE]); A_=A_*k; A_/=np.maximum(A_.sum(1,keepdims=True),1e-9)
        s.add(name,P,I,mat,U_,w=A_,n=N_)
        if hide: s.hide|=phi>edge
        return P,N_,E
    def shapes(s,parts=('Hips','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','Spine','Spine1','Spine2'),na=24,dy=.015,pad=.002,also={},key='shapes',keep=.38):
        """her own shape for the cloth to lie on"""
        h=s.h; P,i,b=sample(h.v,h.t[h.on[h.t].all(1)],500000,9); A=(h.A[h.t[h.on[h.t].all(1)][i]]*b[...,None]).sum(1); out=[]
        for k in parts:
            w=A[:,h.nm.index(k)]; 
            if k=='Hips': w=w+A[:,h.nm.index('Spine')]*.6
            for x in also.get(k,()): w=w+A[:,h.nm.index(x)]
            m=w>keep; q=P[m]-h.T[k]; y0,y1=q[:,1].min(),q[:,1].max(); n=int((y1-y0)/dy)+2; cx=np.zeros(n); cz=np.zeros(n); R=np.zeros((n,na)); 
            for j in range(n):
                g=q[np.abs(q[:,1]-(y0+j*dy))<dy*.75]; 
                if len(g)<30: R[j]=np.nan; continue
                cx[j]=(g[:,0].min()+g[:,0].max())/2; cz[j]=(g[:,2].min()+g[:,2].max())/2; a=np.arctan2(g[:,0]-cx[j],g[:,2]-cz[j]); ai=(((a+np.pi)/(2*np.pi)*na)).astype(int)%na; r=np.hypot(g[:,0]-cx[j],g[:,2]-cz[j]); rr=np.full(na,np.nan)
                for c in range(na):
                    e=r[ai==c]
                    if len(e): rr[c]=np.percentile(e,90)
                bad=np.isnan(rr); 
                if bad.all(): R[j]=np.nan; continue
                x=np.arange(na); rr[bad]=np.interp(x[bad],np.concatenate([x[~bad]-na,x[~bad],x[~bad]+na]),np.tile(rr[~bad],3)); R[j]=rr
            ok=~np.isnan(R[:,0]); j_=np.arange(n)
            for c in range(na): R[:,c]=np.interp(j_,j_[ok],R[ok,c])
            cx=np.interp(j_,j_[ok],cx[ok]); cz=np.interp(j_,j_[ok],cz[ok]); R=gaussian_filter(R,(.7,.7),mode=('nearest','wrap'))+pad+(.004 if k.startswith('Spine') else 0)
            out.append(dict(bone=k,y0=round(float(y0),4),dy=dy,n=n,a=na,cx=np.round(cx*1000,1).tolist(),cz=np.round(cz*1000,1).tolist(),r=np.round(R*1000,1).ravel().tolist()))
        s.meta[key]=out; return out
    def curls(s):
        """the way each finger joint bends towards her palm"""
        h=s.h; out={}
        for sd in ('Left','Right'):
            H=lambda n: np.array(h.JH[sd+'Hand'+n]); T_=lambda n: np.array(h.JT[sd+'Hand'+n]); wr=np.array(h.JH[sd+'Hand']); ac=H('Index1')-H('Pinky1'); al=H('Middle1')-wr; nr=np.cross(ac,al); nr/=np.linalg.norm(nr); pal=H('Thumb3')-(H('Index1')+H('Middle1'))/2
            if nr@pal<0: nr=-nr
            for f in ('Thumb','Index','Middle','Ring','Pinky'):
                for i in (1,2,3):
                    b=f'{f}{i}'; d=T_(b)-H(b); d/=np.linalg.norm(d); to=nr if f!='Thumb' else -(ac/np.linalg.norm(ac))*.8+nr*.4; ax=np.cross(d,to); ax/=np.linalg.norm(ax); out[f'{sd}Hand{b}']=ax.round(4).tolist()
        return out
    def save(s):
        s.meta['curls']=s.curls()
        s.P.extra=dict(name=s.name,bones=BONES,rest={b:(s.h.T[b] if b in s.h.T else s.h.JH[b]).tolist() if b in BASE else s.h.T[OF[b]].tolist() for b in BONES},parent={b:p for b,p in PAR.items()},HS=HS,HO=HO.tolist(),**s.meta); s.P.save(str(W/'web'/s.name)); print(s.name,{k:x['idx']['n']//3 for k,x in s.P.parts.items()},'sum',sum(x['idx']['n']//3 for x in s.P.parts.values()))
def clip(T,phi,attrs):
    """triangles cut where phi crosses nothing; what comes back: each attribute at the kept corners, the triangles, the cut's edges"""
    f=phi[T]; ins=f>0; k=ins.sum(1); keep=T[k==3]; new={}; pts=[]; tri_=[]; cut=[]; n=len(phi)
    def mid(a,b):
        key=(min(a,b),max(a,b))
        if key not in new: t=phi[key[0]]/(phi[key[0]]-phi[key[1]]); new[key]=n+len(pts); pts.append((key[0],key[1],t))
        return new[key]
    for q,i in zip(T[(k==1)|(k==2)],ins[(k==1)|(k==2)]):
        q=[int(x) for x in q]; i=list(i)
        if sum(i)==1: j=i.index(True); a,b,c=q[j],q[(j+1)%3],q[(j+2)%3]; x,y=mid(a,b),mid(a,c); tri_.append((a,x,y)); cut.append((x,y))
        else: j=i.index(False); a,b,c=q[j],q[(j+1)%3],q[(j+2)%3]; x,y=mid(a,b),mid(a,c); tri_+=[(x,b,c),(x,c,y)]; cut.append((y,x))
    al=np.concatenate([keep,np.array(tri_,int).reshape(-1,3)]); p=np.array(pts).reshape(-1,3); a_,b_,t_=p[:,0].astype(int),p[:,1].astype(int),p[:,2:]
    full=[np.concatenate([x,x[a_]*(1-t_)+x[b_]*t_]) for x in attrs]; u,i=np.unique(al,return_inverse=True); m=-np.ones(n+len(p),int); m[u]=np.arange(len(u)); E=m[np.array(cut,int).reshape(-1,2)]; return *[x[u] for x in full],i.reshape(-1,3),E
def chainup(E):
    """a cut's edges put end to end: lists of corners"""
    nx={int(a):int(b) for a,b in E}; out=[]; left=set(nx)
    heads=[a for a in nx if a not in set(nx.values())]
    while left:
        a=heads.pop() if heads else next(iter(left)); c=[a]; 
        while a in left: left.discard(a); a=nx[a]; c.append(a)
        out.append(c)
    return out
PAR={'Hips':None,'Spine':'Hips','Spine1':'Spine','Spine2':'Spine1','Neck':'Spine2','Head':'Neck'}
for _s in ('Left','Right'):
    PAR.update({_s+'Shoulder':'Spine2',_s+'Arm':_s+'Shoulder',_s+'ForeArm':_s+'Arm',_s+'Hand':_s+'ForeArm',_s+'UpLeg':'Hips',_s+'Leg':_s+'UpLeg',_s+'Foot':_s+'Leg',_s+'ToeBase':_s+'Foot'})
    for _f in ('Thumb','Index','Middle','Ring','Pinky'):
        for _i in (1,2,3): PAR[f'{_s}Hand{_f}{_i}']=f'{_s}Hand' if _i==1 else f'{_s}Hand{_f}{_i-1}'
OF={sd+a:sd+b for sd in ('Left','Right') for a,b in (('ArmTop','Arm'),('ArmRoll','Arm'),('ForeArmRoll','ForeArm'),('ForeArmTip','ForeArm'),('UpLegTop','UpLeg'),('UpLegRoll','UpLeg'))}
for _b,_o in OF.items(): PAR[_b]=_o if 'Fore' in _b else PAR[_o]
