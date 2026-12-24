# The realistic travelers (how they were made)

**Since 2026-12-22 the board's travelers are vinyl toys (`scripts/toys`).** These are the people they
replaced. The finished files went on 2026-12-24; `git checkout b6778c2a -- games/been-there/scripts/travelers/final`
brings them back, and what follows is how they were made. `media/3d` below is where they used to be.

How the board's 3D travelers and their moves are made. The game only ships the results
(`src/client/media/3d/*.glb`); nothing here runs in the build or in CI.

* `plan.json`: the six travelers (index = team colour, as `CHARACTERS` in `src/client/art/characters.tsx`):
  body (humanforge's `HumanConfig`: gender, age, skin, hair, clothes…), the team's colour and its thing
  (camera, pillow, flag, backpack, suitcase, globe); the Mixamo takes to fit onto them (`takes`); and
  the gestures made here, as keys (`gestures`).
* `cast.ts`: the page that makes them (in headless Chromium, three.js): builds each body with
  humanforge, fits the takes onto the first body's rig (rotations carried over in world space, from
  each rig lined up with the other's rest pose), makes the gestures (each arm by where its upper arm and
  forearm point, the elbow a hinge; the feet kept where they stood when the hips move), places each
  team's thing on the body standing as it idles, and writes GLBs.
* `bake.cjs`: drives the page: `out/raw/anims.glb` (the moves, on a bare rig) and `out/raw/<key>.glb`
  (each traveler, standing as it idles), with pictures of each in `out/look/`.
  `FILM="wave:a:0/0.5/1.0"` films a move (`a`: over the idle, as the game plays gestures);
  `ONLY=click,trunky` makes only those.
* `slim.mjs`: makes a GLB small for phones: fewer triangles per part (body, clothes, hair, shoes),
  webp textures at 512 (normals and hair 256), quantised, meshopt-compressed (the game's
  `world3d/main.ts` loads them with three's meshopt decoder). `node slim.mjs in.glb out.glb` (add
  `anim` for the moves file).
* `check.ts` / `check.cjs`: loads the slimmed files exactly as the game does and films one:
  `node check.cjs flaggy idle wave 0.3,0.9,1.5 out/look/ck`.
* `portrait.ts` / `portrait.cjs` / `portraits-make.cjs`: the teams' faces while the 3D board is on
  (`TeamFace` in `src/client/ui/common.tsx`): each traveler waist up, a little from the side, in each
  of the game's moods (idle; happy, its cheer; shock; sad; curious, its think; smug: each gesture at its
  most telling moment), studio-lit, on nothing. `node portraits-make.cjs <the game>/src/client/media/3d`
  writes `portrait-<key>.webp` (the six moods side by side, 160 px each) and `portrait-<key>-hero.webp`
  (happy, 384 px, for a big face: the winner's medal). The page serves `www/` itself and reads the
  slimmed travelers from `www/final/`.

## Running it

In a scratch folder (not this repo):

```sh
git clone https://github.com/abdulrehman043/humanforge   # assets CC0 (MakeHuman/MPFB), runtime MIT
npm i three@0.186.1 fflate @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp esbuild playwright
mkdir -p www/anim && cp <three.js>/examples/models/gltf/{Xbot,Michelle}.glb www/anim/
ln -s "$PWD/humanforge/assets/human" www/human
echo '<!doctype html><meta charset="utf-8"><body><script src="page.js"></script>' > www/index.html
npx esbuild <this folder>/cast.ts --bundle --format=iife --outfile=www/page.js \
  --alias:three=$PWD/node_modules/three --alias:fflate=$PWD/node_modules/fflate --alias:humanforge=$PWD/humanforge
(cd www && python3 -m http.server 8790 --bind 127.0.0.1 &)
node <this folder>/bake.cjs <this folder>/plan.json
for k in click snooze flaggy packy trunky globey; do node <this folder>/slim.mjs out/raw/$k.glb out/final/$k.glb; done
node <this folder>/slim.mjs out/raw/anims.glb out/final/anims.glb anim
cp out/final/*.glb <the game>/src/client/media/3d/
npx esbuild <this folder>/portrait.ts --bundle --format=iife --outfile=www/portrait.js
echo '<!doctype html><meta charset="utf-8"><body><script src="portrait.js"></script>' > www/portrait.html
mkdir -p www/final && cp out/final/*.glb www/final/
node <this folder>/portraits-make.cjs <the game>/src/client/media/3d
```

Headless Chromium draws with `--use-angle=swiftshader` (the scripts pass it).

## What to keep

* The clips are made on the first traveler's rig and played on all six: their bones point the same way
  in their own frames (humanforge fits one Mixamo-named skeleton to every body). The hips' height is
  each body's own: every traveler's GLB carries its `hipsY` (the anims file its rig's), and the game
  scales the hips' track by the ratio.
* Things held in a hand are named `prop-up…`: the game keeps them upright as they were held standing
  (a flag goes up with a wave, a suitcase hangs), whatever the hand does.
* A new body or garment: look at it from every side (`out/look/<key>.v0-2.png`) before slimming;
  `teeth`, `tongue` and `eyelashes` are left out (never seen at a token's size), and so are the
  expression shapes.
* Licences: the bodies, skins, hair and clothes are CC0 (MakeHuman / MPFB); idle, walk, run, samba,
  nod and shake are Mixamo captures from three.js's examples (used within the game under Mixamo's
  terms); the gestures and things are made here. `scripts/build.mjs` credits them in licences.txt.
