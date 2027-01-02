"""What she wears only in her films (Jan 1; Steve: "另外多设计中国网上比较火的几套纯欲风的服装，和西方性感裸露一点的衣服"). Three soft and innocent with a lot of skin,
as 小红书 wears them in 2026 (a slip with lace and knitted sleeves, a ballet corset with ribbons, a halter in the new Chinese style), three from a western
club (a cut-out dress of black mesh, a top of silver chain, a stage suit of red crystals and fringe). Grown-up, and never undressed: wear.py's check() looks.
The tools are outfits.py's. python3 night.py <name>; film.sh makes the films' file of it."""
import sys
from outfits import *
from jewels import _orb, _drop
SKIN=['Hips','Spine','Spine1','Spine2','Neck','LeftShoulder','RightShoulder','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand','LeftFoot','RightFoot']
front=lambda a: np.where(np.asarray(a)>np.pi,np.asarray(a)-2*np.pi,np.asarray(a))
def arms(h): return h.fam('LeftArm')+h.fam('RightArm')+h.fam('LeftForeArm')+h.fam('RightForeArm')+h.fam('LeftHand')+h.fam('RightHand')
def armless(h,k=.30): return (k-arms(h))*.12     # (above nothing on her trunk, below it on her arms: a cut that runs smoothly across her armpit)
def before(h):
    """how far in front of the middle of her trunk each place on her is, at its own height"""
    t=h.on&(arms(h)<.3)&(h.v[:,1]>.9)&(h.v[:,1]<1.44); y=np.linspace(.9,1.44,55); m=[]
    for q in y: z=h.v[t&(np.abs(h.v[:,1]-q)<.012),2]; m.append((z.min()+z.max())/2)
    return h.v[:,2]-np.interp(h.v[:,1],y,gaussian_filter1d(np.array(m),2.))
def along(h,a,b): a,b=h.T[a],h.T[b]; d=b-a; return ((h.v-a)@d)/(d@d)
def on_her(w,pts,n=60,off=.0030,soft=3.,closed=False):
    """a line over her skin near these places: itself, and which way out is"""
    h=w.h; p=np.asarray(pts,float); p=np.concatenate([p,p[:1]]) if closed else p; l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; u=np.linspace(0,l[-1],n); L=CubicSpline(l,p,axis=0,bc_type='periodic' if closed else 'natural')(u); f=h.t[h.on[h.t].all(1)]
    even=lambda q,k: gaussian_filter1d(q,k,axis=0,mode='wrap') if closed else even_line(q,k)
    for i in range(4): c,nn,_,_=closest(L,h.v,f,h.n,k=24); L=c+nn*off; L=even(L[:-1],soft) if closed else even(L,soft); L=np.concatenate([L,L[:1]]) if closed else L
    c,nn,_,_=closest(L,h.v,f,h.n,k=24); d=((L-c)*nn).sum(1); L=L+nn*np.maximum(off*.8-d,0)[:,None]; nn=even(nn[:-1],soft) if closed else even_line(nn,soft); nn=np.concatenate([nn,nn[:1]]) if closed else nn; return L,nn/np.linalg.norm(nn,axis=1,keepdims=True)
def cord(w,name,pts,width,mat,thick=.0018,on=None,**k): L,F=on_her(w,pts,**k); w.ribbon(name,L,F,width,mat,thick,soft_w=2.5,on=on); return L,F
def beads(w,name,L,F,mat,r=.0026,step=.0062,only=None,every=None,big=None):
    """a string of them along a line"""
    l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(L,axis=0),axis=1))]; n=max(2,int(l[-1]/step)); u=np.linspace(0,l[-1],n); C=np.column_stack([np.interp(u,l,L[:,i]) for i in range(3)]); N=np.column_stack([np.interp(u,l,F[:,i]) for i in range(3)]); P,I,Wt=[],[],[]; sk=w.skinw(C,None,None,only); o=0
    for i,(c,q) in enumerate(zip(C,N)):
        rr=r if not (every and i%every==0) else big or r*1.9; p,t=_orb(c+q*rr*.6,rr,nu=7,nv=5); P.append(p); I.append(t+o); o+=len(p); Wt.append(np.tile(sk[i],(len(p),1)))
    w.add(name,np.concatenate(P),np.concatenate(I),mat,np.zeros((o,2)),w=np.concatenate(Wt))
