"""python3 watch.py out.jpg '{"outfit":"club","dance":"own-idol","fps":24}' 0:329:12 [w h] [turn] [cols]: a dance on her as the page draws it (seconds, not
hours), those frames of the take in a sheet (frame and beat written on each): looked at before a film is made of it. Needs the local site up. A
dance the site doesn't have (a real dancer's, ../mocap/onto.py) is taken from WORK/dance, or from dances/ here (those that may be passed on)."""
import base64, io, json, sys, time
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from where import *
def dance(id): f = WORK/'dance'/f'{id}.bin.gz'; return f if f.exists() else HERE/'dances'/f.name
def figs(pg):
    """she and her outfits as the films have them, finer and with more to her face (fig/ here), where there is one; the page's own else"""
    def one(r): f = HERE/'fig'/r.request.url.split('/fig/')[1].split('?')[0]; r.fulfill(body=f.read_bytes(), content_type='application/octet-stream') if f.exists() else r.continue_()
    pg.route('**/dancer/fig/*.fig.gz*', one)
def dances(pg): figs(pg); pg.route('**/dancer/dance/own-*', lambda r: r.fulfill(body=dance(r.request.url.split('/dance/')[1].split('.bin')[0]).read_bytes(), content_type='application/octet-stream'))
if __name__ == '__main__':
    out, ask, fr = sys.argv[1], json.loads(sys.argv[2]), sys.argv[3]; w, h = (int(x) for x in (sys.argv[4:6] or (300, 392))); turn = float(sys.argv[6]) if len(sys.argv) > 6 else 0.; cols = int(sys.argv[7]) if len(sys.argv) > 7 else 10; cam = sys.argv[8] if len(sys.argv) > 8 else 'undefined'     # ("[x,y,z,tx,ty,fov]": seen from there)
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]); pg = b.new_page(); pg.on("pageerror", lambda e: print("ERR", str(e)[:400])); dances(pg); pg.goto(PAGE+"/scripts/dj-dancer/film/page.html"); pg.wait_for_function("document.title === 'ready'", timeout=60000)
        s = pg.evaluate("(a) => window.start(a)", ask); n, lead = s['n'], s['lead']; want = list(range(n))[slice(*[int(x) if x else None for x in fr.split(':')])] if ':' in fr else [int(x) for x in fr.split(',')]; t0 = time.time(); T = []
        # (far into it: her hair and her clothes only need the last seconds before)
        for i in range(-lead, max(want)+1):
            pg.evaluate("() => void window.next(false)")
            if i in want: im = Image.open(io.BytesIO(base64.b64decode(pg.evaluate(f"() => window.show({w},{h},{turn},{cam})").split(',')[1]))).convert('RGB'); ImageDraw.Draw(im).text((4, 3), f"{i} b{i/n*s['beats']:.1f}", fill=(255, 220, 90)); T.append(im)
        b.close()
    rows = -(-len(T)//cols); sh = Image.new('RGB', (cols*w, rows*h)); [sh.paste(im, ((k % cols)*w, k//cols*h)) for k, im in enumerate(T)]; sh.save(out, quality=88); print(out, sh.size, n, 'frames', round(time.time()-t0), 's')
