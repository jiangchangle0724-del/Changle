"""Front and side joined into one skin; see bake.py."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from bake import *
def sm(a,lo,hi): x=np.clip((a-lo)/(hi-lo),0,1); return x*x*(3-2*x)
def blur(a,s):
    """a Gaussian blur; a wide one done small and brought back up"""
    f=max(1,int(2**np.floor(np.log2(max(s,1)/5.)))); 
    if f==1: return cv2.GaussianBlur(a.astype(np.float32),(0,0),s,borderType=cv2.BORDER_REFLECT)
    h,w=a.shape[:2]; q=cv2.resize(a.astype(np.float32),(max(w//f,4),max(h//f,4)),interpolation=cv2.INTER_AREA); q=cv2.GaussianBlur(q,(0,0),s/f,borderType=cv2.BORDER_REFLECT)
    return cv2.resize(q,(w,h),interpolation=cv2.INTER_CUBIC)
def nconv(a,w,s):
    """a, smoothed by s where w says it's known, and carried on beyond"""
    b=blur(a*(w[...,None] if a.ndim==3 else w),s); q=blur(w,s)
    return b/np.maximum(q,1e-6)[...,None] if a.ndim==3 else b/np.maximum(q,1e-6)
def spread(a,w,s0=6,n=8):
    """push-pull: the unknown filled from the nearest known, coarser and coarser"""
    out=a*w[...,None]; know=w.copy(); s=s0
    for i in range(n):
        f=nconv(a,w,s); q=blur(w,s); k=sm(q,.02,.2)*(1-know); out+=f*k[...,None]; know=np.clip(know+k,0,1); s*=1.9
    return out/np.maximum(know,1e-6)[...,None]
def bands(a,b,m,n=6):
    """a and b joined along m, each fineness over its own width (a Laplacian pyramid)"""
    ga,gb,gm=[a.astype(np.float32)],[b.astype(np.float32)],[m.astype(np.float32)]
    for i in range(n): ga.append(cv2.pyrDown(ga[-1])); gb.append(cv2.pyrDown(gb[-1])); gm.append(cv2.pyrDown(gm[-1]))
    o=ga[n]*gm[n][...,None]+gb[n]*(1-gm[n][...,None])
    for i in range(n-1,-1,-1):
        sz=(ga[i].shape[1],ga[i].shape[0]); la=ga[i]-cv2.pyrUp(ga[i+1],dstsize=sz); lb=gb[i]-cv2.pyrUp(gb[i+1],dstsize=sz); o=cv2.pyrUp(o,dstsize=sz)+la*gm[i][...,None]+lb*(1-gm[i][...,None])
    return o
def feature_masks():
    """on the UV map: lips, brows, the eyes' surrounds (from the model's own lines and the photo)"""
    uv=np.zeros((9409,2)); q=ft[mat=='usemtl:M_Face']; uv[t[mat=='usemtl:M_Face'].ravel()]=d['vt'][q.ravel()]
    px=lambda ids: np.column_stack([uv[ids,0]*N,(1-uv[ids,1])*N]).astype(np.int32)
    lips=np.zeros((N,N),np.uint8); cv2.fillPoly(lips,[px(loops.LIP_OUT)],255)
    return uv,px,lips>0