def bow(w,c,n,up,size,mat,name,tails=1.5,width=.34,only=SK):
    """two loops, a knot and two tails, sewn on at c, looking along n"""
    n=np.asarray(n,float)/np.linalg.norm(n); u=np.asarray(up,float); u=u-n*(u@n); u/=np.linalg.norm(u); s=np.cross(u,n)
    for g in (1,-1):
        th=np.linspace(0,np.pi,26); x=np.sin(th)**.8*(1-.12*np.cos(th)); y=.26*np.sin(2*th)*.9; z=.28*np.sin(th)+.10; L=c+size*(s[None]*g*x[:,None]+u[None]*y[:,None]+n[None]*z[:,None]); f=np.tile(n,(26,1))*.75+u[None]*np.cos(th)[:,None]*.9; f/=np.linalg.norm(f,axis=1,keepdims=True); w.ribbon(f'{name}{"L" if g>0 else "R"}',L,f,size*width*np.interp(th,[0,.5,np.pi/2,np.pi-.5,np.pi],[.45,.9,1.15,.9,.45]),mat,.0012,only=only)
        k=np.linspace(0,1,18); L=c+size*(s[None]*(g*(.10+.34*k))[:,None]-u[None]*(tails*k)[:,None]+n[None]*(.14+.05*np.sin(k*5+g))[:,None]); w.ribbon(f'{name}t{"L" if g>0 else "R"}',L,np.tile(n,(18,1)),size*width*.72,mat,.0010,only=only)
    k=np.linspace(-1,1,9); L=c+size*(u[None]*(.15*k)[:,None]+n[None]*(.24-.10*k*k)[:,None]); w.ribbon(name+'k',L,np.tile(n,(9,1)),size*.24,mat,.0022,only=only)
def lace_edge(w,T,U,f,up=.020,down=.006,mat='lace:fffaf8',name='lacetop',off=.0024,span=None):
    """lace along a neckline, standing up from it on her skin"""
    a=np.linspace(0,2*np.pi,181); y=f(a); Y=y[None]+np.linspace(up,-down,7)[:,None]; A=np.broadcast_to(a,Y.shape); P=w.clear(T.at(U(Y),A,off),off*.8,passes=4); uv=np.stack([np.broadcast_to(np.r_[0,np.cumsum(np.linalg.norm(np.diff(P[3],axis=0),axis=1))],Y.shape),np.broadcast_to(np.linspace(0,up+down,7)[:,None],Y.shape)],-1); w.sheet(name,P,mat,uv,rim=(False,False),thick=.0008,only=SK,blur=(1.5,3.))
def sleeves(w,mat,a0=.46,f1=.98,off=.0065,name='sleeve',flare=.006,slant=.0,bump=None,edge=.0035):
    """sleeves of their own, from the middle of her upper arms to her wrists, with nothing to the shoulder"""
    h=w.h
    for sd in ('Left','Right'):
        u,f=along(h,sd+'Arm',sd+'ForeArm'),along(h,sd+'ForeArm',sd+'Hand'); m=h.fam(sd+'Arm')+h.fam(sd+'ForeArm')+h.fam(sd+'Hand')>.5; lu=np.linalg.norm(h.T[sd+'ForeArm']-h.T[sd+'Arm']); lf=np.linalg.norm(h.T[sd+'Hand']-h.T[sd+'ForeArm']); q=np.where(h.fam(sd+'Arm')>.5,u*lu,lu+f*lf); z0,z1=a0*lu,lu+f1*lf; phi=np.where(m,np.minimum(q-z0,z1-q),-1.); d=h.T[sd+'Hand']-h.T[sd+'Arm']; d/=np.linalg.norm(d); o=h.v-h.T[sd+'Arm']; s1=np.cross(d,[0,0,1.]); s1/=np.linalg.norm(s1); s2=np.cross(d,s1)
        of=off+flare*(ss(q,z1-.05,z1)+ss(-q,-z0-.03,-z0)*.6); uv=lambda P,d=d,o0=h.T[sd+'Arm'],s1=s1,s2=s2: np.column_stack([np.arctan2((P-o0)@s1,(P-o0)@s2)*.036,(P-o0)@d]); w.shell(name+sd[0],phi,of,mat,smooth=10,uv=uv,bump=bump,rim=edge,edge=.010,only=[sd+'Arm',sd+'ForeArm',sd+'Hand'])
