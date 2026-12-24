#!/usr/bin/env python3
"""The teachers' voices: makes assets/voice/ and src/client/voice-times.ts.

Four voices, a woman's and a man's in each language (whoever teaches a song is the one who speaks). Each
has one file of everything short (the counts, the words called on them, what's said between the parts of a
lesson), and one small file for every move she or he teaches: its name, then how it goes. They're Kokoro's
(Apache-2.0, a small open speech model that runs on this computer; LICENSES.md in the site's own folder).

Only needed when the words change. Python 3.12, once:
  pip install kokoro-onnx soundfile numpy "misaki[zh]>=0.9.4" sherpa-onnx     and ffmpeg
  in one folder: kokoro-v1.0.onnx, voices-v1.0.bin, kokoro-v1.1-zh.onnx, voices-v1.1-zh.bin
  (github.com/thewh1teagle/kokoro-onnx, releases model-files-v1.0 and v1.1) and config-zh.json
  (huggingface.co/hexgrad/Kokoro-82M-v1.1-zh, its config.json)
  in another: SenseVoice's model.int8.onnx and tokens.txt (github.com/k2-fsa/sherpa-onnx, asr-models):
  a recogniser reads every line back, and what it hears otherwise is printed
Then: npx tsx scripts/voice-lines.ts > lines.json
      python scripts/voice.py lines.json <models> <recogniser> [only these moves, or "words"; only these voices: zh-f…]
      (+p1 +behind…: only these short lines again, the rest of the words as they came out the last time on this computer)
"""
import difflib, json, os, random, re, subprocess, sys, tempfile

import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "assets/voice")
KEPT = os.path.join(tempfile.gettempdir(), "voice-clips")
TS = os.path.join(HERE, "src/client/voice-times.ts")
RATE = 24000
GAP = 0.12
WHO = {"zh": {"f": "zf_072", "m": "zm_056"}, "en": {"f": "af_bella", "m": "am_michael"}}

# How a character with two readings is read here (弹 is a bounce, 扇 a flap):
READ = {"bounce": "ㄊㄢ2", "fan": "ㄕㄢ1", "swim": "ㄏ穵2", "rock": "ㄏ王4", "heart": "ㄅㄧ3ㄒ阴1"}
SAME_SOUND = [("指地", "指向地面"), ("贴着地拖", "贴着地面拖"), ("闪着落下来", "一闪一闪的洛下来"), ("落下", "洛下"), ("仰头干了", "仰头喝光"), ("一只", "一支"), ("弹", "谈"), ("划", "滑"), ("扇", "山"), ("撒", "洒"), ("晃", "皝")]
# (lines with only two beats to be said in, a little faster than the rest)
QUICK = {"hands": 1.2}
# (the letters, in a Chinese lesson too, are the English voice's)
LETTERS = {"y": "Why!", "m": "Em!", "c": "See!", "a": "Eh!"}


def spoken(t):
    for a, b in SAME_SOUND:
        t = t.replace(a, b)
    return re.sub(r"(低低|大大|软软|一合|砰|咚|开心|左左|慢慢|轻轻)地", r"\1的", t)


def trim(x, floor=0.012, lead=0.008):
    on = np.where(np.abs(x) > floor * np.abs(x).max() + 0.004)[0]
    return x[max(0, on[0] - int(lead * RATE)) : on[-1] + int(0.05 * RATE)] if len(on) else x


def brisk(x, most=0.5):
    """A called word no longer than a beat has room for."""
    long = len(x) / RATE
    return x if long <= most else trim(ff(x, f"atempo={min(1.45, long / most):.3f}"), lead=0.03)


def ff(x, chain):
    with tempfile.TemporaryDirectory() as d:
        a, b = os.path.join(d, "a.wav"), os.path.join(d, "b.wav")
        sf.write(a, x, RATE)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", a, "-af", chain, "-ar", str(RATE), "-ac", "1", b], check=True)
        return sf.read(b)[0].astype(np.float32)


