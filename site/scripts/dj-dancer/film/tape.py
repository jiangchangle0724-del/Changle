"""A film's pictures as one video track (H.264), for browsers that can read one picture of a video at a time (WebCodecs: an iPad's Safari since 16.4,
Chrome, Edge): python3 tape.py [film ...] makes public/models/dancer/film/tape/<film>.tape of public/models/dancer/film/<film>.film; none named: every one
that has none yet, or an older one. A path to a .film anywhere does too: one that's only to be there as a video (films.ts `video: true`). A third of the download, and above all a picture of a video holds Safari's page for a tenth of what a WebP does (Jan 1:
6 to 12 ms each, 24 a second, on the thread YouTube's player shares with the page: its sound broke up; `scripts/ios_dj/heat/` measures it on a real Mac).
The same file as a .film: a header's length, the header (JSON), the pictures one after another; the header's `video` says how they're packed. No picture needs
one that comes after it (no B-frames), and every KEY-th stands on its own, so the page can start anywhere."""
import io, json, struct, subprocess, sys, numpy as np
from PIL import Image
from where import *
TAPES, KEY, CRF = OUT/'tape', 24, 23
def read(p):
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[:4])[0]; head = json.loads(b[4:4+n]); o = 4+n; L = []
    for s in head['sizes']: L.append(b[o:o+s]); o += s
    return head, L
def units(b):
    """an H.264 stream cut where each picture begins (x264 marks them: aud=1)"""
    mark = b'\x00\x00\x00\x01\x09'; at = []; i = b.find(mark)
    while i >= 0: at.append(i); i = b.find(mark, i+5)
    return [b[a:z] for a, z in zip(at, at[1:]+[len(b)])]
def tape(head, pictures, out, crf=CRF):
    """`pictures`: one array (h*7/4, w, 3) for each of head['sizes']"""
    n, w, tall = len(head['sizes']), head['w'], head['h']*7//4; high = tall+tall % 2; strip = head['h']*3//2
    # (how far each place goes is what she's drawn from between two pictures: that strip a little finer than the rest)
    c = ['ffmpeg', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{high}', '-r', '24', '-i', '-', '-vf', f'addroi=0:{strip}:{w}:{high-strip}:-0.12,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slower', '-profile:v', 'high', '-level', '4.0', '-refs', '4', '-crf', str(crf), '-bf', '0',
         '-g', str(KEY), '-keyint_min', str(KEY), '-sc_threshold', '0', '-x264-params', 'aud=1:repeat-headers=1:aq-mode=3', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', '-colorspace', 'bt709', '-color_range', 'tv', '-f', 'h264', '-']
    p = subprocess.Popen(c, stdin=subprocess.PIPE, stdout=subprocess.PIPE); import threading; got = []; t = threading.Thread(target=lambda: got.append(p.stdout.read())); t.start()
    for im in pictures: p.stdin.write((np.concatenate([im, im[-1:]]) if high > tall else im).tobytes())
    p.stdin.close(); t.join(); assert p.wait() == 0; U = units(got[0]); assert len(U) == n, (len(U), n)
    sps = U[0][U[0].index(b'\x00\x00\x01\x67')+4:][:3]; head = {**head, 'sizes': [len(x) for x in U], 'video': {'codec': 'avc1.'+sps.hex().upper(), 'key': KEY, 'high': high}}
    j = json.dumps(head, separators=(',', ':')).encode(); out.parent.mkdir(exist_ok=True); open(out, 'wb').write(struct.pack('<I', len(j))+j+b''.join(U)); return head
def film(name):
    src = Path(name) if name.endswith('.film') else OUT/f'{name}.film'; name = src.stem; head, L = read(src); 
    # (red stones all over her, right up at the glass, are fifteen megabytes as fine as the rest: none more than ten)
    for crf in (CRF, CRF+3, CRF+6):
        h = tape(head, (np.array(Image.open(io.BytesIO(x)).convert('RGB')) for x in L), TAPES/f'{name}.tape', crf)
        if sum(h['sizes']) < 10e6: break
    print(name, h['video']['codec'], round(sum(head['sizes'])/1e6, 2), 'MB ->', round(sum(h['sizes'])/1e6, 2), flush=True)
if __name__ == '__main__':
    for n in sys.argv[1:] or sorted(p.stem for p in OUT.glob('*.film')):
        t = TAPES/f'{n}.tape'
        if len(sys.argv) > 1 or not t.exists() or t.stat().st_mtime < (OUT/f'{n}.film').stat().st_mtime: film(n)
