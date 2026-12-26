"""真心话大冒险's people (docs/ART.md): everyone's 骰子团子 in their own colour, in three poses, without a
face. The game draws the faces over them (src/games/TruthDumpling.tsx): they change on every tick of a
spin, and their eyes follow the bottle.

One more, `sip`, has its face and a mug: whoever paid, on a card kept as a picture (src/games/truthPicture.ts).

    python truth.py               all of them: 15 colours and the mascot's own white (m), 4 poses
    python truth.py 3             one colour (a place in COLORS, or m)
    python truth.py 3 up          ...in one pose
    python truth.py rage          in the colour a mood turns them (feels.py): rage, rich, frozen, stone, ghost, 3 poses
    python truth.py --draft 3 up  small and quick, into scripts/art/out only

They go to site/public/art/v1/truth/. A picture already live never changes in place (docs/ART.md)."""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image
from rogue import COLORS, DOWN, SEATS, UP, doll, quick, stein, webp
from models import *

OUT, ART = os.path.join(HERE, "out", "truth"), os.path.join(HERE, "../../public/art/v1/truth")
# rest: watching. wow: the bottle points at them, their hands come up. up: it's somebody else, hooray. sip: paying
POSES = {"rest": DOWN, "wow": SEATS["wow"]["arms"], "up": UP, "sip": SEATS["drink"]["arms"]}
SIZE = 400
# (somebody whose mood has changed their colour, at a table: src/online/table/Felt.tsx lays feels.py's body over this one's, so these are for their arms)
FELT = {"rage": "#e3122c", "rich": "#ffc62e", "frozen": "#8fd8ff", "stone": "#86849a", "ghost": "#e9e4ff"}


def draw(i, pose, draft):
    me = dict(color="#fbf8ff", pip="pink") if i == "m" else dict(color=FELT.get(i) or COLORS[int(i)], pip="white")
    reset(); studio(key=430, rim=430); bounce(color="#8f86c8"); light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 30, "#ffffff", 4.0)
    doll(shoes="#f7f5ff", arms=POSES[pose], mood=SEATS["drink"]["mood"] if pose == "sip" else "none+none", **me)
    # (the mug as 流氓十三张's people hold it)
    if pose == "sip": stein(0.50, (0.0, -0.66, 0.24), (24, 0, 0), foam=False, side=1)
    # (the same eye as 流氓十三张's people have)
    camera(24, 2.14, (0, 0, 0.64)); png = f"{OUT}/{i}-{pose}{'-draft' if draft else ''}.png"; quick(12 if draft else 32, 160 if draft else SIZE, png)
    if not draft: webp(Image.open(png).convert("RGBA"), os.path.join(ART, f"{i}-{pose}.webp"), 80)


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]; draft = "--draft" in sys.argv
    os.makedirs(OUT, exist_ok=True)
    for i in (args[:1] or [*range(len(COLORS)), "m"]):
        for pose in args[1:] or [p for p in POSES if i not in FELT or p != "sip"]:
            t = time.time(); draw(i, pose, draft); print("drew", i, pose, round(time.time() - t), "s", flush=True)
