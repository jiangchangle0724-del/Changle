"""ICT-FaceKit's OBJ files as one .npz: neutral, 100 identity shapes, 53 expressions, faces, UVs."""
import numpy as np, os, json, sys
sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import R
D=str(R/'ICT-FaceKit/FaceXModel')+'/'
def verts(p):
    v=[]
    with open(p) as f:
        for l in f:
            if l.startswith('v '):
                a=l.split(); v.append((float(a[1]),float(a[2]),float(a[3])))
            elif v and not l.startswith('v'): 
                if l.startswith('f'): break
    return np.array(v,np.float32)
def full(p):
    v=[];vt=[];f=[];ft=[];g=[];cur=''
    for l in open(p):
        a=l.split()
        if not a: continue
        if a[0]=='v': v.append([float(x) for x in a[1:4]])
        elif a[0]=='vt': vt.append([float(x) for x in a[1:3]])
        elif a[0] in('usemtl','g','o'): cur=a[0]+':'+(a[1] if len(a)>1 else '')
        elif a[0]=='f':
            t=[x.split('/') for x in a[1:]]
            f.append([int(x[0])-1 for x in t]+[-1]*(4-len(t))); ft.append([int(x[1])-1 for x in t]+[-1]*(4-len(t))); g.append(cur)
    return np.array(v,np.float32),np.array(vt,np.float32),np.array(f),np.array(ft),g
v,vt,f,ft,g=full(D+'generic_neutral_mesh.obj')
print(v.shape,vt.shape,f.shape,(f[:,3]<0).sum(),v.min(0),v.max(0)); print('uv',vt.min(0),vt.max(0)); print(sorted(set(g)))
ids=np.stack([verts(D+f'identity{i:03d}.obj')-v for i in range(100)])
ex=sorted(x[:-4] for x in os.listdir(D) if x.endswith('.obj') and not x.startswith(('identity','generic')))
exs=np.stack([verts(D+e+'.obj')-v for e in ex])
print(ids.shape,exs.shape,ex)
np.savez(R/'ict.npz',v=v,vt=vt,f=f,ft=ft,ids=ids.astype(np.float32),exs=exs.astype(np.float32),ex=np.array(ex),mat=np.array(g))
print(json.dumps({k:(len(x) if hasattr(x,'__len__') else x) for k,x in json.load(open(D+'vertex_indices.json')).items()})[:600])
