"""Her teeth, as her smile's photo has them: ten above and eight below, each a rounded block on the arch of her
jaw, where the photo shows its edges; warm at the gum, a little clear at the edge, darker towards the cheeks."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import *; import pickle, loops
S=pickle.load(open(R/'smile_cam.pkl','rb')); c=Cam(S['R'],S['T'],S['f'],S['c']); v5=np.load(R/'v5.npy'); vs=v5+np.load(R/'smile.npy')
def ray(p,z):
    e=np.array([(p[0]-c.c[0])/c.f,(p[1]-c.c[1])/c.f,1.]); w=c.R.T@e; o=c.pos; return o+w*(z-o[2])/w[2]
# each tooth in the photo: its sides, its lowest point (x, y), how its edge is cut (0 straight, 1 a point), how tall
UP=[(791,857,824,1660,.10,1.04),(863,928,896,1659.5,.10,1.04),(741,790,768,1650,.22,.92),(931,981,953,1649,.22,.92),(702,742,724,1641,.75,1.0),(981,1019,1000,1640,.75,1.0),(675,704,691,1627.5,.7,.86),(1018,1048,1031,1628,.7,.86),(657,677,667,1612.5,.5,.76),(1046,1064.5,1056,1611.5,.5,.76)]
iu=[i for i in loops.LIP_IN]; mid=[i for i in iu if abs(v5[i,0])<.5]; print('lips inside, middle: z',vs[mid][:,2].round(2),'y',vs[mid][:,1].round(2)); cor=[min(iu,key=lambda i:v5[i,0]),max(iu,key=lambda i:v5[i,0])]; print('corners',vs[cor].round(2).tolist())
Z0=vs[mid][:,2].max()-.42
arch=lambda x: Z0-.055*np.abs(x)-.235*x**2-.012*x**4
def ss(a,lo,hi): x=np.clip((a-lo)/(hi-lo),0,1); return x*x*(3-2*x)
def sgn(a,e): return np.sign(a)*np.abs(a)**e
def crown(w,h,dp,cut,nu=16,nv=9,e2=.52,e1=.62,up=1,taper=.09):
    """a rounded block standing on its gum: x across, y down to the edge, z out"""
    P=[]; I=[]
    ph=np.linspace(-.55,np.pi/2,nv); th=np.linspace(0,2*np.pi,nu,endpoint=False)
    for f in ph:
        for a in th: P.append([w/2*sgn(np.cos(f),e1)*sgn(np.cos(a),e2),h/2*sgn(np.cos(f),e1)*sgn(np.sin(a),e2),dp*sgn(np.sin(f),.9)])
    P=np.array(P); t_=np.clip(.5-P[:,1]/h,0,1)         # 0 at the gum, 1 at the edge
    P[:,0]*=1-taper*(1-t_)**1.6; P[:,2]=P[:,2]*(1-.40*t_**3)+.05*np.sin(np.pi*np.clip(t_*1.1,0,1))-.10*t_**2
    P[:,1]+=(cut*.16*h)*(np.abs(P[:,0])/(w/2))**1.6*t_**3
    for i in range(nv-1):
        for j in range(nu): a,b=i*nu+j,i*nu+(j+1)%nu; I+=[[a,b,a+nu],[b,b+nu,a+nu]]
    I=np.array(I); return P,I,t_
# (Dec 24: as tall as teeth are, up under her lip: at a full smile half of what showed was gum)
TALL=1.36
def build():
    V=[];I=[];COL=[];J=[]; off=0
    def put(P,i,col,jaw):
        nonlocal off
        V.append(P); I.append(i+off); COL.append(col); J.append(np.full(len(P),jaw)); off+=len(P)
    col0=np.array([[.97,.90,.82],[.97,.90,.82],[.95,.88,.80],[.95,.88,.80],[.90,.79,.66],[.90,.79,.66],[.80,.71,.60],[.80,.71,.60],[.60,.54,.47],[.60,.54,.47]])
    for k,(x0,x1,xm,yb,cut,h) in enumerate(UP):
        h*=TALL
        x_=ray(((x0+x1)/2,yb),Z0)[0]; z=arch(x_); a,b=ray((x0,yb),z),ray((x1,yb),z); w=np.linalg.norm(b-a)*(1.05 if k<4 else .98); m=(a+b)/2; low=ray((xm,yb),z)
        slope=np.arctan(-(arch(m[0]+.05)-arch(m[0]-.05))/.1)     # it faces along the arch's own outward side
        turn=slope*.82; w3=min(w/max(np.cos(turn),.45),.92); P,i,t_=crown(w3*1.035,h,.36 if k<6 else .42,cut)
        Rm=rot(0,turn,0)@rot(np.radians(-7),0,0); Q=P@Rm.T; Q[:,1]+=low[1]+h/2-.075; Q[:,0]+=m[0]; Q[:,2]+=z-.40
        g=np.clip(t_,0,1)[:,None]; q=col0[k]*(1-.17*(1-g)**1.5)*np.array([1.,1-.0,1-.0])-np.array([.02,.05,.09])*(1-g)**1.3; q=q*(1-.10*g**6)+np.array([-.02,.0,.02])*g**6; back=np.clip((P[:,2:3]+.05)/.3,0,1); q=q*(.35+.65*back); put(Q,i,np.clip(q,0,1),0)
        print(k,'x',m[0].round(2),'z',round(float(z),2),'w',round(float(w),2),'turn',np.degrees(turn).round(0),'edge y',low[1].round(2))
    ytop=np.array([ray((824,1660),Z0)[1]]).mean()
    # behind the upper ones, a strip of the same colour in shade, so the lines between them are soft
    s=np.linspace(-2.45,2.45,37); ed=np.interp(s,[-2.45,-2.0,-1.6,-1.1,-.4,.45,1.2,1.75,2.15,2.45],[-3.0,-3.10,-3.14,-3.24,-3.30,-3.29,-3.22,-3.12,-3.10,-2.99]); rows=[np.column_stack([s,ed+.02,arch(s)-.27]),np.column_stack([s,ed+.35,arch(s)-.21]),np.column_stack([s,ed+1.0,arch(s)-.24])]; P=np.concatenate(rows); n=len(s); i=np.array([q for r in range(2) for a in range(n-1) for q in ([r*n+a,r*n+a+1,(r+1)*n+a],[r*n+a+1,(r+1)*n+a+1,(r+1)*n+a])]); put(P,i,np.array([.66,.53,.44])*(.30+.70*np.exp(-(np.abs(P[:,0])/1.9)**4))[:,None],0)
    # below: eight, behind the upper ones, their edges a little under them
    lw=[.54,.60,.68,.70]; x=0.; pos=[]
    for w in lw: pos.append((x+w/2,w)); x+=w*.97
    for s in (-1,1):
        for k,(xc,w) in enumerate(pos):
            xc*=s; z=arch(xc*1.12)-.34; slope=np.arctan(-(arch(xc+.05)-arch(xc-.05))/.1); P,i,t_=crown(w*1.02/np.cos(slope*.8)**.5,.86,.30,.12 if k<2 else .6,taper=.14); P[:,1]*=-1; i=i[:,::-1]; Q=P@rot(0,slope*.82,0).T; Q[:,0]+=xc; Q[:,1]+=ytop+.02-.43+(-.0 if k<2 else .03); Q[:,2]+=z-.30; g=t_[:,None]; q=np.array([.80,.73,.63])*(1-.05*k)*(1-.25*(1-g)**1.5)*(.35+.65*np.clip((P[:,2:3]+.05)/.3,0,1))*.92; put(Q,i,q,1)
    # the gums: a band over the crowns' roots, above and below
    for up in (1,-1):
        s=np.linspace(-2.55,2.55,41); rows=[]; 
        for j,(dy,dz) in enumerate(((-.16,-.10),(.10,.05),(.45,.05),(.85,-.15),(1.1,-.7))):
            sc=.10*np.abs(np.cos(s/.86*np.pi))*(j==0); y=(ytop+.88+.34+sc+dy) if up>0 else (ytop-.66-sc-dy); rows.append(np.column_stack([s*(1 if up>0 else .92),np.full_like(s,0)+y+(.10*(s/2.2)**2 if up>0 else -.02*(s/2.2)**2),arch(s*(1. if up>0 else 1.08))-(.10 if up>0 else .42)+dz]))
        P=np.concatenate(rows); n=len(s); i=np.array([q for r in range(4) for a in range(n-1) for q in ([r*n+a,r*n+a+1,(r+1)*n+a],[r*n+a+1,(r+1)*n+a+1,(r+1)*n+a])]); i=i if up>0 else i[:,::-1]; f=np.exp(-(np.abs(P[:,0])/2.3)**4)[:,None]; put(P,i,np.array([.62,.30,.28])*(.35+.65*f),0 if up>0 else 1)
    # her tongue, low in the mouth
    th=np.linspace(0,2*np.pi,20,endpoint=False); ph=np.linspace(-np.pi/2,np.pi/2,9); P=np.array([[1.75*np.cos(f)*np.cos(a),.50*np.sin(f),2.9*np.cos(f)*np.sin(a)] for f in ph for a in th]); P[:,1]-=.16*np.exp(-(P[:,0]/.35)**2)*(P[:,1]>0); P+=[0,ytop-.78,6.0]
    i=np.array([q for r in range(8) for a in range(20) for q in ([r*20+a,(r+1)*20+a,r*20+(a+1)%20],[r*20+(a+1)%20,(r+1)*20+a,(r+1)*20+(a+1)%20])]); k=ss(P[:,2],3.5,8.8)[:,None]; put(P,i,np.array([.62,.27,.26])*(.12+.6*k),1)
    V,I,COL,J=map(np.concatenate,(V,I,COL,J)); return V,I,COL,J
if __name__=='__main__':
    V,I,COL,J=build(); N=normals(V,I); np.savez(R/'teeth.npz',V=V,I=I,C=COL,J=J,N=N); print('teeth',len(V),'verts',len(I),'tris')
    import cv2; im=cv2.imread(str(R/'photo/smile.png'))[...,::-1].copy(); box=(600,1500,1130,1740); z=4; x0,y0,x1,y1=box; q=cv2.resize(im[y0:y1,x0:x1],None,fx=z,fy=z,interpolation=cv2.INTER_CUBIC); p=c(V); eye=c.pos
    vis=((eye-V)*N).sum(1)>0
    for a in I:
        if J[a[0]]==0 and vis[a].all(): cv2.polylines(q,[((p[a,:2]-[x0,y0])*z*16).astype(int).reshape(-1,1,2)],True,(0,255,120),1,cv2.LINE_AA,4)
    cv2.imwrite(str(R/'ref/teeth.jpg'),q[...,::-1],[1,90])
