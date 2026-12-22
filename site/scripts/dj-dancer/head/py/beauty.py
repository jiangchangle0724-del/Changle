"""Small sculpting on top of the fit, as a make-up artist would light it: eyes a little larger, the lower face a
little slimmer, the chin finer. Everything at the eye (ball, lids, lashes, tear line) grows together."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import *; import pickle
E=pickle.load(open(R/'eyes.pkl','rb'))
def s(a,lo,hi): x=np.clip((a-lo)/(hi-lo),0,1); return x*x*(3-2*x)
EYE,SLIM,CHIN,NOSE,EARS=1.11,.078,.05,.13,.42
def shape(p):
    """a place on her to where it goes"""
    q=np.array(p,float).copy()
    for c in E['c'].values():
        d=q-c; r=np.linalg.norm(d*[.85,1.,.8],axis=-1); k=1-s(r,1.75,3.3); q=q+d*((EYE-1)*k)[...,None]
    y=q[...,1]; w=s(-y,-1.5,4.2)*(1-s(-y,8.8,11.5)); fr=s(q[...,2],-2.5,3.0); q[...,0]*=1-SLIM*w*fr
    m_=s(y,-4.2,-.5)*(1-s(y,3.5,6.5))*s(np.abs(q[...,0]),3.6,6.2)*s(q[...,2],-1.,4.); q[...,0]*=1-.022*m_
    c=np.exp(-((y+6.9)/1.7)**2)*s(q[...,2],5.5,9.); q[...,0]*=1-CHIN*c
    n=np.exp(-(np.maximum(np.abs(q[...,0])-1.5,0)/.55)**2)*s(y,-1.4,-.3)*(1-s(y,1.6,3.2))*s(q[...,2],8.6,10.2); q[...,0]*=1-NOSE*n
    # her ears closer to her head (hair lies over them)
    x=np.abs(q[...,0]); ear=s(x,7.3,8.3)*(1-s(q[...,2],2.6,3.6))*s(y,-4.6,-3.4)*(1-s(y,4.6,5.6))*s(q[...,2],-4.6,-3.4); q[...,0]=np.sign(q[...,0])*(x-(x-7.35)*EARS*ear)
    return q
def morph(p,dv):
    """a face's move, on the reshaped head"""
    return shape(p+dv)-shape(p)
def eyes(): return dict(c={k:shape(np.array(v)[None])[0] for k,v in E['c'].items()},r=E['r']*EYE,iris=E['iris']*EYE)
