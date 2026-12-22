import sys; sys.path.insert(0,'/home/claude/head/py')
import look; from look import *
v=np.load(R/'v5.npy'); E=pickle.load(open(R/'eyes.pkl','rb')); bk=np.load(R/'blink.npz'); P,F=with_balls(v,E)
n0=len(v); vv=np.concatenate([v,P+E['c']['L'],P+E['c']['R']]); F2=np.concatenate([F+n0,F+n0+len(P)]); look.t=np.concatenate([t,F2]); look.mat=np.concatenate([mat,np.full(len(F2),'ball')])
sk=NOT+['usemtl:M_ScleraLeft','usemtl:M_ScleraRight','usemtl:M_IrisLeft','usemtl:M_IrisRight']
def bl(k): o=vv.copy(); o[:n0]+=k*(bk['blink_L']+bk['blink_R']); return o
A=np.concatenate([shot(vv,y,skip=sk) for y in (0,-40,-90)]+[shot(vv,0,skip=sk,light=(0,.9,.45))],1); B=np.concatenate([np.concatenate([shot(bl(k),0,0,1200,500,9.6,(0,3.4,8),skip=sk) for k in q],1) for q in ((0,.35),(.7,1))],0)
cv2.imwrite(str(R/'ref/l1.jpg'),A[...,::-1],[1,90]); cv2.imwrite(str(R/'ref/l2.jpg'),B[...,::-1],[1,90])
