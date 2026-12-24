"""Her clothes. Each: fitted pieces that go with her skin, a skirt for the page's cloth, straps, edges, shoes.
python3 outfits.py <name>"""
import sys
from shoes import *
SK=['Hips','Spine','Spine1','Spine2','LeftUpLeg','RightUpLeg','LeftShoulder','RightShoulder']
def start(name): h=Her(); w=Wear(h,name); T=trunk(h); yc=T.C[:,1]; return h,w,T,yc,(lambda y: np.interp(-np.asarray(y,float),-yc,T.u))
def bodice(w,T,U,top,low,mat,na=120,nr=46,bridge=.55,uv=1.,name='dress',ruche=None,edge=.013,rim=(True,False),snug=0.,plan=False):
    yc=T.C[:,1]; R0=T.R.copy(); T.hull(ss(yc,1.10,1.20)*(1-ss(yc,1.30,1.36))*bridge+.25*(1-ss(np.abs(yc-1.0),.05,.12))); f=round_curve(top); a=np.linspace(0,2*np.pi,na+1); y1=f(a); t=np.linspace(0,1,nr)[:,None]; Y=y1[None]*(1-t)+low*t; A_=np.broadcast_to(a,Y.shape)
    e=.0020+.0018*ss(y1[None]-Y,0,.03)+(.004-snug)*ss(1.20-Y,0,.06)*ss(Y-1.0,0,.06); P=T.at(U(Y),A_,e)
    # a deep neckline's edges lie on her, not across the hollow between her breasts
    R1=T.R; T.R=R0; P0=T.at(U(Y),A_,e*.7); T.R=R1; ed_=np.min(np.linalg.norm(P[:,:,None]-P[0][None,None],axis=-1),axis=2); front_=(1-ss(np.abs(np.where(A_>np.pi,A_-2*np.pi,A_)),.55,.9)); P=P+(P0-P)*((1-ss(ed_,.008,.05))*front_)[...,None]
    if ruche is not None: P=P+T_out(T,U,Y,A_)*ruche(A_,Y)[...,None]
    # (over her bust the cloth rounds off what's under it)
    tips=[w.h.v[m][np.argmax(w.h.v[m][:,2])] for m in (w.h.on&(w.h.w('Spine2','Spine1')>.5)&(np.sign(w.h.v[:,0])==g)&(np.abs(w.h.v[:,0])>.03)&(np.abs(w.h.v[:,0])<.15)&(w.h.v[:,1]>1.2)&(w.h.v[:,1]<1.34) for g in (-1,1))]; near=sum(np.exp(-(np.linalg.norm(P-t_,axis=-1)/.040)**2) for t_ in tips)*ss(y1[None]-Y,.024,.050); wide_=np.clip(sum(np.exp(-(np.linalg.norm(P-t_,axis=-1)/.062)**2) for t_ in tips),0,1)*ss(y1[None]-Y,.004,.030)
    for _ in range(3): P=P*(1-wide_[...,None]*.6)+np.stack([gaussian_filter(P[...,i],(2.2,2.9),mode=('nearest','wrap')) for i in range(3)],-1)*wide_[...,None]*.6
    P=w.clear(P,.0019+.0019*ss(y1[None]-Y,.0,.03)-.0050*near,passes=4); u=P[...,:2] if plan else cloth_uv(P)*uv; w.sheet(name,P,mat,u,rim=rim,only=SK,blur=(2.5,3.)); hid=w.hide.copy(); w.under(P,edge,(True,rim[1]),.014)
    # (between her breasts the nearest cloth is the other side's: what's above the neckline's edge there stays)
    h=w.h; i=np.clip(np.searchsorted(-yc,-h.v[:,1]),0,len(yc)-1); d=h.v-T.C[i]; an=np.arctan2((d*T.S[i]).sum(1),(d*T.F[i]).sum(1)); w.hide&=hid|~((h.v[:,1]>f(an)-edge*.9)&(np.abs(an)<1.2)); return P,f
