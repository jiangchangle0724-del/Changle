"""Our songs in Apple's shop, each one's thirty seconds listened to once and forgotten: python3 apple.py k n out.json (every n-th song from the k-th
on). Out: for each video the tracks heard (name, singer, seconds, listen.py's numbers), the likeliest first. Run on GitHub's machines (.github/workflows/dj-tempo.yml)."""
import json, os, re, sys, tempfile, time, unicodedata, urllib.parse, urllib.request
from opencc import OpenCC
from listen import listen
HERE = os.path.dirname(os.path.abspath(__file__)); UA = {'User-Agent': 'changle-dj (+https://changle.ca)'}; T2S, S2T = OpenCC('t2s').convert, OpenCC('s2t').convert
ROW = re.compile(r'\["([\w-]{11})", "((?:[^"\\]|\\.)*)", "((?:[^"\\]|\\.)*)", "([^"]*)"')
songs = lambda: ROW.findall(open(HERE+'/../../../src/data/djSongs.ts', encoding='utf8').read())
BAD = re.compile(r'karaoke|instrumental|piano|cover|tribute|remix|\blive\b|acoustic|sped|slowed|伴奏|鋼琴|钢琴|翻唱|原唱|现场|現場|演唱|made famous|lullaby|8.?bit|orchestra|in the style of|originally', re.I)
def get(u, t=5):
    for k in range(t):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
        except Exception as e: err = e; time.sleep(6*(k+1) if '403' in str(e) or '429' in str(e) else 2)
    print('  no answer:', str(err)[:80], u[:90]); return b'{}'
def norm(s): s = T2S(unicodedata.normalize('NFKD', s)).lower(); return re.sub(r'[^\w]+', '', ''.join(c for c in s if not unicodedata.combining(c)))
bare = lambda s: re.sub(r'\([^)]*\)|\[[^\]]*\]|（[^）]*）|【[^】]*】|\s-\s.*$', '', s).strip() or s
who = lambda a: [x.strip() for x in re.split(r'\s*(?:/|&|、|,|，|\bfeat\.?|\bft\.?|\bx\b)\s*', a, flags=re.I) if x.strip()] or [a]
def shops(t, a): z = t+a; return ('jp', 'us') if re.search('[\u3040-\u30ff]', z) else ('us', 'kr') if re.search('[\uac00-\ud7af]', z) else ('tw', 'hk', 'cn') if re.search('[\u4e00-\u9fff]', z) else ('ca', 'gb')
def tracks(t, a, sec):
    C = {}; n0, n1 = norm(t), norm(bare(t)); W = [norm(x) for x in who(a)]
    for k, shop in enumerate(shops(t, a)):
        for term in dict.fromkeys([f'{bare(t)} {who(a)[0]}', f'{S2T(bare(t))} {S2T(who(a)[0])}']):
            for j, x in enumerate(json.loads(get(f'https://itunes.apple.com/search?media=music&entity=song&limit=15&country={shop}&term='+urllib.parse.quote(term))).get('results', [])):
                if not x.get('previewUrl') or x['trackId'] in C: continue
                nt, nb, na = norm(x['trackName']), norm(bare(x['trackName'])), norm(x['artistName']); s = x.get('trackTimeMillis', 0)/1000
                name = 3 if n1 in (nt, nb) or n0 in (nt, nb) else 2 if n1 in nt or (len(nb) > 1 and nb in n0) else 0; by = 3 if na in W else 2 if any(w and (w in na or na in w) for w in W) else 0
                # (a Chinese singer under an English name: his own rank in the shop's answer, and as long as the video)
                sc = name+by+(1 if j == 0 else .5 if j < 3 else 0)+(1.5 if abs(s-sec) < 3 else .7 if abs(s-sec) < 12 else 0)-(2 if BAD.search(x['trackName']+x.get('collectionName', '')) and not BAD.search(t) else 0)
                if name+by >= 3: C[x['trackId']] = (sc, x['trackName'], x['artistName'], round(s), x['previewUrl'], name, by)
            if any(c[5] >= 2 and c[6] >= 2 for c in C.values()): break
            time.sleep(2.6)
        if any(c[5] >= 2 and c[6] >= 2 for c in C.values()): break
    return sorted(C.values(), key=lambda c: -c[0])
if __name__ == '__main__':
    k, n, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; R = songs()[k::n]; L = {}; O = {}
    for i in range(0, len(R), 50): L.update(json.loads(get('https://rooms.changle.ca/api/yt/look?ids='+','.join(r[0] for r in R[i:i+50]))).get('can', {}))
    for i, (y, t, a, m) in enumerate(R):
        t0 = time.time(); H = []
        try:
            for c in tracks(t, a, L.get(y, 0))[:2]:
                with tempfile.NamedTemporaryFile(suffix='.m4a') as f: f.write(get(c[4])); f.flush(); H.append(dict(name=c[1], by=c[2], sec=c[3], match=[round(c[0], 1), c[5], c[6]], **listen(f.name)))
        except Exception as e: print('  ', t, a, repr(e)[:120])
        O[y] = dict(sec=L.get(y), heard=H); json.dump(O, open(out, 'w'), ensure_ascii=False); print(i, t, a, [(h['name'], h['by'], h['top'][0][0]) for h in H], flush=True); time.sleep(max(0, 3.1-(time.time()-t0)))
