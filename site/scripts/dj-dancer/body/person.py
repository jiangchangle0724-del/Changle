"""Herself: her head on her neck, eyes, lashes, teeth and hair, in her own metres, each part told which bones move it."""
from wear import *
from head import *
KEEP=['blinkL','blinkR','smile','soft','cheek','browUp','open','lookD']
import os
FILM=bool(os.environ.get('FILM'))     # (for her films: every expression her head has, and a name of its own: make.sh film)
if FILM: KEEP=KEEP+['squint','squintL','squintR','browOutL','browOutR','browDown','upper','lower','stretch','pucker','funnel','rollLow','smileL','smileR','lookU','close']
def hairbones(p,info_az=None): pass
def build(hair=str(W/'web/hair')):
    h=Her(); w=Wear(h,'film' if FILM else 'person'); H=head(h); m,A=read(HW/'head.json',HW/'head.bin'); R=lambda q,k: A(q).reshape(-1,k).astype(float); nb=len(BASE)
    def neckw(p,low):
        """her head moves her down to her jaw; her neck between; what lies on her body goes as her body goes"""
        y=(p[:,1]-HO[1])/HS; b=w.skinw(p); hd=np.zeros((len(p),nb)); hd[:,BONES.index('Head')]=1; nk=np.zeros((len(p),nb)); nk[:,BONES.index('Neck')]=1; jaw=ss(p[:,2],-.02,.055); k=ss(y,-8.2-3.7*jaw,-3.6-5.7*jaw)[:,None]; low=ss(low,.05,.92)[:,None]; q=hd*k+nk*(1-k); return q*(1-low)+b*low
    # how open her neck and shoulders are to the light, with her head over them (the same as every outfit's skin there: flesh.py)
    import flesh; lv=(h.v[:,1]-HO[1])/HS; f=h.t[h.on[h.t].all(1)&~w.necked(lv)[h.t].any(1)&~(h.w('Head')[h.t]>.5).any(1)]; bu,bi=np.unique(f,return_inverse=True); op=np.ones(len(h.v)); op[bu]=flesh.light(w,bu,bi.reshape(-1,3)); open_=np.load(W/'web/body_ao.npy')*shade(h.sunk)*(.22+.78*op)
    for k in ('face','back'):
        x=H[k]; u,i=np.unique(x['t'],return_inverse=True); p=x['p'][u]; mo={}
        for mn in KEEP:
            if mn in x['morph']: mo['m_'+mn]=x['morph'][mn][u]; mo['n_'+mn]=x['mn'][mn][u]
        _,_,ci,cb=closest(p,h.v,f,k=12); bo=(open_[f[ci]]*cb).sum(1); low=ss(x['low'][u],.15,.85); hb=x['ho'][u]*(1-low)+low*bo; w.add(k,p,i.reshape(-1,3),k,x['uv'][u],w=neckw(p,x['low'][u]),n=x['n'][u],seam=x['seam'][u],ho=hb,**mo)
    hw=lambda n: np.tile(np.eye(nb)[BONES.index('Head')],(n,1))
    for k in ('lash','occ','tear','teeth'):
        x=m[k]; p=R(x['pos'],3)*HS+HO; I=A(x['idx']).reshape(-1,3); mo={}
        for mn,d in x['morph'].items():
            if mn in KEEP: mo['m_'+mn]=R(d['p'],3)*HS; mo['n_'+mn]=R(d['n'],3)
        w.add(k,p,I,k,R(x['uv'],2),w=hw(len(p)),n=R(x['nor'],3),col=R(x['col'],3) if 'col' in x else None,**mo)
    E=m['eye']; w.meta['eye']=dict(L=(np.array(E['L'])*HS+HO).tolist(),R=(np.array(E['R'])*HS+HO).tolist(),r=E['r']*HS)
    # her hair: from her shoulders down each lock hangs from a chain of its own, moved by springs on the page
    hm,B=read(hair+'.json',hair+'.bin'); hp=B(hm['position']).reshape(-1,3)*HS+HO; hn=B(hm['normal']).reshape(-1,3); ht=B(hm['tangent']).reshape(-1,3); hu=B(hm['uv']).reshape(-1,2); hi=B(hm['info']).reshape(-1,4); I=B(hm['idx']).reshape(-1,3)
    ch,hwt=chains(h,hp,hi,I); ch['off']=off_her(h,ch); ch['on'],far=field(h); near(ch,far); w.meta['hair']=ch; names=BONES+[b['name'] for c in ch['chains'] for b in c]; si=np.argsort(-hwt,1)[:,:4]; sw=np.take_along_axis(hwt,si,1); sw/=sw.sum(1,keepdims=True); 
    # (in two parts: the page draws the outer one's soft edges over it a second time, and what's under it once)
    for nm,J in (('under',I[:hm['inner']]),('hair',I[hm['inner']:])): u,i=np.unique(J,return_inverse=True); w.P.part(nm,hp[u],hn[u],i.reshape(-1,3),'hair',uv=hu[u],si=si[u].astype(np.float32),sw=sw[u].astype(np.float32),htan=ht[u],info=hi[u])
    w.meta['hairBones']=names[len(BONES):]
    w.meta['tone']=TONE.tolist(); w.save()