def cloth_uv(P):
    """the cloth's own measure, metres over it both ways from the middle of her front and up from its bottom edge: what's sewn on it is one size all over (its seam down her back)"""
    s=np.concatenate([np.zeros((len(P),1)),np.cumsum(np.linalg.norm(np.diff(P,axis=1),axis=2),1)],1); k=np.arange(P.shape[1])>P.shape[1]//2; v=np.concatenate([np.zeros((1,P.shape[1])),np.cumsum(np.linalg.norm(np.diff(P[::-1],axis=0),axis=2),0)])[::-1]; return np.stack([np.where(k[None],s-s[:,-1:],s),-v],-1)
def T_out(T,U,Y,A_): d=T.at(U(Y),A_,.01)-T.at(U(Y),A_,0.); return d/np.linalg.norm(d,axis=-1,keepdims=True)
def straps(w,P,mat,a0=46,a1=128,width=.0065,na=120,thick=.002):
    for s_ in (1,-1):
        i0,i1=int(round(a0/360*na)),int(round(a1/360*na)); p0=P[0,i0 if s_>0 else na-i0]; p1=P[0,i1 if s_>0 else na-i1]; L,F=w.over_shoulder(abs(p0[0]),abs(p1[0]),p0[1]-.021,p1[1]-.021,side=s_); l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(L,axis=0),axis=1))]; L=L-F*(.0085*((1-ss(l,.006,.020))+(1-ss(l[-1]-l,.006,.020))))[:,None]; w.ribbon(f'strap{s_}',L,F,width,mat,thick,soft_w=3.5,on='dress')      # (its ends go in behind the dress's edge)
def pants(w,mat,top=.985,leg=.835):
    # (of the dress's own stuff: where a dance has the skirt ride up, it's the dress still)
    h=w.h; f=(h.v[:,1]<top)&(h.v[:,1]>leg-.03)&(h.fam('LeftForeArm')+h.fam('RightForeArm')+h.fam('LeftHand')+h.fam('RightHand')+h.fam('LeftArm')+h.fam('RightArm')<.2)&h.on; cut_=leg+.30*np.maximum(np.abs(h.v[:,0])-.06,0); phi=np.minimum(top-h.v[:,1],h.v[:,1]-cut_); phi=np.where(h.fam('LeftForeArm')+h.fam('RightForeArm')+h.fam('LeftHand')+h.fam('RightHand')+h.fam('LeftArm')+h.fam('RightArm')<.2,phi,-1.); w.shell('shorts',phi,.0034,mat,smooth=14,edge=.006,only=['Hips','Spine','LeftUpLeg','RightUpLeg'])
def belt(w,T,U,y0,y1,mat,off=.0065,name='belt'):
    a=np.linspace(0,2*np.pi,121); Y=np.linspace(y0,y1,6)[:,None]*np.ones(121); of=np.broadcast_to(np.linspace(*(off if isinstance(off,tuple) else (off,off)),6)[:,None],Y.shape); P=T.at(U(Y),np.broadcast_to(a,Y.shape),of); P=w.clear(P,of*.8); w.sheet(name,P,mat,np.stack([np.broadcast_to(a*.13,Y.shape),Y],-1),only=SK,blur=(2.5,3.)); return P
