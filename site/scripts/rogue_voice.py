#!/usr/bin/env python3
"""流氓十三张's host: makes public/sounds/rogue/host-{zh,en}[-pay|-house|-cup|-cam|-wc|-turn|-line].mp3 and src/games/rogueHostLines.ts.

He (a 团子, by the sound of him) calls every card as it lands, so nobody has to lean over the phone to
read it, and referees the rounds. Three files a language, fetched only when a table needs them: the
thirteen cards as they come (and the calls), the same for a table with its own penalty (`pay`: nobody is
told to drink), and the other ways of playing a rank (`house`); the king's cup (`cup`) has one of its own,
and so have what the camera saw (`cam`), the fight for the bathroom pass (`wc`), whoever came before and comes next (`turn`) and counting off for seats (`line`).

Made the way scripts/freeze_voice.py makes 木头人蹦迪's voice, with its helpers: Kokoro (Apache-2.0, a
small open speech model that runs on this computer; LICENSES.md). Set-up and models: see there. Then:
  python scripts/rogue_voice.py <the models' folder> [--check <SenseVoice's folder>] [--try <voice>] [--only <part>]
Only needed to change a line. Listen to the files too.
"""
import os, subprocess, sys, tempfile

import numpy as np
import soundfile as sf

from freeze_voice import RATE, ff, trim, up

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "public/sounds/rogue")
TS = os.path.join(HERE, "src/games/rogueHostLines.ts")
GAP = 0.2

