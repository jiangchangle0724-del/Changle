"""Her eyeballs: both the same size, each where the photo has its iris (she looks into the lens, so an iris's
middle, the ball's middle and the lens are on one line); the lids then laid on them, softer sockets, an even
forehead; and a blink that shuts."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import *; import loops, cv2, pickle
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
import scipy.sparse as sp
d=ict(); b=d['v'].astype(float); v=np.load(R/('v4.npy' if (R/'v4.npy').exists() else 'v5.npy')); K=pickle.load(open(R/'cams.pkl','rb')); C=[Cam(x['R'],x['T'],x['f'],x['c']) for x in K['views']]
L=np.load(R/'pts.npz')['front']; f=d['f']; t,ft,src=tris(d['f'],d['ft'])
n=len(b); q=f[:14034]; e=np.concatenate([np.column_stack([q[:,i],q[:,(i+1)%4]]) for i in range(4)]); e=e[(e>=0).all(1)]
# (the seams between parts: the same places, joined)
A=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n)).tocsr(); A=((A+A.T)>0).astype(float)
pr=cKDTree(b[:14062]).query_pairs(1e-4,output_type='ndarray'); J=sp.coo_matrix((np.ones(len(pr)),(pr[:,0],pr[:,1])),(n,n)).tocsr(); J=J+J.T+sp.eye(n); A=((J@A@J)>0).astype(float).tolil(); A.setdiag(0); A=A.tocsr(); deg=np.maximum(np.asarray(A.sum(1)).ravel(),1); M=sp.diags(1/deg)@A
def smooth(a,w,it,k=.5):
    """a over the mesh, evened out where w is 1"""
    a=a.copy(); w=np.asarray(w)*k; w=w[:,None] if a.ndim==2 else w
    for _ in range(it): a+=(M@a-a)*w
    return a
H={s:[h for h in loops.HOLES if len(h)==42 and (b[h][:,0].mean()>0)==(s=='L')][0] for s in 'LR'}
BC={'L':np.array([3.107,3.604,7.896]),'R':np.array([-3.107,3.604,7.896])}; BR=1.54
gap={s:np.linalg.norm(b[H[s]]-BC[s],axis=1)-BR for s in 'LR'}
iris={'R':L[468,:2],'L':L[473,:2]}; irr={'R':np.linalg.norm(L[[469,471],:2]-L[468,:2],axis=1).mean(),'L':np.linalg.norm(L[[474,476],:2]-L[473,:2],axis=1).mean()}
def on_ray(p,z):
    c=C[0]; e_=np.array([(p[0]-c.c[0])/c.f,(p[1]-c.c[1])/c.f,1.]); w=c.R.T@e_; o=c.pos; return o+w*(z-o[2])/w[2]
def sstep(a,lo,hi): x=np.clip((a-lo)/(hi-lo),0,1); return x*x*(3-2*x)
if __name__=='__main__':
    def res(x):
        o=[np.linalg.norm(v[H[s]]-on_ray(iris[s],x[0]),axis=1)-x[1]-gap[s]*x[1]/BR for s in 'LR']; return np.concatenate(o+[[(x[1]-1.36)*30]])
    z0,r=least_squares(res,[8.2,1.36]).x; EC={s:on_ray(iris[s],z0) for s in 'LR'}; print('ball r',r.round(3),{s:EC[s].round(3) for s in 'LR'})
    skin=np.zeros(n); skin[:11248]=1
    # the forehead and the crown: even (no photo point there says otherwise)
    # (what the outlines pulled up there, spread evenly over the model's own smooth forehead)
    v3=np.load(R/'v3.npy'); fw=sstep(b[:,1],6.1,7.8)*skin; dsp=smooth(v-v3,fw,900,.9); v1=v3+dsp
    for _ in range(12): v1=smooth(v1,fw*sstep(b[:,2],1.,4.),1,.5); v1=smooth(v1,fw*sstep(b[:,2],1.,4.),1,-.51)
    # the sockets: the hollow between brow and lid filled by more than half, so light from above doesn't sink her eyes
    for s in 'LR':
        c0=BC[s]; dx,dy=(b[:,0]-c0[0])/2.3,(b[:,1]-c0[1]); w=np.exp(-dx**2*1.1)*sstep(dy,.62,.95)*(1-sstep(dy,1.9,2.7))*skin*(b[:,2]>5); inn=np.exp(-(((b[:,0]-np.sign(c0[0])*1.55)/.55)**2+((b[:,1]-3.7)/.9)**2))*skin*(b[:,2]>6)
        flat=smooth(v1,np.clip(w*1.6,0,1),160); dz=(flat-v1)[:,2]; v1[:,2]+=np.clip(dz,0,.45)*.75*np.clip(w*1.5,0,1)
        v1[:,2]+=inn*.10
        # under the eye: the groove below the lower lid filled by half (the soft roll under the lashes stays)
        dx=(b[:,0]-c0[0]-np.sign(c0[0])*-.25)/2.1; w=np.exp(-dx**2)*sstep(-dy,.85,1.15)*(1-sstep(-dy,1.7,2.6))*skin*(b[:,2]>5); flat=smooth(v1,np.clip(w*1.6,0,1),140); v1[:,2]+=np.clip((flat-v1)[:,2],0,.3)*.7*np.clip(w*1.5,0,1)
    v=v1
    ids=np.concatenate([np.arange(9409),np.arange(13294,14062)]); v5=v.copy()
    for s in 'LR':
        c,h=EC[s],H[s]; ring=np.full(n,9.); side_=(b[:,0]>0)==(s=='L'); m=ids[(np.linalg.norm(b[ids]-BC[s],axis=1)<2.9)&side_[ids]]; ring[m]=cKDTree(b[h]).query(b[m])[0]
        want=(np.linalg.norm(b-BC[s],axis=1)-BR)*r/BR; ax=(C[0].pos-c)/np.linalg.norm(C[0].pos-c)
        w=np.where(ring<.16,1.,np.exp(-((ring-.16)/.5)**2))*(b[:,2]>BC[s][2]-.3)*(ring<9); reg=np.zeros(n); reg[m]=1
        for it in range(8):
            u=v5-c; now=np.linalg.norm(u,axis=1); ca=(u@ax)/np.maximum(now,1e-6); need=np.where(ca>.3,(want+r-now)/np.maximum(ca,.3),0)*w; need=smooth(np.clip(need,-.3,.3),reg,3 if it<7 else 1,.4); v5=v5+ax*(need*w)[:,None]
        g=np.linalg.norm(v5[h]-c,axis=1)-r; print(s,'lid edge to ball',g.min().round(3),g.max().round(3),'moved mm',(np.linalg.norm((v5-v)[m],axis=1).max()*10).round(1))
        # the socket behind: on the ball
        sk=np.arange(13294,13678) if s=='L' else np.arange(13678,14062)
    # the small parts at the eye (tear line, shadow, lashes) go where the lids beside them went
    for a,z_ in ((24591,26719),): 
        p=np.arange(a,z_); near=np.arange(9409); D,j=cKDTree(b[near]).query(b[p],k=6); wj=1/(D+.01)**2; wj/=wj.sum(1,keepdims=True); mv0=(v5-np.load(R/'v4.npy'))[near[j]]; v5[p]=np.load(R/'v4.npy')[p]+(mv0*wj[...,None]).sum(1)
    np.save(R/'v5.npy',v5); pickle.dump(dict(c=EC,r=r,iris=.617),open(R/'eyes.pkl','wb'))
    # ---- the blink: ICT's own (the lid's outer edge comes down, its lining stays), made to shut on her: her eye opens
    # less far than the model's, so each column goes the part of the way that lays edge on edge
    ex=list(d['ex']); out={}
    for s in 'LR':
        c,h=EC[s],np.array(H[s]); y=b[h]; i,j=sorted((np.argmin(y[:,0]),np.argmax(y[:,0]))); P,Q=h[i:j+1],np.concatenate([h[j:],h[:i+1]]); U,Lw=(P,Q) if b[P,1].mean()>b[Q,1].mean() else (Q,P)
        raw=d['exs'][ex.index('eyeBlink_'+s)].astype(float); face=(np.arange(n)<9409)&(np.linalg.norm(b-BC[s],axis=1)<3.2)&((b[:,0]>0)==(s=='L')); dl=raw.copy()
        lo=np.argsort(b[Lw,0]); lb=lambda x:np.interp(x,b[Lw][lo,0],b[Lw][lo,1]); lh=lambda x:np.interp(x,b[Lw][lo,0],v5[Lw][lo,1])      # the lower edge's height, the model's and hers, along the model's x
        xs=np.linspace(b[h,0].min()+.12,b[h,0].max()-.12,24); kx=[];xx=[]
        for x in xs:
            m=np.where(face&(np.abs(b[:,0]-x)<.09)&(raw[:,1]<0))[0]; 
            if len(m)<3: continue
            g=m[np.argmin(raw[m,1])]; off=(b[g,1]+raw[g,1])-lb(b[g,0]); go=v5[g,1]-(lh(b[g,0])+off*.6); kx.append(go/-raw[g,1]); xx.append(x)
        kx=np.convolve(np.pad(kx,2,mode='edge'),np.ones(5)/5,'valid'); print(s,'share of the model\'s way',np.round(kx[::4],2))
        w=np.interp(b[:,0],xx,kx); dl[:,1]*=w; dl[:,2]*=w; dl[:,0]*=w
        # never through the ball: outside it by the lid's own thickness, pushed towards the lens
        ax=(C[0].pos-c)/np.linalg.norm(C[0].pos-c); front_=face&(np.abs(raw[:,1])>.25)
        for _ in range(6):
            sh=v5+dl; u=sh-c; rr=np.linalg.norm(u,axis=1); an=np.degrees(np.arccos(np.clip(u@ax/np.maximum(rr,1e-6),-1,1))); bul=1+.115*np.exp(-(an/19.)**2.6); lowd=np.clip(r*bul+.045-rr,0,.4)*front_; dl+=ax*smooth(lowd,face.astype(float),3)[:,None]
        out['blink_'+s]=dl.astype(np.float32); sh=v5+dl; u=sh-c; print(s,'least room between lid and ball, shut, mm',((np.linalg.norm(u,axis=1)-r)[front_].min()*10).round(2))
    np.savez(R/'blink.npz',**out)
