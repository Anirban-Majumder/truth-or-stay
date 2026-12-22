import math

from kit import curve_tube, cylinder, grid, rod, sphere, turned
from palette import linen, rubber, steel


def leaf(x0, width, seed):
    pieces = []
    x1 = x0 + width
    hoop = [(x0, 0, 0.06), (x0, 0, 1.55), (x0 + 0.03, 0, 1.655), (x0 + 0.12, 0, 1.685)]
    pieces.append(curve_tube("hoop", hoop + [(2 * (x0 + width / 2) - x, y, z) for x, y, z in reversed(hoop)], 0.011, steel(), sides=6, steps=3))
    pieces.append(rod("bar", (x0, 0, 0.27), (x1, 0, 0.27), 0.008, steel()))
    pieces.append(rod("top", (x0, 0, 1.56), (x1, 0, 1.56), 0.007, steel()))
    for x in (x0, x1):
        pieces.append(cylinder("castor", 0.028, 0.018, (x, 0, 0.03), rubber(), rotation=(0, math.pi / 2, 0), sides=10))
    # Gathered cloth, slack and pulled in at the middle.
    def cloth(u, v):
        gather = math.sin(u * 47 + seed) * 0.6 + math.sin(u * 29 + seed * 2) * 0.4
        ends = abs(v - 0.5) * 2
        return (x0 + 0.02 + (width - 0.04) * (u + (0.5 - u) * 0.05 * (1 - ends)), gather * (0.007 + 0.009 * (1 - ends)), 0.27 + 1.29 * v)
    pieces.append(grid("cloth", cloth, 30, 5, linen()))
    return pieces


def build():
    w = 0.56
    leaf(-w / 2, w, 0.4)
    turned(leaf(w / 2, w, 1.9), (w / 2, 0, 0), math.radians(22), "Z")
    turned(leaf(-1.5 * w, w, 3.3), (-w / 2, 0, 0), math.radians(24), "Z")
