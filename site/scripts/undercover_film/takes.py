"""The film's six takes: hook, deal, talk, catch, more, end (README.md).

usage: python3 scripts/undercover_film/takes.py 60 [names]   (12 instead of 60 for a rough one)
"""
import sys
from camera import *
from pictures import P, ROWS, seats

HEAD3,FOOT3=132,26
CAP="""
.cap{position:fixed;z-index:120;left:0;right:0;top:44px;text-align:center;pointer-events:none;color:#f7f3ff;font-family:"Unbounded Variable","Noto Sans CJK SC"}
.cap b{display:block;font-weight:900;font-size:49px;line-height:1.16;text-shadow:0 2px 0 rgba(12,6,40,.55),0 0 34px rgba(12,6,40,.9)}
.cap b em{font-style:normal;color:#ffcf6b}
.cap small{display:block;margin-top:8px;font:700 20px/1.4 "Figtree Variable","Noto Sans CJK SC";color:#ded4f8;text-shadow:0 0 14px rgba(12,6,40,.95)}
.capshade{position:fixed;z-index:110;inset:0 0 auto 0;height:230px;pointer-events:none;background:linear-gradient(rgba(16,6,46,.94) 42%,rgba(16,6,46,.55) 72%,transparent)}
@keyframes cap-in{from{opacity:0;transform:translateY(16px) scale(.96)}to{opacity:1;transform:none}}
@keyframes cap-out{to{opacity:0;transform:translateY(-10px)}}
.cap{animation:cap-in 300ms cubic-bezier(.2,.9,.3,1.2) both}.cap.out{animation:cap-out 160ms ease-in both}
.bub{position:fixed;z-index:115;left:50%;width:max-content;max-width:360px;padding:15px 24px 17px;border-radius:26px;background:#f7f3ff;color:#120d26;font:900 28px/1.25 "Unbounded Variable","Noto Sans CJK SC";text-align:center;box-shadow:0 14px 34px rgba(5,2,20,.6);transform:translateX(-50%);transform-origin:50% -14px;pointer-events:none}
.bub::before{content:"";position:absolute;left:50%;top:-15px;width:30px;height:18px;margin-left:-15px;background:#f7f3ff;clip-path:polygon(50% 0,100% 100%,0 100%)}
@keyframes bub-in{from{opacity:0;transform:translateX(-50%) scale(.4)}to{opacity:1;transform:translateX(-50%) scale(1)}}
@keyframes bub-out{to{opacity:0;transform:translateX(-50%) scale(.85)}}
.bub{animation:bub-in 260ms cubic-bezier(.2,.9,.3,1.35) both}.bub.out{animation:bub-out 120ms ease-in both}
.card3{position:fixed;z-index:118;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;border:2.5px solid #e8a94c;border-radius:20px;background:linear-gradient(#fff6e6,#f3e2c9);color:#120d26;box-shadow:0 14px 34px rgba(5,2,20,.6);font:900 30px/1.25 "Unbounded Variable","Noto Sans CJK SC"}
.card3 small{font:800 14px/1.4 "Figtree Variable","Noto Sans CJK SC";color:#6a5a78}.card3.uc{border-color:#ff5a72;background:linear-gradient(#ffeef0,#f8d5d8)}.card3.uc small{color:#b3203c}
"""
TOOLS="""() => {
  window.__cap = (html) => { document.querySelectorAll('.cap:not(.out)').forEach((c) => { c.classList.add('out'); }); if (html) { const d = document.createElement('div'); d.className = 'cap'; d.innerHTML = html; document.body.append(d); } if (!document.querySelector('.capshade')) { const s = document.createElement('i'); s.className = 'capshade'; document.body.append(s); } };
  window.__bub = (text, top) => { document.querySelectorAll('.bub:not(.out)').forEach((c) => c.classList.add('out')); if (text) { const d = document.createElement('div'); d.className = 'bub'; d.textContent = text; d.style.top = top + 'px'; document.body.append(d); } };
}"""
def game(k,state,path="/g/undercover/play",css=""):
    c=k.b.new_context(viewport={"width":W3,"height":H3},device_scale_factor=S3,has_touch=True,is_mobile=True,locale="zh-CN"); g=c.new_page(); g.on("pageerror",lambda e: print("ERR",str(e)[:200]))
    g.clock.install()
    js="localStorage.setItem('lazysusan.settings.v1', %s);sessionStorage.setItem('lazysusan.entered','1');" % json.dumps(json.dumps({"lang":"zh","sound":True,"music":False,"customPenalty":"","players":PEOPLE}))
    if state: js+="localStorage.setItem('changle.game.undercover', JSON.stringify({v:3,at:Date.now(),table:%s,data:%s}));"%(json.dumps("|".join(f"{q['id']}:{q['name']}" for q in PEOPLE)),json.dumps(state))
    g.add_init_script(js); g.goto(BASE+path,wait_until="domcontentloaded")
    if state: g.get_by_role("button",name="继续这局").click()
    g.wait_for_selector(".uc-p",state="attached"); g.evaluate("([css])=>{const s=document.createElement('style');s.textContent=css;document.head.append(s)}",[CSS_FILM%{"head":HEAD3,"foot":FOOT3}+CAP+css]); g.evaluate(TOOLS)
    print("sound on:",g.evaluate(LISTEN)); g.wait_for_timeout(2200); return g
