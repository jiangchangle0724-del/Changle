"""Her measurements, from the body fit.py made: python3 size.py"""
from tube import *
from scipy.spatial import ConvexHull
h=Her(); arms=h.fam('LeftArm')+h.fam('LeftForeArm')+h.fam('LeftHand')+h.fam('RightArm')+h.fam('RightForeArm')+h.fam('RightHand')+h.w('LeftShoulder','RightShoulder')*0
ok=(arms<.4)&h.on; f=h.t[ok[h.t].all(1)]; P,_,_=sample(h.v,f,400000,3)
def ring(P,y,dy=.004):
    s=P[np.abs(P[:,1]-y)<dy][:,[0,2]]; c=ConvexHull(s); q=s[c.vertices]; return np.linalg.norm(np.roll(q,-1,0)-q,axis=1).sum(),np.ptp(s[:,0]),np.ptp(s[:,1])
print('tall',h.v[h.on][:,1].max().round(3))
ys=np.arange(.86,1.44,.02)
for y in ys: r=ring(P,y); print(f'{y:.2f} round {r[0]*100:5.1f}  wide {r[1]*100:4.1f}  deep {r[2]*100:4.1f}')
for n,b,ks in (('thigh',('LeftUpLeg',),(.90,.86,.80,.70,.62)),('calf',('LeftLeg',),(.50,.42,.36,.28,.20)),('upper arm',('LeftArm',),(1.30,1.25,1.2)),('neck',('Neck','Head'),(1.46,1.48,1.50))):
    m=(h.w(*b)>.45)&h.on; Q,_,_=sample(h.v,h.t[m[h.t].all(1)],120000,4)
    for y in ks:
        try: r=ring(Q,y); print(n,y,(r[0]*100).round(1))
        except Exception as e: print(n,y,'-')
v=h.v[h.on]; 
for y in (1.36,1.38,1.40,1.42,1.44,1.46,1.48): s=v[np.abs(v[:,1]-y)<.006]; print('across at',y,(np.ptp(s[:,0])*100).round(1))
