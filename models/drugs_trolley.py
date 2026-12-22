import math
import random

from kit import bottle, box, cylinder, cushion, curve_tube, grid, lathe, rod
from palette import enamel, glass, glass_brown, linen, paper, porcelain, rubber, steel


def castors(w, d, r=0.045):
    for x in (-w, w):
        for y in (-d, d):
            cylinder("castor", r, 0.024, (x, y, r), rubber(), rotation=(0, math.pi / 2, 0.4 if x * y > 0 else -0.2), sides=12)
            box("fork", (0.034, 0.03, 0.05), (x, y, r * 2), steel(), bevel=0.004)


def tray(z, w, d, lip=0.03):
    box("tray", (w, d, 0.012), (0, 0, z), enamel(), bevel=0)
    for y in (-d / 2, d / 2):
        box("lip", (w, 0.01, lip), (0, y, z + lip / 2 - 0.006), enamel(), bevel=0.003)
    for x in (-w / 2, w / 2):
        box("lip", (0.01, d, lip), (x, 0, z + lip / 2 - 0.006), enamel(), bevel=0.003)


def build():
    castors(0.35, 0.2)
    for x in (-0.35, 0.35):
        rod("post", (x, -0.2, 0.09), (x, -0.2, 0.86), 0.012, steel(), sides=8)
        rod("post", (x, 0.2, 0.09), (x, 0.2, 0.86), 0.012, steel(), sides=8)
    curve_tube("push", [(-0.35, -0.2, 0.84), (-0.385, -0.2, 0.93), (-0.392, -0.12, 0.94), (-0.392, 0.12, 0.94), (-0.385, 0.2, 0.93), (-0.35, 0.2, 0.84)], 0.012, steel(), steps=2)
    tray(0.82, 0.74, 0.44, 0.045)
    tray(0.36, 0.74, 0.44)
    pick = random.Random(4)
    z = 0.827
    for i, (x, y, r, h) in enumerate(((-0.3, 0.14, 0.034, 0.17), (-0.21, 0.15, 0.03, 0.14), (-0.13, 0.13, 0.034, 0.19), (-0.045, 0.15, 0.028, 0.13), (-0.27, 0.04, 0.026, 0.11), (-0.18, 0.05, 0.026, 0.12), (0.03, 0.14, 0.032, 0.16))):
        bottle("bottle", r, h, (x, y, z), glass_brown() if i % 3 else glass(), rubber(), paper())
    # A row of measured doses, one paper slip under each, one glass knocked over.
    for i in range(6):
        x = 0.0 + i * 0.062
        box("slip", (0.05, 0.075, 0.002), (x, -0.13, z + 0.001), paper(), bevel=0, rotation=(0, 0, pick.uniform(-0.12, 0.12)))
        if i != 4:
            lathe("dose", [(0.013, 0), (0.019, 0.045), (0.016, 0.045), (0.011, 0.006), (0, 0.006)], (x, -0.12, z + 0.002), glass(), 8)
    lathe("dose", [(0.013, 0), (0.019, 0.045), (0.016, 0.045), (0.011, 0.006), (0, 0.006)], (0.262, -0.09, z + 0.018), glass(), 8, rotation=(0, 1.57, 0.7))
    lathe("jug", [(0.045, 0), (0.06, 0.03), (0.058, 0.1), (0.045, 0.14), (0.052, 0.17), (0.046, 0.17), (0.038, 0.14), (0, 0.13)], (0.24, 0.11, z), porcelain(), 14)
    curve_tube("jug-handle", [(0.285, 0.11, z + 0.15), (0.33, 0.11, z + 0.13), (0.325, 0.11, z + 0.07), (0.296, 0.11, z + 0.045)], 0.007, porcelain(), sides=5, steps=3)
    # Below: a kidney dish, folded towels, a big stock bottle.
    lathe("basin", [(0.07, 0), (0.12, 0.05), (0.125, 0.052), (0.116, 0.052), (0.068, 0.008), (0, 0.008)], (0.2, -0.02, 0.366), porcelain(), 16)
    for i in range(3):
        box("towel", (0.2 - i * 0.006, 0.26, 0.032), (-0.07 + i * 0.004, 0.0, 0.385 + i * 0.033), linen(), bevel=0.013)
    bottle("stock", 0.055, 0.25, (-0.27, 0.06, 0.366), glass_brown(), rubber(), paper(), 12)
    bottle("stock", 0.05, 0.22, (-0.27, -0.09, 0.366), glass_brown(), rubber(), paper(), 12)
    grid("cloth", lambda u, v: (0.374 + 0.006 * math.sin(v * 9), -0.17 + u * 0.2, 0.60 + 0.26 * v), 5, 4, linen())
