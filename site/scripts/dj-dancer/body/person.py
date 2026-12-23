"""Herself: her head on her neck, eyes, lashes, teeth and hair, in her own metres, each part told which bones move it."""
from wear import *
from head import *
from sklearn.cluster import KMeans
KEEP=['blinkL','blinkR','smile','soft','cheek','browUp','open','lookD']
def hairbones(p,info_az=None): pass
def build(hair=str(W/'web/hair')):
    h=Her(); w=Wear(h,'person'); H=head(h.v,h.t,h.n); m,A=read(HW/'head.json',HW/'head.bin'); R=lambda q,k: A(q).reshape(-1,k).astype(float); nb=len(BASE)
    def neckw(p):
        """her head moves her down to her jaw; her neck between; the seam goes as her body goes"""
        y=(p[:,1]-HO[1])/HS; b=w.skinw(p); hd=np.zeros((len(p),nb)); hd[:,BONES.index('Head')]=1; nk=np.zeros((len(p),nb)); nk[:,BONES.index('Neck')]=1; jaw=ss(p[:,2],-.02,.055); k=ss(y,-8.2-1.2*jaw,-3.6-3.2*jaw)[:,None]; low=ss(-y,8.6,11.4)[:,None]; q=hd*k+nk*(1-k); return q*(1-low)+b*low
    for k in ('face','back'):
        x=H[k]; u,i=np.unique(x['t'],return_inverse=True); p=x['p'][u]; mo={}
        for mn in KEEP:
            if mn in x['morph']: mo['m_'+mn]=x['morph'][mn][u]; mo['n_'+mn]=x['mn'][mn][u]
        _,_,ci,cb=closest(p,h.v,h.t,k=12); bo=(np.load(W/'web/body_ao.npy')[h.t[ci]]*cb).sum(1); hb=x['ho'][u]*(1-x['seam'][u])+x['seam'][u]*bo; w.add(k,p,i.reshape(-1,3),k,x['uv'][u],w=neckw(p),n=x['n'][u],seam=x['seam'][u],ho=hb,**mo)
    hw=lambda n: np.tile(np.eye(nb)[BONES.index('Head')],(n,1))
    for k in ('lash','occ','tear','teeth'):
        x=m[k]; p=R(x['pos'],3)*HS+HO; I=A(x['idx']).reshape(-1,3); mo={}
        for mn,d in x['morph'].items():
            if mn in KEEP: mo['m_'+mn]=R(d['p'],3)*HS; mo['n_'+mn]=R(d['n'],3)
        w.add(k,p,I,k,R(x['uv'],2),w=hw(len(p)),n=R(x['nor'],3),col=R(x['col'],3) if 'col' in x else None,**mo)
    E=m['eye']; w.meta['eye']=dict(L=(np.array(E['L'])*HS+HO).tolist(),R=(np.array(E['R'])*HS+HO).tolist(),r=E['r']*HS)
    # her hair: from her shoulders down each lock hangs from a chain of its own, moved by springs on the page
    hm,B=read(hair+'.json',hair+'.bin'); hp=B(hm['position']).reshape(-1,3)*HS+HO; hn=B(hm['normal']).reshape(-1,3); ht=B(hm['tangent']).reshape(-1,3); hu=B(hm['uv']).reshape(-1,2); hi=B(hm['info']).reshape(-1,4); I=B(hm['idx']).reshape(-1,3)
    ch,hwt=chains(h,hp,hi,I); ch['off']=off_her(h,ch); ch['on']=w.shapes(('Spine2','Spine1'),36,.012,.001,dict(Spine2=('LeftShoulder','RightShoulder','Neck'),Spine1=('Spine',)),'hairon',.5); del w.meta['hairon']; near(h,ch); w.meta['hair']=ch; names=BONES+[b['name'] for c in ch['chains'] for b in c]; si=np.argsort(-hwt,1)[:,:4]; sw=np.take_along_axis(hwt,si,1); sw/=sw.sum(1,keepdims=True); w.P.part('hair',hp,hn,I,'hair',uv=hu,si=si.astype(np.float32),sw=sw.astype(np.float32),htan=ht,info=hi); w.meta['hairBones']=names[len(BONES):]
    w.meta['tone']=TONE.tolist(); w.save()
