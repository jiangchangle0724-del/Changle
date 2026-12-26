#!/usr/bin/env python3
"""The 弹幕 with a voice (src/shared/loud.ts, VOICED): public/sounds/loud/<zh|en>/<id>.mp3 from their recordings.

The voices are MiniMax's: record what's new with the "loud voices" workflow (scripts/loud_voices.ts), download its artifact, and give
that folder (loud/zh and loud/en in it) to this:
  python3 scripts/loud_voice.py <the recordings> [--check <SenseVoice's folder>]
The silence comes off both ends and every line is brought to one loudness; src/online/loud/lasts.ts says how long each is (a card stays
up as long as its voice). `--check` has a recogniser read every line back (pip install sherpa-onnx pypinyin cn2an;
sherpa-onnx-sense-voice-zh-en-ja-ko-yue from k2-fsa/sherpa-onnx's releases). Listen to the files too."""
import difflib, json, os, re, subprocess, sys, tempfile

import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "public/sounds/loud")
RATE = 32000
# loud and clear over a game's music on a television
CHAIN = "highpass=f=70,equalizer=f=3000:t=q:w=1.2:g=2,acompressor=threshold=-22dB:ratio=3:attack=6:release=140:makeup=4,alimiter=limit=0.92"


def load(path):
    with tempfile.TemporaryDirectory() as d:
        wav = os.path.join(d, "a.wav")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-af", CHAIN, "-ar", str(RATE), "-ac", "1", wav], check=True)
        x = sf.read(wav)[0].astype(np.float32)
    n = int(0.02 * RATE)
    loud = np.sqrt(np.convolve(x**2, np.ones(n) / n, "same"))
    on = np.where(loud > 0.018 * loud.max() + 0.0012)[0]
    x = x[max(0, on[0] - int(0.02 * RATE)) : on[-1] + int(0.10 * RATE)]
    said = x[np.abs(x) > 0.02]
    x = np.clip(x * min(0.19 / np.sqrt((said**2).mean()), 0.95 / np.abs(x).max()), -0.96, 0.96)
    k = int(0.015 * RATE)
    x[:k] *= np.linspace(0, 1, k)
    x[-3 * k :] *= np.linspace(1, 0, 3 * k)
    return x


def ear(folder):
    import cn2an
    import sherpa_onnx
    from pypinyin import lazy_pinyin

    rec = sherpa_onnx.OfflineRecognizer.from_sense_voice(model=f"{folder}/model.int8.onnx", tokens=f"{folder}/tokens.txt", num_threads=2, use_itn=False)

    def sounds(lang, words):
        if lang == "zh":
            return lazy_pinyin("".join(c for c in cn2an.transform(words, "an2cn") if "\u4e00" <= c <= "\u9fff"))
        return re.findall(r"[a-z]+", words.lower().replace("’", "").replace("'", ""))

    def hear(lang, words, x):
        s = rec.create_stream()
        s.accept_waveform(RATE, np.concatenate([np.zeros(8000, np.float32), x, np.zeros(8000, np.float32)]))
        rec.decode_stream(s)
        a, b = sounds(lang, words), sounds(lang, s.result.text)
        same = sum(m.size for m in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks())
        return 1 - same / max(1, len(a)), s.result.text

    return hear


def main():
    raw = os.path.abspath(sys.argv[1])
    hear = ear(os.path.abspath(sys.argv[sys.argv.index("--check") + 1])) if "--check" in sys.argv else None
    lines = json.loads(subprocess.run(["npx", "tsx", "-e", 'import { VOICED } from "./src/shared/loud"; console.log(JSON.stringify(VOICED.map(({ id, zh, en }) => ({ id, zh, en }))))'], cwd=HERE, check=True, capture_output=True, text=True).stdout)
    lasts, off = {}, 0
    for v in lines:
        for lang in ("zh", "en"):
            path = next((p for p in (os.path.join(raw, *at, lang, f"{v['id']}.wav") for at in ((), ("loud",))) if os.path.exists(p)), None)
            mp3 = os.path.join(OUT, lang, f"{v['id']}.mp3")
            if path:
                x = load(path)
                os.makedirs(os.path.dirname(mp3), exist_ok=True)
                with tempfile.TemporaryDirectory() as d:
                    wav = os.path.join(d, "a.wav")
                    sf.write(wav, x, RATE)
                    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "libmp3lame", "-b:a", "64k", "-ac", "1", "-ar", str(RATE), mp3], check=True)
                lasts.setdefault(v["id"], {})[lang] = round(len(x) / RATE, 2)
                if hear:
                    wrong, text = hear(lang, v[lang], x)
                    off += wrong > 0.2
                    print(f"{'??' if wrong > 0.2 else 'ok'} {lang} {v['id']:9} {len(x) / RATE:4.1f}s  {v[lang]}  →  {text}")
            else:
                s = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp3], capture_output=True, text=True).stdout.strip()
                if s:
                    lasts.setdefault(v["id"], {})[lang] = round(float(s), 2)
    rows = "\n".join(f"  {k}: {{ zh: {t.get('zh', 2)}, en: {t.get('en', 2)} }}," for k, t in lasts.items())
    open(os.path.join(HERE, "src/online/loud/lasts.ts"), "w").write(f"/** How long each voice is, in seconds (scripts/loud_voice.py writes this). */\nexport const LASTS: Record<string, {{ zh: number; en: number }}> = {{\n{rows}\n}};\n")
    print(len(lasts), "lines;", off, "to listen to")


main()
