"""The three takes one after another, the first one's tune going on under the second (README.md).

usage: python3 scripts/tune_film/cut.py out.mp4
"""
import subprocess, sys
from tape import OUT as D
A, B, C = 11.4, 3.5, 3.05      # (the last one stops before the stamp for last place, which is heard and not seen here)
out = sys.argv[1]; total = A + B + C
f = (f"[0:v]setpts=PTS-STARTPTS[v0];[1:v]setpts=PTS-STARTPTS[v1];[2:v]trim=duration={C},setpts=PTS-STARTPTS[v2];[v0][v1][v2]concat=n=3:v=1:a=0,format=yuv420p[v];"
     f"[3:a]atrim=start=0.5:end={0.5 + A + B + 0.3},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st={A + B - 0.35}:d=0.6[a0];"
     f"[4:a]atrim=start=0.3:end={0.3 + B},asetpts=PTS-STARTPTS,volume=1.6,adelay={round(A * 1000)}:all=1[a1];"
     f"[5:a]atrim=start=4.0:end={4.0 + C},asetpts=PTS-STARTPTS,adelay={round((A + B) * 1000)}:all=1[a2];"
     f"[a0][a1][a2]amix=inputs=3:duration=longest:normalize=0,atrim=end={total},afade=t=out:st={total - 0.4}:d=0.4,loudnorm=I=-15:TP=-1.5:LRA=11,aresample=48000[a]")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *sum((["-i", f"{D}/{x}.mkv"] for x in "abc"), []), *sum((["-i", f"{D}/{x}.wav"] for x in "abc"), []), "-filter_complex", f, "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-profile:v", "high", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out], check=True)
print(out, total, "s")