def near(h,ch):
    """how close each lock may come to her: as close as it lies at rest, a centimetre and a half at most"""
    def depth(p):
        best=-9.
        for s in ch['on']:
            q=p-h.T[s['bone']]; t=(q[1]-s['y0'])/s['dy']
            if t<0 or t>s['n']-1: continue
            k=min(s['n']-2,int(t)); f=t-k; cx,cz=[(np.array(s[c])[k]*(1-f)+np.array(s[c])[k+1]*f)/1000 for c in ('cx','cz')]; d=np.hypot(q[0]-cx,q[2]-cz); a=(np.arctan2(q[0]-cx,q[2]-cz)+np.pi)/(2*np.pi)*s['a']-.5; a0=int(np.floor(a))%s['a']; g=a-np.floor(a); R=np.array(s['r']).reshape(s['n'],s['a']); r=((R[k,a0]*(1-g)+R[k,(a0+1)%s['a']]*g)*(1-f)+(R[k+1,a0]*(1-g)+R[k+1,(a0+1)%s['a']]*g)*f)/1000; best=max(best,r-d)
        return best
    out=[]
    for c in ch['chains']:
        for b in c: d=depth(np.add(b['at'],b['tail'])); b['near']=round(float(np.clip(-d-.0005,.001,.016)),4); out.append(b['near'])
    print('locks lie',np.percentile(out,[0,25,50,75,100]).round(3),'off her')
def off_her(h,ch):
    """the round shapes her hair is kept off, each as big as leaves the hair where it lies at rest"""
    T=h.T; C=dict(head=('Head',[0,.095,-.012],None,.098),neck=('Neck',[0,-.01,0],[0,.07,.02],.052))
    for s_,sg in (('Left',1),('Right',-1)):
        k=s_[0].lower(); a=T[s_+'Arm']-T[s_+'Shoulder']; C[k+'shoulder']=(s_+'Shoulder',[sg*.01,-.03,.004],(a*.95+[0,-.012,0]).tolist(),.050); b=T[s_+'ForeArm']-T[s_+'Arm']; C[k+'arm']=(s_+'Arm',[0,0,0],(b*.6).tolist(),.046); 
    pts=np.array([[np.add(b['at'],b['tail'])] for c in ch['chains'] for b in c]).reshape(-1,3); out={}
    for k,(bone,a,b,r) in C.items():
        A_=T[bone]+np.array(a); d=np.linalg.norm(pts-A_,axis=1) if b is None else None
        if b is not None: B_=T[bone]+np.array(b); u=B_-A_; t=np.clip(((pts-A_)@u)/(u@u),0,1); d=np.linalg.norm(pts-A_-t[:,None]*u,axis=1)
        r2=min(r,float(d.min())-.007); print(k,r,'→',round(r2,3))
        if r2>.018: out[k]=dict(bone=bone,a=[round(float(x),4) for x in a],r=round(r2,4),**({} if b is None else dict(b=[round(float(x),4) for x in b])))
    return out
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
    q=np.column_stack([np.cos(az),np.sin(az)])*.09; X=np.column_stack([q,c[:,[0,2]]*.6])[long]; km=KMeans(K,n_init=6,random_state=2).fit(X); cen=km.cluster_centers_; al=np.column_stack([q,c[:,[0,2]]*.6]); D=np.linalg.norm(al[:,None]-cen[None],axis=2); near2=np.argsort(D,1)[:,:2]; d2=np.take_along_axis(D,near2,1); k2=np.clip(.5+(d2[:,1]-d2[:,0])/(d2.sum(1)+1e-9)*1.6,.5,1.)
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
