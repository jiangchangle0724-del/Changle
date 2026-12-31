#!/usr/bin/env python3
"""接头暗号's voices: makes public/sounds/passphrase/voice-{zh,en}.<hash>.mp3 and src/party/passphrase/voice.ts.

What they say is written in src/party/passphrase/who.ts (LINES: whoever is behind a window; RADIO: headquarters) and read
from there. One file a language, every line in it with silence between, so a phone fetches it once. The voices are Kokoro's
(Apache-2.0, a small open speech model that runs on this computer; LICENSES.md), each with a body of its own size: they are
团子, small ones and large ones. Headquarters comes over a radio, the assassin from the bottom of a well.

Only needed to change a line. What to install and where the models are: scripts/freeze_voice.py. Then
  python scripts/passphrase_voice.py <the models' folder> [--check <folder with SenseVoice>] [--only name,name]
"""
import glob, hashlib, os, re, subprocess, sys, tempfile

import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(HERE, "scripts"))
from freeze_voice import RATE, ff, trim, up  # noqa: E402

OUT = os.path.join(HERE, "public/sounds/passphrase")
WHO = os.path.join(HERE, "src/party/passphrase/who.ts")
TS = os.path.join(HERE, "src/party/passphrase/voice.ts")
GAP = 0.3

# who says it: voice, semitones up, speed
CAST = {
    "zh": {
        "mask": ("zf_027", 3.0, 1.05), "noodle": ("zm_045", 3.4, 1.12), "gamer": ("zm_009", 4.6, 1.2), "catlady": ("zf_044", 2.0, 0.98), "singer": ("zf_078", 4.6, 1.1), "lifter": ("zm_029", -0.6, 0.98),
        "worker": ("zm_033", 1.6, 1.0), "cook": ("zm_062", 1.0, 1.02), "sleeper": ("zm_091", 0.6, 0.84), "nosy": ("zf_018", 3.4, 1.16), "granny": ("zf_094", 5.0, 0.86), "planter": ("zf_040", 2.4, 0.9),
        "robe": ("zf_003", 0.8, 0.86), "movie": ("zm_013", 4.4, 1.24), "hiding": ("zm_016", 2.6, 1.1), "disco": ("zm_055", 4.0, 1.12), "charmer": ("zm_010", -1.6, 0.86), "cop": ("zm_081", 0.4, 1.0), "grump": ("zm_068", 1.4, 1.06), "tub": ("zf_051", 3.4, 1.0),
        "agent1": ("zm_020", 2.4, 1.08), "agent2": ("zf_072", 3.0, 1.12), "agent3": ("zm_056", 2.0, 1.1), "wrong1": ("zf_047", 3.6, 1.1), "wrong2": ("zm_025", 2.4, 1.05), "wrong3": ("zf_001", 3.2, 1.05), "killer": ("zm_010", -3.0, 0.8),
        "radio": ("zf_038", 0.4, 1.1),
    },
    "en": {
        "mask": ("af_bella", 3.0, 1.02), "noodle": ("am_puck", 3.4, 1.08), "gamer": ("am_echo", 4.6, 1.16), "catlady": ("bf_emma", 2.2, 0.98), "singer": ("af_sky", 4.6, 1.06), "lifter": ("am_fenrir", -0.6, 0.98),
        "worker": ("am_adam", 1.6, 1.0), "cook": ("bm_fable", 1.0, 1.02), "sleeper": ("bm_lewis", 0.6, 0.84), "nosy": ("af_kore", 3.4, 1.1), "granny": ("bf_isabella", 5.0, 0.88), "planter": ("af_nicole", 2.0, 0.92),
        "robe": ("bf_lily", 0.8, 0.88), "movie": ("am_liam", 4.4, 1.16), "hiding": ("am_eric", 2.6, 1.06), "disco": ("am_michael", 4.0, 1.1), "charmer": ("bm_george", -1.6, 0.86), "cop": ("am_onyx", 0.4, 1.0), "grump": ("bm_daniel", 1.4, 1.06), "tub": ("af_aoede", 3.4, 0.98),
        "agent1": ("am_michael", 2.4, 1.08), "agent2": ("af_sarah", 3.0, 1.1), "agent3": ("am_fenrir", 2.0, 1.1), "wrong1": ("af_nova", 3.4, 1.06), "wrong2": ("bm_george", 2.2, 1.0), "wrong3": ("bf_alice", 3.0, 1.0), "killer": ("am_onyx", -3.4, 0.8),
        "radio": ("bf_emma", 0.4, 1.12),
    },
}
CLOSE = "highpass=f=130,equalizer=f=3200:t=q:w=1.1:g=2.5,acompressor=threshold=-20dB:ratio=3.6:attack=4:release=90:makeup=3.5,alimiter=limit=0.9"
OVER = "highpass=f=420,lowpass=f=2900,acrusher=level_in=1:level_out=1:bits=9:mode=log:aa=1:mix=0.35,equalizer=f=1700:t=q:w=0.9:g=6,acompressor=threshold=-24dB:ratio=8:attack=2:release=60:makeup=6,alimiter=limit=0.85"
WELL = "lowpass=f=5200,aecho=0.8:0.5:70:0.3,equalizer=f=150:t=q:w=1:g=5,acompressor=threshold=-20dB:ratio=3:makeup=3,alimiter=limit=0.9"


