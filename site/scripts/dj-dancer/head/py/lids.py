"""The lids' own skin, from the photo with her eyes shut: through the shut shape, so blinking shows skin and
not the drawn-on lashes and eyeball of the open photo."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from skin import *; import eyes3d
bk=np.load(R/'blink.npz'); vs=v+bk['blink_L']+bk['blink_R']; Eb=pickle.load(open(R/'eyes.pkl','rb')); b=d['v'].astype(float)
T,ti,bc=uvrast('usemtl:M_Face',0); on=ti>=0; Xs=over(T,ti,bc,vs); nrs=over(T,ti,bc,normals(vs,t)); nrs/=np.maximum(np.linalg.norm(nrs,axis=2,keepdims=True),1e-6)
closed=rd('closed.png'); Lc=np.load(R/'pts.npz')['closed'][:,:2]; Lf=np.load(R/'pts.npz')['front'][:,:2]
# the shut photo beside the open one: the whole head's small shift, from points that don't move in a blink
still=[10,151,9,8,168,6,197,195,5,4,1,2,98,327,205,425,50,280,234,454,127,356,152,61,291]; M,_=cv2.estimateAffinePartial2D(Lf[still],Lc[still],method=cv2.RANSAC,ransacReprojThreshold=6); print('shift',M.round(3).tolist())
H,W=closed.shape[:2]; al=cv2.warpAffine(closed,M,(W,H),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP)
# where her lids meet in the shut photo against where the shape shuts, column by column
q=C[0](vs)
cv2.imwrite(str(R/'ref/shut.jpg'),(np.clip(al,0,1)*255).astype(np.uint8)[880:1220,380:1350,::-1])
from wire import wire
w=wire((np.clip(al,0,1)*255).astype(np.uint8).copy(),C[0],vs,d['f'][:9230],(420,900,1310,1180),2,t=t); cv2.imwrite(str(R/'ref/shutw.jpg'),w[...,::-1],[1,90])
if __name__=='__main__':
    # the photo's own line where the lids meet (the lashes' top edge), measured column by column, and the shape's; the
    # photo moved up or down so they are one
    L8=cv2.cvtColor((np.clip(al,0,1)*255).astype(np.uint8),cv2.COLOR_RGB2LAB)[...,0].astype(np.float32); L8=cv2.GaussianBlur(L8,(0,0),1.6)
    raw={s:d['exs'][list(d['ex']).index('eyeBlink_'+s)].astype(float) for s in 'LR'}; shift=np.zeros((H,W),np.float32); wsh=np.zeros((H,W),np.float32)
    for s in 'LR':
        m=np.where((np.arange(len(b))<9409)&((b[:,0]>0)==(s=='L'))&(np.linalg.norm(b-eyes3d.BC[s],axis=1)<3))[0]; top=raw[s][m,1]
        xs=np.linspace(q[m][top<-.6][:,0].min()+6,q[m][top<-.6][:,0].max()-6,40); lx=[];mod=[];pho=[]
        for x in xs:
            k=m[(np.abs(q[m,0]-x)<5)&(top<-.25)]
            if len(k)<2: continue
            y=q[k,1].max(); col_=L8[int(y)-34:int(y)+40,int(x)-3:int(x)+4].mean(1); g=np.gradient(cv2.GaussianBlur(col_[:,None],(0,0),1.5)[:,0]); j=np.argmin(g[6:-6])+6
            lx.append(x); mod.append(y); pho.append(int(y)-34+j)
        lx,mod,pho=map(np.array,(lx,mod,pho)); dy=pho-mod; med=np.array([np.median(dy[max(0,i-4):i+5]) for i in range(len(dy))]); dy=np.convolve(np.pad(med,3,mode='edge'),np.ones(7)/7,'valid'); print(s,'photo line below the shape\'s, px',dy.round(1)[::5])
        yy_,xx_=np.mgrid[0:H,0:W]; sx=np.interp(np.arange(W),lx,dy)[None]; ym=np.interp(np.arange(W),lx,mod)[None]; fall=np.exp(-((yy_-ym)/60.)**2)*np.exp(-(np.maximum(np.maximum(lx[0]-xx_,xx_-lx[-1]),0)/40.)**2); shift+=(sx*fall).astype(np.float32)
    mx,my=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32)); al2=cv2.remap(al,mx,my+shift,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    cl,fl,sl=project(al2,C[0],Xs,nrs,vs)
    Z=np.load(R/'skin1.npz'); col=Z['col'].astype(np.float32)/65535
    # which ring round the eye each texel is on: 0 the lining's end, 1 to 4 the lid's thickness, 4 to 5 where the lashes
    # root, 5 to 9 the lid's skin up to the fold, above that the brow's side
    lev=np.full(len(b),14.); updn=np.zeros(len(b))
    for s in 'LR':
        h=list(eyes3d.H[s]); L_={i:0 for i in h}; fr=h
        for k in range(1,14):
            nx=[]
            for i in fr:
                for j in loops.adj[i]:
                    if j not in L_: L_[j]=k; nx.append(j)
            fr=nx
        ys=b[h]; xi,xo=ys[np.argmin(np.abs(ys[:,0]))],ys[np.argmax(np.abs(ys[:,0]))]
        for i,k in L_.items(): lev[i]=k; tt_=(b[i,0]-xi[0])/(xo[0]-xi[0]); updn[i]=np.clip((b[i,1]-(xi[1]+(xo[1]-xi[1])*np.clip(tt_,0,1)))/.12,-1,1)
    lv=over(T,ti,bc,lev[:,None])[...,0]; ud=over(T,ti,bc,updn[:,None])[...,0]; lv=np.where(on,lv,14); np.savez_compressed(R/'uv_lev.npz',lv=lv.astype(np.float16),ud=ud.astype(np.float16))
    up_=sm(ud,-.2,.5); bx=over(T,ti,bc,np.abs(b[:,0:1]))[...,0]
    lid=up_*(1-sm(lv,9.3,10.3))*sm(lv,3.6,4.6)*sm(bx,1.95,2.25)*(1-sm(bx,4.55,4.9)); see_=np.clip(sl*sm(fl,.05,.25),0,1)
    # their colour to the open photo's by the skin just above the fold
    ringm=((lv>10)&(lv<12.6)&(ud>.6)&sl).astype(np.float32); lr=np.log(np.clip(col,.03,1))-np.log(np.clip(cl,.03,1)); g=nconv(lr,ringm,50.); cl2=np.clip(cl*np.exp(np.clip(g,-.25,.25)),0,1)
    # (the shut photo's lashes begin at the edge: the lid's lowest skin is carried down over them)
    good=((lv>5.6)&(lv<11)&(ud>.2)&sl&(cl2.min(-1)>.22)).astype(np.float32); fillc=spread(cl2*good[...,None],good,4,6); useb=sm(lv,5.2,6.4)[...,None]; lidc=cl2*useb+fillc*(1-useb)
    lidm=cv2.GaussianBlur((lid*on).astype(np.float32),(0,0),2.2)[...,None]; c2=col*(1-lidm)+lidc*lidm
    # the lids' thickness and lining: moist and pink, a little darker inwards
    skinref=np.median(col[(lv>10)&(lv<12)&on],0); wet=np.array([.80,.56,.50],np.float32)*(.62+.38*np.clip(lv/3.,0,1))[...,None]
    inm=np.where(ud>0,1-sm(lv,3.4,4.2),1-sm(lv,2.3,3.2)); inm=cv2.GaussianBlur((inm*on*(lv<13)).astype(np.float32),(0,0),1.6)[...,None]; c2=c2*(1-inm)+wet*inm
    # the line where the upper lashes root: dark brown, thin in the inner corner, thicker outwards
    th=.55+.75*sm(bx,2.2,4.0); ln=np.exp(-((lv-4.35)/th)**2)*up_*sm(bx,1.9,2.4)*(1-sm(bx,4.5,4.8)); ln=np.where(lv<4.35,np.maximum(ln,up_*sm(lv,3.0,4.0)*sm(bx,1.9,2.4)*(1-sm(bx,4.5,4.8))),ln); ln=cv2.GaussianBlur((ln*on).astype(np.float32),(0,0),1.5)[...,None]*.86
    c2=c2*(1-ln)+np.array([.135,.095,.085],np.float32)*ln
    np.savez_compressed(R/'skin2.npz',col=(np.clip(c2,0,1)*65535).astype(np.uint16),lid=(lidm[...,0]*255).astype(np.uint8),on=on)
    y0,y1,x0,x1=360,720,480,1568
    cv2.imwrite(str(R/'ref/lid.jpg'),(np.concatenate([col[y0:y1,x0:x1],lidc[y0:y1,x0:x1],c2[y0:y1,x0:x1]],0)[...,::-1]*255).astype(np.uint8),[1,90])
