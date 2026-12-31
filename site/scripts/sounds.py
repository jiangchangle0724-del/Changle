#!/usr/bin/env python3
"""How a song's title sounds, for a phone that reads no Chinese, Japanese or Korean (src/party/tune/letters.ts):
告白气球 is Gao Bai Qi Qiu, 夜に駆ける is Yoru ni Kakeru, and a title you can hear in the chorus is one you can pick.

    pip install pypinyin ToJyutping cutlet unidic-lite opencc-python-reimplemented
    python3 scripts/sounds.py             asks Apple for what its American store calls them (kept in $SONG_CACHE/names)
    python3 scripts/sounds.py --offline   only what is kept already
    then: npx tsx scripts/records.ts, npx tsx scripts/song-pools.ts, python3 scripts/find_index.py

Writes src/data/sounds.ts (a line a song: its id in base 36, then its sound), and into src/data/songs.ts the
English names of singers that had none.
  Mandarin: pinyin, no tones.  Cantonese: jyutping, no tones, because that is what is sung.
  Japanese: what Apple calls it in America (often its official English or romaji name), else its reading.
  Korean: Apple's, else the usual romanization.
Run it after the song list changes.
"""
import collections, json, os, re, sys, time, unicodedata, urllib.request

import cutlet, ToJyutping
from opencc import OpenCC
from pypinyin import lazy_pinyin

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SONGS = f"{SITE}/src/data/songs.ts"
CACHE = os.path.join(os.environ.get("SONG_CACHE", "/tmp/song-records"), "names")
OFFLINE = "--offline" in sys.argv
B36 = "0123456789abcdefghijklmnopqrstuvwxyz"
OURS = re.compile(r"[぀-ヿ㐀-鿿가-힯]")
s2hk = OpenCC("s2hk").convert
kana = cutlet.Cutlet()
kana.use_foreign_spelling = True