def written():
    src = open(WHO, encoding="utf-8").read()
    out = {}
    for name in ("LINES", "RADIO"):
        body = re.search(r"export const %s = \{(.*?)\n\} satisfies" % name, src, re.S).group(1)
        for key, zh, en in re.findall(r'^\s+"?([\w-]+)"?: t\("(.*?)", "(.*?)"\),$', body, re.M):
            out[key] = {"zh": zh, "en": en, "radio": name == "RADIO"}
    return out


def squelch(x):
    """The key of a radio: a click and a breath of noise before somebody speaks, and after."""
    r = np.random.default_rng(3)
    def hiss(sec, a):
        n = int(sec * RATE)
        w = np.convolve(r.standard_normal(n), [0.5, 0.3, 0.2], "same")
        w = np.diff(w, prepend=0) * 1.2
        return (w / np.abs(w).max() * a * np.linspace(1, 0.55, n)).astype(np.float32)
    bed = np.interp(np.arange(len(x)), np.arange(0, len(x), 200), r.uniform(0.4, 1, len(np.arange(0, len(x), 200)))) * r.standard_normal(len(x)) * 0.006
    return np.concatenate([hiss(0.07, 0.34), np.zeros(int(0.02 * RATE), np.float32), x + bed.astype(np.float32), hiss(0.11, 0.3)])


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
            x, _ = ke.create(words, voice=voice, speed=speed, lang="en-gb" if voice[0] == "b" else "en-us")
        return trim(np.asarray(x, dtype=np.float32))

    check = None
    if "--check" in sys.argv:
        import sherpa_onnx

        d = sys.argv[sys.argv.index("--check") + 1]
        rec = sherpa_onnx.OfflineRecognizer.from_sense_voice(model=f"{d}/model.int8.onnx", tokens=f"{d}/tokens.txt", num_threads=4)

        def check(x):
            s = rec.create_stream()
            s.accept_waveform(RATE, np.concatenate([np.zeros(6000, np.float32), x, np.zeros(6000, np.float32)]))
            rec.decode_stream(s)
            return re.sub(r"<\|.*?\|>", "", s.result.text)

    only = sys.argv[sys.argv.index("--only") + 1].split(",") if "--only" in sys.argv else None
    os.makedirs(OUT, exist_ok=True)
    lines, table, files = written(), {}, {}
    for lang in ("zh", "en"):
        parts, at, table[lang] = [np.zeros(int(0.1 * RATE), np.float32)], 0.1, {}
        for key, said in lines.items():
            if only and key not in only:
                continue
            # (somebody's second line is theirs too: maskb, agent1c)
            voice, semis, speed = CAST[lang]["radio" if said["radio"] else key if key in CAST[lang] else key[:-1]]
            raw = up(speak(lang, said[lang], voice, speed), semis) if semis else speak(lang, said[lang], voice, speed)
            x = trim(ff(raw, OVER if said["radio"] else WELL if key.startswith("killer") else CLOSE))
            loud = np.sqrt((x**2).mean())
            x = np.clip(x * min((0.15 if said["radio"] else 0.18) / loud, 0.93 / np.abs(x).max()), -0.95, 0.95)
            x[-int(0.02 * RATE) :] *= np.linspace(1, 0, int(0.02 * RATE))
            if said["radio"]:
                x = squelch(x)
            long = len(x) / RATE
            table[lang][key] = (round(at, 3), round(long, 3))
            print(f"{lang} {key:9} {long:4.2f}s  {said[lang]}" + (f"   heard: {check(x)}" if check else ""), flush=True)
            parts += [x.astype(np.float32), np.zeros(int(GAP * RATE), np.float32)]
            at += long + int(GAP * RATE) / RATE
        wav = os.path.join(tempfile.gettempdir(), f"passphrase-{lang}.wav")
        sf.write(wav, np.concatenate(parts), RATE)
        tag = hashlib.sha1(open(wav, "rb").read()).hexdigest()[:8]
        for old in glob.glob(os.path.join(OUT, f"voice-{lang}.*.mp3")):
            os.remove(old)
        files[lang] = f"voice-{lang}.{tag}.mp3"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "libmp3lame", "-b:a", "40k", "-ac", "1", os.path.join(OUT, files[lang])], check=True)
        print(files[lang], os.path.getsize(os.path.join(OUT, files[lang])) // 1024, "KB,", round(at, 1), "s")
    with open(TS, "w", encoding="utf-8") as f:
        f.write('/** 接头暗号: where each line is in its file (scripts/passphrase_voice.py writes this): [from, how long], in seconds. */\nimport type { Lang } from "../../i18n";\nimport type { Line, Radio } from "./who";\n\n')
        f.write("export const VOICE: Record<Lang, { file: string; at: Record<Line | Radio, readonly [number, number]> }> = {\n")
        for lang in ("zh", "en"):
            f.write(f'  {lang}: {{\n    file: "/sounds/passphrase/{files[lang]}",\n    at: {{\n')
            for key, (a, b) in table[lang].items():
                f.write(f'      {key if key.isidentifier() else chr(34) + key + chr(34)}: [{a:g}, {b:g}],\n')
            f.write("    },\n  },\n")
        f.write("};\n")


if __name__ == "__main__":
    main()