# line: words (and how fast, when it isn't the usual). A card's line has its rule's id (data/rogue13.ts).
# A line that never mentions drinking is said at every table; the others have a second wording in `pay`.
LINES = {
    "zh": {
        "base": {
            "point": "指定！你说谁喝，谁就喝！",
            "buddy": "陪酒的来了！谁喝，你都陪着！",
            "gardens": "逛三园！一人说一样，卡住就喝！",
            "grab": "抢数字！手准备好！",
            "camera": "照相机！收好，随时喊定格！",
            "nose": "摸鼻子！收好，随时可以喊！",
            "sevens": "逢七过！碰到七，就说过！",
            "wc": "厕所票！只有你能去！",
            "me": "自己抽的牌，自己喝！",
            "trouble": "神经病！谁接你的话，谁喝！",
            "left": "你左边的，喝一口！",
            "right": "你右边的，喝一口！",
            "king": "国王驾到！干了它！",
            # a card the table wrote itself
            "own": "你们自己定的规矩，看牌！",
            # the calls
            "go": ("快抢！", 0.96),
            "early": ("抢跑了，不算！", 1.08),
            "last": "最后一个，就是你！",
            "time": ("时间到了！", 1.0),
            "wrong": ("哎呀，说错了！", 1.1),
            "slow": ("哎呀，太慢了！", 1.1),
            "again": ("哎，这个说过了！", 1.06),
            "noses": ("快，摸鼻子！", 1.12),
            "freeze": ("不许动！要拍了！", 1.08),
            "out": "打完一副！看看谁是酒王！",
            "fresh": "新的一副，来！",
            "open": "流氓十三张，开桌！",
        },
        "pay": {
            "point": "指定！你说罚谁，就罚谁！",
            "buddy": "陪罚的来了！谁受罚，你都陪着！",
            "gardens": "逛三园！一人说一样，卡住就罚！",
            "me": "自己抽的牌，自己受罚！",
            "trouble": "神经病！谁接你的话，就罚谁！",
            "left": ("你左边的，受罚！", 1.04),
            "right": ("你右边的，受罚！", 1.04),
            "king": "国王驾到！自己受罚！",
            "out": "打完一副！看看谁最倒霉！",
            "waterfall": "瀑布！全场一起受罚！",
            "you": "点名！点到谁，就罚谁！",
            "rhyme": "押韵！接不上的，受罚！",
            "floor": "摸地！最慢的，受罚！",
            "heaven": "举手！最慢的，受罚！",
            "truth": "真心话！不敢答，就受罚！",
            "sides": "左边右边，都受罚！",
            "question": "问题大师！谁回答你，就罚谁！",
            "categories": "分类题！你来出，卡住就罚！",
            "round": "国王请客！全场受罚！",
        },
        "house": {
            "waterfall": "瀑布！全场一起喝！",
            "you": "点名！点到谁，谁喝！",
            "rhyme": "押韵！接不上的，喝一口！",
            "floor": "摸地！最慢的，喝！",
            "heaven": "举手！最慢的，喝！",
            "truth": "真心话！不敢答，就喝！",
            "sides": "左边右边，都喝！",
            "question": "问题大师！谁回答你，谁喝！",
            "rulemaker": "定规矩！你说了算！",
            "categories": "分类题！你来出，卡住就喝！",
            "round": "国王请客！全场干杯！",
        },
        # 国王杯: a king that pours, the deck's last one; and both for a penalty of the table's own
        "cup": {
            "cup": "国王杯！往杯子里倒酒！",
            "cupLast": "最后一个国王！整杯，全喝掉！",
            "cupPay": "国王杯！先不罚，存进杯子里！",
            "cupLastPay": "最后一个国王！攒的罚，全归你！",
        },
        # 照相机: what the camera saw while they held still
        "cam": {
            "caught": ("抓到了！别想赖！", 1.12),
            "both": ("抓到了，两个！别想赖！", 1.1),
            "steady": ("可以啊，没人动！", 1.12),
        },
        # 抢票: the 8 whose pass can be snatched, somebody after it, and who has it in the end (nobody drinks in these)
        "wc": {
            "snatch": "厕所票！拿稳了，小心被抢！",
            "duel": ("抢票！手放好！", 1.14),
            "stolen": ("抢到了！票换人了！", 1.12),
            "kept": ("没抢到！票还在！", 1.12),
        },
        # 上家, 下家: the jack, the queen and the two of them together (Jan 1: left and right only held for people in a ring)
        "turn": {
            "before": "上家，喝一口！",
            "after": "下家，喝一口！",
            "both": "上家下家，都喝！",
            "beforePay": ("上家，受罚！", 1.06),
            "afterPay": ("下家，受罚！", 1.06),
            "bothPay": "上家下家，都受罚！",
        },
        # 报数: a table counting off for its seats, in the lobby and in any game (so not a word about cards)
        "line": {
            "line": "报数！往右，一个一个来！",
            "seated": "都坐好了！开玩！",
            **{f"n{i + 1}": (f"{w}号！", 1.16) for i, w in enumerate("一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四 十五 十六 十七 十八 十九 二十".split())},
        },
    },
    "en": {
        "base": {
            "point": "Point! You pick who drinks!",
            "buddy": "Drinking buddy! They drink, you drink!",
            "gardens": "Three gardens! Name one, or drink!",
            "grab": "Grab the number! Hands ready!",
            "camera": "Camera! Keep it, and shout freeze!",
            "nose": "Nose! Keep it, and call it any time!",
            "sevens": "Sevens! Hit a seven? Say pass!",
            "wc": "Bathroom pass! Only you may go!",
            "me": "You drew it, you drink it!",
            "trouble": "Troublemaker! Whoever answers you drinks!",
            "left": "On the left! Drink!",
            "right": "On the right! Drink!",
            "king": "All hail the king! Finish it!",
            "own": "Your own house rule! Read the card!",
            "go": ("Go, go, go!", 1.02),
            "early": "Too soon!",
            "last": "Last one! That's you!",
            "time": "Time's up!",
            "wrong": "Wrong!",
            "slow": "Too slow!",
            "again": "Already said!",
            "noses": "Touch your nose!",
            "freeze": "Freeze! Nobody move!",
            "out": "That's the deck! Who's the king?",
            "fresh": "Fresh deck! Let's go!",
            "open": "Rogue Thirteen! Let's play!",
        },
        "pay": {
            "point": "Point! You pick who pays!",
            "buddy": "Buddy! They pay, you pay!",
            "gardens": "Three gardens! Name one, or pay!",
            "me": "You drew it, you pay for it!",
            "trouble": "Troublemaker! Whoever answers you pays!",
            "left": "On the left! Pay up!",
            "right": "On the right! Pay up!",
            "king": "All hail the king! You pay!",
            "waterfall": "Waterfall! Everybody pays!",
            "you": "Point! Whoever you point at pays!",
            "rhyme": "Rhyme time! Miss it, and you pay!",
            "floor": "Touch the floor! Last one pays!",
            "heaven": "Hands up! Last one pays!",
            "truth": "Truth! Dodge it, and you pay!",
            "sides": "Left and right! Both of you pay!",
            "question": "Question master! Answer, and you pay!",
            "categories": "Categories! Get stuck, and you pay!",
            "round": "The king's round! Everybody pays!",
        },
        "house": {
            "waterfall": "Waterfall! Everybody drinks!",
            "you": "Point! Whoever you point at drinks!",
            "rhyme": "Rhyme time! Miss it, and drink!",
            "floor": "Touch the floor! Last one drinks!",
            "heaven": "Hands up! Last one drinks!",
            "truth": "Truth! Dodge it, and drink!",
            "sides": "Left and right! Both of you drink!",
            "question": "Question master! Answer, and you drink!",
            "rulemaker": "Rule maker! What you say, goes!",
            "categories": "Categories! Get stuck, and drink!",
            "round": "The king's buying! Everybody drinks!",
        },
        "cup": {
            "cup": "King's cup! Pour your drink in!",
            "cupLast": "Last king! Drink the whole cup!",
            "cupPay": "King's cup! Save one up!",
            "cupLastPay": "Last king! They're all yours!",
        },
        "cam": {
            "caught": "Gotcha! You moved!",
            "both": "Gotcha! Both of you!",
            "steady": "Wow! Nobody moved!",
        },
        "wc": {
            "snatch": "Bathroom pass! Hold on tight, they'll grab it!",
            "duel": "Pass fight! Hands ready!",
            "stolen": "Snatched! It's yours now!",
            "kept": "Nice try! It stays right here!",
        },
        "turn": {
            "before": "Whoever went before you! Drink!",
            "after": "Whoever's next! Drink!",
            "both": "Before and after! You both drink!",
            "beforePay": "Whoever went before you! Pay up!",
            "afterPay": "Whoever's next! Pay up!",
            "bothPay": "Before and after! You both pay!",
        },
        "line": {
            "line": "Count off! To the right, one by one!",
            "seated": "All seated! Let's play!",
            **{f"n{i + 1}": (f"Number {w.lower()}!", 1.16) for i, w in enumerate("One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen Twenty".split())},
        },
    },
}
# files whose words have changed since they went live: a phone keeps what it has, so they get a new name
NEWER = {("zh", "line"): "line2"}
# who says it: voice, semitones up, the usual speed; and the crowd for "go" (voice, semitones up, seconds late)
HOST = {"zh": ("zf_038", 1.0, 1.16), "en": ("af_bella", 1.8, 1.1)}
CROWD = {
    "zh": [("zf_038", 2.0, 0.0), ("zf_001", 4.2, 0.018), ("zm_020", 4.0, 0.010), ("zm_056", 1.0, 0.024)],
    "en": [("af_bella", 2.6, 0.0), ("af_nicole", 5.0, 0.02), ("am_puck", 4.2, 0.012), ("am_michael", 1.0, 0.03)],
}