def legs(w,name,mat,top,low=.06,off=.0022,hide=False,slope=0.,rim=.0006,smooth=2,cells=(26,.0150)):
    """stockings, or a net: close on both legs between two heights; what's under them is seen through them"""
    h=w.h
    for sd in ('Left','Right'):
        m=h.w(sd+'UpLeg',sd+'Leg',sd+'Foot',sd+'ToeBase')>.5; a,b=h.T[sd+'UpLeg'],h.T[sd+'Foot']; out=(h.v[:,0]*(1 if sd=='Left' else -1)-.09); y=h.v[:,1]; phi=np.where(m,np.minimum(top+slope*out-y,y-low),-1.); cx=lambda yy,a=a,b=b: a[0]+(b[0]-a[0])*np.clip((a[1]-yy)/(a[1]-b[1]),0,1); uv=lambda P,cx=cx,a=a: np.column_stack([(np.arctan2(P[:,0]-cx(P[:,1]),P[:,2]-.01)/(2*np.pi)+.5)*cells[0],P[:,1]/cells[1]]); w.shell(name+sd[0],phi,off,mat,smooth=smooth,uv=uv,rim=rim,hide=hide,edge=.006,only=[sd+'UpLeg',sd+'Leg',sd+'Foot',sd+'ToeBase','Hips'])
def choker(w,y,mat,width=.010,name='choker',off=.0022,dip=.004):
    h=w.h; f=(h.w('Neck','Head','Spine2')>.5)&h.on&(h.v[:,1]>1.36)&(h.v[:,1]<1.56)&(np.abs(h.v[:,0])<.12); N2=Tube(h,h.t[f[h.t].all(1)],[[0,1.505,.004],[0,1.47,-.003],[0,1.43,-.008],[0,1.40,-.006]],na=120,step=.003,even=(4.,6.)); a=np.linspace(0,2*np.pi,61); Y=y-dip*np.cos(a); L=N2.at(np.interp(-Y,-N2.C[:,1],N2.u),a,off+.0016); L[:-1]=gaussian_filter1d(L[:-1],2.2,axis=0,mode='wrap'); L[-1]=L[0]; F=L-N2.at(np.interp(-Y,-N2.C[:,1],N2.u),a,-.02); w.ribbon(name,L,F/np.linalg.norm(F,axis=1,keepdims=True),width,mat,.0018,only=['Neck','Spine2']); return N2
def suit(w,phi,mat,off=.0044,smooth=9,uv=None,name='dress',edge=.0026,bump=None,rim=.0044,hide=True,only=SK):
    """a stretchy piece straight on her trunk, cut by phi; the small relief of what's under it gone"""
    h=w.h; v=h.v; tips=[v[m][np.argmax(v[m][:,2])] for m in (h.on&(h.w('Spine2','Spine1')>.5)&(np.sign(v[:,0])==g)&(np.abs(v[:,0])>.03)&(np.abs(v[:,0])<.15)&(v[:,1]>1.2)&(v[:,1]<1.34) for g in (-1,1))]; soft=np.clip(sum(np.exp(-(np.linalg.norm(v-t_,axis=1)/.030)**2) for t_ in tips),0,1); return w.shell(name,phi,off,mat,smooth=smooth,uv=uv,bump=bump,rim=rim,edge=edge,only=only,soft=soft,hide=hide)
