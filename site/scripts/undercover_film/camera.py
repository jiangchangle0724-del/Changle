"""The game on the local site, opened half way with people of our choosing, for pictures and a film (README.md)."""
import base64, io, json, os, re, subprocess, time
from playwright.sync_api import sync_playwright
from PIL import Image
BASE=os.environ.get("BASE","http://127.0.0.1:5173")
HERE=os.path.dirname(os.path.abspath(__file__))
OUT=os.environ.get("OUT",os.path.normpath(os.path.join(HERE,"..","..","local-shots","undercover-film")))
os.makedirs(OUT,exist_ok=True)
PAGES="/scripts/undercover_film"
PEOPLE=[{"id":"a","name":"小美","c":2,"h":"bow"},{"id":"b","name":"阿强","c":4,"h":"santa"},{"id":"c","name":"Kevin","c":8,"h":"phones"},{"id":"d","name":"老王","c":0,"h":"party"},{"id":"e","name":"Lily","c":12,"h":"bunny"},{"id":"f","name":"大鹏","c":3,"h":"sprout"},{"id":"g","name":"思思","c":5,"h":"santa"}]
W,H,S=414,552,3
FONT="""
.xhs{position:fixed;inset:0;z-index:99;pointer-events:none;color:#f7f3ff;font-family:var(--font-display);}
.xhs *{box-sizing:border-box}
.xhs .t{position:absolute;left:0;right:0;text-align:center;font-weight:900;font-family:"Unbounded Variable","Noto Sans CJK SC";letter-spacing:.01em;line-height:1.12;text-shadow:0 2px 0 rgba(12,6,40,.55),0 0 34px rgba(12,6,40,.9)}
.xhs .s{position:absolute;left:0;right:0;text-align:center;font:700 15px/1.5 "Figtree Variable","Noto Sans CJK SC";color:#d9cff5;text-shadow:0 0 14px rgba(12,6,40,.95)}
.xhs .paper{display:flex;flex-direction:column;align-items:center;justify-content:center;border:2.5px solid #e8a94c;border-radius:20px;background:linear-gradient(#fff6e6,#f3e2c9);color:#120d26;box-shadow:0 14px 34px rgba(5,2,20,.6);font-weight:900;font-family:"Unbounded Variable","Noto Sans CJK SC"}
.xhs .paper small{font:700 13px/1.4 "Figtree Variable","Noto Sans CJK SC";color:#6a5a78}
.xhs .paper.uc small{color:#b3203c}
"""
HIDE="""
.screen header{visibility:hidden!important;height:%(top)dpx!important;min-height:0!important;padding:0!important}
.screen header *{display:none!important}
.uc-words{position:fixed!important;left:0;right:0;top:%(low)dpx;bottom:0;margin:0!important;visibility:hidden!important}
.game-foot,.game-setup,.net-foot,.uc-fill::after,.uc-fill::before{display:none!important}
.uc-packs{display:none!important}
"""
def kept(**k):
    seats=[{"player":dict(q),"role":"civilian","alive":True} for q in PEOPLE]
    d={"undercovers":1,"withBlank":False,"words":"van","judge":None,"phase":"talk","pair":{"a":{"zh":"去美国加油","en":"U.S. gas run"},"b":{"zh":"去美国拿包裹","en":"U.S. parcel run"}},"flip":False,"seats":seats,"dealIndex":0,"round":1,"order":[q["id"] for q in PEOPLE],"turn":0,"tied":[],"eliminated":None,"winner":None,"guessed":None,"redeals":0}; d.update(k)
    return d
class Kit:
    def __enter__(self):
        self.pw=sync_playwright().start(); self.b=self.pw.chromium.launch(); return self
    def __exit__(self,*a): self.b.close(); self.pw.stop()
    def game(self,state=None,w=W,h=H,s=S,people=PEOPLE,still=False,path="/g/undercover/play",lang="zh"):
        c=self.b.new_context(viewport={"width":w,"height":h},device_scale_factor=s,has_touch=True,is_mobile=True,locale="zh-CN",reduced_motion="reduce" if still else "no-preference"); g=c.new_page()
        g.on("pageerror",lambda e: print("ERR",str(e)[:200]))
        js="localStorage.setItem('lazysusan.settings.v1', %s);sessionStorage.setItem('lazysusan.entered','1');" % json.dumps(json.dumps({"lang":lang,"sound":False,"music":False,"customPenalty":"","players":people}))
        if state:
            sv={"v":3,"at":int(time.time()*1000),"table":"|".join(f"{q['id']}:{q['name']}" for q in people),"data":state}
            js+="localStorage.setItem('changle.game.undercover', %s);"%json.dumps(json.dumps(sv))
        g.add_init_script(js); g.goto(BASE+path,wait_until="domcontentloaded")
        if state: g.get_by_role("button",name="继续这局").click()
        g.wait_for_selector(".uc-stage"); return g
    def over(self,g,html,css="",top=120,low=430,hide=True):
        g.evaluate("([css,html])=>{const s=document.createElement('style');s.textContent=css;document.head.append(s);const d=document.createElement('div');d.className='xhs';d.innerHTML=html;document.body.append(d)}",[FONT+(HIDE%{"top":top,"low":low} if hide else "")+css,html])
    def save(self,g,out): g.screenshot(path=out); print(out)

