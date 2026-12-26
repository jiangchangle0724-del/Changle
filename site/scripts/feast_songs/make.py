"""Make a feast's songs: `python make.py newyear [id ...]` (all of its songs without a name; needs what
../freeze_songs/README.md says, but not Surge). Each is one MP3 in public/sounds/newyear, named by what's in it;
src/lib/feastFiles.ts lists those of every feast. A file opens with a click a moment before the first beat, so a phone
knows where the song starts (party/freeze/tape.ts)."""
import hashlib, json, os, re, sys, types

import numpy as np

import band  # (first: it stands in for the synthesizer that isn't played)
import session, studio
import pedalboard as pb

SITE = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
FEASTS = ("xmas", "newyear", "cny")
LIST = os.path.join(SITE, "src/lib/feastFiles.ts")

import importlib, importlib.util

spec = importlib.util.spec_from_file_location("freeze_make", os.path.join(band.FREEZE, "make.py"))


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


def make(feast, songs, id, wav=None):
    g = songs[id]
    out = os.path.join(SITE, "public/sounds", feast)
    os.makedirs(out, exist_ok=True)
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
    sys.modules.setdefault("songs", types.ModuleType("songs"))  # (木头人蹦迪's own aren't made here)
    spec.loader.exec_module(fm)
    fm.KBPS = 112
    data = fm.mp3(y)
    name = f"{id}-{hashlib.sha1(data).hexdigest()[:8]}.mp3"
    for old in os.listdir(out):
        if re.fullmatch(rf"{id}-[0-9a-f]{{8}}\.mp3", old) and old != name:
            os.remove(os.path.join(out, old))
    open(os.path.join(out, name), "wb").write(data)
    print(f"    {name} {len(data) / 1e6:.2f} MB", flush=True)
    return {"file": f"/sounds/{feast}/{name}", "secs": round(y.shape[1] / studio.SR, 6)}


def listed():
    """every feast's songs as they were last made"""
    try:
        text = open(LIST, encoding="utf8").read()
    except FileNotFoundError:
        return {}
    return {(m[2], m[1]): {"line": m[0]} for m in re.finditer(r'  \{ id: "(\w+)".*?file: "/sounds/(\w+)/[^"]+", secs: [\d.]+ \},', text)}


def write(have):
    """`have`: (feast, id) and its line"""
    with open(LIST, "w", encoding="utf8") as f:
        f.write("/** Written by scripts/feast_songs/make.py: each feast's songs, in the order they stand there. `calm`: for mornings and late at night. */\n")
        f.write("export type Recorded = { id: string; zh: string; en: string; calm: boolean; file: string; secs: number };\n")
        for feast in FEASTS:
            f.write(f"export const {feast.upper()}_FILES: Recorded[] = [\n")
            order = list(importlib.import_module(feast).SONGS)
            for (_, _id), x in sorted(((k, x) for k, x in have.items() if k[0] == feast and k[1] in order), key=lambda q: order.index(q[0][1])):
                f.write(x["line"] + "\n")
            f.write("];\n")


if __name__ == "__main__":
    feast = sys.argv[1]
    songs = importlib.import_module(feast).SONGS
    have = listed()
    ids = [a for a in sys.argv[2:] if not a.startswith("--")] or list(songs)
    wavs = next((a[6:] for a in sys.argv if a.startswith("--wav=")), None)
    for id in ids:
        x = make(feast, songs, id, f"{wavs}/{id}.wav" if wavs else None)
        g = songs[id]
        have[(feast, id)] = {"line": f'  {{ id: {json.dumps(id)}, zh: {json.dumps(g["zh"], ensure_ascii=False)}, en: {json.dumps(g["en"])}, calm: {str(g["calm"]).lower()}, file: {json.dumps(x["file"])}, secs: {x["secs"]} }},'}
        write(have)
