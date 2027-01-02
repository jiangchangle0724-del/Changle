"""今晚的转盘, the picture of a wheel (games/wheel/poster.ts, Send.tsx): the page draws it for the tables that
strain it (sixteen slices, fifteen people, the longest words, no graphics chip), and a scanner reads each
code back, whole and as small and squeezed as a chat sends it. Then one phone sends its wheel, and a phone
that was never here scans it and has the same one.

Run with Vite running (npm run dev): python3 scripts/wheel_picture_check.py [--base http://127.0.0.1:5173] [--webkit]
No server or account needed. The pictures go to $SHOTS, or a temporary folder. Exits 1 on any failed check.
"""
import argparse
import base64
import json
import os
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parents[1]
OUT = Path(os.environ.get("SHOTS") or tempfile.mkdtemp(prefix="wheel-pictures-"))
OUT.mkdir(parents=True, exist_ok=True)
FAILURES = []

TABLES = {
    "sixteen slices, fifteen people": "{ name: '大家写的转盘', slices: many, people: P, wrote: true, night: { spins: 31, top: { i: 4, n: 5, by: 7 } } }",
    "the longest words": "{ name: '一二三四五六七八九十一二三四五六', slices: Array.from({ length: 16 }, (_, i) => say('一二三四五六七八九十一二三四五'.slice(0, 15) + i % 10)), people: P.slice(0, 7), night: { spins: 120, top: { i: 11, n: 14, by: 4 } } }",
    "a ready-made wheel, in English": "{ name: 'Christmas wheel', lang: 'en', label: (s) => s.label.en, slices: SEASONS[0].slices, people: P.slice(0, 6), night: { spins: 7, top: { i: 0, n: 2 } } }",
    "three slices and one person": "{ name: '我们的转盘', slices: many.slice(0, 3), people: P.slice(0, 1) }",
    "a table with a penalty of its own": "{ name: '经典转盘', slices: PRESETS[0].slices, ready: 'classic', people: P.slice(0, 2), dry: true, label: (s) => sliceLabel(s, true).zh }",
}

DRAW = """async ([what, flat]) => {
  window.__wheelGl = !flat;
  const { ours, sliceLabel } = await import('/src/data/wheel.ts');
  const { ownSlice, PRESETS, SEASONS } = await import('/src/games/wheel/presets.ts');
  const { toyFor } = await import('/src/games/wheel/looks.ts');
  const { readWheel } = await import('/src/games/wheel/code.ts');
  const { drawWheel } = await import('/src/games/wheel/poster.ts');
  const say = (zh) => ownSlice(toyFor(zh), { zh, en: zh });
  const many = ['学老板开会', '给前任点赞', '唱一句副歌', '夸左边三句', '拍丑照发群', '交出遥控器', '谁迟到谁洗碗', '说粤语点菜', '学猫叫三声', '讲件糗事', '跳十秒舞', '倒立五秒', '叫对面老板', '喝口酱油'].map(say);
  many.splice(3, 0, ours('safe')); many.splice(9, 0, ours('all'));
  const hats = ['beanie', 'flower', 'shades', 'bow', 'chef', 'cat', null, 'bunny', 'party', 'sprout', 'egg', null, 'steamer', 'phones', 'horns'];
  const P = hats.map((h, i) => ({ name: 'P' + i, c: (i * 4 + 3) % 15, h }));
  const o = { label: (s) => s.label.zh, dry: false, lang: 'zh', ...eval('(' + what + ')') };
  const file = await drawWheel(o);
  const url = await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(file); });
  const img = new Image(); img.src = url; await img.decode();
  const scan = async (w, q) => {
    const c = document.createElement('canvas'); c.width = w; c.height = (w * 4) / 3;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
    if (q) { const j = new Image(); j.src = c.toDataURL('image/jpeg', q); await j.decode(); g.drawImage(j, 0, 0); }
    return jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height)?.data ?? null;
  };
  const link = await scan(1080);
  const got = link && readWheel(new URL(link).searchParams.get('c'));
  return { url, link, kb: Math.round(file.size / 1024), size: [img.naturalWidth, img.naturalHeight], squeezed: [await scan(1080, 0.6), await scan(720, 0.6)],
    same: !!got && got.slices.length === o.slices.length && got.slices.every((s, i) => o.label(s) === o.label(o.slices[i]) && s.kind === o.slices[i].kind) };
}"""


