"""A song's tempo from thirty seconds of it: python3 listen.py clip.m4a. Its onsets (sudden rises in each of 36 bands of its sound, 150 looks a
second), and how much of them keeps each tempo's time, on its beats and on halves, thirds and quarters of them: `top`, the tempos that stand out,
each with how far (many times the middling one's) and with those four shares. Which of them is felt as the beat is choose.py's to say."""
import subprocess, sys, numpy as np
R = 22050; HOP = 147; FPS = R/HOP; N = 1 << 19
def sound(path): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], stdout=subprocess.PIPE, check=True).stdout, np.float32)
def onsets(x, n=1024, B=36):
    w = np.hanning(n).astype(np.float32); ix = np.arange(n)[None]+HOP*np.arange(1+(len(x)-n)//HOP)[:, None]; S = np.abs(np.fft.rfft(x[ix]*w, axis=1))**2; f = np.fft.rfftfreq(n, 1/R); mel = lambda h: 2595*np.log10(1+h/700)
    e = np.linspace(mel(30), mel(10000), B+2); m = mel(f); W = np.clip(np.minimum((m[None]-e[:-2, None])/(e[1:-1]-e[:-2])[:, None], (e[2:, None]-m[None])/(e[2:]-e[1:-1])[:, None]), 0, None); M = S@W.T.astype(np.float32)
    L = np.log1p(M/(np.median(M)+1e-9)); d = np.vstack([np.zeros((3, B)), np.maximum(0, L[3:]-L[:-3])]); k = int(FPS*.5)
    def flat(v): c = np.cumsum(np.r_[0., np.pad(v, (k, k), mode='edge')]); v = np.maximum(0, v-((c[2*k+1:]-c[:-2*k-1])/(2*k+1))[:len(v)]); return v/(v.std()+1e-9)
    return [flat(d[:, a:b].mean(1)) for a, b in ((0, 7), (7, 22), (22, B))], np.log10(S.sum(1)+1e-9), M
def shares(e, bpm): Z = np.abs(np.fft.rfft(e, N))/len(e); q = np.arange(len(Z))*FPS/N; return np.stack([np.interp(np.asarray(bpm)*k/60, q, Z) for k in (1, 2, 3, 4)])
def listen(path):
    (low, mid, hi), loud, M = onsets(sound(path)); e = 1.1*low+mid+.6*hi; e = e-e.mean(); a = int(.03*len(e)); e = e[a:-a]*np.hanning(len(e)-2*a)**.25; B = np.arange(50, 200, .05)
    F = shares(e, B); S = F[0]+.7*F[1]+.4*F[2]+.3*F[3]; top = sorted((i for i in range(2, len(B)-2) if S[i] == S[max(0, i-60):i+61].max()), key=lambda i: -S[i])[:8]; md = np.median(F, 1); b0 = B[top[0]]
    hits = (e > 1.5) & (e >= np.r_[e[1:], 0]) & (e >= np.r_[0, e[:-1]])
    return dict(top=[(round(float(B[i]), 2), round(float(S[i]/np.median(S)), 2), [round(float(F[k][i]/md[k]), 1) for k in range(4)]) for i in top], rate=round(float(hits.sum()/(len(e)/FPS)), 2), loud=round(float(np.percentile(loud, 80)), 2),
        dyn=round(float(np.percentile(loud, 90)-np.percentile(loud, 20)), 2), low=round(float(M[:, :7].sum()/M.sum()), 3), high=round(float(M[:, 22:].sum()/M.sum()), 4), bands=[[round(float(v)*100, 2) for v in shares(q-q.mean(), b0)] for q in (low, mid, hi)])
if __name__ == '__main__': print(listen(sys.argv[1]))
