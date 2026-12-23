"""Her shoes: strappy sandals on a thin heel, and boots. Made round her own foot as it stands on ten-centimetre heels."""
from wear import *
def foot(h,sd):
    f=(h.w(sd+'Foot',sd+'ToeBase')>.45)&h.on; v=h.v[f]; F=h.t[f[h.t].all(1)]; P,_,_=sample(h.v,F,120000,4); z=np.linspace(P[:,2].min()+.002,P[:,2].max()-.002,64); lo=[];hi=[];x0=[];x1=[]
    for q in z:
        g=P[np.abs(P[:,2]-q)<.004]; low=g[g[:,1]<g[:,1].min()+.02]; lo.append(np.percentile(g[:,1],1)); hi.append(np.percentile(g[:,1],99)); x0.append(np.percentile(low[:,0],1)); x1.append(np.percentile(low[:,0],99))
    s=lambda a,k=1.6: gaussian_filter1d(np.array(a),k,mode='nearest'); return dict(z=z,lo=s(lo),hi=s(hi),x0=s(x0),x1=s(x1),P=P,F=F)
def sole(w,sd,mat,q,t=.0068,over=.0025,heel=True,hc=(-.074,-.022)):
    """the sole under her foot (as thick as it stands off the floor in front, thinner up the arch), and the heel"""
    z=q['z']; n=len(z); c=(q['x0']+q['x1'])/2; hw=(q['x1']-q['x0'])/2+over; e=np.clip(np.minimum(np.arange(n),np.arange(n)[::-1])/5.,0,1)**.5; hw=hw*np.maximum(e,.18); zz=z.copy(); zz[:3]-=[.004,.0025,.001]; zz[-3:]+=[.001,.003,.0055]
    fl=ss(z,.05,.09); th=t*fl+.0042*(1-fl); top=q['lo']+.0006; bot=np.where(z>.075,0.0006,top-th); bot=gaussian_filter1d(bot,1.2,mode='nearest'); bot=np.minimum(bot,top-.0035)
    prof=[(-1,0,0),(-.86,.0006,0),(0,.0008,0),(.86,.0006,0),(1,0,0),(1.035,-.5,1),(1.0,-1,1),(.8,-1,1),(0,-1,1),(-.8,-1,1),(-1.0,-1,1),(-1.035,-.5,1),(-1,0,0)]
    R=[]
    for x,y,k in prof: R.append(np.column_stack([c+hw*x,(top+y if not k else top+(bot-top)*(-y)),zz]))
    P=np.stack(R,1); t_=grid(P,False); n_=normals(P.reshape(-1,3),t_); 
    if (n_.reshape(P.shape)[n//2,2]@[0,1,0])<0: t_=t_[:,::-1]
    # its ends closed
    m=P.shape[1]; ends=[]
    for j in (0,n-1):
        i=j*m+np.arange(m); cen=len(P.reshape(-1,3))+len(ends); ends.append((P[j].mean(0),i,cen,j))
    V=np.concatenate([P.reshape(-1,3)]+[e_[0][None] for e_ in ends]); T_=[t_]
    for _,i,cen,j in ends: a=np.column_stack([np.full(m-1,cen),i[:-1],i[1:]]); T_.append(a if j==0 else a[:,::-1])
    T_=np.concatenate(T_); w.add(f'sole{sd[0]}',V,T_,mat,np.column_stack([V[:,0],V[:,2]]),w=w.skinw(V,None,None,[sd+'Foot',sd+'ToeBase']))
    if not heel: return
    # the heel: from the width of hers down to a coin
    zc=(hc[0]+hc[1])/2; zl=(hc[1]-hc[0])/2; at=lambda a:np.interp(zc,z,a); cx=at(c); hx=at(hw); yt=np.interp(np.linspace(hc[0],hc[1],9),z,bot); k=np.linspace(0,1,16); ang=np.linspace(0,2*np.pi,21); rows=[]
    for u in k:
        s_=(1-u)**2.2; rx=.0048+(hx*.93-.0048)*s_; rz=.0052+(zl-.0052)*s_; cz=zc-.012*ss(u,0,.8)*1.; x=cx+rx*np.sin(ang); zz_=cz+rz*np.cos(ang); y0=np.interp(zz_,np.linspace(hc[0],hc[1],9),yt)+.0012; rows.append(np.column_stack([x,y0*(1-u)+.0006*u,zz_]))
    P=np.stack(rows); t_=grid(P,False); n_=normals(P.reshape(-1,3),t_).reshape(P.shape); 
    if (n_[8]*(P[8]-P[8].mean(0))).sum()<0: t_=t_[:,::-1]
    V=np.concatenate([P.reshape(-1,3),[[cx,.0006,P[-1][:,2].mean()]]]); b=(len(k)-1)*21+np.arange(20); T_=np.concatenate([t_,np.column_stack([np.full(20,len(V)-1),b+1,b])]); w.add(f'heel{sd[0]}',V,T_,mat,np.column_stack([V[:,0],V[:,1]]),w=w.skinw(V,None,None,[sd+'Foot']))
def sandals(w,mat,bands=((.112,.012,.0),(.010,.0,.0)),ankle=True,sole_mat=None):
    h=w.h
    for sd in ('Left','Right'):
        q=foot(h,sd); sole(w,sd,sole_mat or mat,q); z=q['z']; ax=np.column_stack([(q['x0']+q['x1'])/2,(q['lo']+q['hi'])/2,z]); lg=(h.w(sd+'Foot',sd+'ToeBase')>.30)&h.on; F=h.t[lg[h.t].all(1)]
        T=Tube(h,F,ax[::4],front=(0,1,0),na=120,step=.003,even=(1.2,1.2),n=160000); sg=1
        for i,(zc,tilt,_) in enumerate(bands[:1]):
            # one band over her toes, from edge to edge of the sole
            a=np.radians(np.linspace(-118,118,34)); u0=np.interp(zc,T.C[:,2],T.u); L=T.at(np.full(len(a),u0)+tilt*np.sin(a),a,.0012); fc=L-T.at(np.full(len(a),u0),a,-.02); w.ribbon(f'band{sd[0]}{i}',L,fc,.0095,mat,.0018,only=[sd+'Foot',sd+'ToeBase'])
        if ankle:
            f2=(h.w(sd+'Leg',sd+'Foot')>.5)&h.on; F2=h.t[f2[h.t].all(1)]; kn,an=h.T[sd+'Leg'],h.T[sd+'Foot']; d=(an-kn)/np.linalg.norm(an-kn); T2=Tube(h,F2,[an-d*.12,an-d*.06,an+d*.01],na=120,step=.003,even=(1.2,1.2),n=120000)
            a=np.linspace(0,2*np.pi,49); L=T2.at(np.full(49,.085)-.006*np.cos(a),a,.0014); fc=L-T2.at(np.full(49,.085),a,-.02); w.ribbon(f'ankle{sd[0]}',L,fc,.0075,mat,.0018,only=[sd+'Leg',sd+'Foot'])
            # down her heel to the sole
            y1=np.interp(-.072,z,q['lo']); b=h.v[(h.w(sd+'Foot')>.5)&h.on]; k=np.linspace(0,1,14); back=[]
            for u in k:
                y=L[24,1]*(1-u)+(y1+.004)*u; g=b[(np.abs(b[:,1]-y)<.008)]; back.append([ax[3,0]*u+L[24,0]*(1-u),y,(g[:,2].min() if len(g) else -.1)-.0012])
            B=np.array(back); B[0]=L[24]; B[:,2]=gaussian_filter1d(B[:,2],1.5,mode='nearest'); w.ribbon(f'back{sd[0]}',B,np.tile([0,0,-1.],(14,1)),.009,mat,.0018,only=[sd+'Leg',sd+'Foot'])
