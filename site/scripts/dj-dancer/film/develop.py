"""The renders as the page plays them: python3 develop.py folder out.film '{"id":..,"dance":..,"outfit":..,"beats":..,"bpm":..}' [json dials]
Each frame one picture, three strips: her (colour already multiplied by how solid she is, so what glows goes past her edge); half as big, on
the left what the two lights behind her add when they're white (the page gives them the room's colour), on the right how solid she is; a
quarter as big, how far each place goes till the next frame, across and down (the page draws what's between two frames from it), and beside
it, for every place something passes on its way there, how far that goes.
A header first: its length, then JSON (site/src/party/dj/film/reel.ts reads it)."""
import glob, io, json, struct, sys, os, numpy as np, cv2
from PIL import Image
from look import exr, curve, srgb
FAR = 160     # (the farthest a place can go, in pixels; the page reads it from the header)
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
def goes(d, a, box=None, then=None):
    """how far each place goes till the next frame, in pixels, a quarter as big: what's quicker (it's in front, mostly) has its edges and a little past them, and round her it dies away"""
    v = exr(d+'.vec.exr', 'XYZW')[..., 2:]*np.array([-1, 1], np.float32)
    if box is not None:
        # (the next picture is of another part of what the camera sees: how far across this picture, till where she is in that one)
        from box import put, back; H, W = v.shape[:2]; y, x = np.mgrid[0:H, 0:W].astype(np.float64)+.5; q = back(*put(x+v[..., 0], y+v[..., 1], W, H, box), W, H, then); v = np.stack([q[0]-x, q[1]-y], -1).astype(np.float32)
    h, w = v.shape[0]//4, v.shape[1]//4; k = (a[..., 0] > .35).astype(np.float32)
    cell = lambda x: x[:h*4, :w*4].reshape(h, 4, w, 4, -1).sum((1, 3)); n = cell(k)[..., 0]; q = cell(v*k[..., None])/np.maximum(n, 1e-6)[..., None]; on = n > 2
    near, at = cv2.distanceTransformWithLabels((~on).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.where(on); lut = np.zeros((at.max()+1, 2), np.float32); lut[at[ys, xs]] = q[ys, xs]; q = lut[at]
    for _ in range(2):
        m = np.hypot(q[..., 0], q[..., 1]); best, bm = q.copy(), m*1.35+.8
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1): z = np.roll(q, (dy, dx), (0, 1)); zm = np.hypot(z[..., 0], z[..., 1]); u = zm > bm; best[u] = z[u]; bm = np.where(u, zm, bm)
        q = best
    q = cv2.GaussianBlur(q, (0, 0), .8)*np.clip(1-(near-6)/14, 0, 1)[..., None]; return q
def paths(q):
    """for each place, how far the quickest thing goes that's there at any time till the next frame"""
    h, w = q.shape[:2]; m = np.hypot(q[..., 0], q[..., 1]); y, x = np.where(m > 5); o = np.argsort(m[y, x]); y, x = y[o], x[o]; v = q[y, x]; out, best = q.copy(), m.copy(); n = int(np.ceil(m.max(initial=0)/4*1.4))+1
    for s in np.linspace(0, 1, n):
        i, j = np.round(y+s*v[:, 1]/4).astype(int), np.round(x+s*v[:, 0]/4).astype(int); k = (i >= 0) & (i < h) & (j >= 0) & (j < w); i, j, u = i[k], j[k], v[k]; f = np.zeros((h, w), np.int64)-1; f[i, j] = np.arange(len(i)); g = f >= 0; z = u[f[g]]; zm = np.hypot(z[:, 0], z[:, 1]); b = zm > best[g]; a, c = np.where(g); out[a[b], c[b]] = z[b]; best[a[b], c[b]] = zm[b]
    return out
