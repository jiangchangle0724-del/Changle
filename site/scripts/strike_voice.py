#!/usr/bin/env python3
"""趁热打铁's caller and crowd: from their recordings to what the game loads. One file a language with every line one after another
and one with the crowd (public/sounds/strike), and src/party/strike/voice.ts, which says where in its file each line is.

The voices are MiniMax's: record what's new with the "strike voices" workflow (scripts/strike_voices.ts), download its artifact, and
give that folder (take/zh, take/en, crowd and index.json in it) to this:
  python3 scripts/strike_voice.py <the recordings> [<SenseVoice's folder>]
A line that isn't among them stays as it is. The silence comes off, every line is brought to one loudness, with a little edge so it cuts
through the drums. With a recogniser (pip install sherpa-onnx; sherpa-onnx-sense-voice-zh-en-ja-ko-yue from k2-fsa/sherpa-onnx's
releases) the best of several takes is chosen by what it hears. Needs numpy and ffmpeg. Listen to the files too."""
import collections, glob, json, os, re, subprocess, sys, wave

import numpy as np

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CODE, SOUNDS = f"{SITE}/src/party/strike", f"{SITE}/public/sounds/strike"
RATE = 32_000
RAW = sys.argv[1]
index = {}
for f in glob.glob(f"{RAW}/index*.json"):
    index.update(json.load(open(f, encoding="utf8")))


def read(f):
    w = wave.open(f)
    return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768


def trim(a, gate=0.012):
    on = np.abs(a) > gate * max(0.3, np.abs(a).max())
    i, j = np.argmax(on), len(a) - np.argmax(on[::-1])
    return a[max(0, i - 320) : min(len(a), j + 1600)]


