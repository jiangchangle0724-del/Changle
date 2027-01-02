"""The two of them: what MakeHuman's shapes are mixed from, and how they stand."""
two = lambda n, k: {n.replace("*", "l"): k, n.replace("*", "r"): k}
P = "macrodetails/proportions/"
HER = {P + "female-young-averagemuscle-averageweight-idealproportions": 1.0,
  # big almond eyes, the lid's fold in sight
  **two("eyes/*-eye-scale-incr", 0.95), **two("eyes/*-eye-height2-incr", 0.22), **two("eyes/*-eye-height1-incr", 0.12), **two("eyes/*-eye-height3-incr", 0.20), **two("eyes/*-eye-corner2-up", 0.25), **two("eyes/*-eye-eyefold-up", 0.30), **two("eyes/*-eye-epicanthus-out", 0.30), **two("eyes/*-eye-trans-down", 0.15),
  # a small nose, a soft bridge; not far from it to the mouth
  "nose/nose-scale-horiz-decr": 0.50, "nose/nose-width2-decr": 0.15, "nose/nose-width3-decr": 0.35, "nose/nose-point-width-decr": 0.10, "nose/nose-flaring-decr": 0.15, "nose/nose-scale-vert-decr": 0.28, "nose/nose-curve-concave": 0.15, "nose/nose-scale-depth-decr": 0.25, "nose/nose-trans-up": 0.12,
  # lips full in the middle, corners up
  "mouth/mouth-scale-horiz-decr": 0.45, "mouth/mouth-scale-vert-decr": 0.62, "mouth/mouth-angles-up": 0.35, "mouth/mouth-laugh-lines-out": 0.2, "mouth/mouth-trans-up": 0.12, "mouth/mouth-cupidsbow-decr": 0.25,
  # an oval face to a small chin
  "head/head-oval": 0.40, "head/head-fat-decr": 0.30, "chin/chin-width-decr": 0.45, "chin/chin-bones-decr": 0.45, "head/head-scale-horiz-decr": 0.95, **two("cheek/*-cheek-bones-decr", 0.10), "chin/chin-height-decr": 0.55,
  **two("ears/*-ear-scale-decr", 0.45), **two("ears/*-ear-wing-decr", 0.40), "neck/neck-scale-horiz-decr": 0.25,
  "own": dict(jaw=0.030, chin=0.02),
}
HIM = {P + "male-young-averagemuscle-averageweight-idealproportions": 0.5,
  **two("eyes/*-eye-scale-incr", 0.45), **two("eyes/*-eye-height2-incr", 0.35), **two("eyes/*-eye-height1-incr", 0.2), **two("eyes/*-eye-corner2-up", 0.10), **two("eyes/*-eye-eyefold-up", 0.2),
  "nose/nose-scale-horiz-decr": 0.30, "nose/nose-width3-decr": 0.30, "nose/nose-flaring-decr": 0.25, "nose/nose-greek-incr": 0.15,
  "mouth/mouth-scale-horiz-decr": 0.25, "mouth/mouth-scale-vert-decr": 0.40, "mouth/mouth-angles-up": 0.25, "mouth/mouth-upperlip-height-decr": 0.10,
  "head/head-oval": 0.25, "head/head-fat-decr": 0.25, "head/head-scale-horiz-decr": 0.35, **two("ears/*-ear-scale-decr", 0.35), **two("ears/*-ear-wing-decr", 0.35),
}
FACE = {"girl": HER, "boy": HIM}
# how they stand on our bones (human.py): the head from the chin to the top (m), how thick the arms and legs are against MakeHuman's
STAND = {"girl": dict(head=0.246, arm=0.93, leg=0.96), "boy": dict(head=0.252, arm=0.95, leg=0.97, deep=0.90)}