def edging(w,P,N_,E,width,mat,name,keep=lambda q: True,thick=.0018,only=SK,lift=.0006):
    for i,c in enumerate(chainup(E)):
        c=np.array(c); q=P[c]
        if len(c)<16 or not keep(q): continue
        cl=np.linalg.norm(q[0]-q[-1])<.02; k=np.linspace(0,len(c)-1,max(30,len(c))); g=lambda X: np.column_stack([np.interp(k,np.arange(len(c)),X[:,j]) for j in range(3)]); m='wrap' if cl else 'nearest'; L=np.stack([gaussian_filter1d(g(q)[:,j],1.8,mode=m) for j in range(3)],1); F=g(N_[c]); w.ribbon(f'{name}{i}',L+F*lift,F,width,mat,thick,only=only)
def slip():
    """奶白吊带：缎面短裙，领口和裙边一圈蕾丝，左腿开衩，一对粉色针织袖，黑丝绒颈带坠一颗珍珠；银色细带高跟鞋"""
    h,w,T,yc,U=start('slip'); w.nail='nail:eab2ba'
    fold=lambda A_,Y: .0030*np.sin((1.330-Y)*2*np.pi/.019+front(A_)**2*2.2)*np.exp(-((Y-1.262)/.034)**2)*(1-ss(np.abs(front(A_)),.55,.95))
    P,f=bodice(w,T,U,{0:1.262,7:1.270,13:1.302,19:1.346,25:1.360,38:1.365,47:1.362,57:1.344,72:1.302,90:1.266,115:1.222,140:1.166,165:1.112,180:1.102},.955,'satin:f6eef3',bridge=.62,ruche=fold,plan=False)
    lace_edge(w,T,U,f,up=.017); w.skirt(T,.985,.950,.272,1.72,nu=88,nv=15,weight=.13,bend=.07,air=1.1,slits=[(30,.862)]); w.shapes(); w.meta['layers']=[dict(mat='satin:f6eef3',off=0,to=.90),dict(mat='lace:fffaf8-hem-30.7',off=.0014,to=1)]
    a=np.linspace(0,2*np.pi,181); band=w.clear(T.at(U(np.linspace(.990,.952,7)[:,None]*np.ones(181)-.006*np.cos(a)),np.broadcast_to(a,(7,181)),np.linspace(.0066,.0076,7)[:,None]*np.ones((1,181))),.005,passes=3); w.sheet('band',band,'lace:f0c6cf-two-3.8',np.stack([np.broadcast_to(a*.155,(7,181)),np.broadcast_to(np.linspace(0,.038,7)[:,None],(7,181))],-1),rim=(False,False),thick=.0008,only=SK,blur=(1.5,3.))
    straps(w,P,'satin:f6eef3',40,138,.0042); briefs(w,'satin:f6eef3',1.00,.835); sleeves(w,'knit:f0c3cf',a0=.50,f1=1.02); N2=choker(w,1.442,'velvet:0e0b10',.0105); c=N2.at(np.interp(-1.430,-N2.C[:,1],N2.u),0.,.006); p,t=_drop(c-[0,.006,0],.0042,.0125,[0,1,0],[0,0,1]); w.add('drop',p,t,'pearl',np.zeros((len(p),2)),w=w.skinw(p,None,None,['Neck','Spine2'])); sandals(w,'silver'); w.skin(); w.save()
