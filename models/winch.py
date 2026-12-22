import math

from kit import box, curve_tube, cylinder, lathe, part, prism, rod, torus
from palette import brass, iron, red, rope, wood, wood_dark


def build():
    along = (0, math.pi / 2, 0)
    # Two A-shaped cheeks on skids, a drum of rope between them, a big gear on the right.
    for x in (-0.2, 0.2):
        box("skid", (0.09, 0.6, 0.07), (x, 0, 0.035), wood_dark(), bevel=0.01)
        cheek = [(-0.24, 0.06), (0.24, 0.06), (0.22, 0.14), (0.1, 0.92), (0.06, 0.98), (-0.06, 0.98), (-0.1, 0.92), (-0.22, 0.14)]
        prism("cheek", cheek, 0.05, (x, 0, 0), red(), bevel=0.008, rotation=(0, 0, math.pi / 2))
        lathe("bearing", [(0.075, -0.035), (0.075, 0.035)], (x, 0, 0.8), iron(), 14, along)
        for y, z in ((-0.17, 0.12), (0.17, 0.12), (0, 0.93)):
            cylinder("bolt", 0.016, 0.066, (x, y, z), iron(), rotation=along, bevel=0, sides=6)
    for z, y in ((0.2, 0.0), (0.5, 0.12)):
        rod("stay", (-0.2, y, z), (0.2, y, z), 0.02, iron(), sides=8)
    lathe("drum", [(0.15, -0.165), (0.15, -0.145), (0.08, -0.14), (0.08, 0.14), (0.15, 0.145), (0.15, 0.165)], (0, 0, 0.8), wood(), 18, along)
    for i in range(7):
        torus("coil", 0.093 + 0.006 * (i % 2), 0.02, (-0.115 + i * 0.038, 0, 0.8), rope(), rotation=(0, math.pi / 2, 0.06), sides=5, around=16)
    # The rope runs up and back to the curtain rail.
    curve_tube("line", [(0.04, -0.1, 0.82), (0.03, -0.02, 0.95), (0.02, 0.1, 1.06), (0.01, 0.24, 1.1)], 0.018, rope(), sides=6, steps=3)
    curve_tube("tail", [(-0.1, 0.09, 0.76), (-0.12, 0.2, 0.4), (-0.02, 0.22, 0.05), (0.08, 0.14, 0.03), (0.0, 0.08, 0.03), (-0.08, 0.15, 0.04), (0.02, 0.24, 0.05)], 0.018, rope(), sides=6, steps=3)
    teeth = 22
    gear = []
    for i in range(teeth):
        for k, r in ((0, 0.158), (0.3, 0.18), (0.6, 0.18), (0.9, 0.158)):
            a = (i + k) * math.tau / teeth
            gear.append((math.cos(a) * r, math.sin(a) * r))
    part(
        "crank",
        (0.24, 0, 0.8),
        prism("gear", gear, 0.025, (0.25, 0, 0.8), iron(), rotation=(0, 0, math.pi / 2)),
        lathe("hub", [(0.05, 0), (0.05, 0.04), (0.025, 0.05), (0.025, 0.07)], (0.24, 0, 0.8), brass(), 12, along),
        box("arm", (0.02, 0.045, 0.29), (0.3, -0.0, 0.69), iron(), bevel=0.006),
        lathe("grip", [(0.012, -0.05), (0.02, -0.045), (0.024, 0.0), (0.018, 0.045), (0.02, 0.055), (0, 0.06)], (0.34, 0, 0.57), wood(), 10, along),
    )
    # Pawl and a brass maker's plate.
    prism("pawl", [(-0.2, 0.69), (-0.1, 0.74), (-0.14, 0.78), (-0.22, 0.73)], 0.02, (0.25, 0, 0), brass(), rotation=(0, 0, math.pi / 2))
    box("plate", (0.004, 0.13, 0.07), (0.227, 0.0, 0.33), brass(), bevel=0)
