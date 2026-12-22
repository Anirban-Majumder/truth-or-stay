import math

from kit import box, curve_tube, cylinder, grid, rod, sphere
from palette import brass, cream, iron, linen, material, paper, red, wood_dark, wool


def build():
    # The board is flat on the wall at y = +0.05; the cape hangs well below it.
    box("board", (0.8, 0.022, 0.11), (0, 0.039, 0.19), wood_dark(), bevel=0.006)
    hooks = (-0.3, -0.1, 0.1, 0.3)
    for x in hooks:
        cylinder("rose", 0.02, 0.008, (x, 0.025, 0.2), brass(), rotation=(math.pi / 2, 0, 0), sides=10)
        curve_tube("hook", [(x, 0.026, 0.21), (x, -0.02, 0.215), (x, -0.045, 0.24)], [0.006, 0.006, 0.009], brass(), steps=2)
        curve_tube("hook", [(x, 0.026, 0.19), (x, 0.0, 0.165), (x, -0.025, 0.165), (x, -0.036, 0.185)], [0.006, 0.006, 0.006, 0.008], brass(), steps=2)

    # A nurse's cape: navy wool, red lining showing where the front falls open, hung by its collar loop.
    navy = material("cape", (0.018, 0.028, 0.06), 1.0)
    cx = -0.2
    def cape(u, v):
        # u runs round the front from one edge to the other, v from the hem up.
        a = (u - 0.5) * math.pi * 1.06
        drop = 1 - v
        width = 0.05 + 0.17 * drop**0.55
        fold = math.sin(u * 34) * 0.55 + math.sin(u * 21 + 1) * 0.45
        depth = 0.03 + 0.05 * drop**0.6 + 0.026 * fold * drop
        return (cx + math.sin(a) * width * (1 + 0.05 * fold * drop), 0.03 - math.cos(a) * depth, 0.17 - 0.72 * drop - 0.012 * math.sin(u * 11) * drop)
    grid("cape", cape, 30, 8, navy)
    def lining(u, v):
        drop = 1 - v
        x = cx + 0.012 + (u - 0.5) * 0.05 * drop**0.8
        return (x, 0.03 - (0.034 + 0.068 * drop**0.6), 0.12 - 0.66 * drop)
    grid("lining", lining, 2, 5, red())
    curve_tube("collar", [(cx - 0.055, 0.025, 0.165), (cx - 0.045, -0.01, 0.185), (cx, -0.022, 0.18), (cx + 0.045, -0.01, 0.185), (cx + 0.055, 0.025, 0.165)], 0.014, navy, sides=5, steps=3)
    cylinder("clasp", 0.009, 0.006, (cx + 0.004, -0.038, 0.165), brass(), rotation=(math.pi / 2, 0, 0), sides=8)
    curve_tube("loop", [(cx - 0.03, -0.004, 0.185), (-0.1, -0.03, 0.2), (cx + 0.05, 0.0, 0.18)], 0.003, navy, sides=4, steps=3)

    # The porter's card, on a loop of string from the third hook.
    x = 0.1
    for side in (-1, 1):
        curve_tube("string", [(x, -0.03, 0.172), (x + side * 0.018, -0.028, 0.12), (x + side * 0.03, -0.018, 0.05)], 0.0018, linen(), sides=3, steps=2)
    box("card", (0.15, 0.003, 0.11), (x, -0.017, 0.0), paper(), bevel=0, rotation=(0, 0.06, 0))
    ink = material("ink", (0.01, 0.01, 0.012), 0.6)
    for i in range(5):
        w = (0.11, 0.12, 0.1, 0.12, 0.07)[i]
        z = 0.034 - i * 0.017
        box("line", (w, 0.001, 0.0035), (x - 0.06 + w / 2 + z * 0.06, -0.0192, z), ink, bevel=0, rotation=(0, 0.06, 0))
