import cv2, numpy as np, glob
D='/tmp/claude-tool-results/24cd48ae-d1de-595f-93f1-06ae477cd70d/mcp-remote-devices-blob-'
def load(k): return cv2.imread(glob.glob(D+k+'*.jpg')[0])
S=2; Z=1.75; W,H=864*S,1152*S
def put(tiles,out,z=Z):
    acc=np.zeros((H,W,3),np.float64); wt=np.zeros((H,W),np.float64)
    for k,x,y in tiles:
        im=load(k).astype(np.float32); h,w=im.shape[:2]; kx=z*w/1024/S; ky=z*h/768/S
        # canvas pixel (cx,cy) -> tile pixel
        M=np.array([[kx,0,(-x*S+.5)*kx-.5],[0,ky,(-y*S+.5)*ky-.5]])
        a=cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
        m=np.minimum.reduce([np.arange(w)[None,:].repeat(h,0),np.arange(w)[::-1][None,:].repeat(h,0),np.arange(h)[:,None].repeat(w,1),np.arange(h)[::-1][:,None].repeat(w,1)]).astype(np.float32)
        m=np.clip((m-2)/60,0,1); mm=cv2.warpAffine(m,M,(W,H),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP)
        # a tile at the picture's own edge keeps its weight there
        on=cv2.warpAffine(np.ones((h,w),np.float32),M,(W,H),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP)>.98; mm=np.where(on,np.maximum(mm,1e-3),0)
        acc+=np.clip(a,0,255)*mm[...,None]; wt+=mm
    o=acc/np.maximum(wt,1e-9)[...,None]; o[wt==0]=128
    cv2.imwrite(out,np.clip(o,0,255).astype(np.uint8)); return o,wt
F='1797975426634-','1797975426635-'
front,_=put([(F[0]+'wdvlwc',0,0),(F[0]+'ajc2ns',279,0),(F[0]+'wgz7cf',0,357),(F[0]+'zeghcq',279,357),(F[1]+'5gubfp',0,713),(F[1]+'saxqzx',279,713)],'/home/claude/head/photo/front.png')
G='1797975439677-','1797975439678-'
side,_=put([(G[0]+'j6bf27',0,0),(G[0]+'0mgx7u',279,0),(G[0]+'ir744h',0,357),(G[0]+'lrafrz',279,357),(G[1]+'zn563q',0,713),(G[1]+'9ntnhf',279,713)],'/home/claude/head/photo/side.png')
q='1797975441307-','1797975441308-'
def mix(full,tiles,out):
    a,_=put([(full,-336,0)],'/tmp/a.png',z=2/3); b,w=put(tiles,'/tmp/b.png')
    k=np.clip(w,0,1)[...,None]; o=a*(1-k)+b*k; cv2.imwrite(out,np.clip(o,0,255).astype(np.uint8)); return o
smile=mix(q[1]+'8f9ldj',[(q[0]+'q1q95f',140,357),(q[1]+'onixts',140,640)],'/home/claude/head/photo/smile.png')
closed=mix(q[1]+'2sdyp2',[(q[1]+'thnxz5',140,300)],'/home/claude/head/photo/closed.png')
S4=np.concatenate([cv2.resize(x.astype(np.float32),(648,864),interpolation=cv2.INTER_AREA) for x in (front,side,smile,closed)],1)
cv2.imwrite('/home/claude/head/ref/photos.jpg',S4,[1,90])