def level(a, db):
    """as loud as every other in its loud half, and never over the top"""
    fr = 640
    e = np.array([np.sqrt((a[i : i + fr] ** 2).mean()) for i in range(0, max(1, len(a) - fr), fr)])
    loud = np.sqrt((np.sort(e)[-max(1, len(e) // 2) :] ** 2).mean())
    return np.tanh(a * (10 ** (db / 20) / (loud + 1e-9)) * 1.05) / np.tanh(1.05) * 0.94


def mp3(a, rate, ch=1):
    edge = "highpass=f=120,equalizer=f=3000:t=q:w=1:g=3.5,equalizer=f=320:t=q:w=1.2:g=-2"
    cmd = f"ffmpeg -hide_banner -loglevel error -f f32le -ar {RATE} -ac {ch} -i - -af {edge} -c:a libmp3lame -b:a {rate} -write_xing 0 -id3v2_version 0 -f mp3 -"
    return subprocess.run(cmd.split(), input=a.astype("<f4").tobytes(), capture_output=True, check=True).stdout


hear = None
if len(sys.argv) > 2:
    import sherpa_onnx

    made = {l: sherpa_onnx.OfflineRecognizer.from_sense_voice(model=glob.glob(sys.argv[2] + "/model*.onnx")[0], tokens=sys.argv[2] + "/tokens.txt", num_threads=2, use_itn=False, language=l) for l in ("zh", "en")}

    def hear(a, l):
        s, z = made[l].create_stream(), np.zeros(RATE // 4, np.float32)
        s.accept_waveform(RATE, np.concatenate([z, a, z]))
        made[l].decode_stream(s)
        return s.result.text


def far(a, b):
    """how many letters differ"""
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1]


# (characters that sound the same)
SAME = str.maketrans("他她卢庐鲁的啦呦末", "它它炉炉炉得了哟磨")
norm = lambda s: re.sub(r"[\W_]+", "", s.lower()).translate(SAME)
lines = {m[1]: (m[2], m[3]) for m in re.finditer(r'^  (\w+): \["([^"]+)", "([^"]+)", "\w+"\]', open(f"{CODE}/lines.ts", encoding="utf8").read(), re.M)}
voice = open(f"{CODE}/voice.ts", encoding="utf8").read()
head = voice[: voice.index("export const CLIPS")]
kept = {name: {m[1]: json.loads(m[2]) for m in re.finditer(r'^    "?([\w-]+)"?: (\[[^\]]+\]),', body, re.M)} for name, body in re.findall(r"^  (zh|en|crowd): \{\n(.*?)^  \},", voice, re.M | re.S)}

clips = {}
for l in ("zh", "en"):
    was = open(f"{SOUNDS}/voice-{l}.mp3", "rb").read()
    out, table = b"", {}
    for k, pair in lines.items():
        want, best = norm(pair[l == "en"]), None
        for f in (f for f in index if re.fullmatch(rf"take/{l}/{k}(~\d)?", f)):
            a = trim(read(f"{RAW}/{f}.wav"))
            heard = hear(a, l) if hear else ""
            score = (far(norm(heard), want) if hear else 0, "~" not in f, f)
            if best is None or score < best[0]:
                best = (score, a, heard)
        if best:
            if hear and best[0][0] > 1:
                print(f"{l} {k}: {best[0][0]} letters off: {pair[l == 'en']}  heard: {best[2]}")
            b, secs = mp3(level(best[1], -13.5), "56k"), round(len(best[1]) / RATE, 2)
        elif k in kept[l]:
            at, n, secs = kept[l][k]
            b = was[at : at + n]
        else:
            sys.exit(f"{l} {k} has never been recorded")
        table[k] = [len(out), len(b), secs]
        out += b
    open(f"{SOUNDS}/voice-{l}.mp3", "wb").write(out)
    clips[l] = table
    print(l, len(table), "lines,", len(out) // 1024, "KB,", round(sum(v[2] for v in table.values())), "s")

# the crowd: each word by eight people, six times over at slightly different heights, moments and places
groups = collections.defaultdict(list)
for f in index:
    if m := re.fullmatch(r"crowd/(\w+)/(\w+)-\d", f):
        groups[f"{m[2]}-{m[1]}"].append(level(trim(read(f"{RAW}/{f}.wav")), -18))
rng = np.random.default_rng(12)
was = open(f"{SOUNDS}/crowd.mp3", "rb").read()
out, table = b"", {}
for k in sorted({*kept["crowd"], *groups}):
    if k in groups:
        n = int(RATE * 2.4)
        L, R = np.zeros(n), np.zeros(n)
        for a in groups[k]:
            for _ in range(6):
                b = np.interp(np.arange(0, len(a) - 1, rng.uniform(0.88, 1.14)), np.arange(len(a)), a)
                t, g, p = int(abs(rng.normal(0, 0.085)) * RATE), rng.uniform(0.35, 1), rng.uniform(0.1, 0.9)
                c = int(3 + g * 5)
                b = (np.convolve(b, np.ones(c) / c, "same") if g < 0.6 else b)[: n - t]
                L[t : t + len(b)] += b * g * np.sqrt(1 - p)
                R[t : t + len(b)] += b * g * np.sqrt(p)
        s = np.stack([L, R], 1)
        s = np.tanh(s * 0.85 / np.abs(s).max() * 1.8) / np.tanh(1.8) * 0.9
        e = np.convolve(np.abs(s).max(1), np.ones(800) / 800, "same")
        s = s[: len(e) - np.argmax(e[::-1] > 0.012)]
        s[-1600:] *= np.linspace(1, 0, min(1600, len(s)))[:, None]
        b, secs = mp3(s.reshape(-1).astype(np.float32), "80k", 2), round(len(s) / RATE, 2)
    else:
        at, n, secs = kept["crowd"][k]
        b = was[at : at + n]
    table[k] = [len(out), len(b), secs]
    out += b
open(f"{SOUNDS}/crowd.mp3", "wb").write(out)
clips["crowd"] = table
print("crowd", len(table), "words,", len(out) // 1024, "KB")

key = lambda k: f'"{k}"' if "-" in k else k
body = "".join(f"  {name}: {{\n" + "".join(f"    {key(k)}: {json.dumps(v)},\n" for k, v in t.items()) + "  },\n" for name, t in clips.items())
open(f"{CODE}/voice.ts", "w", encoding="utf8").write(head + 'export const CLIPS: Record<"zh" | "en" | "crowd", Record<string, [from: number, bytes: number, seconds: number]>> = {\n' + body + "};\n")
