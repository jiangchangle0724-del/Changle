"""What a big screen shows while it waits for somebody, for the TV in 投到电视 (online/TvSet.tsx): public/art/v1/tv/lobby-{zh,en}.webp.

    python3 scripts/tv_set_shots.py        with the dev server and the rooms server up (BASE, default http://127.0.0.1:5173)

Its QR code goes to changle.ca/tv (whoever scans the picture instead of the TV gets the right page), its table is ABCD. A picture that is
live already goes to a new name (docs/ART.md)."""
import io, os, subprocess
from PIL import Image
from playwright.sync_api import sync_playwright

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
BASE = os.environ.get("BASE", "http://127.0.0.1:5173")
qr = subprocess.check_output(["node", "-e", "import('qr').then((m) => console.log((m.default ?? m.encodeQR)('https://changle.ca/tv', 'svg', { border: 1 })))"], cwd=SITE, text=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    for lang in ("zh", "en"):
        g = b.new_context(viewport={"width": 1280, "height": 720}, device_scale_factor=1, locale="zh-CN" if lang == "zh" else "en-US", reduced_motion="reduce").new_page()
        g.goto(f"{BASE}/tv")
        g.wait_for_selector(".tv-lobby .tv-qr svg", timeout=30000)
        g.wait_for_timeout(2500)
        # its own controls and what it asks of whoever stands at it aren't part of the picture
        g.add_style_tag(content=".tv-controls, .tv-cue, .tv-gate, .tv-other, .rt-tag-stool { visibility: hidden !important }")
        g.evaluate("""(qr) => {
          document.querySelector('.tv-qr > div').innerHTML = qr.slice(qr.indexOf('<svg'));
          const code = location.pathname.slice(-4);
          for (const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); w.nextNode(); ) w.currentNode.data = w.currentNode.data.replace(location.host, 'changle.ca').replace(code, 'ABCD');
        }""", qr)
        g.wait_for_timeout(300)
        out = f"{SITE}/public/art/v1/tv/lobby-{lang}.webp"
        Image.open(io.BytesIO(g.screenshot())).convert("RGB").resize((640, 360), Image.LANCZOS).save(out, "WEBP", quality=74, method=6)
        print(out, os.path.getsize(out))
    b.close()