def check(cond, message):
    print(("PASS " if cond else "FAIL ") + message, flush=True)
    if not cond:
        FAILURES.append(message)


def phone(browser, wheel=None, w=390, h=844):
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="zh-CN")
    players = [{"id": f"p{i}", "name": n} for i, n in enumerate(["Steve", "小夏", "Milo"])]
    settings = {"lang": "zh", "sound": False, "music": False, "customPenalty": "", "players": players}
    ctx.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s); sessionStorage.setItem('changle.entered', '1');" % json.dumps(json.dumps(settings)))
    if wheel:
        ctx.add_init_script("localStorage.setItem('lazysusan.wheel.v2', %s);" % json.dumps(json.dumps(wheel)))
    pg = ctx.new_page()
    pg.errors = []
    pg.on("pageerror", lambda e: pg.errors.append(str(e)))
    return pg


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:5173")
    ap.add_argument("--webkit", action="store_true", help="Safari's engine instead of Chrome's")
    a = ap.parse_args()
    with sync_playwright() as p:
        browser = (p.webkit if a.webkit else p.chromium).launch()
        pg = phone(browser)
        pg.goto(a.base + "/tools", wait_until="networkidle")
        pg.add_script_tag(path=str(SITE / "node_modules/jsqr/dist/jsQR.js"))
        for name, what in TABLES.items():
            for flat in (False, True):
                r = pg.evaluate(DRAW, [what, flat])
                tag = name + (", drawn flat" if flat else "")
                (OUT / (tag.replace(", ", "-").replace(" ", "-") + ".jpg")).write_bytes(base64.b64decode(r["url"].split(",")[1]))
                check(r["size"] == [1080, 1440] and r["kb"] < 700, f"{tag}: a picture of {r['kb']} KB")
                check(bool(r["link"]) and "from=poster" in r["link"] and r["same"], f"{tag}: its code is this very wheel ({len(r['link'] or '')} letters)")
                check(r["squeezed"] == [r["link"]] * 2, f"{tag}: and still reads when a chat has squeezed it")
        check(not pg.errors, f"no page errors {pg.errors[:2]}")

        # one phone sends its wheel; another, new to the site, scans it
        words = ["学老板开会", "唱一句副歌", "学猫叫三声", "交出遥控器"]
        mine = [{"id": f"own-star-{i}", "kind": "custom", "label": {"zh": x, "en": x}} for i, x in enumerate(words)]
        me = phone(browser, mine)
        me.goto(a.base + "/g/wheel-of-fate/play", wait_until="networkidle")
        me.locator(".wheel-pick-name").click()
        me.get_by_role("button", name="把这个转盘发给朋友").click()
        me.locator(".ws-card-front img").wait_for(timeout=40000)
        me.add_script_tag(path=str(SITE / "node_modules/jsqr/dist/jsQR.js"))
        link = me.evaluate("""() => { const i = document.querySelector('.ws-card-front img'); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight;
          const g = c.getContext('2d'); g.drawImage(i, 0, 0); return jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height)?.data; }""")
        me.wait_for_timeout(600)
        me.screenshot(path=str(OUT / "send.png"))
        turn = me.get_by_role("button", name="当面扫")
        turn.click()
        me.wait_for_timeout(600)
        edge = me.evaluate("() => { const w = (s) => document.querySelector(s).getBoundingClientRect().width; return [w('.ws-card-front'), w('.ws-card-back')]; }")
        check(edge[0] < 2 < 150 < edge[1], f"turned over, only the large code is to be seen {edge}")
        me.screenshot(path=str(OUT / "turned.png"))
        check(not me.errors, f"no page errors {me.errors[:2]}")
        new = phone(browser)
        new.goto(link.replace("https://changle.ca", a.base), wait_until="networkidle")
        new.get_by_role("button", name="就玩这个").click()
        stage = new.locator(".wheel-stage")
        stage.wait_for()
        new.wait_for_timeout(900)
        said = stage.get_attribute("aria-label")
        check(all(x in said for x in words), f"whoever scans it has the same wheel ({said})")
        check(not new.errors, f"no page errors {new.errors[:2]}")
        browser.close()
    print(f"\n{'FAIL' if FAILURES else 'PASS'}: {len(FAILURES)} failed. Pictures in {OUT}")
    return 1 if FAILURES else 0


if __name__ == "__main__":
    sys.exit(main())
