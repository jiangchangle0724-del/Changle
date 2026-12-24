"""「大声念出来」: a vertical film for 小红书 (1080 by 1440). Six lines of 戏精大赏 on the actor's own phone, lit as they are
read, with the show's own sound, and an invitation to read each of them out loud; then the last picture.

    python3 scripts/drama_film/read_aloud.py                 # everything: the takes (15 minutes), the words, the cut
    FPS=6 python3 scripts/drama_film/read_aloud.py           # a rough one
    python3 scripts/drama_film/read_aloud.py cut             # only the cut again, from the takes there are

Lands in site/local-shots/drama-film/read-aloud.mp4 (`OUT=` for another place). The music in it is Kevin MacLeod's
(CC BY 4.0): the last picture says so, and the post has to as well, with the pieces' names.
"""
import base64, json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.normpath(os.path.join(HERE, "..", ".."))
FPS = int(os.environ.get("FPS", "30"))
OUT = os.environ.setdefault("OUT", os.path.join(SITE, "local-shots", "drama-film"))
ONLY = sys.argv[1:]
FX = os.path.join(SITE, "public/sounds/drama/fx")

# a take of its own (what happens when is as in takes.py's STORIES), the part of it that's in the film, and the words
# over it: what's between the stars is gold
PIECES = [
    ("kr-hoesik-card", {"on": 3, "secs": 9.5, "next": []}, 1.25, 9.1, "开声音，*大声念*这一句"),
    ("crime-museum-squeak", {"on": 3, "secs": 10, "next": []}, 2.0, 9.4, "下一句，你是*馆长*"),
    ("show-talent-mute", {"on": 2, "secs": 10.5, "next": []}, 2.0, 10.1, "这句最难：*别笑场*"),
    ("solo-royal-decree", {"on": 1, "secs": 9, "next": []}, 2.0, 7.7, "拖长音，*宣圣旨*"),
    ("family-new-year-dumplings", {"on": 3, "secs": 9.5, "next": []}, 2.0, 8.7, "你是奶奶，*凶一点*"),
    ("twist:family-new-year-dumplings", {"on": 3, "secs": 11.5, "at": 2, "next": [0.8]}, 0.35, 11.3, "演到一半，*剧情反转*"),
]
END, LAST = 3.9, ("念出声的你，", "已经会演戏了", "戏精大赏", "155 个剧本，手机一句一句给台词", "三个人，一部手机，今晚就开演", "音乐：Kevin MacLeod，CC BY 4.0，有剪辑")
# who takes the bow in the last picture: the part, whose face, their colour, how they look, their arms
BOW = [("组长", "p0", "#ff5fa2", "scared", [40, 0]), ("馆长", "m2", "#4be38f", "angry", [0, 55]), ("奶奶", "g3", "#b57bff", "angry", [70, 70]), ("传旨太监", "p4", "#4be38f", "laugh", [120, 120]), ("主持人", "q5", "#4aa8ff", "shy", [0, 60])]


def takes():
    sys.argv = [sys.argv[0], "phone"]
    sys.path.insert(0, HERE)
    import takes as film
    from playwright.sync_api import sync_playwright
    film.STORIES.update({story: do for story, do, *_ in PIECES})
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        for story, do, *_ in PIECES:
            print(story, flush=True)
            film.Act(b, story, before=9.5 if do.get("at") else 5.0).go()
        b.close()


def bows():
    """The game's own paper puppets, drawn by the game's own code."""
    ts = "import { lookFor, puppetSvg } from './src/party/drama/puppetArt'; const o = []; for (const [r, w, c, m, a] of %s as any[]) o.push(puppetSvg(lookFor({ zh: r, en: r }, w, c), m, true, a)); console.log(JSON.stringify(o));" % json.dumps(BOW, ensure_ascii=False)
    at = os.path.join(SITE, "bows.tmp.ts")
    open(at, "w", encoding="utf8").write(ts)
    try:
        return json.loads(subprocess.run(["npx", "tsx", at], cwd=SITE, check=True, capture_output=True, text=True).stdout)
    finally:
        os.remove(at)


CSS = """*{margin:0;box-sizing:border-box} body{width:1080px;font-family:'Noto Sans CJK SC','Noto Sans SC','PingFang SC',sans-serif}
.cap{width:1080px;height:198px;display:grid;place-items:center} .cap b{font-weight:900;font-size:74px;line-height:1.1;letter-spacing:.02em}
.cap b,h2{color:#fff4d6;-webkit-text-stroke:14px #1a0b26;paint-order:stroke fill;filter:drop-shadow(0 6px 0 rgba(0,0,0,.45))} .cap i{font-style:normal;color:#ffc94a}
.end{position:relative;width:1080px;height:1440px;background:#0f0b21;overflow:hidden;color:#fff4d6;text-align:center}
.end>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scale(1.46);transform-origin:50% 0;filter:brightness(.55) saturate(1.1)}
.end:after{content:'';position:absolute;inset:0;background:radial-gradient(70% 55% at 50% 38%,rgba(255,214,120,.22),transparent 70%),linear-gradient(#0f0b2100 72%,#0f0b21cc 100%)}
.in{position:absolute;inset:0 0 420px;z-index:2;display:grid;align-content:center;justify-items:center;gap:30px}
h1{font-weight:900;font-size:176px;line-height:1.05;letter-spacing:.04em;background:linear-gradient(#fffaf0 10%,#ffc94a 62%,#d08a24);-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 8px 0 rgba(70,14,24,.9))}
h2{font-weight:900;font-size:84px;line-height:1.25} p{font-weight:700;font-size:46px;line-height:1.55;text-shadow:0 2px 10px #000}
.row{position:absolute;z-index:3;left:24px;right:24px;bottom:92px;display:flex;justify-content:space-between;align-items:flex-end}
.row svg{width:226px;height:auto;filter:drop-shadow(0 14px 12px rgba(0,0,0,.55))} .row svg:nth-child(3){width:250px}
small{position:absolute;z-index:2;left:0;right:0;bottom:34px;font-size:24px;color:#fff4d6aa}"""


