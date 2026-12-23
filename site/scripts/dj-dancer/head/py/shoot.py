"""python3 shoot.py out.jpg 'JSON list of shots' [w h]: each shot beside the next."""
import sys,json,base64,io,threading,http.server,functools
from playwright.sync_api import sync_playwright
from PIL import Image
from kit import R
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
def shoot(shots,W=900,H=1200,port=0):
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=str(R))); threading.Thread(target=srv.serve_forever,daemon=True).start()
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); pg=b.new_page(viewport={'width':W,'height':H}); log=[]
        pg.on('console',lambda m: log.append(m.text)); pg.on('pageerror',lambda e: log.append('ERR '+str(e)))
        pg.goto(f'http://127.0.0.1:{srv.server_port}/web/page.html?w={W}&h={H}'); 
        try: pg.wait_for_function('window.ready===true',timeout=120000)
        except Exception as e: print('\n'.join(log)[:3000]); raise
        out=[]
        for s in shots: out.append(Image.open(io.BytesIO(base64.b64decode(pg.evaluate('o=>window.shoot(o)',s).split(',')[1]))).convert('RGB'))
        print(pg.evaluate('window.info()')); 
        if log: print('\n'.join(log)[:2500])
        b.close()
    srv.shutdown(); return out
def row(ims): 
    o=Image.new('RGB',(sum(i.width for i in ims),max(i.height for i in ims))); x=0
    for i in ims: o.paste(i,(x,0)); x+=i.width
    return o
if __name__=='__main__':
    W,H=(int(sys.argv[3]),int(sys.argv[4])) if len(sys.argv)>4 else (900,1200); row(shoot(json.loads(sys.argv[2]),W,H)).save(sys.argv[1],quality=93)
