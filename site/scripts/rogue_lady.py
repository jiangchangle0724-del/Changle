#!/usr/bin/env python3
"""流氓十三张's 小姐 (Steve, 12-24: 声音要更性感，多几句台词): makes public/sounds/rogue/lady-{zh,en}[-more].mp3
and src/games/rogueLadyLines.ts, her words and where each is in its file.

She comes with the 2 (陪酒): `hi` when the card turns up, `come` when somebody shouts for the buddy, and the
rest (`more`, fetched when somebody first has to drink) when a table asks for her while they drink. A line
that has to do with drinking is not said at a table with a penalty of its own.

Her voice is no real person's. Since 12-24 it is MiniMax's (Steve: 用), recorded on his account by
scripts/rogue_lady_voices.ts, which costs money; this puts the recordings on her tapes, which doesn't:
  python scripts/rogue_lady.py --from <the run's folder> --take zhA,en1 [--check <SenseVoice's folder>]
Without --from she is said by Kokoro (Apache-2.0, LICENSES.md), for nothing: the lowest and airiest of its
women (measured, all fifty-five), acted afterwards with a vocoder: a wider melody, the last syllable held and
bent, more breath in it, pauses to be looked at in. Set-up as for scripts/rogue_voice.py, and:
  pip install pyworld librosa "setuptools<81"
  python scripts/rogue_lady.py <the models' folder> [--check <SenseVoice's folder>] [--voice A|B|C] [--out <folder>]
Only needed to change a line. Listen to the files too.
"""
import os, subprocess, sys, tempfile

import numpy as np
import soundfile as sf

from freeze_voice import RATE, trim

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "public/sounds/rogue")
TS = os.path.join(HERE, "src/games/rogueLadyLines.ts")
GAP = 0.25
# a new recording gets a new name: phones keep a sound for four hours, and the old one doesn't fit the new places
TAKE = 2

# id: (Chinese, English, what she does while she says it, does it speak of drinking). The moves: rogue_lady in scripts/art.
LINES = {
    "hi": {
        "hi1": ("嗨，今晚，我陪你喝。", "Hi there. Tonight, I'm drinking with you.", "", True),
        "hi2": ("老板，想我了没有？", "Did you miss me, boss?", "", False),
        "hi3": ("哎呀，终于轮到我了。", "Finally. It's my turn.", "", False),
        "hi4": ("来嘛，坐近一点。", "Come on. Sit a little closer.", "", False),
        "hi5": ("谁受罚，我就陪谁。", "Whoever pays, I'm right beside them.", "", False),
        "come1": ("老板，我来啦。", "Right here, boss.", "", False),
        "come2": ("叫我呀？", "You called?", "", False),
        "come3": ("我来陪你了。", "On my way, darling.", "", False),
    },
    "more": {
        "blush": ("脸红了？是酒，还是我呀？", "Are you blushing? Is it the drink, or is it me?", "wink", True),
        "slow": ("慢慢喝嘛，我又不走。", "Take it slow, honey. I'm not going anywhere.", "fan", True),
        "strong": ("老板好酒量，我好喜欢。", "Somebody can drink. I like that.", "hair", True),
        "feed": ("来，张嘴，我喂你。", "Open up. I'll hold the glass.", "toast", True),
        "pretty": ("你喝酒的样子，真好看。", "You look good with a drink in your hand.", "hair", True),
        "sips": ("小口小口喝，我心疼。", "Little sips. I worry about you.", "toast", True),
        "drunk": ("酒不醉人，人自醉嘛。", "It isn't the wine, darling. It's the company.", "fan", True),
        "dance": ("喝完这口，我给你跳支舞。", "Finish that, and I'll dance for you.", "dance", True),
        "look": ("看着我喝，酒就不苦了。", "Look at me, not the glass.", "wink", True),
        "kiss": ("来，亲一个。哎呀，是喝一个。", "Come here, give me a kiss. Oh, I meant, take a sip.", "kiss", True),
        "heart": ("输了牌不要紧，你赢了我的心。", "You lost the card. You won my heart.", "kiss", False),
        "here": ("别怕，有我陪着你呢。", "Don't worry. I've got you.", "wink", False),
        "boss": ("老板大气！老板威武！", "So generous, boss. So brave.", "dance", False),
        "charm": ("你认罚的样子，真迷人。", "You make losing look good.", "hair", False),
        "stare": ("再看我，我可要脸红了。", "Keep staring, and I'll be the one blushing.", "fan", False),
        "only": ("今晚全场，我只看你一个。", "A whole room full of people, and I only see you.", "kiss", False),
    },
}
# who speaks (Chinese, English): a voice, or two mixed; the first model's voices can be mixed, whatever they speak
VOICES = {
    "A": ("zf_046", {"af_nicole": 0.5, "af_bella": 0.5}),
    "B": ({"zf_xiaoxiao": 0.4, "af_nicole": 0.6}, "af_nicole"),
    "C": ("zf_051", {"bf_isabella": 0.6, "af_nicole": 0.4}),
}
SPEED = {"zh": 0.87, "en": 0.9}


