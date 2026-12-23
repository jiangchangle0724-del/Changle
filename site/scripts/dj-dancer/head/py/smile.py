"""Her smile, from the photo of it: ICT's own expressions weighted until its face points fall on the photo's, then
the same smooth pull as the face had (lids, lips, jaw across their own lines). Out: smile.npy, how far each vertex
moves, and the camera the photo was seen through."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
import pull2 as p2; from pull2 import *
from fit import rod
from scipy.optimize import least_squares
pts=np.load(R/'pts.npz'); pf,ps=pts['front'][:,:2],pts['smile'][:,:2]; sm_=rd('smile.png'); H,W=sm_.shape[:2]
v5=np.load(R/'v5.npy').astype(float); bk=np.load(R/'blink.npz'); ex=list(d['ex']); E=lambda n: d['exs'][ex.index(n)].astype(float)
PAIR=['mouthSmile','cheekSquint','eyeSquint','cheekRaiser','mouthUpperUp','mouthLowerDown','mouthStretch','mouthDimple','noseSneer','browDown','browOuterUp','browInnerUp','mouthPress','mouthFrown']
ONE=['jawOpen','mouthClose','mouthFunnel','mouthPucker','mouthRollLower','mouthRollUpper','mouthShrugLower','mouthShrugUpper','jawForward']
names=[f'{n}_{s}' for n in PAIR for s in 'LR']+ONE+['blink_L','blink_R']; B=np.stack([bk[n].astype(float) if n.startswith('blink') else E(n) for n in names])
at=lambda a: (a[idx]*wt[...,None]).sum(1)
X0=at(v5); BX=np.stack([at(b_) for b_ in B]); c0=C[0]; bias=c0(X0)[:,:2]-pf          # what each point is off by at rest, it's off by here too
w=np.sqrt(.08/np.maximum(spread,.05)); w[468:]=0; w[X0[:,1]>6.6]=0; w[np.isnan(w)]=0; px=c0(X0)[:,2].mean()/c0.f
lam=np.array([.05]*len(PAIR)*2+[.10]*len(ONE)+[.06]*2)
def cam(x): return Cam(rod(x[:3])@c0.R,c0.T+x[3:6]*[1,1,10],c0.f,c0.c)
def res(x):
    e=x[6:]; q=cam(x)(X0+np.tensordot(e,BX,1))[:,:2]-bias; r=(q-ps)*px*w[:,None]; a=e[:len(PAIR)*2:2]-e[1:len(PAIR)*2:2]
    return np.concatenate([r.ravel(),e*lam*2,a*.35])
if __name__=='__main__':
    lo=np.r_[-np.ones(6)*np.inf,np.zeros(len(names))]; hi=np.r_[np.ones(6)*np.inf,np.ones(len(names))*1.15]; hi[-2:]=.6
    s=least_squares(res,np.r_[np.zeros(6),np.full(len(names),.02)],bounds=(lo,hi),loss='soft_l1',f_scale=.12,max_nfev=200); x=s.x; e=x[6:]; cs=cam(x)
    print({n:round(float(a),2) for n,a in zip(names,e) if a>.02}); q=cs(X0+np.tensordot(e,BX,1))[:,:2]-bias; r=np.linalg.norm(q-ps,axis=1)*px*10; g=w>0; print('left mm median',np.median(r[g]).round(2),'90%',np.percentile(r[g],90).round(2),'pose',x[:6].round(3))
    vs=v5+np.tensordot(e,B,1)
    # the pull, on her smile's own lines
    p2.L={'front':pts['smile'],'side':pts['side']}; LUP=[78,191,80,81,82,13,312,311,310,415,308]; LDN=[78,95,88,178,87,14,317,402,318,324,308]
    cr={'ur':curve(UR,trim=.06),'lr':curve(LR,trim=.06),'ul':curve(UL,trim=.06),'ll':curve(LL,trim=.06),'lou':curve(LOU,sm=1.),'lod':curve(LOD,sm=1.),'liu':curve(LUP,sm=1.),'lid':curve(LDN,sm=1.)}
    iu,il=halves(loops.LIP_IN); rg_=dict(rings); rg_.pop('lin',None); rg_['liu']=iu; rg_['lid']=il
    of=sil.photo_outline(sm_,step=4); good=np.ones(478,bool); good[468:]=False
    oval=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]; good[oval]=False
    for i in set(UR+LR+UL+LL+LOU+LOD+LUP+LDN): good[i]=False
    far=np.where((base[:11248,2]<-1)|(base[:11248,1]>9))[0][::25]; XYZ=np.eye(3); v0=vs.copy()
    for it in range(6):
        X=[];N=[];r=[];s_=[]
        def add(a,n,rr,ss): X.append(np.atleast_2d(a)); N.append(np.atleast_2d(n)); r.append(np.atleast_1d(rr)); s_.append(np.broadcast_to(ss,(len(np.atleast_2d(a)),)).astype(float))
        XX=at(vs); q=cs(XX); dx=(ps-(q[:,:2]-bias))*(q[:,2]/cs.f)[:,None]; kk=np.where(good&(XX[:,1]<6.2)&(np.linalg.norm(dx,axis=1)<.5))[0]
        for a in (0,1): add(XX[kk],np.repeat(cs.R[a][None],len(kk),0),dx[kk,a],np.clip(spread[kk],.06,.4)*1.1)
        for i in (61,291):
            for a in (0,1): add(XX[i],cs.R[a],dx[i,a],.03)
        for n_,ring in rg_.items():
            c,nn=cr[n_]; Y=vs[ring]; q=cs(Y); dist,j=cKDTree(c).query(q[:,:2]); rr=((c[j]-q[:,:2])*nn[j]).sum(1)*q[:,2]/cs.f; inn=(j>1)&(j<len(c)-2)&(np.abs(rr)<.4); add(Y[inn],(np.column_stack([nn[j],np.zeros(len(j))])@cs.R)[inn],rr[inn],.025 if n_ in('ur','ul','lr','ll') else .03)
        c,nn,m=of; tri,w3,_=sil.model_outline(cs,vs,tt,W,H,step=8); Y=(vs[tri]*w3[...,None]).sum(1); Yb=(base[tri]*w3[...,None]).sum(1); q=cs(Y); dist,j=cKDTree(c).query(q[:,:2]); p_=q[:,2]/cs.f; rr=((c[j]-q[:,:2])*nn[j]).sum(1)*p_; ok=(dist*p_<.6)&(Yb[:,1]>-9.5)&(Yb[:,1]<3)&(np.abs(Yb[:,0])<7.3); add(Y[ok],(np.column_stack([nn[j],np.zeros(len(j))])@cs.R)[ok],rr[ok],.05)
        for a in range(3): add(vs[far],np.repeat(XYZ[a][None],len(far),0),(v5[far]-vs[far])[:,a],.05)
        X,N,r,s_=map(np.concatenate,(X,N,r,s_)); sel=np.zeros(len(vs),bool); sel[:9409]=True; sel[24591:]=True; dv=np.zeros_like(vs); dv[sel]=pull(X,N,r,s_,vs[sel])
        dv[21451:24591]=0; vs=vs+dv; print(it,len(r),'left mm: median',(np.median(np.abs(r))*10).round(2),'90%',(np.percentile(np.abs(r),90)*10).round(2),'moved',(np.linalg.norm(dv,axis=1).max()*10).round(2))
    np.save(R/'smile.npy',vs-v5); pickle.dump(dict(R=cs.R,T=cs.T,f=cs.f,c=cs.c,w=dict(zip(names,e))),open(R/'smile_cam.pkl','wb'))
    A=lambda u:np.cross(u[t[:,1]]-u[t[:,0]],u[t[:,2]]-u[t[:,0]]); a0,a1=A(v5),A(vs); cc=(a0*a1).sum(1)/(np.linalg.norm(a0,axis=1)*np.linalg.norm(a1,axis=1)+1e-12); sk=np.isin(mat,['usemtl:M_Face']); print('turned over 90:',int((cc[sk]<0).sum()))
    # seen over the photo
    from wire import wire
    im=wire(sm_.copy(),cs,vs,d['f'][:9230],(380,800,1350,2000),2,t=t); cv2.imwrite(str(R/'ref/smile_w.jpg'),im[...,::-1],[1,88])