if __name__=='__main__':
    T,ti,bc=uvrast('usemtl:M_Face',0); on=ti>=0; nv=normals(v,t); X=over(T,ti,bc,v); nr=over(T,ti,bc,nv); nr/=np.maximum(np.linalg.norm(nr,axis=2,keepdims=True),1e-6)
    front,side=rd('front.png'),rd('side.png')
    cf,ff,sf=project(front,C[0],X,nr,v); cs,fs,ss=project(side,C[1],X,nr,v)
    er=lambda m,k: cv2.erode(m.astype(np.uint8),np.ones((k,k),np.uint8))>0
    sf&=on; ss&=on; sf=er(sf,7); ss=er(ss,7)
    # nothing of the backdrop: grey pixels at the outline are not hers
    G0=float(np.median(front[10:90,10:90,1])); G0=G0/255 if G0>2 else G0; grey=lambda c: (np.abs(c[...,0]-c[...,2])<.045)&(np.abs(c[...,1]-G0)<.12)
    sf&=~cv2.dilate(grey(cf).astype(np.uint8),np.ones((5,5),np.uint8)).astype(bool)|(ff>.6); ss&=~cv2.dilate(grey(cs).astype(np.uint8),np.ones((5,5),np.uint8)).astype(bool)|(fs>.6)
    wf=np.where(sf,sm(ff,.12,.55),0); ws=np.where(ss,sm(fs,.15,.6),0)
    uv,px,lips=feature_masks()
    # the side photo's own eye, lashes, brow start and lips stay out
    er_c=uv[loops.HOLES[0]].mean(0); el_c=uv[loops.HOLES[1]].mean(0); eyeL=max((er_c,el_c),key=lambda p:p[0]); yy,xx=np.mgrid[0:N,0:N]
    e2=((xx-eyeL[0]*N)/(.150*N))**2+((yy-(1-eyeL[1]-.045)*N)/(.115*N))**2; ws=ws*sm(e2,.85,1.25); ws*=1-cv2.GaussianBlur(cv2.dilate(lips.astype(np.uint8),np.ones((61,61),np.uint8)).astype(np.float32),(0,0),12)
    ws*=sm(xx/N,.50,.60)        # (her other half isn't in it)
    # (the middle of her face is the front photo's alone: the side photo's own nostril and mouth corner, a few
    # millimetres off, would be drawn a second time beside them)
    ws*=np.maximum(sm(np.abs(X[...,0]),4.4,5.9),sm(-X[...,1],7.4,8.8))
    # both sides from the one photo, mirrored
    S=np.where((xx<N/2)[...,None],cs[:,::-1],cs); wS=np.where(xx<N/2,ws[:,::-1],ws)
    # its colour to the front's, smoothly, where both see the same skin
    skin=lambda c: (c[...,0]-c[...,2]>.09)&(c[...,0]>.45)
    both=((wf>.35)&(wS>.35)&skin(cf)&skin(S)).astype(np.float32); lr=np.log(np.clip(cf,.03,1))-np.log(np.clip(S,.03,1)); g=nconv(lr,both,40.); g2=nconv(lr,both,150.); q=blur(both,40.); kk=sm(q,.01,.15)[...,None]; g=g*kk+g2*(1-kk)
    q2=blur(both,150.); g*=sm(q2,1e-4,.02)[...,None]
    print('side against front, times',np.exp(g[both>0].mean(0)).round(3))
    S=np.clip(S*np.exp(g),0,1.2)
    # who draws where: the front in the middle of the face, the side by the ears, the jaw's side and the neck's
    m=wf/(wf+wS+1e-6); m=np.where((wf<.02)&(wS<.02),.5,m); m=cv2.GaussianBlur(sm(m,.35,.65).astype(np.float32),(0,0),5)
    m=np.where(wS<.02,1.,np.where(wf<.02,0.,m))
    know=np.clip(np.maximum(wf,wS)*4,0,1)*on
    A=spread(np.where((wf>.03)[...,None],cf,0),np.clip((wf-.03)*8,0,1)); B=spread(np.where((wS>.03)[...,None],S,0),np.clip((wS-.03)*8,0,1))
    both_=bands(A,B,m,5); col=spread(both_,know)
    np.savez_compressed(R/'skin1.npz',col=(np.clip(col,0,1)*65535).astype(np.uint16),know=(know*255).astype(np.uint8),m=(m*255).astype(np.uint8),on=on)
    cv2.imwrite(str(R/'ref/skin1.jpg'),(np.clip(np.where(on[...,None],col,.2),0,1)*255)[::2,::2,::-1],[1,92]); cv2.imwrite(str(R/'ref/skin1m.jpg'),np.concatenate([know*255,m*255],1)[::4,::4])