def still(g): g.clock.pause_at(g.evaluate("Date.now()")+200)
def mid(g,sel):
    b=g.locator(sel).first.bounding_box(); return b["x"]+b["width"]/2,b["y"]+b["height"]/2
def down(g,x,y): g.mouse.move(x,y); g.evaluate("([x,y])=>window.__finger(x,y,true)",[x,y]); g.mouse.down()
def up(g,x=0,y=0): g.mouse.up(); g.evaluate("()=>{const f=document.getElementById('finger');if(f)f.dataset.on=''}")
def btn(name): return f'button:has-text("{name}")'

def catch(f,k):
    """three, two, one; the line-up; the arrest; the dark; who she was"""
    g=game(k,kept(phase="talk",seats=seats("a"),turn=7)); g.evaluate("""()=>window.__cap('<b>三二一，<em>一起指</em></b><small>谁最可疑就指谁</small>')"""); g.wait_for_timeout(500); still(g); f.open("catch"); f.take(g)
    x,y=mid(g,btn("三二一")); down(g,x,y); f.roll(.1); up(g)
    f.roll(4,until=lambda: g.locator(".uc-count").count()==0 and f.t>1); print("line-up at",f.t)
    f.roll(.7); x,y=mid(g,'.uc-p-hit[aria-label^="小美"]'); down(g,x,y); f.roll(.1); up(g); f.roll(.4)
    x,y=mid(g,".uc-hold"); down(g,x,y); f.roll(1.6,until=lambda: g.locator(".uc-hold").count()==0); up(g); print("dark at",f.t); g.evaluate("()=>window.__cap('')")
    f.roll(4,until=lambda: g.locator(".uc-stamp").count()>0); print("lit at",f.t)
    f.roll(.35); g.evaluate("""()=>window.__cap('<b>抓到了！</b><small>她的词是「去美国拿包裹」</small>')"""); f.roll(3.2); f.close()

def deal(f,k):
    """the phone goes to 阿强; he holds the card, reads it, lets go"""
    g=game(k,kept(phase="deal",seats=seats("a"),dealIndex=0)); g.evaluate("""()=>window.__cap('<b>按住<em>看词</em></b><small>松手，词就没了</small>')"""); g.wait_for_timeout(500)
    # 小美 has looked already: the phone is on its way to the next one
    x,y=mid(g,".uc-card"); g.mouse.move(x,y); g.mouse.down(); g.wait_for_timeout(900); g.mouse.up(); g.wait_for_timeout(900); g.evaluate("()=>{window.__log.length=0}"); still(g); f.open("deal"); f.take(g)
    f.roll(.12); x,y=mid(g,btn("记住了")); down(g,x,y); f.roll(.1); up(g); f.roll(.82)
    x,y=mid(g,".uc-card"); down(g,x,y+74); f.roll(1.62); up(g); f.to(8*60/132+.1); f.close()

