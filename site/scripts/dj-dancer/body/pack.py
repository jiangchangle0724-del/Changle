"""Parts for the page: one binary, and a list of what's where."""
import json, numpy as np
class Pack:
    def __init__(s): s.b=bytearray(); s.parts={}; s.extra={}
    def put(s,a,ty='f'):
        a=np.ascontiguousarray(a,dtype={'f':np.float32,'u':np.uint32}[ty]); o=len(s.b); s.b.extend(a.tobytes()); return dict(off=o,n=int(a.size),type=ty)
    def part(s,name,p,n,t,mat,uv=None,col=None,si=None,sw=None,**a):
        d=dict(pos=s.put(p),nor=s.put(n),idx=s.put(t,'u'),mat=mat)
        if uv is not None: d['uv']=s.put(uv)
        if col is not None: d['col']=s.put(col)
        if si is not None: d['si']=s.put(si); d['sw']=s.put(sw)
        for k,x in a.items(): d.setdefault('attr',{})[k]=[s.put(x),1 if np.ndim(x)==1 else np.shape(x)[1]]
        s.parts[name]=d
    def save(s,base): open(base+'.bin','wb').write(bytes(s.b)); json.dump(dict(parts=s.parts,**s.extra),open(base+'.json','w'))