def phrases(x, quiet=0.018, least=0.11):
    """a line said in one go, cut where it falls silent"""
    hop = 120
    loud = np.array([np.abs(x[i : i + 480]).max() for i in range(0, len(x), hop)])
    on, out, start, still = loud > quiet * loud.max() / 0.6, [], None, 0
    for i, o in enumerate(on):
        if o:
            start, still = i if start is None else start, 0
        elif start is not None:
            still += 1
            if still * hop / RATE > least:
                out.append((start, i - still + 1))
                start, still = None, 0
    if start is not None:
        out.append((start, len(on)))
    return [x[max(0, a * hop - 240) : b * hop + 360] for a, b in out if (b - a) * hop / RATE > 0.06]


def play_it(x, semis=-0.4, wide=1.18, breath=0.4, mouth=0.985, hold=1.28, bend=0.0):
    """One phrase, acted: a little lower, the melody wider, air in the top of it, a bigger mouth, the last syllable held and bent."""
    import pyworld as pw

    x = np.asarray(x, np.float64)
    f0, t = pw.harvest(x, RATE, f0_floor=80, f0_ceil=520, frame_period=5.0)
    f0 = pw.stonemask(x, f0, t, RATE)
    sp, ap = pw.cheaptrick(x, f0, t, RATE), pw.d4c(x, f0, t, RATE)
    n, bins = sp.shape
    freq, voiced = np.linspace(0, RATE / 2, bins), f0 > 0
    if not voiced.any():
        return x.astype(np.float32)
    log = np.log2(np.where(voiced, f0, 1))
    mid = np.median(log[voiced])
    f0 = np.where(voiced, 2 ** (mid + (log - mid) * wide + semis / 12), 0)
    sp = np.stack([np.exp(np.interp(np.clip(freq / mouth, 0, RATE / 2), freq, np.log(s + 1e-16))) for s in sp])
    ap = 1 - (1 - ap) * (1 - breath * np.clip((freq - 700) / 2600, 0, 1) ** 0.8)
    # the last syllable starts where the voice last dips
    end = np.where(voiced)[0][-1]
    loud = np.convolve(sp.sum(1), np.ones(7) / 7, "same")
    a, b = max(0, end - 70), max(1, end - 16)
    cut = a + int(np.argmin(loud[a:b])) if b > a else a
    step, glide = np.ones(n), np.zeros(n)
    step[cut : end + 1] = hold
    glide[cut : end + 1] = bend * np.linspace(0, 1, end + 1 - cut) ** 1.6
    f0 = f0 * 2 ** (glide / 12)
    at = np.interp(np.arange(int(step.sum())), np.concatenate([[0], np.cumsum(step)[:-1]]), np.arange(n))
    i = np.clip(at.astype(int), 0, n - 2)
    w = (at - i)[:, None]
    both = (f0[i] > 0) & (f0[i + 1] > 0)
    pitch = np.where(both, f0[i] * (1 - w[:, 0]) + f0[i + 1] * w[:, 0], f0[np.clip(np.round(at).astype(int), 0, n - 1)])
    sp = np.exp(np.log(sp[i] + 1e-16) * (1 - w) + np.log(sp[i + 1] + 1e-16) * w)
    ap = np.clip(ap[i] * (1 - w) + ap[i + 1] * w, 1e-6, 1 - 1e-6)
    return pw.synthesize(pitch.astype(np.float64), sp.copy(order="C"), ap.copy(order="C"), RATE, 5.0).astype(np.float32)