#: what a dictionary gets wrong: titles everybody knows by another reading
SAID = {
    "前前前世": "Zenzenzense", "夜に駆ける": "Yoru ni Kakeru", "千本桜": "Senbonzakura", "紅蓮華": "Gurenge", "炎": "Homura", "恋": "Koi", "だから僕は音楽を辞めた": "Dakara Boku wa Ongaku wo Yameta",
    "ただ君に晴れ": "Tada Kimi ni Hare", "負けないで": "Makenaide", "揺れる想い": "Yureru Omoi", "永遠": "Eien", "マイ フレンド": "My Friend", "ら・ら・ら": "La La La", "さくら": "Sakura", "スパークル": "Sparkle",
    "すずめ": "Suzume", "愛にできることはまだあるかい": "Ai ni Dekiru Koto wa Mada Aru Kai", "グランドエスケープ": "Grand Escape", "点描の唄": "Tenbyou no Uta", "青と夏": "Ao to Natsu", "ベテルギウス": "Betelgeuse",
    "怪獣の花唄": "Kaiju no Hanauta", "踊り子": "Odoriko", "東京フラッシュ": "Tokyo Flash", "廻廻奇譚": "Kaikai Kitan", "ドラマツルギー": "Dramaturgy", "ナンセンス文学": "Nonsense Bungaku", "美しい鰭": "Utsukushii Hire",
    "優しいあの子": "Yasashii Anoko", "運命のルーレット廻して": "Unmei no Roulette Mawashite", "世界が終るまでは…": "Sekai ga Owaru Made wa", "世界中の誰よりきっと": "Sekaijuu no Dare Yori Kitto",
    "君が好きだと叫びたい": "Kimi ga Suki da to Sakebitai", "あなただけ見つめてる": "Anata Dake Mitsumeteru", "Time after time ～花舞う街で～": "Time After Time", "渡月橋 ~君 想ふ~": "Togetsukyo", "夏の幻": "Natsu no Maboroshi",
    "夢みたあとで": "Yume Mita Ato de", "恋はスリル、ショック、サスペンス": "Koi wa Thrill, Shock, Suspense", "ラブ・ストーリーは突然に": "Love Story wa Totsuzen ni", "紅": "Kurenai", "A・RA・SHI": "A.RA.SHI",
    "感謝カンゲキ雨嵐": "Kansha Kangeki Ame Arashi", "瞳をとじて": "Hitomi wo Tojite", "大きな古時計": "Ookina Furudokei", "桜坂": "Sakurazaka", "メロディー": "Melody", "田園": "Den-en", "夏の終りのハーモニー": "Natsu no Owari no Harmony",
    "クリスマス・イブ": "Christmas Eve", "あなたに逢いたくて~Missing You~": "Anata ni Aitakute", "川の流れのように": "Kawa no Nagare no You ni", "いつも何度でも": "Itsumo Nando Demo", "となりのトトロ": "Tonari no Totoro",
    "君をのせて": "Kimi wo Nosete", "さんぽ": "Sanpo", "カントリー・ロード": "Country Road", "崖の上のポニョ": "Gake no Ue no Ponyo", "世界の約束": "Sekai no Yakusoku", "さよならの夏~コクリコ坂から~": "Sayonara no Natsu",
    "テルーの唄": "Teru no Uta", "めざせポケモンマスター": "Mezase Pokemon Master", "ドラえもんのうた": "Doraemon no Uta", "にんじゃりばんばん": "Ninja Re Bang Bang", "チョコレイト・ディスコ": "Chocolate Disco",
    "ポリリズム": "Polyrhythm", "ギミチョコ!!": "Gimme Chocolate!!", "なんでもないや": "Nandemonaiya", "ゴールデンタイムラバー": "Golden Time Lover", "曇天": "Donten", "打上花火": "Uchiage Hanabi", "光るなら": "Hikaru Nara",
    "家族になろうよ": "Kazoku ni Narou yo", "元気を出して": "Genki wo Dashite", "名もなき詩": "Namonaki Uta", "終わりなき旅": "Owarinaki Tabi", "空も飛べるはず": "Sora mo Toberu Hazu", "高嶺の花子さん": "Takane no Hanako-san",
    "天体観測": "Tentai Kansoku", "風が吹いている": "Kaze ga Fuite Iru",
}
#: singers whose songs its American store doesn't have, or has in Chinese only
NAMES = {
    "田馥甄": "Hebe Tien", "彭羚": "Cass Phang", "草蜢": "Grasshopper", "林宥嘉": "Yoga Lin", "王菀之": "Ivana Wong", "王嘉尔": "Jackson Wang", "李翊君": "Linda Lee", "苏永康": "William So", "曾沛慈": "Pets Tseng",
    "卓依婷": "Timi Zhuo", "火箭少女101": "Rocket Girls 101", "平井堅": "Ken Hirai", "平井 堅": "Ken Hirai", "玉置浩二": "Koji Tamaki", "倉木麻衣": "Mai Kuraki", "手嶌葵": "Aoi Teshima", "山口百恵": "Momoe Yamaguchi",
    "美空ひばり": "Hibari Misora", "中島みゆき": "Miyuki Nakajima", "小田 和正": "Kazumasa Oda", "井上あずみ": "Azumi Inoue", "大黒摩季": "Maki Ohguro", "中田ヤスタカ": "Yasutaka Nakata", "ゆず": "Yuzu", "キャンディーズ": "Candies",
    "成龙": "Jackie Chan", "飞轮海": "Fahrenheit", "金莎": "Kym Jin", "蒋大为": "Jiang Dawei", "臧天朔": "Zang Tianshuo", "中央人民广播电台少年广播合唱团": "China National Radio Children's Choir", "影山ヒロノブ": "Hironobu Kageyama",
    "井上陽水・安全地帯": "Yosui Inoue & Anzen Chitai", "きただにひろし": "Hiroshi Kitadani", "松本梨香": "Rica Matsumoto", "和田光司": "Koji Wada", "倍賞千恵子": "Chieko Baisho", "木村弓": "Yumi Kimura", "本名陽子": "Yoko Honna",
    "山野さと子": "Satoko Yamano", "大橋のぞみ": "Nozomi Ohashi", "秦 基博": "Motohiro Hata", "ピコ太郎": "Pikotaro", "愛内里菜": "Rina Aiuchi",
}


