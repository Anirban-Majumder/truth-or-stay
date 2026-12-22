import math

from kit import box, curve_tube, cylinder, grid, lathe, rod, torus
from palette import glass, paper, rubber, steel


def build():
    for i in range(5):
        a = i * math.tau / 5 + 0.3
        x, y = math.cos(a), math.sin(a)
        curve_tube("leg", [(0, 0, 0.13), (x * 0.1, y * 0.1, 0.11), (x * 0.22, y * 0.22, 0.065)], [0.016, 0.013, 0.01], steel(), steps=2)
        cylinder("castor", 0.026, 0.018, (x * 0.225, y * 0.225, 0.027), rubber(), rotation=(math.pi / 2, 0, a), sides=10)
    cylinder("hub", 0.028, 0.08, (0, 0, 0.14), steel())
    rod("pole", (0, 0, 0.14), (0, 0, 1.1), 0.013, steel(), sides=8)
    rod("mast", (0, 0, 1.0), (0, 0, 1.84), 0.009, steel(), sides=8)
    cylinder("clamp", 0.022, 0.05, (0, 0, 1.1), steel())
    rod("screw", (0.015, 0, 1.1), (0.055, 0, 1.1), 0.006, steel())
    for side in (-1, 1):
        curve_tube("hook", [(0, 0, 1.82), (side * 0.06, 0, 1.87), (side * 0.13, 0, 1.875), (side * 0.155, 0, 1.845), (side * 0.135, 0, 1.82)], 0.006, steel(), steps=3)
    # A bottle hanging neck down, a third full.
    x = 0.13
    lathe("bottle", [(0.014, 1.5), (0.016, 1.525), (0.045, 1.56), (0.05, 1.575), (0.05, 1.74), (0.04, 1.76)], (x, 0, 0), glass(), 14)
    torus("cage", 0.052, 0.003, (x, 0, 1.735), steel(), sides=4, around=14)
    torus("cage", 0.052, 0.003, (x, 0, 1.6), steel(), sides=4, around=14)
    curve_tube("bail", [(x - 0.052, 0, 1.6), (x - 0.052, 0, 1.76), (x, 0, 1.822), (x + 0.052, 0, 1.76), (x + 0.052, 0, 1.6)], 0.003, steel(), sides=4, steps=3)
    grid("label", lambda u, v: (x + 0.0515 * math.sin((u - 0.5) * 1.7), -0.0515 * math.cos((u - 0.5) * 1.7), 1.625 + 0.08 * v), 4, 1, paper())
    cylinder("bung", 0.017, 0.03, (x, 0, 1.49), rubber())
    curve_tube("tube", [(x, 0, 1.48), (x, 0, 1.3), (x + 0.05, -0.02, 1.0), (x + 0.02, -0.05, 0.8), (0.03, -0.035, 0.86), (-0.03, -0.02, 1.0), (-0.035, 0.01, 1.1)], 0.0045, rubber(), sides=5)
    cylinder("drip", 0.011, 0.06, (x, 0, 1.4), glass(), sides=8)