def scene(k,spec,html,css="",w=W,h=H,s=S,wait=2600,lang="zh-CN"):
    """the stage alone, told what to show"""
    c=k.b.new_context(viewport={"width":w,"height":h},device_scale_factor=s,has_touch=True,is_mobile=True,locale=lang); g=c.new_page(); g.on("pageerror",lambda e: print("ERR",str(e)[:200]))
    g.goto(BASE+PAGES+"/scene.html",wait_until="domcontentloaded"); g.wait_for_function("()=>window.__set"); g.evaluate("s=>window.__set(s)",spec); g.wait_for_selector(".uc-p",state="attached"); g.wait_for_timeout(1500)
    k.over(g,html,css=".uc-fill::after,.uc-fill::before{display:none!important}"+css,hide=False); g.wait_for_timeout(wait); return g

# ---------- the film ----------
W3,H3,S3=414,736,1080/414
STEP="""
(() => {
  // every CSS transition and animation on the page is held, and moved on by us
  const seen = new WeakMap();
  window.__step = (dt) => {
    for (const a of document.getAnimations()) {
      let s = seen.get(a);
      if (!s) {
        const eff = a.effect?.getComputedTiming?.() ?? {};
        a.pause();
        const at = Number(a.currentTime) || 0;
        // one that began since the last frame starts at nought; one that was running goes on from where it was
        s = { t: at < 400 && window.__fresh ? 0 : at, end: Number(eff.endTime ?? Infinity) };
        seen.set(a, s);
      } else if (s.done) continue;
      else s.t += dt * (a.playbackRate || 1);
      if (Number.isFinite(s.end) && s.t >= s.end) { s.done = true; try { a.finish(); } catch { a.currentTime = s.end; } }
      else a.currentTime = s.t;
    }
    window.__fresh = true;
  };
  window.__finger = (x, y, on) => {
    let f = document.getElementById("finger");
    if (!f) { f = document.createElement("i"); f.id = "finger"; document.body.append(f); }
    f.style.left = x + "px"; f.style.top = y + "px"; f.dataset.on = on ? "1" : "";
  };
})();
"""
LISTEN="""async () => {
  window.__log = [];
  const core = await import('/src/lib/audio/core.ts');
  const { sfx } = await import('/src/lib/sfx.ts');
  const { ucSfx } = await import('/src/party/undercover/sounds.ts');
  core.bus();
  for (const [k, o] of [['sfx', sfx], ['uc', ucSfx]]) for (const n of Object.keys(o)) if (typeof o[n] === 'function')
    o[n] = (...args) => { window.__log.push([performance.now(), k, n, args.filter((x) => typeof x !== 'object' && typeof x !== 'function')]); return { set() {}, stop() {} }; };
  return core.audioRunning();
}"""
CSS_FILM=""".screen header{height:%(head)dpx!important;min-height:0!important;padding:0!important}.screen header *{visibility:hidden!important}.uc-fill::after,.uc-fill::before{display:none!important}
.screen{padding-bottom:%(foot)dpx!important}
#finger{position:fixed;z-index:200;width:62px;height:62px;margin:-31px 0 0 -31px;border-radius:50%%;pointer-events:none;background:rgba(255,255,255,.3);border:2.5px solid rgba(255,255,255,.85);box-shadow:0 4px 22px rgba(5,2,20,.45);opacity:0;transform:scale(1.5);transition:opacity 130ms ease-out,transform 170ms cubic-bezier(.2,.9,.3,1)}
#finger[data-on="1"]{opacity:1;transform:scale(1)}
"""
class Film:
    def __init__(self,k,fps,out,q=93):
        self.k,self.fps,self.q=k,fps,q; self.n=0; self.sounds=[]; self.dir=out; os.makedirs(out,exist_ok=True)
        self.ff=None; self.out=out
    def open(self,name):
        """a new take"""
        self.name=name; self.ff=subprocess.Popen(["ffmpeg","-y","-loglevel","error","-f","image2pipe","-c:v","mjpeg","-r",str(self.fps),"-i","-","-c:v","libx264","-preset","veryfast","-crf","10","-pix_fmt","yuv420p",f"{self.out}/{name}.mkv"],stdin=subprocess.PIPE)
        self.n=0; self.sounds=[]
    def take(self,g):
        self.g=g; self.cdp=g.context.new_cdp_session(g); g.evaluate(STEP)
        self.now=g.evaluate("performance.now()")
        self.acc=0.0; self.done=0
    @property
    def t(self): return self.n/self.fps
    def frame(self):
        # whole milliseconds on the page's clock, never drifting from the film's
        want=round((self.n+1)*1000/self.fps); dt=want-self.done; self.done=want
        self.g.clock.run_for(dt); self.g.evaluate("(dt)=>window.__step(dt)",dt)
        r=self.cdp.send("Page.captureScreenshot",{"format":"jpeg","quality":self.q,"optimizeForSpeed":True,"clip":{"x":0,"y":0,"width":W3,"height":H3,"scale":S3}})
        self.ff.stdin.write(base64.b64decode(r["data"])); self.n+=1
    def roll(self,sec,until=None):
        end=self.t+sec
        while self.t<end-1e-6:
            self.frame()
            if until and until(): return True
        return False
    def to(self,T):
        """on to this moment of the take, to the nearest frame"""
        while self.t<T-.5/self.fps: self.frame()
    def close(self):
        log=self.g.evaluate("window.__log||[]"); s=[[round((x[0]-self.now)/1000,4),x[1],x[2],x[3]] for x in log if x[0]>=self.now-1]
        self.ff.stdin.close(); self.ff.wait(); json.dump({"name":self.name,"frames":self.n,"fps":self.fps,"seconds":self.t,"sounds":s},open(f"{self.out}/{self.name}.json","w"),ensure_ascii=False)
        print(self.name,self.n,"frames",round(self.t,2),"s",len(s),"sounds"); self.g.context.close()