def ballet():
    """芭蕾风：藕粉缎面束腰胸衣，前面丝带交叉绑到腰，一层薄纱裹裙透出腿，丝带一圈圈绑到小腿；缎面细跟鞋"""
    h,w,T,yc,U=start('ballet'); w.nail='nail:c98a93'; pink='satin:d79aa6'
    bones=(.0,.34,.34*2,.34*3.2,.34*4.6); seam=lambda A_,Y: sum(.0016*np.exp(-((np.abs(front(A_))-q*(1+.25*(Y-1.1)))/.020)**2) for q in bones[1:])*ss(Y,1.0,1.03)
    P,f=bodice(w,T,U,{0:1.258,6:1.270,12:1.308,18:1.346,25:1.361,38:1.365,48:1.358,60:1.332,78:1.298,100:1.256,130:1.216,160:1.186,180:1.180},1.012,pink,bridge=.30,rim=(True,True),ruche=seam,snug=.0015)
    lace_edge(w,T,U,f,up=.012,mat='lace:fbe9ee',down=.004)
    # the ribbon down her front, and its bow
    ys=np.linspace(1.238,1.044,9); g=lambda y,a: T.at(U(np.array([y])),np.array([a]),.0078)[0]; z=[g(y,.085*(1 if i%2 else -1)) for i,y in enumerate(ys)]; z2=[g(y,.085*(-1 if i%2 else 1)) for i,y in enumerate(ys)]
    for nme,q in (('lacea',z),('laceb',z2)):
        L=np.concatenate([np.linspace(q[i],q[i+1],7)[:-1] for i in range(len(q)-1)]+[[q[-1]]]); w.ribbon(nme,L,np.tile([0,0,1.],(len(L),1)),.0052,'satin:f7d5dc',.0010,only=SK)
    bow(w,g(1.246,0.)+[0,0,.002],[0,.15,1],[0,1,0],.040,'satin:f7d5dc','bow',tails=1.7)
    w.skirt(T,1.030,.996,.33,2.35,nu=92,nv=16,weight=.050,bend=.05,air=1.8,slits=[(34,.925)],out=.55,hang=lambda k:k**1.25,clear=.010); w.shapes(); w.meta['layers']=[dict(mat='sheer:e3b2bc-dd9dab-36-lined',off=0,to=1,k=[1,2]),dict(mat='sheer:f4dbe0-e7b3bf-33',off=.006,to=.93,k=[1,2])]
    belt(w,T,U,1.032,1.010,'satin:d79aa6',(.0062,.0066)); briefs(w,pink,1.03,.835); straps(w,P,'satin:f7d5dc',44,134,.0050)
    # ribbons up her calves
    for sd in ('Left','Right'):
        kn,an=h.T[sd+'Leg'],h.T[sd+'Foot']; f2=(h.w(sd+'Leg',sd+'Foot')>.5)&h.on; T2=Tube(h,h.t[f2[h.t].all(1)],[kn+[0,.0,0],(kn+an)/2,an+[0,.01,0]],na=120,step=.004,even=(1.6,1.6),n=160000); sg=1 if sd=='Left' else -1
        for k,(d0) in enumerate((0.,np.pi)):
            q=np.linspace(0,1,110); a=d0+sg*(1 if k else -1)*q*2*np.pi*1.5; u=T2.L*(.985-.80*q); L=T2.at(u,a,.0018); F=L-T2.at(u,a,-.02); w.ribbon(f'calf{sd[0]}{k}',L,F/np.linalg.norm(F,axis=1,keepdims=True),.0078,'satin:f2c3cd',.0010,only=[sd+'Leg',sd+'Foot'],soft_w=2)
        c=T2.at(T2.L*.185,np.pi+.0,.004); bow(w,c,[0,0,-1.],[0,1,0],.030,'satin:f2c3cd',f'cbow{sd[0]}',tails=1.9,only=[sd+'Leg'])
    sandals(w,'satin:d79aa6'); w.skin(); w.save()
def briefs(w,mat,top=1.0,leg=.835,off=.0046,only=('Hips','Spine','LeftUpLeg','RightUpLeg')):
    """what's under a skirt, or worn by itself: outfits.py's pants(), further off her, her skin gone right up to its edge (she turned, and it came through)"""
    h=w.h; x=np.abs(h.v[:,0]); y=h.v[:,1]; phi=np.where(arms(h)<.2,np.minimum(top-y,y-(leg+.30*np.maximum(x-.06,0))),-1.); w.shell('shorts',phi,off,mat,smooth=12,rim=.0046,edge=.0022,only=only)
