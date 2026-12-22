import math

from kit import box, cylinder, lathe, part, prism, rod, torus
from palette import brass, cream, ink, wood_dark

FLAT = (math.pi / 2, 0, 0)


def cog(x, z, r, teeth, y):
    points = []
    for i in range(teeth * 4):
        a = i * math.tau / (teeth * 4)
        k = r if i % 4 in (0, 1) else r * 0.86
        points.append((math.cos(a) * k, math.sin(a) * k))
    prism("cog", points, 0.006, (x, y, z), brass())
    cylinder("arbor", r * 0.2, 0.02, (x, y - 0.004, z), ink(), rotation=FLAT, bevel=0, sides=8)


def build():
    # A turned case with a moulded rim; behind the dial, the works and the fuse somebody hid.
    lathe("case", [(0.255, -0.035), (0.305, -0.03), (0.312, -0.012), (0.3, 0.004), (0.3, 0.035)], (0, 0, 0.3), wood_dark(), 32, (math.pi / 2, 0, 0))
    cylinder("works", 0.245, 0.008, (0, -0.036, 0.3), ink(), rotation=FLAT, bevel=0, sides=24)
    cog(-0.07, 0.34, 0.085, 16, -0.044)
    cog(0.055, 0.29, 0.055, 12, -0.05)
    cog(0.01, 0.41, 0.045, 10, -0.05)
    cog(-0.03, 0.2, 0.05, 11, -0.05)
    face = [
        cylinder("dial", 0.265, 0.01, (0, -0.07, 0.3), cream(), rotation=FLAT, bevel=0, sides=32),
        torus("rim", 0.28, 0.022, (0, -0.074, 0.3), brass(), rotation=FLAT, sides=8, around=32),
        torus("track", 0.243, 0.0012, (0, -0.0755, 0.3), ink(), rotation=FLAT, sides=3, around=32),
        prism("hour", [(-0.009, -0.03), (0.009, -0.03), (0.007, 0.07), (0.017, 0.085), (0, 0.135), (-0.017, 0.085), (-0.007, 0.07)], 0.003, (0, -0.083, 0.3), ink(), rotation=(0, math.radians(72), 0)),
        prism("minute", [(-0.008, -0.045), (0.008, -0.045), (0.004, 0.215), (0, 0.225), (-0.004, 0.215)], 0.003, (0, -0.089, 0.3), ink(), rotation=(0, math.radians(-6), 0)),
        lathe("pin", [(0.016, 0), (0.014, 0.012), (0, 0.016)], (0, -0.08, 0.3), brass(), 12, (math.pi / 2, 0, 0)),
        cylinder("winder", 0.012, 0.003, (0.09, -0.0765, 0.24), brass(), rotation=FLAT, bevel=0, sides=10),
    ]
    # Roman numerals are read from the outline of their strokes, standing on the centre.
    for i, strokes in enumerate((2, 1, 2, 3, 3, 1, 2, 3, 4, 2, 1, 2)):
        a = i * math.tau / 12
        for k in range(strokes):
            off = (k - (strokes - 1) / 2) * 0.012
            r = 0.205
            lean = 0.22 if (strokes >= 2 and k == 0 and i in (4, 6, 7, 8, 9, 0)) else 0
            face.append(box("numeral", (0.0055, 0.002, 0.04), (math.sin(a) * r + math.cos(a) * off, -0.0762, 0.3 + math.cos(a) * r - math.sin(a) * off), ink(), bevel=0, rotation=(0, a + lean, 0)))
    for i in range(60):
        if i % 5:
            continue
        a = i * math.tau / 60
        face.append(box("minute-mark", (0.004, 0.002, 0.012), (math.sin(a) * 0.236, -0.0762, 0.3 + math.cos(a) * 0.236), ink(), bevel=0, rotation=(0, a, 0)))
    part("face", (-0.29, -0.07, 0.3), *face)
