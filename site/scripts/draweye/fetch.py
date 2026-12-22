"""团子's eye, 1 of 3: the drawings it learns from (你画我猜's 画给团子猜; site/src/party/draw/eye.ts).

The first few MB of every kind in classes.txt from the Quick, Draw! dataset (Google, CC BY 4.0,
https://github.com/googlecreativelab/quickdraw-dataset), packed small: 1.5 GB comes down, 600 MB stays.
A line of classes.txt is our name for it | the dataset's names, one or several | 中文 | English | may it
be asked for (1) or only guessed (0).

usage, in an empty folder of your own with classes.txt, raster.c, train.py and export.py beside it:
  python3 fetch.py            (data/*.npz, about ten minutes)
  gcc -O3 -march=native -ffast-math -shared -fPIC -fopenmp raster.c -o raster.so -lm
  python3 train.py            (net.pt, about four hours on two cores)
  python3 export.py <site>    (eye.bin, drawEye.ts and the test's drawings, into that site folder)
then npx tsx tests/draweye.test.ts there.
"""
import concurrent.futures as cf
import json, os, urllib.parse, urllib.request
import numpy as np

BASE = "https://storage.googleapis.com/quickdraw_dataset/full/simplified/"
MB = 1 << 20


def grab(name, mb):
    url = BASE + urllib.parse.quote(name) + ".ndjson"
    for _ in range(4):
        try:
            req = urllib.request.Request(url, headers={"Range": f"bytes=0-{int(mb * MB) - 1}"})
            return urllib.request.urlopen(req, timeout=60).read()
        except Exception as e:
            err = e
    raise err


def one(line):
    ours, theirs, *_ = line.rstrip("\n").split("|")
    out = f"data/{ours.replace(' ', '_')}.npz"
    if os.path.exists(out):
        return ours, -1
    theirs = theirs.split(",")
    pts, line_ends, drawing_ends, points, strokes = [], [], [], 0, 0
    for name in theirs:
        for row in grab(name, 6.0 / len(theirs) + (0.6 if len(theirs) > 1 else 0)).split(b"\n")[:-1]:
            try:
                d = json.loads(row)
            except ValueError:
                continue
            if not d.get("recognized") or not 3 <= sum(len(s[0]) for s in d["drawing"]) <= 400:
                continue
            for s in d["drawing"]:
                pts.append(np.stack([np.array(s[0], np.uint8), np.array(s[1], np.uint8)], 1))
                points += len(s[0])
                line_ends.append(points)
                strokes += 1
            drawing_ends.append(strokes)
    np.savez(out, pts=np.concatenate(pts), send=np.array(line_ends, np.int32), dend=np.array(drawing_ends, np.int32))
    return ours, len(drawing_ends)


if __name__ == "__main__":
    os.makedirs("data", exist_ok=True)
    with cf.ThreadPoolExecutor(6) as pool:
        for name, n in pool.map(one, open("classes.txt").read().strip().split("\n")):
            print(name, "already here" if n < 0 else n, flush=True)
