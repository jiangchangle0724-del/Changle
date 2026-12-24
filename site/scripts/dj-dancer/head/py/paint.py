"""Lashes and eyes, painted: strands with cairo, the iris fibre by fibre."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import *; import cv2, cairocffi as cairo
rng=np.random.default_rng(7)
def hair(c,pts,w0,w1):
    """a tapered stroke along a curve"""
    p=np.array(pts,float); n=len(p); g=np.gradient(p,axis=0); g/=np.linalg.norm(g,axis=1,keepdims=True)+1e-9; o=np.column_stack([-g[:,1],g[:,0]]); s=np.linspace(0,1,n); w=(w0+(w1-w0)*s**.8)[:,None]/2
    a=np.concatenate([p+o*w,(p-o*w)[::-1]]); c.move_to(*a[0]); [c.line_to(*q) for q in a[1:]]; c.close_path(); c.fill()
def lashes(S=2048):
    im=cairo.ImageSurface(cairo.FORMAT_A8,S,S); c=cairo.Context(im); c.set_antialias(cairo.ANTIALIAS_BEST); k=S/1024
    for left in (0,1):
        for lay in range(6):
            up=lay>=3; lo=[.014,.18,.346,.516,.682,.848][lay]; hi=lo+.14; u0,u1=(.012,.49) if not left else (.51,.988)
            ytip,yroot=(1-lo)*S,(1-hi)*S; L_=ytip-yroot; W_=(u1-u0)*S
            n={3:32,4:36,5:30,0:20,1:0,2:14}[lay]
            for i in range(n):
                t=(i+.5+rng.uniform(-.28,.28))/n              # 0 the inner corner, 1 the outer
                if t<.03: continue
                X=lambda t: (u0*S+(1-t)*W_) if not left else (u0*S+t*W_)
                sg=1 if left else -1
                env=np.interp(t,[0,.12,.3,.55,.8,.93,1],[.36,.55,.78,.92,.95,.74,.45]) if up else np.interp(t,[0,.2,.5,.8,1],[.2,.32,.42,.5,.4])
                m=rng.choice([1,2,3],p=[.35,.4,.25]) if up else 1
                tipx=rng.normal(0,.010 if up else .004)*W_; le=env*rng.uniform(.82,1.02)
                for j in range(m):
                    r=X(t)+(j-(m-1)/2)*3.4*k+rng.normal(0,.8)*k; ln=le*(1-.10*abs(j-(m-1)/2))*rng.uniform(.93,1)
                    lean=sg*(.10+.34*t)*L_*ln*.55+tipx; s=np.linspace(0,1,14); bend=(rng.normal(0,.03) if up else -sg*abs(rng.normal(0,.012)))*L_
                    px=r+(X(t)-r)*s**1.4*.75+lean*s**1.5+bend*np.sin(np.pi*s); py=yroot-2*k+L_*ln*s
                    c.set_source_rgba(0,0,0,rng.uniform(.86,1) if up else rng.uniform(.22,.42)); hair(c,np.column_stack([px,py]),(3.3 if up else 1.7)*k*rng.uniform(.85,1.1),.55*k)
    a=np.frombuffer(im.get_data(),np.uint8).reshape(S,im.get_stride())[:,:S].copy(); return a
def noise(h,w,s,seed): r=np.random.default_rng(seed).normal(size=(h,w)).astype(np.float32); r=cv2.GaussianBlur(r,(0,0),s); return r/r.std()
def eye(S=1024,iris_deg=26.6,half=80.):
    """seen from in front, evenly by angle: the middle is the pupil, the edge 80 degrees off"""
    yy,xx=(np.mgrid[0:S,0:S]+.5)/S*2-1; r=np.hypot(xx,yy)*half; th=np.arctan2(yy,xx); n=2048
    # iris: fibres run out from the pupil, warped a little, in the polar map
    Pn=512; f=np.zeros((Pn,n),np.float32)
    for sc,a,sd in ((1.2,.9,1),(2.6,.8,2),(6,.5,3)): q=np.random.default_rng(sd).normal(size=(1,n)).astype(np.float32); q=cv2.GaussianBlur(np.tile(q,(3,3)),(0,0),sc)[1:2,n:2*n]; f+=a*q/q.std()
    w=noise(Pn,n,(9),4)*.5; f=f+w; f=cv2.GaussianBlur(f,(3,9),0); f/=f.std()
    t=np.clip(r/iris_deg,0,1.2); v=f[np.clip((t*(Pn-1)).astype(int),0,Pn-1),((th/(2*np.pi)%1)*n).astype(int)%n]
    pup=.36; dark,mid,light=np.array([.075,.042,.032]),np.array([.25,.135,.080]),np.array([.52,.31,.18])
    k=np.clip((t-pup)/(1-pup),0,1); lum=np.clip(.52+.17*v,0,1.25)*(1-k**2.6*.75)*(.72+.6*np.exp(-((k-.22)/.2)**2))
    col=dark+(mid-dark)*np.clip(lum*1.5,0,1)[...,None]+(light-mid)*np.clip(lum*1.5-1,0,1)[...,None]
    limb=np.clip((t-.86)/.12,0,1); col=col*(1-.62*limb[...,None]); pe=np.clip((t-pup)/.035,0,1)*np.clip(1,0,1); col=col*pe[...,None]+np.array([.012,.010,.012])*(1-pe[...,None])
    # the white: warm, pinker and darker to the corners, a few faint vessels
    k2=np.clip((r-iris_deg)/(half-iris_deg),0,1); sc=np.array([.80,.775,.765])*(1-.10*k2[...,None])+np.array([.03,-.035,-.045])*(np.abs(xx)**1.6*k2)[...,None]*2.2; sc*=(1+.012*noise(S,S,14,9))[...,None]
    ves=cairo.ImageSurface(cairo.FORMAT_A8,S,S); c=cairo.Context(ves); rg=np.random.default_rng(11); 
    for sd in (-1,1):
        for i in range(17):
            x=sd*rg.uniform(.80,1.0); y=rg.uniform(-.45,.45); d_=np.array([-sd,-y*.3+rg.normal(0,.25)]); d_/=np.linalg.norm(d_); p=[(x,y)]
            for j in range(rg.integers(24,60)): a=rg.normal(0,.22); d_=np.array([d_[0]*np.cos(a)-d_[1]*np.sin(a),d_[0]*np.sin(a)+d_[1]*np.cos(a)]); d_[0]=-sd*abs(d_[0]); x+=d_[0]*.011; y+=d_[1]*.011; p.append((x,y))
            c.set_source_rgba(0,0,0,rg.uniform(.10,.30)); hair(c,(np.array(p)*.5+.5)*S,2.1,.5)
    va=np.frombuffer(ves.get_data(),np.uint8).reshape(S,ves.get_stride())[:,:S].astype(np.float32)/255; va=cv2.GaussianBlur(va,(0,0),1.)*np.clip((r-iris_deg*1.12)/10,0,1); sc=sc*(1-va[...,None])+np.array([.70,.33,.30])*va[...,None]
    e=np.clip((r-iris_deg*.955)/(iris_deg*.10),0,1); e=e*e*(3-2*e); o=col*(1-e[...,None])+sc*e[...,None]
    return np.clip(o,0,1)
if __name__=='__main__':
    a=lashes(); cv2.imwrite(str(R/'web/lash.png'),cv2.merge([np.full_like(a,18),np.full_like(a,16),np.full_like(a,20),a]))
    e=eye(); cv2.imwrite(str(R/'web/eye.png'),(e[...,::-1]*255+.5).astype(np.uint8))
    p=np.full((1024,1024,3),235,np.uint8); al=cv2.resize(a,(1024,1024),interpolation=cv2.INTER_AREA)[...,None]/255.; p=(p*(1-al)+20*al).astype(np.uint8); cv2.imwrite(str(R/'ref/paint.jpg'),np.concatenate([p,(e[...,::-1]*255).astype(np.uint8)],1),[1,92])
