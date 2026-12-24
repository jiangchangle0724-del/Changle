"""一人一首's three takes one after another, the beat with no tune under the first (README.md).

usage: python3 scripts/tune_film/ours_cut.py out.mp4
"""
import subprocess, sys
from tape import OUT as D
A, B, C = 5.9, 12.3, 5.0; TAP = 1.05     # (the record goes on: the beat goes with it)
out = sys.argv[1]; T = A + B + C; ms = lambda s: round(s * 1000)
f = (f"[0:v]setpts=PTS-STARTPTS[v0];[1:v]setpts=PTS-STARTPTS[v1];[2:v]setpts=PTS-STARTPTS[v2];[v0][v1][v2]concat=n=3:v=1:a=0,format=yuv420p[v];"
     f"[3:a]atrim=start=0.4:end={0.4 + A},asetpts=PTS-STARTPTS,volume=2.6[a0];"
     f"[4:a]atrim=start=0.4:end={0.4 + B + 0.25},asetpts=PTS-STARTPTS,afade=t=out:st={B - 0.1}:d=0.35,adelay={ms(A)}:all=1[a1];"
     f"[5:a]atrim=start=9.0:end={9.0 + C},asetpts=PTS-STARTPTS,adelay={ms(A + B)}:all=1[a2];"
     f"[6:a]atrim=start=0:end={A + TAP + 0.3},asetpts=PTS-STARTPTS,volume=0.8,afade=t=in:d=0.05,afade=t=out:st={A + TAP}:d=0.3[a3];"
     f"[a0][a1][a2][a3]amix=inputs=4:duration=longest:normalize=0,alimiter=limit=0.95,atrim=end={T},afade=t=out:st={T - 0.5}:d=0.5,loudnorm=I=-15:TP=-1.5:LRA=11,aresample=48000[a]")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *sum((["-i", f"{D}/{x}.mkv"] for x in "abc"), []), *sum((["-i", f"{D}/{x}.wav"] for x in "abc"), []), "-i", f"{D}/bed.wav", "-filter_complex", f, "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-profile:v", "high", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out], check=True)
print(out, T, "s")