def level(x):
    """Close and clear over music, and all as loud as each other."""
    # (a breath of room before it: 后, 放 and 上 begin softly, and without that sound like others)
    x = trim(ff(np.concatenate([x, np.zeros(1200, np.float32)]), "highpass=f=110,equalizer=f=3200:t=q:w=1.1:g=3,acompressor=threshold=-20dB:ratio=4:attack=4:release=90:makeup=4,alimiter=limit=0.9"), lead=0.03)
    loud = np.sqrt((x**2).mean())
    x = np.clip(x * min(0.19 / loud, 0.93 / np.abs(x).max()), -0.95, 0.95)
    n = min(len(x), int(0.02 * RATE))
    x[-n:] *= np.linspace(1, 0, n)
    return x


def sounds(x, gap=0.1):
    """The stretches of sound (samples) with at least this long a silence between them."""
    e = np.sqrt(np.convolve(x**2, np.ones(480) / 480, "same"))[::120]
    on, out, i = e > 0.025 * e.max(), [], 0
    while i < len(on):
        if not on[i]:
            i += 1
            continue
        j = end = i
        while j < len(on) and (j - end) * 0.005 < gap:
            if on[j]:
                end = j
            j += 1
        if end - i > 12:
            out.append((i * 120, end * 120))
        i = j
    return out


def mp3(path, x, rate="40k"):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        wav = os.path.join(d, "x.wav")
        sf.write(wav, x, RATE)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", rate, "-ac", "1", path], check=True)


def onset(path):
    """Where a file's first sound is (s): a browser that hears it later than this keeps the encoder's silence before it."""
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(RATE), "-"], check=True, capture_output=True).stdout
    return round(int(np.argmax(np.abs(np.frombuffer(raw, np.float32)) >= 0.02)) / RATE, 4)