def boots(w,mat,top=.50,sole_mat=None):
    """close-fitting boots on thin heels: her toes gone into one smooth toe"""
    h=w.h
    for sd in ('Left','Right'):
        lg=h.w(sd+'Leg',sd+'Foot',sd+'ToeBase',sd+'UpLeg'); phi=np.where(lg>.5,top-h.v[:,1]+.012*np.cos(np.arctan2(h.v[:,0]-h.T[sd+'Leg'][0],h.v[:,2]-h.T[sd+'Leg'][2])),-1.); toe=h.w(sd+'ToeBase',sd+'Foot'); soft=toe*ss(h.v[:,2],.06,.11); q=foot(h,sd)
        off=.0032+.0032*soft+.0022*ss(h.v[:,1],.25,.45)
        bump=lambda v: .0016*np.sin(v[:,1]*210+3*np.arctan2(v[:,0]-h.T[sd+'Leg'][0],v[:,2]))*np.exp(-((v[:,1]-.215)/.06)**2)
        # one smooth toe over all five: the front of her foot in a hull of its own
        from scipy.spatial import ConvexHull
        ft=h.v[(toe>.5)&h.on&(h.v[:,2]>.035)]; hu=ConvexHull(ft); hv=hu.points; hc=ft.mean(0); ht=hu.simplices.copy(); fn=np.cross(hv[ht[:,1]]-hv[ht[:,0]],hv[ht[:,2]]-hv[ht[:,0]]); fl=(fn*(hv[ht].mean(1)-hc)).sum(1)<0; ht[fl]=ht[fl][:,::-1]; hp,hi,hb=sample(hv,ht,24000,3); fn=np.cross(hv[ht[:,1]]-hv[ht[:,0]],hv[ht[:,2]]-hv[ht[:,0]]); fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12; hn=fn[hi]; tr=cKDTree(hp)
        def over(q,n,toe=toe):
            k=(toe*ss(h.v[:,2],.055,.095))[:,None]; i=np.where(k[:,0]>0)[0]; dd,j=tr.query(q[i],k=60); g=np.exp(-(dd/.006)**2)+1e-9; g/=g.sum(1,keepdims=True); p=(hp[j]*g[...,None]).sum(1); m=(hn[j]*g[...,None]).sum(1); m/=np.linalg.norm(m,axis=1,keepdims=True)+1e-9; q=q.copy(); n=n.copy(); q[i]=q[i]*(1-k[i])+(p+m*.0042)*k[i]; n[i]=n[i]*(1-k[i])+m*k[i]; n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9; return q,n
        w.shell('boot'+sd[0],phi,off,mat,smooth=5,over=over,bump=bump,only=[sd+'Leg',sd+'Foot',sd+'ToeBase',sd+'UpLeg'],uv=lambda P: np.column_stack([np.arctan2(P[:,0]-h.T[sd+'Leg'][0],P[:,2])*.05,P[:,1]])); sole(w,sd,sole_mat or mat,q,over=.0055)
def party():
    """派对：玫瑰金亮片吊带短裙，深 V，露背；金色细带高跟鞋"""
    h,w,T,yc,U=start('party'); P,_=bodice(w,T,U,{0:1.210,7:1.226,12:1.264,16:1.312,20:1.348,25:1.362,38:1.370,46:1.370,54:1.360,72:1.324,90:1.300,115:1.268,140:1.215,165:1.145,180:1.128},.965,'sequin')
    w.skirt(T,.985,.948,.232,1.16,nu=80,nv=13,weight=.34,bend=.30,air=.7); w.shapes(); w.meta['layers']=[dict(mat='sequin',off=0,to=1)]; straps(w,P,'gold'); pants(w,'sequin'); sandals(w,'gold'); w.skin(); w.save()
def sweet():
    """甜美：心形领的真丝上身，绣粉色小花，细细的粉缎腰带，两层薄纱大摆短裙；银色高跟凉鞋"""
    h,w,T,yc,U=start('sweet'); w.nail='nail:dd9096'; P,_=bodice(w,T,U,{0:1.286,7:1.300,13:1.328,19:1.350,25:1.361,34:1.366,44:1.365,58:1.346,78:1.306,100:1.276,130:1.240,160:1.212,180:1.206},1.094,'silkbloom:f8efe9-f3bcc8',bridge=.35)
    belt(w,T,U,1.112,1.086,'satin:f3b4c4',(.0088,.0100)); w.skirt(T,1.092,1.064,.450,4.0,nu=96,nv=17,weight=.070,bend=.10,air=1.8,keep=95,out=1.05,clear=.012); w.shapes(); w.meta['layers']=[dict(mat='silk:f8eee8-f4c3cd-44',off=0,to=1,k=[1,2]),dict(mat='tulle:fbf1ed-f3b3c1-46',off=.008,to=1)]
    straps(w,P,'silk:f8efe9-f8efe9-900',44,132,.0075); pants(w,'cotton:f3dcdc',1.06,.80); sandals(w,'silver'); w.skin(); w.save()
