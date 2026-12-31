"""
猜歌名's records (唱片): the hand-picked lists in scripts/records/*.txt, one song a title, matched to the song
list (src/data/songs.ts) or looked up on Apple's search, whichever has it.

    python3 scripts/song_records.py            look the missing ones up (about 20 a minute; answers are kept in $SONG_CACHE)
    python3 scripts/song_records.py --offline  only what is kept already
    python3 scripts/song_records.py --write    add the new songs to src/data/songs.ts, then run `npx tsx scripts/records.ts`

A line in a list is "singer: title | title". Lines that find nothing are printed at the end: fix the spelling or drop them.
"title @1440662804" is that very recording, by its Apple id (where the first one found is made again years later).
Needs pip's opencc-python-reimplemented.
"""
import collections, glob, json, os, re, sys, time, urllib.parse, urllib.request

from opencc import OpenCC

HERE = os.path.dirname(os.path.abspath(__file__))
SONGS = os.path.join(HERE, "..", "src", "data", "songs.ts")
CACHE = os.environ.get("SONG_CACHE", "/tmp/song-records")
OFFLINE, WRITE = "--offline" in sys.argv, "--write" in sys.argv
os.makedirs(CACHE, exist_ok=True)
t2s = OpenCC("t2s").convert

PRE, SUF = "https://audio-ssl.itunes.apple.com/itunes-assets/", ".plus.aac.p.m4a"
ART = re.compile(r"^https://is(\d)-ssl\.mzstatic\.com/image/thumb/(.+)/\d+x\d+bb\.(jpg|png)$")
SKIP = re.compile(
    r"(?<![a-z])live(?![a-z])|現場|现场|演唱會|演唱会|remix|\bmix\)|instrumental|伴奏|伴唱|純音樂|纯音乐|演奏|karaoke|\bdemo\b|acoustic|"
    r"\bversion\)|\bver\.|medley|reprise|\bintro\b|\boutro\b|interlude|commentary|鋼琴|钢琴|\bedit\)|sped up|slowed|orchestral|unplugged|a cappella|cover|tribute|"
    r"re-?recorded|\brmx\b|dj ?版|dj ?何|抖音|女声版|男声版|八音盒|吉他版|originally performed|in the style of|lullaby|8.?bit|workout|オルゴール|カラオケ|カバー|歌っちゃ王", re.I)
#: names Apple writes another way
ALIAS = {
    "kesha": ["kesha", "ke$ha"], "prince": ["prince"], "伍佰 & china blue": ["wu bai", "伍佰"], "s.h.e": ["s.h.e"], "儿歌": [""], "群星": [""], "p!nk": ["pink", "p!nk"], "beyoncé": ["beyoncé", "beyonce"], "jay-z": ["jay-z", "jaÿ-z"], "girls' generation": ["girls generation", "少女時代", "소녀시대"],
    "(g)i-dle": ["idle"], "bts": ["bts", "防彈少年團", "방탄소년단"], "psy": ["psy", "싸이"], "tvxq!": ["tvxq", "동방신기", "東方神起"], "jung kook": ["jung kook", "정국"], "v": ["v"], "xjapan": ["x japan"],
    "叶倩文": ["叶倩文", "叶蒨文", "sally yeh"], "twins": ["twins"], "陈小春": ["jordan chan", "陳小春", "陈小春"], "mc 张天赋": ["mc", "張天賦"], "庾澄庆": ["harlem yu", "庾澄慶"], "哈林": ["harlem yu", "庾澄慶"], "光良": ["光良", "michael wong"], "买辣椒也用券": ["買辣椒也用券"],
    "小虎队": ["小虎隊"], "f4": ["f4"], "5566": ["5566"], "飞儿乐团": ["f.i.r", "飛兒"], "苏打绿": ["sodagreen", "蘇打綠"], "五月天": ["mayday", "五月天"], "信乐团": ["信樂團", "shin"], "花儿乐队": ["花兒樂隊", "花儿"],
    "张帝": ["張帝"], "yuja": [""], "uu": ["uu"], "烟(许佳豪)": ["煙", "许佳豪", "許佳豪"], "艾辰": ["艾辰"], "seventeen": ["seventeen"], "玉置浩二": ["玉置浩二"], "the lego movie": ["tegan", "lonely island"],
    "super simple songs": ["super simple"], "pinkfong": ["pinkfong"], "dali": ["dali"], "b.b.クイーンズ": ["b.b", "クィーンズ", "クイーンズ"], "tk from 凛として時雨": ["tk from", "凛として時雨"], "chage and aska": ["chage"], "嵐": ["嵐", "arashi"],
    "carolina gaitán - la gaita": ["carolina gait"], "carolina gaitán": ["carolina gait"], "nat \"king\" cole": ["king"], "vũ.": ["vũ"], "đen": ["đen", "den"], "mono": ["mono"], "jennie": ["jennie"], "jisoo": ["jisoo"], "hwa sa": ["hwa sa", "hwasa", "화사"],
}


