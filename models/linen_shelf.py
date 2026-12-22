import math
import random

from kit import box, grid, lathe, rod
from palette import enamel_green, linen, paper, porcelain, wood_dark, wool


def build():
    pick = random.Random(9)
    paint = enamel_green()
    for x in (-1.28, 0, 1.28):
        for y in (-0.2, 0.2):
            box("upright", (0.034, 0.034, 2.2), (x, y, 1.1), paint, bevel=0.004)
        for z in (0.24, 2.12):
            box("tie", (0.024, 0.4, 0.03), (x, 0, z), paint, bevel=0)
    for z in (0.3, 1.0, 1.6, 2.18):
        box("shelf", (2.62, 0.46, 0.026), (0, 0, z), wood_dark(), bevel=0.005)
        box("tape", (0.2, 0.002, 0.022), (-0.75 + (z * 3 % 1) * 0.3, -0.2315, z), paper(), bevel=0)

    def stack(x, z, count, width=0.42):
        # Sheets folded in four show a round spine at the front and open edges behind.
        for level in range(count):
            h = pick.uniform(0.05, 0.075)
            w = width + pick.uniform(-0.02, 0.02)
            cloth = wool() if pick.random() < 0.22 else linen()
            box("folded", (w, 0.35, h * 0.96), (x + pick.uniform(-0.012, 0.012), -0.005 + pick.uniform(-0.015, 0.015), z + h / 2), cloth, bevel=h * 0.36, rotation=(0, 0, pick.uniform(-0.035, 0.035)))
            z += h

    for x, z, count in ((-1.02, 0.313, 5), (-0.5, 0.313, 7), (0.32, 0.313, 6), (0.95, 0.313, 4), (-1.0, 1.013, 6), (-0.52, 1.013, 3), (0.95, 1.013, 5),
                        (-0.95, 1.613, 4), (-0.3, 1.613, 6), (0.42, 1.613, 3), (1.0, 1.613, 5)):
        stack(x, z, count)
    # The middle shelf is half empty. A sheet has been pulled down and trails over the edge.
    path = [(0.18, 1.02), (0.0, 1.028), (-0.2, 1.03), (-0.238, 1.012), (-0.25, 0.9), (-0.246, 0.74), (-0.255, 0.58)]
    def trailing(u, v):
        k = min(int((1 - v) * 6 + 1e-6), 5)
        t = (1 - v) * 6 - k
        y = path[k][0] * (1 - t) + path[k + 1][0] * t
        z = path[k][1] * (1 - t) + path[k + 1][1] * t
        fold = math.sin(u * 23) * 0.012 + math.sin(u * 11 + 1) * 0.01
        hang = max(0.0, 1.0 - z)
        return (0.12 + (u - 0.5) * (0.5 - 0.25 * hang) + 0.06 * hang, y - abs(fold) * (0.4 + 3 * hang), z + (0.006 + fold * 0.5 if hang <= 0 else -0.05 * u * hang))
    grid("trailing", trailing, 16, 12, linen())
    lathe("pail", [(0.09, 0), (0.12, 0.2), (0.125, 0.202), (0.112, 0.202), (0.085, 0.01), (0, 0.01)], (1.0, 0.02, 2.193), porcelain(), 14)