def halter():
    """新中式：墨绿织金的肚兜式吊带，颈后和背上各一条细带，低腰裹裙侧面开衩，腰上两圈珍珠链垂着流苏；金色高跟鞋，耳边一枝花"""
    h,w,T,yc,U=start('halter'); w.nail='nail:a9192b'; v=h.v; y=v[:,1]; x=np.abs(v[:,0]); z=v[:,2]; green='brocade:0c4a3a'
    half=np.interp(y,[1.040,1.085,1.14,1.20,1.255,1.305,1.345,1.385,1.404],[.0,.052,.092,.122,.140,.138,.116,.068,.052]); fr=ss(z,-.005,.022); phi=np.minimum.reduce([half-x,1.398-y+.25*np.maximum(x-.02,0)*0-.020*np.exp(-(x/.030)**2),fr*.2-.10]); phi=np.where(h.w('Neck','Head')>.5,-1.,np.minimum(phi,armless(h,.25)))
    P,N_,E=suit(w,phi,green,off=.0046,smooth=8,name='dress',uv=lambda P: np.column_stack([P[:,0],P[:,1]])); edging(w,P,N_,E,.0046,'gold','pipe')
    for g in (1,-1):
        cord(w,f'neck{g}',[[g*.048,1.392,.066],[g*.058,1.428,.040],[g*.060,1.452,.004],[g*.044,1.462,-.036],[g*.012,1.460,-.056],[0,1.459,-.058]],.0048,'gold',n=48,off=.0034)
        cord(w,f'side{g}',[[g*.128,1.222,.046],[g*.138,1.206,.010],[g*.112,1.196,-.050],[g*.058,1.190,-.082],[0,1.188,-.088]],.0042,'gold',n=50,off=.0026)
    bow(w,np.array([0,1.186,-.094]),[0,0,-1],[0,1,0],.026,'satin:0c4a3a','bback',tails=3.2,width=.26); bow(w,np.array([0,1.456,-.064]),[0,-.2,-1],[0,1,0],.018,'satin:0c4a3a','bneck',tails=3.4,width=.26,only=['Neck','Spine2'])
    w.skirt(T,.962,.928,.300,1.30,nu=84,nv=15,weight=.26,bend=.34,air=.8,keep=24,slits=[(40,.905)]); w.shapes(); w.meta['layers']=[dict(mat=green,off=0,to=1)]; briefs(w,green,1.015,.835); belt(w,T,U,1.019,.948,green,(.0058,.0078),name='band')
    a=np.linspace(0,2*np.pi,145)
    for nme,yy,sag,of in (('chain',.990,.010,.0042),('chainb',.992,.034,.0060)): Y=yy-sag*(.5+.5*np.cos(a-.5))**2; L=T.at(U(Y),a,of); L=w.clear(L[None],of*.8,passes=2)[0]; F=L-T.at(U(Y),a,-.03); F/=np.linalg.norm(F,axis=1,keepdims=True); beads(w,nme,L,F,'pearl' if nme=='chain' else 'gold',.0024 if nme=='chain' else .0017,.0054 if nme=='chain' else .0040,only=['Hips','Spine'],every=12 if nme=='chain' else None)
    for k,(aa,ln) in enumerate(((.40,.085),(.52,.110),(.64,.085))):
        c=T.at(U(np.array([.964])),np.array([aa]),.014)[0]; L=c+np.column_stack([np.zeros(12),-np.linspace(0,ln,12),np.linspace(0,.006,12)]); beads(w,f'tass{k}',L,np.tile([0,0,1.],(12,1)),'gold',.0015,.0036,only=['Hips'],every=9,big=.0034)
    import jewels; J=jewels.Jewels(w); jewels.blossoms(J,mat='white:f3ead9',pearl='pearl',gem='gem:3fae8a'); J.done(); sandals(w,'gold'); w.skin(); w.save()
