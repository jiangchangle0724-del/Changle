"""Puts the takes together: cuts on the beat, the game's own sounds where it asked for them, and the band (README.md).

usage: python3 scripts/undercover_film/cut.py out.mp4 [--stems]
"""
import sys, wave
from camera import *
def render(seconds,events,sections,marks,out,only=None):
    with sync_playwright() as p:
        b=p.chromium.launch(); g=b.new_page(); g.on("pageerror",lambda e: print("ERR",str(e)[:300])); g.on("console",lambda m: print("console",m.text[:200]) if m.type=="error" else None)
        g.goto(BASE+PAGES+"/sound.html"); g.wait_for_function("()=>window.__render")
        r=g.evaluate("([a,b,c,d,e])=>window.__render(a,b,c,d,e)",[seconds,events,sections,marks,only]); b.close()
    w=wave.open(out,"wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(48000); w.writeframes(base64.b64decode(r["pcm"])); w.close(); print("loudest",round(r["top"],3),"said",r["said"][:5])
D=OUT; BEAT=60/132
T={n:json.load(open(f"{D}/{n}.json")) for n in ("hook","deal","talk","catch","more","end")}; FPS=T["hook"]["fps"]
fr=lambda s: round(s*FPS)
lit=next(s[0] for s in T["catch"]["sounds"] if s[2]=="lampOn")
at={"hook":0,"deal":fr(8*BEAT),"talk":fr(16*BEAT),"catch":fr(32*BEAT)}
R=at["catch"]/FPS+lit+1.0                       # the band is back
at["more"]=fr(R+4*BEAT); at["end"]=fr(R+12*BEAT); total=at["end"]+fr(8*BEAT+.8)
order=["hook","deal","talk","catch","more","end"]; ends=[at[n] for n in order[1:]]+[total]
events=[]; f=[]; ins=[]
for i,n in enumerate(order):
    L=ends[i]-at[n]; have=T[n]["frames"]; print(f"{n}: from {at[n]/FPS:.2f} s, {L/FPS:.2f} s ({L} frames of {have})"); assert have>=L-1,(n,have,L)
    ins+=["-i",f"{D}/{n}.mkv"]; f.append(f"[{i}:v]trim=end_frame={L},setpts=PTS-STARTPTS[v{i}]")
    events+=[[at[n]/FPS+s[0],s[1],s[2],s[3]] for s in T[n]["sounds"] if s[0]<L/FPS and s[2]!="tap"]
sec=total/FPS
sections=[{"at":0,"bars":2,"kind":"tune","from":0},{"at":8*BEAT,"bars":2,"kind":"plain","from":2},{"at":16*BEAT,"bars":4,"kind":"talk","from":0},{"at":R,"bars":1,"kind":"full","from":3},{"at":R+4*BEAT,"bars":2,"kind":"quick","from":0},{"at":R+12*BEAT,"bars":2,"kind":"full","from":2}]
marks=[{"at":R+20*BEAT,"kind":"last"}]
if "--stems" in sys.argv:
    for w in ("bass","snap","hat","mar","vib","horn","kick","game"):
        o=f"{D}/stem-{w}.wav"; render(sec+.4,events,sections,marks,o,w)
        r=subprocess.run(["ffmpeg","-hide_banner","-i",o,"-af","ebur128","-f","null","-"],capture_output=True,text=True).stderr
        import re; M=[float(x) for x in re.findall(r" M:\s*(-?[\d.]+)",r)]; I=re.findall(r"I:\s+(-?[\d.]+) LUFS",r)[-1]; print(f"   {w}: on average {I}, loudest moment {max(M)}")
    sys.exit()
render(sec+.4,events,sections,marks,f"{D}/sound.wav")
f.append("".join(f"[v{i}]" for i in range(len(order)))+f"concat=n={len(order)}:v=1:a=0,format=yuv420p[v]")
out=sys.argv[1]
subprocess.run(["ffmpeg","-y","-loglevel","error",*ins,"-i",f"{D}/sound.wav","-filter_complex",";".join(f)+f";[{len(order)}:a]atrim=end={sec},afade=t=out:st={sec-.25}:d=0.25,loudnorm=I=-14:TP=-2:LRA=11,aresample=48000,alimiter=limit=0.8:level=false[a]","-map","[v]","-map","[a]","-c:v","libx264","-preset","slow","-crf","17","-profile:v","high","-r",str(FPS),"-c:a","aac","-b:a","192k","-movflags","+faststart",out],check=True)
print(out,round(sec,2),"s")
