"""Her body, from MakeHuman's public-domain base mesh: a slim young woman, set on the dancer's own skeleton (the one all
her dances are for), in heels. Under the clothes she's a plain shop-window figure: nothing there is ever drawn."""
import json, gzip, subprocess, numpy as np
from pathlib import Path
from functools import lru_cache
from paths import BODY as W, MPFB as REPO, HERE
def git(p): 
    f=W/'cache'/p.replace('/','_'); f.parent.mkdir(exist_ok=True)
    if not f.exists(): f.write_bytes(subprocess.run(['git','-C',REPO,'show','HEAD:'+p],capture_output=True,check=True).stdout)
    return f.read_bytes()
MH={'base.obj':'3dobjs/base.obj','basemesh_vertex_groups.json':'mesh_metadata/basemesh_vertex_groups.json','rig.mixamo.json':'rigs/standard/rig.mixamo.json','weights.mixamo.json':'rigs/standard/weights.mixamo.json'}
def mhfile(n):
    f=W/n
    if not f.exists(): f.write_bytes(git('src/mpfb/data/'+MH[n]))
    return f
def base():
    v=[];uv=[];f=[];ft=[];g=[];cur=''
    for l in mhfile('base.obj').read_text().splitlines():
        s=l.split()
        if not s: continue
        if s[0]=='v': v.append([float(x) for x in s[1:4]])
        elif s[0]=='vt': uv.append([float(x) for x in s[1:3]])
        elif s[0]=='g': cur=s[1]
        elif s[0]=='f':
            a=[x.split('/') for x in s[1:]]; f.append([int(x[0])-1 for x in a]+([int(a[0][0])-1] if len(a)==3 else [])); ft.append([int(x[1])-1 for x in a]+([int(a[0][1])-1] if len(a)==3 else [])); g.append(cur)
    return np.array(v),np.array(uv),np.array(f),np.array(ft),np.array(g)
def target(v,name,k):
    if not k: return
    for l in gzip.decompress(git(f'src/mpfb/data/targets/{name}.target.gz')).decode().splitlines():
        if not l or l[0]=='#': continue
        i,x,y,z=l.split(); v[int(i)]+=k*np.array([float(x),float(y),float(z)])
# (Steve on Dec 22: "性感美丽的中国网红身材长相": a small waist, round hips, full thighs over slim calves, a slim neck)
HER={'torso/measure-waist-circ-decr':.42,'torso/measure-hips-circ-incr':.36,'buttocks/buttocks-volume-incr':.55,'torso/measure-underbust-circ-decr':.35,'breast/breast-dist-decr':.55,'breast/breast-trans-up':.35,'stomach/stomach-tone-incr':.35,'legs/measure-thigh-circ-incr':.30,'legs/measure-knee-circ-decr':.30,'feet/measure-ankle-circ-decr':.25,'neck/measure-neck-circ-decr':.35,'hands/l-hand-scale-decr':.25,'hands/r-hand-scale-decr':.25}
def shape(asian=.55,muscle=.42,weight=.36,height=.62,ideal=.85,cup=.72,firm=.80,extra=HER):
    """MakeHuman's own mixing of its big shapes (each name's share is the product of its parts')"""
    v,uv,f,ft,g=base(); v=v.copy()
    for r,k in (('asian',asian),('caucasian',1-asian)): target(v,f'macrodetails/{r}-female-young',k)
    def three(x,lo,mid,hi): return [(lo,max(0,1-2*x)),(mid,1-abs(2*x-1)),(hi,max(0,2*x-1))]
    M=three(muscle,'minmuscle','averagemuscle','maxmuscle'); Wt=three(weight,'minweight','averageweight','maxweight')
    for m,a in M:
        for w,b in Wt:
            if a*b<=0: continue
            target(v,f'macrodetails/universal-female-young-{m}-{w}',a*b)
            h=2*height-1; target(v,f"macrodetails/height/female-young-{m}-{w}-{'max' if h>0 else 'min'}height",a*b*abs(h))
            p=2*ideal-1; target(v,f"macrodetails/proportions/female-young-{m}-{w}-{'ideal' if p>0 else 'uncommon'}proportions",a*b*abs(p))
            for c,ck in three(cup,'mincup','averagecup','maxcup'):
                for fi,fk in three(firm,'minfirmness','averagefirmness','maxfirmness'):
                    if ck*fk*a*b<=0 or (c=='averagecup' and fi=='averagefirmness'): continue
                    target(v,f'breast/female-young-{m}-{w}-{c}-{fi}',a*b*ck*fk)
    for n,k in extra.items(): target(v,n,k)
    return v*.1,uv,f,ft,g
def rig():
    b=json.loads(mhfile('rig.mixamo.json').read_text())['bones']; return {k.split(':')[1]:x for k,x in b.items()}
def joints(v):
    r=rig(); G=json.loads(mhfile('basemesh_vertex_groups.json').read_text())
    def P(s):
        k=s['strategy']
        if k=='CUBE': return np.concatenate([v[a:b+1] for a,b in G[s['cube_name']]]).mean(0)
        if k=='VERTEX': return v[s['vertex_index']]
        return v[s['vertex_indices']].mean(0)
    return {k:(P(x['head']),P(x['tail'])) for k,x in r.items()},{k:(x['parent'] or '').split(':')[-1] for k,x in r.items()}
def weights(n=19158):
    w=json.loads(mhfile('weights.mixamo.json').read_text())['weights']; names=[k.split(':')[1] for k in w]; A=np.zeros((n,len(names)),np.float32)
    for j,k in enumerate(w):
        for i,x in w[k]: A[i,j]=x
    s=A.sum(1,keepdims=True); return names,A/np.maximum(s,1e-9)
if __name__=='__main__':
    v,uv,f,ft,g=shape(); b=np.unique(f[g=='body']); print('body',len(b),'quads',(g=='body').sum(),'tall',np.ptp(v[b],0).round(3),'feet at',v[b][:,1].min().round(3))
    J,par=joints(v); T=json.load(open(HERE/'joints-her.json')); y0=v[b][:,1].min()
    for k in ('Hips','Spine','Spine1','Spine2','Neck','Head','LeftShoulder','LeftArm','LeftForeArm','LeftHand','LeftHandMiddle1','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase'): print(k.ljust(16),(J[k][0]-[0,y0,0]).round(3),np.round(T[k]['p'],3))
    nm,A=weights(); print(len(nm),'bones; body verts with no weight',(A[b].sum(1)<.5).sum())
