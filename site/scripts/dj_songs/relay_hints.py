"""禁词接歌's songs to sing from (src/data/relayHints.ts), made from the site's own song list: for each of the game's words,
the songs that have it in a line sung more than once, or in their name, the best known first; which of the card's forbidden
words that line has too; and the second the song's best part starts in Apple's half minute.

    python3 scripts/dj_songs/relay_hints.py --at ~/words --card zh:花 --card en:love     a new card, or a changed one
    python3 scripts/dj_songs/relay_hints.py --at ~/words                                 all of them

Run it in site/, with ffmpeg and numpy there. The words of the songs are looked up in LRCLIB (lrclib.net, an open library;
an hour for all of them, once) and kept in --at, a folder outside this repository: none of them ever goes into the site or
the repository, only the songs' ids do. Look at what it says for each card before you commit it. On Dec 25, 2026 it had the
words of 6,066 songs; the Chinese ones also from two public lists (`zh.json` in --at, {id: [line, ...]}, and `covers.json`,
{id: how many singers sang it}: used when they're there, for which songs people know).
"""
import argparse, collections, json, math, os, queue, re, subprocess, sys, tempfile, threading, urllib.error, urllib.parse, urllib.request

import numpy as np

SITE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(SITE, "src", "data", "relayHints.ts")
UA = {"User-Agent": "changle-dj (+https://changle.ca)"}
#: songs for each card, at most
PER = 36
#: what a kind of thing looks like in a song's words (the cards' own `like` is for names)
KIND = {
    "zh": {
        "color": r"红(?!尘)|(?<![明表坦告空])白(?!天|费|头|首)|黑|蓝|绿|黄(?!昏|金)|灰(?!心|尘)|紫|粉|青(?!春|年)|彩虹|金色",
        "number": r"(?<!万)[二两三四五六七八九十百]|(?<!千|一)千(?!万)|(?<!千)万(?!一|物)|\d",
        "question": r"吗|什么|谁|怎么|哪里|哪个|几时|为何",
        "animal": r"鱼|鸟|狼|蝶|猫|狗|马(?!上|路|虎|戏|不)|龙(?!卷)|蜗牛|虫|羊|虎(?!豹)|燕|蜻蜓|兔|老鼠|鹿|雁|鹰",
        "english": r"\b[a-z']{2,}(?: [a-z']+){2,}",
        "body": r"手(?!机|段|表)|眼|脸|嘴|唇|肩|耳|腰|胸|头发|长发|指尖|眉|背(?!叛|后|景|着|对)",
        "weather": r"雨|风(?!格|景|情|度|光|铃|筝)|雪|晴|云|雷|雾|霜|阳光|彩虹",
        "season": r"(?<!青)春|夏|秋|冬",
        "taste": r"酒(?!窝|吧)|糖|茶|咖啡|苹果|巧克力|可乐|红豆|豆浆|米饭|吃饭|晚餐|早餐|面包|蛋糕|葡萄|柠檬|辣椒|牛奶|稻香|草莓|香槟|水果|菜|馒头",
        "time": r"今天|昨天|明天|今夜|今晚|午夜|凌晨|清晨|早晨|黄昏|周末|星期|点钟|去年|明年|今年|十年|[一二三四五六七八九十]月",
    },
    "en": {
        "color": r"\b(?:blue|red|black|white|yellow|green|purple|pink|gold(?:en)?|silver|gr[ae]y)\b",
        "number": r"\b(?:two|three|four|five|six|seven|eight|nine|ten|hundred|thousand|million|billion|\d+)s?\b",
        "question": r"\?|^(?:what|why|who|how|where|when|do you|are you|can you)\b",
        "animal": r"\b(?:bird|dog|cat|lion|tiger|wolf|butterfl(?:y|ies)|horse|shark|snake|fox|dove|monkey|fish|lamb|pony|eagle)s?\b",
        "body": r"\b(?:heart|eye|hand|lip|face|head|hip|shoulder|arm|feet|hair|knee|skin|body|bodies)s?\b",
        "taste": r"\b(?:wine|sugar|candy|coffee|whiskey|honey|cherry|lemon|apple|pie|butter|tea|champagne|strawberr(?:y|ies)|watermelon|espresso|cake)s?\b",
        "name": r"\b(?:billie|jude|jolene|caroline|cecilia|johnny|maria|michelle|layla|roxanne|angie|eileen|delilah|juliet|romeo|lucy|bobby|jack|jill|mary|joe|sally|stacy|annie)\b",
        "family": r"\b(?:mama|mother|papa|daddy|father|brother|sister|son|daughter|mamma|mom|momma)s?\b",
        "week": r"\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|midnight|morning|tonight|today|yesterday|tomorrow|o'clock)s?\b",
        "lala": r"\b(?:la la|na na|oh oh|ooh ooh|doo doo|uh uh|hey hey|woah|whoa|da da)\b",
        "xmas": r"\b(?:christmas|santa|jingle|rudolph|sleigh|merry)\b",
        "place": r"\b(?:new york|california|london|hollywood|america|paris|vegas|havana|africa|alabama|georgia|tokyo|chicago|texas|memphis|brooklyn|miami|rio|barcelona|virginia|u\.?s\.?a)\b",
    },
}
#: lines that say who made it, not what's sung
CREDIT = re.compile(r"^\s*(作词|作曲|编曲|词|曲|制作|演唱|歌手|专辑|监制|混音|录音|和声|lyrics|music|composed|written|produced|by)\s*[:：]", re.I)

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--at", required=True, help="where the songs' words are kept, outside the repository")
ap.add_argument("--card", action="append", default=[], help="deck:id, only this one (again for others)")
arg = ap.parse_args()
AT = os.path.abspath(os.path.expanduser(arg.at))
if (AT + os.sep).startswith(os.path.dirname(SITE) + os.sep):
    sys.exit("--at has to be outside the repository: no song's words in it")
