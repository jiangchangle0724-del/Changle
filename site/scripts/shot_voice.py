#!/usr/bin/env python3
"""追着镜头跑's voice: makes public/sounds/shot/{zh,en}-<n>.mp3 and src/party/shot/voiceLines.ts from the recordings.

One file a language, every line in it with silence between, so a phone fetches it once. The voices are MiniMax's: record
with the "shot voices" workflow (scripts/shot_voices.ts has the words), download its artifact, and give that folder
(shot/zh and shot/en in it) to this:
  python3 scripts/shot_voice.py <the recordings> --n 2 [--check <SenseVoice's folder>]
`--n` is a new number every time: a phone keeps a file for a year. A line that isn't among the recordings stays as it is in
the file there is now. The silence comes off both ends and every line is brought to one loudness. `--check` has a recogniser
read every line back, and says "tone?" where it took a word for one in another tone (pip install sherpa-onnx pypinyin cn2an soundfile; sherpa-onnx-sense-voice-zh-en-ja-ko-yue from
k2-fsa/sherpa-onnx's releases). Listen to the files too."""
import difflib, json, os, re, subprocess, sys, tempfile

import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "public/sounds/shot")
TS = os.path.join(HERE, "src/party/shot/voiceLines.ts")
RATE = 32000
GAP = 0.3
PAUSE = 0.24
# loud and clear from a phone somebody is carrying about, over people running
CHAIN = "highpass=f=90,equalizer=f=3000:t=q:w=1.2:g=2.5,acompressor=threshold=-22dB:ratio=3:attack=6:release=140:makeup=4,alimiter=limit=0.92"


def ff(path, chain=None):
    with tempfile.TemporaryDirectory() as d:
        wav = os.path.join(d, "a.wav")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, *(["-af", chain] if chain else []), "-ar", str(RATE), "-ac", "1", wav], check=True)
        return sf.read(wav)[0].astype(np.float32)


def load(path):
    x = ff(path, CHAIN)
    n = int(0.02 * RATE)
    loud = np.sqrt(np.convolve(x**2, np.ones(n) / n, "same"))
    on = np.where(loud > 0.018 * loud.max() + 0.0012)[0]
    # (people are running: a breath between two sentences is short)
    keep, k = [], int(0.03 * RATE)
    for a, b in zip(on[:-1], on[1:]):
        if b - a > PAUSE * RATE:
            keep.append((a, b))
    cuts, start = [], max(0, on[0] - int(0.02 * RATE))
    for a, b in keep:
        half = int(PAUSE * RATE / 2)
        cuts.append(x[start : a + half].copy())
        start = b - half
    cuts.append(x[start : on[-1] + int(0.10 * RATE)].copy())
    for c in cuts[:-1]:
        c[-k:] *= np.linspace(1, 0, k)
    for c in cuts[1:]:
        c[:k] *= np.linspace(0, 1, k)
    x = np.concatenate(cuts)
    said = x[np.abs(x) > 0.02]
    x = np.clip(x * min(0.2 / np.sqrt((said**2).mean()), 0.95 / np.abs(x).max()), -0.96, 0.96)
    k = int(0.015 * RATE)
    x[:k] *= np.linspace(0, 1, k)
    x[-3 * k :] *= np.linspace(1, 0, 3 * k)
    return x


def ear(folder):
    import cn2an
    import sherpa_onnx
    from pypinyin import Style, lazy_pinyin

    rec = sherpa_onnx.OfflineRecognizer.from_sense_voice(model=f"{folder}/model.int8.onnx", tokens=f"{folder}/tokens.txt", num_threads=2, use_itn=False)

    def sounds(lang, words):
        if lang == "zh":
            return lazy_pinyin("".join(c for c in cn2an.transform(words, "an2cn") if "\u4e00" <= c <= "\u9fff"))
        return re.findall(r"[a-z]+", words.lower().replace("’", "").replace("'", ""))

    def bent(lang, words, text):
        """The words it read in another tone, if the recogniser heard a word of that tone (绿 as 驴): only a hint, it also guesses."""
        if lang != "zh":
            return ""
        han = lambda t: [c for c in cn2an.transform(t, "an2cn") if "\u4e00" <= c <= "\u9fff"]
        a, b = han(words), han(text)
        tone = lambda c: lazy_pinyin(c, style=Style.TONE3, neutral_tone_with_five=True)[0]
        flat = [lazy_pinyin("".join(t)) for t in (a, b)]
        blocks = difflib.SequenceMatcher(None, *flat, autojunk=False).get_matching_blocks()
        pairs = [(a[m.a + i], b[m.b + i]) for m in blocks for i in range(m.size)]
        return " ".join(f"{p}→{q}" for p, q in pairs if tone(p) != tone(q))

    def hear(lang, words, x):
        s = rec.create_stream()
        s.accept_waveform(RATE, np.concatenate([np.zeros(8000, np.float32), x, np.zeros(8000, np.float32)]))
        rec.decode_stream(s)
        a, b = sounds(lang, words), sounds(lang, s.result.text)
        same = sum(m.size for m in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks())
        return 1 - same / max(1, len(a)), s.result.text, bent(lang, words, s.result.text)

    return hear


