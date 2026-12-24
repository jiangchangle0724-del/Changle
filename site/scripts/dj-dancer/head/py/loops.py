"""The model's own lines: lid edges, lips' outer and inner line, as closed rings of vertices."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import *
import heapq
d=ict(); v0=d['v']
F=d['f'][:9230]
L68=[1225,1888,1052,367,1719,1722,2199,1447,966,3661,4390,3927,3924,2608,3272,4088,3443,268,493,1914,2044,1401,3615,4240,4114,2734,2509,978,4527,4942,4857,1140,2075,1147,4269,3360,1507,1542,1537,1528,1518,1511,3742,3751,3756,3721,3725,3732,5708,5695,2081,0,4275,6200,6213,6346,6461,5518,5957,5841,5702,5711,5533,6216,6207,6470,5517,59]
adj=[set() for _ in range(9409)]
for q in F:
    q=[x for x in q if x>=0]
    for a,b in zip(q,q[1:]+q[:1]): adj[a].add(b); adj[b].add(a)
def path(a,b):
    D={a:0}; P={}; h=[(0,a)]
    while h:
        c,x=heapq.heappop(h)
        if x==b: break
        if c>D[x]: continue
        for y in adj[x]:
            e=c+np.linalg.norm(v0[x]-v0[y])
            if e<D.get(y,1e9): D[y]=e; P[y]=x; heapq.heappush(h,(e,y))
    o=[b]
    while o[-1]!=a: o.append(P[o[-1]])
    return o[::-1]
def ring(ids):
    o=[]
    for a,b in zip(ids,ids[1:]+ids[:1]): o+=path(a,b)[:-1]
    return o
LIP_OUT=ring(L68[48:60]); LIP_IN=ring(L68[60:68]); EYE_R=ring(L68[36:42]); EYE_L=ring(L68[42:48])
# boundary edges of the face part: the mouth and eye holes
from collections import Counter
ec=Counter()
for q in F:
    q=[x for x in q if x>=0]
    for a,b in zip(q,q[1:]+q[:1]): ec[(min(a,b),max(a,b))]+=1
bd=[e for e,c in ec.items() if c==1]
nb={}
for a,b in bd: nb.setdefault(a,[]).append(b); nb.setdefault(b,[]).append(a)
seen=set(); HOLES=[]
for s in nb:
    if s in seen: continue
    o=[s]; seen.add(s); x=s
    while True:
        n=[y for y in nb[x] if y not in seen]
        if not n: break
        x=n[0]; seen.add(x); o.append(x)
    HOLES.append(o)
if __name__=='__main__':
    print('lip out',len(LIP_OUT),'in',len(LIP_IN),'eyes',len(EYE_R),len(EYE_L))
    for h in HOLES: print(len(h),v0[h].mean(0).round(2),v0[h].min(0).round(2),v0[h].max(0).round(2))