def gasp(rng, seconds=0.3, loud=0.05):
    """A breath in through parted lips."""
    import librosa

    n = int(seconds * RATE)
    S = librosa.stft(rng.normal(0, 1, n + 2048), n_fft=1024, hop_length=128)
    f, u = np.linspace(0, RATE / 2, 513)[:, None], np.linspace(0, 1, S.shape[1])[None]
    mouth = np.exp(-(((f - 1500 - 500 * u) / 520) ** 2)) + 0.55 * np.exp(-(((f - 3600 - 700 * u) / 900) ** 2)) + 0.12 * np.exp(-(((f - 7200) / 2500) ** 2))
    y = librosa.istft(S * mouth, hop_length=128, length=n + 2048)[1024 : 1024 + n]
    return (y / np.abs(y).max() * np.sin(np.pi * np.linspace(0, 1, n) ** 1.5) ** 1.6 * loud).astype(np.float32)


def soften(p):
    p = p.copy()
    a, b = int(0.006 * RATE), int(0.03 * RATE)
    p[:a] *= np.linspace(0, 1, a)
    p[-b:] *= np.linspace(1, 0, b)
    return p


def act(x, words, rng):
    """A line said straight, played: each phrase by how it ends (a question goes up, the rest come down), a look between them."""
    parts = phrases(x)
    marks = [c for c in words if c in "，。？！,.?!"]
    out = []
    for i, p in enumerate(parts):
        last = i == len(parts) - 1
        m = marks[i] if len(marks) == len(parts) else "。" if last else "，"
        bend = {"？": 2.2, "?": 2.2, "！": -1.0, "!": -1.0, "。": -1.8, ".": -1.8}.get(m, 0.8)
        if i == 1:
            out += [gasp(rng), np.zeros(int(0.05 * RATE), np.float32)]
        out.append(soften(play_it(p, hold=1.3 if last else 1.1, bend=bend)))
        if not last:
            out.append(np.zeros(int((0.2 if i == 0 else 0.3) * RATE), np.float32))
    return np.concatenate(out)


def close(x):
    """Near the microphone: warm at the bottom, air on top, no hiss on the s, as loud as the host."""
    with tempfile.TemporaryDirectory() as d:
        a, b = f"{d}/a.wav", f"{d}/b.wav"
        sf.write(a, x, RATE)
        chain = "highpass=f=90,equalizer=f=190:t=q:w=0.9:g=3,equalizer=f=3000:t=q:w=1.2:g=-1.5,highshelf=f=8000:g=3,deesser=i=0.25,acompressor=threshold=-22dB:ratio=3:attack=8:release=140:makeup=3,loudnorm=I=-16:TP=-1.5:LRA=7"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", a, "-af", chain, "-ar", str(RATE), "-ac", "1", b], check=True)
        return sf.read(b, dtype="float32")[0]


def recorded(path):
    """A line recorded for her: the quiet at both ends off, a little closer to the microphone, as loud as the host."""
    rate = sf.info(path).samplerate
    ends = "silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.12,areverse"
    chain = f"highpass=f=70,{ends},equalizer=f=170:t=q:w=0.9:g=2,highshelf=f=9000:g=1.5,deesser=i=0.2,acompressor=threshold=-20dB:ratio=2.2:attack=10:release=160:makeup=2"
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-af", chain, "-ar", str(rate), "-ac", "1", f"{d}/a.wav"], check=True)
        # (loudnorm wants three seconds to judge by, and most lines are shorter: measured looped, then turned up by that much)
        said = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-stream_loop", "3", "-i", f"{d}/a.wav", "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
        loud = float(said.rsplit("I:", 1)[1].split("LUFS")[0])
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{d}/a.wav", "-af", f"volume={-16 - loud:.2f}dB,alimiter=limit=0.85:level=false", "-ar", str(rate), f"{d}/b.wav"], check=True)
        return sf.read(f"{d}/b.wav", dtype="float32")[0], rate


