from kit import bottle, box, cylinder, lathe, rod
from palette import enamel, glass_brown, iron, linen, paper, porcelain, rubber, steel


def build():
    white = enamel()
    box("plinth", (0.84, 0.72, 0.06), (0, 0.01, 0.03), iron(), bevel=0)
    box("body", (0.9, 0.79, 1.0), (0, 0.005, 0.56), white, bevel=0.014)
    box("top", (0.92, 0.82, 0.035), (0, 0, 1.0825), steel(), bevel=0.009)
    for side in (-1, 1):
        x = side * 0.22
        box("door", (0.425, 0.022, 0.92), (x, -0.398, 0.56), white, bevel=0.007)
        box("raised", (0.33, 0.01, 0.8), (x, -0.408, 0.56), white, bevel=0.007)
        for i in range(4):
            box("vent", (0.14, 0.004, 0.008), (x, -0.4135, 0.85 + i * 0.022), iron(), bevel=0)
        box("plate", (0.03, 0.006, 0.15), (side * 0.035, -0.412, 0.6), steel(), bevel=0.002)
        rod("pull", (side * 0.035, -0.445, 0.54), (side * 0.035, -0.445, 0.66), 0.008, steel(), sides=8)
        for z in (0.55, 0.65):
            rod("stay", (side * 0.035, -0.41, z), (side * 0.035, -0.445, z), 0.006, steel())
        for z in (0.2, 0.9):
            cylinder("hinge", 0.01, 0.07, (side * 0.444, -0.396, z), steel(), sides=8)
    box("label", (0.13, 0.002, 0.05), (-0.22, -0.414, 0.75), paper(), bevel=0)
    # You climb on this, so what stands on it is pushed to the back edge.
    for i in range(2):
        box("towel", (0.24, 0.16, 0.03), (-0.26, 0.29, 1.116 + i * 0.031), linen(), bevel=0.012)
    lathe("bowl", [(0.05, 0), (0.09, 0.05), (0.086, 0.052), (0.048, 0.006), (0, 0.006)], (0.27, 0.29, 1.1), porcelain(), 14)
