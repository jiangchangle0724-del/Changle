#!/usr/bin/env python3
"""戏精大赏's narrator: makes public/sounds/drama/{zh,en}/*.mp3, src/data/dramaVoice.ts and dramaTwistTimes.ts
from its recordings.

A voice from the wings for whichever screen plays the show: it announces each act, reads what it's about
while the actors look at their cards, breaks the twist, reads a famous scene's steps, says what everyone has
to do next, and hosts the curtain call. The words are in src/data/dramaVoiceWords.ts and the scenes' own
data (scripts/drama_voice_words.ts puts them together). Two files a language for what comes round every night
(show, gala), one for 不 NG 挑战's director (ng), and one a scene, fetched as it's dealt: its opening, a breath of silence, its twist or its steps.

The voices are MiniMax's (Steve chose them by ear on 2026-12-22: 「中 5 英 3」). To record what's new or
changed, run the "drama voices" workflow (scripts/drama_voices.ts; it costs Steve's MiniMax balance, a cent or
two a scene, so ask him), download its artifact, and give that folder (zh/ and en/ in it) to this:
  python3 scripts/drama_voice.py <the recordings> [--check <SenseVoice's folder>] [--lang zh|en]
Only the files with a recording for every one of their lines are made again; the rest stay as they are. Needs
numpy, soundfile and ffmpeg. `--check` has a recogniser read every line back (pip install sherpa-onnx pypinyin
cn2an; sherpa-onnx-sense-voice-zh-en-ja-ko-yue from k2-fsa/sherpa-onnx's releases). Listen to the files too.
"""
import json, os, re, subprocess, sys, tempfile

import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "public/sounds/drama")
TS = os.path.join(HERE, "src/data/dramaVoice.ts")
TWISTS = os.path.join(HERE, "src/data/dramaTwistTimes.ts")
RATE = 32000
# clear over music on a television, never sudden
CHAIN = "highpass=f=65,equalizer=f=3200:t=q:w=1.2:g=1.5,acompressor=threshold=-21dB:ratio=2.4:attack=8:release=170:makeup=3,alimiter=limit=0.9"
LEAD, GAP = 0.12, 0.45


def load(path):
    """A recording as it came, the silence off both ends."""
    with tempfile.TemporaryDirectory() as d:
        wav = os.path.join(d, "a.wav")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-af", CHAIN, "-ar", str(RATE), "-ac", "1", wav], check=True)
        x = sf.read(wav)[0].astype(np.float32)
    # (by its loudness over 20 ms, so a click at the end doesn't count as the end)
    n = int(0.02 * RATE)
    loud = np.sqrt(np.convolve(x**2, np.ones(n) / n, "same"))
    on = np.where(loud > 0.018 * loud.max() + 0.0012)[0]
    x = x[max(0, on[0] - int(0.03 * RATE)) : on[-1] + int(0.09 * RATE)]
    said = x[np.abs(x) > 0.02]
    x = np.clip(x * min(0.165 / np.sqrt((said**2).mean()), 0.93 / np.abs(x).max()), -0.95, 0.95)
    k = int(0.02 * RATE)
    x[:k] *= np.linspace(0, 1, k)
    x[-k:] *= np.linspace(1, 0, k)
    return x


