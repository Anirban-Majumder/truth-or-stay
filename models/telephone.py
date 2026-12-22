import math

from kit import box, curve_tube, cylinder, lathe, part, taper
from palette import bakelite, cream, ink, steel


def build():
    black = bakelite()
    # A body that flares to its feet, with a sloping face for the dial.
    taper("foot", (0.215, 0.19), (0.205, 0.18), 0.02, (0, 0.005, 0.014), black, bevel=0.006)
    taper("body", (0.2, 0.175), (0.12, 0.07), 0.075, (0, 0.005, 0.06), black, bevel=0.012, shift=(0, 0.032))
    tilt = (math.radians(38), 0, 0)
    face = lambda up: (0, -0.048 - up * math.sin(math.radians(38)), 0.066 + up * math.cos(math.radians(38)))
    cylinder("plate", 0.047, 0.008, face(0.006), cream(), rotation=tilt, sides=20)
    cylinder("dial", 0.042, 0.006, face(0.013), steel(), rotation=tilt, sides=20)
    c, s = math.cos(tilt[0]), math.sin(tilt[0])
    for i in range(10):
        a = math.radians(-60 + i * 30)
        x, y = math.sin(a) * 0.031, math.cos(a) * 0.031
        base = face(0.0165)
        cylinder("hole", 0.0062, 0.002, (x, base[1] + y * c, base[2] + y * s), ink(), rotation=tilt, bevel=0, sides=8)
    cylinder("number", 0.016, 0.003, face(0.0175), cream(), rotation=tilt, bevel=0, sides=12)
    # The cradle.
    for x in (-0.052, 0.052):
        box("rest", (0.022, 0.06, 0.03), (x, 0.037, 0.108), black, bevel=0.005)
        for y in (0.01, 0.064):
            box("prong", (0.02, 0.01, 0.026), (x, y, 0.127), black, bevel=0.003)
    # The receiver lies across it.
    y, z = 0.037, 0.142
    grip = curve_tube("grip", [(-0.092, y, z - 0.008), (-0.06, y, z + 0.008), (0, y, z + 0.012), (0.06, y, z + 0.008), (0.092, y, z - 0.008)], [0.016, 0.013, 0.012, 0.013, 0.016], black, sides=8, steps=3)
    ends = []
    for side in (-1, 1):
        ends.append(lathe("cap", [(0.021, 0), (0.028, 0.004), (0.029, 0.016), (0.02, 0.03), (0.008, 0.036)], (side * 0.096, y, z - 0.034), black, 14))
    part("handset", (0, y, z), grip, *ends)
    curve_tube("cord", [(-0.09, 0.06, 0.012), (-0.118, 0.04, 0.006), (-0.12, 0.0, 0.006), (-0.105, -0.04, 0.006), (-0.118, -0.08, 0.006), (-0.1, -0.1, 0.006)], 0.0035, black, sides=5)