def main():
    arg = lambda name, other: sys.argv[sys.argv.index(name) + 1] if name in sys.argv else other
    who, out, check = arg("--voice", "A"), arg("--out", OUT), arg("--check", None)
    folder, take = arg("--from", None), dict(zip(("zh", "en"), arg("--take", ",").split(",")))
    rate = RATE
    if not folder:
        from kokoro_onnx import Kokoro
        from misaki import zh

        models = sys.argv[1]
        first = Kokoro(f"{models}/kokoro-v1.0.onnx", f"{models}/voices-v1.0.bin")
        chinese = Kokoro(f"{models}/kokoro-v1.1-zh.onnx", f"{models}/voices-v1.1-zh.bin", vocab_config=f"{models}/config-zh.json")
        new, old = zh.ZHG2P(version="1.1"), zh.ZHG2P()
    hear = None
    if check:
        import sherpa_onnx

        ears = sherpa_onnx.OfflineRecognizer.from_sense_voice(model=f"{check}/model.int8.onnx", tokens=f"{check}/tokens.txt", num_threads=2)

        def hear(x):
            s = ears.create_stream()
            s.accept_waveform(rate, np.concatenate([np.zeros(6000, np.float32), x, np.zeros(6000, np.float32)]))
            ears.decode_stream(s)
            return s.result.text

    def straight(lang, words):
        v = VOICES[who][0 if lang == "zh" else 1]
        style = v if isinstance(v, str) else sum(first.get_voice_style(k) * share for k, share in v.items()).astype(np.float32)
        if lang == "en":
            x = first.create(words, voice=style, speed=SPEED[lang], lang="en-us")[0]
        elif isinstance(v, str) and v in chinese.get_voices():
            x = chinese.create(new(words)[0], voice=style, speed=SPEED[lang], is_phonemes=True)[0]
        else:
            x = first.create(old(words)[0], voice=style, speed=SPEED[lang], is_phonemes=True)[0]
        return trim(np.asarray(x, np.float32))

    files = {}
    for k, lang in enumerate(("zh", "en")):
        for part, lines in LINES.items():
            rng, sound, table = np.random.default_rng(24), [], {}
            for name, words in lines.items():
                if folder:
                    x, rate = recorded(os.path.join(folder, take[lang], f"{name}.wav"))
                else:
                    x = close(act(straight(lang, words[k]), words[k], rng))
                if hear:
                    print(lang, name, round(len(x) / rate, 2), words[k], "->", hear(x), flush=True)
                sound += [np.zeros(int((GAP if sound else 0.1) * rate), np.float32), x]
                table[name] = (round((sum(map(len, sound)) - len(x)) / rate, 3), round(len(x) / rate, 3))
            sound.append(np.zeros(int(GAP * rate), np.float32))
            name = f"lady{TAKE}-{lang}{'' if part == 'hi' else '-more'}"
            with tempfile.TemporaryDirectory() as d:
                sf.write(f"{d}/a.wav", np.concatenate(sound), rate)
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{d}/a.wav", "-c:a", "libmp3lame", "-b:a", "64k" if folder else "56k", "-ac", "1", f"{out}/{name}.mp3"], check=True)
            files[lang, part] = (f"/sounds/rogue/{name}.mp3", table)
    if out != OUT:
        return
    with open(TS, "w") as f:
        f.write("/** Made by scripts/rogue_lady.py: 小姐's words, what she does while she says them, and where each line is in its file (seconds in, seconds long). */\n")
        f.write('export type LadyMove = "wink" | "fan" | "hair" | "toast" | "kiss" | "dance";\n')
        f.write("export type LadyLine = { zh: string; en: string; move?: LadyMove; drink?: true };\n\n")
        for part, lines in LINES.items():
            f.write(f"export const {'LADY_HI' if part == 'hi' else 'LADY_MORE'}: Record<string, LadyLine> = {{\n")
            for name, (z, e, move, drink) in lines.items():
                f.write(f"  {name}: {{ zh: \"{z}\", en: \"{e}\"{f', move: {chr(34)}{move}{chr(34)}' if move else ''}{', drink: true' if drink else ''} }},\n")
            f.write("};\n\n")
        f.write('export const LADY_FILES: Record<"zh" | "en", Record<"hi" | "more", { file: string; lines: Record<string, [number, number]> }>> = {\n')
        for lang in ("zh", "en"):
            f.write(f"  {lang}: {{\n")
            for part in LINES:
                file, table = files[lang, part]
                f.write(f"    {part}: {{\n      file: \"{file}\",\n      lines: {{\n" + "".join(f"        {n}: [{a}, {b}],\n" for n, (a, b) in table.items()) + "      },\n    },\n")
            f.write("  },\n")
        f.write("};\n")


if __name__ == "__main__":
    main()
