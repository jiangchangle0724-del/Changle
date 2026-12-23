#!/usr/bin/env python3
"""戏精大赏's narrator: makes public/sounds/drama/{zh,en}/*.mp3 and src/data/dramaVoice.ts.

A voice from the wings for whichever screen plays the show: it announces each act, reads what it's about
while the actors look at their cards, breaks the twist, says what everyone has to do next, and hosts the
curtain call. The words are in src/data/dramaVoiceWords.ts and the scenes' own data; this reads them
through scripts/drama_voice_words.ts. Two files a language for what comes round every night (show, gala),
and one a scene, fetched as it's dealt: its opening, a breath of silence, its twist.

Made like 木头人蹦迪's and 流氓十三张's voices, with their helpers: Kokoro (Apache-2.0, a small open speech
model that runs on this computer; LICENSES.md). Set-up and models: see scripts/freeze_voice.py. Then:
  python scripts/drama_voice.py <the models' folder> [--check <SenseVoice's folder>] [--lang zh|en]
      [--only show|gala|<scene> ...] [--try <voice> ...]
Clips are kept in <the models' folder>/drama-cache, so a run only says what's new: after changing a line or
adding a scene, run it again and commit what it wrote. A scene whose words have changed since is announced
without them until then (the game compares fingerprints). `--check` has a recogniser read every clip back.
All of it takes about three hours of one core (`--one-core`, a language each, for two at once: give each its
own copy of the site, then run it once more here to put the table together). Listen to the files too.
"""
import hashlib, json, os, re, subprocess, sys, tempfile

import numpy as np
import soundfile as sf

from freeze_voice import RATE, ff, trim, up

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "public/sounds/drama")
TS = os.path.join(HERE, "src/data/dramaVoice.ts")
# the narrator (deep, unhurried, a little grand) and the newsboy; how fast, and how far shifted, in semitones
NARRATOR = {"zh": ("zm_064", 1.04, 0.0), "en": ("bm_fable", 1.04, 0.0)}
NEWSBOY = {"zh": ("zf_047", 1.05, 3.0), "en": ("am_puck", 1.12, 4.0)}
# close and warm, clear over music, never sudden
CHAIN = "highpass=f=70,equalizer=f=150:t=q:w=0.9:g=2.5,equalizer=f=3000:t=q:w=1.1:g=2.5,acompressor=threshold=-22dB:ratio=3.2:attack=6:release=140:makeup=4,alimiter=limit=0.9"
LEAD, GAP = 0.12, 0.45

# read as a person would: a model says these letter by letter, or not at all
SAY = {
    "zh": [(r"《([^》]*)》", r"\1"), (r"[「」“”]", ""), (r"（", "，"), (r"）", "，"), (r"——", "，"), (r"，+([，。！？；：])", r"\1"), (r"，，+", "，"), (r"E\.T\.", "E T "), (r"KTV", "K T V")],
    "en": [
        (r"\$([\d,]+)\b", r"\1 dollars"), (r"€([\d,]+)\b", r"\1 euros"), (r"(\d+)%", r"\1 percent"), (r"(\d),(\d{3})\b", r"\1\2"),
        (r"\b2:02 p\.m\.", "two oh two p m"), (r"\bE\.T\.", "E T"), (r"\bKTV\b", "K T V"), (r"\bp\.m\.", "p m"), (r"\ba\.m\.", "a m"),
        (r"[“”]", ""), (r"…", "..."), (r"\s*[—–]\s*", ", "), (r"\(", ", "), (r"\)", ", "), (r"\s+,", ","), (r",\s*,", ","), (r",\s*([.!?])", r"\1"),
    ],
}


