# The pictures of 玩什么

Everything the page shows that isn't an event's own picture is made here, in Blender's Python, with the
site's own kits (the toys and 骰子团子 with `site/scripts/art/`, docs/ART.md; the city with
`tools/split/worlds/kit.py`, as 两清's worlds): a little Vancouver on the lazy Susan, 48 times a day; a
toy for each kind; 团子 in four outfits; the die; the sun, the moon and the clouds. The renders aren't kept in git. What the page loads is in `../assets/v1`.

| file | what it draws |
| --- | --- |
| `city.py` | the model: the table with its clock edge, the North Shore mountains, Lions Gate Bridge, Stanley Park, downtown and its W, Harbour Centre, Canada Place, BC Place, Science World, Chinatown's gate, the SkyTrain, the market, the rink, the lit tree, an orca |
| `shots.py` | the city at an hour, or all 48: the sun's height and colour, when the windows and the lamps come on, the glow |
| `toys.py` | the twelve toys (`all`, `free`, and a kind each) |
| `mascot.py` | 团子 walking, standing, blinking, glad, surprised, with a scarf, an umbrella, a cap or New Year's Eve's hat; the die rolling (12 frames, and one glad on its feet) |
| `extras.py` | the sun, the moon, three clouds, 团子 looking for something |
| `og.html`, `og.mjs` | the picture a chat app shows for a link to 玩什么 (`assets/v1/og.jpg`), a page photographed: `node art/og.mjs` in `tools/events` |
| `sprites.py` | all of that packed into `../assets/v1` (WebP; the walks and the roll as strips) |

## Draw them again

```
python3.11 -m venv bl && bl/bin/pip install bpy==5.0.1 numpy opencv-python-headless pillow OpenEXR fonttools brotli scikit-image
# the clock's numerals are Unbounded 700, from 随便's font, as a TTF with overlaps removed
export UNBOUNDED=$PWD/unbounded-700.ttf
bl/bin/python shots.py --t 12,18.6 --w 900 --samples 10 --out try     # two hours to look at: a minute
bl/bin/python shots.py --all --w 1320 --samples 13 --out city         # all 48: about an hour on two cores (goes on where it stopped)
bl/bin/python toys.py --out toys && bl/bin/python mascot.py --out mascot && bl/bin/python extras.py --out extras
bl/bin/python sprites.py --city city --toys toys --mascot mascot --extras extras --font $UNBOUNDED
```

`../assets/v1` is kept for a year by browsers: a changed set goes into `v2` (`OUT` in `sprites.py`, `ART` in
`../src/view/sky.ts`, `scripts/build.mjs`, the service worker's offline picture in `../src/pwa.ts`).

## The numbers the page knows too

`shots.py` and `../src/view/sky.ts` have the same ones, and must: the first hour (7), the step (0.4 h), how many (48), how
far the table turns in an hour (4°), the hour that faces us unturned (16.5), sunrise and sunset, the camera (lens 92.5, 22° up, 11.5 away, looking
at 0.5) and the picture's shape (10:7). The toy pinned on the city and the lights along the table's edge are placed by that camera.

## Only the winter is drawn

The city has a lit Christmas tree, a rink and snow on the mountains, and the sun of December. **A spring and summer set is wanted
by March 2027**: no tree or rink (a beach and kites, say), greener mountains with snow only at the top, sunrise and sunset of
their own (SUNRISE and SUNSET are 8.8 and 17.4, November to January's), 团子 already has a cap. `build(season=…)` in `city.py` is where
it starts.
