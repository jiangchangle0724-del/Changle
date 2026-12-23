"""The type 一本正经's dictionaries are printed in (src/party/straightface/type/): 思源宋体 Noto Serif SC
(OFL 1.1, the licence lies next to it), cut down to what the game prints. An iPhone has no 宋体 of its own and
set every Chinese headword in its interface's face; so do most Android phones, and Windows has a thin one.

    pip install fonttools brotli jieba opencc-python-reimplemented
    python scripts/serious_font.py [folder with NotoSerifSC-Black.otf and NotoSerifSC-Medium.otf]

song.woff2        every character in the cards' words (src/data/straightface.ts) and in the picture's title:
                  fetched as the game opens
song-note.woff2   〔动〕〔名〕〔形〕, lighter, under a name of its own: nothing else is set in it
song-01 … .woff2  what people bring themselves: their names, the words they set, the cards added in the back
                  office. Names' characters first, then the common ones, simplified and traditional; a phone
                  fetches the few it needs (song-more.css, asked for once a round is on)

Run it again after adding cards: a character that isn't in the first file comes from the others a moment later,
and tests/straightface.test.ts says so."""
import hashlib, os, re, sys, urllib.request
from collections import Counter

from fontTools import subset

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(SITE, "src/party/straightface/type")
URL = "https://raw.githubusercontent.com/notofonts/noto-cjk/main/Serif/"
FROM = sys.argv[1] if len(sys.argv) > 1 else os.path.join(SITE, "scripts/art/out")
EACH = 150  # characters in one of the files of names

