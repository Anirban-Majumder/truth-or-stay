import math

from kit import box, curve_tube, cushion, cylinder, rod, strap
from palette import enamel, leather, linen, rubber, steel


def build():
    metal = steel()
    box("tray", (0.72, 1.56, 0.02), (0, 0, 0.445), enamel(), bevel=0.004)
    for x in (-0.38, 0.38):
        rod("rail", (x, -0.78, 0.445), (x, 0.78, 0.445), 0.017, metal, sides=8)
        # Crossed legs, as on anything meant to fold.
        rod("leg", (x * 0.92, -0.62, 0.13), (x * 0.92, 0.5, 0.44), 0.014, metal, sides=8)
        rod("leg", (x * 0.87, 0.62, 0.13), (x * 0.87, -0.5, 0.44), 0.014, metal, sides=8)
        cylinder("bolt", 0.02, 0.05, (x * 0.9, 0, 0.29), metal, rotation=(0, math.pi / 2, 0), sides=8)
        for y in (-0.64, 0.64):
            cylinder("wheel", 0.065, 0.026, (x * 0.9, y, 0.065), rubber(), rotation=(0, math.pi / 2, 0.15 if y > 0 else -0.35), sides=14)
            cylinder("hub", 0.028, 0.034, (x * 0.9, y, 0.065), metal, rotation=(0, math.pi / 2, 0.15 if y > 0 else -0.35), sides=8)
            box("fork", (0.046, 0.03, 0.05), (x * 0.9, y, 0.128), metal, bevel=0.005)
    for y in (-0.64, 0.64):
        rod("axle", (-0.35, y, 0.14), (0.35, y, 0.14), 0.012, metal, sides=8)
    for y in (-0.78, 0.78):
        out = math.copysign(0.05, y)
        curve_tube("push", [(-0.38, y, 0.445), (-0.33, y + out * 0.6, 0.47), (-0.2, y + out * 0.6, 0.5), (0.2, y + out * 0.6, 0.5), (0.33, y + out * 0.6, 0.47), (0.38, y, 0.445)], 0.014, metal, sides=6, steps=2)
    # The pad keeps the hollow of the last person.
    def hollow(x, y):
        return 0.022 * math.exp(-((x / 0.45) ** 2) - ((y - 0.1) / 0.55) ** 2) + 0.02 * math.exp(-((x / 0.25) ** 2) - ((y - 0.78) / 0.12) ** 2)
    cushion("pad", (0.72, 1.54, 0.1), (0, 0, 0.503), linen(), square=12, cells=(8, 14), dent=hollow)
    for y, loose in ((-0.42, False), (0.42, True)):
        if loose:
            strap("strap", [(-0.385, y, 0.44), (-0.375, y, 0.53), (-0.33, y, 0.562), (-0.12, y - 0.01, 0.558), (-0.03, y - 0.03, 0.562)], 0.055, (0, 1, 0.0), leather())
            strap("strap", [(0.385, y, 0.44), (0.4, y, 0.4), (0.405, y + 0.01, 0.3), (0.412, y + 0.015, 0.2)], 0.055, (0, 1, 0), leather())
            box("buckle", (0.05, 0.07, 0.008), (-0.03, y - 0.03, 0.566), metal, bevel=0.002)
        else:
            strap("strap", [(-0.385, y, 0.44), (-0.375, y, 0.53), (-0.32, y, 0.56), (0, y, 0.556), (0.32, y, 0.56), (0.375, y, 0.53), (0.385, y, 0.44)], 0.055, (0, 1, 0), leather())
            box("buckle", (0.06, 0.07, 0.008), (0.12, y, 0.564), metal, bevel=0.002)