def gown():
    """晚礼服：酒红缎面，深 V 到胸下，露背，拖到脚踝，左腿高开叉；金色高跟凉鞋"""
    h,w,T,yc,U=start('gown'); ru=lambda A_,Y: .0022*np.sin((Y*150+np.abs(np.where(A_>np.pi,A_-2*np.pi,A_))*3.2))*np.exp(-((Y-1.09)/.055)**2)*(np.abs(np.where(A_>np.pi,A_-2*np.pi,A_))<2.4)
    P,_=bodice(w,T,U,{0:1.172,6:1.190,11:1.250,16:1.310,20:1.347,25:1.360,38:1.367,46:1.367,54:1.356,72:1.316,90:1.286,115:1.245,140:1.175,165:1.095,180:1.080},.950,'satin:7a1022',ruche=ru)
    w.skirt(T,.968,.934,.885,2.45,nu=92,nv=24,weight=.24,bend=.20,air=.8,keep=7,slits=[(32,.70)],out=.5,hang=lambda k:k**1.9); w.shapes(); w.meta['layers']=[dict(mat='satin:7a1022',off=0,to=1)]; straps(w,P,'satin:7a1022',45,120,.009); pants(w,'satin:7a1022'); sandals(w,'gold'); w.skin(); w.save()
def club():
    """夜店：黑色皮革抹胸和高腰小皮裙，敞开的短机车夹克，银拉链；黑色细跟长靴"""
    h,w,T,yc,U=start('club'); v=h.v; P,_=bodice(w,T,U,{0:1.272,7:1.290,13:1.322,19:1.347,26:1.360,40:1.362,56:1.348,78:1.304,100:1.274,130:1.255,160:1.248,180:1.246},1.098,'leather',bridge=.25,rim=(True,True),name='top',snug=.001)
    # the skirt, its band, and a buckle
    belt(w,T,U,1.045,1.004,'leather',.0068); w.skirt(T,1.030,.985,.235,1.36,nu=72,nv=12,weight=.62,bend=.70,air=.5,keep=30); w.shapes(); w.meta['layers']=[dict(mat='leather',off=0,to=1)]
    b=T.at(U(np.array([1.0245])),np.array([0.]),.013)[0]; bx=[]; q=np.array([[-.017,.012],[.017,.012],[.017,-.012],[-.017,-.012],[-.017,.012]]); L=np.concatenate([np.linspace(q[i],q[i+1],7)[:-1] for i in range(4)]+[q[:1]]); w.ribbon('buckle',np.column_stack([L[:,0],b[1]+L[:,1],np.full(len(L),b[2])]),np.tile([0,0,1.],(len(L),1)),.006,'silver',.003,only=['Hips','Spine'])
    # a zip up the middle of the top
    y=np.linspace(1.236,1.104,30); Z=T.at(U(y),np.zeros(30),.0062); w.ribbon('zip',Z,np.tile([0,0,1.],(30,1)),.0055,'silver',.0016,only=SK)
    jacket(w,h); pants(w,'leather',1.02); boots(w,'leather'); w.skin(); w.save()