def b36(n):
    s = ""
    while n:
        n, r = divmod(n, 36)
        s = B36[r] + s
    return s or "0"


def load():
    return [json.loads(l.strip()[:-1]) for l in open(SONGS, encoding="utf-8") if l.startswith("  [")]


def apple(rows):
    """What the American store calls these songs and their singers: {id: (title, singer)}."""
    os.makedirs(CACHE, exist_ok=True)
    kept = os.path.join(CACHE, "us.json")
    have = json.load(open(kept, encoding="utf-8")) if os.path.exists(kept) else {}
    ask = [str(r[0]) for r in rows if str(r[0]) not in have]
    for k in range(0, 0 if OFFLINE else len(ask), 150):
        ids = ask[k : k + 150]
        url = f"https://itunes.apple.com/lookup?id={','.join(ids)}&country=us&lang=en_us"
        for i in range(30):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "changle-song-list/1.0 (+https://changle.ca)"}), timeout=40) as r:
                    got = {str(x["trackId"]): [x["trackName"], x["artistName"]] for x in json.loads(r.read().decode())["results"] if x.get("wrapperType") == "track"}
                break
            except Exception as e:  # noqa: BLE001  (from a cloud address every other one is turned away)
                print("  again", str(e)[:60], file=sys.stderr)
                time.sleep(4)
        else:
            continue
        have.update({i: got.get(i) for i in ids})
        json.dump(have, open(kept, "w", encoding="utf-8"), ensure_ascii=False)
        time.sleep(4)
    return {int(k): v for k, v in have.items() if v}


def tidy(t):
    """A title without its (feat. ...), [Remastered] and subtitles, its first letters big."""
    for rx in (r"\s*[\(\[【《〈].*?[\)\]】》〉]", r"\s+[-~～]\s+.*$", r"\s*~.*?~\s*$"):
        c = re.sub(rx, "", t).strip()
        t = c or t
    return t if re.search(r"[A-Z]", t) else " ".join(w[:1].upper() + w[1:] for w in t.split(" "))


def words(parts):
    """gao, bai, 'Super', ... -> Gao Bai Super: a space between sounds, none before a comma."""
    s = re.sub(r"[【】‧•・\u2060\u200b]", " ", " ".join(p.strip() for p in parts if p.strip()))
    s = re.sub(r"\s+([,.!?;:)\]’'…，。！？、）」])", r"\1", re.sub(r"([(\[（「])\s+", r"\1", s))
    for a, b in ("，", ","), ("。", "."), ("！", "!"), ("？", "?"), ("、", ","), ("（", " ("), ("）", ")"), ("：", ":"), ("…", "..."), ("“", '"'), ("”", '"'), ("《", ""), ("》", ""), ("·", " "), ("～", " "):
        s = s.replace(a, b)
    return re.sub(r"\s+", " ", re.sub(r"(^|[\s(\"-])([a-z])", lambda m: m[1] + m[2].upper(), s)).strip()


def mandarin(t):
    return words(lazy_pinyin(t, errors=lambda x: [x], v_to_u=True))


def cantonese(t):
    return words([re.sub(r"\d", "", j) if j else ch for ch, j in ToJyutping.get_jyutping_list(s2hk(t))]) if OURS.search(t) else t


HEAD = "g kk n d tt r m b pp s ss  j jj ch k t p h".split(" ")
BODY = "a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i".split(" ")
TAIL = ["", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "p", "l", "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t"]


