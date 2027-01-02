"""Everything the page needs, as one binary and a list of what's where."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import *; import json, pickle
d=ict(); v=np.load(R/'v6.npy').astype(np.float64); ex=list(d['ex']); E=pickle.load(open(R/'eyes.pkl','rb')); bk=np.load(R/'blink.npz')
import beauty, loops
WIDE=.045   # how much wider than the photo's her eyes stand open (Dec 24: hardly; at .12 she stared)
# lipseal: the model's lips stand 0.4 mm apart at rest; hers touch
b0=d['v']; lev={i:0 for i in loops.HOLES[2]}; fr=list(loops.HOLES[2])
for k_ in range(1,14):
    nx=[]
    for i_ in fr:
        for j_ in loops.adj[i_]:
            if j_ not in lev: lev[j_]=k_; nx.append(j_)
    fr=nx
for i_,k_ in lev.items(): v[i_,1]+=(-1 if b0[i_,1]>-3.36-.0*abs(b0[i_,0]) else 1)*.050*np.exp(-((k_-6.7)/2.6)**2)
seal=v-np.load(R/'v6.npy'); wide=(d['exs'][ex.index('eyeWide_L')]+d['exs'][ex.index('eyeWide_R')]).astype(np.float64)*WIDE; v=v+wide; v0=v; v=beauty.shape(v0); E=beauty.eyes()
CURL=.62      # how far up her lashes curl (the model's stand straight out: from in front there were none to see)
t,ft,src=tris(d['f'],d['ft']); mat=d['mat'][src]
k_=mat=='usemtl:M_EyeLashes'; la,lf=t[k_].ravel(),ft[k_].ravel(); lu=d['vt'][lf]; up_=lu[:,1]>.5; r_=np.where(up_,(np.ceil((lu[:,1]-.516)/.166+1e-3)*.166+.516-.026-lu[:,1])/.14,0); r_=np.clip(np.where(up_,(np.array([.988,.822,.656])[np.clip(((.99-lu[:,1])/.166).astype(int),0,2)]-lu[:,1])/.14,0),0,1)
cu={}
for i_,s_,u_ in zip(la,r_,up_): cu[i_]=(s_,u_)
li=np.array(list(cu)); ls=np.array([cu[i][0] for i in li]); q=v[li]; sd=np.sign(q[:,0]); o_=np.clip((np.abs(q[:,0])-1.6)/3.4,0,1); v[li]=q+np.column_stack([sd*ls**1.4*(.02+.20*o_),CURL*ls**1.7*(.72+.28*np.sin(np.pi*np.clip(o_,0,1)*.8+.3)),-.16*ls**2])
nv=normals(v,t[:])
buf=bytearray(); meta={}
def put(name,a):
    a=np.ascontiguousarray(a); off=len(buf); buf.extend(a.tobytes()); buf.extend(b'\0'*((4-len(buf)%4)%4)); return dict(off=off,n=int(a.size),type={'float32':'f','uint32':'u','uint16':'h'}[a.dtype.name])
EX={}
def E_(n): return d['exs'][ex.index(n)].astype(np.float64)
# (the smile as the photo had it pulled a little to one side: both halves the same)
from scipy.spatial import cKDTree as _K; _j=_K(d['v'].astype(float)*[-1,1,1]).query(d['v'].astype(float))[1]; SM=np.load(R/'smile.npy').astype(np.float64); SM=(SM+SM[_j]*[-1,1,1])/2
# (if her eyes stand wider than the photo's, a blink closes that too)
wl=wide*(d['v'][:,:1]>0); wr=wide*(d['v'][:,:1]<=0)
morphs={'blinkL':bk['blink_L']-wl,'blinkR':bk['blink_R']-wr,
 'soft':(E_('mouthSmile_L')+E_('mouthSmile_R'))*.62+(E_('mouthDimple_L')+E_('mouthDimple_R'))*.22+(E_('cheekSquint_L')+E_('cheekSquint_R'))*.25+(E_('mouthPress_L')+E_('mouthPress_R'))*.12,'smile':SM-seal,'cheek':E_('cheekSquint_L')+E_('cheekSquint_R'),'squint':E_('eyeSquint_L')+E_('eyeSquint_R'),'browUp':E_('browInnerUp_L')+E_('browInnerUp_R'),'browOut':E_('browOuterUp_L')+E_('browOuterUp_R'),
 'open':E_('jawOpen'),'upper':E_('mouthUpperUp_L')+E_('mouthUpperUp_R'),'lower':E_('mouthLowerDown_L')+E_('mouthLowerDown_R'),'stretch':E_('mouthStretch_L')+E_('mouthStretch_R'),'dimple':E_('mouthDimple_L')+E_('mouthDimple_R'),'pucker':E_('mouthPucker'),
 # (only her films have these: one side at a time, her lower lip caught in her teeth, brows that frown)
 'smileL':E_('mouthSmile_L')*.9+E_('mouthDimple_L')*.35+E_('cheekSquint_L')*.55,'smileR':E_('mouthSmile_R')*.9+E_('mouthDimple_R')*.35+E_('cheekSquint_R')*.55,'squintL':E_('eyeSquint_L')+E_('cheekSquint_L')*.5,'squintR':E_('eyeSquint_R')+E_('cheekSquint_R')*.5,'browOutL':E_('browOuterUp_L'),'browOutR':E_('browOuterUp_R'),'browDown':E_('browDown_L')+E_('browDown_R'),'rollLow':E_('mouthRollLower'),'funnel':E_('mouthFunnel'),
 'lookD':E_('eyeLookDown_L')+E_('eyeLookDown_R'),'lookU':E_('eyeLookUp_L')+E_('eyeLookUp_R'),'close':E_('mouthClose')}
morphs={k:beauty.morph(v0,q.astype(float)) for k,q in morphs.items()}
def part(name,mats,uoff=0,flip=False):
    k=np.isin(mat,mats); T,F=t[k],ft[k]
    # one vertex a (place, map place) pair
    key=T.ravel().astype(np.int64)*100000+F.ravel(); u,inv=np.unique(key,return_inverse=True); vi=(u//100000).astype(int); ti=(u%100000).astype(int)
    uv=d['vt'][ti]-[uoff,0]; idx=inv.reshape(-1,3).astype(np.uint32)
    m={'pos':put('p',v[vi].astype(np.float32)),'nor':put('n',nv[vi].astype(np.float32)),'uv':put('u',uv.astype(np.float32)),'idx':put('i',idx),'morph':{}}
    ho=np.ones(len(v)); 
    if (R/'hair_ao.npy').exists():
        ho[:11248]=np.load(R/'hair_ao.npy'); b0_=d['v'][:11248]; pl_=np.exp(-((b0_[:,0]-.9)/.7)**2)*(b0_[:,1]>9.5); ho[:11248]=np.maximum(ho[:11248],.86*pl_)     # the parting's thin line of skin isn't in shade
    m['ho']=put('h',ho[vi].astype(np.float32))
    for mn,dv in morphs.items():
        q=dv[vi].astype(np.float32)
        if np.abs(q).max()<.004: continue
        nn=(normals(v+dv,t)-nv)[vi].astype(np.float32); m['morph'][mn]=dict(p=put('m',q),n=put('mn',nn))
    meta[name]=m; return vi
part('face',['usemtl:M_Face']); part('back',['usemtl:M_BackHead'],1); part('tear',['usemtl:M_LacrimalFluid'],4); part('lash',['usemtl:M_EyeLashes'],6); part('occ',['usemtl:M_EyeOcclusion'],0)
# her teeth, gums and tongue (teeth.py): the lower ones go with the jaw
from scipy.spatial import cKDTree
Z=np.load(R/'teeth.npz'); W_=__import__('pickle').load(open(R/'smile_cam.pkl','rb'))['w']; TV=Z['V']; low=np.unique(d['f'][d['mat']=='usemtl:M_Teeth']); low=low[(low>=0)&(np.abs(d['exs'][ex.index('jawOpen')][low]).max(1)>.5)]; dj,jj=cKDTree(v0[low]).query(TV,k=12); wj=1/(dj+.2)**2; wj/=wj.sum(1,keepdims=True); jaw=(E_('jawOpen')[low][jj]*wj[...,None]).sum(1)*Z['J'][:,None]; tv=beauty.shape(TV); tn=normals(tv,Z['I']); m={'pos':put('p',tv.astype(np.float32)),'nor':put('n',tn.astype(np.float32)),'uv':put('u',np.zeros((len(tv),2),np.float32)),'col':put('c',Z['C'].astype(np.float32)),'idx':put('i',Z['I'].astype(np.uint32)),'morph':{}}
for mn,k_ in (('open',1.),('smile',float(W_['jawOpen']))): q=beauty.morph(TV,jaw*k_).astype(np.float32); m['morph'][mn]=dict(p=put('m',q),n=put('mn',(normals(tv+q,Z['I'])-tn).astype(np.float32)))
meta['teeth']=m
meta['eye']=dict(L=E['c']['L'].tolist(),R=E['c']['R'].tolist(),r=float(E['r']),iris=float(E['iris']))
open(R/'web/head.bin','wb').write(bytes(buf)); json.dump(meta,open(R/'web/head.json','w')); print(len(buf)/1e6,'MB',{k:meta[k]['idx']['n']//3 for k in meta if k!='eye'},{k:list(meta[k]['morph']) for k in ('face','teeth','lash')})
