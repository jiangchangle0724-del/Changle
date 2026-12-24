"""Small things that make her body a body (Dec 24; Steve: "逼真，细节"): fingernails, each a curved plate of its own with a
polish on it; and how open to the light every place is, on her and on what she wears (dark between two fingers, in an armpit,
where a hem shades a leg, under an edge of cloth)."""
import sys; from paths import HEADPY
from tube import *
def turn(a,ax,t):
    ax=ax/np.linalg.norm(ax); return a*np.cos(t)+np.cross(ax,a)*np.sin(t)+ax*(a@ax)*(1-np.cos(t))
def nails(w,mat='nail',nt=9,ns=9):
    """on each finger's last joint: from its root to past the fingertip, almond-shaped, lying on the finger as it is there"""
    h=w.h; P=[];I=[];W_=[];U=[]; off=0; cu=w.curls(); nb=len(w.B)
    from wear import BASE
    for sd in ('Left','Right'):
        for f in ('Thumb','Index','Middle','Ring','Pinky'):
            b=f'{sd}Hand{f}3'; a0,a1=np.array(h.JH[b]),np.array(h.JT[b]); d=a1-a0; ln=np.linalg.norm(d); d/=ln; ax=np.array(cu[b]); up=-np.cross(ax,d); up/=np.linalg.norm(up); lat=np.cross(d,up)
            m=h.on&(h.w(b)>.35); T=h.t[m[h.t].all(1)]; S,_,_=sample(h.v,T,9000,3); q=S-a0; t=(q@d)/ln; y=q@up; x=q@lat
            # the finger's own middle line there, then how far out its skin is, all round
            mid=lambda v,k: (np.percentile(v[k],97)+np.percentile(v[k],3))/2
            ks=(t>.25)&(t<.75); cy,cx=mid(y,ks),mid(x,ks); r=np.hypot(y-cy,x-cx); ph=np.arctan2(x-cx,y-cy); tip=np.percentile(t,99.6); half=np.percentile(np.abs(x[ks]-cx),95)
            def R(tt,pp):
                g=np.exp(-((t[None]-tt[:,None])/.10)**2-((ph[None]-pp[:,None])/.20)**2)+1e-12; return (g*r[None]).sum(1)/g.sum(1)
            wide=1.08 if f!='Thumb' else 1.0; s_=np.linspace(-1,1,ns); v_=np.linspace(0,1,nt); SS,VV=np.meshgrid(s_,v_); root=tip-.60+.085*(1-np.sqrt(1-.92*SS**2)); end=tip+.20-.34*(1-np.sqrt(np.maximum(1-.96*SS**2,0))); tt=root+(end-root)*VV; pp=SS*wide*(1-.10*VV**2)
            k=tip-.20; r0=R(np.minimum(tt,k).ravel(),pp.ravel()).reshape(tt.shape); past=np.maximum(tt-k,0); rr=r0+.00075-.26*past*past*half*.9; p=a0+d*(tt*ln)[...,None]+up*(cy+rr*np.cos(pp))[...,None]+lat*(cx+rr*np.sin(pp))[...,None]
            # its rim, sunk into the finger all round but at the free end, where it's a thin edge
            n_=normals(p.reshape(-1,3),grid(p,False)).reshape(p.shape); n_*=np.sign((n_*up).sum(-1,keepdims=True).mean()); flip=np.sign((np.cross(p[1,0]-p[0,0],p[0,1]-p[0,0]))@up)
            q2=p-n_*.0007; g=grid(p,False); ring=np.concatenate([[(0,j) for j in range(ns)],[(i,ns-1) for i in range(1,nt)],[(nt-1,j) for j in range(ns-2,-1,-1)],[(i,0) for i in range(nt-2,0,-1)]]); id_=ring[:,0]*ns+ring[:,1]; nr=len(id_); A=np.concatenate([p.reshape(-1,3),q2.reshape(-1,3)[id_]]); j=np.arange(nr); e=np.concatenate([np.column_stack([id_,np.roll(id_,-1),ns*nt+j]),np.column_stack([np.roll(id_,-1),ns*nt+np.roll(j,-1),ns*nt+j])])
            G=np.concatenate([g,e]); nn=normals(A,G); 
            if (nn[:ns*nt]@up).mean()<0: G=G[:,::-1]
            P.append(A); I.append(G+off); off+=len(A); o=np.zeros((len(A),nb)); o[:,BASE.index(b)]=1; W_.append(o); U.append(np.concatenate([np.column_stack([SS.ravel(),VV.ravel()]),np.column_stack([ring[:,1]/(ns-1)*2-1,ring[:,0]/(nt-1)])]))
    P=np.concatenate(P); I=np.concatenate(I); w.add('nails',P,I,mat,np.concatenate(U),w=np.concatenate(W_))