# what people here call themselves and each other, the likeliest first (jieba's list of names is mostly history's)
NAMES = (
    "小大老阿美强刚伟军磊洋勇涛超明杰鹏飞鑫波斌辉健峰锋凯昊旭晨阳晖晗昕晴晶睿智哲翰博文彬彦宸宇宁宏宝家豪俊乐天佑佳倩丹冰毛豆果圆团糖桃喵汪猫咪兔熊狗猪鱼虎龙马牛羊鸡猴鼠蛇"
    "梓涵子轩浩然雨欣怡一诺诗航嘉思琪梦瑶雪婷晓敏静丽娜娟芳燕玲颖莉莎薇琳媛茜蕾菲雯霞艳萍红梅兰竹菊慧洁莹瑾瑜璇琦瑞珊珍珠玥珑璐瑛琼瑄妮妍娅媚娇婧婕嫣彤悦怜恬恺悠惠懿姗姝婉芷若萱芸芊茵荷莲蓉蓓蔓薛蝶岚峻岩川江河海淼淇清润泽源潇澜瀚灏"
    "桐梧桉桦楠楚榕樱橘沐沫泓泊洛洲浅浔淳淇渝渔溪煦熙瓒甜甯甄畅皓盈睦矜砚硕祁祖祥禾秀穆竣章童笑笙筱简粲素纯纾绍绮绵维绯群羽翔翠翰耀聪肃胜胤臻舒舟艺艾芙芝芬芮芯苏若范茵荣荻莞菁菀菊菱葵蒙蓝薪行衡裕言语诚谦豫贤越跃迪迎逗逸道邦郁郡采野金钊钦钧铁铃铎铠铮铭锐锡锦镇镜闻陶隽雁雅零霄青靖韵顺颂颐颜饶馨香骄骏鸣鸾鸿默齐"
    "陈张黄刘赵吴孙周徐朱胡林郭何高罗郑梁谢宋唐许邓冯韩曹曾彭肖蔡潘田董袁于余叶蒋杜苏魏程吕丁沈任姚卢傅钟崔汪范陆廖石戴贾韦夏邱方侯邹孟秦白阎段雷钱汤尹黎易常武乔贺赖龚温史顾严万康伍施洪季庄聂"
    "妈爸爷奶哥姐妹弟叔姨舅嫂公主王子女男孩宝贝亲爱同学师傅先生太仙人神医生经理班长队胖瘦高矮帅酷萌呆傻笨乖甜酸辣咸茶酒咖啡奶包子饺面米粥饼干薯葱姜蒜椒瓜柠檬橙柚莓葡萄蜜"
    "星月辰云风霜露虹阳光夜春夏秋冬东南西北京沪粤川湘鄂闽台港温哥华列治本拿比多伦加国枫叶"
)
OLD_NAMES = (
    "陳張黃劉趙吳孫馬許鄭謝馮鄧蕭葉蘇盧蔣賈鍾譚陸範齊顏龔萬錢湯賴喬賀龍偉強軍傑鵬飛輝剛凱曉麗娜艷蘭瓊瑩靜穎慧詠詩儀鳳寶貝樂圓團媽爺師貓龜魚鳥雞豬嘯閔關聖學藝榮華國維綺紅綠紫純經緯緣織繡纓"
    "澤淵濤瀟瀾鴻鶴鷹鶯鈴鈺銘銳錦鑫鏡鐘鐵銀璦瑋璿瓏祿禮禎騰驕驊駿驍嬌嬋娟孃嫻孌婭晉暉曄曇東棟樺檸檳歐歡氣淺淨漢灣煒煥燁燦燈爾獅獨獻瑪畢異當畫發皚盈盤睜競筆節簡籃紀紹細絲絡綿聰聲職膽臉與興舊莊萊蓮蔔藍蘊蘿"
    "蝦蟬蟲螢蠟衛裡覺親觀詞語誠請諾講謹識譽讚豐貞貴賢賽贊趣車軒輕輪達遠適選還邊鄉鄔釗長門開間閃閨閻際陽隊階隨隱雙雞離雲電霧頂順預頭題顧風飄飯飽餅館駒騎騷驚體髮鬍鬧鬱鮑鮮鯨鳴鴨麥點齡"
)
# (in names, and not in the ordinary lists)
RARE = "祎喆翀昇堃珺玘暐煊琮晞旸旻昉暄曦彧倢妤婳峯崟愷洢湉漪祺贇赟鄢钰镕靓韫韬飏骞骐鹂焱炫烨煜熠燚玮琰琛珂珏珩瑗瑶璟璨甯禛翊翎聿芃芮茉茗荃莜菡葳蕙蘅谌逸遥邕铄锦锴阡霏霖霁颀骁鸢鹭鹤麒麟黛"
# (this is a game of rare words: what people set are the ones nobody can read)
ODD = "龘靐齉爩叆叇饕餮魑魅魍魉犇猋骉麤毳淼焱垚鱻羴嘦孬甭囧槑尛砳嫑巭孨嘂玊朤奤奣囍烎兲靁耄耋囹圄龃龉踟蹰氤氲旮旯貔貅觊觎沆瀣罄彳亍踽跹蹒跚蘸尬尴邋遢懵龌龊倥偬噱媸妍桎梏箴囤鳏寡睚眦谶纰缪蟊贼耒耜榫卯牝牡鬈髫齁齆齇蠼螋蹀躞麀麂鬯鬻爨黼黻罹"
MARKS = "，。、：；！？《》「」『』（）〔〕【】～％＆＋"
TITLES = "今晚词典一本正经"
NOTES = "动名形副叹〔〕"  # (small enough to travel inside the stylesheet)


def source(weight):
    at = os.path.join(FROM, f"NotoSerifSC-{weight}.otf")
    if not os.path.exists(at):
        os.makedirs(FROM, exist_ok=True)
        urllib.request.urlretrieve(f"{URL}SubsetOTF/SC/NotoSerifSC-{weight}.otf", at)
    print(os.path.basename(at), hashlib.sha256(open(at, "rb").read()).hexdigest()[:16])
    return at


def cut(src, chars, name):
    o = subset.Options()
    o.flavor, o.hinting, o.layout_features, o.desubroutinize = "woff2", False, [], True
    o.name_IDs = [0, 1, 2, 13, 14]
    f = subset.load_font(src, o)
    have = set(f.getBestCmap())
    got = sorted({ord(c) for c in chars} & have)
    s = subset.Subsetter(o)
    s.populate(unicodes=got)
    s.subset(f)
    out = os.path.join(OUT, name)
    subset.save_font(f, out, o)
    print(name, len(got), "characters", round(os.path.getsize(out) / 1024, 1), "KB", "missing: " + "".join(sorted(c for c in set(chars) if ord(c) not in have)) if set(map(ord, chars)) - have else "")
    return got


