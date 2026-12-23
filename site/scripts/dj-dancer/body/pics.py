"""Her pictures, sized for a TV and squeezed (WebP)."""
from PIL import Image; import sys, os
from paths import BODY,HEAD,SITE
O=str(SITE/'public/models/dancer/fig')+'/'
for n,f,s,q in (('face',BODY/'web/face.png',(1536,1536),84),('back','tex_back.png',(512,512),80),('mask',BODY/'web/mask.png',(512,512),84),('bump','tex_nrm.png',(1024,1024),88),('smile','tex_smile.png',(256,256),86),('eye','web/eye.png',(512,512),86),('lash','web/lash.png',(512,512),84),('hair',BODY/'web/hair.png',(1024,512),84)):
    im=Image.open(HEAD/f); 
    if n=='lash' or n=='hair': im=im.convert('RGBA')
    else: im=im.convert('RGB')
    print(n,im.size,end=' '); im=im.resize(s,Image.LANCZOS) if im.size!=s else im; im.save(O+n+'.webp',quality=q,method=6,exact=True); print(os.path.getsize(O+n+'.webp')//1024,'KB')
