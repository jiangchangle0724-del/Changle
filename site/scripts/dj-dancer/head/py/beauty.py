"""Small sculpting on top of the fit (Dec 24; Steve: "我要她看起来很惊艳美丽，逼真，细节", calm and classical rather than wide-eyed):
long almond eyes, their outer corners a touch up; a finer nose; an oval from cheekbone to chin; a small mouth, its corners up;
a higher crown; and her head seated on her neck as the photo saw it (it was taken from 9.6 degrees above the model's own
level: set on her neck without that, she looked at the room down her nose). Everything at the eye goes together."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import *; import pickle
E=pickle.load(open(R/'eyes.pkl','rb'))
def s(a,lo,hi): x=np.clip((a-lo)/(hi-lo),0,1); return x*x*(3-2*x)
# the eyes: the ball's size, the lids' length and height over it, their tilt; then the face's
EYE,LONG,TALL,TILT=1.10,1.035,1.045,np.radians(2.6)
SLIM,BONE,CHIN,NOSE,MOUTH,EARS,TOP,SEAT=.10,.050,.09,.20,.03,.42,.95,np.radians(8.4)
def seat(q):
    """her head forward on her neck: all of it down to her jaw, the neck bending under it"""
    y,z=q[...,1],q[...,2]; jaw=s(z,-1.6,6.6); k=SEAT*s(y,-11.4-1.2*jaw,-3.4-4.4*jaw); y0,z0=-3.3,.4; c,n=np.cos(k),np.sin(k); o=q.copy()
    o[...,1]=y0+(y-y0)*c-(z-z0)*n; o[...,2]=z0+(z-z0)*c+(y-y0)*n; return o
def shape(p):
    """a place on her to where it goes"""
    q=np.array(p,float).copy()
    for sd,c in E['c'].items():
        d=q-c; r=np.linalg.norm(d*[.85,1.,.8],axis=-1); k=1-s(r,1.75,3.3); far=np.linalg.norm(d,axis=-1,keepdims=True); t=TILT*(1 if c[0]>0 else -1)
        e=d*[LONG,TALL,1.]; e=np.stack([e[...,0]*np.cos(t)-e[...,1]*np.sin(t),e[...,0]*np.sin(t)+e[...,1]*np.cos(t),e[...,2]],-1); e*=EYE*far/np.maximum(np.linalg.norm(e,axis=-1,keepdims=True),1e-9); q=q+(e-d)*k[...,None]
    y=q[...,1]; w=s(-y,-1.8,4.4)*(1-s(-y,8.8,11.5)); fr=s(q[...,2],-2.5,3.0); q[...,0]*=1-SLIM*w*fr
    m_=s(y,-4.2,-.5)*(1-s(y,3.5,6.5))*s(np.abs(q[...,0]),3.6,6.2)*s(q[...,2],-1.,4.); q[...,0]*=1-BONE*m_
    c=np.exp(-((y+6.9)/1.7)**2)*s(q[...,2],5.5,9.); q[...,0]*=1-CHIN*c
    n=np.exp(-(np.maximum(np.abs(q[...,0])-1.5,0)/.55)**2)*s(y,-1.4,-.3)*(1-s(y,1.6,3.2))*s(q[...,2],8.6,10.2); q[...,0]*=1-NOSE*n
    # her mouth: a little smaller, its corners a touch up
    u=np.exp(-((y+2.95)/1.05)**2)*s(q[...,2],6.2,8.2); q[...,0]*=1-MOUTH*u; q[...,1]+=.075*np.exp(-((np.abs(q[...,0])-2.3)/.6)**2)*u
    # her ears closer to her head (hair lies over them)
    x=np.abs(q[...,0]); ear=s(x,7.3,8.3)*(1-s(q[...,2],2.6,3.6))*s(y,-4.6,-3.4)*(1-s(y,4.6,5.6))*s(q[...,2],-4.6,-3.4); q[...,0]=np.sign(q[...,0])*(x-(x-7.35)*EARS*ear)
    # her crown higher, the back of her head rounder
    q[...,1]+=TOP*s(y,9.8,13.2)-.30*s(y,6.4,9.8)*(1-s(y,9.8,12.)); q[...,2]-=.45*s(-q[...,2],1.5,8.)*s(y,-3.,6.)
    return seat(q)
def morph(p,dv):
    """a face's move, on the reshaped head"""
    return shape(p+dv)-shape(p)
def eyes(): return dict(c={k:shape(np.array(v)[None])[0] for k,v in E['c'].items()},r=E['r']*EYE,iris=E['iris']*EYE)