def kept():
    """what the page's own list says now: a run that makes one part (--only) leaves the others as they are"""
    import re

    out = {}
    for lang, body in re.findall(r"^  (zh|en): \{\n(.*?)^  \},$", open(TS).read(), re.M | re.S):
        out[lang] = {
            part: (file, {k: (float(a), float(n)) for k, a, n in re.findall(r"(\w+): \[([\d.]+), ([\d.]+)\]", lines)})
            for part, file, lines in re.findall(r'^    (\w+): \{\n      file: "([^"]+)",\n      lines: \{\n(.*?)^      \},$', body, re.M | re.S)
        }
    return out


def main():
    models = os.path.abspath(sys.argv[1])
    from kokoro_onnx import Kokoro
    from misaki import zh

    arg = lambda flag: sys.argv[sys.argv.index(flag) + 1] if flag in sys.argv else None
    langs = [arg("--lang")] if arg("--lang") else list(LINES)
    only = arg("--only")
    g2p = zh.ZHG2P(version="1.1")
    engine = {}

    def speak(lang, words, voice, speed):
        if lang not in engine:
            engine[lang] = (
                Kokoro(f"{models}/kokoro-v1.1-zh.onnx", f"{models}/voices-v1.1-zh.bin", vocab_config=f"{models}/config-zh.json")
                if lang == "zh"
                else Kokoro(f"{models}/kokoro-v1.0.onnx", f"{models}/voices-v1.0.bin")
            )
        if lang == "zh":
            x, _ = engine[lang].create(g2p(words)[0], voice=voice, speed=speed, is_phonemes=True)
        else:
            x, _ = engine[lang].create(words, voice=voice, speed=speed, lang="en-us")
        return trim(np.asarray(x, dtype=np.float32))

    def tight(x, most=0.13):
        """Shorten the breaths inside a line: a host doesn't pause for a comma."""
        quiet = np.convolve(np.abs(x), np.ones(240) / 240, "same") < 0.02 * np.abs(x).max()
        out, i = [], 0
        while i < len(x):
            j = i
            while j < len(x) and quiet[j] == quiet[i]:
                j += 1
            part = x[i:j]
            if quiet[i] and len(part) > most * RATE:
                k = int(most * RATE / 2)
                part = np.concatenate([part[:k], part[-k:]])
            out.append(part)
            i = j
        return np.concatenate(out)

    check = None
    if arg("--check"):
        import sherpa_onnx

        d = arg("--check")
        rec = sherpa_onnx.OfflineRecognizer.from_sense_voice(model=f"{d}/model.int8.onnx", tokens=f"{d}/tokens.txt", num_threads=2)

        def check(x):
            s = rec.create_stream()
            s.accept_waveform(RATE, np.concatenate([np.zeros(6000, np.float32), x, np.zeros(6000, np.float32)]))
            rec.decode_stream(s)
            return f"{s.result.text} {s.result.emotion}"

    os.makedirs(OUT, exist_ok=True)
    table = kept() if only else {}
    for lang in langs:
        voice, semis, usual = HOST[lang]
        voice = arg("--try") or voice
        table.setdefault(lang, {})
        for part, lines in LINES[lang].items():
            if only and part not in only.split(","):
                continue
            parts, at, where = [np.zeros(int(0.1 * RATE), np.float32)], 0.1, {}
            for key, line in lines.items():
                words, speed = line if isinstance(line, tuple) else (line, usual)
                if key == "go":
                    takes = [(up(speak(lang, words, v, speed), s), late) for v, s, late in CROWD[lang]]
                    x = np.zeros(max(len(t) + int(late * RATE) for t, late in takes), np.float32)
                    for i, (t, late) in enumerate(takes):
                        k = int(late * RATE)
                        x[k : k + len(t)] += t / np.abs(t).max() * (0.9 if i == 0 else 0.5)
                else:
                    x = up(tight(speak(lang, words, voice, speed)), semis)
                # close and clear over a loud table, all as loud as each other
                x = ff(x, "highpass=f=140,equalizer=f=3200:t=q:w=1.1:g=3,acompressor=threshold=-20dB:ratio=4:attack=4:release=90:makeup=4,alimiter=limit=0.9")
                x = trim(x)
                loud = np.sqrt((x**2).mean())
                x = np.clip(x * min(0.19 / loud, 0.93 / np.abs(x).max()), -0.95, 0.95)
                x[-int(0.02 * RATE) :] *= np.linspace(1, 0, int(0.02 * RATE))
                long = len(x) / RATE
                where[key] = (round(at, 3), round(long, 3))
                print(f"{lang} {part:5} {key:10} {long:4.2f}s  {words}" + (f"   heard: {check(x)}" if check else ""), flush=True)
                parts += [x, np.zeros(int(GAP * RATE), np.float32)]
                at += long + int(GAP * RATE) / RATE
            name = f"host-{lang}" + ("" if part == "base" else f"-{NEWER.get((lang, part), part)}") + ".mp3"
            wav = os.path.join(tempfile.gettempdir(), name[:-4] + ".wav")
            sf.write(wav, np.concatenate(parts), RATE)
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "libmp3lame", "-b:a", "48k", "-ac", "1", os.path.join(OUT, name)], check=True)
            table[lang][part] = (f"/sounds/rogue/{name}", where)
    if len(langs) < len(LINES) and not only:
        return
    with open(TS, "w") as f:
        f.write("/** Made by scripts/rogue_voice.py: where each of the host's lines is in its file (seconds in, seconds long). */\n")
        f.write("export type HostFile = { file: string; lines: Record<string, [number, number]> };\n\nexport const HOST: Record<\"zh\" | \"en\", Record<\"base\" | \"pay\" | \"house\" | \"cup\" | \"cam\" | \"wc\" | \"turn\" | \"line\", HostFile>> = {\n")
        for lang, files in table.items():
            f.write(f"  {lang}: {{\n")
            for part, (file, where) in files.items():
                f.write(f'    {part}: {{\n      file: "{file}",\n      lines: {{\n')
                for key, (a, n) in where.items():
                    f.write(f"        {key}: [{a}, {n}],\n")
                f.write("      },\n    },\n")
            f.write("  },\n")
        f.write("};\n")


if __name__ == "__main__":
    main()
