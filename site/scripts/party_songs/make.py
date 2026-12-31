"""Make the celebrations' own songs: `python make.py [id ...]` (needs what ../freeze_songs/README.md says, but not Surge).
Each is one MP3 in public/sounds/party, named by what's in it, and opens with a click a moment before the first beat
(party/freeze/tape.ts). It prints the line that src/online/fire/music.ts wants."""
import hashlib, importlib.util, os, re, sys, types

import songs  # (first: it stands in for the synthesizer that isn't played)
import session, studio

SITE = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
OUT = os.path.join(SITE, "public/sounds/party")

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    spec = importlib.util.spec_from_file_location("freeze_make", os.path.join(songs.band.FREEZE, "make.py"))
    fm = importlib.util.module_from_spec(spec)
    sys.modules["songs"] = types.ModuleType("songs")  # (that one asks for 木头人蹦迪's own list)
    wav = next((a[6:] for a in sys.argv if a.startswith("--wav=")), None)
    for id in [a for a in sys.argv[1:] if not a.startswith("--")] or list(songs.SONGS):
        g = songs.SONGS[id]
        s = session.Session(g["bpm"], g.get("swing", 0))
        g["make"](s)
        y, st = s.mix(-14.0)
        session.report(id, y, st)
        if wav:
            import soundfile as sf

            sf.write(f"{wav}/{id}.wav", y.T, studio.SR)
        spec.loader.exec_module(fm)
        fm.KBPS = 112
        data = fm.mp3(y)
        name = f"{id}-{hashlib.sha1(data).hexdigest()[:8]}.mp3"
        for old in os.listdir(OUT):
            if re.fullmatch(rf"{id}-[0-9a-f]{{8}}\.mp3", old) and old != name:
                os.remove(os.path.join(OUT, old))
        open(os.path.join(OUT, name), "wb").write(data)
        print(f'{id}: {{ file: "/sounds/party/{name}", secs: {round(y.shape[1] / studio.SR, 6)} }}, {len(data) / 1e6:.2f} MB', flush=True)
