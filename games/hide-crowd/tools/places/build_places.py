"""Build the four places' files (see place.py): python3 tools/places/build_places.py [seawall transit courtyard market] [--quick]

Needs numpy, scipy, scikit-image, fast-simplification, mapbox-earcut, fonttools, brotli and pillow, a C compiler (bake.c), and
meshoptimizer beside the game's own packages (npm install --no-save meshoptimizer@0.25).
"""

import importlib
import sys
import time

PLACES = ("seawall", "transit", "courtyard", "market")

if __name__ == "__main__":
    quick = "--quick" in sys.argv
    asked = [a for a in sys.argv[1:] if not a.startswith("-")] or PLACES
    for name in asked:
        start = time.time()
        importlib.import_module(name).build().write(quick)
        print(f"  ({time.time() - start:.0f} s)")