def mesh():
    """黑色挖空：一层透明黑网纱贴身到大腿，几道弹力绷带绕着身体斜斜地转，腰和背露在网下面；过膝漆皮长靴"""
    h,w,T,yc,U=start('mesh'); w.nail='nail:14060a'; v=h.v; y=v[:,1]; x=v[:,0]; z=v[:,2]; A_=np.arctan2(x,z+.010); arm=arms(h); nk=np.hypot(x,z+.012)
    ok=h.w('Head')<.2
    # the net: from a high neck down to where the skirt begins
    net=np.minimum.reduce([y-.93,1.462-y,(.30-arm)*.12]); net=np.where(ok,net,-1.); w.shell('net',net,.0036,'mesh:08070a',smooth=3,rim=.0006,hide=False,uv=lambda P: np.column_stack([np.arctan2(P[:,0],P[:,2]+.01)*.13,P[:,1]]))
    # the bandages: over her bust, and two winding down and round to her hips
    band=lambda mid,wide: wide-np.abs(y-mid); bust=np.minimum(y-(1.196+.030*np.sin(A_)),(1.360-.055*ss(np.abs(A_),.80,1.5)-.060*np.exp(-(A_/.15)**2))-y); w1=band(1.128+.072*np.sin(A_-.35),.020+.010*np.cos(A_)); w2=band(1.044+.078*np.sin(A_+2.5),.027); hip=np.minimum(y-.90,1.027+.045*ss(A_,-2.6,-2.0)*(1-ss(A_,.35,.8))-y); tie=np.minimum(.017-np.abs(x-.0),np.minimum(y-1.28,1.452-y)); tie=np.where(z>0,tie,-1.); coll=np.minimum(1.462-y,y-1.436)
    sew=.030; join=lambda a,b: np.maximum(a,b)+np.maximum(sew-np.abs(a-b),0)**2/(4*sew); w1=w2=join(w1,w2); hip=join(hip,w2)     # (where two run along each other they're one piece: a few millimetres between them was a row of small holes at her side)
    phi=np.maximum.reduce([bust,w1,w2,hip,tie,np.where(h.w('Neck','Spine2')>.5,coll,-1.)]); phi=np.where(ok,np.minimum(phi,armless(h)),-1.); P,N_,E=suit(w,phi,'bandage:0b0a0d',off=.0068,smooth=9,name='dress',edge=.0026,only=None,uv=lambda P: np.column_stack([np.arctan2(P[:,0],P[:,2]+.01)*.13,P[:,1]])); w.hide&=y<1.40
    w.skirt(T,.955,.915,.205,1.06,nu=76,nv=13,weight=.55,bend=.60,air=.4,keep=70); w.shapes(); w.meta['layers']=[dict(mat='bandage:0b0a0d',off=0,to=1)]; briefs(w,'bandage:0b0a0d',1.02,.832,only=None); boots(w,'patent',top=.640); w.skin(); w.save()
def chain():
    """银链：银色金属片吊带垂成荡领，整个背露着，只有几条细链；低腰银灰皮短裤，腰链，腿上一层水钻渔网；银色高跟鞋"""
    h,w,T,yc,U=start('chain'); w.nail='nail:8f95a6'
    cowl=lambda A_,Y: .0062*np.sin((1.340-Y)*2*np.pi/.040+front(A_)**2*1.5)*np.exp(-((Y-1.240)/.050)**2)*(1-ss(np.abs(front(A_)),.6,1.1))
    P,f=bodice(w,T,U,{0:1.284,7:1.290,13:1.316,19:1.350,26:1.364,38:1.370,47:1.364,57:1.338,74:1.270,92:1.196,110:1.120,130:1.078,160:1.062,180:1.060},1.030,'chain:d6dae4',bridge=.75,ruche=cowl,rim=(True,True),name='dress')
    # its strings: up round her neck, and across the bare back
    for g in (1,-1):
        i=int(round(40/360*120)); p=P[0,i if g>0 else 120-i]; L,F=on_her(w,[p,[g*.066,1.420,.044],[g*.060,1.452,.002],[g*.040,1.462,-.040],[0,1.460,-.058]],n=52,off=.0030); beads(w,f'halter{g}',L,F,'silver',.0021,.0046,only=['Spine2','Neck','LeftShoulder','RightShoulder'])
    for k,(yy,dip) in enumerate(((1.262,.030),(1.214,.036),(1.166,.030))): a=np.linspace(np.radians(84+k*9),np.radians(276-k*9),90); Y=yy-.0-dip*np.sin((a-a[0])/(a[-1]-a[0])*np.pi); L=w.clear(T.at(U(Y),a,.0034)[None],.0026,passes=2)[0]; F=L-T.at(U(Y),a,-.03); F/=np.linalg.norm(F,axis=1,keepdims=True); beads(w,f'back{k}',L,F,'silver',.0016,.0040,only=SK)
    briefs(w,'foil:8b90a0',1.042,.835); a=np.linspace(0,2*np.pi,145)
    for nme,yy,sag,of,r,m in (('waist',.976,.006,.0056,.0030,'gem:dfe6f5'),('waistb',.980,.046,.0070,.0019,'silver'),('waistc',.984,.074,.0078,.0019,'silver')): Y=yy-sag*(.5+.5*np.cos(a+.7))**2; L=w.clear(T.at(U(Y),a,of)[None],of*.8,passes=2)[0]; F=L-T.at(U(Y),a,-.03); F/=np.linalg.norm(F,axis=1,keepdims=True); beads(w,nme,L,F,m,r,r*2.3,only=['Hips','Spine'])
    legs(w,'net','fishnet:e8ecf6',.880,.060,cells=(22,.0190)); w.meta['layers']=[]; w.shapes(); sandals(w,'silver'); w.skin(); w.save()