def words():
    from playwright.sync_api import sync_playwright
    stage = "data:image/webp;base64," + base64.b64encode(open(os.path.join(SITE, "public/drama/stage.webp"), "rb").read()).decode()
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        def shoot(name, w, h, html, clear=False):
            pg.set_viewport_size({"width": w, "height": h})
            pg.set_content(f"<style>{CSS}</style>{html}")
            pg.wait_for_timeout(300)
            pg.screenshot(path=f"{OUT}/{name}.png", omit_background=clear)
        for i, (*_, say) in enumerate(PIECES):
            gold = "".join(f"<i>{x}</i>" if k % 2 else x for k, x in enumerate(say.split("*")))
            shoot(f"say-{i}", 1080, 198, f"<div class=cap><b>{gold}</b></div>", True)
        shoot("mask", 994, 1242, "<style>body{background:#000;width:auto} div{width:994px;height:1242px;background:#fff;border-radius:44px}</style><div></div>")
        a, c, title, d, e, music = LAST
        shoot("last", 1080, 1440, f"<div class=end><img src='{stage}'><div class=in><h2>{a}<br>{c}</h2><h1>{title}</h1><p>{d}<br>{e}</p></div><div class=row>{''.join(bows())}</div><small>{music}</small></div>")
        b.close()


def run(*a):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *a], check=True)


def loud(f, at, long):
    out = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-ss", str(at), "-t", str(long), "-i", f, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float([x for x in out.splitlines() if "I:" in x][-1].split()[1])


def cut():
    code = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "14", "-pix_fmt", "yuv420p", "-r", "30", "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2"]
    parts = []
    for i, (story, _, a, z, _) in enumerate(PIECES):
        take, long = f"{OUT}/phone-{story.replace(':', '-')}", round(z - a, 3)
        # the phone, over itself out of focus, and its words dropping in
        see = (f"[0:v]trim=start={a}:end={z},setpts=PTS-STARTPTS,fps=30,crop=1080:1350:0:190,split[x][y];"
               "[x]scale=270:360:force_original_aspect_ratio=increase,crop=270:360,gblur=sigma=16,scale=1080:1440,eq=brightness=-0.10:saturation=1.2[far];"
               "[y]scale=994:1242:flags=lanczos,format=rgba[p];[2:v]format=gray,loop=-1:1,fps=30[m];[p][m]alphamerge[near];[far][near]overlay=43:190:shortest=1[both];"
               "[1:v]loop=-1:1,fps=30,format=rgba,fade=t=in:st=0:d=0.12:alpha=1[say];[both][say]overlay=0:'0-26*exp(-9*t)*cos(16*t)':shortest=1,format=yuv420p[v];")
        hear = f"[3:a]volume={-16 - loud(take + '.wav', a, long):.2f}dB,afade=t=in:d=0.03,afade=t=out:st={long - 0.06}:d=0.06[a]"
        parts.append(f"{OUT}/part-{i}.mov")
        run("-i", take + ".mkv", "-i", f"{OUT}/say-{i}.png", "-i", f"{OUT}/mask.png", "-ss", str(a), "-t", str(long), "-i", take + ".wav", "-filter_complex", see + hear, "-map", "[v]", "-map", "[a]", "-t", str(long), *code, parts[-1])
    parts.append(f"{OUT}/part-last.mov")
    see = f"[0:v]loop=-1:1,fps=30,scale=2160:2880,zoompan=z='1+0.035*on/{int(END * 30)}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1440:fps=30,format=yuv420p[v];"
    hear = f"[1:a]volume=0.5[g];[2:a]adelay=120|120,volume=0.8[p];[3:a]adelay=350|350,volume=0.6[q];[g][p][q]amix=inputs=3:normalize=0,apad,atrim=0:{END},afade=t=out:st={END - 0.9}:d=0.9[a]"
    run("-i", f"{OUT}/last.png", *sum((["-i", f"{FX}/{x}.mp3"] for x in ("gong", "applause", "crowdcheer")), []), "-filter_complex", see + hear, "-map", "[v]", "-map", "[a]", "-t", str(END), *code, parts[-1])
    open(f"{OUT}/parts.txt", "w").write("".join(f"file '{x}'\n" for x in parts))
    run("-f", "concat", "-safe", "0", "-i", f"{OUT}/parts.txt", "-af", "loudnorm=I=-15:TP=-1.2:LRA=11", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", "30", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", f"{OUT}/read-aloud.mp4")
    print(f"{OUT}/read-aloud.mp4")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for name, do in (("takes", takes), ("words", words), ("cut", cut)):
        if not ONLY or name in ONLY:
            do()