def korean(t):
    out = ""
    for ch in t:
        n = ord(ch) - 0xAC00
        out += HEAD[n // 588] + BODY[n % 588 // 28] + TAIL[n % 28] if 0 <= n < 11172 else ch
    return words(out.split(" "))


def main():
    rows = load()
    # (a name "in English" that is the singer's in Traditional Chinese is none: 周杰倫)
    named = lambda r: r[3] and not OURS.search(r[3])  # noqa: E731
    want = [r for r in rows if (r[4] in (3, 4) and OURS.search(r[1])) or (OURS.search(r[2]) and not named(r))]
    us = apple(want)

    # the singers (by another of their songs that has one, first)
    said = collections.defaultdict(collections.Counter)
    for r in rows:
        if OURS.search(r[2]) and named(r):
            said[r[2]][r[3]] += 1
    name = {k: c.most_common(1)[0][0] for k, c in said.items()}
    alone = lambda x: len(re.split(r"\s*(?:&|、|,|，)\s*", x))  # noqa: E731
    for r in rows:
        # (not a name that brings somebody else along: a duet's)
        if OURS.search(r[2]) and not named(r) and r[0] in us and not OURS.search(us[r[0]][1]) and alone(us[r[0]][1]) <= alone(r[2]):
            name.setdefault(r[2], us[r[0]][1])
    name.update(NAMES)
    one = lambda p, l: name.get(p) or (p if not OURS.search(p) else kana.romaji(p, title=True) if l == 4 else korean(p) if re.search(r"[가-힯]", p) else mandarin(p))  # noqa: E731
    left = collections.Counter()
    lines = open(SONGS, encoding="utf-8").read().split("\n")
    n = 0
    for i, l in enumerate(lines):
        if not l.startswith("  ["):
            continue
        r = json.loads(l.strip()[:-1])
        if not OURS.search(r[2]) or named(r):
            continue
        who = name.get(r[2])
        if not who:
            each = re.split(r"\s*[&、,]\s*", r[2])
            for p in each:
                if OURS.search(p) and p not in name:
                    left[(p, r[4])] += 1
            who = " & ".join(one(p, r[4]) for p in each)
        r[3] = who[:120]
        n += 1
        lines[i] = "  " + json.dumps(r, ensure_ascii=False, separators=(",", ":")) + ","
    open(SONGS, "w", encoding="utf-8").write("\n".join(lines))
    print(n, "songs by singers with an English name now;", len(left), "singers by how they're read:", "; ".join(k[0] for k, _ in left.most_common(60)))

    # the titles
    out, by = [], collections.Counter()
    for r in load():
        i, t, l = r[0], unicodedata.normalize("NFKC", r[1]).replace("【主题曲】", ""), r[4]
        if not OURS.search(t) or (" · " in t and not OURS.search(t.split(" · ")[-1])):
            continue  # (a world classic with both its names says its own)
        if r[1] in SAID and l == 4:
            say, how = SAID[r[1]], "by hand"
        elif l in (3, 4) and i in us and not OURS.search(tidy(us[i][0])):
            say, how = tidy(us[i][0]), "Apple"
        elif l == 4 or re.search(r"[぀-ヿ]", t):
            say, how = words(kana.romaji(tidy(t), title=True).split(" ")), "Japanese"
        elif re.search(r"[가-힯]", t):
            say, how = korean(tidy(t)), "Korean"
        elif l == 2:
            say, how = cantonese(t), "Cantonese"
        else:
            say, how = mandarin(t.split(" · ")[0]), "Mandarin"
        if not say or OURS.search(say):
            by["not said"] += 1
            print("  ?", t, "/", r[2], "->", say)
            continue
        by[how] += 1
        out.append(f"{b36(i)} {say}")
    text = "\n".join(out).replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${")
    with open(f"{SITE}/src/data/sounds.ts", "w", encoding="utf-8") as f:
        f.write("// Made by scripts/sounds.py from songs.ts: how a title in Chinese, Japanese or Korean sounds, for a phone that doesn't read it (party/tune/letters.ts).\n")
        f.write("// A line a song: its id (base 36), its sound.\n")
        f.write(f"export const SOUNDS = `{text}`;\n")
    print(dict(by), len(text) // 1024, "KB")


if __name__ == "__main__":
    main()
