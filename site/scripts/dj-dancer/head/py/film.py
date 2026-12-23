"""A few seconds of her: turning, looking, blinking, smiling; then the same under the stage lights."""
import sys,json,base64,io,threading,http.server,functools,time,subprocess,os
import numpy as np
from playwright.sync_api import sync_playwright
from shoot import Q
from kit import R
FPS=20; W,H=(int(x) for x in (sys.argv[2:4] or (720,900)))
def e(t,a,b): x=min(max((t-a)/(b-a),0),1); return x*x*(3-2*x)
def key(t,ks):
    for (a,x),(b,y) in zip(ks,ks[1:]):
        if t<=b: return x+(y-x)*e(t,a,b)
    return ks[-1][1]
def blink(t,at):
    v=0
    for a in at:
        d=t-a; v=max(v,e(d,0,.09) if d<.11 else 1-e(d,.13,.30)) if 0<=d<.30 else v
    return v
def frame(t):
    st=t>=8.; b=blink(t,(.75,3.35,5.05,7.35,9.7))
    yaw=key(t,[(0,0),(.9,0),(2.7,-78),(3.2,-78),(5.4,30),(6.4,-10),(8.,-13)]) if not st else key(t,[(8.,-34),(10.2,16),(11.5,4)])
    pit=key(t,[(0,1),(2.7,-1),(5.4,3),(6.6,-1),(8,2)]) if not st else key(t,[(8,4),(9.6,-2),(11.5,1)])
    sm=key(t,[(0,0),(5.5,0),(6.3,.92),(8,.86)]) if not st else key(t,[(8,.0),(9.7,.0),(10.5,.9),(11.5,.88)])
    so=(key(t,[(0,.35),(2.7,.5),(5.5,.5),(6.2,0),(8,0)]) if not st else key(t,[(8,.6),(9.7,.6),(10.3,0),(11.5,0)]))
    bu=key(t,[(0,0),(5.5,0),(6.1,.35),(8,.2)]) if not st else key(t,[(8,.1),(9.7,.1),(10.4,.35),(11.5,.2)])
    return dict(yaw=yaw,pitch=pit,cm=30,at=[key(t,[(0,0),(.9,0),(2.7,-2.2),(3.2,-2.2),(5.4,.6),(6.4,0),(8,0)]) if not st else 0,2.0,0],light='stage' if st else 'studio',jpg=True,face=dict(soft=so,smile=sm,blinkL=b,blinkR=b,browUp=bu*.6,browOut=bu*.5,squint=0))
if __name__=='__main__':
    out=sys.argv[1]; srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=str(R))); threading.Thread(target=srv.serve_forever,daemon=True).start(); N=int(11.5*FPS); t0=time.time()
    part,of=(int(x) for x in os.environ.get('PART','0/1').split('/')); os.makedirs(R/'film',exist_ok=True)
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); pg=b.new_page(viewport={'width':W,'height':H}); pg.goto(f'http://127.0.0.1:{srv.server_port}/web/page.html?w={W}&h={H}'); pg.wait_for_function('window.ready===true',timeout=120000)
        for i in range(part,N,of):
            open(R/f'film/{i:04d}.jpg','wb').write(base64.b64decode(pg.evaluate('o=>window.shoot(o)',frame(i/FPS)).split(',')[1]))
            if i//of%20==0: print(i,N,round(time.time()-t0,1),flush=True)
        b.close()