def ranges(points):
    out, a, b = [], None, None
    for p in points:
        if a is not None and p == b + 1:
            b = p
            continue
        if a is not None:
            out.append((a, b))
        a = b = p
    out.append((a, b))
    return ", ".join(f"U+{a:x}" if a == b else f"U+{a:x}-{b:x}" for a, b in out)


def face(name, weight, points, family="Changle Song"):
    return f'''@font-face {{
  font-family: "{family}";
  font-weight: {weight};
  src: url("./{name}") format("woff2");
  font-display: swap;
  unicode-range: {ranges(points)};
}}
'''


def han(text):
    return [c for c in text if "\u3400" <= c <= "\u9fff"]


def common():
    """Characters by how often they turn up: in Chinese at large, and in its names (jieba's dictionary)."""
    import jieba, opencc

    at_large, in_names = Counter(), Counter()
    for line in open(os.path.join(os.path.dirname(jieba.__file__), "dict.txt"), encoding="utf8"):
        word, n, kind = line.split(" ")
        for c in han(word):
            at_large[c] += int(n)
            if kind.startswith("nr"):
                in_names[c] += int(n)
    old = {}
    for line in open(os.path.join(os.path.dirname(opencc.__file__), "dictionary/STCharacters.txt"), encoding="utf8"):
        new, olds = line.rstrip("\n").split("\t")
        old[new] = [c for c in olds.split(" ") if c != new]
    first = [c for c, _ in at_large.most_common(4000)]
    everyday = [bytes((r, k)).decode("gb2312", "ignore") for r in range(0xB0, 0xF8) for k in range(0xA1, 0xFF)]
    return {
        "names": [c for c, _ in in_names.most_common(900)],
        "first": first,
        "old": [o for c in first[:2400] for o in old.get(c, [])],
        "rest": sorted((c for c in everyday if c), key=lambda c: -at_large[c]),  # GB 2312, whole
    }


os.makedirs(OUT, exist_ok=True)
black, medium = source("Black"), source("Medium")
cards = open(os.path.join(SITE, "src/data/straightface.ts"), encoding="utf8").read()
terms = re.findall(r'term: \{ zh: "((?:[^"\\]|\\.)*)", en: "((?:[^"\\]|\\.)*)"', cards)
assert len(terms) > 390, f"only {len(terms)} cards found"
words = set(han("".join(z + e for z, e in terms))) | set(TITLES) | set(MARKS)

css = "/* Written by scripts/serious_font.py. 思源宋体, as much of it as the cards' words need. */\n"
css += face("song.woff2", 900, cut(black, words, "song.woff2"))
css += face("song-note.woff2", 500, cut(medium, NOTES, "song-note.woff2"), "Changle Song Note")
open(os.path.join(OUT, "song.css"), "w", encoding="utf8").write(css)

c = common()
order = list(dict.fromkeys(x for x in [*NAMES, *RARE, *c["names"][:300], *OLD_NAMES, *c["names"], *c["first"], *c["old"], *ODD, *c["rest"]] if x not in words))
more = "/* Written by scripts/serious_font.py. 思源宋体 for what people bring themselves: a phone fetches the files it has characters of. */\n"
files = max(1, round(len(order) / EACH))
for i in range(files):
    name = f"song-{i + 1:02d}.woff2"
    more += face(name, 900, cut(black, order[i * EACH : None if i == files - 1 else (i + 1) * EACH], name))
open(os.path.join(OUT, "song-more.css"), "w", encoding="utf8").write(more)
licence = os.path.join(OUT, "OFL-NotoSerifSC.txt")
if not os.path.exists(licence):
    urllib.request.urlretrieve(URL + "LICENSE", licence)
print(len(words), "characters in the words;", len(order), "more;", round(sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) / 1024), "KB in all")