def nt(s):
    s = t2s(s).lower().replace("’", "'")
    for rx in (r"\s+-\s+.*$", r"\s*[\(（\[【《〈].*?[\)）\]】》〉]", r"\s*(feat\.?|ft\.)\s.*$"):
        c = re.sub(rx, "", s)
        if re.sub(r"[^\w]+", "", c):
            s = c
    return re.sub(r"[^\w]+", "", s).replace("_", "")


def na(s):
    return re.sub(r"[^\w]+", "", t2s(s).lower())


rows = [json.loads(l.strip()[:-1]) for l in open(SONGS, encoding="utf-8") if l.strip().startswith("[") and l.strip().endswith("],")]
by_title = collections.defaultdict(list)
en_of, gender = {}, collections.defaultdict(collections.Counter)
for r in rows:
    by_title[nt(r[1])].append(r)
    if " · " in r[1]:  # (a world classic has both its names: 想象 · Imagine)
        by_title[nt(r[1].split(" · ")[-1])].append(r)
    if r[3]:
        en_of.setdefault(na(r[2]), na(r[3]))
    if len(r) > 11 and r[11]:
        gender[na(r[2])][r[11]] += 1


def names_of(artist):
    k = artist.lower()
    out = [na(x) for x in ALIAS.get(k, [])] or [na(artist)]
    if na(artist) in en_of:
        out.append(en_of[na(artist)])
    return out


def same_artist(want, *have):
    hs = [na(h) for h in have if h]
    for w in names_of(want):
        if w == "" or any(w == h or (len(w) > 1 and w in h) or (len(h) > 2 and h in w) for h in hs):
            return True
    return False


last = 0.0


def get(url):
    global last
    key = os.path.join(CACHE, re.sub(r"[^A-Za-z0-9]+", "_", url)[-190:] + ".json")
    if os.path.exists(key):
        return json.load(open(key, encoding="utf-8"))
    if OFFLINE:
        return None
    for i in range(14):
        time.sleep(max(0, 3.3 - (time.time() - last)))
        last = time.time()
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "changle-song-list/1.0 (+https://changle.ca)"}), timeout=30) as r:
                d = json.loads(r.read().decode("utf-8"))
            json.dump(d, open(key, "w", encoding="utf-8"))
            return d
        except Exception as e:  # noqa: BLE001
            print("  again", str(e)[:80], file=sys.stderr, flush=True)
            time.sleep(60 if "403" in str(e) and i > 7 else 1)  # (from a cloud address every other one is turned away: the next gets in)
    return None


def stores(rec, title, artist):
    s = title + artist
    if rec == "vpop":
        return ["vn", "us"]
    if rec == "kpop" or re.search(r"[가-힯]", s):
        return ["kr", "us"]
    if rec == "jpop" or re.search(r"[぀-ヿ]", s):
        return ["jp"]
    if re.search(r"[㐀-鿿]", s):
        return ["hk", "tw", "cn"] if rec == "canto" else ["tw", "cn", "hk"]
    return ["us", "ca"]


