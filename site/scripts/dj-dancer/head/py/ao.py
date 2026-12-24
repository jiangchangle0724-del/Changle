"""How much sky each spot of her sees (shade in the creases), from 300 directions; and the map of where she's
shiny, where light comes through, and her pores."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from skin import *; import beauty, os
v=np.load(R/'v6.npy'); vb=beauty.shape(v); n_=1024
def sky(part,off,extra=None,dirs=300):
    T,F=t[mat==part],ft[mat==part]; uv=d['vt']-[off,0]; p=np.column_stack([uv[:,0]*n_,(1-uv[:,1])*n_,np.zeros(len(uv))]); zb,ti,bc=rast(p,F,n_,n_); on=ti>=0; nv=normals(vb,t); X=interp(ti,bc,T,vb.astype(np.float32))[on].astype(np.float64); nr=interp(ti,bc,T,nv.astype(np.float32))[on].astype(np.float64); nr/=np.linalg.norm(nr,axis=1,keepdims=True)
    tt=t[~np.isin(mat,['usemtl:M_EyeLashes','usemtl:M_EyeOcclusion','usemtl:M_LacrimalFluid','usemtl:M_EyeBlend'])]; V=vb
    i=np.arange(dirs)+.5; ph=np.pi*(1+5**.5)*i; z=1-2*i/dirs; D=np.column_stack([np.cos(ph)*np.sqrt(1-z*z),np.sin(ph)*np.sqrt(1-z*z),z]); acc=np.zeros(len(X)); wt=np.zeros(len(X)); S_=640
    for w in D:
        a=np.cross(w,[0,1,0] if abs(w[1])<.9 else [1,0,0]); a/=np.linalg.norm(a); b_=np.cross(w,a); M=np.stack([a,b_,-w]); P=(V-[0,-2,2])@M.T; sc=S_/46.; q=np.column_stack([P[:,0]*sc+S_/2,P[:,1]*sc+S_/2,P[:,2]]); zz,_,_=rast(q,tt,S_,S_)
        c=nr@w; k=c>.02; Y=(X[k]-[0,-2,2])@M.T; xi=np.clip((Y[:,0]*sc+S_/2).astype(int),0,S_-1); yi=np.clip((Y[:,1]*sc+S_/2).astype(int),0,S_-1); vis=Y[:,2]<zz[yi,xi]+.12+.25*(1-c[k]); wgt=c[k]*(1.15 if w[1]>-.3 else .7); acc[k]+=vis*wgt; wt[k]+=wgt
    o=np.ones((n_,n_),np.float32); o[on]=acc/np.maximum(wt,1e-6); m=on.astype(np.float32); o=np.where(on,o,spread(np.repeat((o*m)[...,None],3,2),m,3,6)[...,0]); return cv2.GaussianBlur(o,(0,0),1.2),on
if __name__=='__main__':
    ao,on=sky('usemtl:M_Face',0); aob,_=sky('usemtl:M_BackHead',1); np.savez_compressed(R/'ao.npz',face=ao,back=aob)
    cv2.imwrite(str(R/'ref/ao.jpg'),np.concatenate([ao,aob],1)*255); print(ao[on].min(),np.median(ao[on]))
