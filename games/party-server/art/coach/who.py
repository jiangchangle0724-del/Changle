"""The two of them: what MakeHuman's shapes are mixed from, and how they stand."""
two = lambda n, k: {n.replace("*", "l"): k, n.replace("*", "r"): k}
P = "macrodetails/proportions/"
HER = {P + "female-young-averagemuscle-averageweight-idealproportions": 1.0, "head/head-age-decr": 0.35,
  # big almond eyes, the lid's fold in sight
  **two("eyes/*-eye-scale-incr", 1.0), **two("eyes/*-eye-height2-incr", 0.18), **two("eyes/*-eye-height1-incr", 0.10), **two("eyes/*-eye-height3-incr", 0.18), **two("eyes/*-eye-corner2-up", 0.25), **two("eyes/*-eye-eyefold-up", 0.30), **two("eyes/*-eye-epicanthus-out", 0.30), **two("eyes/*-eye-trans-down", 0.15), **two("eyes/*-eye-bag-decr", 0.5),
  # a small nose, a soft bridge; not far from it to the mouth
  "nose/nose-scale-horiz-decr": 0.55, "nose/nose-width2-decr": 0.15, "nose/nose-width3-decr": 0.40, "nose/nose-point-width-decr": 0.10, "nose/nose-flaring-decr": 0.20, "nose/nose-scale-vert-decr": 0.34, "nose/nose-curve-concave": 0.15, "nose/nose-scale-depth-decr": 0.25, "nose/nose-trans-up": 0.12, "nose/nose-nostrils-width-decr": 0.3,
  # lips full in the middle, corners up
  "mouth/mouth-scale-horiz-decr": 0.42, "mouth/mouth-scale-vert-decr": 0.72, "mouth/mouth-angles-up": 0.35, "mouth/mouth-trans-up": 0.38, "mouth/mouth-cupidsbow-decr": 0.20, "mouth/mouth-lowerlip-volume-decr": 0.35, "mouth/mouth-upperlip-volume-decr": 0.15,
  # an oval face to a small chin
  "head/head-oval": 0.40, "head/head-fat-decr": 0.20, "chin/chin-width-decr": 0.60, "chin/chin-bones-decr": 0.55, "chin/chin-triangle": 0.35, "head/head-scale-horiz-decr": 0.95, **two("cheek/*-cheek-bones-decr", 0.15), **two("cheek/*-cheek-volume-incr", 0.10), "chin/chin-height-decr": 0.72,
  **two("ears/*-ear-scale-decr", 0.45), **two("ears/*-ear-wing-decr", 0.40), "neck/neck-scale-horiz-decr": 0.25,
  "own": dict(jaw=0.045, chin=0.03),
}
HIM = {P + "male-young-averagemuscle-averageweight-idealproportions": 0.6, "head/head-age-decr": 0.25,
  # long eyes under straight brows
  **two("eyes/*-eye-scale-incr", 0.95), **two("eyes/*-eye-height2-incr", 0.20), **two("eyes/*-eye-height1-incr", 0.10), **two("eyes/*-eye-corner2-up", 0.20), **two("eyes/*-eye-eyefold-up", 0.2), **two("eyes/*-eye-bag-decr", 0.5), **two("eyes/*-eye-trans-down", 0.20), "eyebrows/eyebrows-trans-down": 0.20,
  # a straight nose, its bridge high, its tip up a little; not far from it to the mouth
  "nose/nose-scale-horiz-decr": 0.48, "nose/nose-width3-decr": 0.40, "nose/nose-flaring-decr": 0.35, "nose/nose-greek-incr": 0.20, "nose/nose-point-width-decr": 0.15, "nose/nose-nostrils-width-decr": 0.3, "nose/nose-scale-vert-decr": 0.34, "nose/nose-point-up": 0.30, "nose/nose-trans-up": 0.15, "nose/nose-scale-depth-decr": 0.10,
  "mouth/mouth-scale-horiz-decr": 0.22, "mouth/mouth-scale-vert-decr": 0.62, "mouth/mouth-angles-up": 0.34, "mouth/mouth-trans-up": 0.50, "mouth/mouth-upperlip-height-decr": 0.15, "mouth/mouth-lowerlip-volume-decr": 0.50, "mouth/mouth-upperlip-volume-decr": 0.35,
  # lean cheeks to a clear jaw
  "head/head-oval": 0.30, "head/head-fat-decr": 0.55, "head/head-scale-horiz-decr": 0.80, **two("cheek/*-cheek-volume-decr", 0.25), "chin/chin-bones-incr": 0.25, "chin/chin-height-decr": 0.25, "chin/chin-prominent-incr": 0.22, **two("ears/*-ear-scale-decr", 0.35), **two("ears/*-ear-wing-decr", 0.40),
  "own": dict(jaw=0.044, chin=0.0),
}
FACE = {"girl": HER, "boy": HIM}
# how they stand on our bones (human.py): the head from the chin to the top (m), how thick the arms and legs are against MakeHuman's
STAND = {"girl": dict(head=0.246, arm=0.87, leg=0.92), "boy": dict(head=0.252, arm=0.91, leg=0.89, deep=0.90)}