os.makedirs(AT, exist_ok=True)
kept = lambda name: os.path.join(AT, name)
load = lambda name, or_=None: json.load(open(kept(name), encoding="utf-8")) if os.path.exists(kept(name)) else or_


def site_data():
    """our song list, the booth's own songs, the cards and the list so far, from the site's own files"""
    ts = f"""
import {{ SONG_ROWS }} from {json.dumps(SITE + "/src/data/songs")};
import {{ DJ_SONGS }} from {json.dumps(SITE + "/src/data/djSongs")};
import {{ RELAY_CARDS }} from {json.dumps(SITE + "/src/data/djRelay")};
import {{ RELAY_HINTS }} from {json.dumps(SITE + "/src/data/relayHints")};
import {{ T2S, toSimplified as s }} from {json.dumps(SITE + "/src/data/t2s")};
process.stdout.write(JSON.stringify({{ rows: SONG_ROWS.map((r) => ({{ id: r[0], t: r[1], a: r[2], l: r[4], y: r[5], p: r[6], c: r[9], ts: s(r[1]), as: s(r[2]) }})), dj: DJ_SONGS, cards: RELAY_CARDS, now: RELAY_HINTS }}));
"""
    with tempfile.TemporaryDirectory() as d:
        f = os.path.join(d, "rows.mts")
        open(f, "w").write(ts.replace("T2S, ", ""))
        return json.loads(subprocess.run(["npx", "tsx", f], cwd=SITE, check=True, capture_output=True, text=True).stdout)


D = site_data()
rows = {r["id"]: r for r in D["rows"]}
cards = [(deck, c) for deck in ("zh", "en") for c in D["cards"][deck] if not arg.card or f"{deck}:{c['id']}" in arg.card]
if arg.card and len(cards) != len(arg.card):
    sys.exit("no such card: " + ", ".join(set(arg.card) - {f"{d}:{c['id']}" for d, c in cards}))


def each(todo, job, threads=6):
    q, lock = queue.Queue(), threading.Lock()
    for x in todo:
        q.put(x)

    def run():
        while True:
            try:
                x = q.get_nowait()
            except queue.Empty:
                return
            out = job(x)
            with lock:
                yield_(x, out)

    done = [0]

    def yield_(x, out):
        done[0] += 1
        keep(x, out)
        if done[0] % 200 == 0:
            print(f"  {done[0]} of {len(todo)}", flush=True)

    keep = each.keep
    ts = [threading.Thread(target=run) for _ in range(threads)]
    [t.start() for t in ts]
    [t.join() for t in ts]