# What the English voice would get wrong, in its own letters: Chinese names by their syllables, other words by ear.
SYLLABLES = dict(
    ai="aɪ", bai="baɪ", bo="bwɔː", chen="tʃʌn", cheng="tʃʌŋ", chou="tʃəʊ", chu="tʃuː", cui="tsweɪ", dong="dʊŋ", fu="fuː", gu="ɡuː", hong="hʊŋ", hu="huː",
    huan="hwɑːn", huang="hwɑːŋ", jia="dʒiɑː", jun="dʒʊn", li="liː", lin="lɪn", ling="lɪŋ", liu="ljəʊ", long="lʊŋ", lu="luː", luo="lwɔː", ma="mɑː", mei="meɪ",
    pei="peɪ", piao="pjaʊ", pin="pɪn", ping="pɪŋ", qi="tʃiː", qing="tʃɪŋ", qiong="tʃʊŋ", qiu="tʃəʊ", ran="ɹɑːn", ru="ɹuː", seng="sʌŋ", shan="ʃɑːn", sheng="ʃʌŋ",
    shi="ʃɜː", shu="ʃuː", su="suː", tang="tɑːŋ", tian="tjɛn", tong="tʊŋ", wen="wʌn", xia="ʃjɑː", xian="ʃjɛn", xiao="ʃaʊ", xu="ʃuː", xue="ʃwɛ", ya="jɑː", yao="jaʊ",
    yi="jiː", yin="jɪn", you="jəʊ", yu="juː", yun="jʊn", ze="zʌ", zhang="dʒɑːŋ", zhen="dʒʌn", zi="zɜː",
)
NAMES = (
    "Zhang|Zi-xia|Liu Piao-piao|Yin Tian-chou|Tong|Tang Seng|Bai Su-zhen|Xiao-qing|Xu Xian|Li Yun-long|Tang Bo-hu|Zhen Huan|Xue|Fu Wen-pei|Wen-pei|Yi-ping|Shu-huan|Qiong Yao|Liu Qi|"
    "Wen Shi-chu|Ai Li|Lin Pin-ru|Pin-ru|Hong Shi-xian|Huang Xiao-xian|Lu Ran|Xia Luo|Qiu-ya|Ma Dong-mei|Luo Zi-jun|Zi-jun|Chen Jun-sheng|Jun-sheng|Ling Ling|Gu Jia|Lin You-you|"
    "Xu Huan-shan|Yu Ze-cheng|Cui-ping"
).split("|")
SOUNDS = {
    "sangeet": "səŋɡˈiːt", "mithai": "mɪtˈaɪ", "Noche Buena": "nˌɒtʃeɪ bwˈɛnə", "leche flan": "lˌɛtʃeɪ flˈan", "balikbayan": "bˌalɪkbˈaɪən", "omiyage": "ˌəʊmɪjˈɑːɡeɪ",
    "Nowruz": "nəʊɹˈuːz", "Chuseok": "tʃˈuːsʌk", "jeon": "dʒˈʌn", "hoesik": "hwˈeɪʃɪk", "Nonna": "nˈɒnə", "Mo-wan": "mˌəʊwˈɑːn", "Su Li-zhen": "sˈuː lˌiːdʒˈɛn",
}
for name in NAMES:
    said = [[SYLLABLES[x.lower()] for x in w.split("-")] for w in name.split(" ")]
    # (a word's last syllable is the strong one; the mark goes before the vowel)
    SOUNDS[name.replace("-", "")] = " ".join("".join(re.sub(r"[aɑɒɔəɜɛeɪiʊuʌ]", lambda m: ("ˈ" if i == len(w) - 1 else "ˌ") + m.group(0), x, count=1) for i, x in enumerate(w)) for w in said)
SOUNDS.update({f(k): v for k, v in list(SOUNDS.items()) for f in (str.capitalize, str.title) if k.islower()})
ODD = re.compile(r"\b(?:%s)\b" % "|".join(sorted(map(re.escape, SOUNDS), key=len, reverse=True)))


def by_ear(words, phonemize):
    """A sentence in the voice's letters, when there's a word in it that it doesn't know; else None."""
    odd = ODD.findall(words)
    if not odd:
        return None
    # each gets a stand-in the voice spells one way only, and then its own sounds
    x = phonemize(ODD.sub("Zibzab", words))
    parts = x.split("zˈɪbzab")
    assert len(parts) == len(odd) + 1, (words, x)
    return "".join(a + b for a, b in zip(parts, [SOUNDS[w] for w in odd] + [""]))


def spoken(lang, words):
    for a, b in SAY[lang]:
        words = re.sub(a, b, words)
    return words.strip()


def sentences(lang, words):
    """One breath each, and how long to wait after it."""
    parts = re.findall(r"[^。！？]+[。！？]*" if lang == "zh" else r".+?(?:[.!?]+(?=\s|$)|$)", words)
    out = []
    for p in (x.strip() for x in parts):
        if not re.search(r"\w", p):
            continue
        # (Mr. and St. don't end a sentence)
        if out and lang == "en" and re.search(r"\b(?:Mr|Mrs|Ms|Dr|St|No|vs)\.$", out[-1]):
            out[-1] += " " + p
        else:
            out.append(p)
    return out


