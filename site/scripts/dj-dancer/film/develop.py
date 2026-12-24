"""The renders as the page plays them: python3 develop.py folder out.film '{"id":..,"dance":..,"outfit":..,"beats":..,"bpm":..}' [json dials]
Each frame one picture, three strips: her (colour already multiplied by how solid she is, so what glows goes past her edge); half as big, on
the left what the two lights behind her add when they're white (the page gives them the room's colour), on the right how solid she is; a
quarter as big, how far each place goes till the next frame, across and down (the page draws what's between two frames from it).
A header first: its length, then JSON (site/src/party/dj/film/reel.ts reads it)."""
import glob, io, json, struct, sys, os, numpy as np, cv2
from PIL import Image
from look import exr, curve, srgb
FAR = 64.     # (the farthest a place can go, in pixels; draw.ts has it too)
def develop(d, o):
    """(her, premultiplied; what the lights behind add; how solid), as shown on a screen, 0 to 1"""
    b, r = exr(d+'.base.exr'), exr(d+'.rim.exr'); a = np.clip(b[..., 3:4], 0, 1); g = o.get('gain', .92)*2**o.get('ev', 0.); warm = np.array(o.get('warm', (1.02, 1., .97)), np.float32); s = max(2., b.shape[1]/70)
    st = lambda x: x/np.maximum(a, .02)*(a > .002); B, R = st(b[..., :3])*warm, st(r[..., :3])*o.get('rim', 1.)
    T = lambda x: srgb(curve(x*g)); tb = T(B); tr = T(B+R)
    def finish(x): l = (x*[.2126, .7152, .0722]).sum(2, keepdims=True); x = l+(x-l)*o.get('sat', 1.06); u = cv2.GaussianBlur(x.astype(np.float32), (0, 0), 1.0); return np.clip(x+(x-u)*o.get('sharp', .35), 0, 1)
    tb, tr = finish(tb), finish(tr); her = tb*a; add = np.clip(tr-tb, 0, 1)*a
    # (what's brightest spills a little light round it)
    for q, x, k in ((0, her, o.get('glow', .10)), (1, add, o.get('glow', .10)*1.6)):
        hi = np.clip(x-.62, 0, 1).astype(np.float32); x += (cv2.GaussianBlur(hi, (0, 0), s)*.6+cv2.GaussianBlur(hi, (0, 0), s*3.2)*.4)*k*2
    return np.clip(her, 0, 1), np.clip(add, 0, 1), a
def goes(d, a):
    """how far each place goes till the next frame, in pixels, a quarter as big: what's quicker (it's in front, mostly) has its edges and a little past them, and round her it dies away"""
    import OpenEXR; c = OpenEXR.File(d+'.vec.exr').channels(); v = np.stack([-c['Z'].pixels, c['W'].pixels], -1); v = np.nan_to_num(v.astype(np.float32)); h, w = v.shape[0]//4, v.shape[1]//4; k = (a[..., 0] > .35).astype(np.float32)
    cell = lambda x: x[:h*4, :w*4].reshape(h, 4, w, 4, -1).sum((1, 3)); n = cell(k)[..., 0]; q = cell(v*k[..., None])/np.maximum(n, 1e-6)[..., None]; on = n > 2
    near, at = cv2.distanceTransformWithLabels((~on).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.where(on); lut = np.zeros((at.max()+1, 2), np.float32); lut[at[ys, xs]] = q[ys, xs]; q = lut[at]
    for _ in range(2):
        m = np.hypot(q[..., 0], q[..., 1]); best, bm = q.copy(), m*1.35+.8
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1): z = np.roll(q, (dy, dx), (0, 1)); zm = np.hypot(z[..., 0], z[..., 1]); u = zm > bm; best[u] = z[u]; bm = np.where(u, zm, bm)
        q = best
    q = cv2.GaussianBlur(q, (0, 0), .8)*np.clip(1-(near-6)/14, 0, 1)[..., None]; return q
def sheet(d, o):
    """one frame's picture (h*7/4 high), and the line her feet are at"""
    her, add, a = develop(d, o); h, w = a.shape[:2]; h2, w2, h4, w4 = h//2, w//2, h//4, w//4; im = np.zeros((h+h2+h4, w, 3), np.uint8); im[:h] = her*255+.5; sm = lambda x: cv2.resize(x.astype(np.float32), (w2, h2), interpolation=cv2.INTER_AREA)
    im[h:h+h2, :w2] = np.clip(sm(add), 0, 1)*255+.5; im[h:h+h2, w2:] = np.clip(sm(a[..., 0]), 0, 1)[..., None]*255+.5; q = goes(d, a); u = np.sign(q)*np.sqrt(np.clip(np.abs(q)/FAR, 0, 1)); im[h+h2:] = 128
    for i in range(2): im[h+h2:, i*w4:(i+1)*w4] = np.clip(128+127*u[..., i:i+1]+.5, 0, 255)
    return im, np.where((a[..., 0] > .5).sum(1) > 3)[0].max()/h
def film(F, out, head, o):
    B, low = [], []
    for f in F: im, l = sheet(f, o); q = io.BytesIO(); Image.fromarray(im).save(q, 'WEBP', quality=o.get('q', 82), method=6); B.append(q.getvalue()); low.append(l)
    h = im.shape[0]*4//7; head = {**head, 'w': im.shape[1], 'h': h, 'frames': len(B), 'foot': round(float(np.percentile(low, 70)), 4), 'sizes': [len(x) for x in B]}; j = json.dumps(head, separators=(',', ':')).encode(); open(out, 'wb').write(struct.pack('<I', len(j))+j+b''.join(B)); print(out, len(B), 'frames', round(os.path.getsize(out)/1e6, 2), 'MB, a frame', round(np.mean(head['sizes'])/1000, 1), 'KB')
if __name__ == '__main__':
    d, out, head = sys.argv[1], sys.argv[2], json.loads(sys.argv[3]); film(sorted(x[:-9] for x in glob.glob(d+'/*.base.exr')), out, head, json.loads(sys.argv[4]) if len(sys.argv) > 4 else {})
