"""MakeHuman's figure set on the dancer's skeleton: every limb turned, lengthened and slimmed to lie on her bones (so her
dances fit as they are), her feet in ten-centimetre heels, her fingers easy. Smoothed where clothes always cover her."""
from mh import *
from scipy.sparse import coo_matrix, diags
FING=[f'{s}Hand{n}{i}' for s in ('Left','Right') for n in ('Thumb','Index','Middle','Ring','Pinky') for i in (1,2,3)]
def rotto(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); c=np.cross(a,b); d=float(a@b); K=np.array([[0,-c[2],c[1]],[c[2],0,-c[0]],[-c[1],c[0],0]]); return np.eye(3)+K+K@K/(1+d)
def axang(ax,t):
    ax=np.asarray(ax,float); ax=ax/np.linalg.norm(ax); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def lap(n,q):
    e=np.concatenate([q[:,[0,1]],q[:,[1,2]],q[:,[2,3]],q[:,[3,0]]]); e=e[e[:,0]!=e[:,1]]; e=np.concatenate([e,e[:,::-1]]); e=np.unique(e,axis=0); A=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n)).tocsr(); return diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
def ss(a,lo,hi): x=np.clip((a-lo)/(hi-lo),0,1); return x*x*(3-2*x)
def fit(girth=.93,arm=.80,leg=.835,**k):
    v,uv,f,ft,g=shape(**k); q=f[g=='body']; J,par=joints(v); nm,A=weights(); T0=json.load(open(HERE/'joints-her.json')); T={n:np.array(x['p']) for n,x in T0.items()}
    # plain where clothes always are: the breasts' tips and between the legs evened out
    L=lap(len(v),q); n0=v.copy(); on=np.zeros(len(v),bool); on[np.unique(q)]=True; br=on&(A[:,nm.index('Spine2')]+A[:,nm.index('Spine1')]>.55)
    for sx in (-1,1):
        s_=br&(np.sign(v[:,0])==sx)&(np.abs(v[:,0])>.03)&(np.abs(v[:,0])<.17); i=np.where(s_)[0][np.argmax(v[s_][:,2])]; r=np.linalg.norm(v-v[i],axis=1); w=(1-ss(r,.028,.066))*on
        for _ in range(60): v=v+(L@v-v)*w[:,None]*.6
        # what evening out takes off, given back as a round shape
        d=n0[i]-v[i]; print('evened out',(np.linalg.norm(d)*1000).round(1),'mm'); v=v+np.outer(np.clip(1-(r/.090)**2,0,1)**2*on,d)*.80
    cr=J['LeftUpLeg'][0]*.5+J['RightUpLeg'][0]*.5; w=(1-ss(np.abs(v[:,0]),.028,.055))*(1-ss(np.abs(v[:,1]-cr[1]+.075),.05,.10))*on
    for _ in range(80): v=v+(L@v-v)*w[:,None]*.6
    # each bone's own move
    M={}; s0=girth
    def frame(h,c,th,tc,cross,along=None):
        a=(c-h); b=(tc-th); u=a/np.linalg.norm(a); s=(np.linalg.norm(b)/np.linalg.norm(a)) if along is None else along; S=np.eye(3)*cross+np.outer(u,u)*(s-cross); R=rotto(a,b); m=np.eye(4); m[:3,:3]=R@S; m[:3,3]=th-m[:3,:3]@h; return m
    H=lambda n:J[n][0]
    ch=[('Hips','Spine'),('Spine','Spine1'),('Spine1','Spine2'),('Spine2','Neck'),('Neck','Head')]
    for a,b in ch: M[a]=frame(H(a),H(b),T[a],T[b],s0)
    # (the pelvis carries both legs: its width as the skeleton's hips)
    m=np.eye(4); m[:3,:3]=np.diag([T['LeftUpLeg'][0]/H('LeftUpLeg')[0],s0,s0]); mid=(H('LeftUpLeg')+H('RightUpLeg'))/2; tm=(T['LeftUpLeg']+T['RightUpLeg'])/2; m[:3,3]=tm-m[:3,:3]@mid; M['Hips']=m*.55+M['Hips']*.45; M['Hips'][3]=[0,0,0,1]
    m=np.eye(4); m[:3,:3]*=s0; m[:3,3]=T['Head']-m[:3,:3]@H('Head'); M['Head']=m
    for s in ('Left','Right'):
        M[s+'Shoulder']=frame(H(s+'Shoulder'),H(s+'Arm'),T[s+'Shoulder'],T[s+'Arm'],s0)
        M[s+'Arm']=frame(H(s+'Arm'),H(s+'ForeArm'),T[s+'Arm'],T[s+'ForeArm'],arm); M[s+'ForeArm']=frame(H(s+'ForeArm'),H(s+'Hand'),T[s+'ForeArm'],T[s+'Hand'],arm)
        M[s+'Hand']=frame(H(s+'Hand'),H(s+'HandMiddle1'),T[s+'Hand'],T[s+'HandMiddle1'],.96,.96)
        M[s+'UpLeg']=frame(H(s+'UpLeg'),H(s+'Leg'),T[s+'UpLeg'],T[s+'Leg'],leg); M[s+'Leg']=frame(H(s+'Leg'),H(s+'Foot'),T[s+'Leg'],T[s+'Foot'],leg*.975)
        M[s+'Foot']=frame(H(s+'Foot'),H(s+'ToeBase'),T[s+'Foot'],T[s+'ToeBase'],.92); m=np.eye(4); fw=H(s+'ToeBase')-H(s+'Foot'); fw[1]=0; tw=T[s+'ToeBase']-T[s+'Foot']; tw[1]=0; m[:3,:3]=rotto(fw,tw)*.92; m[:3,3]=T[s+'ToeBase']-m[:3,:3]@H(s+'ToeBase'); M[s+'ToeBase']=m
        # fingers: the hand's move, then each joint bent a little more than the one before (easy, the little finger most)
        hd=M[s+'Hand']; across=H(s+'HandIndex1')-H(s+'HandPinky1'); along=H(s+'HandMiddle1')-H(s+'Hand'); nrm=np.cross(across,along); nrm/=np.linalg.norm(nrm)
        for n,bends in (('Index',(10,14,8)),('Middle',(15,18,10)),('Ring',(19,21,12)),('Pinky',(20,20,12)),('Thumb',(4,6,8))):
            m=hd
            for i in (1,2,3):
                b=f'{s}Hand{n}{i}'; h=H(b); d=J[b][1]-h; ax=np.cross(d,nrm); 
                if n=='Thumb': ax=np.cross(d,across)*(-1)
                # bend towards the palm
                pal=(H(s+'HandThumb3')-H(s+'HandMiddle1')); sg=1 if np.cross(ax,d)@pal>0 else -1; R=axang(ax,sg*np.radians(bends[i-1])); r=np.eye(4); r[:3,:3]=R; r[:3,3]=h-R@h; m=m@r; M[b]=m
    P=np.stack([M[n] for n in nm]); vh=np.column_stack([v,np.ones(len(v))]); X=np.einsum('ij,jkl,il->ik',A,P,vh)[:,:3]
    # her toes flat on a sole seven millimetres thick (bent at the ball, they'd sink into it)
    from scipy.ndimage import gaussian_filter1d
    for s_ in ('Left','Right'):
        i=np.where((A[:,nm.index(s_+'Foot')]+A[:,nm.index(s_+'ToeBase')]>.5)&on)[0]; zz=np.arange(.02,.20,.004); lo=np.array([X[i][np.abs(X[i][:,2]-z)<.006][:,1].min() if (np.abs(X[i][:,2]-z)<.006).any() else np.nan for z in zz]); gg=np.isfinite(lo); lo=np.interp(zz,zz[gg],lo[gg]); sh=np.where(zz>.07,.0072-lo,0); sh=np.maximum(gaussian_filter1d(sh,1.6),0); X[i,1]+=np.interp(X[i,2],zz,sh)
    # round shoulders: where an arm hangs from her, each place goes with its neighbours, so a lowered arm leaves no corner
    for s_ in ('Left','Right'):
        r=np.linalg.norm(X-T[s_+'Arm'],axis=1); k_=((1-ss(r,.075,.135))*on)[:,None]
        for _ in range(22): A=A+(L@A-A)*k_*.6
    A=(A/np.maximum(A.sum(1,keepdims=True),1e-9)).astype(np.float32)
    JJ={n:((M[n]@np.r_[J[n][0],1])[:3],(M[n]@np.r_[J[n][1],1])[:3]) for n in nm}
    # her throat, collarbones and shoulders finer, then carved
    from throat import finer,carve; c=X[q].mean(1); X,q,A=finer(X,q,A,(c[:,1]>1.27)&~((c[:,1]>1.50)&(np.abs(c[:,0])<.12))); from neck import tri,normals,closest; t=tri(q); X0=X; X,_,sunk=carve(X0,normals(X0,t),lambda L: closest(L,X0,t)[0])
    return dict(v=X,v0=X0,sunk=sunk,q=q,A=A,nm=nm,J=JJ,par=par,T=T)
if __name__=='__main__':
    B=fit(); v=B['v'][np.unique(B['q'])]; print('box',v.min(0).round(3),v.max(0).round(3)); 
    for n in ('LeftHand','LeftHandIndex1','LeftHandIndex3','LeftHandThumb3','LeftToeBase'): print(n,B['J'][n][0].round(3),B['J'][n][1].round(3))
    np.savez_compressed(W/'fit.npz',v=B['v'],v0=B['v0'],sunk=B['sunk'],q=B['q'],A=B['A'],nm=B['nm'],JH=np.array([B['J'][n][0] for n in B['nm']]),JT=np.array([B['J'][n][1] for n in B['nm']]))
