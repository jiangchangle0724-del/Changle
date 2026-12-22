#!/usr/bin/env python3
"""木头人蹦迪's voice: makes public/sounds/freeze/{zh,en}.mp3 and src/party/freeze/voiceLines.ts.

One file a language, every line in it with silence between, so a phone fetches it once. The voices are
Kokoro's (Apache-2.0, a small open speech model that runs on this computer; LICENSES.md), pitched up a
little so they sound like the 团子 and not like an announcer; 「木头人！」 is a crowd of them.

Only needed to change a line. Python 3.12, once:
  pip install kokoro-onnx soundfile numpy "misaki[zh]>=0.9.4"     and ffmpeg
  in one folder: kokoro-v1.0.onnx, voices-v1.0.bin, kokoro-v1.1-zh.onnx, voices-v1.1-zh.bin
  (github.com/thewh1teagle/kokoro-onnx, releases model-files-v1.0 and v1.1) and config-zh.json
  (huggingface.co/hexgrad/Kokoro-82M-v1.1-zh, its config.json)
Then: python scripts/freeze_voice.py <that folder>
Add --check <folder with SenseVoice's model.int8.onnx and tokens.txt> to have a recogniser read every
line back (pip install sherpa-onnx). Listen to the files too.
"""
import os, subprocess, sys, tempfile

import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "public/sounds/freeze")
TS = os.path.join(HERE, "src/party/freeze/voiceLines.ts")
RATE = 24000
GAP = 0.28

# line: (words, speed). The poses are in the order of src/party/freeze/poses.tsx. New lines go at the end:
# a page opened before an update still finds the old ones where they were
LINES = {
    "zh": {
        "freeze": ("木头人！", 1.12),
        "slow": ("慢动作……慢慢跳。", 0.86),
        "gotcha": ("骗你的！", 1.1),
        "newPose": ("新花样！音乐一停，摆——", 1.22),
        "newSlow": ("新花样，慢动作！音乐变慢，你也变慢！", 1.26),
        "newFake": ("新花样，假停！小心，别被骗了！", 1.2),
        "win": ("最后的木头人！", 1.05),
        **{f"pose{i}": (w + "！", 0.94) for i, w in enumerate(["金鸡独立", "超人起飞", "举手投降", "迪斯科指天", "稻草人", "自拍", "大力士", "芭蕾", "招财猫", "扎马步", "小茶壶", "冲浪"])},
        "caught": ("啊哈！有人动了！", 1.08),
        "clear": ("没人动！接着跳！", 1.14),
    },
    "en": {
        "freeze": ("Freeze!", 1.0),
        "slow": ("Slow motion.", 0.8),
        "gotcha": ("Gotcha!", 1.0),
        "newPose": ("New trick! When it stops, do the:", 1.18),
        "newSlow": ("New trick: slow motion! When the music slows, slow down!", 1.22),
        "newFake": ("New trick: fake stops! Don't be fooled!", 1.12),
        "win": ("Last one standing!", 1.0),
        **{f"pose{i}": (w + "!", 0.84) for i, w in enumerate(["Flamingo", "Superman", "Hands up", "Disco point", "Scarecrow", "Selfie", "Strongman", "Ballerina", "Lucky cat", "Horse stance", "Teapot", "Surfer"])},
        "caught": ("Somebody moved!", 1.0),
        "clear": ("Nobody moved! Keep dancing!", 1.1),
    },
}
# who says it (voice, semitones up), and the crowd for the big word (voice, semitones up, seconds late)
TELLER = {"zh": ("zf_072", 1.2), "en": ("af_bella", 1.8)}
CROWD = {
    "zh": [("zf_072", 2.4, 0.0), ("zf_001", 4.2, 0.018), ("zm_020", 4.0, 0.010), ("zf_047", 5.6, 0.032), ("zm_056", 1.0, 0.024)],
    "en": [("af_bella", 2.6, 0.0), ("af_nicole", 5.0, 0.02), ("am_puck", 4.2, 0.012), ("am_michael", 1.0, 0.03), ("af_sky", 4.4, 0.036)],
}


def trim(x, floor=0.012):
    on = np.where(np.abs(x) > floor * np.abs(x).max() + 0.004)[0]
    return x[max(0, on[0] - int(0.012 * RATE)) : on[-1] + int(0.06 * RATE)] if len(on) else x