def sky(P,N,V,T,dirs=210,S=1100,near=.0022):
    """the share of the light from all round that reaches each P (facing N) past the triangles V[T]"""
    if str(HEADPY) not in sys.path: sys.path.insert(0,str(HEADPY))
    from kit import rast
    lo,hi=V.min(0),V.max(0); c=(lo+hi)/2; r=np.linalg.norm(hi-lo)/2*1.02; k=S/(2*r); i=np.arange(dirs)+.5; ph=np.pi*(1+5**.5)*i; z=1-2*i/dirs; D=np.column_stack([np.cos(ph)*np.sqrt(1-z*z),z,np.sin(ph)*np.sqrt(1-z*z)]); acc=np.zeros(len(P)); wt=np.zeros(len(P))
    for w in D:
        a=np.cross(w,[0,1.,0] if abs(w[1])<.9 else [1.,0,0]); a/=np.linalg.norm(a); b=np.cross(w,a); M=np.stack([a,b,-w]); q=(V-c)@M.T; zb,_,_=rast(np.column_stack([q[:,0]*k+S/2,q[:,1]*k+S/2,q[:,2]]),T,S,S); co=N@w; m=co>.03; p=(P[m]+N[m]*near-c)@M.T; x=np.clip((p[:,0]*k+S/2).astype(int),0,S-1); y=np.clip((p[:,1]*k+S/2).astype(int),0,S-1); vis=p[:,2]<zb[y,x]+.0016+.0030*(1-co[m]); g=co[m]*(1. if w[1]>-.2 else .62); acc[m]+=vis*g; wt[m]+=g
    return acc/np.maximum(wt,1e-9)
def soften(a,t,n,k=8):
    """evened out over its mesh"""
    e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]); e=np.concatenate([e,e[:,::-1]]); A=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n)).tocsr(); L=diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
    for _ in range(k): a=a+(L@a-a)*.5
    return a
def light(w,u,I):
    """how open her skin `u` (triangles I) and each piece she wears is: for her skin what comes back; the pieces are told in their file"""
    # (her arms move most: they shade nothing but themselves, or the shade of an arm at her side would stay on her when it's lifted)
    # (her head over her neck and shoulders)
    from head import head
    h=w.h; H=head(h); V=[h.v[u]]; T=[I]; off=len(u); own={}
    for name,(p,t,_) in w.solid.items(): own[name]=(p,t); V.append(p); T.append(t+off); off+=len(p)
    sk=w.meta.get('skirt')
    if sk: g=np.array(sk['at']).reshape(sk['nv'],sk['nu'],3)/1000; V.append(g.reshape(-1,3)); T.append(grid(g,True)+off)
    top=len(np.concatenate(V)); hd=[]; n0=0
    for k in ('face','back'): hd.append(H[k]['t']+top+n0); n0+=len(H[k]['p']); V.append(H[k]['p'])
    V=np.concatenate(V); arm=sum(h.fam(s_+x) for s_ in ('Left','Right') for x in ('Arm','ForeArm','Hand'))[u]; isarm=np.zeros(len(V),bool); isarm[:len(u)]=arm>.55; off=len(u)
    net=np.zeros(len(V),bool)      # (a net you see through keeps no light out)
    for name,(p,t) in own.items(): isarm[off:off+len(p)]=name=='nails'; net[off:off+len(p)]=name=='veil'; off+=len(p)
    A=np.concatenate(T+hd); A=A[~net[A].any(1)]; k=isarm[A].all(1); body,arms=A[~isarm[A].any(1)],A[k]
    a0,a1=sky(h.v[u],h.n[u],V,body),sky(h.v[u],h.n[u],V,arms); m=ss(arm,.25,.8); a=soften(a0*(1-m)+a1*m,I,len(u),6); T=body
    for name,(p,t) in own.items():
        if name=='nails': continue
        n=normals(p,t); o=soften(sky(p,n,V,T,near=.0030),t,len(p),5); o=np.clip(o/.92,0,1); w.P.parts[name]['col']=w.P.put(np.repeat((.30+.70*o**1.15)[:,None],3,1))
    return np.clip(a/.93,0,1)