#: singers with several titles still to find: one search brings all their songs
MANY = collections.Counter()


def find(rec, artist, title, the=0):
    want, maybe = nt(title), None
    tries = [(st, False) for st in stores(rec, title, artist)]
    if MANY[(rec, artist)] >= 3 and artist not in ("儿歌", "群星"):
        tries.insert(0, (tries[0][0], True))
    for st, wide in tries:
        who = "" if artist in ("儿歌", "群星") else artist
        term = {"term": artist, "attribute": "artistTerm", "limit": 200} if wide else {"term": f"{title} {who}".strip(), "limit": 40}
        q = urllib.parse.urlencode({**term, "entity": "song", "country": st})
        res = (get("https://itunes.apple.com/search?" + q) or {}).get("results", [])
        short = 40_000 if rec in ("kids", "cny", "xmas", "kids-en", "xmas-en") else 95_000
        ok = []
        for i, x in enumerate(res):
            if x.get("kind") != "song" or not str(x.get("previewUrl", "")).startswith("https://audio-ssl.itunes.apple.com/") or (x.get("trackTimeMillis") or 0) < short:
                continue
            name = x.get("trackName", "")
            who_ok = same_artist(artist, x.get("artistName", ""))
            # (How Do I Live isn't a live one, Bill Medley isn't a medley, and a "Deluxe Version" of an album has the song itself)
            album = re.sub(r"(deluxe|expanded|bonus track|special|anniversary|remastered|international|standard)\s+(edition|version)\)", "", x.get("collectionName", ""), flags=re.I)
            if the and x.get("trackId") != the:
                continue
            if nt(name) != want or (not the and ((SKIP.search(name) and not SKIP.search(title)) or SKIP.search(album) or (SKIP.search(x.get("artistName", "")) and not who_ok))):
                continue
            year = int((x.get("releaseDate") or "9999")[:4])
            ok.append(((0 if who_ok else 1, 0 if x.get("trackExplicitness") != "explicit" else 1, 1 if x.get("collectionArtistName") else 0, year, i), x, st, who_ok))
        ok.sort(key=lambda t: t[0])
        if ok and ok[0][3]:
            return ok[0][1], ok[0][2], True
        if ok and not maybe:
            maybe = (ok[0][1], ok[0][2], False)
    return maybe or (None, None, False)


CATS = [("rock", 4), ("alternative", 4), ("metal", 4), ("folk", 8), ("country", 8), ("hip-hop", 16), ("rap", 16), ("dance", 32), ("electronic", 32), ("r&b", 64), ("soul", 64), ("soundtrack", 128), ("tv ", 128), ("anime", 128), ("musical", 128)]
OLD = {0: 2003, 1: 2000, 2: 2003, 3: 2006, 4: 2006, 5: 2009}


def lang_of(rec, title, artist):
    s = title + artist
    if rec == "vpop":
        return 5
    if rec == "kpop" or re.search(r"[가-힯]", s):
        return 3
    if rec == "jpop" or re.search(r"[぀-ヿ]", s):
        return 4
    if re.search(r"[㐀-鿿]", s):
        return 2 if rec == "canto" else 0
    return 1


def pack(x, store, rec, title, artist, right):
    l = lang_of(rec, title, artist)
    zh = l in (0, 2)
    p = x["previewUrl"]
    p = p[len(PRE):-len(SUF)] if p.endswith(SUF) else p
    m = ART.match(x.get("artworkUrl100", ""))
    y = int((x.get("releaseDate") or "0000")[:4] or 0)
    genre = str(x.get("primaryGenreName", "")).lower()
    k = 0
    for w, b in CATS:
        if w in genre:
            k |= b
    if not k & ~128:
        k |= 2
    if y and y < OLD.get(l, 2003):
        k |= 1
    if rec in ("screen", "screen-en"):
        k |= 128
    name = artist if right and artist not in ("儿歌", "群星") else x["artistName"]
    if zh:
        name = t2s(name)
    shown = x["trackName"]
    if zh:
        shown = t2s(shown)
    for rx in (r"\s*[\(（\[【《〈].*?[\)）\]】》〉]", r"\s+-\s+.*$"):
        c = re.sub(rx, "", shown).strip()
        if c and not (l == 1 and re.match(r"^[\(\[]", shown)):
            shown = c
    if l == 1:
        shown = title
    g = gender[na(name)].most_common(1)[0][0] if gender.get(na(name)) else 0
    return [x["trackId"], shown, name, "", l, y, p, f"{m.group(1)}|{m.group(2)}" if m else "", store, 0, k, g]


