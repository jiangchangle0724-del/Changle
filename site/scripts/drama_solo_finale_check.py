"""戏精大赏 on one phone: plays a night to the end and watches the curtain call.

Clicks through a three-player night on one phone (the first enabled main button each time, a suspect
when voting, the penalty stamps away), then checks the ceremony waits for the night's last stamp and
then runs on the phone: the opening, the awards one by one, and the podium, awards and credits.
Run against a built site: `npm run build && npx vite preview --port 4173`, then
`python3 scripts/drama_solo_finale_check.py [http://127.0.0.1:4173/]`. Screenshots in /tmp.
"""
import json, sys, time
from playwright.sync_api import sync_playwright
BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:4173/")
settings = {"lang": "zh", "sound": False, "music": False, "customPenalty": "", "players": [{"id": "a", "name": "小美"}, {"id": "b", "name": "阿强"}, {"id": "c", "name": "老王"}]}
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 390, "height": 844})
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s);" % json.dumps(json.dumps(settings)))
    pg.goto(BASE + "g/drama-queens/play", wait_until="networkidle")
    time.sleep(1)
    # one act
    for lab in ["1 幕", "一幕", "1"]:
        loc = pg.get_by_role("radio", name=lab)
        if loc.count():
            loc.first.click(); break
    log = []
    for i in range(220):
        txt = pg.inner_text("body")
        if "颁奖典礼" in txt or "今晚的演出到此结束" in txt or "直接看结果" in txt:
            log.append(f"{i}: ceremony"); break
        st = pg.locator(".stamp-layer:visible")
        if st.count():
            if not any("STAMP" in x for x in log[-3:]):
                log.append(f"{i}: STAMP " + st.first.inner_text().replace("\n", " ")[:80] + " | btns=" + str([x.strip()[:10] for x in st.first.locator("button").all_inner_texts()]))
            bt = st.first.locator("button:visible")
            try:
                (bt.first if bt.count() else st.first).click(timeout=800, force=True)
            except Exception: pass
            time.sleep(1.0)
            continue
        # a ballot: pick the first choice in every group, then submit
        radios = pg.locator("input[type=radio]:visible, [role=radio]:visible")
        btns = pg.locator("button.btn-primary:visible:not([disabled])")
        clicked = False
        if pg.locator(".dm-ballot:visible, form:visible").count() and radios.count():
            seen = set()
            for k in range(radios.count()):
                r = radios.nth(k)
                nm = r.get_attribute("name") or r.evaluate("e => e.closest('[role=radiogroup]')?.getAttribute('aria-label') || ''")
                if nm not in seen:
                    seen.add(nm)
                    try: r.click(timeout=800)
                    except Exception: pass
        if btns.count():
            t = btns.first.inner_text().strip().replace("\n", " ")
            try:
                btns.first.click(timeout=1500); clicked = True; log.append(f"{i}: {t}")
            except Exception as e:
                msg = str(e).split("\n")
                hint = [m for m in msg if "intercepts" in m][:1]
                log.append(f"{i}: fail {t} {hint}")
                pg.keyboard.press("Escape")
                dlg = pg.locator("[role=dialog] button:visible, .sheet button:visible")
                if dlg.count():
                    try: dlg.last.click(timeout=800)
                    except Exception: pass
        if not clicked:
            # pass-the-phone curtains and cards: tap anything that says tap / 点
            alt = pg.locator("button:visible:not([disabled])")
            names = [alt.nth(k).inner_text().strip()[:14] for k in range(min(alt.count(), 8))]
            log.append(f"{i}: no primary; buttons={names}")
            picked = False
            for k in range(alt.count()):
                t = alt.nth(k).inner_text().strip()
                if "\n" in t and t not in ("中\nEN",):
                    try: alt.nth(k).click(timeout=1500); picked = True
                    except Exception: pass
                    break
            if not picked and alt.count():
                try: alt.last.click(timeout=1500)
                except Exception: pass
        time.sleep(0.4)
    print("\n".join(log[-6:]))
    for _ in range(12):
        st = pg.locator(".stamp-layer:visible button:visible")
        if st.count():
            st.first.click(force=True); time.sleep(0.8); continue
        if pg.locator(".sheet-backdrop:visible").count():
            pg.keyboard.press("Escape"); time.sleep(0.8); continue
        break
    pg.screenshot(path="/tmp/drama-solo-cer1.png")
    # wait for the night's last stamp, tap it away, then watch the ceremony from its start
    for _ in range(30):
        st = pg.locator(".stamp-layer:visible button:visible")
        if st.count():
            st.first.click(force=True); print("stamp tapped"); time.sleep(0.5); break
        time.sleep(0.5)
    for k, w in enumerate([2, 6, 6, 30]):
        time.sleep(w)
        pg.screenshot(path=f"/tmp/drama-solo-cer{k+2}.png")
        t = pg.inner_text("body")
        print(k + 2, "| pre" if "颁奖典礼马上开始" in t else "", "| intro" if "颁奖典礼" in t and "马上" not in t else "", "| results" if "今晚的奖" in t else "", "| credits" if "片尾字幕" in t else "", "| stamp" if pg.locator(".stamp-layer:visible").count() else "")
    print("errors:", errs[:5])
    b.close()
