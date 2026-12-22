#!/usr/bin/env python3
"""一本正经's three pictures for its card (看图就会, src/games/rules/frames.ts), and the picture its link carries
when somebody shares it, put together from the game's own 3D things (proto/serious.tsx, ?s=how).

  python3 scripts/art/serious_how.py [address]      the site must be running (npm run dev), Playwright and Pillow here

Writes public/art/v1/how/serious-{books,stand,open}.webp, 1080 x 454. Nothing in them is a word or a drink, so one
set does for both languages and for a table with its own penalty. A picture that is live is never changed in place
(docs/ART.md): give the new one a new name. The link's picture, public/og/in-all-seriousness.png (1200 x 630), is
kept a day at most and may be.
"""
import io, os, sys

from PIL import Image
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5173").rstrip("/")
PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public")


def shoot(browser, f, w, h):
    page = browser.new_page(viewport={"width": w, "height": h}, device_scale_factor=2)
    page.goto(f"{BASE}/proto/serious.html?s=how&f={f}", wait_until="networkidle")
    page.evaluate("() => document.fonts.ready")
    page.wait_for_timeout(1500)
    shot = Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": w, "height": h}))).convert("RGB")
    page.close()
    return shot.resize((w, h), Image.LANCZOS)


with sync_playwright() as p:
    b = p.chromium.launch()
    for f, name in (("1", "books"), ("2", "stand"), ("3", "open")):
        path = os.path.join(PUBLIC, f"art/v1/how/serious-{name}.webp")
        shoot(b, f, 1080, 454).save(path, "WEBP", quality=84, method=6)
        print(name, os.path.getsize(path) // 1024, "KB")
    # (a preview should weigh little: 256 colours, chosen first and then dithered to)
    link = shoot(b, "link", 1200, 630)
    colours = link.quantize(256, method=Image.Quantize.MEDIANCUT, kmeans=4)
    path = os.path.join(PUBLIC, "og/in-all-seriousness.png")
    link.quantize(palette=colours, dither=Image.Dither.FLOYDSTEINBERG).save(path, optimize=True)
    print("link", os.path.getsize(path) // 1024, "KB")
    b.close()