ids = {r[0] for r in rows}
have = {}      # record -> ids
new = {}       # id -> row
lost = []
ORDER = ["hits", "ktv", "y2k", "viral", "love", "canto", "gold", "en", "throwback", "kpop", "jpop", "screen", "xmas", "nye", "kids", "cny", "vpop",
         "both", "hits-en", "ktv-en", "y2k-en", "viral-en", "love-en", "screen-en", "kids-en", "xmas-en", "nye-en", "classic-en"]
only = [a for a in sys.argv[1:] if not a.startswith("--")]
kept = json.load(open(os.path.join(HERE, "records", "ids.json"), encoding="utf-8"))
for rec in ORDER:
    path = os.path.join(HERE, "records", rec + ".txt")
    if only and rec not in only:
        have[rec] = kept.get(rec, [])  # (asked about one record: the others stay as they are)
        continue
    got = have.setdefault(rec, [])
    for line in open(path, encoding="utf-8"):
        if ":" in line and not line.startswith("#"):
            a, ts = line.strip().split(":", 1)
            MANY[(rec, a)] += sum(1 for t in ts.split("|") if t.strip() and not any(same_artist(a, r[2], r[3]) for r in by_title.get(nt(t), [])))
    for line in open(path, encoding="utf-8"):
        line = line.strip()
        if not line or line.startswith("#") or ":" not in line:
            continue
        artist, titles = line.split(":", 1)
        if artist.count("(") == 0 and line.startswith("Berlin"):
            pass
        for title in (t.strip() for t in titles.split("|")):
            if not title:
                continue
            title, _, the = title.partition(" @")
            mine = [r for r in by_title.get(nt(title), []) if same_artist(artist, r[2], r[3])]
            if mine:
                # (the earliest, and the singer's own rather than a duet)
                mine.sort(key=lambda r: (na(r[2]) not in names_of(artist), r[5] or 9999))
                if mine[0][0] not in got:
                    got.append(mine[0][0])
                continue
            x, st, right = find(rec, artist, title, int(the or 0))
            if not x:
                lost.append((rec, artist, title, "nothing"))
                continue
            if not right:
                lost.append((rec, artist, title, f"only by {x['artistName']} ({x['trackName']}, {str(x.get('releaseDate'))[:4]}, {x['trackId']})"))
                if artist not in ("儿歌", "群星"):
                    continue
            if x["trackId"] not in ids:
                row = pack(x, st, rec, title, artist, right)
                new[row[0]] = row
                ids.add(row[0])
                by_title[nt(row[1])].append(row)
            if x["trackId"] not in got:
                got.append(x["trackId"])
    print(rec, len(got), flush=True)

json.dump({"records": have, "new": list(new.values()), "lost": lost}, open(os.path.join(CACHE, "result.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print("new songs", len(new), "not found", len(lost))
for x in lost:
    print("  -", *x)
if WRITE:
    json.dump(have, open(os.path.join(HERE, "records", "ids.json"), "w"), separators=(",", ":"))
    src = open(SONGS, encoding="utf-8").read()
    at = src.rindex("];")
    src = src[:at] + "".join("  " + json.dumps(r, ensure_ascii=False, separators=(",", ":")) + ",\n" for r in new.values()) + src[at:]
    open(SONGS, "w", encoding="utf-8").write(src)
