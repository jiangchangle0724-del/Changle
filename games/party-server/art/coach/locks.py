"""A line through points, for whatever hangs or is laid along one: cords, scarves, laces, feathers."""
import numpy as np


def curve(pts, n=10):
    """a smooth curve through the points (Catmull-Rom), n points a stretch"""
    P = np.asarray(pts, dtype=np.float64)
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(P) - 2):
        for t in np.arange(n) / n:
            a, b, c, d = P[i - 1], P[i], P[i + 1], P[i + 2]
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(P[-2])
    return np.array(out)
