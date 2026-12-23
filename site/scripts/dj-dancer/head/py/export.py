"""Everything the page needs, as one binary and a list of what's where."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import *; import json, pickle
d=ict(); v=np.load(R/'v5.npy').astype(np.float64); ex=list(d['ex']); E=pickle.load(open(R/'eyes.pkl','rb')); bk=np.load(R/'blink.npz')
import beauty, loops
# lipseal: the model's lips stand 0.4 mm apart at rest; hers touch
b0=d['v']; lev={i:0 for i in loops.HOLES[2]}; fr=list(loops.HOLES[2])
for k_ in range(1,14):
    nx=[]
    for i_ in fr:
        for j_ in loops.adj[i_]:
            if j_ not in lev: lev[j_]=k_; nx.append(j_)
    fr=nx
for i_,k_ in lev.items(): v[i_,1]+=(-1 if b0[i_,1]>-3.36-.0*abs(b0[i_,0]) else 1)*.034*np.exp(-((k_-6.7)/2.6)**2)
seal=v-np.load(R/'v5.npy'); wide=(d['exs'][ex.index('eyeWide_L')]+d['exs'][ex.index('eyeWide_R')]).astype(np.float64)*.52; v=v+wide; v0=v; v=beauty.shape(v0); E=beauty.eyes()
t,ft,src=tris(d['f'],d['ft']); mat=d['mat'][src]; nv=normals(v,t[:])
buf=bytearray(); meta={}
def put(name,a):
    a=np.ascontiguousarray(a); off=len(buf); buf.extend(a.tobytes()); buf.extend(b'\0'*((4-len(buf)%4)%4)); return dict(off=off,n=int(a.size),type={'float32':'f','uint32':'u','uint16':'h'}[a.dtype.name])
EX={}
def E_(n): return d['exs'][ex.index(n)].astype(np.float64)
# (her eyes stand a little wider than the photo's: a blink closes that too)
wl=wide*(d['v'][:,:1]>0); wr=wide*(d['v'][:,:1]<=0)
morphs={'blinkL':bk['blink_L']-wl,'blinkR':bk['blink_R']-wr,
 'soft':(E_('mouthSmile_L')+E_('mouthSmile_R'))*.62+(E_('mouthDimple_L')+E_('mouthDimple_R'))*.22+(E_('cheekSquint_L')+E_('cheekSquint_R'))*.25+(E_('mouthPress_L')+E_('mouthPress_R'))*.12,'smile':np.load(R/'smile.npy').astype(np.float64)-seal,'cheek':E_('cheekSquint_L')+E_('cheekSquint_R'),'squint':E_('eyeSquint_L')+E_('eyeSquint_R'),'browUp':E_('browInnerUp_L')+E_('browInnerUp_R'),'browOut':E_('browOuterUp_L')+E_('browOuterUp_R'),
 'open':E_('jawOpen'),'upper':E_('mouthUpperUp_L')+E_('mouthUpperUp_R'),'lower':E_('mouthLowerDown_L')+E_('mouthLowerDown_R'),'stretch':E_('mouthStretch_L')+E_('mouthStretch_R'),'dimple':E_('mouthDimple_L')+E_('mouthDimple_R'),'pucker':E_('mouthPucker'),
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