LINES=[("b","周末一早就得排队"),("c","算下来能省不少钱"),("a","去之前先查查到了没"),("d","等它空了再去才划算")]
def talk(f,k,each=4*60/132):
    """four of them say one line each"""
    order=["e","b","c","a","d","f","g"]
    g=game(k,kept(phase="talk",seats=seats("a"),order=order,turn=1)); g.evaluate("""()=>window.__cap('<b>每人<em>说一句</em></b><small>有一个人的词不一样，听出来了吗？</small>')"""); g.wait_for_timeout(900); g.evaluate("()=>{window.__log.length=0}"); still(g); f.open("talk"); f.take(g)
    for i,(who,line) in enumerate(LINES):
        t0=f.t
        if i:
            g.evaluate("()=>window.__bub('')"); x,y=mid(g,btn("下一个")); down(g,x,y); f.roll(.08); up(g); f.roll(.30)
        else: f.roll(.12)
        top=g.evaluate("""()=>{const p=[...document.querySelectorAll('.uc-p')].map(e=>e.querySelector('.uc-p-name').getBoundingClientRect());const w=document.querySelector('.uc-words').getBoundingClientRect();return w.top-86}""")
        g.evaluate("([t,y])=>{window.__bub(t,y);window.__log.push([performance.now(),'sfx','pop',[]])}",[line,top]); f.to((i+1)*each)
    f.to(4*each+.1); f.close()

BEAT=60/132
CAST=[{"id":q,"name":n,"color":c,"hat":h or "bow"} for q,n,c,h in P]
def scene3(k,css=""):
    c=k.b.new_context(viewport={"width":W3,"height":H3},device_scale_factor=S3,has_touch=True,is_mobile=True,locale="zh-CN"); g=c.new_page(); g.on("pageerror",lambda e: print("ERR",str(e)[:200]))
    g.clock.install(); g.add_init_script("localStorage.setItem('lazysusan.settings.v1', JSON.stringify({lang:'zh',sound:true,music:false,customPenalty:'',players:[]}))"); g.goto(BASE+PAGES+"/scene.html",wait_until="domcontentloaded"); g.wait_for_function("()=>window.__set")
    g.evaluate("([css])=>{const s=document.createElement('style');s.textContent=css;document.head.append(s)}",[CSS_FILM%{"head":0,"foot":0}+CAP+FONT+css]); g.evaluate(TOOLS); g.evaluate(LISTEN); g.wait_for_timeout(600); return g
def put(g,html): g.evaluate("(h)=>{const d=document.createElement('div');d.innerHTML=h;while(d.firstChild)document.body.append(d.firstChild)}",html)
def hear(g,kind,name,*args): g.evaluate("([k,n,a])=>window.__log.push([performance.now(),k,n,a])",[kind,name,list(args)])
SLAM="""
@keyframes slam-l{from{opacity:0;transform:translate(-120%,20px) rotate(-14deg)}to{opacity:1;transform:rotate(-3deg)}}
@keyframes slam-r{from{opacity:0;transform:translate(120%,20px) rotate(14deg)}to{opacity:1;transform:rotate(3deg)}}
.sl{animation:slam-l 340ms cubic-bezier(.16,1,.3,1.12) both}.sr{animation:slam-r 340ms cubic-bezier(.16,1,.3,1.12) both}
@keyframes gone-l{to{opacity:0;transform:translate(-70%,-10px) rotate(-12deg)}}@keyframes gone-r{to{opacity:0;transform:translate(70%,-10px) rotate(12deg)}}
.sl.out{animation:gone-l 150ms ease-in both}.sr.out{animation:gone-r 150ms ease-in both}
"""
def hook(f,k,sec=8*BEAT):
    """the lamp comes on, they jump, the table spins; the title, and two words that are nearly the same"""
    g=scene3(k,SLAM+".uc-p-name{display:none!important}"); still(g)
    g.evaluate("(s)=>window.__set(s)",{"cast":CAST,"looks":{q["id"]:{"face":"happy"} for q in CAST},"shot":{"kind":"ring","front":"d"},"free":{"top":214,"bottom":196}})
    time.sleep(1.5); g.clock.run_for(50); time.sleep(.5)
    g.evaluate("()=>window.__cap('<b style=\"font-size:60px;line-height:1.12\">只有温哥华人</b><b style=\"font-size:51px;margin-top:4px\"><em>才懂的</em>谁是卧底</b>')")
    g.clock.run_for(330); time.sleep(.6); f.open("hook"); f.take(g)
    f.roll(.62); hear(g,"sfx","whoosh",.5); g.evaluate("()=>window.__engine.current.whirl('a',2,2300)")
    f.to(1.62); put(g,'<div class="card3 sl" id="c1" style="left:12px;bottom:92px;width:192px;height:104px;font-size:31px"><small>平民的词</small>去美国加油</div>'); hear(g,"sfx","cardSlide")
    f.to(2.05); put(g,'<div class="card3 uc sr" id="c2" style="right:10px;bottom:86px;width:200px;height:104px;font-size:29px"><small>卧底的词</small>去美国拿包裹</div>'); hear(g,"sfx","cardSlide")
    f.to(sec+.1); f.close()