def main():
    args = sys.argv[1:]
    models = os.path.abspath(args[0])

    def after(flag):
        if flag not in args:
            return []
        rest = args[args.index(flag) + 1 :]
        return rest[: next((i for i, x in enumerate(rest) if x.startswith("--")), len(rest))]

    only, langs, tries = after("--only"), after("--lang") or ["zh", "en"], after("--try")
    from functools import cache as once

    # (each language's model only when there's something new to say in it: they are big)
    @once
    def model(lang):
        import onnxruntime as rt
        from kokoro_onnx import Kokoro

        o = rt.SessionOptions()
        o.enable_cpu_mem_arena = False
        if "--one-core" in args:
            o.intra_op_num_threads = 1
        file, voices, vocab = ("kokoro-v1.1-zh.onnx", "voices-v1.1-zh.bin", f"{models}/config-zh.json") if lang == "zh" else ("kokoro-v1.0.onnx", "voices-v1.0.bin", None)
        return Kokoro.from_session(rt.InferenceSession(f"{models}/{file}", o, providers=["CPUExecutionProvider"]), f"{models}/{voices}", vocab_config=vocab)

    @once
    def english():
        from kokoro_onnx.tokenizer import Tokenizer

        return Tokenizer()

    @once
    def g2p():
        from misaki import zh

        return zh.ZHG2P(version="1.1", en_callable=lambda w: english().phonemize(w, "en-us"))

    cache = os.path.join(models, "drama-cache")
    os.makedirs(cache, exist_ok=True)

    def breath(lang, words, voice, speed):
        """One sentence, said."""
        accent = "en-gb" if voice.startswith("b") else "en-us"
        ear = by_ear(words, lambda w: english().phonemize(w, accent)) if lang == "en" else None
        key = hashlib.sha1(json.dumps([lang, words, voice, speed] + ([ear] if ear else [])).encode()).hexdigest()[:20]
        path = os.path.join(cache, f"{key}.npy")
        if os.path.exists(path):
            return np.load(path)
        if lang == "zh":
            x, _ = model("zh").create(g2p()(words)[0], voice=voice, speed=speed, is_phonemes=True)
        else:
            x, _ = model("en").create(ear or words, voice=voice, speed=speed, lang=accent, is_phonemes=bool(ear))
        x = trim(np.asarray(x, dtype=np.float32))
        np.save(path, x)
        return x

    def clip(lang, words, who=None, title=False):
        """A line or a paragraph, at the narrator's pace, as loud as every other."""
        voice, speed, semis = who or NARRATOR[lang]
        parts = []
        for i, s in enumerate(sentences(lang, spoken(lang, words))):
            head = title and i == 0
            x = breath(lang, s, voice, round(speed * (0.92 if head else 1.0), 3))
            if parts:
                parts.append(np.zeros(int((0.5 if title and i == 1 else 0.26) * RATE), np.float32))
            parts.append(x)
        x = np.concatenate(parts)
        if semis:
            x = up(x, semis)
        x = trim(ff(x, CHAIN))
        on = x[np.abs(x) > 0.02]
        x = np.clip(x * min(0.17 / np.sqrt((on**2).mean()), 0.93 / np.abs(x).max()), -0.95, 0.95)
        n = int(0.03 * RATE)
        x[:n] *= np.linspace(0, 1, n)
        x[-n:] *= np.linspace(1, 0, n)
        return x

    hear = None
    if "--check" in args:
        import difflib

        import sherpa_onnx
        from pypinyin import lazy_pinyin

        d = after("--check")[0]
        rec = sherpa_onnx.OfflineRecognizer.from_sense_voice(model=f"{d}/model.int8.onnx", tokens=f"{d}/tokens.txt", num_threads=2, use_itn=False)

        def sounds(lang, words):
            if lang == "zh":
                import cn2an

                return lazy_pinyin("".join(c for c in cn2an.transform(words, "an2cn") if "\u4e00" <= c <= "\u9fff"))
            return re.findall(r"[a-z]+", words.lower().replace("’", "").replace("'", ""))

        def hear(lang, words, x):
            """How much of it came back wrong, and what the recogniser heard."""
            s = rec.create_stream()
            s.accept_waveform(RATE, np.concatenate([np.zeros(6000, np.float32), x, np.zeros(6000, np.float32)]))
            rec.decode_stream(s)
            a, b = sounds(lang, spoken(lang, words)), sounds(lang, s.result.text)
            same = sum(m.size for m in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks())
            return 1 - same / max(1, len(a)), s.result.text

    book = json.loads(subprocess.run(["npx", "tsx", "scripts/drama_voice_words.ts"], cwd=HERE, check=True, capture_output=True, text=True).stdout)

    if tries:
        # one scene in each voice, to choose by ear
        for lang in langs:
            s = book["scenes"][2]
            for v in tries:
                x = clip(lang, s["open"][lang], (v, NARRATOR[lang][1], 0.0), True)
                p = os.path.join(models, f"try-{lang}-{v}.wav")
                sf.write(p, x, RATE)
                print(p, f"{len(x) / RATE:.1f}s", hear(lang, s["open"][lang], x)[0] if hear else "")
        return

    # what's there already, for a run that does only some of it
    table = {"zh": {"show": {}, "gala": {}, "scenes": {}}, "en": {"show": {}, "gala": {}, "scenes": {}}}
    if os.path.exists(TS):
        m = re.search(r"/\* data \*/ (\{.*\}) /\* end \*/", open(TS, encoding="utf-8").read(), re.S)
        if m:
            table = json.loads(m.group(1))

    def write(lang, name, clips, rate):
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
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "libmp3lame", "-b:a", rate, "-ac", "1", "-ar", str(RATE), os.path.join(OUT, lang, f"{name}.mp3")], check=True)
        return where

    wrong = []

    def said(lang, name, words, x):
        if not hear:
            return ""
        e, text = hear(lang, words, x)
        if e > 0.08:
            wrong.append((round(e, 2), lang, name, spoken(lang, words), text))
        return f"  {e:.2f}"

    for lang in langs:
        for part in ("show", "gala"):
            if only and part not in only:
                continue
            keys = list(book[part])
            clips = [clip(lang, book[part][k][lang], NEWSBOY[lang] if k == "extra" else None) for k in keys]
            for k, x in zip(keys, clips):
                print(f"{lang} {part} {k:16} {len(x) / RATE:5.2f}s{said(lang, k, book[part][k][lang], x)}  {book[part][k][lang]}", flush=True)
            table[lang][part] = dict(zip(keys, write(lang, part, clips, "32k")))
        scenes = [s for s in book["scenes"] if not only or s["id"] in only]
        for i, s in enumerate(scenes):
            clips = [clip(lang, s["open"][lang], None, True)] + ([clip(lang, s["twist"][lang])] if s["twist"] else [])
            where = write(lang, s["id"], clips, "32k")
            marks = "".join(said(lang, f"{s['id']} {k}", s[k][lang], x) for k, x in zip(("open", "twist"), clips))
            table[lang]["scenes"][s["id"]] = [s["open"]["stamp"][lang], where[0][1]] + ([s["twist"]["stamp"][lang], *where[1]] if s["twist"] else [])
            print(f"{lang} {i + 1}/{len(scenes)} {s['id']}  {' + '.join(f'{len(x) / RATE:.1f}s' for x in clips)}{marks}", flush=True)
        gone = set(table[lang]["scenes"]) - {s["id"] for s in book["scenes"]}
        for g in gone:
            del table[lang]["scenes"][g]

    with open(TS, "w", encoding="utf-8") as f:
        f.write(
            "/**\n * Made by scripts/drama_voice.py: where each of the narrator's lines is in its file, seconds in and seconds\n"
            " * long. A scene's: its opening's fingerprint and length (it starts the file), then its twist's fingerprint,\n"
            " * start and length. Only the screen that plays the show loads this.\n */\n"
            "type Lines = Record<string, [number, number]>;\n"
            f"/** Where a scene's opening starts in its file. */\nexport const LEAD = {LEAD};\n"
            "export const VOICE: Record<\"zh\" | \"en\", { show: Lines; gala: Lines; scenes: Record<string, (string | number)[]> }> = /* data */ "
        )
        rows = []
        for lang, t in table.items():
            inner = ",\n".join(f"  {json.dumps(k)}: {{\n" + ",\n".join(f"   {json.dumps(a)}: {json.dumps(b)}" for a, b in v.items()) + "\n  }" for k, v in t.items())
            rows.append(f" {json.dumps(lang)}: {{\n{inner}\n }}")
        f.write("{\n" + ",\n".join(rows) + "\n} /* end */;\n")
    if hear:
        print(f"\n{len(wrong)} to listen to")
        for e, lang, name, words, text in sorted(wrong, reverse=True):
            print(f"{e:.2f} {lang} {name}\n   said  {words}\n   heard {text}")


if __name__ == "__main__":
    main()
