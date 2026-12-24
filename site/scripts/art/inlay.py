"""The inlay on the lazy Susan's top, seen from straight above: it is the part that turns. Drawn as SVG, 1 unit = R."""
import math

RD = 1.42
def P(r, a): return f"{r*math.sin(a):.4f},{-r*math.cos(a):.4f}"
g = []
g.append('<defs><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1.42"><stop offset="0" stop-color="#ffe7b0"/><stop offset=".45" stop-color="#ffc861"/><stop offset="1" stop-color="#ffb84a"/></radialGradient>')
g.append("</defs>")
ring = lambda r, w, o=1: g.append(f'<circle r="{r}" fill="none" stroke="url(#g)" stroke-width="{w}" opacity="{o}"/>')
ring(1.225, .010); ring(1.20, .004, .8); ring(.625, .008); ring(.60, .003, .8); ring(.345, .006)
for i in range(84):
    a = 2*math.pi*i/84; L = .045 if i % 6 == 0 else .024
    g.append(f'<path d="M{P(1.19, a)}L{P(1.19-L, a)}" stroke="url(#g)" stroke-width="{.009 if i%6==0 else .005}" stroke-linecap="round" opacity=".85"/>')
n = 14
for i in range(n):                                    # a chrysanthemum round the hub
    a = 2*math.pi*i/n; h = math.pi/n
    g.append(f'<path d="M{P(.355,a)}C{P(.44,a-h*.95)} {P(.545,a-h*.8)} {P(.585,a)}C{P(.545,a+h*.8)} {P(.44,a+h*.95)} {P(.355,a)}Z" fill="url(#g)" fill-opacity=".16" stroke="url(#g)" stroke-width=".006"/>')
    g.append(f'<path d="M{P(.40,a)}L{P(.52,a)}" stroke="url(#g)" stroke-width=".004" opacity=".7"/>')
    g.append(f'<circle cx="{.56*math.sin(a+h):.4f}" cy="{-.56*math.cos(a+h):.4f}" r=".012" fill="url(#g)"/>')
m = 7
for i in range(m):                                    # a small cloud between every two dishes
    a = 2*math.pi*(i+.5)/m; deg = math.degrees(a)
    for r, k in ((1.02, 1.0), (.74, .62)):
        g.append(f'<g transform="rotate({deg:.2f}) translate(0 {-r}) scale({k})" fill="none" stroke="url(#g)" stroke-width="{.009/k:.4f}" stroke-linecap="round"><path d="M-.105 .035C-.15 .03-.15-.03-.105-.035C-.10-.09-.02-.10 0-.05C.02-.10 .10-.09 .105-.035C.15-.03 .15 .03 .105 .035Z"/><path d="M-.105-.002C-.075-.03-.045-.01-.055 .012M.105-.002C.075-.03 .045-.01 .055 .012M0-.05C.03-.03 .03 .005 .002 .008"/></g>')
B = 35
def bulbs(colors):                                    # marquee bulbs round the edge: they blink when the table stops
    out = ["<defs>"]
    for i, c in enumerate(colors):
        out.append(f'<radialGradient id="b{i}"><stop offset="0" stop-color="#fff"/><stop offset=".22" stop-color="#fff"/><stop offset=".34" stop-color="{c}"/><stop offset=".5" stop-color="{c}" stop-opacity=".34"/><stop offset="1" stop-color="{c}" stop-opacity="0"/></radialGradient>')
    out.append("</defs>")
    for i in range(B):
        a = 2*math.pi*i/B
        out.append(f'<circle cx="{1.315*math.sin(a):.4f}" cy="{-1.315*math.cos(a):.4f}" r=".072" fill="url(#b{i % 3})"/>')
    return out


# every night's, and truth or dare's own on a feast (site/src/games/truthGlass.ts lights the same)
BULBS = {
    "bulbs": bulbs(("#ff8dbf", "#fff1c9", "#7fdcff")),
    "bulbs-xmas": bulbs(("#ff5a4a", "#fff1c9", "#4fe08a")),
    "bulbs-nye": bulbs(("#ffc65a", "#fff6e0", "#b9ccff")),
    "bulbs-cny": bulbs(("#ff4d3d", "#ffc95a", "#ff7a4a")),
}


def inlay(folder):
    for name, parts in (("inlay", g), *BULBS.items()):
        with open(f"{folder}/{name}.svg", "w") as f:
            f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-RD} {-RD} {2*RD} {2*RD}" width="852" height="852">' + "".join(parts) + "</svg>")
