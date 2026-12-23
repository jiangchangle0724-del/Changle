"""The last millimetres, as a Gaussian process: a smooth pull with a broad part and a fine part. The lids'
and lips' lines and the outlines pull across themselves only; single points pull softly; the ear by hand."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import *; import sil, loops, cv2, pickle
from scipy.spatial import cKDTree
from scipy.spatial.distance import cdist
from scipy.interpolate import splprep,splev
P=R/'photo'; rd=lambda n: cv2.imread(str(P/n))[...,::-1].copy()
front,side=rd('front.png'),rd('side.png'); L=np.load(R/'pts.npz'); H,W=front.shape[:2]
d=ict(); t,ft,src=tris(d['f'],d['ft']); mat=d['mat'][src]; tt=t[np.isin(mat,['usemtl:M_Face','usemtl:M_BackHead'])]
K=pickle.load(open(R/'fit3.pkl','rb')); v=np.load(R/'v3.npy').copy(); C=[Cam(x['R'],x['T'],x['f'],x['c']) for x in K['views']]
c2=np.load(R/'corr2.npz'); idx,wt,spread=c2['idx'],c2['wt'],c2['spread']; base=d['v'].astype(float)
mir=cKDTree(base*[-1,1,1]).query(base)[1]; EYE=((21451,23020),(23021,24590))
def m52(r): r=np.sqrt(5)*r; return (1+r+r*r/3)*np.exp(-r)
def k(r): return .35**2*m52(r/7.)+.09**2*m52(r/1.6)          # cm: broad moves of 3.5 mm, fine ones of 0.9 mm
def pull(X,N,r,s,Y):
    A=k(cdist(X,X))*(N@N.T); A[np.arange(len(X)),np.arange(len(X))]+=s**2; al=np.linalg.solve(A,r)
    o=np.zeros_like(Y)
    for i in range(0,len(Y),3000): o[i:i+3000]=k(cdist(Y[i:i+3000],X))@(N*al[:,None])
    return o
def curve(ids,n=80,trim=0.,sm=1.5):
    p=L['front'][ids,:2]; (tck,u)=splprep(p.T,s=len(p)*sm**2,k=3); q=np.array(splev(np.linspace(trim,1-trim,n),tck)).T
    g=np.gradient(q,axis=0); g/=np.linalg.norm(g,axis=1,keepdims=True); return q,np.column_stack([g[:,1],-g[:,0]])
UR=[33,246,161,160,159,158,157,173,133]; LR=[33,7,163,144,145,153,154,155,133]; UL=[263,466,388,387,386,385,384,398,362]; LL=[263,249,390,373,374,380,381,382,362]
LOU=[61,185,40,39,37,0,267,269,270,409,291]; LOD=[61,146,91,181,84,17,314,405,321,375,291]
LIN=[78,191,80,81,82,13,312,311,310,415,308]
crv={'ur':curve(UR,trim=.06),'lr':curve(LR,trim=.06),'ul':curve(UL,trim=.06),'ll':curve(LL,trim=.06),'lou':curve(LOU,sm=1.),'lod':curve(LOD,sm=1.),'lin':curve(LIN)}
# the model's own lines: each lid's hole edge (upper and lower half), the vermilion's edge
def halves(ring):
    r=np.array(ring); y=base[r]; a,b=np.argmin(y[:,0]),np.argmax(y[:,0]); i,j=sorted((a,b)); A,B=r[i:j+1],np.concatenate([r[j:],r[:i+1]])
    return (A,B) if base[A,1].mean()>base[B,1].mean() else (B,A)
hl=[h for h in loops.HOLES if len(h)==42]; HR=[h for h in hl if base[h][:,0].mean()<0][0]; HL=[h for h in hl if base[h][:,0].mean()>0][0]
lu,ld=halves(loops.LIP_OUT)
rings={'ur':halves(HR)[0],'lr':halves(HR)[1],'ul':halves(HL)[0],'ll':halves(HL)[1],'lou':lu,'lod':ld}
of,os_=sil.photo_outline(front,step=4),sil.photo_outline(side,step=4)
# her left ear on the side photo (by eye), and its places on the model: found once on the shape before the pull
ear_px={'top':(1157,992),'low':(1041,1444),'back':(1274,1110),'front':(1012,1130),'lobe':(978,1420),'rim':(1210,1300)}
q=C[1](v)[:9409]; er=np.where((base[:9409,0]>7.2)&(base[:9409,1]>-3)&(base[:9409,1]<5.2)&(base[:9409,2]<3.2)&(np.abs(base[:9409,0])>7.2))[0]
n1=normals(v,t)
E1={}
E1['top']=er[np.argmin(q[er,1])]; E1['back']=er[np.argmax(q[er,0])]
print({k_:(int(i),q[i,:2].round(0).tolist(),base[i].round(2).tolist()) for k_,i in E1.items()})
np.savez(R/'ear_dbg.npz',er=er)
if __name__=='__main__':
    print({k_:len(x) for k_,x in rings.items()})
if __name__=='__main__':
    ears=np.where((np.abs(base[:9409,0])>7.9)&(base[:9409,1]>-3)&(base[:9409,1]<4.6)&(base[:9409,2]<2.6))[0]
    rng=np.random.default_rng(0); esel=rng.choice(ears,40,replace=False); e0=v[esel].copy(); goal=e0+[0,.25,.85]
    # (the head's back and crown stay)
    far=np.where((base[:11248,2]<-5)|(base[:11248,1]>11.5))[0][::30]; f0=v[far].copy()
    v00=v.copy(); XYZ=np.eye(3)
    good=np.ones(478,bool); good[468:]=False
    oval=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
    lines=set(UR+LR+UL+LL+LOU+LOD+LIN); good[oval]=False
    for i in lines: good[i]=False
    for it in range(5):
        X=[];N=[];r=[];s=[]
        def add(x,n,rr,ss):
            X.append(np.atleast_2d(x)); N.append(np.atleast_2d(n)); r.append(np.atleast_1d(rr)); s.append(np.broadcast_to(ss,(len(np.atleast_2d(x)),)).astype(float))
        Rt=C[0].R
        # single points of the front photo, softly
        XX=(v[idx]*wt[...,None]).sum(1); q=C[0](XX); dx=(L['front'][:,:2]-q[:,:2])*(q[:,2]/C[0].f)[:,None]
        g=good&(XX[:,1]<5.6)&(np.linalg.norm(dx,axis=1)<.4); kk=np.where(g)[0]
        for a in (0,1): add(XX[kk],np.repeat(Rt[a][None],len(kk),0),dx[kk,a],np.clip(spread[kk],.06,.4)*1.3)
        # the mouth's corners, exactly
        for i in (61,291): 
            for a in (0,1): add(XX[i],Rt[a],dx[i,a],.03)
        # lines across themselves
        for name,ring in rings.items():
            c,nn=crv[name]; Y=v[ring]; q=C[0](Y); T=cKDTree(c); dist,j=T.query(q[:,:2]); px=q[:,2]/C[0].f
            rr=((c[j]-q[:,:2])*nn[j]).sum(1)*px; inn=(j>1)&(j<len(c)-2)&(np.abs(rr)<.3)
            n3=np.column_stack([nn[j],np.zeros(len(j))])@Rt; add(Y[inn],n3[inn],rr[inn],.018 if name in('ur','ul','lr','ll') else .03)
        for vi,(c,nn,m) in enumerate((of,os_)):
            tri,w3,_=sil.model_outline(C[vi],v,tt,W,H,step=8); Y=(v[tri]*w3[...,None]).sum(1); Yb=(base[tri]*w3[...,None]).sum(1); q=C[vi](Y); dist,j=cKDTree(c).query(q[:,:2]); px=q[:,2]/C[vi].f
            rr=((c[j]-q[:,:2])*nn[j]).sum(1)*px; ok=(dist*px<.6)&(Yb[:,1]>-15)&~((np.abs(Yb[:,0])>7.3)&(Yb[:,1]>-3.2)&(Yb[:,1]<6))
            n3=np.column_stack([nn[j],np.zeros(len(j))])@C[vi].R; add(Y[ok],n3[ok],rr[ok],.05)
        for a in range(3):
            add(v[esel],np.repeat(XYZ[a][None],len(esel),0),(goal-v[esel])[:,a],.06)
            add(v[far],np.repeat(XYZ[a][None],len(far),0),(f0-v[far])[:,a],.05)
        X,N,r,s=np.concatenate(X),np.concatenate(N),np.concatenate(r),np.concatenate(s)
        dv=pull(X,N,r,s,v)
        for a,b in EYE:
            o=v[a:b+1]; n=o+dv[a:b+1]; c0,c1=o.mean(0),n.mean(0); sc=np.sqrt(((n-c1)**2).sum()/((o-c0)**2).sum()); dv[a:b+1]=(o-c0)*sc+c1-o
        v=v+dv; e=np.abs(r); print(it,len(r),'left mm: median',(np.median(e)*10).round(2),'90%',(np.percentile(e,90)*10).round(2),'moved',(np.linalg.norm(dv,axis=1).max()*10).round(2))
    np.save(R/'v4.npy',v); pickle.dump(K,open(R/'cams.pkl','wb'))
    # no fold-overs: each triangle's normal against what it was
    A=lambda u:np.cross(u[t[:,1]]-u[t[:,0]],u[t[:,2]]-u[t[:,0]]); a0,a1=A(v00),A(v); cs=(a0*a1).sum(1)/(np.linalg.norm(a0,axis=1)*np.linalg.norm(a1,axis=1)+1e-12); sk=np.isin(mat,['usemtl:M_Face','usemtl:M_BackHead'])
    print('turned over 60 deg:',int((cs[sk]<.5).sum()),'over 90:',int((cs[sk]<0).sum()),'of',int(sk.sum()))