def jacket(w,h,mat='leather'):
    v=h.v; arm=h.fam('LeftArm')+h.fam('RightArm')+h.fam('LeftForeArm')+h.fam('RightForeArm')+h.fam('LeftHand')+h.fam('RightHand'); y=v[:,1]; x=np.abs(v[:,0]); z=v[:,2]
    along=np.full(len(v),-1.)
    for sd in ('Left','Right'): a,b=h.T[sd+'ForeArm'],h.T[sd+'Hand']; t=((v-a)@(b-a))/((b-a)@(b-a)); m=h.fam(sd+'Arm')+h.fam(sd+'ForeArm')+h.fam(sd+'Hand')>.5; along=np.where(m,t,along)
    hem=(y-1.150)+ss(arm,.25,.6)*1.; cuff=(.90-along)*.2; o=np.interp(y,[1.14,1.22,1.30,1.36,1.40,1.43],[.078,.088,.092,.084,.076,.084]); front=(x-o)+ss(-z+.020,0,.03)*1.+ss(arm,.3,.7)*1.; nk=np.maximum(1.428-y,np.hypot(v[:,0],z+.012)-.072); phi=np.minimum(np.minimum(hem,cuff),smin(front,nk,.012)); phi=np.where(h.w('Head')>.3,-1.,phi)
    def folds(v):
        f=np.zeros(len(v))
        for sd in ('Left','Right'):
            sh,el,ha=h.T[sd+'Arm'],h.T[sd+'ForeArm'],h.T[sd+'Hand']
            for a,b,c,wd in ((sh,el,.86,.16),(el,ha,.12,.20),(el,ha,.86,.12)):
                d=b-a; t=((v-a)@d)/(d@d); u=np.cross(d/np.linalg.norm(d),[0,0,1.]); q=v-a-np.outer(t,d); an=np.arctan2(q@u,q@np.array([0,0,1.])); near=np.linalg.norm(q,axis=1)<.09; f+=np.where(near,.0030*np.sin(t*46*np.linalg.norm(d)/.22+1.7*np.sin(an+.6))*np.exp(-((t-c)/wd)**2),0)
        return f
    P,N_,E=w.shell('jacket',phi,.0095+.003*(1-ss(arm,.3,.6)),mat,smooth=9,bump=folds,rim=.005,edge=.02,only=['Spine*','LeftShoulder','RightShoulder','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand','Neck','Hips'])
    # silver down both front edges, and a small collar standing round her neck
    for c in chainup(E):
        c=np.array(c); q=P[c]; 
        if len(c)<20: continue
        up_=np.where((q[:,1]>1.400)&(np.hypot(q[:,0],q[:,2]+.012)<.115))[0]
        if len(up_)>12: stand(w,q[up_[0]:up_[-1]+1],mat)
        fr=(np.abs(q[:,0])<.14)&(q[:,2]>-.01)&(q[:,1]>1.158)&(q[:,1]<1.402)
        for sg in (1,-1):
            i=np.where(fr&(np.sign(q[:,0])==sg))[0]
            if len(i)<8: continue
            g=q[i]; o=np.argsort(g[:,1]); g=g[o]; nn=N_[c[i]][o]; k=np.linspace(0,len(g)-1,40); L=np.column_stack([np.interp(k,np.arange(len(g)),g[:,j]) for j in range(3)]); L=np.stack([gaussian_filter1d(L[:,j],2.5,mode='nearest') for j in range(3)],1); F=np.column_stack([np.interp(k,np.arange(len(g)),nn[:,j]) for j in range(3)]); F/=np.linalg.norm(F,axis=1,keepdims=True)
            w.ribbon(f'edge{"L" if sg>0 else "R"}',L+F*.0012,F,.0042,'silver',.0015,only=SK+['Neck'])
def smin(a,b,k): m=np.minimum(a,b); return m-k*np.log(np.exp(-(a-m)/k)+np.exp(-(b-m)/k))
def stand(w,L,mat,high=.021):
    """a small collar standing up from a neckline (a line round her neck, one front corner to the other)"""
    n=72; k=np.linspace(0,len(L)-1,n); L=np.column_stack([np.interp(k,np.arange(len(L)),L[:,j]) for j in range(3)]); L=np.stack([gaussian_filter1d(L[:,j],2.2,mode='nearest') for j in range(3)],1); o=L-[0,0,-.012]; o[:,1]=0; o/=np.linalg.norm(o,axis=1,keepdims=True); t=np.linspace(0,1,n); h=high*np.minimum(1,np.sin(np.clip(np.minimum(t,1-t)/.10,0,1)*np.pi/2)*1.); q=np.linspace(0,1,6)[:,None,None]
    P=(L-[0,.004,0]+o*.0015)[None]+(np.array([0,1.,0])[None,None]*q*(h[None,:,None]+.004))+o[None]*(.0050*np.sin(q*np.pi*.5)-.0035*q*q); w.sheet('stand',P[::-1],mat,np.stack([np.broadcast_to(t[None]*.36,(6,n)),np.broadcast_to(1-q[...,0]*.02,(6,n))],-1),rim=(True,False),thick=.0034,wrap=False,only=['Spine2','LeftShoulder','RightShoulder','Neck'],blur=(1.,4.))