def ff(x, chain):
    with tempfile.TemporaryDirectory() as d:
        a, b = os.path.join(d, "a.wav"), os.path.join(d, "b.wav")
        sf.write(a, x, RATE)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", a, "-af", chain, "-ar", str(RATE), "-ac", "1", b], check=True)
        return sf.read(b)[0].astype(np.float32)


def up(x, semis):
    """A smaller body, not just a higher note: the whole voice shifts, at about the same pace."""
    k = 2 ** (semis / 12)
    return ff(x, f"asetrate={int(RATE * k)},aresample={RATE},atempo={1 / k ** 0.72:.4f}")


def main():
    models = os.path.abspath(sys.argv[1])
    from kokoro_onnx import Kokoro
    from misaki import zh

    g2p = zh.ZHG2P(version="1.1")
    kz = Kokoro(f"{models}/kokoro-v1.1-zh.onnx", f"{models}/voices-v1.1-zh.bin", vocab_config=f"{models}/config-zh.json")
    ke = Kokoro(f"{models}/kokoro-v1.0.onnx", f"{models}/voices-v1.0.bin")

    def speak(lang, words, voice, speed):
        if lang == "zh":
            x, _ = kz.create(g2p(words)[0], voice=voice, speed=speed, is_phonemes=True)
        else:
            x, _ = ke.create(words, voice=voice, speed=speed, lang="en-us")
        return trim(np.asarray(x, dtype=np.float32))

    check = None
    if "--check" in sys.argv:
        import sherpa_onnx

        d = sys.argv[sys.argv.index("--check") + 1]
        rec = sherpa_onnx.OfflineRecognizer.from_sense_voice(model=f"{d}/model.int8.onnx", tokens=f"{d}/tokens.txt", num_threads=2)

        def check(x):
            s = rec.create_stream()
            s.accept_waveform(RATE, np.concatenate([np.zeros(6000, np.float32), x, np.zeros(6000, np.float32)]))
            rec.decode_stream(s)
            return s.result.text

    os.makedirs(OUT, exist_ok=True)
    table = {}
    for lang, lines in LINES.items():
        parts, at, table[lang] = [np.zeros(int(0.1 * RATE), np.float32)], 0.1, {}
        for key, (words, speed) in lines.items():
            if key == "freeze":
                takes = [(up(speak(lang, words, v, speed), s), late) for v, s, late in CROWD[lang]]
                n = max(len(x) + int(late * RATE) for x, late in takes)
                x = np.zeros(n, np.float32)
                for i, (t, late) in enumerate(takes):
                    k = int(late * RATE)
                    x[k : k + len(t)] += t / np.abs(t).max() * (0.9 if i == 0 else 0.5)
            else:
                v, s = TELLER[lang]
                x = up(speak(lang, words, v, speed), s)
            # close and clear over loud music, all as loud as each other
            x = ff(x, "highpass=f=140,equalizer=f=3200:t=q:w=1.1:g=3,acompressor=threshold=-20dB:ratio=4:attack=4:release=90:makeup=4,alimiter=limit=0.9")
            x = trim(x)
            loud = np.sqrt((x**2).mean())
            x = np.clip(x * min(0.19 / loud, 0.93 / np.abs(x).max()), -0.95, 0.95)
            x[-int(0.02 * RATE) :] *= np.linspace(1, 0, int(0.02 * RATE))
            long = len(x) / RATE
            table[lang][key] = (round(at, 3), round(long, 3))
            print(f"{lang} {key:9} {long:4.2f}s  {words}" + (f"   heard: {check(x)}" if check else ""), flush=True)
            parts += [x, np.zeros(int(GAP * RATE), np.float32)]
            at += long + int(GAP * RATE) / RATE
        wav = os.path.join(tempfile.gettempdir(), f"freeze-{lang}.wav")
        sf.write(wav, np.concatenate(parts), RATE)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "libmp3lame", "-b:a", "64k", "-ac", "1", os.path.join(OUT, f"{lang}.mp3")], check=True)
    with open(TS, "w") as f:
        f.write("/** Made by scripts/freeze_voice.py: where each line is in its language's file (seconds in, seconds long). */\nexport const VOICE = {\n")
        for lang, t in table.items():
            f.write(f'  {lang}: {{\n    file: "/sounds/freeze/{lang}.mp3",\n    lines: {{\n')
            for key, (a, n) in t.items():
                f.write(f"      {key}: [{a}, {n}],\n")
            f.write("    } as Record<string, [number, number]>,\n  },\n")
        f.write("};\n")


if __name__ == "__main__":
    main()
