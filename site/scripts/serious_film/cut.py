"""Puts the takes together: cuts on the beat, the game's sounds where it asked for them, and the band (README.md).

usage: python3 scripts/serious_film/cut.py out.mp4 [--stems]
"""
import base64
import json
import re
import subprocess
import sys
import wave

from stage import BASE, OUT
from playwright.sync_api import sync_playwright

BEAT = 0.38
ORDER = ["hook", "table", "means", "book", "blank", "end"]
T = {n: json.load(open(f"{OUT}/{n}.json")) for n in ORDER}
FPS = T["hook"]["fps"]


def fr(s):
    return round(s * FPS)


def when(take, name):
    return next(s[0] for s in T[take]["sounds"] if s[2] == name)


def render(events, plan, out, only=None):
    with sync_playwright() as p:
        b = p.chromium.launch()
        g = b.new_page()
        g.on("pageerror", lambda e: print("ERR", str(e)[:300]))
        g.goto(BASE + "/scripts/serious_film/sound.html")
        g.wait_for_function("() => window.__render")
        r = g.evaluate("([a, b, c]) => window.__render(a, b, c)", [events, plan, only])
        b.close()
    w = wave.open(out, "wb")
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(48000)
    w.writeframes(base64.b64decode(r["pcm"]))
    w.close()
    print(only or "all", "loudest", round(r["top"], 3), "trouble:" if r["said"] else "", r["said"][:5])


# the golden book is five beats old when the meaning comes; everything after it is in bars of four from there
gold = when("table", "truth") + 0.18
at = {"hook": 0, "table": fr(6 * BEAT)}
at["means"] = at["table"] + fr(gold + 5 * BEAT)
major = at["means"] / FPS
at["book"] = fr(major + 12 * BEAT)
at["blank"] = fr(major + 18 * BEAT)
at["end"] = fr(major + 24 * BEAT)
total = fr(major + 32 * BEAT + 1.0)
ends = [at[n] for n in ORDER[1:]] + [total]
events, chain, ins = [], [], []
for i, n in enumerate(ORDER):
    L, have = ends[i] - at[n], T[n]["frames"]
    print(f"{n}: from {at[n] / FPS:.2f} s, {L / FPS:.2f} s ({L} frames of {have})")
    assert have >= L - 1, (n, have, L)
    ins += ["-i", f"{OUT}/{n}.mkv"]
    chain.append(f"[{i}:v]trim=end_frame={L},setpts=PTS-STARTPTS[v{i}]")
    was = {}
    for t, kind, name, args in T[n]["sounds"]:
        key = (kind, name, json.dumps(args))
        # (the development server runs an effect twice as it begins)
        if t < L / FPS and name not in ("tap", "yourTurn") and t - was.get(key, -9) > 0.05:
            events.append([at[n] / FPS + t, kind, name, args])
        was[key] = t
table = at["table"] / FPS
plan = {"seconds": total / FPS + 0.4, "talk": table, "count": table + 20 * BEAT, "point": table + 26 * BEAT, "gavel": table + when("table", "gavel"), "truth": table + gold, "major": major}
if "--stems" in sys.argv:
    for w in ("bass", "pizz", "mar", "reed", "wood", "brush", "kick", "pad", "game"):
        o = f"{OUT}/stem-{w}.wav"
        render(events, plan, o, w)
        r = subprocess.run(["ffmpeg", "-hide_banner", "-i", o, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
        moment = [float(x) for x in re.findall(r" M:\s*(-?[\d.]+)", r)]
        print(f"   {w}: on average {re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1]}, loudest moment {max(moment)}")
    sys.exit()
render(events, plan, f"{OUT}/sound.wav")
sec = total / FPS
chain.append("".join(f"[v{i}]" for i in range(len(ORDER))) + f"concat=n={len(ORDER)}:v=1:a=0,format=yuv420p[v]")
chain.append(f"[{len(ORDER)}:a]atrim=end={sec},afade=t=out:st={sec - 0.25}:d=0.25,loudnorm=I=-14:TP=-2:LRA=11,aresample=48000,alimiter=limit=0.8:level=false[a]")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *ins, "-i", f"{OUT}/sound.wav", "-filter_complex", ";".join(chain), "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-profile:v", "high", "-r", str(FPS), "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", sys.argv[1]], check=True)
print(sys.argv[1], round(sec, 2), "s")