def qipao():
    """旗袍：正红提花缎，立领，胸口水滴镂空，无袖，两边开叉到大腿，金色滚边和盘扣；金色高跟鞋"""
    h,w,T,yc,U=start('qipao'); v=h.v; y=v[:,1]; x=np.abs(v[:,0]); z=v[:,2]; arm=h.fam('LeftForeArm')+h.fam('RightForeArm')+h.fam('LeftHand')+h.fam('RightHand')
    hole=np.interp(y,[1.268,1.285,1.31,1.335,1.36,1.385,1.400],[-.02,.012,.023,.026,.022,.012,-.02]); up_=h.fam('LeftArm')+h.fam('RightArm'); a_=np.interp(y,[1.30,1.34,1.39,1.44],[.30,.150,.118,.106]); fr=ss(z,.0,.03)
    nk=np.where(y>1.40,np.hypot(v[:,0],z+.012)-.050,1.); phi=np.minimum.reduce([y-.945,a_-x,np.where((fr>.5)&(y>1.25)&(y<1.41),x-hole,1.),1.452-y+.02*(np.hypot(v[:,0],z+.012)>.06)*0,nk*1.]); phi=np.minimum(phi,(.40-up_)*.10); phi=np.where((arm>.05)|(h.w('Head')>.2)|(y>1.46),-1.,phi)
    P,N_,E=w.shell('dress',phi,.0036,'brocade:b01020',smooth=5,edge=.012,only=SK+['Neck','LeftArm','RightArm'])
    for i,c in enumerate(chainup(E)):
        c=np.array(c); q=P[c]
        # (not round her neck: the collar stands there)
        if len(c)<14 or q[:,1].max()<1.0 or q[:,1].min()>1.39: continue
        cl=np.linalg.norm(q[0]-q[-1])<.02; k=np.linspace(0,len(c)-1,max(24,len(c)//1)); L=np.column_stack([np.interp(k,np.arange(len(c)),q[:,j]) for j in range(3)]); m='wrap' if cl else 'nearest'; L=np.stack([gaussian_filter1d(L[:,j],1.6,mode=m) for j in range(3)],1); F=np.column_stack([np.interp(k,np.arange(len(c)),N_[c][:,j]) for j in range(3)]); w.ribbon(f'pipe{i}',L+F*.0008,F,.0044,'gold',.0018,only=SK+['Neck','LeftArm','RightArm'])
    # her collar
    nf=(h.w('Neck','Head','Spine2')>.5)&h.on&(y>1.36)&(y<1.56)&(x<.12); N2=Tube(h,h.t[nf[h.t].all(1)],[[0,1.505,.004],[0,1.47,-.003],[0,1.43,-.008],[0,1.40,-.006]],na=120,step=.003,even=(4.,6.)); a=np.linspace(.055,2*np.pi-.055,97); yt=1.476+.004*np.cos(a); yb=1.436-.004*np.cos(a); t=np.linspace(0,1,9)[:,None]; Y=yt[None]*(1-t)+yb[None]*t; u=np.interp(-Y,-N2.C[:,1],N2.u); C_=N2.at(u,np.broadcast_to(a,Y.shape),.0056+.0034*np.broadcast_to(t,Y.shape)); w.sheet('collar',C_,'brocade:b01020',np.stack([np.broadcast_to(a*.06,Y.shape),Y],-1),wrap=False,only=['Neck','Spine2']); 
    L=C_[0]; F=L-N2.at(u[0],a,-.02); w.ribbon('ctop',L,F,.0042,'gold',.0016,only=['Neck','Spine2'])
    # frog buttons down from it
    for i,(yy) in enumerate((1.452,1.405)):
        c0=N2.at(np.interp(-yy,-N2.C[:,1],N2.u),0.,.0075) if yy>1.43 else np.array([0,yy,h.v[(np.abs(h.v[:,0])<.012)&(np.abs(y-yy)<.01)&h.on][:,2].max()+.006]); 
        for sg in (1,-1): th=np.linspace(0,2*np.pi,17); L=c0+np.column_stack([sg*(.0095+.0065*np.cos(th)),.0048*np.sin(th),-.0012*np.cos(th)*0+0*th]); w.ribbon(f'frog{i}{"L" if sg>0 else "R"}',L,np.tile([0,0,1.],(17,1)),.0024,'gold',.0016,only=['Neck','Spine2'])
    w.skirt(T,.962,.926,.40,1.10,nu=86,nv=16,weight=.30,bend=.42,air=.7,keep=16,slits=[(92,.80),(268,.80)]); w.shapes(); w.meta['layers']=[dict(mat='brocade:b01020',off=0,to=1)]; pants(w,'brocade:b01020'); sandals(w,'gold'); w.skin(); w.save()
def cloud():
    """云裳：雪白到冰蓝的薄纱长裙。真丝上身，肩和胸口一层绣银花的透明网纱，细细一圈水钻腰带，两层纱的大摆，肩头起两只飘逸的宽袖；银色凉鞋"""
    h,w,T,yc,U=start('cloud'); w.nail='nail:e2a0a4'; v=h.v; plan=lambda P: P[...,:2]
    P,f=bodice(w,T,U,{0:1.318,8:1.326,16:1.346,26:1.363,38:1.367,50:1.360,64:1.338,80:1.310,100:1.290,130:1.276,160:1.268,180:1.266},1.094,'silkbloom:e3eaf7-bfd4f4',bridge=.45)
    # a veil of net over her collarbones, shoulders and back, silver blossoms sewn on it, thick at the bodice, few at its edge
    y=v[:,1]; x=np.abs(v[:,0]); z=v[:,2]; arm=h.fam('LeftArm')+h.fam('RightArm'); fore=h.fam('LeftForeArm')+h.fam('RightForeArm')+h.fam('LeftHand')+h.fam('RightHand'); low=y-1.255
    # (its neckline: a shallow boat over her collarbones, lower at the back)
    nk=np.where(z>-.02,1.424-.034*np.exp(-(x/.060)**2)+.10*np.maximum(x-.085,0)-y,1.396-y)+ss(x,.10,.13)*.3; along=np.full(len(v),0.)
    for sd in ('Left','Right'): a,b=h.T[sd+'Arm'],h.T[sd+'ForeArm']; t=((v-a)@(b-a))/((b-a)@(b-a)); along=np.where((np.sign(v[:,0])==np.sign(a[0]))&(h.fam(sd+'Arm')>.25),t,along)
    phi=np.minimum.reduce([low+ss(arm,.3,.6)*.3,nk,(.10-along)*.25]); phi=np.where((h.w('Head')>.2)|(fore>.05)|(y>1.46),-1.,phi)
    w.shell('veil',phi,.0026,'veil:e9f0ff',smooth=3,uv=plan,rim=.0006,hide=False,only=SK+['Neck','LeftArm','RightArm'])
    a=np.linspace(0,2*np.pi,61); YY=np.full(61,1.0985); L=T.at(U(YY),a,.0105); F=L-T.at(U(YY),a,0.); w.ribbon('belt',L,F,.017,'beads:eef3fc',.0022,only=SK)
    w.skirt(T,1.092,1.064,.99,3.9,nu=88,nv=20,weight=.075,bend=.10,air=1.7,keep=95,out=1.02,hang=lambda k:k**1.15,clear=.015); w.shapes(('Hips','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot','Spine','Spine1','Spine2'),also=dict(LeftFoot=['LeftToeBase'],RightFoot=['RightToeBase'])); w.meta['layers']=[dict(mat='silk:dbe5f6-a4c3f1-68',off=0,to=.68,k=[1,2]),dict(mat='tulle:e6eefc-86b2ef',off=.007,to=1)]
    # her sleeves, from a jewelled band high on each arm
    for sd in ('Left','Right'):
        r0=w.sleeve(sd,.10,.74,4.2,[dict(mat='tulle:e4edfb-93bcf2-76',off=0,to=1)],nu=28,nv=13,hang=lambda k:k**.7); c=np.concatenate([r0,r0[:1]]); m=c[:-1].mean(0); k=np.linspace(0,len(c)-1,49); L=np.column_stack([np.interp(k,np.arange(len(c)),c[:,j]) for j in range(3)]); F=L-m; w.ribbon('band'+sd,L,F,.013,'beads:eef3fc',.0022,only=[sd+'Arm',sd+'Shoulder'])
    import jewels; J=jewels.Jewels(w); jewels.blossoms(J); jewels.brow(J); J.done()
    pants(w,'cotton:c9d8f0',1.06,.80); sandals(w,'silver'); w.skin(); w.save()
if __name__=='__main__': globals()[sys.argv[1]]()