def main():
    lines = json.load(open(sys.argv[1]))
    models, ears = sys.argv[2], sys.argv[3]
    voices = [a for a in sys.argv[4:] if re.fullmatch(r"(zh|en)-[fm]", a)]
    redo = {a[1:] for a in sys.argv[4:] if a[0] == "+"}
    only = [a for a in sys.argv[4:] if a not in voices and a[0] != "+"]
    import sherpa_onnx
    from kokoro_onnx import Kokoro
    from misaki import zh

    g2p = zh.ZHG2P(version="1.1")
    kz = Kokoro(f"{models}/kokoro-v1.1-zh.onnx", f"{models}/voices-v1.1-zh.bin", vocab_config=f"{models}/config-zh.json")
    ke = Kokoro(f"{models}/kokoro-v1.0.onnx", f"{models}/voices-v1.0.bin")
    rec = {l: sherpa_onnx.OfflineRecognizer.from_sense_voice(model=f"{ears}/model.int8.onnx", tokens=f"{ears}/tokens.txt", num_threads=2, language=l) for l in ("zh", "en")}

    def say(lang, words, voice, speed, phonemes=None, lead=0.008):
        if lang == "zh":
            x, _ = kz.create(phonemes or g2p(spoken(words))[0].replace("/", ""), voice=voice, speed=speed, is_phonemes=True)
        else:
            x, _ = ke.create(words, voice=voice, speed=speed, lang="en-us")
        return trim(np.asarray(x, dtype=np.float32), lead=lead)

    def hear(lang, x):
        s = rec[lang].create_stream()
        s.accept_waveform(RATE, np.concatenate([np.zeros(6000, np.float32), x, np.zeros(6000, np.float32)]))
        rec[lang].decode_stream(s)
        return s.result.text

    from pypinyin import lazy_pinyin

    def alike(lang, a, b):
        """How alike what was meant and what was heard sound (toneless syllables, or letters)."""
        if lang == "zh":
            f = lambda t: lazy_pinyin(re.sub(r"[^\u4e00-\u9fffA-Za-z0-9]", "", spoken(t)))
        else:
            f = lambda t: re.sub(r"[^a-z0-9]", "", t.lower().replace("one", "1").replace("two", "2").replace("three", "3").replace("four", "4").replace("five", "5").replace("six", "6").replace("seven", "7").replace("eight", "8"))
        return difflib.SequenceMatcher(None, f(a), f(b)).ratio()

    def syllables(t):
        return lazy_pinyin(re.sub(r"[^\u4e00-\u9fff]", "", t))

    def stamps(lang, x):
        """What's heard, and when (s): each character or piece of a word."""
        s = rec[lang].create_stream()
        s.accept_waveform(RATE, np.concatenate([np.zeros(6000, np.float32), x, np.zeros(6000, np.float32)]))
        rec[lang].decode_stream(s)
        return [(c, t - 0.25) for c, t in zip(s.result.tokens, s.result.timestamps)]

    def between(lang, frame, x):
        """What a word cut out is heard as between two lines that are said well, a pause on either side: each piece of it, and when in the cut (s)."""
        gap = np.zeros(int(0.32 * RATE), np.float32)
        start = len(frame[0]) / RATE + 0.32
        return [(c, t - start) for c, t in stamps(lang, np.concatenate([frame[0], gap, x, gap, frame[1]])) if start - 0.2 <= t <= start + len(x) / RATE + 0.2]

    def told(lang, frame, x, word):
        """How well it's heard as itself and nothing more (0 to 1)."""
        got = "".join(c for c, _ in between(lang, frame, x))
        if lang == "en":
            return alike("en", got, word)
        q = difflib.SequenceMatcher(None, "".join(syllables(got)), "".join(syllables(word)), False).ratio()
        return q if len(syllables(got)) == len(syllables(word)) else q / 2

    def pared(frame, x, word):
        """A cut with another sound before or after the word in it: only the word, or None when it isn't in there."""
        got = [(syllables(c)[0], t) for c, t in between("zh", frame, x) if syllables(c)]
        want = syllables(word)
        k = next((k for k in range(len(got) - len(want) + 1) if [y for y, _ in got[k : k + len(want)]] == want), None)
        if k is None or len(got) == len(want):
            return None
        e = np.convolve(x**2, np.ones(480) / 480, "same")
        quiet = lambda a, b: int(a * RATE) + int(np.argmin(e[int(a * RATE) : int(b * RATE)])) if int(b * RATE) - int(a * RATE) > 240 else int(b * RATE)
        a = quiet(max(0, got[k - 1][1]), max(0, got[k][1])) if k else 0
        n = k + len(want)
        b = quiet(max(0, got[n - 1][1] + 0.08), max(0, got[n][1])) if n < len(got) else len(x)
        return trim(x[a:b]) if (b - a) / RATE > 0.12 else None

    def apart(words, voice, key, others):
        """
        Chinese words, each by itself. The model says a lone syllable with others round it, so they're said a few in
        one breath with a pause after each and cut out of it, each a stretch of sound of its own; a word is kept when
        it's heard as itself between two other lines, and said again among `others` when it isn't.
        """
        frame = [say("zh", w, voice, 1.0) for w in ("现在开始。", "再来一遍。")]
        best, dice = {}, random.Random(11)
        for turn in range(24):
            enough = 0.99 if turn < 9 else 0.79 if turn < 16 else 0.6
            left = [i for i in words if best.get(i, (0,))[0] < enough]
            if not left:
                break
            dice.shuffle(left)
            sep, speed = ((". ", 1.0), ("! ", 1.0), (". ", 0.9), ("... ", 1.0), ("! ", 0.9))[turn % 5]
            # (those that didn't come out clear the first times go one at a time among words that did, now here and now
            # there: it pauses round some places in a breath more than others)
            among = sorted({*others, *words} - set(left))
            few = 5 if turn < 3 or len(among) < 10 else 1
            for k in range(0, len(left), few):
                ids = left[k : k + few]
                if few == 1:
                    before, after = ((2, 1), (2, 2), (3, 1), (1, 2))[turn % 4]
                    f = dice.sample(among, before + after)
                    ids = [*f[:before], ids[0], *f[before:]]
                texts = ["好", *(words.get(i) or others[i] for i in ids), "好"]
                phon = [READ.get(i) or g2p(w)[0].replace("/", "") for i, w in zip(["", *ids, ""], texts)]
                x = say("zh", "", voice, speed, "".join(p + sep for p in phon).strip())
                # (a soft start, 里, 放, 后, begins to sound before it's heard: a shorter pause will do for those left)
                parts = sounds(x, 0.1 if turn < 6 else 0.06)
                heard = [(syllables(c)[0], t) for c, t in stamps("zh", x) if syllables(c)]
                want = [(n, y) for n, w in enumerate(texts) for y in syllables(w)]
                near = lambda t: min(range(len(parts)), key=lambda q: max(parts[q][0] / RATE - t, t - parts[q][1] / RATE, 0))
                at = {}
                for a, b, n in difflib.SequenceMatcher(None, [y for _, y in want], [y for y, _ in heard], False).get_matching_blocks():
                    for d in range(n):
                        at.setdefault(want[a + d][0], set()).add(near(heard[b + d][1]))
                for n, i in enumerate(ids, 1):
                    if i not in left:
                        continue
                    # (the stretch it was heard in, and the n-th one when there are as many as there are words)
                    for q in at.get(n, set()) | ({n} if len(parts) == len(texts) else set()):
                        part = parts[q]
                        if not 0.12 < (part[1] - part[0]) / RATE < 0.85:
                            continue
                        clip = x[max(0, part[0] - 1100, *(b for _, b in parts if b < part[0])) : part[1] + 900]
                        for y in (clip, pared(frame, clip, words[i])):
                            # (as it'll be in the end; and twice running, as a lesson often has it, where a little sound after it shows)
                            if y is None:
                                continue
                            z = level(brisk(y))
                            got = (told("zh", frame, z, words[i]) + told("zh", frame, np.concatenate([z, np.zeros(int(0.1 * RATE), np.float32), z]), words[i] * 2)) / 2
                            if got > best.get(i, (0,))[0]:
                                best[i] = (got, y)
        for i, w in words.items():
            if best.get(i, (0,))[0] < 0.79:
                print(f"{key} {i} {w}: {best.get(i, (0,))[0]:.2f} at best", flush=True)
            if i not in best:
                best[i] = (0, say("zh", w + "！", voice, 1.0, READ.get(i)))
        return {i: x for i, (_, x) in best.items()}

    times = {}
    if (only or voices or redo) and os.path.exists(TS):
        times = json.loads(re.search(r"= (\{.*\});", open(TS).read(), re.S).group(1))
    for lang in ("zh", "en"):
        L = lines[lang]
        for sex, voice in WHO[lang].items():
            key = f"{lang}-{sex}"
            if voices and key not in voices:
                continue
            t = times.setdefault(key, {"at": 0, "words": {}, "moves": {}})
            # ---- everything short, in one file
            if not only or "words" in only or redo:
                kept = f"{KEPT}/{key}.npz"
                clips = dict(np.load(kept)) if redo and os.path.exists(kept) else {}
                wanted = lambda i: not redo or i in redo or i not in clips

                short = {f"c{k + 1}": w for k, w in enumerate(L["counts"])} | {k: w for k, w in L["cues"].items() if k not in LETTERS}
                if lang == "zh":
                    clips |= apart({i: w for i, w in short.items() if wanted(i)}, voice, key, {i: w for i, w in short.items() if not wanted(i)})
                else:
                    # (Kokoro's English voices say one word by itself well: whichever way of it is heard best)
                    frame = [say("en", w, voice, 1.0) for w in ("Here we go.", "One more time.")]
                    for i, w in short.items():
                        if not wanted(i):
                            continue
                        best = None
                        for form, speed in (("{}!", 1.0), ("{}.", 1.0), ("{}!", 0.9), ("{}.", 1.12), ("{}?!", 1.0), ("{}!", 1.12)):
                            whole = say(lang, form.format(w.capitalize()), voice, speed)
                            # (it can let go of its last sound with a little vowel, "punchy", "pushing": then without its
                            # tail; heard twice running, as a lesson has it, where that shows)
                            for tail in (0, 0.05, 0.09, 0.13):
                                x = whole[: len(whole) - int(tail * RATE)].copy()
                                n = int(0.03 * RATE)
                                x[-n:] *= np.linspace(1, 0, n)
                                q = told("en", frame, np.concatenate([x, np.zeros(int(0.1 * RATE), np.float32), x]), f"{w} {w}") - tail * 0.2
                                if len(x) > 0.2 * RATE and (best is None or q > best[0] + 0.01):
                                    best = (q, x)
                                if q > 0.97:
                                    break
                            if best and best[0] > 0.95:
                                break
                        clips[i] = best[1]
                        if best[0] < 0.7:
                            print(f"{key} {i} {w}: {best[0]:.2f} at best", flush=True)
                # (Kokoro's English voices say the letters, in either language)
                for i, w in LETTERS.items():
                    clips[i] = trim(np.asarray(ke.create(w, voice=WHO["en"][sex], speed=1.0, lang="en-us")[0], dtype=np.float32))
                for i, w in L["lines"].items():
                    if not wanted(i):
                        continue
                    clips[i] = say(lang, w, voice, QUICK.get(i, 1.06), lead=0.03)
                    h = hear(lang, clips[i])
                    if alike(lang, w, h) < 0.85:
                        print(f"{key} {i} {w} heard: {h}", flush=True)
                os.makedirs(KEPT, exist_ok=True)
                np.savez(kept, **clips)
                parts, at, t["words"] = [np.zeros(int(0.06 * RATE), np.float32)], 0.06, {}
                for i, x in clips.items():
                    x = level(brisk(x) if i in L["cues"] or re.fullmatch(r"c\d", i) else x)
                    t["words"][i] = [round(at, 3), round(len(x) / RATE, 3)]
                    parts += [x, np.zeros(int(GAP * RATE), np.float32)]
                    at += len(x) / RATE + int(GAP * RATE) / RATE
                mp3(f"{OUT}/{key}.mp3", np.concatenate(parts))
                t["at"] = onset(f"{OUT}/{key}.mp3")
                long = sorted(((v[1], k) for k, v in t["words"].items() if k in L["cues"]), reverse=True)[:4]
                print(f"{key} words: {at:.1f}s, the longest called {long}", flush=True)
            # ---- every move she or he teaches, a file each
            for i, room in lines["who"][sex].items():
                if redo and not only:
                    break
                if only and i not in only and "moves" not in only:
                    continue
                m = L["moves"][i]
                name = level(say(lang, m["name"] + ("。" if lang == "zh" else "."), voice, 1.04))
                for speed in (1.04, 1.12, 1.2, 1.28, 1.36):
                    how = level(say(lang, m["how"] + ("。" if lang == "zh" else "."), voice, speed))
                    long = len(name) / RATE + 0.2 + len(how) / RATE
                    if long <= room:
                        break
                x = np.concatenate([name, np.zeros(int(0.2 * RATE), np.float32), how])
                t["moves"][i] = [round(len(name) / RATE, 3), round(len(x) / RATE, 3)]
                mp3(f"{OUT}/{key}/{i}.mp3", x)
                h = hear(lang, x)
                q = alike(lang, m["name"] + m["how"], h)
                if q < 0.86 or long > room:
                    print(f"{key} {i} {q:.2f}{' TOO LONG %.1f > %.1f' % (long, room) if long > room else ''}\n   meant: {m['name']} | {m['how']}\n   heard: {h}", flush=True)
            print(f"{key} moves: {len(t['moves'])}, {sum(v[1] for v in t['moves'].values()):.0f}s", flush=True)
            with open(TS, "w") as f:
                f.write("/** Made by scripts/voice.py: where the first sound of each voice's file is, where each short line is in it (seconds in, seconds long), and for each move's own file how long its name is, and all of it. */\n")
                f.write("export const VOICE_TIMES: Record<string, { at: number; words: Record<string, number[]>; moves: Record<string, number[]> }> = ")
                f.write(re.sub(r"\[\s*([\d.]+),\s*([\d.]+)\s*\]", r"[\1, \2]", json.dumps(times, ensure_ascii=False, indent=1)) + ";\n")


if __name__ == "__main__":
    main()
