"""Herself: her head on her neck, eyes, lashes, teeth and hair, in her own metres, each part told which bones move it."""
from wear import *
from head import *
from sklearn.cluster import KMeans
KEEP=['blinkL','blinkR','smile','soft','cheek','browUp','open','lookD']
def hairbones(p,info_az=None): pass
def build(hair=str(W/'web/hair')):
    h=Her(); w=Wear(h,'person'); H=head(h); m,A=read(HW/'head.json',HW/'head.bin'); R=lambda q,k: A(q).reshape(-1,k).astype(float); nb=len(BASE)
    def neckw(p):
        """her head moves her down to her jaw; her neck between; the seam goes as her body goes"""
        y=(p[:,1]-HO[1])/HS; b=w.skinw(p); hd=np.zeros((len(p),nb)); hd[:,BONES.index('Head')]=1; nk=np.zeros((len(p),nb)); nk[:,BONES.index('Neck')]=1; jaw=ss(p[:,2],-.02,.055); k=ss(y,-8.2-1.2*jaw,-3.6-3.2*jaw)[:,None]; low=ss(-y,8.6,11.4)[:,None]; q=hd*k+nk*(1-k); return q*(1-low)+b*low
    for k in ('face','back'):
        x=H[k]; u,i=np.unique(x['t'],return_inverse=True); p=x['p'][u]; mo={}
        for mn in KEEP:
            if mn in x['morph']: mo['m_'+mn]=x['morph'][mn][u]; mo['n_'+mn]=x['mn'][mn][u]
        _,_,ci,cb=closest(p,h.v,h.t,k=12); bo=((np.load(W/'web/body_ao.npy')*shade(h.sunk))[h.t[ci]]*cb).sum(1); low=ss(x['y'][u],8.8,11.8); hb=x['ho'][u]*(1-low)+low*bo; w.add(k,p,i.reshape(-1,3),k,x['uv'][u],w=neckw(p),n=x['n'][u],seam=x['seam'][u],ho=hb,**mo)
    hw=lambda n: np.tile(np.eye(nb)[BONES.index('Head')],(n,1))
    for k in ('lash','occ','tear','teeth'):
        x=m[k]; p=R(x['pos'],3)*HS+HO; I=A(x['idx']).reshape(-1,3); mo={}
        for mn,d in x['morph'].items():
            if mn in KEEP: mo['m_'+mn]=R(d['p'],3)*HS; mo['n_'+mn]=R(d['n'],3)
        w.add(k,p,I,k,R(x['uv'],2),w=hw(len(p)),n=R(x['nor'],3),col=R(x['col'],3) if 'col' in x else None,**mo)
    E=m['eye']; w.meta['eye']=dict(L=(np.array(E['L'])*HS+HO).tolist(),R=(np.array(E['R'])*HS+HO).tolist(),r=E['r']*HS)
    # her hair: from her shoulders down each lock hangs from a chain of its own, moved by springs on the page
    hm,B=read(hair+'.json',hair+'.bin'); hp=B(hm['position']).reshape(-1,3)*HS+HO; hn=B(hm['normal']).reshape(-1,3); ht=B(hm['tangent']).reshape(-1,3); hu=B(hm['uv']).reshape(-1,2); hi=B(hm['info']).reshape(-1,4); I=B(hm['idx']).reshape(-1,3)
    ch,hwt=chains(h,hp,hi,I); ch['off']=off_her(h,ch); ch['on'],far=field(h); near(ch,far); w.meta['hair']=ch; names=BONES+[b['name'] for c in ch['chains'] for b in c]; si=np.argsort(-hwt,1)[:,:4]; sw=np.take_along_axis(hwt,si,1); sw/=sw.sum(1,keepdims=True); w.P.part('hair',hp,hn,I,'hair',uv=hu,si=si.astype(np.float32),sw=sw.astype(np.float32),htan=ht,info=hi); w.meta['hairBones']=names[len(BONES):]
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
    """locks gathered into chains by where they hang round her: each chain a line down the middle of its locks"""
    # which verts belong to one card: joined by triangles
    from scipy.sparse.csgraph import connected_components
    from scipy.sparse import coo_matrix
    n=len(p); g=coo_matrix((np.ones(len(I)*2),(np.r_[I[:,0],I[:,1]],np.r_[I[:,1],I[:,2]])),(n,n)); nc,lb=connected_components(g,directed=False); y=(p[:,1]-HO[1])/HS; s=info[:,1]
    # each card's place where it leaves her head, and how low it goes
    top=-4.5; c=np.zeros((nc,3)); lo=np.full(nc,99.); cnt=np.zeros(nc)
    near=np.exp(-((y+7)/3.)**2)+1e-6; [np.add.at(c[:,k],lb,p[:,k]*near) for k in range(3)]; np.add.at(cnt,lb,near); c/=cnt[:,None]; np.minimum.at(lo,lb,y); long=lo<-9; az=np.arctan2(c[:,0]-HO[0],c[:,2]-HO[2]+.006); r=np.hypot(c[:,0]-HO[0],c[:,2]-HO[2]+.006)
    # (and where it lies further down: a chain is all on her chest or all down her back, or it would hang through her shoulder)
    dn=np.zeros((nc,3)); cd=np.zeros(nc); far=np.exp(-((y+17)/2.5)**2)+1e-9; [np.add.at(dn[:,k],lb,p[:,k]*far) for k in range(3)]; np.add.at(cd,lb,far); dn/=cd[:,None]
    q=np.column_stack([np.cos(az),np.sin(az)])*.05; feat=np.column_stack([q,c[:,[0,2]]*.6,dn[:,[0,2]]*[1.,1.5]]); X=feat[long]; km=KMeans(K,n_init=6,random_state=2).fit(X); cen=km.cluster_centers_; D=np.linalg.norm(feat[:,None]-cen[None],axis=2); near2=np.argsort(D,1)[:,:2]; d2=np.take_along_axis(D,near2,1); k2=np.clip(.5+(d2[:,1]-d2[:,0])/(d2.sum(1)+1e-9)*1.6,.5,1.)
    out=[]; W0=np.zeros((n,len(BONES)+K*J)); own=near2[:,0]; Ys=[]
    for k in range(K):
        v=np.where(long[lb]&(own[lb]==k))[0]; low=np.percentile(y[v],3); ys=np.linspace(top,low,J+1); pts=[]
        for t in ys: g_=np.exp(-((y[v]-t)/1.6)**2)+1e-9; pts.append((p[v]*g_[:,None]).sum(0)/g_.sum())
        pts=np.array(pts); pts[:,1]=HO[1]+ys*HS; Ys.append(ys); out.append([dict(name=f'Hair{k}_{j}',at=pts[j].round(5).tolist(),tail=(pts[j+1]-pts[j]).round(5).tolist()) for j in range(J)])
    hd=BONES.index('Head'); ci=own[lb]; cj=near2[lb,1]; kk=k2[lb]
    for k in range(K):
        for which,kw in ((ci,kk),(cj,1-kk)):
            v=np.where(which==k)[0]; 
            if not len(v): continue
            ys=Ys[k]; t=np.clip((ys[0]-y[v])/(ys[0]-ys[-1])*J,-1.2,J-.5001); a=t-.5; j=np.floor(a).astype(int); f=a-j; f=f*f*(3-2*f)
            for dj,wt in ((0,1-f),(1,f)):
                q=j+dj; m_=q<0; np.add.at(W0,(v[m_],np.full(m_.sum(),hd)),(wt*kw[v])[m_]); m_=~m_; np.add.at(W0,(v[m_],len(BONES)+k*J+np.clip(q[m_],0,J-1)),(wt*kw[v])[m_])
    sh=~long[lb]; W0[sh]=0; W0[sh,hd]=1
    return dict(chains=out),W0
if __name__=='__main__': build()