def field(h,step=.014,lo=(-.21,1.215,-.147),n=(31,21,26),pad=.004):
    """her chest, back, shoulders and the foot of her neck as hair feels them: how far from her skin (and what she wears) every place round them is, less than nothing inside her"""
    import base64; from scipy.ndimage import map_coordinates
    arm=sum(h.w(s_+x) for s_ in ('Left','Right') for x in ('Arm','ForeArm','Hand'))+h.fam('LeftHand')+h.fam('RightHand'); hd=h.w('Head'); f=h.t[(h.on&(arm<.55)&(hd<.6)&(h.v[:,1]>1.14))[h.t].all(1)]; g=np.stack(np.meshgrid(*[lo[i]+np.arange(n[i])*step for i in range(3)],indexing='ij'),-1).reshape(-1,3)
    c,nn,_,_=closest(g,h.v,f,h.n,k=24); d=g-c; r=np.linalg.norm(d,axis=1)*np.where((d*nn).sum(1)<0,-1,1)-pad; D=np.clip(np.round(r*1000),-60,60); q=D.reshape(n)
    return dict(bone='Spine2',lo=[round(float(lo[i]-h.T['Spine2'][i]),4) for i in range(3)],step=step,n=list(n),mm=base64.b64encode((D+64).astype(np.uint8).tobytes()).decode()),lambda p: map_coordinates(q,((np.asarray(p)-lo)/step).T,order=1,mode='nearest')/1000
def near(ch,far):
    """how near her each joint of a lock may come: as near as it lies at rest, a centimetre and a half at most"""
    J=[b for c in ch['chains'] for b in c]; d=far(np.array([np.add(b['at'],b['tail']) for b in J])); 
    for b,x in zip(J,d): b['near']=round(float(min(x-.0005,.015)),4)
    print('locks lie',np.percentile(d,[0,25,50,75,100]).round(3),'off her')
def off_her(h,ch):
    """the round shapes her hair is kept off, as big as she is there (springs.ts lets a lock lie as near as it lay at rest)"""
    T=h.T; C=dict(head=('Head',[0,.095,-.012],None,.098),neck=('Neck',[0,-.01,0],[0,.07,.02],.046))
    for s_,sg in (('Left',1),('Right',-1)):
        k=s_[0].lower(); a=T[s_+'Arm']-T[s_+'Shoulder']; C[k+'shoulder']=(s_+'Shoulder',[sg*.012,-.022,-.004],(a*.98+[0,.004,0]).tolist(),.046); b=T[s_+'ForeArm']-T[s_+'Arm']; C[k+'arm']=(s_+'Arm',[0,0,0],(b*.62).tolist(),.048)
    return {k:dict(bone=bone,a=[round(float(x),4) for x in a],r=r,**({} if b is None else dict(b=[round(float(x),4) for x in b]))) for k,(bone,a,b,r) in C.items()}
TONE=np.array([.70,.465,.38])
def chains(h,p,info,I,K=16,J=6):
    """a chain for each big lock: a line down the middle of its hairs, six joints of it"""
    # which verts belong to one card: joined by triangles
    from scipy.sparse.csgraph import connected_components
    from scipy.sparse import coo_matrix
    n=len(p); g=coo_matrix((np.ones(len(I)*2),(np.r_[I[:,0],I[:,1]],np.r_[I[:,1],I[:,2]])),(n,n)); nc,lb=connected_components(g,directed=False); y=(p[:,1]-HO[1])/HS; s=info[:,1]
    # each card's place where it leaves her head, and how low it goes
    top=-4.5; c=np.zeros((nc,3)); lo=np.full(nc,99.); cnt=np.zeros(nc)
    near=np.exp(-((y+7)/3.)**2)+1e-6; [np.add.at(c[:,k],lb,p[:,k]*near) for k in range(3)]; np.add.at(cnt,lb,near); c/=cnt[:,None]; np.minimum.at(lo,lb,y); long=lo<-9; az=np.arctan2(c[:,0]-HO[0],c[:,2]-HO[2]+.006); r=np.hypot(c[:,0]-HO[0],c[:,2]-HO[2]+.006)
    # which of the big locks it waves with (hair/grow.py `curl`): that lock's chain swings it, whole (what ends above her shoulders stays with her head)
    own=np.zeros(nc,int); own[lb]=np.load(W/'web/hair_lock.npy')
    out=[]; W0=np.zeros((n,len(BONES)+K*J)); Ys=[]
    for k in range(K):
        v=np.where(long[lb]&(own[lb]==k))[0]; low=np.percentile(y[v],3); ys=np.linspace(top,low,J+1); pts=[]
        for t in ys: g_=np.exp(-((y[v]-t)/1.6)**2)+1e-9; pts.append((p[v]*g_[:,None]).sum(0)/g_.sum())
        pts=np.array(pts); pts[:,1]=HO[1]+ys*HS; Ys.append(ys); out.append([dict(name=f'Hair{k}_{j}',at=pts[j].round(5).tolist(),tail=(pts[j+1]-pts[j]).round(5).tolist()) for j in range(J)])
    hd=BONES.index('Head'); ci=own[lb]
    for k in range(K):
        v=np.where(ci==k)[0]; ys=Ys[k]; t=np.clip((ys[0]-y[v])/(ys[0]-ys[-1])*J,-1.2,J-.5001); a=t-.5; j=np.floor(a).astype(int); f=a-j; f=f*f*(3-2*f)
        for dj,wt in ((0,1-f),(1,f)):
            q=j+dj; m_=q<0; np.add.at(W0,(v[m_],np.full(m_.sum(),hd)),wt[m_]); m_=~m_; np.add.at(W0,(v[m_],len(BONES)+k*J+np.clip(q[m_],0,J-1)),wt[m_])
    sh=~long[lb]; W0[sh]=0; W0[sh,hd]=1
    return dict(chains=out),W0
if __name__=='__main__': build()