def tsx(code):
    return json.loads(subprocess.run(["npx", "tsx", "-e", code], cwd=HERE, check=True, capture_output=True, text=True).stdout)


def main():
    raw = os.path.abspath(sys.argv[1])
    n = sys.argv[sys.argv.index("--n") + 1]
    hear = ear(os.path.abspath(sys.argv[sys.argv.index("--check") + 1])) if "--check" in sys.argv else None
    words = tsx('import { WORDS } from "./scripts/shot_voices"; console.log(JSON.stringify(WORDS))')
    was = tsx('import { VOICE } from "./src/party/shot/voiceLines"; console.log(JSON.stringify(VOICE))') if os.path.exists(TS) else {}
    os.makedirs(OUT, exist_ok=True)
    off, out = 0, {}
    for lang in ("zh", "en"):
        old = None
        parts, lines, at = [np.zeros(int(0.1 * RATE), np.float32)], {}, 0.1
        for id, w in words.items():
            path = next((p for p in (os.path.join(raw, *up, lang, f"{id}.wav") for up in ((), ("shot",))) if os.path.exists(p)), None)
            if path:
                x = load(path)
            elif id in was.get(lang, {}).get("lines", {}):
                old = ff(os.path.join(HERE, "public" + was[lang]["file"])) if old is None else old
                a, long = was[lang]["lines"][id]
                x = old[int(a * RATE) : int((a + long) * RATE)]
            else:
                sys.exit(f"no recording of {lang}/{id}")
            parts += [x, np.zeros(int(GAP * RATE), np.float32)]
            # (some browsers leave the encoder's 35 ms in front: a line's end has room for them)
            lines[id] = [round(at, 3), round(len(x) / RATE + 0.05, 3)]
            at += len(x) / RATE + GAP
            if hear and path:
                wrong, text, tone = hear(lang, w[lang], x)
                off += wrong > 0.2
                print(f"{'??' if wrong > 0.2 else 'ok'} {lang} {id:9} {len(x) / RATE:4.1f}s  {w[lang]}  →  {text}{'   tone? ' + tone if tone else ''}")
        with tempfile.TemporaryDirectory() as d:
            wav = os.path.join(d, "a.wav")
            sf.write(wav, np.concatenate(parts), RATE)
            mp3 = os.path.join(OUT, f"{lang}-{n}.mp3")
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "libmp3lame", "-b:a", "56k", "-ac", "1", "-ar", "24000", mp3], check=True)
        out[lang] = {"file": f"/sounds/shot/{lang}-{n}.mp3", "lines": lines}
        print(f"{lang}: {at:.1f}s, {os.path.getsize(mp3) // 1024} KB")
    rows = "\n".join(f"  {l}: {{\n    file: \"{v['file']}\",\n    lines: {{\n" + "\n".join(f"      {k}: [{a}, {b}]," for k, (a, b) in v["lines"].items()) + "\n    },\n  }," for l, v in out.items())
    open(TS, "w").write(f"/** Made by scripts/shot_voice.py: where each line is in its language's file (seconds in, seconds long). The words are in scripts/shot_voices.ts. */\nexport const VOICE = {{\n{rows}\n}} satisfies Record<\"zh\" | \"en\", {{ file: string; lines: Record<string, [number, number]> }}>;\n")
    print(off, "to listen to")


main()
