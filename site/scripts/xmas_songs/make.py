"""Make the site's Christmas songs: `python make.py [id ...]` (all of them without a name; needs what ../freeze_songs/README.md
says, but not Surge). Each is one MP3 in public/sounds/xmas, named by what's in it; src/lib/carolFiles.ts lists them.
A file opens with a click a moment before the first beat, so a phone knows where the song starts (party/freeze/tape.ts)."""
import hashlib, json, os, re, sys

import numpy as np

import songs  # (first: it stands in for the synthesizer that isn't played)
import session, studio
import pedalboard as pb

SITE = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
OUT = os.path.join(SITE, "public/sounds/xmas")
LIST = os.path.join(SITE, "src/lib/carolFiles.ts")

sys.path.insert(0, songs.FREEZE)
import importlib.util

spec = importlib.util.spec_from_file_location("freeze_make", os.path.join(songs.FREEZE, "make.py"))


def soft_master(x, target=-17.0, ceiling=-1.5):
    """a quiet song stays quiet: a little glue, nothing pushed towards a dance record's shape"""
    x = studio.mono_below(studio.hp(x, 32), 110)
    x = pb.Pedalboard([pb.HighShelfFilter(6500, 1.5), pb.Compressor(threshold_db=-24, ratio=1.6, attack_ms=30, release_ms=260)])(studio.level(x, -20).astype(np.float32), studio.SR)
    y = studio.level(x, target)
    p = studio.peak_true(y)
    if p > studio.db(ceiling):  # (the odd plucked string standing up out of it)
        y = np.tanh(y / studio.db(ceiling) * 0.9) / 0.9 * studio.db(ceiling)
        y = studio.level(y.astype(np.float32), target)
        y = y * min(1, studio.db(ceiling) / studio.peak_true(y))
    return y.astype(np.float32)


def make(id, wav=None):
    g = songs.SONGS[id]
    s = session.Session(g["bpm"], g.get("swing", 0))
    g["make"](s)
    was = session.master
    if g["calm"]:
        session.master = lambda x, target: soft_master(x)
    y, st = s.mix(-17.0 if g["calm"] else -14.0)
    session.master = was
    session.report(id, y, st)
    if wav:
        import soundfile as sf

        sf.write(wav, y.T, studio.SR)
    fm = importlib.util.module_from_spec(spec)
    sys.modules.setdefault("songs", songs)
    spec.loader.exec_module(fm)
    fm.KBPS = 112
    data = fm.mp3(y)
    name = f"{id}-{hashlib.sha1(data).hexdigest()[:8]}.mp3"
    for old in os.listdir(OUT):
        if re.fullmatch(rf"{id}-[0-9a-f]{{8}}\.mp3", old) and old != name:
            os.remove(os.path.join(OUT, old))
    open(os.path.join(OUT, name), "wb").write(data)
    print(f"    {name} {len(data) / 1e6:.2f} MB", flush=True)
    return {"file": f"/sounds/xmas/{name}", "secs": round(y.shape[1] / studio.SR, 6)}


def listed():
    try:
        text = open(LIST, encoding="utf8").read()
    except FileNotFoundError:
        return {}
    return {m[1]: {"file": m[2], "secs": float(m[3])} for m in re.finditer(r'id: "(\w+)".*?file: "([^"]+)", secs: ([\d.]+)', text)}


def write(all):
    with open(LIST, "w", encoding="utf8") as f:
        f.write("/** Written by scripts/xmas_songs/make.py: the carols, in the order they were made. `calm`: for mornings and late at night. */\n")
        f.write("export type Carol = { id: string; zh: string; en: string; calm: boolean; file: string; secs: number };\n")
        f.write("export const CAROL_FILES: Carol[] = [\n")
        for id, g in songs.SONGS.items():
            if id in all:
                f.write(f'  {{ id: {json.dumps(id)}, zh: {json.dumps(g["zh"], ensure_ascii=False)}, en: {json.dumps(g["en"])}, calm: {str(g["calm"]).lower()}, file: {json.dumps(all[id]["file"])}, secs: {all[id]["secs"]} }},\n')
        f.write("];\n")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    have = listed()
    ids = [a for a in sys.argv[1:] if not a.startswith("--")] or list(songs.SONGS)
    wavs = next((a[6:] for a in sys.argv if a.startswith("--wav=")), None)
    for id in ids:
        have[id] = make(id, f"{wavs}/{id}.wav" if wavs else None)
        write(have)