PAIRS=[("早上九点才天亮","晚上十点才天黑"),("车被拖走","车窗被砸"),("说 sorry","说 no worries"),("退税","补税")]
def more(f,k,each=2*BEAT):
    """four more pairs, one every two beats"""
    assert all(p in ROWS for p in PAIRS)
    g=scene3(k,SLAM+".uc-p-name{display:none!important}.uc-stage{filter:blur(7px) brightness(.6);transform:scale(1.1)}"); g.evaluate("(s)=>window.__set(s)",{"cast":CAST,"looks":{q["id"]:{"face":"happy"} for q in CAST},"shot":{"kind":"ring","front":"a"},"free":{"top":150,"bottom":110}})
    g.wait_for_timeout(2200); g.evaluate("()=>window.__cap('<b style=\"font-size:58px\">还有 <em>150 组</em></b><small style=\"font-size:22px;margin-top:6px\">全是温哥华的日常</small>')"); g.wait_for_timeout(500); g.evaluate("()=>{window.__log.length=0}"); still(g); f.open("more"); f.take(g)
    g.evaluate("()=>window.__engine.current.whirl('d',2,4200)")
    for i,(a,b) in enumerate(PAIRS):
        t0=i*each; fs=lambda s: min(46,round(326/max(1,sum(1 if ord(c)>255 else .72 for c in s))))
        put(g,f'<div class="card3 sl p{i}" style="left:34px;top:222px;width:346px;height:138px;font-size:{fs(a)}px"><small style="font-size:17px">平民</small>{a}</div><div class="card3 uc sr p{i}" style="left:34px;top:386px;width:346px;height:138px;font-size:{fs(b)}px"><small style="font-size:17px">卧底</small>{b}</div>'); hear(g,"sfx","cardSlide"); hear(g,"sfx","woodblock",1+i*.12,.9)
        if i<len(PAIRS)-1: f.to(t0+each-.15); g.evaluate(f"()=>document.querySelectorAll('.p{i}').forEach(e=>e.classList.add('out'))")
        f.to(t0+each)
    f.to(4*each+.1); f.close()
def end(f,k,sec=8*BEAT):
    """everybody in a row, and what to do next; then the lamp goes out"""
    g=scene3(k,SLAM+".uc-p-name{display:none!important}"); ids=[q["id"] for q in CAST]
    looks={q["id"]:{"face":"happy","pose":"cheer"} for q in CAST}; looks["a"]={"role":"uc","face":"sly","pose":"cheer"}
    spec={"cast":CAST,"looks":{**looks,**{i:{"face":"happy"} for i in ids if i!="a"},"a":{"role":"uc","face":"sly"}},"shot":{"kind":"ring","front":"a"},"free":{"top":232,"bottom":168},"light":"party"}
    g.evaluate("(s)=>window.__set(s)",spec); g.wait_for_timeout(2200); g.evaluate("()=>{window.__log.length=0}"); still(g); f.open("end"); f.take(g)
    g.evaluate("()=>window.__cap('<b style=\"font-size:54px\">一部手机<em>就能玩</em></b><small style=\"font-size:22px;margin-top:10px\">4 到 15 个人，免费，不用下载</small>')"); g.evaluate("(l)=>window.__set({looks:l})",looks); hear(g,"sfx","cheer",1.6,.55)
    f.to(2*BEAT); put(g,'<div class="bub" style="top:600px;font-size:25px">还差哪一组？评论区告诉我</div>'); hear(g,"sfx","pop")
    f.to(sec); g.evaluate("()=>window.__set({light:'off'})"); hear(g,"uc","lampOff"); f.to(sec+.8); f.close()
if __name__=="__main__":
    fps=int(sys.argv[1]) if len(sys.argv)>1 else 60; which=sys.argv[2:] or ["hook","deal","talk","catch","more","end"]
    with Kit() as k:
        k.b.close(); k.b=k.pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        f=Film(k,fps,OUT)
        for w in which: t0=time.time(); globals()[w](f,k); print(w,"took",round(time.time()-t0),"s")