# ------------------------------------------------------------------ the songs' words (kept in --at)
def lrclib(r):
    first = re.split(r" & |, |、|/", r["a"])[0]
    bare = re.sub(r"\s*[\(\[（【].*$", "", r["t"]).strip() or r["t"]
    ask = lambda how, **q: json.load(urllib.request.urlopen(urllib.request.Request(f"https://lrclib.net/api/{how}?" + urllib.parse.urlencode(q), headers=UA), timeout=20))
    for t, a in ((r["t"], r["a"]), (bare, first)):
        try:
            d = ask("get", track_name=t, artist_name=a)
            if d.get("plainLyrics"):
                return d["plainLyrics"]
        except Exception:  # noqa: BLE001  (404: not there under that name)
            pass
    try:
        return next((d["plainLyrics"] for d in ask("search", track_name=bare, artist_name=first) if d.get("plainLyrics")), "")
    except Exception:  # noqa: BLE001
        return ""


have = {}
if os.path.exists(kept("lrc.jsonl")):
    for line in open(kept("lrc.jsonl"), encoding="utf-8"):
        d = json.loads(line)
        have[d["id"]] = d["w"]
W = {int(k): v for k, v in load("zh.json", {}).items()}
langs = {0, 1, 2} if len({d for d, _ in cards}) > 1 else ({0, 2} if cards[0][0] == "zh" else {1})
todo = [r for r in D["rows"] if r["l"] in langs and r["id"] not in have and r["id"] not in W]
if todo:
    print(len(todo), "songs' words to look up")
    f = open(kept("lrc.jsonl"), "a", encoding="utf-8")

    def keep_words(r, w):
        have[r["id"]] = w
        f.write(json.dumps({"id": r["id"], "w": w}, ensure_ascii=False) + "\n")

    each.keep = keep_words
    each(todo, lrclib)
    f.close()
for i, w in have.items():
    lines = [x for x in (re.sub(r"^(\[[\d:.]+\]\s*)+", "", x).strip() for x in w.split("\n")) if x]
    if i in rows and i not in W and len(lines) > 5:
        W[i] = lines

# ------------------------------------------------------------------ which songs, for which card
t2s = load("t2s.json", {})  # (one character each; the site's own table, when it's there)
simple = lambda s: "".join(t2s.get(c, c) for c in s)
fold = lambda s: re.sub(r"[\s'\"’.,!?·・•\-_/()（）《》「」~～。，！？:：&]+", "", re.sub(r"\s*[\(\[（【].*$", "", s) or s).lower()
name = lambda w: rf"(?<![a-z]){re.escape(w)}(?:e?s)?(?![a-z])" if re.match(r"^[\x20-\x7e]+$", w) else re.escape(w)
covers, bill = load("covers.json", {}), load("billboard.json", {})
booth = {(fold(t), fold(a)[:4]) for _, t, a, _ in D["dj"]}


def known(r):
    """how many people know it, roughly: the booth's own songs, those others sing too, the year's best sellers"""
    f = 3.5 if (fold(r["ts"]), fold(r["as"])[:4]) in booth or (fold(r["t"]), fold(r["a"])[:4]) in booth else 0.0
    f += 1.1 * math.log2(1 + covers.get(str(r["id"]), 0)) + bill.get(str(r["id"]), 0) / 34
    return f + (0.9 if r["c"] == 1 else 0) + (1.3 if (r["y"] or 0) >= 1998 else 0)


def songs(deck, c):
    """[(how good, id, its bans' bits)], the best first"""
    word = re.compile(KIND[deck].get(c["id"]) or c.get("like") or name(c["say"]), re.I)
    out = []
    for i, lines in W.items():
        r = rows.get(i)
        if not r or (r["l"] != 1 if deck == "en" else r["l"] not in (0, 2)):
            continue
        L = [x for x in (simple(x).lower() if deck == "zh" else x.lower() for x in lines) if not CREDIT.match(x)]
        tight = lambda x: re.sub(r"\s+", "", x)
        n = collections.Counter(map(tight, L))
        hit = [x for x in dict.fromkeys(L) if word.search(x) and len(x) > 2]
        if not hit:
            continue
        k = max(n[tight(x)] for x in hit)
        title = bool(word.search(simple(r["ts"]).lower()))
        # (a line sung once, somewhere in it, is nobody's hint)
        if k < 2 and not title:
            continue
        best = [x for x in hit if n[tight(x)] == k]
        bad = 0
        for b, w in enumerate(c["bans"]):
            ban = re.compile(name(simple(w).lower()), re.I)
            if all(ban.search(x) for x in best) or ban.search(simple(r["ts"]).lower()):
                bad |= 1 << b
        out.append((known(r) + (1.2 if k > 1 else 0) + (1.4 if title else 0) + min(1.0, 0.25 * k), i, bad))
    seen, keep = set(), []
    for x in sorted(out, key=lambda x: -x[0]):
        t = fold(rows[x[1]]["ts"])
        if t not in seen:
            seen.add(t)
            keep.append(x)
    return keep[:PER]