def ear(folder):
    """How much of a line came back wrong when a recogniser listened to it, and what it heard."""
    import difflib

    import cn2an
    import sherpa_onnx
    from pypinyin import lazy_pinyin

    rec = sherpa_onnx.OfflineRecognizer.from_sense_voice(model=f"{folder}/model.int8.onnx", tokens=f"{folder}/tokens.txt", num_threads=2, use_itn=False)

    def sounds(lang, words):
        words = re.sub(r"<#[\d.]+#>", " ", words)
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
    args = sys.argv[1:]
    raw = os.path.abspath(args[0])
    after = lambda flag: args[args.index(flag) + 1] if flag in args else None  # noqa: E731
    langs = [after("--lang")] if after("--lang") else ["zh", "en"]
    hear = ear(os.path.abspath(after("--check"))) if "--check" in args else None
    book = json.loads(subprocess.run(["npx", "tsx", "scripts/drama_voice_words.ts"], cwd=HERE, check=True, capture_output=True, text=True).stdout)

    table = {k: {"show": {}, "gala": {}, "ng": {}, "scenes": {}} for k in ("zh", "en")}
    if os.path.exists(TS):
        m = re.search(r"/\* data \*/ (\{.*\}) /\* end \*/", open(TS, encoding="utf-8").read(), re.S)
        if m:
            table = json.loads(m.group(1))

    def write(lang, name, clips):
        """One file of several clips with silence between; where each is in it, seconds in and seconds long."""
        parts, at, where = [np.zeros(int(LEAD * RATE), np.float32)], LEAD, []
        for x in clips:
            where.append([round(at, 2), round(len(x) / RATE, 2)])
            parts += [x, np.zeros(int(GAP * RATE), np.float32)]
            at += len(x) / RATE + GAP
        with tempfile.TemporaryDirectory() as d:
            wav = os.path.join(d, "a.wav")
            sf.write(wav, np.concatenate(parts), RATE)
            os.makedirs(os.path.join(OUT, lang), exist_ok=True)
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "libmp3lame", "-b:a", "48k", "-ac", "1", "-ar", str(RATE), os.path.join(OUT, lang, f"{name}.mp3")], check=True)
        return where

    def find(lang, clip):
        return next((p for e in ("mp3", "wav") if os.path.exists(p := os.path.join(raw, lang, f"{clip}.{e}"))), None)

    wrong, made = [], 0
    for lang in langs:
        for f in book:
            paths = [find(lang, l["clip"]) for l in f["lines"]]
            if not all(paths):
                continue
            clips = [load(p) for p in paths]
            where = write(lang, f["file"], clips)
            made += 1
            for l, x in zip(f["lines"], clips):
                e, text = hear(lang, l["said"][lang], x) if hear else (0, "")
                pace = len(re.findall(r"[\u4e00-\u9fff]" if lang == "zh" else r"[A-Za-z]", l["said"][lang])) / (len(x) / RATE)
                # (a line that came out much too fast or slow was cut short, or has something added)
                if e > 0.1 or not (2.4 < pace < 7.5 if lang == "zh" else 6 < pace < 21):
                    wrong.append((round(e, 2), lang, l["clip"], round(pace, 1), l["said"][lang], text))
            if f["part"] == "scenes":
                table[lang]["scenes"][f["file"]] = [f["lines"][0]["stamp"][lang], where[0][1]] + [y for l, w in zip(f["lines"][1:], where[1:]) for y in (l["stamp"][lang], *w)]
            else:
                table[lang][f["part"]] = {l["key"]: w for l, w in zip(f["lines"], where)}
            print(f"{lang} {f['file']}  {' + '.join(f'{len(x) / RATE:.1f}s' for x in clips)}", flush=True)
        names = {f["file"] for f in book}
        for g in set(table[lang]["scenes"]) - names:
            del table[lang]["scenes"][g]
            old = os.path.join(OUT, lang, f"{g}.mp3")
            if os.path.exists(old):
                os.remove(old)

    with open(TS, "w", encoding="utf-8") as out:
        out.write(
            "/**\n * Made by scripts/drama_voice.py: where each of the narrator's lines is in its file, seconds in and seconds\n"
            " * long. A scene's: its opening's fingerprint and length (it starts the file), then the fingerprint, start and\n"
            " * length of its twist, or of each of a famous scene's steps. Only the screen that plays the show loads this.\n */\n"
            "type Lines = Record<string, [number, number]>;\n"
            f"/** Where a scene's opening starts in its file. */\nexport const LEAD = {LEAD};\n"
            "export const VOICE: Record<\"zh\" | \"en\", { show: Lines; gala: Lines; ng: Lines; scenes: Record<string, (string | number)[]> }> = /* data */ "
        )
        rows = []
        for lang, t in table.items():
            inner = ",\n".join(f"  {json.dumps(k)}: {{\n" + ",\n".join(f"   {json.dumps(a)}: {json.dumps(b)}" for a, b in v.items()) + "\n  }" for k, v in t.items())
            rows.append(f" {json.dumps(lang)}: {{\n{inner}\n }}")
        out.write("{\n" + ",\n".join(rows) + "\n} /* end */;\n")
    # how long the twist has the stage: until it has been said in whichever language takes longer
    label = max(t["show"].get("twist", [0, 1.3])[1] for t in table.values())
    longest = {}
    for t in table.values():
        for k, row in t["scenes"].items():
            if not k.startswith("classic-") and len(row) == 5:
                longest[k] = max(longest.get(k, 0), row[4])
    with open(TWISTS, "w", encoding="utf-8") as out:
        out.write(
            "/**\n * Made by scripts/drama_voice.py: how long the narrator takes over each scene's twist, seconds, with 「剧情反转！」 before\n"
            " * it, in whichever language takes longer. The table's rules hold the stage for it (engine/games/drama.ts).\n */\n"
            "export const TWIST_S: Readonly<Record<string, number>> = {\n"
            + "".join(f'  "{k}": {round(label + 0.38 + v, 1)},\n' for k, v in longest.items())
            + "};\n"
        )
    print(f"\n{made} files made")
    if hear:
        print(f"{len(wrong)} to listen to")
        for e, lang, name, pace, words, text in sorted(wrong, reverse=True):
            print(f"{e:.2f} {lang} {name} ({pace} a second)\n   said  {words}\n   heard {text}")


if __name__ == "__main__":
    main()
