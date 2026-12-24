"""The shape Steve was shown on December 22, kept as it is (photo/shape.npz): her head, her blink, her smile, her eyeballs,
the cameras the photos were seen through. `keep.py save` writes it from the work folder, `keep.py` puts it there: finding
it again from the photos (FRESH=1 bash make.sh) comes out a hair different each time, worst at the corners of her eyes."""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from kit import *; import pickle
F=Path(__file__).resolve().parents[1]/'photo/shape.npz'
CAM=('R','T','f','c')
if sys.argv[1:]==['save']:
    E=pickle.load(open(R/'eyes.pkl','rb')); K=pickle.load(open(R/'cams.pkl','rb')); S=pickle.load(open(R/'smile_cam.pkl','rb')); bk=np.load(R/'blink.npz'); P=np.load(R/'pts.npz')
    o=dict(v5=np.load(R/'v5.npy').astype(np.float32),v6=np.load(R/'v6.npy').astype(np.float32),smile=np.load(R/'smile.npy').astype(np.float16),blink_L=bk['blink_L'].astype(np.float16),blink_R=bk['blink_R'].astype(np.float16),eyeL=E['c']['L'],eyeR=E['c']['R'],eye=np.array([E['r'],E['iris']]),b=K['b'],names=np.array(list(S['w'])),w=np.array(list(S['w'].values())))
    for i,x in enumerate(K['views']): o.update({f'cam{i}_{k}':np.asarray(x[k],float) for k in CAM})
    o.update({f'cams_{k}':np.asarray(S[k],float) for k in CAM}); o.update({f'pts_{k}':P[k].astype(np.float32) for k in P.files}); np.savez_compressed(F,**o); print('kept',F.stat().st_size//1024,'KB')
else:
    z=np.load(F); np.save(R/'v5.npy',z['v5'].astype(np.float64)); np.save(R/'v6.npy',z['v6'].astype(np.float64)); np.save(R/'smile.npy',z['smile'].astype(np.float64)); np.savez(R/'blink.npz',blink_L=z['blink_L'].astype(np.float32),blink_R=z['blink_R'].astype(np.float32)); np.savez(R/'pts.npz',**{k[4:]:z[k].astype(np.float64) for k in z.files if k.startswith('pts_')})
    cam=lambda p: dict(R=z[p+'_R'],T=z[p+'_T'],f=float(z[p+'_f']),c=z[p+'_c'])
    pickle.dump(dict(c=dict(L=z['eyeL'],R=z['eyeR']),r=float(z['eye'][0]),iris=float(z['eye'][1])),open(R/'eyes.pkl','wb')); pickle.dump(dict(b=z['b'],views=[dict(cam(f'cam{i}'),E=[],e=np.zeros(0)) for i in (0,1)]),open(R/'cams.pkl','wb')); pickle.dump(dict(cam('cams'),w=dict(zip([str(n) for n in z['names']],z['w'].tolist()))),open(R/'smile_cam.pkl','wb')); print('her shape as it was kept')
