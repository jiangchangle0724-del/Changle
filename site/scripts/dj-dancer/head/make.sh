#!/usr/bin/env bash
# Her head from its four pictures, start to end (a few minutes, no graphics card):
#   bash make.sh [work folder]         then: python3 py/shoot.py out.jpg '[{"cm":30,"at":[0,2,0]}]' 900 1200
# pip install numpy numba scipy opencv-python-headless mediapipe cairocffi pillow playwright; npm ci in site/ (three, esbuild)
set -e
cd "$(dirname "$0")"
export HEAD_WORK="${1:-$PWD/work}"
SITE="$(cd ../../.. && pwd)"
mkdir -p "$HEAD_WORK"/{ref,web,photo}
python3 - "$HEAD_WORK" <<'P'
import sys
from PIL import Image
for n in ("front", "side", "smile", "closed"):
    Image.open(f"photo/{n}.webp").convert("RGB").save(f"{sys.argv[1]}/photo/{n}.png")
P
# the head it starts from: ICT-FaceKit (MIT, USC Institute for Creative Technologies); the face points: MediaPipe (Apache 2.0)
[ -d "$HEAD_WORK/ICT-FaceKit" ] || git clone -q --depth 1 https://github.com/ICT-VGL/ICT-FaceKit "$HEAD_WORK/ICT-FaceKit"
[ -f "$HEAD_WORK/face_landmarker.task" ] || curl -sfL -o "$HEAD_WORK/face_landmarker.task" https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
run() { echo "== $1"; python3 "py/$1.py"; }
[ -f "$HEAD_WORK/ict.npz" ] || run load_ict
if [ -n "$FRESH" ]; then
  run corr2      # where each of MediaPipe's 478 points sits on the model
  run run2       # the points on the photos; a first fit
  run run3       # shape and cameras: points and outlines of the front and the side together
  run pull2      # the last millimetres
  run eyes3d     # eyeballs, lids, a blink that shuts
  run even       # both halves of her face as deep as each other (the side photo shows only one)
else
  run keep     # her shape as Steve was shown it (photo/shape.npz); FRESH=1 finds it again from the photos
fi
run skin       # front and side photo onto one map
run lids       # the lids' own skin, from the photo with her eyes shut
run ao         # shade in the creases
run albedo     # the skin's own colour
run back       # the back of her head, her neck
run maps       # shine, thin places, grain
[ -z "$FRESH" ] || run smile      # her smile, from the photo of it
run smilemap   # what a smile does to her skin's colour
run teeth
run paint      # lashes, eyes
run haircards  # her hair (hairgrow.py grows it)
run export     # one file for the page
cp web/lab.js web/mat.js "$HEAD_WORK/web/"
# (the page for looking at her is written here, not kept: Vite's dev server reads every .html in site/)
echo '<!doctype html><meta charset="utf8"><body style="margin:0;background:#222"><script type="module" src="out.js"></script>' > "$HEAD_WORK/web/page.html"
(cd "$HEAD_WORK/web" && NODE_PATH="$SITE/node_modules" "$SITE/node_modules/.bin/esbuild" lab.js --bundle --format=esm --target=es2022 --outfile=out.js --log-level=warning)
echo "done: $HEAD_WORK"