def calm(now, before, after, o):
    """the noise left in a frame evened out with the ones before and after it, each brought to where she is now; where they aren't alike it's left alone"""
    h, w = now[2].shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(np.float32); big = lambda q: cv2.resize(q, (w, h), interpolation=cv2.INTER_LINEAR); v = big(now[3]); u = big(before[3]); p = [x-u[..., 0], y-u[..., 1]]
    for _ in range(2): b = cv2.remap(u, p[0], p[1], cv2.INTER_LINEAR); p = [x-b[..., 0], y-b[..., 1]]
    out = [now[0].astype(np.float32), now[1].astype(np.float32)]; T = np.ones((h, w, 1), np.float32); K = o.get('calm', .06)
    for f, px, py in ((after, x+v[..., 0], y+v[..., 1]), (before, p[0], p[1])):
        a, b, s = [cv2.remap(q.astype(np.float32), px, py, cv2.INTER_CUBIC) for q in f[:3]]; d = np.abs(a-now[0]).max(-1)+np.abs(b-now[1]).max(-1)+np.abs(s-now[2][..., 0]); k = (np.exp(-(cv2.blur(d.astype(np.float32), (3, 3))/K)**2)*.75)[..., None]; out[0] += a*k; out[1] += b*k; T += k
    return np.clip(out[0]/T, 0, 1), np.clip(out[1]/T, 0, 1), now[2], now[3]
def sheet(f, far=FAR):
    """one frame's picture (h*7/4 high), and the line her feet are at"""
    her, add, a, q = f; h, w = a.shape[:2]; h2, w2, h4, w4 = h//2, w//2, h//4, w//4; im = np.zeros((h+h2+h4, w, 3), np.uint8); im[:h] = her*255+.5; sm = lambda x: cv2.resize(x.astype(np.float32), (w2, h2), interpolation=cv2.INTER_AREA)
    im[h:h+h2, :w2] = np.clip(sm(add), 0, 1)*255+.5; im[h:h+h2, w2:] = np.clip(sm(a[..., 0]), 0, 1)[..., None]*255+.5; code = lambda q: np.clip(128+127*np.sign(q)*np.sqrt(np.clip(np.abs(q)/far, 0, 1))+.5, 0, 255); im[h+h2:] = 128
    for k, z in enumerate((code(q), code(paths(q)))):
        for i in range(2): im[h+h2:, (2*k+i)*w4:(2*k+i+1)*w4] = z[..., i:i+1]
    return im, np.where((a[..., 0] > .5).sum(1) > 3)[0].max()/h
def film(F, out, head, o, before=None, after=None, box=None):
    """`before`, `after`: the frames next to these, where they're a stretch of a longer dance and not a loop (none there: the first, the last). With head['over'] the last of F is the one it goes on into: one picture more, not one of its frames"""
    # (`box`: where on the TV each picture goes, by its number in the folder: box.py)
    def one(d): x = develop(d, o); i = int(d.rsplit('/', 1)[1]); return (*x, goes(d, x[2]) if box is None else goes(d, x[2], box[i], box[min(i+1, len(box)-1)]))
    n = len(F); B, low = [], []; first = one(F[0]); once = 'over' in head; ahead, now = one((before or F[0]) if once else F[-1]), first
    for i in range(n):
        nx = one(F[i+1]) if i+1 < n else first if not once else one(after) if after else now; im, l = sheet(calm(now, ahead, nx, o) if n > 2 and o.get('calm', 1) else now, o.get('far', FAR)); q = io.BytesIO(); Image.fromarray(im).save(q, 'WEBP', quality=o.get('q', 86), method=6); B.append(q.getvalue()); low.append(l); ahead, now = now, nx
    n -= head.get('over', 0); h = im.shape[0]*4//7; head = {**head, 'w': im.shape[1], 'h': h, 'frames': n, 'foot': head.get('foot') or round(float(np.percentile(low, 70)), 4), 'far': o.get('far', FAR), 'sizes': [len(x) for x in B]}; j = json.dumps(head, separators=(',', ':')).encode(); open(out, 'wb').write(struct.pack('<I', len(j))+j+b''.join(B)); print(out, n, 'frames', round(os.path.getsize(out)/1e6, 2), 'MB, a frame', round(np.mean(head['sizes'])/1000, 1), 'KB', flush=True); return head['foot']
if __name__ == '__main__':
    d, out, head = sys.argv[1], sys.argv[2], json.loads(sys.argv[3]); film(sorted(x[:-9] for x in glob.glob(d+'/*.base.exr')), out, head, json.loads(sys.argv[4]) if len(sys.argv) > 4 else {})