def fringe():
    """红水晶：深 V 开到肚脐的水晶连体衣，高叉，胯上垂一圈长流苏，跳起来全散开；红色水晶细带高跟鞋"""
    h,w,T,yc,U=start('fringe'); w.nail='nail:b00d22'; v=h.v; y=v[:,1]; x=np.abs(v[:,0]); z=v[:,2]; arm=arms(h); red='crystal:c4122c'
    vee=np.interp(y,[1.085,1.12,1.18,1.24,1.30,1.340,1.37,1.40],[-.02,.005,.016,.024,.028,.031,.046,.060]); out=np.interp(y,[1.00,1.10,1.18,1.24,1.30,1.350,1.390,1.43],[.30,.30,.30,.30,.170,.132,.106,.094]); fr=before(h)>0
    lim=.832+.29*np.maximum(x-.064,0); top=np.where(fr,out-x,np.minimum(1.095-y+1.25*np.maximum(x-.045,0),.3)); phi=np.minimum.reduce([(y-lim)*.9,top,np.where(fr&(y>1.07)&(y<1.43),x-vee,1.),1.420-y]); phi=np.where(h.w('Head','Neck')>.5,-1.,np.minimum(phi,armless(h)))
    P,N_,E=suit(w,phi,red,off=.0046,smooth=9,name='dress',uv=lambda P: np.column_stack([np.arctan2(P[:,0],P[:,2]+.01)*.13,P[:,1]])); edging(w,P,N_,E,.0044,'gem:ffb9c4','pipe')
    for g in (1,-1): cord(w,f'over{g}',[[g*.082,1.398,.052],[g*.082,1.424,.020],[g*.084,1.424,-.022],[g*.090,1.388,-.062],[g*.100,1.30,-.092],[g*.104,1.20,-.088],[g*.090,1.115,-.074]],.0068,'gem:ff9fb0',n=64,off=.0032)
    a=np.linspace(0,2*np.pi,61); Y=np.full(61,.987)-.018*np.cos(a)+.022*np.abs(np.sin(a)); L=w.clear(T.at(U(Y),a,.0060)[None],.005,passes=2)[0]; F=L-T.at(U(Y),a,-.03); w.ribbon('belt',L,F/np.linalg.norm(F,axis=1,keepdims=True),.016,'crystal:f3a5b2',.0024,only=['Hips','Spine'])
    w.skirt(T,.985,.955,.275,1.42,nu=96,nv=14,weight=.20,bend=.01,air=1.3,out=.5,hang=lambda k:k**1.2,clear=.008); w.shapes(); w.meta['skirt']['loose']=1.; w.meta['layers']=[dict(mat='fringe:d01a34-d01a34-30',off=0,to=1,k=[3,2]),dict(mat='fringe:a80f26-a80f26-28',off=-.005,to=1,k=[3,2])]; sandals(w,'gem:ff8ea0',sole_mat='patent:5a0713'); w.skin(); w.save()
if __name__=='__main__': globals()[sys.argv[1]]()
