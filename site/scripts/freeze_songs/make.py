"""Make 木头人蹦迪's songs: `python make.py [id ...]` (all of them without a name).

Each becomes one MP3 in public/sounds/freeze/songs, named by what's in it (so a changed song is a new file,
and an unchanged one stays in everybody's cache), and src/party/freeze/songFiles.ts lists them. README.md
says what has to be installed. A file is: a moment of silence, a click, CLICK seconds more, the loop, and
the first moment of the loop again: see src/party/freeze/tape.ts for why.
"""
import hashlib, json, os, re, subprocess, sys, tempfile

import numpy as np
import soundfile as sf

import session
import songs
import studio

SITE = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
OUT = os.path.join(SITE, "public/sounds/freeze/songs")
LIST = os.path.join(SITE, "src/party/freeze/songFiles.ts")
LEAD, CLICK, TAIL = 0.04, 0.12, 0.12  # seconds
KBPS = 128


def framed(y):
    """the loop as it goes into the file"""
    sr = studio.SR
    n = round((LEAD + CLICK) * sr)
    head = np.zeros((2, n), dtype=np.float32)
    k = np.arange(-8, 9)
    head[:, round(LEAD * sr) + k] = 0.8 * np.cos(np.pi * k / 18) ** 2
    return np.concatenate([head, y, y[:, : round(TAIL * sr)]], axis=1)


def mp3(y):
    with tempfile.TemporaryDirectory() as d:
        sf.write(f"{d}/a.wav", framed(y).T, studio.SR, subtype="PCM_24")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{d}/a.wav", "-c:a", "libmp3lame", "-abr", "1", "-b:a", f"{KBPS}k", "-compression_level", "0", "-map_metadata", "-1", f"{d}/a.mp3"], check=True)
        return open(f"{d}/a.mp3", "rb").read()


def make(id):
    g = songs.SONGS[id]
    s = session.Session(g["bpm"], g.get("swing", 0))
    g["make"](s)
    y, st = s.mix()
    session.report(id, y, st)
    data = mp3(y)
    name = f"{id}-{hashlib.sha1(data).hexdigest()[:8]}.mp3"
    for old in os.listdir(OUT):
        if re.fullmatch(rf"{id}-[0-9a-f]{{8}}\.mp3", old) and old != name:
            os.remove(os.path.join(OUT, old))
    open(os.path.join(OUT, name), "wb").write(data)
    print(f"    {name} {len(data) / 1e6:.2f} MB")
    return {"file": f"/sounds/freeze/songs/{name}", "secs": round(y.shape[1] / studio.SR, 6), "bars": s.bars, "starts": s.starts}


def listed():
    """what's in the list now"""
    try:
        text = open(LIST, encoding="utf8").read()
    except FileNotFoundError:
        return {}
    return {m[1]: json.loads(re.sub(r"(\w+):", r'"\1":', m[2]).replace('"/sounds', '"/sounds')) for m in re.finditer(r"^  (\w+): (\{.*\}),$", text, re.M)}


def write(all):
    row = lambda v: f'{{ file: {json.dumps(v["file"])}, secs: {v["secs"]}, bars: {v["bars"]}, starts: {json.dumps(v["starts"])} }}'  # noqa: E731
    with open(LIST, "w", encoding="utf8") as f:
        f.write("/** Written by scripts/freeze_songs/make.py: the recorded songs, one loop each. `starts`: the bars a round can start on. */\n")
        f.write("export const SONG_FILES: Record<string, { file: string; secs: number; bars: number; starts: number[] }> = {\n")
        for id in songs.SONGS:
            if id in all:
                f.write(f"  {id}: {row(all[id])},\n")
        f.write("};\n")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    have = listed()
    for id in sys.argv[1:] or songs.SONGS:
        have[id] = make(id)
        write(have)