picked = {(deck, c["id"]): songs(deck, c) for deck, c in cards}


# ------------------------------------------------------------------ where each one's best part starts
def best(a, sr=8000):
    """the second its loudest twelve start, from the breath before them (0: it's as loud all through)"""
    hop = sr // 20
    n = len(a) // hop
    if n / 20 < 14:
        return 0.0
    e = 10 * np.log10(np.mean(a[: n * hop].reshape(n, hop) ** 2, 1) + 1e-7)
    s = np.convolve(e, np.ones(9) / 9, "same")
    c = np.cumsum(np.r_[0, 10 ** (s / 10)])
    loud = lambda i, j: 10 * np.log10((c[j] - c[i]) / max(1, j - i) + 1e-9)
    k = 12 * 20
    score = [loud(i, i + k) + (0.35 * (loud(i, i + 40) - loud(max(0, i - 40), i)) if i > 20 else 0.2) for i in range(max(0, min(n - k, 18 * 20)) + 1)]
    b = int(np.argmax(score))
    if score[b] - score[0] < 0.7:
        return 0.0
    lo = max(0, b - 24)
    return round((lo + int(np.argmin(e[lo : b + 6]))) / 20, 1)


def clip(i):
    p = rows[i]["p"]
    url = p if p.startswith("https://") else f"https://audio-ssl.itunes.apple.com/itunes-assets/{p}.plus.aac.p.m4a"
    for _ in range(2):
        try:
            with tempfile.NamedTemporaryFile(suffix=".m4a") as t:
                t.write(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=25).read())
                t.flush()
                raw = subprocess.run(["ffmpeg", "-v", "error", "-i", t.name, "-af", "highpass=f=180", "-ac", "1", "-ar", "8000", "-f", "f32le", "-"], capture_output=True).stdout
            a = np.frombuffer(raw, np.float32)
            return best(a) if len(a) > 8000 else None
        except Exception:  # noqa: BLE001
            pass
    return None


at = {int(k): v for k, v in load("clips.json", {}).items()}
todo = sorted({i for v in picked.values() for _, i, _ in v} - set(at))
if todo:
    print(len(todo), "songs to hear")
    each.keep = lambda i, v: at.__setitem__(i, v)
    each(todo, clip, 5)
    json.dump(at, open(kept("clips.json"), "w"))

# ------------------------------------------------------------------ the site's file
now = {d: dict(D["now"][d]) for d in ("zh", "en")}
for deck, c in cards:
    # (one whose half minute is gone, or won't open, isn't given)
    keep = [(i, bad, at[i]) for _, i, bad in picked[(deck, c["id"])] if at.get(i) is not None]
    least = min(sum(1 for _, bad, _ in keep if not bad >> n & 1) for n in range(len(c["bans"])))
    print(f"{deck} {c['say']}: {len(keep)} songs, {least} at least whichever word is forbidden: " + "、".join(f"{rows[i]['t']} ({rows[i]['a']})" for i, _, _ in keep[:8]))
    now[deck][c["id"]] = [[i, bad, *([s] if s else [])] for i, bad, s in keep]
head = open(OUT, encoding="utf-8").read().split("export const RELAY_HINTS", 1)[0]
row = lambda v: "[" + ",".join("[" + ",".join(f"{x:g}" if isinstance(x, float) else str(x) for x in h) + "]" for h in v) + "]"
body = "\n".join(f"  {d}: {{\n" + "\n".join(f"    {json.dumps(c['id'], ensure_ascii=False)}: {row(now[d][c['id']])}," for c in D["cards"][d] if c["id"] in now[d]) + "\n  }," for d in ("zh", "en"))
open(OUT, "w", encoding="utf-8").write(head + "export const RELAY_HINTS: Record<RelayDeck, Record<string, readonly RelayHint[]>> = {\n" + body + "\n};\n")
