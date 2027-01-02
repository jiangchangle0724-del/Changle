"""From light to a picture, to look at: python3 look.py out.jpg width [json dials] a b ... (each a.base.exr and a.rim.exr)"""
import os
import cv2, json, sys, numpy as np
def part(x0, y0, x1, y1, w, h):
    """where Blender begins such a part: it keeps its edges as shares of the picture, in short numbers, and cuts what's behind the point, so one in forty began a
    dot to the left or higher than asked (Jan 2: she jumped by it; and a part that went to the picture's edge didn't fit any more)"""
    f = np.float32; return int(f(x0/w)*f(w)), h-int(f(1-y0/h)*f(h))
def exr(f, names='RGBA'):
    """a layer of a frame, back in its place in the whole picture (her.py draws only the part she's in)"""
    import OpenEXR; c = OpenEXR.File(f).channels(); k = next(iter(c)); p = c[k].pixels if c[k].pixels.ndim == 3 else np.stack([c[x].pixels for x in names], -1); p = np.nan_to_num(p.astype(np.float32)); j = f.rsplit('.', 2)[0]+'.json'
    if os.path.exists(j): *at, w, h = json.load(open(j)); x0, y0 = part(*at, w, h); q = np.zeros((h, w, p.shape[2]), np.float32); q[y0:y0+p.shape[0], x0:x0+p.shape[1]] = p; return q
    return p
def load(a): b, r = [exr(f'{a}.{n}.exr') for n in ('base', 'rim')]; return b[..., :3], r[..., :3], np.clip(b[..., 3:4], 0, 1)
def curve(x):
    """a film's: deep blacks, highlights that roll off, colour kept (worked on brightness and on each colour, half and half)"""
    f = lambda v: np.clip((v*(2.51*v+.03))/(v*(2.43*v+.59)+.14), 0, 1); l = (x*[.2627, .678, .0593]).sum(2, keepdims=True)+1e-6; a = f(x); b = x/l*f(l); over = np.clip(b.max(2, keepdims=True)-1, 0, None); b = b/(1+over); return .6*a+.4*np.clip(b, 0, 1)
srgb = lambda x: np.where(x <= .0031308, 12.92*x, 1.055*np.clip(x, 1e-9, None)**(1/2.4)-.055)
lin = lambda h: np.array([((x/255/12.92) if x/255 <= .04045 else ((x/255+.055)/1.055)**2.4) for x in (int(h[i:i+2], 16) for i in (0, 2, 4))], np.float32)
def picture(a, o):
    b, r, al = load(a); h, w = b.shape[:2]; gl, gr = lin(o.get('left', 'ff7ac8')), lin(o.get('right', '8f9bff')); x = np.linspace(0, 1, w)[None, :, None]; m = np.clip((x-.42)/.16, 0, 1); gel = gl*(1-m)+gr*m; c = (b*np.array(o.get('warm', (1.02, 1., .97)), np.float32)+r*gel*o.get('rim', 1.))*2**o.get('ev', 0.)
    # what's brightest spills over a little; the stage behind her
    y, xx = np.mgrid[0:h, 0:w].astype(np.float32); rr = np.hypot((xx-w/2)/w, (y-h*.42)/h*.9); k = np.clip(1-rr*1.35, 0, 1)[..., None]; bg = (np.array([.0035, .0018, .0075])+k**2.2*np.array(o.get('back', (.050, .014, .075))))*o.get('stage', 1.); c = c+bg*(1-al)
    s = max(2., w/70); hi = np.clip(c-.75, 0, 6); g = (cv2.GaussianBlur(hi, (0, 0), s)*.55+cv2.GaussianBlur(hi, (0, 0), s*3.5)*.45)*o.get('glow', .16)+cv2.GaussianBlur(c, (0, 0), s*2.2)*.035; c = c+g
    p = srgb(curve(c*o.get('gain', .92))); l = (p*[.2126, .7152, .0722]).sum(2, keepdims=True); p = l+(p-l)*o.get('sat', 1.06); u = cv2.GaussianBlur(p.astype(np.float32), (0, 0), 1.0); p = p+(p-u)*o.get('sharp', .35); p = p+np.random.default_rng(1).normal(0, o.get('grain', .006), (h, w, 1)); return (np.clip(p, 0, 1)*255+.5).astype(np.uint8)
if __name__ == '__main__':
    out, W = sys.argv[1], int(sys.argv[2]); r = sys.argv[3:]; o = json.loads(r.pop(0)) if r[0].startswith('{') else {}; ims = []
    for a in r:
        i = picture(a, o) if os.path.exists(a+'.base.exr') else cv2.imread(a)[..., ::-1]; ims.append(cv2.resize(i, (W, round(i.shape[0]*W/i.shape[1])), interpolation=cv2.INTER_AREA if W < i.shape[1] else cv2.INTER_CUBIC))
    H = max(i.shape[0] for i in ims); ims = [np.pad(i, ((0, H-i.shape[0]), (0, 8), (0, 0))) for i in ims]; cv2.imwrite(out, np.concatenate(ims, 1)[..., ::-1], [1, 93])
